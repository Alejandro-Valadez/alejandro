import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import type { WorkspaceLayout } from "@t3tools/contracts/settings";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../test/render";
import { SidebarProvider } from "../components/ui/sidebar";
import { __setClientSettingsForTests, getClientSettings } from "../hooks/useSettings";
import { getThemeSnapshot, readThemePreference, refreshTheme, setTheme } from "../hooks/useTheme";
import { installCustomTheme, parseThemeFile, toCanonicalThemeColor } from "../themePalette";
import { applyLook } from "./activeLook";
import {
  GRAPHITE_LOOK_THEME_ID,
  GRAPHITE_THEME_FILE,
  SAVED_GRAPHITE_THEME_ID,
} from "./graphiteTheme";
import { DocsLookMenu, SidebarLookMenu } from "./LookMenu";
import { toggleDocsLook } from "./looks";

const currentLook = () => getClientSettings().workspaceLayout;

function startWithLook(look: WorkspaceLayout): Disposable {
  const previous = getClientSettings();
  __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, workspaceLayout: look });
  return {
    [Symbol.dispose]: () => {
      __setClientSettingsForTests(previous);
      applyLook("standard");
      localStorage.clear();
      refreshTheme();
    },
  };
}

function showLook(look: WorkspaceLayout) {
  applyLook(look);
  refreshTheme();
}

describe("look menu", () => {
  it.each([
    { place: "sidebar", menu: <SidebarLookMenu /> },
    { place: "Docs toolbar", menu: <DocsLookMenu /> },
  ])("in the $place checks the current look and selects each other one", async ({ menu }) => {
    using _look = startWithLook("standard");
    await using _screen = await render(<SidebarProvider>{menu}</SidebarProvider>);
    let checked = "Regular";
    for (const [name, look] of [
      ["Graphite", "graphite"],
      ["Docs", "docs"],
      ["Regular", "standard"],
    ] as const) {
      await page.getByRole("button", { name: "Change look" }).click();
      await expect
        .element(page.getByRole("menuitemradio", { name: checked }))
        .toHaveAttribute("aria-checked", "true");
      await page.getByRole("menuitemradio", { name }).click();
      await expect.element(page.getByRole("menuitemradio")).not.toBeInTheDocument();
      expect(currentLook()).toBe(look);
      checked = name;
    }
  });
});

describe("Docs toggle", () => {
  it.each(["graphite", "standard"] as const)("returns to %s", async (look) => {
    using _look = startWithLook(look);
    await toggleDocsLook();
    expect(currentLook()).toBe("docs");
    await toggleDocsLook();
    expect(currentLook()).toBe(look);
  });
});

describe("Graphite theme", () => {
  it("paints its own colors without changing the saved theme, and leaves nothing behind", () => {
    using _look = startWithLook("standard");
    const root = document.documentElement;
    setTheme("ocean");
    const oceanCanvas = root.style.getPropertyValue("--app-theme-canvas");

    showLook("graphite");
    expect(root.dataset.look).toBe("graphite");
    expect(root.dataset.themeId).toBe(GRAPHITE_LOOK_THEME_ID);
    expect(root.style.getPropertyValue("--app-theme-canvas")).toBe(
      toCanonicalThemeColor(GRAPHITE_THEME_FILE.colors.canvas),
    );
    expect(root.classList.contains("dark")).toBe(true);
    expect(getThemeSnapshot().resolvedTheme).toBe("dark");
    expect(readThemePreference()).toBe("ocean");

    showLook("standard");
    expect(root.dataset.look).toBeUndefined();
    expect(root.dataset.themeId).toBe("ocean");
    expect(root.style.getPropertyValue("--app-theme-canvas")).toBe(oceanCanvas);
  });

  it("uses the stock theme in Regular when the saved theme is the old Graphite one", () => {
    using _look = startWithLook("standard");
    installCustomTheme({ ...parseThemeFile(GRAPHITE_THEME_FILE), id: SAVED_GRAPHITE_THEME_ID });
    setTheme(SAVED_GRAPHITE_THEME_ID);
    expect(document.documentElement.dataset.themeId).toBeUndefined();
    expect(readThemePreference()).toBe(SAVED_GRAPHITE_THEME_ID);
  });
});
