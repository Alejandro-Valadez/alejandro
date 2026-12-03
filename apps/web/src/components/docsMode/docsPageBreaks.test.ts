import { describe, expect, it } from "vite-plus/test";

import { docsPagePush, type DocsPageGeometry } from "./docsPageBreaks";

// Pages at 10..1066, 1076..2132; text areas 10..1010 (first page) and 1132..2076.
const page: DocsPageGeometry = { pageHeight: 1056, gap: 10, marginTop: 56, marginBottom: 56 };

describe("docsPagePush", () => {
  it("leaves a block that fits its page alone", () => {
    expect(docsPagePush(100, 300, page)).toBe(0);
    expect(docsPagePush(700, 310, page)).toBe(0);
  });

  it("moves a block that would cross the page edge to the next page's text area", () => {
    expect(docsPagePush(900, 200, page)).toBe(1132 - 900);
  });

  it("moves a block that starts in the bottom margin, the gap, or the next top margin", () => {
    expect(docsPagePush(1020, 20, page)).toBe(1132 - 1020);
    expect(docsPagePush(1070, 20, page)).toBe(1132 - 1070);
    expect(docsPagePush(1090, 20, page)).toBe(1132 - 1090);
  });

  it("lets a block taller than a page flow across the break", () => {
    expect(docsPagePush(400, 2000, page)).toBe(0);
  });

  it("starts a new prompt on the next page when it would begin low on this one", () => {
    expect(docsPagePush(800, 40, page)).toBe(0);
    expect(docsPagePush(800, 40, page, { startsTurn: true })).toBe(1132 - 800);
    expect(docsPagePush(600, 40, page, { startsTurn: true })).toBe(0);
  });
});
