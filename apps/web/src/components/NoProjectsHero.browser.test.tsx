import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "../../test/render";
import { __setClientSettingsForTests, getClientSettings } from "../hooks/useSettings";
import { NoProjectsHeroView } from "./NoProjectsHero";
import { SidebarProvider } from "./ui/sidebar";

it.each([true, false])(
  "routes the empty Docs File menu with scratch support %s",
  async (supported) => {
    const startWithoutProject = vi.fn();
    const addProject = vi.fn();
    const previousSettings = getClientSettings();
    using _settings = { [Symbol.dispose]: () => __setClientSettingsForTests(previousSettings) };
    __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, workspaceLayout: "docs" });
    await using _app = await render(
      <SidebarProvider>
        <NoProjectsHeroView
          onAddProject={addProject}
          onStartWithoutProject={supported ? startWithoutProject : undefined}
        />
      </SidebarProvider>,
    );

    const file = page.getByRole("button", { name: "File", exact: true });
    await file.click();
    const newThread = page.getByRole("menuitem", { name: "New thread", exact: true });
    if (supported) {
      await newThread.click();
      expect(startWithoutProject).toHaveBeenCalledOnce();
      await file.click();
    } else {
      await expect.element(newThread).toHaveAttribute("aria-disabled", "true");
    }

    expect(addProject).not.toHaveBeenCalled();
    await page.getByRole("menuitem", { name: "Add project", exact: true }).click();
    expect(addProject).toHaveBeenCalledOnce();
  },
);
