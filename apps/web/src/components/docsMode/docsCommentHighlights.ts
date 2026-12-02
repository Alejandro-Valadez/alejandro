/**
 * Docs' yellow comment highlights, painted with the CSS Custom Highlight API so the rendered
 * markdown is never touched. Every mounted comment registers the range it is anchored to; the
 * hovered or selected one moves to the stronger `docs-comment-active` highlight.
 */

const HIGHLIGHT = "docs-comment";
const ACTIVE_HIGHLIGHT = "docs-comment-active";

const ranges = new Map<string, Range>();
let activeId: string | null = null;
const activeListeners = new Set<() => void>();

function supported(): boolean {
  return typeof CSS !== "undefined" && Boolean(CSS.highlights) && typeof Highlight !== "undefined";
}

function paint(): void {
  if (!supported()) return;
  const normal: Range[] = [];
  const active: Range[] = [];
  for (const [id, range] of ranges) (id === activeId ? active : normal).push(range);
  if (normal.length > 0) CSS.highlights.set(HIGHLIGHT, new Highlight(...normal));
  else CSS.highlights.delete(HIGHLIGHT);
  if (active.length > 0) CSS.highlights.set(ACTIVE_HIGHLIGHT, new Highlight(...active));
  else CSS.highlights.delete(ACTIVE_HIGHLIGHT);
}

export function setDocsCommentRange(id: string, range: Range | null): void {
  if (range === null ? !ranges.has(id) : ranges.get(id) === range) return;
  if (range === null) ranges.delete(id);
  else ranges.set(id, range);
  paint();
}

export function setActiveDocsComment(id: string | null): void {
  if (id === activeId) return;
  activeId = id;
  paint();
  for (const listener of activeListeners) listener();
}

/** Clears the active comment only if `id` still holds it, so a newer hover survives. */
export function releaseActiveDocsComment(id: string): void {
  if (activeId === id) setActiveDocsComment(null);
}

export function subscribeActiveDocsComment(listener: () => void): () => void {
  activeListeners.add(listener);
  return () => activeListeners.delete(listener);
}

export function getActiveDocsComment(): string | null {
  return activeId;
}

export interface DocsCommentTextIndex {
  /** Letters and digits only, lowercased: rendered markdown drops or adds the rest. */
  readonly text: string;
  readonly nodes: ReadonlyArray<Text>;
  readonly offsets: ReadonlyArray<number>;
}

const WORD_CHAR = /[\p{L}\p{N}]/u;
const loose = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The element's letters and digits, plus the text node and offset each came from. */
export function indexDocsCommentText(root: Element): DocsCommentTextIndex {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const chars: string[] = [];
  const nodes: Text[] = [];
  const offsets: number[] = [];
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const value = node.data;
    for (let offset = 0; offset < value.length; offset += 1) {
      const char = value[offset]!;
      if (!WORD_CHAR.test(char)) continue;
      chars.push(char.toLowerCase());
      nodes.push(node);
      offsets.push(offset);
    }
  }
  return { text: chars.join(""), nodes, offsets };
}

const MIN_MATCH = 6;

function locate(
  index: DocsCommentTextIndex,
  needle: string,
  from: number,
): [number, number] | null {
  const wanted = loose(needle);
  if (wanted.length < MIN_MATCH) return null;
  const exact = index.text.indexOf(wanted, from);
  if (exact >= 0) return [exact, exact + wanted.length];
  // Rendered markdown can differ mid-sentence (file chips, shortened paths), so match the first
  // and last few words and take what lies between when it is about as long as the anchor.
  const words = needle.split(/\s+/).filter((word) => loose(word).length > 0);
  if (words.length < 6) return null;
  const prefix = loose(words.slice(0, 3).join(" "));
  const suffix = loose(words.slice(-3).join(" "));
  if (prefix.length < MIN_MATCH || suffix.length < MIN_MATCH) return null;
  const limit = wanted.length * 1.5 + 12;
  for (
    let start = index.text.indexOf(prefix, from);
    start >= 0;
    start = index.text.indexOf(prefix, start + 1)
  ) {
    const end = index.text.indexOf(suffix, start + prefix.length);
    if (end < 0) return null;
    if (end + suffix.length - start <= limit) return [start, end + suffix.length];
  }
  return null;
}

/** Finds an anchor (and optional end) in the rendered reply; null leaves the comment unhighlighted. */
export function findDocsCommentRange(
  index: DocsCommentTextIndex,
  anchor: string,
  anchorEnd: string | null,
): Range | null {
  const start = locate(index, anchor, 0);
  if (!start) return null;
  const end = anchorEnd && anchorEnd !== anchor ? locate(index, anchorEnd, start[1]) : null;
  const last = (end ?? start)[1] - 1;
  const range = document.createRange();
  range.setStart(index.nodes[start[0]]!, index.offsets[start[0]]!);
  range.setEnd(index.nodes[last]!, index.offsets[last]! + 1);
  return range;
}
