import { useGT } from "gt-react";
import { XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { useDocsChromePref } from "./docsChromePrefs";
import { releaseActiveDocsComment, setActiveDocsComment } from "./docsCommentHighlights";
import { setDocsCommentsPanelOpen, useDocsCommentsPanelOpen } from "./docsCommentsPanelStore";
import {
  useDocsComments,
  useResolvedDocsComments,
  type DocsCommentEntry,
} from "./docsCommentsStore";
import { DocsCommentBody, DocsCommentByline, useActiveDocsComment } from "./DocsReadingNote";
import "./docsComments.css";

type DocsCommentsTab = "all" | "forYou";

/** "For you": the comments that tell you what to do. */
const isForYou = (comment: DocsCommentEntry) =>
  comment.group === "first" && comment.lines.some((line) => line.kind === "next");

/**
 * Docs' right-side Comments panel: every comment on the open thread, newest reply last. It also
 * marks the root so the page makes room for margin comments (the 60/40 layout) or for itself.
 */
export function DocsCommentsPanel() {
  const gt = useGT();
  const open = useDocsCommentsPanelOpen();
  const snapshot = useDocsComments();
  const { isResolved } = useResolvedDocsComments();
  const [readingNotes, setReadingNotes] = useDocsChromePref("readingNotes");
  const [tab, setTab] = useState<DocsCommentsTab>("all");
  const activeId = useActiveDocsComment();
  const comments = (snapshot?.comments ?? []).filter((comment) => !isResolved(comment));
  const mode = open ? "panel" : comments.length > 0 ? "margin" : null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mirrors the comment layout onto <html> so CSS can shift the page beside them
  useEffect(() => {
    if (mode === null) return;
    const root = document.documentElement;
    root.dataset.docsCommentLayout = mode;
    return () => {
      if (root.dataset.docsCommentLayout === mode) delete root.dataset.docsCommentLayout;
    };
  }, [mode]);

  if (!open) return null;
  const shown = tab === "forYou" ? comments.filter(isForYou) : comments;
  const close = () => setDocsCommentsPanelOpen(false);
  const tabButton = (id: DocsCommentsTab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      data-docs-comments-tab={id}
      onClick={() => setTab(id)}
    >
      {label}
    </button>
  );

  return createPortal(
    <aside
      data-docs-comments-panel
      aria-label={gt`Comments`}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <header>
        <h2>{gt`Comments`}</h2>
        <SharedTooltipTrigger
          render={
            <button
              type="button"
              data-docs-comments-close
              aria-label={gt`Close comments`}
              onClick={close}
            >
              <XIcon />
            </button>
          }
          label={gt`Close`}
          side="bottom"
        />
      </header>
      <div role="tablist" data-docs-comments-tabs aria-label={gt`Comment filters`}>
        {tabButton("all", gt`All comments`)}
        {tabButton("forYou", gt`For you`)}
      </div>
      <div data-docs-comments-list role="tabpanel">
        {!readingNotes ? (
          <div data-docs-comments-empty>
            <p>{gt`Reading notes are hidden.`}</p>
            <button type="button" onClick={() => setReadingNotes(true)}>
              {gt`Show reading notes`}
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div data-docs-comments-empty>
            <p>
              {tab === "forYou"
                ? gt`Nothing needs you right now.`
                : gt`Long replies get comments here.`}
            </p>
          </div>
        ) : (
          <ol>
            {shown.map((comment) => (
              <li key={comment.id}>
                <button
                  type="button"
                  data-docs-panel-comment
                  data-active={activeId === comment.id || undefined}
                  onClick={() => {
                    setActiveDocsComment(comment.id);
                    snapshot?.jump(comment.rowId);
                  }}
                  onPointerEnter={() => setActiveDocsComment(comment.id)}
                  onPointerLeave={() => releaseActiveDocsComment(comment.id)}
                >
                  <span data-docs-panel-comment-context>
                    {gt`Reply`} · {comment.anchor ?? comment.lines[0]?.text}
                  </span>
                  <span data-docs-panel-comment-byline>
                    <DocsCommentByline comment={comment} createdAt={comment.createdAt} />
                  </span>
                  <DocsCommentBody lines={comment.lines} />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>,
    document.body,
  );
}
