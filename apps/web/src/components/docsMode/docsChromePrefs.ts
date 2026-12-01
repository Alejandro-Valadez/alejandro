import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";

/** Docs mode keeps its own tabs-panel state so a fresh install opens to a bare page. */
export const DOCS_SIDEBAR_OPEN_STORAGE_KEY = "docs_thread_sidebar_open";

const DOCS_CHROME_DEFAULTS = {
  ruler: true,
  sidePanel: true,
  menus: true,
} as const;

export type DocsChromePart = keyof typeof DOCS_CHROME_DEFAULTS;

/** View-menu toggles for the Docs chrome (ruler, side panel, menus), remembered per device. */
export function useDocsChromePref(part: DocsChromePart) {
  return useLocalStorage(`docs_chrome_${part}_visible`, DOCS_CHROME_DEFAULTS[part], Schema.Boolean);
}
