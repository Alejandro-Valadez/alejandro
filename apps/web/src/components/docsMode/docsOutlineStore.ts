import { useSyncExternalStore } from "react";

import type { DocsOutlineEntry } from "./docsReadingNotes";

/** The open thread's outline, published by its timeline and shown under its tab in the sidebar. */
export interface DocsOutlineSnapshot {
  readonly threadId: string;
  readonly entries: ReadonlyArray<DocsOutlineEntry>;
  readonly jump: (entry: DocsOutlineEntry) => void;
}

let snapshot: DocsOutlineSnapshot | null = null;
const listeners = new Set<() => void>();

function sameEntries(a: ReadonlyArray<DocsOutlineEntry>, b: ReadonlyArray<DocsOutlineEntry>) {
  return (
    a.length === b.length &&
    a.every(
      (entry, index) =>
        entry.id === b[index]!.id &&
        entry.rowIndex === b[index]!.rowIndex &&
        entry.title === b[index]!.title,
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
  for (const listener of listeners) listener();
}

/** Clears the outline only if `threadId` still owns it, so a newer thread's outline survives. */
export function clearDocsOutline(threadId: string): void {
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
