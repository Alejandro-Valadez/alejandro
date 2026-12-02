import { useSyncExternalStore } from "react";

/** Whether Docs' Comments panel (title-bar comment icon) is open. */
let open = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setDocsCommentsPanelOpen(next: boolean): void {
  if (next === open) return;
  open = next;
  emit();
}

export function toggleDocsCommentsPanel(): void {
  setDocsCommentsPanelOpen(!open);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDocsCommentsPanelOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}
