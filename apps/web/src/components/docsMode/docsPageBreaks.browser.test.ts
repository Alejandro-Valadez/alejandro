import { expect, it } from "vite-plus/test";

import { clearDocsPagePush, DOCS_PAGE_MARGIN, flowDocsPages } from "./docsPageBreaks";

const PAGE = 1056;
const GAP = 10;

function crossesBreak(top: number, bottom: number) {
  const stride = PAGE + GAP;
  const page = Math.floor((top - GAP) / stride);
  const textEnd = GAP + page * stride + PAGE - DOCS_PAGE_MARGIN;
  return bottom > textEnd + 0.5;
}

it("moves whole paragraphs and prompts past page breaks and settles", () => {
  const scroller = document.createElement("div");
  scroller.className = "messages-timeline-scroll";
  scroller.style.cssText = `height: 600px; overflow: auto; --docs-page-height: ${PAGE}px; --docs-page-gap: ${GAP}px;`;
  const content = document.createElement("div");
  scroller.append(content);
  document.body.append(scroller);
  using _scroller = { [Symbol.dispose]: () => scroller.remove() };

  const addRow = (id: string, role: "user" | "assistant", heights: number[]) => {
    const row = document.createElement("div");
    row.dataset.timelineRowId = id;
    row.dataset.timelineRowKind = "message";
    row.dataset.messageRole = role;
    const body = document.createElement("div");
    if (role === "assistant") body.className = "chat-markdown";
    for (const height of heights) {
      const block = document.createElement("p");
      block.style.cssText = `height: ${height}px; margin: 12px 0;`;
      body.append(block);
    }
    row.append(body);
    content.append(row);
  };
  addRow("u1", "user", [60]);
  addRow("a1", "assistant", [200, 260, 240, 220, 180, 300]);
  addRow("u2", "user", [80]);
  addRow("a2", "assistant", [400, 500, 350]);

  let passes = 0;
  while (flowDocsPages(scroller) && passes < 10) passes += 1;
  expect(passes).toBeLessThan(10);
  expect(flowDocsPages(scroller)).toBe(false);

  const origin = scroller.getBoundingClientRect().top;
  for (const block of scroller.querySelectorAll("p")) {
    const rect = block.getBoundingClientRect();
    expect(crossesBreak(rect.top - origin, rect.bottom - origin)).toBe(false);
  }
  expect(scroller.querySelectorAll("[data-docs-page-push]").length).toBeGreaterThan(0);

  for (const element of scroller.querySelectorAll<HTMLElement>("[data-docs-page-push]")) {
    clearDocsPagePush(element);
  }
  expect(scroller.querySelector("[data-docs-page-push]")).toBeNull();
  for (const block of scroller.querySelectorAll<HTMLElement>("p")) {
    expect(block.style.marginTop).toBe("12px");
  }
});
