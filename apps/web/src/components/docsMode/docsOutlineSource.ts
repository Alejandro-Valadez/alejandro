/**
 * Docs mode outline, derived locally from the transcript. No model calls, so it costs nothing and
 * appears instantly.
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
