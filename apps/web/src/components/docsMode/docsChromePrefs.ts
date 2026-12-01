import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";

/** Docs mode keeps its own tabs-panel state so a fresh install opens to a bare page. */
export const DOCS_SIDEBAR_OPEN_STORAGE_KEY = "docs_thread_sidebar_open";

const DOCS_CHROME_DEFAULTS = {
  ruler: true,
  sidePanel: true,
  outline: true,
  menus: true,
  readingNotes: true,
  viewing: false,
} as const;

export type DocsChromePart = keyof typeof DOCS_CHROME_DEFAULTS;

/** View-menu toggles for the Docs chrome (ruler, side panel, menus), remembered per device. */
export function useDocsChromePref(part: DocsChromePart) {
  return useLocalStorage(`docs_chrome_${part}_visible`, DOCS_CHROME_DEFAULTS[part], Schema.Boolean);
}

export const DOCS_ZOOM_LEVELS = [50, 75, 90, 100, 125, 150, 200] as const;

/** The page zoom from the toolbar's 100% menu. */
export function useDocsZoom() {
  return useLocalStorage("docs_chrome_zoom", 100, Schema.Number);
}
