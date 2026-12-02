/**
 * Docs mode's outline and margin "reading notes". Both are derived locally from the transcript, in
 * the spirit of the i-have-adhd output rules: lead with the next action, count the steps, surface
 * time estimates and wins. No model calls, so they cost nothing and appear instantly.
 */

const FENCE = /^\s*(```|~~~)/;

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(^|[^*\w])[*_]([^*_\n]+)[*_](?=[^*\w]|$)/g, "$1$2")
    .replace(/^\s{0,3}#{1,6}\s+/, "")
    .replace(/^\s*>\s?/, "")
    .replace(/^\s*[-*+]\s+(\[[ xX]\]\s+)?/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Cuts at a word boundary so a label never ends mid-word. */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–—-]+$/, "")}…`;
}

function firstSentence(text: string): string {
  const match = /^(.+?[.!?])(\s|$)/.exec(text);
  return (match?.[1] ?? text).trim();
}

export interface DocsOutlineSource {
  readonly id: string;
  readonly rowIndex: number;
  readonly userText: string | null;
}

export interface DocsOutlineEntry {
  readonly id: string;
  readonly rowIndex: number;
  readonly title: string;
}

export const DOCS_OUTLINE_LIMIT = 8;
const OUTLINE_MIN_WORDS = 4;
const OUTLINE_TITLE_CHARS = 52;

function outlineTitle(userText: string): string | null {
  const lines: string[] = [];
  let inFence = false;
  for (const raw of userText.split("\n")) {
    if (FENCE.test(raw)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) lines.push(stripInlineMarkdown(raw));
  }
  // Attachment and image references read as noise in a heading.
  const text = lines
    .join(" ")
    .replace(/\S+\.(png|jpe?g|gif|webp|txt|pdf)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (wordCount(text) < OUTLINE_MIN_WORDS) return null;
  let title = firstSentence(text);
  if (wordCount(title) < 3) title = text;
  title = clipText(title.replace(/[.!?]+$/, ""), OUTLINE_TITLE_CHARS);
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/**
 * A heading per substantive prompt. Short replies ("ok", "yes do it") are skipped, one-prompt
 * threads get no outline, and long threads keep the first prompt plus the most detailed ones.
 */
export function deriveDocsOutline(
  sources: ReadonlyArray<DocsOutlineSource>,
  limit = DOCS_OUTLINE_LIMIT,
): DocsOutlineEntry[] {
  const seen = new Set<string>();
  const candidates: Array<DocsOutlineEntry & { readonly weight: number; readonly order: number }> =
    [];
  for (const source of sources) {
    if (!source.userText) continue;
    const title = outlineTitle(source.userText);
    if (!title) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({
      id: source.id,
      rowIndex: source.rowIndex,
      title,
      weight: wordCount(source.userText),
      order: candidates.length,
    });
  }
  if (candidates.length < 2) return [];
  const kept =
    candidates.length <= limit
      ? candidates
      : [
          candidates[0]!,
          ...candidates
            .slice(1)
            .toSorted((a, b) => b.weight - a.weight || a.order - b.order)
            .slice(0, limit - 1),
        ].toSorted((a, b) => a.order - b.order);
  return kept.map(({ id, rowIndex, title }) => ({ id, rowIndex, title }));
}

export type DocsReadingNoteKind = "next" | "gist" | "steps" | "time" | "done";

export interface DocsReadingNoteLine {
  readonly kind: DocsReadingNoteKind;
  readonly text: string;
  /** For `steps`: how many numbered steps the reply has. */
  readonly count?: number;
  /** The plain text this line talks about, found again in the rendered reply to highlight it. */
  readonly anchor?: string;
  /** Where a multi-line anchor (a step list) ends. */
  readonly anchorEnd?: string;
}

/** Replies shorter than this read fine on their own, so they get no note. */
export const READING_NOTE_MIN_WORDS = 120;
const NOTE_CHARS = 120;

const ACTION_START =
  /^(run|open|tap|click|press|go to|install|quit|restart|reopen|try|use|send|type|paste|copy|edit|add|set|turn (on|off)|enable|disable|check|update|scroll|drag|sign in|log in|select|choose|pick|delete|remove|download|upload|start|stop|close|keep)\b/i;
const NEXT_LABEL = /^(next( step)?|to do|todo|action|do this)\s*[:—–-]\s*(.+)$/i;
const DONE_START =
  /^(done|fixed|added|installed|updated|published|verified|removed|built|shipped|merged|created|deleted|moved|renamed|restored|sent)\b/i;
const TIME =
  /\b((?:about|around|roughly|~)\s*)?(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+)?\s*(?:min(?:ute)?s?|hours?|hrs?|seconds?|secs?|days?))\b|\b(a few minutes|a couple of minutes|an afternoon|an hour|half an hour)\b/i;
const SHELL_FENCE = /^\s*(```|~~~)\s*(bash|sh|shell|zsh|console|powershell|ps1|pwsh|cmd|bat)?\s*$/i;

export function deriveDocsReadingNote(markdown: string): DocsReadingNoteLine[] | null {
  if (wordCount(markdown) < READING_NOTE_MIN_WORDS) return null;
  const prose: string[] = [];
  const steps: string[] = [];
  let command: string | null = null;
  let fence: { shell: boolean } | null = null;
  let explicitNext: { readonly text: string; readonly line: string } | null = null;

  for (const raw of markdown.split("\n")) {
    if (fence) {
      if (FENCE.test(raw)) fence = null;
      else if (fence.shell && command === null && raw.trim()) command = raw.trim();
      continue;
    }
    if (FENCE.test(raw)) {
      fence = { shell: SHELL_FENCE.test(raw) };
      continue;
    }
    const numbered = /^\s*\d+[.)]\s+(.+)$/.exec(raw);
    const line = stripInlineMarkdown(numbered ? numbered[1]! : raw);
    if (!line) continue;
    if (numbered) steps.push(line);
    const next = NEXT_LABEL.exec(line);
    if (next && explicitNext === null) explicitNext = { text: next[3]!.trim(), line };
    prose.push(line);
  }

  const sentences = prose.flatMap((line) =>
    line
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean),
  );
  const actionSentence = sentences.find((sentence) => ACTION_START.test(sentence)) ?? null;
  const action = explicitNext?.text ?? actionSentence ?? (command ? `Run ${command}` : null);
  const actionAnchor = explicitNext?.line ?? actionSentence ?? command;
  const gist = sentences.find((sentence) => wordCount(sentence) >= 4) ?? null;
  const time = TIME.exec(prose.join(" "));
  const timeSentence = sentences.find((sentence) => TIME.test(sentence));
  const done = sentences.find((sentence) => DONE_START.test(sentence)) ?? null;

  const lines: DocsReadingNoteLine[] = [];
  const anchored = (anchor: string | null | undefined) => (anchor ? { anchor } : {});
  if (action) {
    lines.push({ kind: "next", text: clipText(action, NOTE_CHARS), ...anchored(actionAnchor) });
  } else if (gist) lines.push({ kind: "gist", text: clipText(gist, NOTE_CHARS), anchor: gist });
  if (steps.length >= 2) {
    lines.push({
      kind: "steps",
      text: clipText(steps[0]!, NOTE_CHARS),
      count: steps.length,
      anchor: steps[0]!,
      anchorEnd: steps.at(-1)!,
    });
  }
  if (time && lines.length < 3) {
    lines.push({ kind: "time", text: time[0].trim(), ...anchored(timeSentence) });
  }
  if (done && lines.length < 3 && done !== action && done !== gist) {
    lines.push({ kind: "done", text: clipText(done, NOTE_CHARS), anchor: done });
  }
  if (lines.length === 1 && lines[0]!.kind === "next" && gist && gist !== action) {
    lines.push({ kind: "gist", text: clipText(gist, NOTE_CHARS), anchor: gist });
  }
  return lines.length > 0 ? lines : null;
}

/** Which margin comment a note line belongs to: one comment per passage, as in Docs. */
export type DocsCommentGroup = "first" | "steps" | "wrap";

const COMMENT_GROUP: Record<DocsReadingNoteKind, DocsCommentGroup> = {
  next: "first",
  gist: "first",
  steps: "steps",
  time: "wrap",
  done: "wrap",
};

export interface DocsCommentDraft {
  /** Stable per message and group, so resolving one comment survives reloads. */
  readonly id: string;
  readonly group: DocsCommentGroup;
  readonly lines: ReadonlyArray<DocsReadingNoteLine>;
  /** The reply text the comment is anchored to, or null when it has none. */
  readonly anchor: string | null;
  readonly anchorEnd: string | null;
  readonly author: DocsNoteAuthor;
}

/**
 * Splits a reply's reading note into separate Docs comments: "Do first", the step list, and
 * time/wins, each from a different commenter and anchored to the passage it talks about.
 */
export function deriveDocsComments(messageId: string, markdown: string): DocsCommentDraft[] {
  const lines = deriveDocsReadingNote(markdown);
  if (!lines) return [];
  const comments: DocsCommentDraft[] = [];
  for (const line of lines) {
    const group = COMMENT_GROUP[line.kind];
    const existing = comments.find((comment) => comment.group === group);
    if (existing) {
      comments[comments.indexOf(existing)] = { ...existing, lines: [...existing.lines, line] };
      continue;
    }
    comments.push({
      id: `${messageId}:${group}`,
      group,
      lines: [line],
      anchor: line.anchor ?? null,
      anchorEnd: line.anchorEnd ?? null,
      author: docsNoteAuthor(messageId, comments.length),
    });
  }
  return comments;
}

export interface DocsNoteAuthor {
  readonly name: string;
  /** Shirt color, also the fallback accent. */
  readonly color: string;
  readonly background: string;
  readonly skin: string;
  readonly hair: string;
  readonly hairStyle: "bun" | "short" | "long" | "curly" | "buzz";
}

export const DOCS_NOTE_AUTHORS: ReadonlyArray<DocsNoteAuthor> = [
  {
    name: "Maya Chen",
    color: "#1e8e3e",
    background: "#ceead6",
    skin: "#f3cfb1",
    hair: "#2b2321",
    hairStyle: "bun",
  },
  {
    name: "Jordan Reyes",
    color: "#d93025",
    background: "#fad2cf",
    skin: "#c98e66",
    hair: "#3b2a20",
    hairStyle: "short",
  },
  {
    name: "Priya Patel",
    color: "#9334e6",
    background: "#e9d2fd",
    skin: "#b9805a",
    hair: "#1d1615",
    hairStyle: "long",
  },
  {
    name: "Leo Martin",
    color: "#e37400",
    background: "#feefc3",
    skin: "#f5d6bf",
    hair: "#b5651d",
    hairStyle: "curly",
  },
  {
    name: "Sam Okafor",
    color: "#1a73e8",
    background: "#d2e3fc",
    skin: "#7a4e33",
    hair: "#121212",
    hairStyle: "buzz",
  },
];

/**
 * A stable "random" commenter per message, so a note keeps its author across reloads. `offset`
 * picks the next commenters along, so a reply's comments come from different people.
 */
export function docsNoteAuthor(messageId: string, offset = 0): DocsNoteAuthor {
  let hash = 0;
  for (let index = 0; index < messageId.length; index += 1) {
    hash = (hash * 31 + messageId.charCodeAt(index)) | 0;
  }
  return DOCS_NOTE_AUTHORS[(Math.abs(hash) + offset) % DOCS_NOTE_AUTHORS.length]!;
}
