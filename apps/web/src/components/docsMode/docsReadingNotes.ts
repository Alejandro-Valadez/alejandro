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
  let explicitNext: string | null = null;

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
    if (next && explicitNext === null) explicitNext = next[3]!.trim();
    prose.push(line);
  }

  const sentences = prose.flatMap((line) =>
    line
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean),
  );
  const action =
    explicitNext ??
    sentences.find((sentence) => ACTION_START.test(sentence)) ??
    (command ? `Run ${command}` : null);
  const gist = sentences.find((sentence) => wordCount(sentence) >= 4) ?? null;
  const time = TIME.exec(prose.join(" "));
  const done = sentences.find((sentence) => DONE_START.test(sentence)) ?? null;

  const lines: DocsReadingNoteLine[] = [];
  if (action) lines.push({ kind: "next", text: clipText(action, NOTE_CHARS) });
  else if (gist) lines.push({ kind: "gist", text: clipText(gist, NOTE_CHARS) });
  if (steps.length >= 2) {
    lines.push({ kind: "steps", text: clipText(steps[0]!, NOTE_CHARS), count: steps.length });
  }
  if (time && lines.length < 3) lines.push({ kind: "time", text: time[0].trim() });
  if (done && lines.length < 3 && done !== action && done !== gist) {
    lines.push({ kind: "done", text: clipText(done, NOTE_CHARS) });
  }
  if (lines.length === 1 && lines[0]!.kind === "next" && gist && gist !== action) {
    lines.push({ kind: "gist", text: clipText(gist, NOTE_CHARS) });
  }
  return lines.length > 0 ? lines : null;
}

export const DOCS_NOTE_AUTHORS = [
  { name: "Maya", color: "#1e8e3e" },
  { name: "Jordan", color: "#d93025" },
  { name: "Priya", color: "#9334e6" },
  { name: "Leo", color: "#e37400" },
  { name: "Sam", color: "#1a73e8" },
] as const;

/** A stable "random" commenter per message, so a note keeps its author across reloads. */
export function docsNoteAuthor(messageId: string): (typeof DOCS_NOTE_AUTHORS)[number] {
  let hash = 0;
  for (let index = 0; index < messageId.length; index += 1) {
    hash = (hash * 31 + messageId.charCodeAt(index)) | 0;
  }
  return DOCS_NOTE_AUTHORS[Math.abs(hash) % DOCS_NOTE_AUTHORS.length]!;
}
