import { useSyncExternalStore } from "react";

import type { DocsOutlineItem } from "./docsOutline";

/** The open thread's outline, published by its timeline and shown under its tab in the sidebar. */
export interface DocsOutlineSnapshot {
  readonly threadId: string;
  readonly entries: ReadonlyArray<DocsOutlineItem>;
  readonly jump: (entry: DocsOutlineItem) => void;
}

let snapshot: DocsOutlineSnapshot | null = null;
/** The entry whose turn is in view, kept apart so scrolling never republishes the entries. */
let active: { readonly threadId: string; readonly id: string | null } | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function sameEntries(a: ReadonlyArray<DocsOutlineItem>, b: ReadonlyArray<DocsOutlineItem>) {
  return (
    a.length === b.length &&
    a.every(
      (entry, index) =>
        entry.id === b[index]!.id &&
        entry.rowIndex === b[index]!.rowIndex &&
        entry.title === b[index]!.title &&
        entry.level === b[index]!.level &&
        entry.targetId === b[index]!.targetId,
    )
  );
}

export function publishDocsOutline(next: DocsOutlineSnapshot | null): void {
  if (
    next !== null &&
    snapshot !== null &&
    next.threadId === snapshot.threadId &&
    next.jump === snapshot.jump &&
    sameEntries(next.entries, snapshot.entries)
  ) {
    return;
  }
  if (next === null && snapshot === null) return;
  snapshot = next;
  notify();
}

/** Marks the entry being read; called from the timeline's scroll handling, so it must be cheap. */
export function publishDocsOutlineActive(threadId: string, id: string | null): void {
  if (active?.threadId === threadId && active.id === id) return;
  active = { threadId, id };
  notify();
}

/** Clears the outline only if `threadId` still owns it, so a newer thread's outline survives. */
export function clearDocsOutline(threadId: string): void {
  if (active?.threadId === threadId) active = null;
  if (snapshot?.threadId === threadId) publishDocsOutline(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDocsOutline(threadId: string | null): DocsOutlineSnapshot | null {
  const current = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => null,
  );
  return threadId !== null && current?.threadId === threadId ? current : null;
}

export function useDocsOutlineActiveId(threadId: string | null): string | null {
  return useSyncExternalStore(
    subscribe,
    () => (threadId !== null && active?.threadId === threadId ? active.id : null),
    () => null,
  );
}
