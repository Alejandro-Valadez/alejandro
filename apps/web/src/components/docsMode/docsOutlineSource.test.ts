import { describe, expect, it } from "vite-plus/test";

import { deriveDocsOutline } from "./docsOutlineSource";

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
