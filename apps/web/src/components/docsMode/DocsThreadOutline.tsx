import { parseScopedThreadKey } from "@t3tools/client-runtime/environment";
import { useGT } from "gt-react";
import { ChevronDownIcon, ChevronUpIcon, EllipsisVerticalIcon, ListIcon } from "lucide-react";
import type { MouseEvent as ReactMouseEvent } from "react";

import { useQuietThreadShell } from "../../state/entities";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { useSidebar } from "../ui/sidebar";
import { useDocsChromePref } from "./docsChromePrefs";
import type { DocsOutlineItem } from "./docsOutline";
import { useDocsOutline, useDocsOutlineActiveId } from "./docsOutlineStore";
import "./docsTabs.css";

/** Docs' tab icon: a page with lines of text. */
export function DocsTabIcon() {
  return (
    <svg data-docs-tab-icon viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm0 16H5V5h14v14ZM7 15h7v2H7v-2Zm0-4h10v2H7v-2Zm0-4h10v2H7V7Z"
      />
    </svg>
  );
}

/** The "⋮" on the open tab; it opens the same menu a right click does. */
export function DocsTabMoreButton({
  onOpen,
}: {
  readonly onOpen: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}) {
  const gt = useGT();
  return (
    <SharedTooltipTrigger
      render={
        <button
          type="button"
          data-docs-tab-more
          aria-label={gt`Tab options`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onOpen(event);
          }}
          // Keeps the row from starting a drag or a sweep.
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        />
      }
      label={gt`Tab options`}
      side="right"
    >
      <EllipsisVerticalIcon />
    </SharedTooltipTrigger>
  );
}

function DocsOutlineList({
  entries,
  jump,
  activeId,
}: {
  readonly entries: ReadonlyArray<DocsOutlineItem>;
  readonly jump: (entry: DocsOutlineItem) => void;
  readonly activeId: string | null;
}) {
  return (
    <ol>
      {entries.map((entry) => (
        <li key={entry.id} data-docs-outline-level={entry.level}>
          <button
            type="button"
            aria-current={entry.id === activeId ? "location" : undefined}
            onClick={() => jump(entry)}
          >
            {entry.title}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Docs' outline under the open tab: one entry per substantive prompt, the one in view in blue. */
export function DocsThreadOutline({ threadKey }: { threadKey: string }) {
  const gt = useGT();
  const outline = useDocsOutline(threadKey);
  const activeId = useDocsOutlineActiveId(threadKey);
  if (!outline || outline.entries.length === 0) return null;
  return (
    <nav data-docs-outline aria-label={gt`Outline`}>
      <DocsOutlineList entries={outline.entries} jump={outline.jump} activeId={activeId} />
    </nav>
  );
}

/**
 * Docs' collapsed tabs panel: a "☰ Tab name" pill that reopens the panel, with the open thread's
 * outline kept under it in the canvas gap (hideable, like View > Show outline).
 */
export function DocsFloatingOutline({
  threadKey,
  tabsSidebarVisible,
}: {
  readonly threadKey: string | null | undefined;
  readonly tabsSidebarVisible: boolean;
}) {
  const gt = useGT();
  const { toggleSidebar } = useSidebar();
  const outline = useDocsOutline(threadKey ?? null);
  const activeId = useDocsOutlineActiveId(threadKey ?? null);
  const thread = useQuietThreadShell(threadKey ? parseScopedThreadKey(threadKey) : null);
  const [outlineVisible, setOutlineVisible] = useDocsChromePref("outline");
  if (tabsSidebarVisible) return null;
  const hasOutline = outline !== null && outline.entries.length > 0;
  const showTabsLabel = gt`Show tabs & outlines`;

  return (
    <aside
      data-docs-floating-outline={hasOutline ? (outlineVisible ? "open" : "closed") : "none"}
      aria-label={gt`Outline`}
    >
      <div data-docs-floating-outline-header>
        <SharedTooltipTrigger
          render={
            <button
              type="button"
              data-docs-tabs-pill
              aria-label={showTabsLabel}
              aria-expanded={false}
              onClick={toggleSidebar}
            />
          }
          label={showTabsLabel}
        >
          <ListIcon />
          <span>{thread?.title || gt`New thread`}</span>
        </SharedTooltipTrigger>
        {hasOutline ? (
          <SharedTooltipTrigger
            render={
              <button
                type="button"
                data-docs-floating-outline-toggle
                aria-label={outlineVisible ? gt`Hide outline` : gt`Show outline`}
                aria-expanded={outlineVisible}
                onClick={() => setOutlineVisible(!outlineVisible)}
              />
            }
            label={outlineVisible ? gt`Hide outline` : gt`Show outline`}
          >
            {outlineVisible ? <ChevronUpIcon /> : <ChevronDownIcon />}
          </SharedTooltipTrigger>
        ) : null}
      </div>
      {hasOutline && outlineVisible ? (
        <nav data-docs-outline aria-label={gt`Outline`}>
          <DocsOutlineList entries={outline.entries} jump={outline.jump} activeId={activeId} />
        </nav>
      ) : null}
    </aside>
  );
}
