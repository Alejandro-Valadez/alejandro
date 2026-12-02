import { useGT } from "gt-react";
import { CheckIcon, EllipsisVerticalIcon } from "lucide-react";
import { memo, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";

import { useStableCallback } from "../../hooks/useStableCallback";
import { observeResize } from "../../lib/observeResize";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { useDocsChromePref } from "./docsChromePrefs";
import {
  findDocsCommentRange,
  getActiveDocsComment,
  indexDocsCommentText,
  releaseActiveDocsComment,
  setActiveDocsComment,
  setDocsCommentRange,
  subscribeActiveDocsComment,
} from "./docsCommentHighlights";
import { docsCommentsFor, useResolvedDocsComments } from "./docsCommentsStore";
import type {
  DocsCommentDraft,
  DocsCommentGroup,
  DocsNoteAuthor,
  DocsReadingNoteLine,
} from "./docsReadingNotes";
import "./docsComments.css";

const CARD_GAP = 8;

/** Commenters "read" the reply for a minute or two, so their stamps trail it a little. */
const GROUP_DELAY_MINUTES: Record<DocsCommentGroup, number> = { first: 1, steps: 2, wrap: 4 };

let timeFormat: Intl.DateTimeFormat | null = null;
let dayFormat: Intl.DateTimeFormat | null = null;

/** Docs' comment stamp: "3:14 PM Nov 29". */
export function formatDocsCommentTime(createdAt: string, group: DocsCommentGroup): string {
  const time = Date.parse(createdAt);
  if (Number.isNaN(time)) return "";
  const date = new Date(time + GROUP_DELAY_MINUTES[group] * 60_000);
  timeFormat ??= new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  dayFormat ??= new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  return `${timeFormat.format(date)} ${dayFormat.format(date)}`;
}

export function useActiveDocsComment(): string | null {
  return useSyncExternalStore(subscribeActiveDocsComment, getActiveDocsComment, () => null);
}

function Hair({ author }: { author: DocsNoteAuthor }) {
  const fill = author.hair;
  switch (author.hairStyle) {
    case "bun":
      return (
        <>
          <circle cx="16" cy="5.2" r="3.4" fill={fill} />
          <path
            d="M8.6 15c-.4-5.6 2.6-8.6 7.4-8.6s7.8 3 7.4 8.6c-1.4-3.4-4-5-7.4-5s-6 1.6-7.4 5Z"
            fill={fill}
          />
        </>
      );
    case "short":
      return (
        <path
          d="M8.8 14c-.3-5.2 2.8-8 7.2-8s7.5 2.8 7.2 8c-1-2.6-2.6-3.6-4.4-3.6-1.6 0-2.4.8-4.4.8s-3.8-1.6-5.6 2.8Z"
          fill={fill}
        />
      );
    case "long":
      return (
        <path
          d="M8.2 24.5V14c0-5.4 3.2-8.2 7.8-8.2s7.8 2.8 7.8 8.2v10.5h-2.6V13.4c-1.6-1.6-3.2-2.6-5.2-3.2-1.2 1.6-3.4 3-5.2 3.4v10.9Z"
          fill={fill}
        />
      );
    case "curly":
      return (
        <g fill={fill}>
          <circle cx="10.4" cy="11.4" r="2.6" />
          <circle cx="12.6" cy="8" r="2.8" />
          <circle cx="16.2" cy="6.8" r="3" />
          <circle cx="19.8" cy="8" r="2.8" />
          <circle cx="21.8" cy="11.4" r="2.6" />
        </g>
      );
    case "buzz":
      return (
        <path
          d="M9 13.4c0-4.6 3-7.2 7-7.2s7 2.6 7 7.2c-1.8-2.2-4.2-3-7-3s-5.2.8-7 3Z"
          fill={fill}
          opacity="0.85"
        />
      );
  }
}

/** A made-up commenter's face, drawn in place so it works offline and costs no request. */
export function DocsCommentAvatar({ author }: { author: DocsNoteAuthor }) {
  return (
    <svg data-docs-comment-avatar viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill={author.background} />
      <path
        d="M5.5 29.5c1.4-5 5.4-7.6 10.5-7.6s9.1 2.6 10.5 7.6A15.9 15.9 0 0 1 16 32a15.9 15.9 0 0 1-10.5-2.5Z"
        fill={author.color}
      />
      <rect x="13.6" y="18.4" width="4.8" height="4.6" rx="2" fill={author.skin} />
      <ellipse cx="16" cy="14.2" rx="6.6" ry="7.2" fill={author.skin} />
      <Hair author={author} />
      <circle cx="13.4" cy="14.6" r="0.9" fill="currentColor" />
      <circle cx="18.6" cy="14.6" r="0.9" fill="currentColor" />
      <path
        d="M13.9 17.6q2.1 1.7 4.2 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DocsCommentByline({
  comment,
  createdAt,
}: {
  comment: DocsCommentDraft;
  createdAt: string;
}) {
  return (
    <>
      <DocsCommentAvatar author={comment.author} />
      <span data-docs-comment-byline>
        <strong>{comment.author.name}</strong>
        <time dateTime={createdAt}>{formatDocsCommentTime(createdAt, comment.group)}</time>
      </span>
    </>
  );
}

export function DocsCommentBody({ lines }: { lines: ReadonlyArray<DocsReadingNoteLine> }) {
  const gt = useGT();
  const label = (line: DocsReadingNoteLine) => {
    switch (line.kind) {
      case "next":
        return gt`Do first:`;
      case "gist":
        return gt`Gist:`;
      case "steps":
        return gt`${{ count: line.count ?? 0 }} steps, starting with:`;
      case "time":
        return gt`Time:`;
      case "done":
        return gt`Win:`;
    }
  };
  return (
    <span data-docs-comment-body>
      {lines.map((line) => (
        <span key={line.kind} data-docs-comment-kind={line.kind}>
          <b>{label(line)}</b> {line.text}
        </span>
      ))}
    </span>
  );
}

const DocsCommentCard = memo(function DocsCommentCard({
  comment,
  createdAt,
  top,
  onResolve,
}: {
  comment: DocsCommentDraft;
  createdAt: string;
  top: number | undefined;
  onResolve: (id: string) => void;
}) {
  const gt = useGT();
  const [, setReadingNotes] = useDocsChromePref("readingNotes");
  const active = useActiveDocsComment() === comment.id;
  const release = () => releaseActiveDocsComment(comment.id);
  return (
    <article
      data-docs-comment
      data-docs-comment-group={comment.group}
      data-active={active || undefined}
      tabIndex={0}
      aria-label={gt`Comment from ${{ name: comment.author.name }}`}
      style={
        top === undefined ? undefined : ({ "--docs-comment-top": `${top}px` } as CSSProperties)
      }
      onPointerEnter={() => setActiveDocsComment(comment.id)}
      onPointerLeave={(event) => {
        if (!event.currentTarget.contains(document.activeElement)) release();
      }}
      onFocus={() => setActiveDocsComment(comment.id)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) release();
      }}
    >
      <header>
        <DocsCommentByline comment={comment} createdAt={createdAt} />
        <span data-docs-comment-actions>
          <SharedTooltipTrigger
            render={
              <button
                type="button"
                data-docs-comment-resolve
                aria-label={gt`Mark as resolved and hide discussion`}
                onClick={() => onResolve(comment.id)}
              >
                <CheckIcon />
              </button>
            }
            label={gt`Mark as resolved and hide discussion`}
            side="bottom"
          />
          <Menu>
            <SharedTooltipTrigger
              render={
                <MenuTrigger data-docs-comment-more aria-label={gt`More options`}>
                  <EllipsisVerticalIcon />
                </MenuTrigger>
              }
              label={gt`More options`}
              side="bottom"
            />
            <MenuPopup align="end" side="bottom" sideOffset={4}>
              <MenuItem onClick={() => onResolve(comment.id)}>{gt`Resolve`}</MenuItem>
              <MenuItem onClick={() => setReadingNotes(false)}>{gt`Hide reading notes`}</MenuItem>
            </MenuPopup>
          </Menu>
        </span>
      </header>
      <DocsCommentBody lines={comment.lines} />
    </article>
  );
});

const sameTops = (a: ReadonlyArray<number> | null, b: ReadonlyArray<number> | null) =>
  a === b || (a !== null && b !== null && a.length === b.length && a.every((v, i) => v === b[i]));

/**
 * Docs-style comments beside a long reply: one per passage, each from a different commenter, with
 * the passage highlighted. In the margin they line up with their passages; on narrow pages they
 * stack under the reply.
 */
export const DocsReadingNote = memo(function DocsReadingNote({
  message,
}: {
  message: { readonly id: string; readonly text: string; readonly createdAt: string };
}) {
  const { isResolved, resolve } = useResolvedDocsComments();
  const onResolve = useStableCallback(resolve);
  const comments = docsCommentsFor(message.id, message.text).filter(
    (comment) => !isResolved({ id: comment.id, messageId: message.id }),
  );
  const columnRef = useRef<HTMLDivElement>(null);
  const [tops, setTops] = useState<ReadonlyArray<number> | null>(null);
  const key = comments.map((comment) => comment.id).join("|");
  const readComments = useStableCallback(() => comments);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- paints the anchors as CSS highlights and measures them to line the cards up, re-measuring only on resize
  useEffect(() => {
    const column = columnRef.current;
    const lane = column?.parentElement?.querySelector(":scope > .chat-content-lane");
    // The key changes exactly when the comments do; an empty one renders no cards.
    if (!column || !lane || key === "") return;
    const current = readComments();
    const ranges = new Map<string, Range | null>();
    let indexedRoot: Element | null = null;
    const anchorRanges = () => {
      const root = lane.querySelector("[data-thread-find-text]");
      const stale =
        root !== indexedRoot ||
        [...ranges.values()].some((range) => range !== null && !range.startContainer.isConnected);
      if (!stale) return;
      indexedRoot = root;
      const index = root ? indexDocsCommentText(root) : null;
      for (const comment of current) {
        const range =
          index && comment.anchor
            ? findDocsCommentRange(index, comment.anchor, comment.anchorEnd)
            : null;
        ranges.set(comment.id, range);
        setDocsCommentRange(comment.id, range);
      }
    };
    const layout = () => {
      anchorRanges();
      if (getComputedStyle(column).position !== "absolute") {
        setTops((previous) => (previous === null ? previous : null));
        return;
      }
      const cards = [...column.querySelectorAll<HTMLElement>(":scope > [data-docs-comment]")];
      const base = column.getBoundingClientRect().top;
      const replyTop = lane.getBoundingClientRect().top - base;
      const placed = current
        .map((comment, index) => {
          const range = ranges.get(comment.id);
          const rect = range ? range.getBoundingClientRect() : null;
          return { index, top: rect && rect.height > 0 ? rect.top - base : null };
        })
        .map((entry, _, all) => ({
          ...entry,
          top: entry.top ?? all.find((other) => other.top !== null)?.top ?? replyTop,
        }))
        .toSorted((a, b) => a.top - b.top || a.index - b.index);
      const next: number[] = Array.from({ length: current.length }, () => 0);
      let bottom = Number.NEGATIVE_INFINITY;
      for (const entry of placed) {
        const top = Math.round(Math.max(entry.top, bottom + CARD_GAP));
        next[entry.index] = top;
        bottom = top + (cards[entry.index]?.offsetHeight ?? 0);
      }
      setTops((previous) => (sameTops(previous, next) ? previous : next));
    };
    const cards = [...column.querySelectorAll(":scope > [data-docs-comment]")];
    const stop = observeResize([lane, column, ...cards], layout);
    return () => {
      stop();
      for (const comment of current) {
        setDocsCommentRange(comment.id, null);
        releaseActiveDocsComment(comment.id);
      }
    };
  }, [key, readComments]);

  if (comments.length === 0) return null;
  return (
    <div ref={columnRef} data-docs-comments>
      {comments.map((comment, index) => (
        <DocsCommentCard
          key={comment.id}
          comment={comment}
          createdAt={message.createdAt}
          top={tops?.[index]}
          onResolve={onResolve}
        />
      ))}
    </div>
  );
});
