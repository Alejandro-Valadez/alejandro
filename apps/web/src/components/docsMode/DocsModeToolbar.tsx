import { useGT } from "gt-react";
import {
  ArrowLeftIcon,
  BoldIcon,
  BugIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CloudAlertIcon,
  CloudCheckIcon,
  CloudIcon,
  EyeIcon,
  MessageSquarePlusIcon,
  MessageSquareWarningIcon,
  StarIcon,
  ClipboardListIcon,
  CompassIcon,
  FolderOpenIcon,
  ImageIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  BotIcon,
  MessageSquareTextIcon,
  UsersRoundIcon,
  VideoIcon,
  MenuIcon,
  NotebookTextIcon,
  PaintRollerIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  ScanSearchIcon,
  SearchIcon,
  SettingsIcon,
  SpellCheckIcon,
  SquareTerminalIcon,
  UnderlineIcon,
  Undo2Icon,
  AlignLeftIcon,
  ArrowDownUpIcon,
} from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { openCommandPalette } from "../../commandPaletteBus";
import { updateClientSettings } from "../../hooks/useSettings";
import { navigateHistory, useCanNavigateHistory } from "../../navigationHistory";
import { dispatchMenuAction } from "../../shortcuts/dispatcher";
import {
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../ui/menu";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { useSidebar, useSidebarVisibility } from "../ui/sidebar";
import { toggleDocsCommentsPanel, useDocsCommentsPanelOpen } from "./docsCommentsPanelStore";
import type { RuntimeMode } from "@t3tools/contracts";
import "./docsToolbar.css";
import { DOCS_ZOOM_LEVELS, useDocsChromePref, useDocsZoom } from "./docsChromePrefs";
import { DocsFloatingOutline } from "./DocsThreadOutline";

type DocsMenuEntry =
  | { readonly kind: "action"; readonly label: string; readonly action: (() => void) | undefined }
  | {
      readonly kind: "check";
      readonly label: string;
      readonly checked: boolean;
      readonly onChange: () => void;
    }
  | { readonly kind: "separator"; readonly id: string };

export type DocsDocumentStatus = "working" | "needs-you" | "failed" | "saved";

export type DocsEditingMode = "editing" | "suggesting" | "viewing";

export function docsEditingModeFor(runtimeMode: RuntimeMode, viewing: boolean): DocsEditingMode {
  if (viewing) return "viewing";
  return runtimeMode === "approval-required" ? "suggesting" : "editing";
}

const action = (label: string, run: (() => void) | undefined): DocsMenuEntry => ({
  kind: "action",
  label,
  action: run,
});

export function DocsModeToolbar({
  title,
  setHeader,
  inert,
  setControlsHost,
  onNewThread,
  onAddProject,
  onAttachFiles,
  onFind,
  onUndo,
  onRedo,
  onOpenSurfacePicker,
  panelControls,
  onToggleThreadDetails,
  onToggleTerminal,
  onToggleRightPanel,
  threadPanelOpen = false,
  terminalOpen = false,
  rightPanelOpen = false,
  onShare,
  onOpenReasoning,
  account = null,
  documentStatus = null,
  documentStatusLabel,
  pinned,
  onTogglePinned,
  runtimeMode,
  onRuntimeModeChange,
  wordCount,
  docsOutlineThreadId,
}: {
  title: ReactNode;
  setHeader?: (node: HTMLElement | null) => void;
  inert?: boolean;
  setControlsHost?: (node: HTMLDivElement | null) => void;
  onNewThread?: (() => void) | undefined;
  onAddProject?: () => void;
  onAttachFiles?: (() => void) | undefined;
  onFind?: (() => void) | undefined;
  onUndo?: (() => void) | undefined;
  onRedo?: (() => void) | undefined;
  onOpenSurfacePicker?: (() => void) | undefined;
  panelControls?: ReactNode;
  onToggleThreadDetails?: () => void;
  onToggleTerminal?: (() => void) | undefined;
  onToggleRightPanel?: (() => void) | undefined;
  threadPanelOpen?: boolean;
  terminalOpen?: boolean;
  rightPanelOpen?: boolean;
  onShare?: (() => void) | undefined;
  onOpenReasoning?: (() => void) | undefined;
  /** Where the open chat runs; its avatar differs per machine, like a Docs account. */
  account?: { readonly label: string; readonly primary: boolean } | null;
  /** Shown beside the title where Docs says "Saving…" / "Saved to Drive". */
  documentStatus?: DocsDocumentStatus | null;
  documentStatusLabel?: string;
  pinned?: boolean;
  onTogglePinned?: (() => void) | undefined;
  runtimeMode?: RuntimeMode;
  onRuntimeModeChange?: ((mode: RuntimeMode) => void) | undefined;
  /** Counts the thread's words for Tools > Word count; called only when it opens. */
  wordCount?: (() => { words: number; messages: number }) | undefined;
  /** The active thread whose outline remains available when the tabs sidebar is hidden. */
  docsOutlineThreadId?: string | null;
}) {
  const gt = useGT();
  const { toggleSidebar } = useSidebar();
  const sidebarVisible = useSidebarVisibility();
  const [rulerVisible, setRulerVisible] = useDocsChromePref("ruler");
  const [sidePanelVisible, setSidePanelVisible] = useDocsChromePref("sidePanel");
  const [outlineVisible, setOutlineVisible] = useDocsChromePref("outline");
  const [menusVisible, setMenusVisible] = useDocsChromePref("menus");
  const commentsOpen = useDocsCommentsPanelOpen();
  const [readingNotesVisible, setReadingNotesVisible] = useDocsChromePref("readingNotes");
  const [viewing, setViewing] = useDocsChromePref("viewing");
  const [zoom, setZoom] = useDocsZoom();
  const [wordCountOpen, setWordCountOpen] = useState<{ words: number; messages: number } | null>(
    null,
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the page zoom CSS variable on <html> in step with the menu
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--docs-zoom", String(zoom / 100));
    return () => {
      root.style.removeProperty("--docs-zoom");
    };
  }, [zoom]);
  const editingMode = docsEditingModeFor(runtimeMode ?? "full-access", viewing);
  const setEditingMode = (next: string) => {
    if (next === "viewing") {
      setViewing(true);
      return;
    }
    setViewing(false);
    if (!onRuntimeModeChange) return;
    if (next === "suggesting") onRuntimeModeChange("approval-required");
    else if (runtimeMode === "approval-required") onRuntimeModeChange("full-access");
  };
  const editingModes = [
    {
      id: "editing",
      icon: <PencilIcon />,
      label: gt`Editing`,
      detail: gt`The agent changes files directly`,
    },
    {
      id: "suggesting",
      icon: <MessageSquarePlusIcon />,
      label: gt`Suggesting`,
      detail: gt`The agent asks before each change`,
    },
    {
      id: "viewing",
      icon: <EyeIcon />,
      label: gt`Viewing`,
      detail: gt`Read only: hide the message box`,
    },
  ] as const;
  const currentEditingMode = editingModes.find((mode) => mode.id === editingMode)!;
  const canGoBack = useCanNavigateHistory("back");
  const canGoForward = useCanNavigateHistory("forward");
  const settings = () => dispatchMenuAction("open-settings");
  const search = () => openCommandPalette({ query: "" });
  const tabsLabel = sidebarVisible ? gt`Hide tabs & outlines` : gt`Show tabs & outlines`;
  const menusLabel = menusVisible ? gt`Hide the menus` : gt`Show the menus`;
  const menus: ReadonlyArray<readonly [string, string, ReadonlyArray<DocsMenuEntry>]> = [
    [
      "file",
      gt`File`,
      [
        action(gt`New thread`, onNewThread),
        ...(onAddProject ? [action(gt`Add project`, onAddProject)] : []),
        action(gt`Attach files`, onAttachFiles),
        action(gt`Share`, onShare),
        action(gt`Print`, () => window.print()),
      ],
    ],
    ["edit", gt`Edit`, [action(gt`Search`, search), action(gt`Find in thread`, onFind)]],
    [
      "view",
      gt`View`,
      [
        {
          kind: "check",
          label: gt`Show tabs & outlines`,
          checked: sidebarVisible,
          onChange: toggleSidebar,
        },
        {
          kind: "check",
          label: gt`Show ruler`,
          checked: rulerVisible,
          onChange: () => setRulerVisible(!rulerVisible),
        },
        {
          kind: "check",
          label: gt`Show outline`,
          checked: outlineVisible,
          onChange: () => setOutlineVisible(!outlineVisible),
        },
        {
          kind: "check",
          label: gt`Show side panel`,
          checked: sidePanelVisible,
          onChange: () => setSidePanelVisible(!sidePanelVisible),
        },
        {
          kind: "check",
          label: gt`Show the menus`,
          checked: menusVisible,
          onChange: () => setMenusVisible(!menusVisible),
        },
        {
          kind: "check",
          label: gt`Show reading notes`,
          checked: readingNotesVisible,
          onChange: () => setReadingNotesVisible(!readingNotesVisible),
        },
        { kind: "separator", id: "view-history" },
        action(gt`Go back`, canGoBack ? () => navigateHistory("back") : undefined),
        action(gt`Go forward`, canGoForward ? () => navigateHistory("forward") : undefined),
        action(gt`Open a surface`, onOpenSurfacePicker),
      ],
    ],
    ["insert", gt`Insert`, [action(gt`Attach files`, onAttachFiles)]],
    ["format", gt`Format`, [action(gt`Reasoning effort`, onOpenReasoning)]],
    [
      "tools",
      gt`Tools`,
      [
        action(gt`Word count`, wordCount ? () => setWordCountOpen(wordCount()) : undefined),
        action(gt`Thread details`, onToggleThreadDetails),
        action(gt`Toggle terminal`, onToggleTerminal),
      ],
    ],
    ["extensions", gt`Extensions`, [action(gt`Open a surface`, onOpenSurfacePicker)]],
    [
      "help",
      gt`Help`,
      [
        action(gt`Settings`, settings),
        action(gt`Turn off Docs mode`, () => {
          void updateClientSettings({ workspaceLayout: "standard" });
        }),
      ],
    ],
  ];

  const sideApps: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly icon: ReactNode;
    readonly pressed: boolean;
    readonly run: (() => void) | undefined;
  }> = [
    {
      id: "details",
      label: gt`Thread details`,
      icon: <NotebookTextIcon />,
      pressed: threadPanelOpen,
      run: onToggleThreadDetails,
    },
    {
      id: "terminal",
      label: gt`Toggle terminal`,
      icon: <SquareTerminalIcon />,
      pressed: terminalOpen,
      run: onToggleTerminal,
    },
    {
      id: "files",
      label: gt`Toggle right panel`,
      icon: <FolderOpenIcon />,
      pressed: rightPanelOpen,
      run: onToggleRightPanel,
    },
    { id: "search", label: gt`Search`, icon: <SearchIcon />, pressed: false, run: search },
    {
      id: "settings",
      label: gt`Settings`,
      icon: <SettingsIcon />,
      pressed: false,
      run: settings,
    },
  ];

  return createPortal(
    <>
      <header
        data-docs-toolbar
        data-docs-menus-hidden={menusVisible ? undefined : "true"}
        data-docs-side-panel={sidePanelVisible ? "open" : "closed"}
        ref={setHeader}
        inert={inert}
      >
        {menusVisible ? (
          <div data-docs-title-row className="drag-region">
            <svg data-docs-icon viewBox="0 0 32 40" aria-hidden="true">
              <defs>
                <linearGradient id="docs-paper-gradient" x2="0" y2="1">
                  <stop className="docs-icon-page-top" />
                  <stop offset="1" className="docs-icon-page-bottom" />
                </linearGradient>
              </defs>
              <path
                fill="url(#docs-paper-gradient)"
                d="M16 0H4C1.8 0 0 1.8 0 4v32c0 2.2 1.8 4 4 4h24c2.2 0 4-1.8 4-4V15z"
              />
              <path className="docs-icon-fold" d="M16 0v11a4 4 0 0 0 4 4h12z" />
              <path className="docs-icon-lines" d="M8 22h16v2H8zm0 5h16v2H8zm0 5h11v2H8z" />
            </svg>
            <div data-docs-title-block>
              <div data-docs-title-line>
                {title}
                {onTogglePinned ? (
                  <SharedTooltipTrigger
                    render={
                      <button
                        type="button"
                        data-docs-star
                        aria-label={pinned ? gt`Unpin thread` : gt`Pin thread`}
                        aria-pressed={pinned === true}
                        onClick={onTogglePinned}
                      >
                        <StarIcon />
                      </button>
                    }
                    label={pinned ? gt`Unpin thread` : gt`Pin thread`}
                    side="bottom"
                  />
                ) : null}
                {documentStatus ? (
                  <span data-docs-doc-status={documentStatus} role="status">
                    {documentStatus === "working" ? (
                      <CloudIcon />
                    ) : documentStatus === "needs-you" ? (
                      <MessageSquareWarningIcon />
                    ) : documentStatus === "failed" ? (
                      <CloudAlertIcon />
                    ) : (
                      <CloudCheckIcon />
                    )}
                    {documentStatusLabel}
                  </span>
                ) : null}
              </div>
              <nav data-docs-menus aria-label={gt`File`}>
                {menus.map(([id, label, items]) => (
                  <Menu key={id}>
                    <MenuTrigger data-docs-menu-trigger={id}>{label}</MenuTrigger>
                    <MenuPopup side="bottom" align="start" sideOffset={1}>
                      {items.map((item) =>
                        item.kind === "separator" ? (
                          <MenuSeparator key={item.id} />
                        ) : item.kind === "check" ? (
                          <MenuCheckboxItem
                            key={item.label}
                            checked={item.checked}
                            onCheckedChange={item.onChange}
                            closeOnClick
                            data-docs-view-toggle
                          >
                            {item.label}
                          </MenuCheckboxItem>
                        ) : (
                          <MenuItem key={item.label} onClick={item.action} disabled={!item.action}>
                            {item.label}
                          </MenuItem>
                        ),
                      )}
                    </MenuPopup>
                  </Menu>
                ))}
              </nav>
            </div>
            <div data-docs-title-actions>
              <button
                type="button"
                data-docs-tool
                data-docs-mobile-sidebar
                aria-label={tabsLabel}
                aria-expanded={sidebarVisible}
                onClick={toggleSidebar}
              >
                <MenuIcon />
              </button>
              {panelControls}
              <SharedTooltipTrigger
                render={
                  <button
                    type="button"
                    data-docs-tool
                    data-docs-title-icon
                    aria-label={gt`Comments`}
                    aria-pressed={commentsOpen}
                    onClick={toggleDocsCommentsPanel}
                  >
                    <MessageSquareTextIcon />
                  </button>
                }
                label={gt`Comments`}
                side="bottom"
              />
              <Menu>
                <MenuTrigger data-docs-meet aria-label={gt`Workspace`}>
                  <VideoIcon />
                  <ChevronDownIcon />
                </MenuTrigger>
                <MenuPopup side="bottom" align="end" sideOffset={4}>
                  <MenuItem onClick={onToggleTerminal} disabled={!onToggleTerminal}>
                    {gt`Toggle terminal`}
                  </MenuItem>
                  <MenuItem onClick={onToggleRightPanel} disabled={!onToggleRightPanel}>
                    {gt`Toggle right panel`}
                  </MenuItem>
                  <MenuItem onClick={onOpenSurfacePicker} disabled={!onOpenSurfacePicker}>
                    {gt`Open a surface`}
                  </MenuItem>
                </MenuPopup>
              </Menu>
              <button type="button" data-docs-share onClick={onShare} disabled={!onShare}>
                <UsersRoundIcon />
                {gt`Share`}
                <ChevronDownIcon />
              </button>
              <DocsAccountAvatar account={account} />
            </div>
          </div>
        ) : null}
        <div data-docs-format-bar className={menusVisible ? undefined : "drag-region"}>
          <button type="button" data-docs-menus-search onClick={search}>
            <SearchIcon />
            <span>{gt`Menus`}</span>
          </button>
          <button
            type="button"
            data-docs-tool
            aria-label={gt`Undo`}
            disabled={!onUndo}
            onClick={onUndo}
          >
            <Undo2Icon />
          </button>
          <button
            type="button"
            data-docs-tool
            aria-label={gt`Redo`}
            disabled={!onRedo}
            onClick={onRedo}
          >
            <Redo2Icon />
          </button>
          <button
            type="button"
            data-docs-tool
            aria-label={gt`Print`}
            onClick={() => window.print()}
          >
            <PrinterIcon />
          </button>
          <span data-docs-decoration aria-hidden="true">
            <SpellCheckIcon />
            <PaintRollerIcon />
          </span>
          <span data-docs-divider />
          <Menu>
            <MenuTrigger data-docs-select data-docs-zoom aria-label={gt`Zoom`}>
              {zoom}% <ChevronDownIcon />
            </MenuTrigger>
            <MenuPopup side="bottom" align="start" sideOffset={4}>
              <MenuRadioGroup
                value={String(zoom)}
                onValueChange={(value) => setZoom(Number(value))}
              >
                {DOCS_ZOOM_LEVELS.map((level) => (
                  <MenuRadioItem key={level} value={String(level)} closeOnClick>
                    {level}%
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuPopup>
          </Menu>
          <span data-docs-divider />
          <span data-docs-select aria-hidden="true">
            {gt`Normal text`} <ChevronDownIcon />
          </span>
          <span data-docs-divider />
          <div ref={setControlsHost} data-docs-model-controls />
          <span data-docs-divider />
          <span data-docs-decoration aria-hidden="true">
            <BoldIcon />
            <ItalicIcon />
            <UnderlineIcon />
            <span data-docs-text-color>A</span>
            <PencilIcon />
          </span>
          <span data-docs-divider />
          <span data-docs-decoration aria-hidden="true">
            <LinkIcon />
          </span>
          <button
            type="button"
            data-docs-tool
            aria-label={gt`Attach files`}
            disabled={!onAttachFiles}
            onClick={onAttachFiles}
          >
            <ImageIcon />
          </button>
          <span data-docs-divider />
          <span data-docs-decoration aria-hidden="true">
            <AlignLeftIcon />
            <ArrowDownUpIcon />
            <ListChecksIcon />
            <ListIcon />
            <ListOrderedIcon />
            <IndentDecreaseIcon />
            <IndentIncreaseIcon />
            <RemoveFormattingIcon />
          </span>
          <span data-docs-toolbar-end>
            <Menu>
              <MenuTrigger
                data-docs-editing={editingMode}
                aria-label={gt`Mode: ${{ mode: currentEditingMode.label }}`}
              >
                {currentEditingMode.icon}
                <span data-docs-editing-label>{currentEditingMode.label}</span>
                <ChevronDownIcon />
              </MenuTrigger>
              <MenuPopup side="bottom" align="end" sideOffset={4}>
                <MenuGroup>
                  <MenuGroupLabel>{gt`Mode`}</MenuGroupLabel>
                  <MenuRadioGroup value={editingMode} onValueChange={setEditingMode}>
                    {editingModes.map((mode) => (
                      <MenuRadioItem
                        key={mode.id}
                        value={mode.id}
                        closeOnClick
                        disabled={mode.id === "suggesting" && !onRuntimeModeChange}
                        data-docs-editing-option={mode.id}
                      >
                        <span data-docs-editing-option-body>
                          {mode.icon}
                          <span>
                            <span>{mode.label}</span>
                            <small>{mode.detail}</small>
                          </span>
                        </span>
                      </MenuRadioItem>
                    ))}
                  </MenuRadioGroup>
                </MenuGroup>
              </MenuPopup>
            </Menu>
            <span data-docs-divider />
            <SharedTooltipTrigger
              render={
                <button
                  type="button"
                  data-docs-tool
                  data-docs-menus-toggle
                  aria-label={menusLabel}
                  aria-pressed={!menusVisible}
                  onClick={() => setMenusVisible(!menusVisible)}
                >
                  {menusVisible ? <ChevronUpIcon /> : <ChevronDownIcon />}
                </button>
              }
              label={menusLabel}
              side="bottom"
            />
          </span>
        </div>
        {/* Collapsed, DocsFloatingOutline shows Docs' "☰ Tab" pill instead. */}
        {sidebarVisible ? (
          <SharedTooltipTrigger
            render={
              <button
                data-docs-sidebar-toggle
                type="button"
                aria-label={tabsLabel}
                aria-expanded={sidebarVisible}
                onClick={toggleSidebar}
              >
                <ArrowLeftIcon />
              </button>
            }
            label={tabsLabel}
            side="right"
          />
        ) : null}
        {wordCountOpen ? (
          <div data-docs-word-count role="dialog" aria-label={gt`Word count`}>
            <strong>{gt`Word count`}</strong>
            <dl>
              <dt>{gt`Words`}</dt>
              <dd>{wordCountOpen.words.toLocaleString()}</dd>
              <dt>{gt`Messages`}</dt>
              <dd>{wordCountOpen.messages.toLocaleString()}</dd>
              <dt>{gt`Approximate tokens`}</dt>
              <dd>{Math.round(wordCountOpen.words * 1.35).toLocaleString()}</dd>
            </dl>
            <button type="button" onClick={() => setWordCountOpen(null)}>
              {gt`OK`}
            </button>
          </div>
        ) : null}
      </header>
      <aside
        data-docs-side-panel-rail={sidePanelVisible ? "open" : "closed"}
        aria-label={gt`Side panel`}
        inert={inert}
      >
        {sidePanelVisible ? (
          <>
            <div data-docs-side-apps>
              {sideApps.map((app) => (
                <SharedTooltipTrigger
                  key={app.id}
                  render={
                    <button
                      type="button"
                      data-docs-side-app={app.id}
                      aria-label={app.label}
                      aria-pressed={app.pressed}
                      disabled={!app.run}
                      onClick={app.run}
                    >
                      {app.icon}
                    </button>
                  }
                  label={app.label}
                  side="left"
                />
              ))}
              <span data-docs-side-divider />
              <SharedTooltipTrigger
                render={
                  <button
                    type="button"
                    data-docs-side-app="add"
                    aria-label={gt`Open a surface`}
                    disabled={!onOpenSurfacePicker}
                    onClick={onOpenSurfacePicker}
                  >
                    <PlusIcon />
                  </button>
                }
                label={gt`Open a surface`}
                side="left"
              />
            </div>
            <SharedTooltipTrigger
              render={
                <button
                  type="button"
                  data-docs-side-panel-toggle
                  aria-label={gt`Hide side panel`}
                  aria-expanded
                  onClick={() => setSidePanelVisible(false)}
                >
                  <ChevronRightIcon />
                </button>
              }
              label={gt`Hide side panel`}
              side="left"
            />
          </>
        ) : (
          <SharedTooltipTrigger
            render={
              <button
                type="button"
                data-docs-side-panel-toggle
                aria-label={gt`Show side panel`}
                aria-expanded={false}
                onClick={() => setSidePanelVisible(true)}
              >
                <ChevronLeftIcon />
              </button>
            }
            label={gt`Show side panel`}
            side="left"
          />
        )}
      </aside>
      <DocsFloatingOutline threadKey={docsOutlineThreadId} tabsSidebarVisible={sidebarVisible} />
    </>,
    document.body,
  );
}

const RULER_INCHES = Array.from({ length: 9 }, (_, index) => index + 1);

export function DocsModeRuler() {
  const [visible] = useDocsChromePref("ruler");
  if (!visible) return null;
  return (
    <div data-docs-ruler aria-hidden="true">
      <div data-docs-ruler-page />
      <div data-docs-ruler-scale>
        {RULER_INCHES.map((inch) => (
          <span key={inch} style={{ "--docs-ruler-inch": inch } as CSSProperties}>
            {inch}
          </span>
        ))}
        <i data-docs-ruler-first-line />
      </div>
    </div>
  );
}

const VERTICAL_RULER_INCHES = Array.from({ length: 11 }, (_, index) => index + 1);

/** The left-edge ruler Docs shows beside the page. It is decoration, like the page edges. */
export function DocsModeVerticalRuler() {
  const [visible] = useDocsChromePref("ruler");
  if (!visible) return null;
  return (
    <div data-docs-vertical-ruler aria-hidden="true">
      {VERTICAL_RULER_INCHES.map((inch) => (
        <span key={inch} style={{ "--docs-ruler-inch": inch } as CSSProperties}>
          {inch}
        </span>
      ))}
    </div>
  );
}

/** Docs' "Templates / Meeting notes / Email draft" chips, as starters for a blank thread. */
export function DocsStarterChips({ onPick }: { onPick: (text: string) => void }) {
  const gt = useGT();
  const starters = [
    {
      id: "plan",
      icon: <ClipboardListIcon />,
      label: gt`Plan a feature`,
      text: gt`Plan this feature step by step: `,
    },
    {
      id: "bug",
      icon: <BugIcon />,
      label: gt`Fix a bug`,
      text: gt`Find and fix the bug where `,
    },
    {
      id: "review",
      icon: <ScanSearchIcon />,
      label: gt`Review changes`,
      text: gt`Review my current changes for bugs and risks.`,
    },
    {
      id: "explore",
      icon: <CompassIcon />,
      label: gt`Explain this project`,
      text: gt`Explain how this project is organized.`,
    },
  ];
  return (
    <div data-docs-starters role="group" aria-label={gt`Starters`}>
      {starters.map((starter) => (
        <button
          key={starter.id}
          type="button"
          data-docs-starter={starter.id}
          onClick={() => onPick(starter.text)}
        >
          {starter.icon}
          {starter.label}
        </button>
      ))}
    </div>
  );
}

const REMOTE_AVATAR_COLORS = ["#7e57c2", "#c2185b", "#ef6c00", "#2e7d32", "#1565c0"] as const;

/** Docs' account circle: your "A" for chats on this computer, a bot for chats on other machines. */
function DocsAccountAvatar({
  account,
}: {
  account: { readonly label: string; readonly primary: boolean } | null;
}) {
  const gt = useGT();
  if (!account || account.primary) {
    return (
      <span
        data-docs-account
        role="img"
        aria-label={account ? gt`Chat on ${{ machine: account.label }}` : gt`Account`}
      >
        A
      </span>
    );
  }
  let hash = 0;
  for (const char of account.label) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const color = REMOTE_AVATAR_COLORS[Math.abs(hash) % REMOTE_AVATAR_COLORS.length];
  return (
    <SharedTooltipTrigger
      render={
        <span
          data-docs-account
          data-docs-account-remote
          role="img"
          aria-label={gt`Chat on ${{ machine: account.label }}`}
          style={{ background: color }}
        >
          <BotIcon />
        </span>
      }
      label={gt`Chat on ${{ machine: account.label }}`}
      side="bottom"
    />
  );
}
