import { DEFAULT_CLIENT_SETTINGS, EnvironmentId } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "../../test/render";
import { openCommandPalette } from "../commandPaletteBus";
import { useScratchProject } from "../hooks/useScratchProject";
import { __setClientSettingsForTests, getClientSettings } from "../hooks/useSettings";
import { NoProjectsHero } from "./NoProjectsHero";
import { SidebarProvider } from "./ui/sidebar";

vi.mock("../commandPaletteBus", () => ({ openCommandPalette: vi.fn() }));
vi.mock("../hooks/useScratchProject", () => ({ useScratchProject: vi.fn() }));

it.each([true, false])(
  "routes the empty Docs File menu with scratch support %s",
  async (supported) => {
    const environmentId = EnvironmentId.make("test-environment");
    const startScratchThread = vi.fn().mockResolvedValue(null);
    vi.mocked(useScratchProject).mockReturnValue({
      scratchEnvironmentId: () => (supported ? environmentId : null),
      scratchWorkspaceRootFor: () => null,
      openScratchProject: vi.fn(),
      startScratchThread,
    });
    vi.mocked(openCommandPalette).mockClear();
    const previousSettings = getClientSettings();
    using _settings = { [Symbol.dispose]: () => __setClientSettingsForTests(previousSettings) };
    __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, workspaceLayout: "docs" });
    await using _app = await render(
      <SidebarProvider>
        <NoProjectsHero />
      </SidebarProvider>,
    );

    const file = page.getByRole("button", { name: "File", exact: true });
    await file.click();
    const newThread = page.getByRole("menuitem", { name: "New thread", exact: true });
    if (supported) {
      await newThread.click();
      expect(startScratchThread).toHaveBeenCalledWith(environmentId);
      await file.click();
    } else {
      await expect.element(newThread).toHaveAttribute("aria-disabled", "true");
    }

    expect(openCommandPalette).not.toHaveBeenCalled();
    await page.getByRole("menuitem", { name: "Add project", exact: true }).click();
    expect(openCommandPalette).toHaveBeenCalledWith({ open: "add-project" });
  },
);
