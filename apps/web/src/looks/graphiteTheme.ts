/** The colon keeps this id out of reach of saved themes, whose ids are lowercase slugs. */
export const GRAPHITE_LOOK_THEME_ID = "look:graphite";

/** The standalone theme Graphite shipped as before it was a look. Some clients still have it saved. */
export const SAVED_GRAPHITE_THEME_ID = "astra-graphite";

/** Pure data: `themePalette` parses it, so importing that module here would be a cycle. */
export const GRAPHITE_THEME_FILE = {
  version: 1,
  name: "Graphite",
  appearance: "dark",
  canvas: "#1a1a1a",
  accent: "#b6cbea",
  colors: {
    canvas: "#1a1a1a",
    chrome: "#1a1a1a",
    toolbar: "#1a1a1a",
    toolbarForeground: "#dedede",
    toolbarBorder: "#2e2e2e",
    toolbarControl: "#1a1a1a",
    toolbarControlForeground: "#bdbdbd",
    toolbarControlHover: "#303030",
    surface: "#1f1f1f",
    surfaceRaised: "#212121",
    surfaceOverlay: "#202020",
    text: "#ededed",
    textMuted: "#a2a2a2",
    border: "#313131",
    input: "#404040",
    focus: "#abc4e0",
    accentForeground: "#151515",
    secondary: "#303030",
    secondaryForeground: "#e2e2e2",
    muted: "#252525",
    mutedForeground: "#a0a0a0",
    placeholder: "#949494",
    secondaryLabel: "#949494",
    iconMuted: "#919191",
    accentSurface: "#303030",
    accentSurfaceForeground: "#ededed",
    messageSurface: "#252525",
    messageForeground: "#e7e7e7",
    messageAction: "#ebebeb",
    messageActionForeground: "#1c1c1c",
    messageActionHover: "#ffffff",
    codeBackground: "#161616",
    codeForeground: "#dedede",
    sidebar: "#1a1a1a",
    sidebarForeground: "#dedede",
    sidebarMutedForeground: "#999999",
    sidebarControlSurface: "#262626",
    sidebarRowHover: "#222222",
    sidebarRowActive: "#272727",
    sidebarRowSelected: "#2d2d2d",
    sidebarBorder: "#292929",
    terminalBackground: "#191919",
    terminalForeground: "#dedede",
    terminalCursor: "#eeeede",
    terminalSelection: "#414853",
    terminalScrollbar: "#373737",
    terminalScrollbarHover: "#575757",
  },
  css: `/* Astra / Graphite. All styles are scoped to dark mode. */
html.dark {
  --surface-grain:none;
  --font-sans:"Inter Variable","Inter","Segoe UI Variable Text","Segoe UI",sans-serif;
}
.dark :is([data-slot="sidebar-inner"],[data-chat-header],[data-workspace-area="conversation"]) {
  background-color:#1a1a1a !important;
}
.dark [data-stage-art] {display:none}
.dark [data-slot="sidebar-inner"] {border-inline-end:1px solid #292929}
.dark :is([data-chat-header],[data-slot="sidebar-inner"],[data-thread-details-card],[data-chat-composer-form]) svg.lucide {
  stroke-width:1.55;
}
.dark :is([data-slot="sidebar-inner"],[data-chat-header],[data-thread-details-card],[data-chat-provider-model-picker]) :is(.font-medium,.font-semibold) {
  font-weight:450;
}
.dark [data-chat-header] {box-shadow:none;border-color:transparent}
.dark [data-chat-header] [data-slot="project-monogram"] {opacity:.72}
.dark [data-slot="sidebar-inner"] [data-sidebar-row] {border-radius:9px}
.dark [data-thread-item] [data-sidebar-row] {font-weight:400;color:#c7c7c7}
.dark [data-thread-item] [data-sidebar-row]:is(:hover,[aria-current=true],[aria-current=page]) {color:#f4f4f4}
.dark [data-thread-item] [data-sidebar-row] [dir=auto] {letter-spacing:-.012em;font-weight:430}
.dark [data-thread-item] [data-sidebar-row] :is(.text-secondary-label,.text-muted-foreground) {color:#909090}
.dark [data-thread-item] [data-sidebar-row] [aria-hidden=true] svg {opacity:.85}
.dark [data-thread-item] [data-sidebar-row][aria-busy=true] .animate-spin {color:#20c9a2}
.dark [data-thread-details-card] {
  background:#1a1a1a !important;
  border:1px solid #313131 !important;
  border-radius:17px !important;
  box-shadow:none !important;
  color:#c5c5c5;
  font-variant-numeric:tabular-nums;
}
.dark [data-thread-details-card]::before {background:transparent !important;backdrop-filter:none !important}
.dark [data-thread-details-unit] {border-color:transparent !important}
.dark [data-thread-details-block] :is(button,span) {font-weight:430}
.dark [data-thread-details-block] svg.lucide {color:#949494}
.dark [data-thread-details-block] button:hover {color:#f5f5f5}
.dark [data-slot=composer-shell] {
  --chat-composer-glass-surface:#212121 !important;
  --chat-composer-outline:#2c2c2c !important;
  --chat-composer-highlight:transparent !important;
}
.dark [data-slot=composer-host] {box-shadow:none !important}
.dark [data-slot=composer-host]:focus-within {--chat-composer-outline:#393939 !important}
.dark [data-chat-provider-model-picker] {
  background:#353535 !important;
  color:#eee !important;
  border:0 !important;
  border-radius:9px !important;
  font-weight:450;
  padding-inline:.56rem;
}
.dark [data-chat-provider-model-picker]:is(:hover,[data-popup-open]) {background:#414141 !important}
.dark [data-chat-provider-model-picker-label] {font-weight:450}
.dark [data-chat-composer-send]:disabled {background:#393939;color:#969696;opacity:1}
.dark [data-chat-composer-form] {container-name:astra-form;container-type:inline-size}
/* Empty, single-line prompt. Let T3 own text, attachments, speech and small panes. */
@container astra-form (min-width: 39rem) {
  .dark [data-chat-composer-surface]:has(.composer-tiptap > p:only-child > br:only-child):has([data-chat-composer-footer] [data-chat-composer-attach]):not(:has([data-chat-composer-validation],[data-chat-composer-dictation-level],[data-chat-composer-body] img,[data-chat-composer-body] button,[data-chat-composer-body] [data-composer-item-id])) {
    display:flex;
    align-items:center;
    min-height:3.125rem;
    padding:.46rem .5rem;
    gap:.55rem;
    & [data-chat-composer-footer] {display:contents}
    & [data-chat-composer-footer] > :has([data-chat-composer-attach]) {order:-1;margin:0;flex:none}
    & [data-chat-composer-actions=right] {flex:0 1 auto;min-width:max-content;gap:.45rem}
    & [data-chat-composer-body] {flex:1 1 auto;padding:0;min-width:0}
    & .composer-tiptap {min-height:calc(1lh + .5rem)}
    & .text-placeholder {overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0}
  }
}
.dark :is([data-slot=popover-popup],[data-slot=menu-popup]) {
  border:1px solid #303030;
  background-color:#1f1f1f;
  box-shadow:0 12px 32px #0005,0 2px 5px #0002;
  border-radius:12px;
}
.dark [data-user-message-bubble] {border-radius:16px;box-shadow:none}
.dark .chat-markdown {line-height:1.65}
.dark .chat-markdown-codeblock {border-color:#343434;border-radius:12px}
.dark [data-slot=scroll-area-thumb] {background-color:#ffffff27}
`,
} as const;
