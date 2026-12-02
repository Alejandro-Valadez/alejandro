import * as Schema from "effect/Schema";
import { useEffect, useSyncExternalStore } from "react";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useStableCallback } from "../../hooks/useStableCallback";
import { deriveDocsComments, type DocsCommentDraft } from "./docsReadingNotes";

/** A margin comment with the reply it belongs to, as the Comments panel lists it. */
export interface DocsCommentEntry extends DocsCommentDraft {
  readonly rowId: string;
  readonly messageId: string;
  readonly createdAt: string;
}

/** The open thread's comments, published by its timeline for the Comments panel. */
export interface DocsCommentsSnapshot {
  readonly threadId: string;
  readonly comments: ReadonlyArray<DocsCommentEntry>;
  readonly jump: (rowId: string) => void;
}

const CACHE_LIMIT = 300;
const cache = new Map<string, { readonly text: string; readonly comments: DocsCommentDraft[] }>();

/** `deriveDocsComments`, cached per message so re-renders don't re-scan every reply. */
export function docsCommentsFor(messageId: string, text: string): ReadonlyArray<DocsCommentDraft> {
  const hit = cache.get(messageId);
  if (hit?.text === text) return hit.comments;
  const comments = deriveDocsComments(messageId, text);
  cache.delete(messageId);
  cache.set(messageId, { text, comments });
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return comments;
}

let snapshot: DocsCommentsSnapshot | null = null;
const listeners = new Set<() => void>();

function publish(next: DocsCommentsSnapshot | null): void {
  if (next === snapshot) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDocsComments(): DocsCommentsSnapshot | null {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => null,
  );
}

/** Test hook: lets a story or test show the panel without a timeline. */
export function publishDocsCommentsForTest(next: DocsCommentsSnapshot | null): void {
  publish(next);
}

export interface DocsCommentReply {
  readonly rowId: string;
  readonly message: { readonly id: string; readonly text: string; readonly createdAt: string };
}

/**
 * Publishes the comments on `replies` while mounted. `threadId` null publishes nothing (Docs mode
 * or reading notes are off).
 */
export function usePublishDocsComments(
  threadId: string | null,
  replies: ReadonlyArray<DocsCommentReply>,
  jump: (rowId: string) => void,
): void {
  const comments =
    threadId === null
      ? []
      : replies.flatMap((reply) =>
          docsCommentsFor(reply.message.id, reply.message.text).map(
            (comment): DocsCommentEntry => ({
              ...comment,
              rowId: reply.rowId,
              messageId: reply.message.id,
              createdAt: reply.message.createdAt,
            }),
          ),
        );
  const key = comments.map((comment) => `${comment.id}@${comment.rowId}`).join("|");
  const stableJump = useStableCallback(jump);
  const readComments = useStableCallback(() => comments);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers this thread's comments in the Comments panel's store while mounted
  useEffect(() => {
    // The key changes exactly when the comments do; an empty one has nothing to list.
    if (threadId === null || key === "") return;
    publish({ threadId, comments: readComments(), jump: stableJump });
    return () => {
      if (snapshot?.threadId === threadId) publish(null);
    };
  }, [threadId, key, readComments, stableJump]);
}

const RESOLVED_LIMIT = 400;
const ResolvedComments = Schema.Array(Schema.String);

/** Resolved comment ids (and, from older builds, whole message ids), remembered per device. */
export function useResolvedDocsComments() {
  const [resolved, setResolved] = useLocalStorage<ReadonlyArray<string>, ReadonlyArray<string>>(
    "docs_resolved_reading_notes",
    [],
    ResolvedComments,
  );
  const isResolved = (comment: { readonly id: string; readonly messageId?: string }) =>
    resolved.includes(comment.id) ||
    (comment.messageId !== undefined && resolved.includes(comment.messageId));
  const resolve = (id: string) =>
    setResolved((current) =>
      [...current.filter((entry) => entry !== id), id].slice(-RESOLVED_LIMIT),
    );
  return { isResolved, resolve };
}
