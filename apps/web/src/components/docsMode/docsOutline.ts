import type { MessagesTimelineRow } from "../chat/MessagesTimeline.logic";
import { clipText, deriveDocsOutline, type DocsOutlineEntry } from "./docsOutlineSource";

/** An outline entry with Docs' nesting: prompts at level 1, a reply's own headings at level 2. */
export interface DocsOutlineItem extends DocsOutlineEntry {
  readonly level: 1 | 2;
  /** The timeline row a jump scrolls to; a heading's is the reply it sits in. */
  readonly targetId: string;
  /** A heading's full text, used to find it inside its reply. */
  readonly heading?: string;
}

/** Docs' outline gets long fast; past this it stops helping you find your place. */
export const DOCS_OUTLINE_TOTAL_LIMIT = 14;
export const DOCS_OUTLINE_HEADINGS_PER_PROMPT = 2;
const HEADING_CHARS = 48;
const FENCE = /^\s*(```|~~~)/;
const HEADING = /^\s{0,3}#{1,2}\s+(.+?)\s*#*\s*$/;
// Report boilerplate that almost every agent reply has; listing it says nothing.
const GENERIC_HEADING =
  /^(summary|overview|changes?( made)?|what (i )?changed|files? changed|next steps?|notes?|tests?|testing|verification|validation|results?|done|tl;?dr|details|context|background|conclusion|status)$/i;

function plainHeading(text: string): string {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The `#` and `##` headings of a reply worth listing, outside code fences, in order. */
export function docsReplyHeadings(markdown: string): string[] {
  const headings: string[] = [];
  const seen = new Set<string>();
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (FENCE.test(line)) {
      inFence = !inFence;
      continue;
    }
    const match = inFence ? null : HEADING.exec(line);
    if (!match) continue;
    const text = plainHeading(match[1]!);
    const bare = text.replace(/^[\d.)\s]+/, "").replace(/[:.]+$/, "");
    const key = bare.toLowerCase();
    if (bare.split(" ").length < 2 || GENERIC_HEADING.test(bare) || seen.has(key)) continue;
    seen.add(key);
    headings.push(text);
  }
  return headings;
}

function finalReplyIndex(rows: ReadonlyArray<MessagesTimelineRow>, promptIndex: number): number {
  let reply = -1;
  for (let index = promptIndex + 1; index < rows.length; index += 1) {
    const row = rows[index];
    if (row?.kind !== "message") continue;
    if (row.message.role === "user") break;
    if (row.message.role === "assistant") reply = index;
  }
  return reply;
}

/**
 * The prompt outline from `deriveDocsOutline`, plus up to two headings from each prompt's final
 * reply nested under it. Prompts always win the total cap, so headings only fill spare room.
 */
export function deriveDocsOutlineTree(
  items: ReadonlyArray<{
    readonly id: string;
    readonly rowIndex: number;
    readonly userText: string | null;
    readonly assistantText: string | null;
  }>,
  rows: ReadonlyArray<MessagesTimelineRow>,
): DocsOutlineItem[] {
  const prompts = deriveDocsOutline(items);
  const replies = new Map(items.map((item) => [item.id, item.assistantText]));
  let room = DOCS_OUTLINE_TOTAL_LIMIT - prompts.length;
  const outline: DocsOutlineItem[] = [];
  for (const prompt of prompts) {
    outline.push({ ...prompt, level: 1, targetId: prompt.id });
    const reply = replies.get(prompt.id);
    if (!reply || room <= 0) continue;
    const replyIndex = finalReplyIndex(rows, prompt.rowIndex);
    const replyRow = rows[replyIndex];
    if (!replyRow) continue;
    const headings = docsReplyHeadings(reply).slice(
      0,
      Math.min(DOCS_OUTLINE_HEADINGS_PER_PROMPT, room),
    );
    for (const [index, heading] of headings.entries()) {
      outline.push({
        id: `${prompt.id}#${index}`,
        rowIndex: replyIndex,
        title: clipText(heading, HEADING_CHARS),
        level: 2,
        targetId: replyRow.id,
        heading,
      });
    }
    room -= headings.length;
  }
  return outline;
}

/**
 * The prompt whose turn is being read: the last level-1 entry at or above the current row. At the
 * end of the thread the last turn is in view even when its prompt cannot scroll to the top, so it
 * wins there, the way a jump to it expects.
 */
export function resolveDocsOutlineActiveId(
  entries: ReadonlyArray<DocsOutlineItem>,
  currentRowIndex: number | null | undefined,
  atEnd = false,
): string | null {
  if (currentRowIndex == null) return null;
  let active: string | null = null;
  for (const entry of entries) {
    if (entry.level !== 1) continue;
    if (!atEnd && entry.rowIndex > currentRowIndex) break;
    active = entry.id;
  }
  return active;
}

/**
 * How far a heading sits below the top of its reply's row, so a jump can land on the heading.
 * 0 when the row is not rendered (virtualized away) or the heading cannot be found.
 */
export function docsOutlineHeadingOffset(
  viewport: Element | null | undefined,
  entry: DocsOutlineItem,
): number {
  if (!viewport || entry.heading === undefined) return 0;
  const row = viewport.querySelector(`[data-timeline-row-id="${CSS.escape(entry.targetId)}"]`);
  if (!row) return 0;
  const wanted = entry.heading.replace(/\s+/g, " ").trim();
  for (const heading of row.querySelectorAll("h1, h2")) {
    if (heading.textContent?.replace(/\s+/g, " ").trim() === wanted) {
      return heading.getBoundingClientRect().top - row.getBoundingClientRect().top;
    }
  }
  return 0;
}
