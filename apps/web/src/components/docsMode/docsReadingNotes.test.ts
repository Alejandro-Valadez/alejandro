import { describe, expect, it } from "vite-plus/test";

import {
  deriveDocsOutline,
  deriveDocsReadingNote,
  docsNoteAuthor,
  DOCS_NOTE_AUTHORS,
} from "./docsReadingNotes";

const source = (id: string, userText: string, rowIndex = 0) => ({ id, rowIndex, userText });

describe("deriveDocsOutline", () => {
  it("skips short prompts and gives one-prompt threads no outline", () => {
    expect(deriveDocsOutline([source("a", "Fix the login page so it stops flashing")])).toEqual([]);
    expect(
      deriveDocsOutline([
        source("a", "Fix the login page so it stops flashing", 0),
        source("b", "ok", 4),
        source("c", "yes do it", 6),
        source("d", "Now add **dark mode** to the settings page. Then test it.", 9),
      ]),
    ).toEqual([
      { id: "a", rowIndex: 0, title: "Fix the login page so it stops flashing" },
      { id: "d", rowIndex: 9, title: "Now add dark mode to the settings page" },
    ]);
  });

  it("keeps the first prompt and the most detailed ones when a thread is long", () => {
    const prompts = Array.from({ length: 12 }, (_, index) =>
      source(
        `p${index}`,
        `Please handle prompt number ${index} ${"detail ".repeat(index === 5 ? 1 : index)}`,
        index,
      ),
    );
    const outline = deriveDocsOutline(prompts, 4);
    expect(outline.map((entry) => entry.id)).toEqual(["p0", "p9", "p10", "p11"]);
  });

  it("clips long titles at a word boundary", () => {
    const [first] = deriveDocsOutline([
      source(
        "a",
        "make the sidebar remember which projects are collapsed across restarts and devices",
      ),
      source("b", "and also make the outline entries jump to the right message"),
    ]);
    expect(first!.title.endsWith("…")).toBe(true);
    expect(first!.title.length).toBeLessThanOrEqual(52);
    expect(first!.title.startsWith("Make the sidebar")).toBe(true);
  });
});

describe("deriveDocsReadingNote", () => {
  const filler = "This paragraph explains the background in more words than anyone needs. ".repeat(
    12,
  );

  it("leaves short replies alone", () => {
    expect(deriveDocsReadingNote("Done. Run the tests.")).toBeNull();
  });

  it("leads with the next action, counts steps, and finds the time estimate", () => {
    const note = deriveDocsReadingNote(
      `${filler}\n\n1. Open **Settings**\n2. Turn off Docs mode\n3. Restart the app\n\nThis takes about 5 minutes.\n\nNext: send me a screenshot.`,
    );
    expect(note).toEqual([
      { kind: "next", text: "send me a screenshot." },
      { kind: "steps", text: "Open Settings", count: 3 },
      { kind: "time", text: "about 5 minutes" },
    ]);
  });

  it("falls back to a shell command, then to the gist", () => {
    expect(deriveDocsReadingNote(`${filler}\n\n\`\`\`bash\npnpm test\n\`\`\``)?.[0]).toEqual({
      kind: "next",
      text: "Run pnpm test",
    });
    expect(deriveDocsReadingNote(filler)?.[0]?.kind).toBe("gist");
  });
});

it("gives each message a stable commenter", () => {
  expect(docsNoteAuthor("message-1")).toBe(docsNoteAuthor("message-1"));
  expect(DOCS_NOTE_AUTHORS).toContain(docsNoteAuthor("message-2"));
});
