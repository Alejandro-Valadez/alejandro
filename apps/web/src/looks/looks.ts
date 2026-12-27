import { WorkspaceLayout } from "@t3tools/contracts/settings";
import { msg, type Msg } from "gt-react";

import { readLocalStorageValue, setLocalStorageItem } from "../hooks/useLocalStorage";
import { getClientSettings, updateClientSettings, useClientSettings } from "../hooks/useSettings";

const LOOK_BEFORE_DOCS_STORAGE_KEY = "t3code:look-before-docs";

export const LOOKS: ReadonlyArray<{
  readonly id: WorkspaceLayout;
  readonly label: string | Msg;
  readonly command: string | Msg;
}> = [
  {
    id: "standard",
    label: msg({ context: "app look: the stock T3 Code interface" })`Regular`,
    command: msg("Switch to the Regular look"),
  },
  {
    id: "graphite",
    label: msg({ context: "app look: dark gray interface" })`Graphite`,
    command: msg("Switch to the Graphite look"),
  },
  {
    id: "docs",
    label: msg({ context: "app look: document editor" })`Docs`,
    command: msg("Switch to the Docs look"),
  },
];

export function useGraphiteLook(): boolean {
  return useClientSettings((settings) => settings.workspaceLayout === "graphite");
}

/** Every look change goes through here, so leaving Docs can return to the look before it. */
export function selectLook(look: WorkspaceLayout): Promise<void> {
  const current = getClientSettings().workspaceLayout;
  if (look === "docs" && current !== "docs") {
    try {
      setLocalStorageItem(LOOK_BEFORE_DOCS_STORAGE_KEY, current, WorkspaceLayout);
    } catch (error) {
      // The look still changes; leaving Docs then falls back to Regular.
      console.error("Could not remember the look used before Docs.", error);
    }
  }
  return updateClientSettings({ workspaceLayout: look });
}

export function toggleDocsLook(): Promise<void> {
  if (getClientSettings().workspaceLayout !== "docs") return selectLook("docs");
  const previous = readLocalStorageValue(LOOK_BEFORE_DOCS_STORAGE_KEY, "standard", WorkspaceLayout);
  return selectLook(previous === "docs" ? "standard" : previous);
}
