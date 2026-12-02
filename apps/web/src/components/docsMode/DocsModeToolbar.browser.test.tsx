import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "../../../test/render";
import { SidebarProvider } from "../ui/sidebar";
import { DOCS_SIDEBAR_OPEN_STORAGE_KEY } from "./docsChromePrefs";
import { clearDocsOutline, publishDocsOutline, publishDocsOutlineActive } from "./docsOutlineStore";
import {
  DocsModeRuler,
  DocsModeToolbar,
  DocsModeVerticalRuler,
  DocsStarterChips,
} from "./DocsModeToolbar";

function clearStorageAfter(): Disposable {
  return { [Symbol.dispose]: () => localStorage.clear() };
}

function DocsChrome(props: Partial<Parameters<typeof DocsModeToolbar>[0]>) {
  return (
    <SidebarProvider defaultOpen={false} storageKey={DOCS_SIDEBAR_OPEN_STORAGE_KEY}>
      <DocsModeToolbar title="Doc" {...props} />
      <DocsModeRuler />
      <DocsModeVerticalRuler />
    </SidebarProvider>
  );
}

it("starts with the tabs panel hidden and remembers when it is shown", async () => {
  using _storage = clearStorageAfter();
  await page.viewport(1280, 800);
  await using _app = await render(<DocsChrome />);
  const show = page.getByRole("button", { name: "Show tabs & outlines" }).last();
  await expect.element(show).toHaveAttribute("aria-expanded", "false");
  await show.click();
  await expect
    .element(page.getByRole("button", { name: "Hide tabs & outlines" }).last())
    .toHaveAttribute("aria-expanded", "true");
  expect(localStorage.getItem(DOCS_SIDEBAR_OPEN_STORAGE_KEY)).toBe("true");
});

it("keeps the outline available while the tabs panel is collapsed", async () => {
  using _storage = clearStorageAfter();
  // The outline sits in the gap left of the page, which narrow windows do not have.
  await page.viewport(1600, 1000);
  const jump = vi.fn();
  publishDocsOutline({
    threadId: "thread-1",
    entries: [
      {
        id: "prompt-1",
        rowIndex: 0,
        title: "First substantive prompt",
        level: 1,
        targetId: "prompt-1",
      },
      { id: "prompt-1#0", rowIndex: 1, title: "Root cause", level: 2, targetId: "reply-1" },
      {
        id: "prompt-2",
        rowIndex: 2,
        title: "Second substantive prompt",
        level: 1,
        targetId: "prompt-2",
      },
    ],
    jump,
  });
  publishDocsOutlineActive("thread-1", "prompt-2");
  try {
    await using _app = await render(<DocsChrome docsOutlineThreadId="thread-1" />);
    const floating = page.getByRole("complementary", { name: "Outline" });
    await expect.element(floating).toHaveAttribute("data-docs-floating-outline", "open");
    // Docs' "☰ Tab" pill reopens the panel; the section in view is marked current.
    await expect
      .element(floating.getByRole("button", { name: "Show tabs & outlines" }))
      .toHaveAttribute("data-docs-tabs-pill");
    await expect
      .element(floating.getByRole("button", { name: "Second substantive prompt" }))
      .toHaveAttribute("aria-current", "location");
    await expect
      .element(floating.getByRole("button", { name: "Root cause" }))
      .not.toHaveAttribute("aria-current");
    await floating.getByRole("button", { name: "First substantive prompt" }).click();
    expect(jump).toHaveBeenCalledOnce();

    await floating.getByRole("button", { name: "Hide outline" }).click();
    await expect.element(floating).toHaveAttribute("data-docs-floating-outline", "closed");
    await floating.getByRole("button", { name: "Show outline" }).click();
    await expect.element(floating).toHaveAttribute("data-docs-floating-outline", "open");
  } finally {
    clearDocsOutline("thread-1");
  }
});

it("toggles the ruler, side panel, and menus from View", async () => {
  using _storage = clearStorageAfter();
  await using _app = await render(<DocsChrome />);
  expect(document.querySelector("[data-docs-ruler]")).not.toBeNull();
  expect(document.querySelector("[data-docs-vertical-ruler]")).not.toBeNull();

  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Show ruler" }).click();
  await vi.waitFor(() => expect(document.querySelector("[data-docs-ruler]")).toBeNull());
  expect(document.querySelector("[data-docs-vertical-ruler]")).toBeNull();

  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Show side panel" }).click();
  await vi.waitFor(() =>
    expect(
      document
        .querySelector("[data-docs-side-panel-rail]")
        ?.getAttribute("data-docs-side-panel-rail"),
    ).toBe("closed"),
  );
  await page.getByRole("button", { name: "Show side panel" }).click();
  await expect.element(page.getByRole("button", { name: "Hide side panel" })).toBeVisible();

  await page.getByRole("button", { name: "Hide the menus" }).click();
  await expect
    .element(page.getByRole("button", { name: "View", exact: true }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "Show the menus" }).click();
  await expect.element(page.getByRole("button", { name: "View", exact: true })).toBeVisible();
});

it("runs the side panel apps", async () => {
  using _storage = clearStorageAfter();
  const onToggleThreadDetails = vi.fn();
  const onToggleTerminal = vi.fn();
  const onToggleRightPanel = vi.fn();
  await using _app = await render(
    <DocsChrome
      onToggleThreadDetails={onToggleThreadDetails}
      onToggleTerminal={onToggleTerminal}
      onToggleRightPanel={onToggleRightPanel}
      terminalOpen
    />,
  );
  const rail = page.getByRole("complementary", { name: "Side panel" });
  await rail.getByRole("button", { name: "Thread details" }).click();
  await rail.getByRole("button", { name: "Toggle terminal" }).click();
  await rail.getByRole("button", { name: "Toggle right panel" }).click();
  expect(onToggleThreadDetails).toHaveBeenCalledOnce();
  expect(onToggleTerminal).toHaveBeenCalledOnce();
  expect(onToggleRightPanel).toHaveBeenCalledOnce();
  await expect
    .element(rail.getByRole("button", { name: "Toggle terminal" }))
    .toHaveAttribute("aria-pressed", "true");
  await expect.element(rail.getByRole("button", { name: "Open a surface" })).toBeDisabled();
});

it("inserts a starter prompt", async () => {
  using _storage = clearStorageAfter();
  const onPick = vi.fn();
  await using _app = await render(<DocsStarterChips onPick={onPick} />);
  await page.getByRole("button", { name: "Fix a bug" }).click();
  expect(onPick).toHaveBeenCalledWith("Find and fix the bug where ");
});
