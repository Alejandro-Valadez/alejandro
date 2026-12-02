import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "../../../test/render";
import { DocsCommentsPanel } from "./DocsCommentsPanel";
import { setDocsCommentsPanelOpen } from "./docsCommentsPanelStore";
import { docsCommentsFor, publishDocsCommentsForTest } from "./docsCommentsStore";

const filler = "This paragraph explains the background in more words than anyone needs. ".repeat(
  12,
);

function publishThread(jump: (rowId: string) => void) {
  const text = `${filler}\n\n1. Open **Settings**\n2. Turn off Docs mode\n\nNext: send me a screenshot.`;
  publishDocsCommentsForTest({
    threadId: "thread-1",
    comments: docsCommentsFor("message-1", text).map((comment) => ({
      ...comment,
      rowId: "row-1",
      messageId: "message-1",
      createdAt: "2026-11-29T15:14:00.000Z",
    })),
    jump,
  });
}

it("lists the thread's comments, filters For you, and jumps to the reply", async () => {
  await page.viewport(1600, 1000);
  const jump = vi.fn();
  publishThread(jump);
  try {
    await using _app = await render(<DocsCommentsPanel />);
    // Closed: no panel, but margin comments still shift the page.
    expect(document.querySelector("[data-docs-comments-panel]")).toBeNull();
    expect(document.documentElement.dataset.docsCommentLayout).toBe("margin");

    setDocsCommentsPanelOpen(true);
    const panel = page.getByRole("complementary", { name: "Comments" });
    await expect.element(panel).toBeVisible();
    expect(document.documentElement.dataset.docsCommentLayout).toBe("panel");
    const cards = panel.getByRole("button", { name: /Reply ·/ });
    await expect.element(cards.nth(1)).toBeVisible();
    expect(cards.all()).toHaveLength(2);

    await panel.getByRole("tab", { name: "For you" }).click();
    await expect
      .element(panel.getByRole("tab", { name: "For you" }))
      .toHaveAttribute("aria-selected", "true");
    expect(cards.all()).toHaveLength(1);
    await expect.element(panel.getByText("Do first:")).toBeVisible();
    await expect.element(panel.getByText("3 steps, starting with:")).not.toBeInTheDocument();

    await cards.first().click();
    expect(jump).toHaveBeenCalledWith("row-1");

    await panel.getByRole("button", { name: "Close comments" }).click();
    expect(document.querySelector("[data-docs-comments-panel]")).toBeNull();
  } finally {
    setDocsCommentsPanelOpen(false);
    publishDocsCommentsForTest(null);
  }
});
