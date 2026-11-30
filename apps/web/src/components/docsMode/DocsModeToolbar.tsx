import { useGT } from "gt-react";
import {
  ArrowLeftIcon,
  BoldIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ImageIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  LockKeyholeIcon,
  MenuIcon,
  PaintRollerIcon,
  PencilIcon,
  PrinterIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  SearchIcon,
  SpellCheckIcon,
  UnderlineIcon,
  Undo2Icon,
  AlignLeftIcon,
  ArrowDownUpIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { openCommandPalette } from "../../commandPaletteBus";
import { updateClientSettings } from "../../hooks/useSettings";
import { navigateHistory, useCanNavigateHistory } from "../../navigationHistory";
import { dispatchMenuAction } from "../../shortcuts/dispatcher";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { useSidebar, useSidebarVisibility } from "../ui/sidebar";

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
  onShare,
  onOpenReasoning,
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
  onShare?: (() => void) | undefined;
  onOpenReasoning?: (() => void) | undefined;
}) {
  const gt = useGT();
  const { toggleSidebar } = useSidebar();
  const sidebarVisible = useSidebarVisibility();
  const canGoBack = useCanNavigateHistory("back");
  const canGoForward = useCanNavigateHistory("forward");
  const settings = () => dispatchMenuAction("open-settings");
  const search = () => openCommandPalette({ query: "" });
  const menus = [
    [
      "file",
      gt("File"),
      [
        [gt("New thread"), onNewThread],
        ...(onAddProject ? ([[gt("Add project"), onAddProject]] as const) : []),
        [gt("Attach files"), onAttachFiles],
        [gt("Share"), onShare],
        [gt("Print"), () => window.print()],
      ],
    ],
    [
      "edit",
      gt("Edit"),
      [
        [gt("Search"), search],
        [gt("Find in thread"), onFind],
      ],
    ],
    [
      "view",
      gt("View"),
      [
        [gt("Toggle main sidebar"), toggleSidebar],
        [gt("Go back"), canGoBack ? () => navigateHistory("back") : undefined],
        [gt("Go forward"), canGoForward ? () => navigateHistory("forward") : undefined],
        [gt("Open a surface"), onOpenSurfacePicker],
      ],
    ],
    ["insert", gt("Insert"), [[gt("Attach files"), onAttachFiles]]],
    ["format", gt("Format"), [[gt("Reasoning effort"), onOpenReasoning]]],
    [
      "tools",
      gt("Tools"),
      [
        [gt("Thread details"), onToggleThreadDetails],
        [gt("Toggle terminal"), onToggleTerminal],
      ],
    ],
    ["extensions", gt("Extensions"), [[gt("Open a surface"), onOpenSurfacePicker]]],
    [
      "help",
      gt("Help"),
      [
        [gt("Settings"), settings],
        [
          gt("Turn off Docs mode"),
          () => void updateClientSettings({ workspaceLayout: "standard" }),
        ],
      ],
    ],
  ] as const;

  return createPortal(
    <header data-docs-toolbar ref={setHeader} inert={inert}>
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
          <div data-docs-title-line>{title}</div>
          <nav data-docs-menus aria-label={gt("File")}>
            {menus.map(([id, label, items]) => (
              <Menu key={id}>
                <MenuTrigger data-docs-menu-trigger={id}>{label}</MenuTrigger>
                <MenuPopup side="bottom" align="start" sideOffset={1}>
                  {items.map(([item, action]) => (
                    <MenuItem key={item} onClick={action} disabled={!action}>
                      {item}
                    </MenuItem>
                  ))}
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
            aria-label={gt("Toggle main sidebar")}
            aria-expanded={sidebarVisible}
            onClick={toggleSidebar}
          >
            <MenuIcon />
          </button>
          {panelControls}
          <button type="button" data-docs-share onClick={onShare} disabled={!onShare}>
            <LockKeyholeIcon />
            {gt("Share")}
            <ChevronDownIcon />
          </button>
          <span data-docs-account aria-hidden="true">
            A
          </span>
        </div>
      </div>
      <div data-docs-format-bar>
        <button type="button" data-docs-tool aria-label={gt("Search")} onClick={search}>
          <SearchIcon />
        </button>
        <button
          type="button"
          data-docs-tool
          aria-label={gt("Undo")}
          disabled={!onUndo}
          onClick={onUndo}
        >
          <Undo2Icon />
        </button>
        <button
          type="button"
          data-docs-tool
          aria-label={gt("Redo")}
          disabled={!onRedo}
          onClick={onRedo}
        >
          <Redo2Icon />
        </button>
        <button
          type="button"
          data-docs-tool
          aria-label={gt("Print")}
          onClick={() => window.print()}
        >
          <PrinterIcon />
        </button>
        <span data-docs-decoration aria-hidden="true">
          <SpellCheckIcon />
          <PaintRollerIcon />
        </span>
        <span data-docs-divider />
        <span data-docs-select aria-hidden="true">
          100% <ChevronDownIcon />
        </span>
        <span data-docs-divider />
        <span data-docs-select aria-hidden="true">
          {gt("Normal text")} <ChevronDownIcon />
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
          aria-label={gt("Attach files")}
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
        <span data-docs-toolbar-end aria-hidden="true">
          <PencilIcon />
          <ChevronDownIcon />
          <span data-docs-divider />
          <ChevronUpIcon />
        </span>
      </div>
      <button
        data-docs-sidebar-toggle
        type="button"
        aria-label={gt("Toggle main sidebar")}
        aria-expanded={sidebarVisible}
        onClick={toggleSidebar}
      >
        <ArrowLeftIcon />
      </button>
    </header>,
    document.body,
  );
}

export function DocsModeRuler() {
  return (
    <div data-docs-ruler aria-hidden="true">
      <div data-docs-ruler-scale>
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index}>{index + 1}</span>
        ))}
      </div>
    </div>
  );
}
