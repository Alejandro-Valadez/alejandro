import { useGT } from "gt-react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  EllipsisVerticalIcon,
  PlusIcon,
  PuzzleIcon,
  RotateCwIcon,
  Settings2Icon,
  StarIcon,
  XIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { navigateHistory, useCanNavigateHistory } from "../../navigationHistory";
import "./docsBrowser.css";

type BrowserTabId = "gmail" | "calendar" | "canvas" | "powerschool" | "jarvis";

// Product and site names, the same in every language.
const TABS_BEFORE_DOCS: ReadonlyArray<readonly [BrowserTabId, string]> = [
  ["gmail", "Gmail"],
  ["calendar", "Google Calendar"],
  ["canvas", "Canvas"],
  ["powerschool", "PowerSchool"],
];
const TABS_AFTER_DOCS: ReadonlyArray<readonly [BrowserTabId, string]> = [["jarvis", "Jarvis"]];
const DOCS_HOST = "docs.google.com";

/** A Docs URL for the open chat, so the address bar changes with each thread. */
function docsBrowserAddress(threadKey: string | null | undefined): string {
  const id = (threadKey?.split(/[:/]/).at(-1) ?? "").replace(/[^A-Za-z0-9]/g, "");
  return id === "" ? `${DOCS_HOST}/document/u/0/` : `${DOCS_HOST}/document/d/${id}/edit`;
}

const FAVICONS: Record<BrowserTabId | "docs", ReactNode> = {
  gmail: (
    <>
      <path data-fill="blue" d="M2 7v11a1.5 1.5 0 0 0 1.5 1.5H6v-9z" />
      <path data-fill="green" d="M18 19.5h2.5A1.5 1.5 0 0 0 22 18V7l-4 3.5z" />
      <path data-fill="red" d="m6 10.5 6 4.5 6-4.5V6.2l-6 4.6-6-4.6z" />
      <path data-fill="yellow" d="M18 6.2v4.3l4-3V6.5c0-1.6-1.8-2.5-3.1-1.6z" />
      <path data-fill="dark-red" d="M2 6.5v1l4 3V6.2l-.9-.7C3.8 4.6 2 5.5 2 6.5z" />
    </>
  ),
  calendar: (
    <>
      <rect data-fill="blue" x="3" y="3" width="18" height="18" rx="2.5" />
      <rect data-fill="white" x="5.5" y="7.5" width="13" height="11" rx="1" />
      <path data-fill="blue" d="M8 10h3v2.2H8zm5 0h3v2.2h-3zm-5 3.8h3V16H8zm5 0h3V16h-3z" />
    </>
  ),
  canvas: (
    <>
      <circle data-fill="ring-red" cx="12" cy="12" r="5" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <circle
          key={angle}
          data-fill="red"
          cx={12 + 9 * Math.cos((angle * Math.PI) / 180)}
          cy={12 + 9 * Math.sin((angle * Math.PI) / 180)}
          r="1.6"
        />
      ))}
    </>
  ),
  powerschool: (
    <>
      <circle data-fill="navy" cx="12" cy="12" r="10" />
      <path
        data-fill="white"
        fillRule="evenodd"
        d="M9 6.5h4.2a3.3 3.3 0 0 1 0 6.6h-2v4.4H9zm2.2 1.9v2.8h1.9a1.4 1.4 0 0 0 0-2.8z"
      />
    </>
  ),
  docs: (
    <>
      <path
        data-fill="blue"
        d="M14 2H6.5A1.5 1.5 0 0 0 5 3.5v17A1.5 1.5 0 0 0 6.5 22h11a1.5 1.5 0 0 0 1.5-1.5V7z"
      />
      <path data-fill="light-blue" d="M14 2v5h5z" />
      <path data-fill="white" d="M8 11h8v1.3H8zm0 3h8v1.3H8zm0 3h5.5v1.3H8z" />
    </>
  ),
  jarvis: (
    <>
      <circle data-fill="ink" cx="12" cy="12" r="10" />
      <circle data-fill="ring-cyan" cx="12" cy="12" r="6" />
      <circle data-fill="cyan" cx="12" cy="12" r="2.6" />
    </>
  ),
};

function Favicon({ id }: { id: BrowserTabId | "docs" }) {
  return (
    <svg data-docs-favicon viewBox="0 0 24 24" aria-hidden="true">
      {FAVICONS[id]}
    </svg>
  );
}

function DecorativeTab({ id, label }: { id: BrowserTabId; label: string }) {
  return (
    <div data-docs-browser-tab={id}>
      <Favicon id={id} />
      <span data-docs-browser-tab-title>{label}</span>
      <XIcon data-docs-browser-tab-close />
    </div>
  );
}

/**
 * Browser tabs and an address bar above the Docs header, so the window reads as
 * Docs open in Chrome. Only the back and forward buttons work; the rest is decoration.
 */
export function DocsBrowserChrome({
  documentTitle,
  threadKey,
}: {
  documentTitle: string;
  threadKey?: string | null | undefined;
}) {
  const gt = useGT();
  const canGoBack = useCanNavigateHistory("back");
  const canGoForward = useCanNavigateHistory("forward");
  return (
    <div data-docs-browser>
      <div data-docs-browser-tabs className="drag-region" aria-hidden="true">
        {TABS_BEFORE_DOCS.map(([id, label]) => (
          <DecorativeTab key={id} id={id} label={label} />
        ))}
        <div data-docs-browser-tab="docs" data-active="true">
          <Favicon id="docs" />
          <span data-docs-browser-tab-title>{gt`${{ title: documentTitle }} - Google Docs`}</span>
          <XIcon data-docs-browser-tab-close />
        </div>
        {TABS_AFTER_DOCS.map(([id, label]) => (
          <DecorativeTab key={id} id={id} label={label} />
        ))}
        <PlusIcon data-docs-browser-new-tab />
        <span data-docs-browser-tabs-end>
          <ChevronDownIcon />
        </span>
      </div>
      <div data-docs-browser-toolbar>
        <button
          type="button"
          data-docs-browser-button
          aria-label={gt`Go back`}
          disabled={!canGoBack}
          onClick={() => navigateHistory("back")}
        >
          <ArrowLeftIcon />
        </button>
        <button
          type="button"
          data-docs-browser-button
          aria-label={gt`Go forward`}
          disabled={!canGoForward}
          onClick={() => navigateHistory("forward")}
        >
          <ArrowRightIcon />
        </button>
        <span data-docs-browser-button aria-hidden="true">
          <RotateCwIcon />
        </span>
        <div data-docs-browser-omnibox aria-hidden="true">
          <Settings2Icon />
          <span data-docs-browser-url>{docsBrowserAddress(threadKey)}</span>
          <StarIcon />
        </div>
        <span data-docs-browser-button aria-hidden="true">
          <PuzzleIcon />
        </span>
        <span data-docs-browser-button aria-hidden="true">
          <EllipsisVerticalIcon />
        </span>
      </div>
    </div>
  );
}
