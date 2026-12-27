import type { WorkspaceLayout } from "@t3tools/contracts/settings";

import { setDocsModeActive } from "../docsMode";

let graphite = false;

/** Theme code reads this to paint Graphite's own palette over the saved theme. */
export function isGraphiteLookActive(): boolean {
  return graphite;
}

/** Returns whether the look changed, so the caller knows to re-apply the theme. */
export function applyLook(look: WorkspaceLayout): boolean {
  const docsChanged = setDocsModeActive(look === "docs");
  const next = look === "graphite";
  if (next === graphite) return docsChanged;
  graphite = next;
  if (typeof document !== "undefined") {
    if (next) document.documentElement.dataset.look = "graphite";
    else delete document.documentElement.dataset.look;
  }
  return true;
}
