// ../../web/canvas/css/infcanvas-isolation.css
var infcanvas_isolation_default = `/* ---- 1. hide ALL of ComfyUI's UI in canvas mode -------------------------\r
   ComfyUI (and Reka UI dialogs) may set document.body.style.pointerEvents =\r
   'none' while a modal is open. Our root must opt back in explicitly, and\r
   tour overlays must not sit on top of the canvas. Nothing here is removed\r
   from the DOM, so exiting restores everything.\r
\r
   Exception: .z-overlay is DialogPortal.vue's container\r
   ('pointer-events-none fixed inset-0 z-overlay *:pointer-events-auto\r
   empty:hidden') and .z-toast is the toast dock. We call ComfyUI's own\r
   extensionManager.dialog.confirm / .prompt / .toast, so these stay visible\r
   and above our root -- the dialogs ARE ComfyUI's, not a reimplementation.\r
   Dialogs that were already open before entering canvas mode are tagged with\r
   data-infcanvas-suppressed and stay hidden (see infcanvas-core.js). */\r
\r
/* ---- shared z-index tokens (scoped to canvas mode) ---------------------\r
   Teleported overlays live on <body>, outside #infcanvas-root, so these are\r
   declared on html.infcanvas-mode (not on the root element) to be visible to\r
   every rule in this file. Values are unchanged from the literals they\r
   replace -- no visual difference. */\r
html.infcanvas-mode {\r
  /* Canvas surface colours \u2014 single source of truth for nodes vs menus.\r
     Same values as the Studio palette (--studio-surface / --studio-card),\r
     declared on html so body-teleported popovers inherit them too. */\r
  --icn-node-bg: oklch(0.196 0 0);  /* #151515 */\r
  --icn-menu-bg: oklch(0.23 0 0);   /* #1D1D1D */\r
  --ic-z-canvas: 20000;        /* #infcanvas-root (tokens.css) */\r
  --ic-z-overlay: 2147483000;  /* teleported dialogs/menus/lightbox */\r
  --ic-z-toast: 2147483600;    /* toast dock, above every overlay */\r
  --ic-z-console: 900;         /* #infcanvas-console (infcanvas-console.css) */\r
  --ic-z-menu: 2400;           /* .ic-menu fixed context menu (overlays.css) */\r
  --ic-z-lora-menu: 10007;     /* .ic-lora-viewmenu / .ic-lora-fmenu (lora.css) */\r
  --ic-z-lora-lightbox: 30000; /* .ic-lora-lb (lora.css) */\r
}\r
\r
html.infcanvas-mode body > div:not(#infcanvas-root):not(#splash-loader):not(.litemenu):not(.graphdialog):not(.litegraph-contextmenu):not(.z-overlay):not(.xog-dlg):not(.xog-lb):not(.xog-ctx):not(.xog-selbar):not(.xog-marquee):not(.ic-taskmenu):not(.ic-clear-dlg):not(.icn__param-menu) {\r
  visibility: hidden !important;\r
  pointer-events: none !important;\r
}\r
/* Our native-styled QueueClearHistoryDialog reimplementation: teleported to\r
   <body> so the host UnoCSS classes apply, whitelisted and lifted above the\r
   canvas root exactly like .ic-taskmenu. */\r
html.infcanvas-mode body > div.ic-clear-dlg {\r
  visibility: visible !important;\r
  pointer-events: auto !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
/* Our own queue-filter/sort radio menu, teleported to <body> with fixed coords\r
   so it escapes the task-list stacking context. Whitelist + lift over the root\r
   exactly like our other teleported overlays (no ComfyUI class reuse). */\r
html.infcanvas-mode body > div.ic-taskmenu {\r
  visibility: visible !important;\r
  pointer-events: auto !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
/* Per-model default-parameter popover in the canvas Settings dialog. Mounted\r
   on <body> like the native select menu above; without this whitelist the\r
   canvas-mode isolation rule hides it and the 20000-z canvas root covers it. */\r
html.infcanvas-mode body > div.icn__param-menu {\r
  visibility: visible !important;\r
  pointer-events: auto !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
/* History-gallery overlays are teleported to <body> (like ComfyUI's own\r
   dialogs/menus) so they escape the sidebar's stacking context. Whitelist them\r
   above, and lift them over the canvas root (#infcanvas-root z-index 20000). */\r
html.infcanvas-mode body > div.xog-dlg,\r
html.infcanvas-mode body > div.xog-lb,\r
html.infcanvas-mode body > div.xog-ctx,\r
html.infcanvas-mode body > div.xog-selbar {\r
  visibility: visible !important;\r
  pointer-events: auto !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
/* The gallery marquee is a native z-overlay upstream; without lifting it over\r
   #infcanvas-root (20000) the blue rectangle is painted behind the canvas and\r
   the drag looks like it selects without drawing anything. Keep pointer-events\r
   none \u2014 the rectangle must not swallow the drag it visualises. */\r
html.infcanvas-mode body > div.xog-marquee {\r
  visibility: visible !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
html.infcanvas-mode body > div.z-overlay {\r
  visibility: visible !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
html.infcanvas-mode body > div.z-overlay > [data-infcanvas-suppressed] {\r
  visibility: hidden !important;\r
  pointer-events: none !important;\r
}\r
/* Toast dock must outrank the gallery lightbox (.xog-lb) and every other\r
   teleported overlay, otherwise "\u5DF2\u590D\u5236" is painted behind the preview. */\r
html.infcanvas-mode .z-toast {\r
  visibility: visible !important;\r
  z-index: var(--ic-z-toast) !important;\r
}\r
html.infcanvas-mode body > div.z-toast { z-index: var(--ic-z-toast) !important; }\r
html.infcanvas-mode .z-toast * { visibility: visible !important; }\r
/* Toast cards stay 100% ComfyUI-native (we only call the host toast store).\r
   The host dock is an <ol class="z-toast ... fixed top-20 right-..."> anchored\r
   to the TOP-right. Leave that positioning untouched in canvas mode so toasts\r
   appear in the same top-right spot (and follow the same theme) as ComfyUI. */\r
html.infcanvas-mode .litemenu,\r
html.infcanvas-mode .graphdialog,\r
html.infcanvas-mode .litegraph-contextmenu {\r
  visibility: visible !important;\r
  pointer-events: auto !important;\r
  z-index: var(--ic-z-overlay) !important;\r
}\r
`;

// ../../web/canvas/css/infcanvas-tokens.css
var infcanvas_tokens_default = "/* ---- 2. canvas mode root (fully owned by this extension) ---------------- */\r\n#infcanvas-root {\r\n  --ic-font-sans: var(--font-inter, Inter, Arial, sans-serif);\r\n  position: fixed; inset: 0; z-index: var(--ic-z-canvas, 20000);\r\n  pointer-events: auto !important;\r\n  display: flex; flex-direction: column;\r\n  background: var(--ic-input, #171718);\r\n  color: var(--ic-text, #ffffff);\r\n  font-family: var(--ic-font-sans, var(--font-inter, Inter, Arial, sans-serif));\r\n  font-size: var(--text-base, 16px);\r\n  box-sizing: border-box;\r\n}\r\n#infcanvas-root *, #infcanvas-root *::before, #infcanvas-root *::after { box-sizing: border-box; }\r\n#infcanvas-root button { font-family: inherit; }\r\n/* ComfyUI's border/50 (used on the tab bar, rail and panel header) */\r\n#infcanvas-root {\r\n  --ic-border-50: color-mix(in srgb, var(--border, #494a50) 50%, transparent);\r\n  --ic-shadow: 1px 1px 8px 0 var(--shadow-color, rgba(0, 0, 0, .4));\r\n\r\n  /* ---- ONE shared palette for every surface in canvas mode ----\r\n     All aliases resolve to ComfyUI's own design tokens, so the canvas follows\r\n     the host theme (dark/light) instead of shipping a second hardcoded theme.\r\n     Dialogs, side panels, tool windows and node widgets all reference these. */\r\n  /* Hairlines are translucent (ComfyUI's own border/50 pattern). A solid\r\n     #494a50 1px line around EVERY control reads as a spreadsheet, not a UI. */\r\n  --ic-line: color-mix(in srgb, var(--border, #494a50) 42%, transparent);\r\n  --ic-panel: var(--secondary-background, #262729);\r\n  --ic-input: var(--background, #171718);\r\n  --ic-text: var(--base-foreground, #ffffff);\r\n  --ic-soft: var(--muted-foreground, #8a8a8a);\r\n  --ic-brand: var(--primary, #0b8ce9);\r\n  --ic-danger: var(--destructive, #b33a3a);\r\n  --ic-hover: color-mix(in srgb, var(--muted, #3c3d42) 55%, transparent);\r\n  --ic-brand-soft: color-mix(in srgb, var(--primary, #0b8ce9) 14%, transparent);\r\n  --ic-brand-ring: color-mix(in srgb, var(--primary, #0b8ce9) 26%, transparent);\r\n  --ic-danger-soft: color-mix(in srgb, var(--destructive, #b33a3a) 16%, transparent);\r\n\r\n  /* Flat panels need a hint of depth: a 1px top highlight + a soft shadow. */\r\n  --ic-hi: inset 0 1px 0 color-mix(in srgb, var(--color-white, #fff) 4.5%, transparent);\r\n  --ic-shadow-card: 0 8px 26px color-mix(in srgb, var(--color-black, #000) 32%, transparent), inset 0 1px 0 color-mix(in srgb, var(--color-white, #fff) 3.5%, transparent);\r\n  --ic-shadow-pop: 0 18px 48px color-mix(in srgb, var(--color-black, #000) 50%, transparent), inset 0 1px 0 color-mix(in srgb, var(--color-white, #fff) 5%, transparent);\r\n\r\n  /* ---- ONE shared control spec ---- */\r\n  --ic-ctrl-h: 30px;       /* buttons, inputs, selects, chips */\r\n  --ic-ctrl-r: 8px;        /* control corner radius */\r\n  --ic-ctrl-fs: 12px;      /* control font size */\r\n  --ic-radius: 12px;       /* cards / blocks (matches the 12px node card) */\r\n  --ic-radius-lg: 16px;    /* dialog shells */\r\n}\r\n@supports not (color: color-mix(in srgb, red 50%, transparent)) {\r\n  #infcanvas-root { --ic-border-50: rgba(73, 74, 80, .5); }\r\n}\r\n";

// ../../web/canvas/css/infcanvas-layout.css
var infcanvas_layout_default = `/* ---- 3. workflow-style tab bar ------------------------------------------\r
   Every tab-bar element carries the host's own class strings (WorkflowTabs.vue,\r
   WorkflowTab.vue, tabsTriggerVariants, buttonVariants and the workflow menu),\r
   applied in web/canvas/infcanvas-ui.js: .workflow-tabs-container, .workflow-tab,\r
   .no-drag scrollbar-*, .workflow-label, the unsaved dot, the muted-textonly\r
   close button, the overflow ellipsis and the add-canvas button. Only the\r
   stacking layer stays local. */\r
#infcanvas-tabbar {\r
  flex: 0 0 auto;\r
  /* The bar sits in normal flow, so #infcanvas-body (stage included) painted\r
     AFTER it and swallowed the whole shadow. Lift it into its own layer so the\r
     blur falls on the canvas. It must also sit ABOVE the drawer (z=12) and its\r
     resize handle (z=13), otherwise an open side panel covers the shadow where\r
     it meets the tab bar -- exactly the edge that must stay shadowed. */\r
  position: relative; z-index: 14;\r
}\r
#infcanvas-body { display: flex; flex: 1 1 auto; min-height: 0; position: relative; }\r
\r
/* Sidebar geometry lives on the canvas root, not inherited from :root.\r
   ComfyUI declares --sidebar-width as the 48px floating width on :root and\r
   only swaps in the 56px connected width on the rail itself\r
   (.side-tool-bar-container.connected-sidebar). The stage, drawer and resize\r
   handle are siblings of the rail, so they resolved to 48px and the canvas\r
   painted over the right 8px of the connected rail. Mirror the rail state\r
   classes (set by applySidebarState) here so every offset agrees, and add the\r
   floating gutter that pushes the rail in from the left edge. */\r
#infcanvas-root {\r
  --sidebar-width: 56px;\r
  --sidebar-item-height: 56px;\r
  --sidebar-padding: 4px;\r
  --ic-sidebar-left: var(--sidebar-width);\r
}\r
#infcanvas-root.ic-sidebar-small { --sidebar-item-height: 48px; }\r
#infcanvas-root.ic-sidebar-floating {\r
  --sidebar-width: 48px;\r
  --ic-sidebar-left: calc(var(--sidebar-width) + var(--comfy-canvas-gutter, 8px));\r
}\r
\r
/* ---- 4. left rail: SideToolbar.vue / SidebarIcon.vue --------------------\r
   The rail and its buttons carry ComfyUI's own class names, so button\r
   variants, --sidebar-* tokens, hover and .side-bar-button-selected all come\r
   from the host stylesheet. Only the flex geometry belongs to us. */\r
#infcanvas-sidebar {\r
  flex: 0 0 var(--sidebar-width, 56px);\r
  width: var(--sidebar-width, 56px);\r
  display: flex; flex-direction: column; align-items: center;\r
  padding: var(--sidebar-padding, 4px) 0;\r
  background: var(--ic-input, #171718);\r
  border-right: 1px solid var(--ic-border-50);\r
  /* Shadow comes from the native shadow-md class already on the element\r
     (identical to ComfyUI's .connected-sidebar); no hard-coded override. */\r
  overflow: hidden; z-index: 3;\r
}\r
.ic-side-btn { position: relative; }\r
/* Brand mark at the top of the rail: deliberately a div, not a side-bar-button\r
   \u2014 no hover, no tooltip, no click handler. Exit lives in the tab bar. */\r
#infcanvas-sidebar .ic-side-logo {\r
  display: flex; align-items: center; justify-content: center;\r
  flex: 0 0 var(--sidebar-item-height, 48px);\r
  width: var(--sidebar-width, 56px);\r
  height: var(--sidebar-item-height, 48px);\r
  pointer-events: none; user-select: none;\r
}\r
/* The mark is a span painted with mask + currentColor (set in infcanvas-ui.js),\r
   so it inherits this theme's foreground and survives the light rail. */\r
/* SidebarIcon.vue keeps its labels at leading-none (line-height:1). Keep it so\r
   the icon and label sit at exactly ComfyUI's vertical offsets - line-height\r
   1.2 grows the flex-col by 2px and shifts the icon 1px above native (the\r
   icon is a symmetrical glyph so that 1px reads as "icon too high"). Keep\r
   overflow:visible so long-label descenders (e.g. the g in English) survive. */\r
#infcanvas-sidebar .side-bar-button-label {\r
  line-height: 1;\r
  overflow: visible;\r
}\r
/* ---- 5. drawer: LiteGraphCanvasSplitterOverlay.vue ----------------------\r
   Measured in a real browser: .side-bar-panel has transition-duration 0s and\r
   getAnimations() == 0 -- the width changes instantly (reka-ui splitter sets\r
   flex: 20.4 1 0 => 311.5px at 1600px, right of the 56px rail). The only\r
   animation is .sidebar-content-container's opacity over 200ms ease-in-out.\r
   Header/body classes come from SidebarTabTemplate.vue.\r
\r
   Layout: GraphCanvas.vue renders <canvas id="graph-canvas"\r
   class="absolute inset-0 size-full"> and the whole splitter tree as a\r
   SEPARATE absolute overlay (LiteGraphCanvasSplitterOverlay.vue root =\r
   "pointer-events-none absolute top-0 left-0 z-999 flex size-full").\r
   Measured in 1.59.1: opening the panel leaves #graph-canvas at exactly\r
   the same rect (0,0,1584,849). So the panel overlays the canvas instead of\r
   shrinking it. Our stage/panel/handle mirror that relationship: the stage\r
   is absolutely positioned and never resized by the panel. */\r
#infcanvas-panel {\r
  position: absolute; top: 0; bottom: 0;\r
  left: var(--ic-sidebar-left, 56px);\r
  width: var(--infcanvas-panel-width, 312px);\r
  display: none; overflow: hidden;\r
  background: var(--ic-input, #171718);\r
  /* The multi-select dashed border / Alt-knife trail are siblings of VueFlow\r
     at z=10 / z=9. The drawer is an overlay, so it must paint above them;\r
     otherwise the selection rect cuts straight across an open side panel. */\r
  z-index: 12;\r
}\r
/* --infcanvas-panel-width is set on #infcanvas-root by attachPanelResizer():\r
   the pixel width restored from localStorage / clamped while dragging. */\r
#infcanvas-root.has-panel #infcanvas-panel { display: block; }\r
#infcanvas-panel > .sidebar-content-container { opacity: 0; }\r
#infcanvas-root.has-panel #infcanvas-panel > .sidebar-content-container { opacity: 1; }\r
#infcanvas-panel-body { min-height: 0; }\r
\r
/* Side-panel scrollbars use the host's own .scrollbar-custom utility on each\r
   scroll container (panel body, prompt/canvas lists, LORA list); no local\r
   pseudo-element copy is needed. */\r
\r
/* Gallery in the canvas drawer: pin the header and scroll ONLY the card grid,\r
   so the thin .xog scrollbar starts below the search row (ComfyUI native\r
   media-assets behaviour) instead of spanning the whole drawer. Scoped to the\r
   canvas host so ComfyUI's own gallery sidebar tab keeps its layout. */\r
#infcanvas-panel-body.ic-gallery-host {\r
  display: flex;\r
  flex-direction: column;\r
  min-height: 0;\r
  overflow: hidden;\r
}\r
/* NOTE: the gallery builder adds the xog class to the host itself, so the\r
   host IS .xog here \u2014 .xog-bar / .xog-body are its DIRECT children. */\r
#infcanvas-panel-body.ic-gallery-host.xog {\r
  flex: 1 1 auto;\r
  min-height: 0;\r
  height: 100%;\r
}\r
#infcanvas-panel-body.ic-gallery-host > .xog-bar { flex: none; }\r
#infcanvas-panel-body.ic-gallery-host > .xog-body {\r
  flex: 1 1 auto;\r
  min-height: 0;\r
  overflow-y: auto;\r
}\r
\r
/* SplitterResizeHandle.vue: 1px w-px line + 4px ::after hit area rendered by\r
   the host's own Tailwind classes. Hidden while no side panel is mounted,\r
   exactly like :disabled="!firstPanelRendered" + 'hidden' in the overlay.\r
   It sits on the overlay too, at the panel's right edge. */\r
#infcanvas-panel-resize-handle {\r
  position: absolute; top: 0; bottom: 0;\r
  left: calc(var(--ic-sidebar-left, 56px) + var(--infcanvas-panel-width, 312px));\r
  width: 1px; display: none; z-index: 13;\r
  /* reka-ui's SplitterResizeHandle paints no cursor class; the native handle\r
     renders col-resize inline. Without it the hover blue line is a dead end. */\r
  cursor: ew-resize; touch-action: none;\r
}\r
#infcanvas-root.has-panel #infcanvas-panel-resize-handle { display: flex; }\r
/* reka-ui injects a global '*{cursor:ew-resize!important}' style during drag;\r
   keeping it inside our root avoids leaking into ComfyUI's own UI. */\r
#infcanvas-root.is-resizing,\r
#infcanvas-root.is-resizing * { cursor: ew-resize !important; }\r
/* Live node placement (wire-release -> pick -> node rides the pointer): keep a\r
   normal arrow everywhere; connection drag otherwise leaves a crosshair/grab. */\r
#infcanvas-root.is-placing,\r
#infcanvas-root.is-placing * { cursor: default !important; }\r
\r
/* #graph-canvas equivalent: absolutely positioned, full height, and NOT part\r
   of the panel's flex row, so opening/closing/resizing a side panel never\r
   changes its rect (nor triggers resizeSurface / shifts graph coordinates). */\r
#infcanvas-stage {\r
  position: absolute; top: 0; right: 0; bottom: 0;\r
  left: var(--ic-sidebar-left, 56px);\r
  overflow: hidden;\r
}\r
/* The graph surface itself is Vue Flow (#infcanvas-vueflow); its layout and the\r
   node chrome live in js/infcanvas-flow.js, next to the components they style. */\r
`;

// ../../web/canvas/css/infcanvas-panels.css
var infcanvas_panels_default = "/* ---- 6. panel content: ComfyUI palette for list / asset grid ------------ */\n.ic-panel { display: flex; flex-direction: column; gap: 8px; padding: 8px 0 16px; color: var(--ic-text, #ffffff); font-size: var(--text-sm, 14px); }\n/* BaseWorkflowsSidebarTab has NO padding/gap wrapper: the SearchInput sits in\n   SidebarTopArea (px-4 py-2) and the tree follows flush. Measured native:\n   panel top 38 -> header ends 102 -> search 110 (8px py) -> 32 tall -> divider\n   150 (8px py). So this panel must drop the shared 8+8 and inherit 16px. */\n.ic-panel--canvases { gap: 0; padding: 0; font-size: var(--text-base, 16px); height: 100%; min-height: 0; overflow: hidden; }\n/* Only the tree area scrolls: the search row stays put, like the native\n   sidebar where SidebarTopArea lives outside the scrollable tree. */\n.ic-panel--canvases .ic-canvas-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; }\n/* the list is a flex column inside a fixed-height scroller: rows must keep\n   their intrinsic 36px (8px padding + 20px line) instead of shrinking. */\n.ic-panel--canvases .ic-canvas-list > * { flex: 0 0 auto; }\n.ic-section {\n  display: flex; align-items: center; gap: 8px; min-height: 32px;\n  padding: 0 16px; color: var(--ic-soft, #8a8a8a);\n  font-size: var(--text-xs, 12px); font-weight: var(--font-weight-semibold, 600); letter-spacing: .02em;\n}\n.ic-row { display: flex; align-items: center; gap: 8px; padding: 0 16px; }\n.ic-btn {\n  display: inline-flex; align-items: center; justify-content: center; gap: 6px;\n  height: var(--ic-ctrl-h, 30px); padding: 0 12px;\n  border: 1px solid var(--ic-line, #494a50); border-radius: var(--ic-ctrl-r, 8px);\n  background: var(--ic-panel, #262729); color: var(--ic-text, #ffffff);\n  font-size: var(--ic-ctrl-fs, 12px); font-weight: var(--font-weight-normal, 400); white-space: nowrap; cursor: pointer;\n  transition: background-color .1s cubic-bezier(.4, 0, .2, 1), color .1s cubic-bezier(.4, 0, .2, 1);\n}\n/* Neutral hover, matching every other sidebar control (menu/target/canvas\n   rows all use --accent); no brand blue here. */\n.ic-btn:hover:not(:disabled) { background: var(--accent, #313235); color: var(--foreground, #ffffff); }\n.ic-btn:disabled { opacity: .45; cursor: default; }\n.ic-btn i { font-size: var(--text-sm, 14px); }\n.ic-btn.danger:hover:not(:disabled) {\n  border-color: var(--ic-danger, #b33a3a); background: var(--ic-danger-soft, rgba(179,58,58,.16));\n  color: var(--ic-danger, #b33a3a);\n}\n.ic-btn.tiny { width: var(--ic-ctrl-h, 30px); height: var(--ic-ctrl-h, 30px); padding: 0; font-size: var(--ic-ctrl-fs, 12px); }\n.ic-list { display: flex; flex-direction: column; gap: calc(var(--spacing, 4px) * .5); padding: 0 8px; }\n.ic-item {\n  display: flex; align-items: center; gap: calc(var(--spacing, 4px) * 2); width: 100%; min-height: 36px;\n  padding: 8px; border: 0; border-radius: var(--ic-ctrl-r, 8px); background: transparent;\n  color: var(--ic-text, #ffffff); text-align: left; font-size: var(--text-sm, 14px); cursor: pointer;\n  transition: background-color .1s cubic-bezier(.4, 0, .2, 1);\n}\n.ic-item:hover { background: var(--ic-hover, #313235); }\n.ic-item .ic-item-title { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.ic-item .ic-item-desc { color: var(--ic-soft, #8a8a8a); font-size: var(--text-xs, 12px); white-space: nowrap; }\n.ic-item i { width: var(--sidebar-icon-size, 16px); text-align: center; font-size: var(--text-sm, 14px); color: var(--ic-soft, #8a8a8a); }\n/* \u6DFB\u52A0\u8282\u70B9\u5217\u8868\u7684\u56FE\u6807\u73B0\u5728\u76F4\u63A5\u6302\u5BBF\u4E3B icon-[lucide--*] class\uFF0C\u5C3A\u5BF8/\u989C\u8272\u7531\n   size-4 + text-muted-foreground \u51B3\u5B9A\uFF1B\u8FD9\u91CC\u4E0D\u518D\u624B\u753B SVG\u3002 */\n.ic-item .ic-btn { margin-left: auto; }\n.ic-empty { padding: 24px 16px; color: var(--ic-soft, #8a8a8a); text-align: center; line-height: 1.6; font-size: var(--text-sm, 14px); }\n\n/* ---- canvas sidebar: ComfyUI workflow sidebar measured values ---------- */\n/* Token truth (getComputedStyle): --secondary #262729, --accent #313235,\n   --muted-foreground #8a8a8a, --border #494a50, font Inter 12/16.\n   SidebarTabTemplate: title span.truncate.font-bold -> 16px/700, white.\n   Header: min-h-16 border-b px-4 -> measured 64px tall, 16px side padding. */\n#infcanvas-panel .font-bold { font-family: var(--ic-font-sans, var(--font-inter, Inter, Arial, sans-serif)); font-size: var(--text-base, 16px); font-weight: var(--font-weight-bold, 700); line-height: normal; color: var(--foreground, #ffffff); }\n\n/* Search box: native SearchInput md classes live on the DOM itself inside\n   SidebarTopArea's own wrapper (flex items-center gap-2 px-4 py-2 > min-w-0\n   flex-1), the exact native slot structure \u2014 no local margin/width rules.\n   Only the Vue v-if clear/glyph swap needs a hook: the clear slot is a native\n   Button (inline-flex), and the host sheet does not let [hidden] beat a\n   utility class, so pin it here (same rule as the LoRA search). */\n.ic-canvas-search-clear[hidden] { display: none !important; }\n/* SidebarTabTemplate tool-buttons wrapper, refresh button and close button\n   carry the host's own class strings (NATIVE_TOOL_BUTTONS_WRAP /\n   NATIVE_BTN_MUTED_ICON in ui.js); no local restatement. */\n/* Header slot (immediately left of the close X). gallery's own CSS defines\n   this too, but LORA doesn't inject that stylesheet \u2014 provide the same\n   display:contents here so its refresh button sits directly in the title row. */\n#infcanvas-panel .xog-head-slot { display: contents; }\n.ic-canvas-list { gap: 0; padding: 0 8px 16px; }\n/* Canvas manager now mounts the native strings from treeStyles.ts /\n   TextDivider.vue / WorkflowTreeLeaf.vue / NoResultsPlaceholder.vue directly\n   on the DOM (see ui.js NATIVE_TREE_* / NATIVE_DIVIDER_* / NATIVE_EMPTY_*).\n   Those UnoCSS classes carry every visual: color, font, icon, glyph, spacing.\n   Only what the host's build-time scanner cannot generate for our dynamic\n   DOM stays here, plus pure layout hooks \u2014 no re-implemented visuals. */\n\n/* TextDivider's dashed rule must run to the panel's right edge. The native\n   panel gives TextDivider ml-2 inside a px-2 tree; we keep the same overhang\n   because our scroll container supplies the 8px row inset instead. */\n.ic-divider { margin-right: -8px; }\n\n/* treeItemClass uses build-time-only UnoCSS forms that are NOT emitted for our\n   runtime-created DOM: py-(--tree-item-padding,--spacing(2)) (arbitrary CSS\n   var shortcut), data-selected:bg-muted (state variant driven by a real\n   data-selected attr), and the motion-safe group-hover/tree-node reveal on\n   .node-actions. Restate just those three with the same native tokens. */\n.ic-canvas-item { padding-top: calc(var(--spacing, 4px) * 2); padding-bottom: calc(var(--spacing, 4px) * 2); }\n.ic-canvas-item[data-selected] { background: var(--muted, #3c3d42); }\n.ic-canvas-item .node-actions { opacity: 0; }\n.ic-canvas-item:hover .node-actions,\n.ic-canvas-item:focus-within .node-actions { opacity: 1; }\n/* size-3.5 on a PrimeIcon: the box is 14px but its glyph inks at font-size\n   16px and overflows by design (measured on the native bookmark leaf). */\n.ic-bookmark i { width: calc(var(--spacing, 4px) * 3.5); height: calc(var(--spacing, 4px) * 3.5); font-size: var(--text-base, 16px); line-height: 16px; }";

// ../../web/canvas/css/infcanvas-overlays.css
var infcanvas_overlays_default = "/* ---- 7. tab context menu: ComfyUI menu surface ------------------------- */\r\n/* Surface/items/separator are the native menuStyles.ts class strings; icon\r\n   and label now follow MenuItemContent.vue directly (no wrapper CSS). Only\r\n   screen positioning, a z-index above the canvas (native z-overlay=1700 is\r\n   below the canvas root), and per-menu min-width overrides stay local. */\r\n.ic-menu { position: fixed; z-index: var(--ic-z-menu, 2400); }\r\n/* WorkflowTab.vue adds min-w-56 to the tab menu only; node menus are narrower.\r\n   Native min-w-48 (=192px) applies to the rest via NATIVE_MENU_CONTENT. */\r\n.ic-menu--tab { min-width: 224px; }\r\n.ic-node-menu { min-width: 176px; }\r\n/* Double-click node menu (#infcanvas-node-menu): MenuLabel.vue's caption --\r\n   12px, muted, 500 weight, px-2 -- plus a narrower width than the tab menu. */\r\n.ic-menu-section {\r\n  padding: 4px 12px 2px; color: var(--ic-soft, #8a8a8a);\r\n  font-size: var(--text-xs, 12px); font-weight: var(--font-weight-medium, 500); line-height: 16px;\r\n}\r\n.ic-menu-empty { padding: 6px 12px 8px; color: var(--ic-soft, #8a8a8a); font-size: var(--text-xs, 12px); line-height: 16px; }\r\n\r\n/* ---- 8. bottom-right canvas controls -----------------------------------\r\n   Zero local rules: .floating-panel (radius var(--radius-xl), padding\r\n   var(--spacing), bg-background, inset-highlight shadow) draws the tray, the\r\n   buttons reuse the exact final class lists of button.variants.ts, the zoom\r\n   popover's number field reuses FormNumberField.vue's classes, and the minimap\r\n   settings panel reuses Checkbox.vue's. Everything follows the host theme. */\r\n.ic-controls { font-family: var(--ic-font-sans, var(--font-inter, Inter, Arial, sans-serif)); }\r\n\r\n\r\n/* ---- saved prompts drawer --------------------------------------------\r\n   No panel-specific CSS: button/Input/Textarea/tree-row/line-clamp/\r\n   NoResultsPlaceholder classes are all native host utilities, assembled in\r\n   renderPrompts() (infcanvas-ui.js). The .ic-prompt-panel hook is inert. */\r\n";

// ../../web/canvas/css/infcanvas-lora.css
var infcanvas_lora_default = `/* ---- LORA \u6A21\u578B\u5E93 drawer ----\r
   Geometry only; colours/spacing tokens come from the host stylesheet. The\r
   grid is two columns so each card reads as a preview poster + name (same\r
   two-line title + muted meta line as the \u8D44\u4EA7 MediaAssetCard). */\r
/* Panel root + list scroller now carry native flex utilities on the DOM\r
   (mirroring the prompts / node-library chains): root is flex h-full min-h-0\r
   flex-col gap-2 pb-4 text-sm text-foreground; list is min-h-0 flex-1\r
   overflow-x-hidden overflow-y-auto scrollbar-gutter-stable overscroll-none.\r
   Only spacing hooks that utilities don't express live here. */\r
/* #header slot stacks two rows: folder Select above, SearchInput row below;\r
   both use the header's px-4 inset, so the folder wrapper adds none. The body\r
   starts with the count row above the grid. */\r
.ic-lora-folder { flex: 0 0 auto; margin: 0; }\r
/* Native SearchInput's clear slot is a Button (inline-flex); the host sheet\r
   does not let [hidden] beat a utility class, so pin it here. */\r
.ic-lora-search-clear[hidden] { display: none !important; }\r
.ic-lora-count-wrap { flex: 0 0 auto; }\r
/* View switcher: surface/items/arrow visuals are native classes on the DOM\r
   (NATIVE_POPOVER_CONTENT / NATIVE_VIEW_ITEM / arrow SVG). Only placement stays.\r
   Menu is right-aligned to the 32px trigger; Popover sideOffset=5 + arrow 5px\r
   puts the bubble 10px below the button. z-index clears the panel + canvas. */\r
.ic-lora-viewwrap { position: relative; flex: none; }\r
.ic-lora-viewmenu {\r
  position: absolute; top: calc(100% + 10px); inset-inline-end: 0;\r
  z-index: var(--ic-z-lora-menu, 10007); display: flex; flex-direction: column; box-sizing: border-box;\r
}\r
.ic-lora-viewmenu[hidden] { display: none; }\r
.ic-lora-viewmenu-arrow {\r
  position: absolute; top: -5px; right: 11px;\r
  transform: rotate(180deg); pointer-events: none;\r
}\r
/* The opened folder menu is portaled + fixed, never clipped by the panel. */\r
.ic-lora-fmenu { position: fixed; max-height: min(60vh, 460px); overflow-y: auto; z-index: var(--ic-z-lora-menu, 10007); }\r
/* Match the \u8D44\u4EA7 grid's spacing stack: grid padding 8 + card padding 8 keeps\r
   the first thumbnail 16px from the panel edge (aligned with the 16px search\r
   box), while the card padding gives 24px between adjacent thumbnails\r
   (8 right + 8 gap + 8 left) exactly like .xog-grid/.xog-card. */\r
.ic-lora-list { padding: 0 8px 12px; }\r
.ic-lora-divider { margin-top: 8px; }\r
.ic-lora-count {\r
  font-size: var(--text-xs, 12px); line-height: 16px;\r
  color: var(--muted-foreground, #8a8a8a);\r
}\r
.ic-lora-grid {\r
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;\r
}\r
/* View modes: grid-small / grid change gridTemplateColumns inline (from JS);\r
   list turns each card into a compact horizontal row (32px thumb + name),\r
   matching the \u8D44\u4EA7 panel's AssetsListItem. */\r
.ic-lora-grid[data-view="list"] .ic-lora-card {\r
  flex-direction: row; align-items: center; gap: 8px; padding: 6px 8px; min-height: 48px;\r
}\r
.ic-lora-grid[data-view="list"] .ic-lora-thumb {\r
  flex: none; width: 32px; height: 32px; aspect-ratio: auto; border-radius: 4px;\r
}\r
.ic-lora-grid[data-view="list"] .ic-lora-thumb.is-empty i,\r
.ic-lora-grid[data-view="list"] .ic-lora-thumb.is-broken i { width: 16px; height: 16px; }\r
.ic-lora-grid[data-view="list"] .ic-lora-play-badge { display: none; }\r
/* Card matches the \u8D44\u4EA7 panel's MediaAssetCard: the native card class string\r
   (p-2 + gap-2 + rounded-lg + hover:bg-accent/20) is applied in JS. This rule\r
   keeps only the button reset; list mode below turns the card into a row. */\r
.ic-lora-card {\r
  position: relative; min-width: 0; border: 0; border-radius: 8px;\r
  background: transparent; color: var(--foreground, #ffffff);\r
  font: inherit; text-align: left; cursor: pointer;\r
}\r
.ic-lora-thumb {\r
  position: relative; display: block; width: 100%; aspect-ratio: 1 / 1;\r
  overflow: hidden; border-radius: 8px; background: var(--secondary-background, #262729);\r
}\r
.ic-lora-thumb-img { width: 100%; height: 100%; object-fit: cover; display: block; }\r
/* Native card motion: images ease to 1.05 on hover (cropped by the thumb's\r
   overflow:hidden), both directions; video previews stay still so their short\r
   loop reads clean. */\r
img.ic-lora-thumb-img { transition: transform 0.3s ease; }\r
.ic-lora-card:hover img.ic-lora-thumb-img { transform: scale(1.05); }\r
/* Video previews use the same <video> element in the grid; a small play badge\r
   marks them as playable (the lightbox opens a controlling, looping player). */\r
.ic-lora-play-badge {\r
  position: absolute; right: 6px; bottom: 6px; width: 24px; height: 24px;\r
  padding: 4px; border-radius: 9999px; color: var(--foreground, #ffffff);\r
  background: color-mix(in srgb, var(--color-black) 60%, transparent);\r
}\r
.ic-lora-thumb.is-empty, .ic-lora-thumb.is-broken {\r
  display: flex; align-items: center; justify-content: center;\r
  color: var(--muted-foreground, #8a8a8a);\r
}\r
.ic-lora-thumb.is-empty i, .ic-lora-thumb.is-broken i { width: 32px; height: 32px; }\r
/* Pin badge: the same native bookmark glyph the \u753B\u5E03\u7BA1\u7406 sidebar uses \u2014\r
   pi-bookmark-fill at size-3.5 (14px box, 16px glyph, per .ic-bookmark i), no\r
   custom plate. Coloured like the LoRA name (text-primary) so it reads white\r
   on the dark thumbnail. Only the anchor position differs: grid modes park it\r
   on the thumbnail's top-right (card padding 8 + inset 6 = 14px), clear of the\r
   video play badge at bottom-right. */\r
.ic-lora-pin-badge {\r
  position: absolute; top: 14px; right: 14px; z-index: 1;\r
  display: flex; align-items: center; justify-content: center;\r
  width: calc(var(--spacing, 4px) * 3.5); height: calc(var(--spacing, 4px) * 3.5);\r
  color: var(--text-primary, var(--fg-color, #e8e8e8));\r
  pointer-events: auto;\r
}\r
.ic-lora-pin-badge i {\r
  width: calc(var(--spacing, 4px) * 3.5); height: calc(var(--spacing, 4px) * 3.5);\r
  font-size: var(--text-base, 16px); line-height: 16px;\r
}\r
/* List rows are 32px-thumb horizontal strips: park the badge at the row's\r
   right edge, vertically centred, leaving room for the name. */\r
.ic-lora-grid[data-view="list"] .ic-lora-pin-badge {\r
  top: 50%; right: 8px; transform: translateY(-50%);\r
}\r
/* List rows park the pin badge at the row end, so both text lines keep clear\r
   of it. Title/meta typography comes from the native card classes on the DOM\r
   (MediaTitle's line-clamp-2 + text-sm/tight, meta's text-xs muted). */\r
.ic-lora-grid[data-view="list"] .ic-lora-name,\r
.ic-lora-grid[data-view="list"] .ic-lora-meta { padding-right: 26px; }\r
/* Card hover tint is the native hover:bg-accent/20 class on the card; no\r
   local override, so LoRA and \u8D44\u4EA7 cards share the same hover surface. */\r
`;

// ../../web/canvas/css/infcanvas-console.css
var infcanvas_console_default = `/* ---- 11. ComfyUI console: bottom logs panel (infcanvas-console.js) -------
   Mirrors native BottomPanel -> LogsTerminal/xterm inside the canvas. Panel
   chrome (card, TabsList/TabsTrigger, BaseTerminal, copy/close buttons,
   EssentialsPanel/ShortcutsList grid) is built in infcanvas-console.js with
   the host's own utility class strings, so this sheet keeps only the overlay
   geometry: docked position/size, absolute splitter-handle placement, the
   xterm-replacing log viewport and the floating controls clearance. */
#infcanvas-console {
  position: absolute;
  left: calc(var(--ic-sidebar-width, 56px) + 8px); right: 8px; bottom: 8px;
  z-index: var(--ic-z-console, 900);
  display: none; flex-direction: column; overflow: hidden;
  height: 50vh; min-height: 120px; max-height: 70%;
}
#infcanvas-console.is-open { display: flex; }
/* SplitterResizeHandle classes sit on the element (bg-border hairline,
   hover/data-[state=drag] bg-primary, native ::after hit area). Only the
   absolute overlay placement and interaction cursors stay local. */
.ic-console-resize-handle {
  position: absolute; top: 0; left: 0; right: 0;
  cursor: ns-resize; touch-action: none;
}
/* Side panel overlay (has-panel on #infcanvas-root) covers the stage's left
   edge; shift the console right by the live panel width so it is never hidden
   under the drawer. */
#infcanvas-root.has-panel #infcanvas-console {
  left: calc(var(--ic-sidebar-width, 56px) + var(--infcanvas-panel-width, 312px) + 8px);
}
/* Log viewport replaces xterm's canvas: xterm default monospace 14px,
   foreground #ffffff on the neutral-900 terminal surface, 1.2 line-height,
   preformatted ANSI lines and the native thin scrollbar tokens. */
.ic-console-screen {
  min-height: 0; overflow: auto;
  color: var(--foreground, #ffffff);
  font-family: var(--font-mono, "DejaVu Sans Mono", Menlo, Consolas, "Liberation Mono", monospace);
  font-size: var(--text-sm, 14px); line-height: 1.2;
  white-space: pre; overflow-wrap: normal;
  scrollbar-width: thin;
  scrollbar-color: var(--muted, #3c3d42) transparent;
}
.ic-console-screen::-webkit-scrollbar { width: 10px; height: 10px; }
.ic-console-screen::-webkit-scrollbar-track { background: transparent; }
.ic-console-screen::-webkit-scrollbar-thumb {
  background: var(--muted, #3c3d42); background-clip: padding-box;
  border: 2px solid transparent; border-radius: 9999px;
}
/* The bottom-right floating controls (mouse/zoom/minimap/grid row) is pinned
   with the Tailwind bottom-0 utility. Ride it above the open console too,
   using the same --ic-console-h the console publishes on #infcanvas-body.
   ID selector wins over the single-class utility regardless of sheet order. */
#infcanvas-controls {
  bottom: var(--ic-console-h, 0px);
}
`;

// ../../web/canvas/css/infcanvas-vueflow.css
var infcanvas_vueflow_default = `\r
#infcanvas-vueflow { position:absolute; inset:0; overflow:hidden; background:var(--background, #0F0F0F);\r
  /* ONE palette: the shared --ic-* aliases (--ic-line/--ic-panel/--ic-input/\r
     --ic-text/--ic-soft/--ic-brand/--ic-danger/--ic-hover/--ic-brand-soft/\r
     --ic-danger-soft) are declared once on #infcanvas-root and resolve to\r
     ComfyUI's own tokens. #infcanvas-vueflow is a descendant, so nodes inherit\r
     them and follow dark/light themes \u2014 do NOT re-declare them here.\r
     Only canvas-SPECIFIC variables remain, all pointing at native tokens. */\r
  --icw-bg:var(--color-charcoal-300, #232428); --icw-bar:var(--muted-foreground, #8b929e); --icw-played:var(--primary, #4a9eff);\r
  --icw-head:var(--primary, #3d9cff); --icw-head-fg:var(--foreground, #ffffff);\r
  --ic-node-bg:var(--node, #262729);\r
  /* Node card = header band + body: --node-header / --node, straight from host. */\r
  --ic-head-bg:var(--node-header, #202121); --ic-head-h:28px;\r
  /* Nodes 2.0 widget tokens: bg-input=--accent, hover=--muted, ring=--ring.\r
     Widgets are border-none + rounded-md(6px); --ic-input is a darker DIALOG\r
     surface, not the widget surface, so keep the dedicated --icnw-* aliases. */\r
  --icnw-bg:var(--accent, #313235); --icnw-hover:var(--muted, #3c3d42);\r
  --icnw-ring:var(--ring, #8a8a8a); --icnw-r:6px;\r
  --icnw-r-sm:4px; --icnw-panel:var(--card, #262729); }\r
/* \u753B\u5E03\u80CC\u666F\u6C34\u5370\uFF1A\u56FA\u5B9A\u5728 #infcanvas-vueflow \u89C6\u53E3\u4E2D\u592E\uFF08\u4E0D\u5728 vue-flow__viewport\r
   \u53D8\u6362\u5C42\u91CC\uFF09\uFF0C\u5E73\u79FB/\u7F29\u653E\u753B\u5E03\u65F6\u4FDD\u6301\u5C45\u4E2D\uFF1B.ic-flow(z:2) \u7684\u8282\u70B9\u4E0E\u8FDE\u7EBF\u76D6\u5728\u5B83\u4E0A\u9762\u3002\r
   \u56FE\u7247\u5730\u5740\u7531 flow-controller.js \u5728\u521D\u59CB\u5316\u65F6\u5199\u5165 --ic-canvas-logo\uFF08\u6A21\u5757\u76F8\u5BF9\r
   canvas-logo.svg\uFF0C\u786E\u4FDD\u6CE8\u5165\u5F0F\u6837\u5F0F\u8868\u91CC\u8DEF\u5F84\u89E3\u6790\u6B63\u786E\uFF09\u3002 */\r
#infcanvas-vueflow::before { content:""; position:absolute; inset:0; z-index:0; pointer-events:none;\r
  background-image:var(--ic-canvas-logo, none); background-position:center; background-repeat:no-repeat;\r
  background-size:min(96vmin, 1100px) auto; opacity:0.01; }\r
/* Groups render before VueFlow in DOM order; this z-index keeps every node\r
   above their tinted backdrop, exactly like LGraphCanvas.drawGroups. */\r
.ic-flow { background:transparent; position:relative; z-index:2; }\r
/* Cursor contract mirrors ComfyUI LGraphCanvas._updateCursorStyle: editable\r
   (select) mode shows the normal arrow pointer on empty canvas, while nodes are\r
   a grab hand \u2014 including while dragging, per user spec. Vue Flow ships\r
   pane.draggable / node.draggable with cursor:grab at specificity (0,2,0),\r
   which outranks a bare pane default rule even though ours is injected last \u2014\r
   so every rule here carries an extra .ic-flow/.mode-* class to win. */\r
/* Select (editable) mode: arrow pointer on empty canvas, grab hand over EVERY\r
   node (plain, image, empty \u2014 deliberately uniform rather than the ComfyUI\r
   split where only image previews get the hand). Declared on the node root so\r
   it inherits into every node body; the explicit .dragging rule keeps the grab\r
   hand while dragging too (Vue Flow's .node.draggable.dragging would flip it\r
   to grabbing). No JS writes the cursor; it clears on leaving the node. */\r
.ic-flow.mode-select .vue-flow__pane,\r
.ic-flow.mode-select .vue-flow__viewport { cursor:default; }\r
.ic-flow.mode-select .vue-flow__node { cursor:grab; }\r
.ic-flow.mode-select .vue-flow__node.dragging { cursor:grab; }\r
/* Native InputSlot/OutputSlot carry cursor-crosshair. Without it the slot\r
   inherits the node's grab hand and reads as "drag the node" instead of\r
   "start a wire". Drag mode neutralises handles via pointer-events:none. */\r
.ic-flow .vue-flow__handle { cursor:crosshair; }\r
/* Ctrl/Cmd-drag marquee selection: crosshair. Outranks the select default. */\r
.ic-flow .vue-flow__pane.selection { cursor:crosshair; }\r
/* Actively dragging the CANVAS: grabbing hand. Dragging a NODE keeps the grab\r
   hand in both modes: ComfyUI only flips to grabbing for draggingCanvas, a\r
   node drag leaves the cursor as-is. */\r
.ic-flow .vue-flow__pane.dragging,\r
.ic-flow .vue-flow__viewport.dragging { cursor:grabbing; }\r
/* Hand (read-only) mode: pane + viewport + nodes are a grab hand everywhere. */\r
.ic-flow.mode-drag .vue-flow__pane,\r
.ic-flow.mode-drag .vue-flow__viewport,\r
.ic-flow.mode-drag .vue-flow__node { cursor:grab; }\r
.ic-flow.mode-drag .vue-flow__pane.dragging,\r
.ic-flow.mode-drag .vue-flow__viewport.dragging { cursor:grabbing; }\r
/* Hand (read-only) mode: the group title strip and its four resize grips must\r
   not take pointers, otherwise a press there is eaten by the group instead of\r
   panning the canvas. Mirrors ComfyUI _processPrimaryButton's early read_only\r
   return before the groupTitle/groupResize branches. Node cards still win\r
   (they are siblings above the group), so they remain visible and pannable. */\r
.ic-flow.mode-drag .ic-group-title,\r
.ic-flow.mode-drag .ic-group__rz,\r
.ic-flow.mode-drag .icn__tagmenu.ic-group-tagmenu { pointer-events:none; }\r
/* Hand (read-only) mode: nodes, handles and wires are inert, so every press\r
   and wheel lands on the pane beneath and only pans/zooms the canvas. No\r
   node selection, dragging, editing or node-local control can start. */\r
.ic-flow.mode-drag .vue-flow__node,\r
.ic-flow.mode-drag .vue-flow__node *,\r
.ic-flow.mode-drag .vue-flow__handle,\r
.ic-flow.mode-drag .vue-flow__edge,\r
.ic-flow.mode-drag .vue-flow__edges * { pointer-events:none !important; }\r
.vue-flow__node { font-family:var(--ic-font-sans, var(--font-inter, Inter, Arial, sans-serif)); }\r
/* Input/output slot (handle) \u2014 two-tone dot per user spec (NOT plain fill):\r
   idle    : centre #AAAAAA 6px (r3), ring #B2B2B2 1px\r
   active  : centre #AAAAAA 7px (r3.5), ring #D4D4D4 1.5px (visual)\r
   On highlight BOTH rings grow 0.5px outwards. The dot is pinned to the handle\r
   centre by a FIXED -3px margin and grown with transform:scale() around\r
   transform-origin:center \u2014 scale cannot move the centre (one composited\r
   property, no interpolation desync). DO NOT animate width+margin together:\r
   their sub-pixel rounding differs mid-transition and the centre jitters even\r
   though both steady states compute equal. box-shadow spread is pre-divided by\r
   the scale (1.5 / (7/6) = 1.286px) so it renders 1.5px when active.\r
   ::after = 20px invisible hit area (getSlotInPosition \xB110), inverse-scaled by\r
   --ic-iz so the hit area stays a constant 20 SCREEN px \u2014 easy to grab even\r
   when the canvas is zoomed far out. Pairs with :connection-radius in flow-root.js. */\r
.vue-flow__handle { width:6px; height:6px; min-width:6px; min-height:6px;\r
  border-radius:50%; background:transparent; border:0; }\r
.vue-flow__handle::before { content:""; position:absolute; left:50%; top:50%;\r
  width:6px; height:6px; margin-left:-3px; margin-top:-3px;\r
  transform:scale(1); transform-origin:center center;\r
  border-radius:50%; background:var(--color-smoke-600, #aaa);\r
  box-shadow:0 0 0 1px var(--color-smoke-600, #b2b2b2);\r
  transition:transform .1s, box-shadow .1s; }\r
.vue-flow__handle::after { content:""; position:absolute; width:20px; height:20px;\r
  left:50%; top:50%; transform:translate(-50%,-50%) scale(var(--ic-iz, 1)); border-radius:50%; }\r
.vue-flow__handle:hover::before, .vue-flow__handle.connectingto::before,\r
.vue-flow__handle.vue-flow__handle-connecting::before,\r
.vue-flow__handle.vue-flow__handle-valid::before { transform:scale(1.166667);\r
  box-shadow:0 0 0 1.286px var(--color-neutral-300, #d4d4d4); }\r
/* Wire idle colour follows the host's per-datatype palette, exactly like\r
   ComfyUI's Vue nodes (getSlotColor -> var(--color-datatype-<TYPE>)).\r
   makeIcEdge sets --ic-edge-tone per edge from its source node kind, so wires\r
   differ by type AND re-colour when the theme changes. Fallback = classic #9a9. */\r
.vue-flow__edge-path.ic-edge { stroke:var(--ic-edge-tone, var(--color-smoke-700, #9a9)); stroke-width:3; }\r
/* In-flight link is drawn by the #connection-line slot (IcConnectionLine:\r
   source dot = host IMAGE datatype colour (follows theme), cursor dot amber).\r
   This rule is only a fallback if the slot ever misses; bundle default is grey.\r
   --ic-conn-tone is set inline by IcConnectionLine from --color-datatype-IMAGE. */\r
.vue-flow__connection-path { stroke:var(--ic-conn-tone, #AAFFAA); stroke-width:3; fill:none; }\r
/* Frozen released wire lives in the zoom-pane graph layer; let its <g> paint\r
   far outside the 1x1 host <svg>, and never eat pointer events from the menu. */\r
.ic-frozen-conn { position:absolute; left:0; top:0; overflow:visible; pointer-events:none; }\r
/* Vue Flow adds .updating to edges during recompute and its CSS forces #777\r
   grey at equal specificity, overriding .ic-edge -> a wire flashes grey. Pin\r
   our green for that state only; leave .selected/.focus feedback untouched. */\r
.vue-flow__edge.updating .vue-flow__edge-path.ic-edge { stroke:var(--ic-edge-tone, var(--color-smoke-700, #9a9)); }\r
.ic-edge-border { fill:none; stroke:color-mix(in srgb, var(--color-black) 50%, transparent); stroke-width:7; stroke-linecap:round; }\r
.vue-flow__edge.selected .vue-flow__edge-path.ic-edge { stroke:var(--color-primary-comfy-canvas, #b3c9b3); }\r
.ic-edge-g { pointer-events:none; }\r
.ic-edge-dot-hit { pointer-events:all; cursor:pointer; }\r
.ic-edge-dot-halo { fill:transparent; }\r
.ic-edge-dot-core { fill:var(--ic-edge-tone, var(--color-smoke-700, #9a9)); }   /* fixed r=5 outer size, never grows */\r
/* Active marker = centre r=3 turns black INSIDE the fixed r=5 core, leaving a\r
   2px tone-coloured outer ring (user spec: \u4E2D\u5FC3\u9ED1 + \u4FDD\u7559\u5916\u57082px). core size never changes. */\r
.ic-edge-dot-center { fill:transparent; pointer-events:none; transition:fill .1s ease; }\r
.ic-edge-dot-hit:hover .ic-edge-dot-center { fill:var(--color-black, #000); }\r
/* Same-type multi-wire label: same capsule metrics as .icn__tag-chip\r
   (20px tall, 10px radius, 12px/400 white text, .02em tracking), no dot. */\r
.ic-edge-label-hit { pointer-events:all; cursor:pointer; }\r
/* Capsule fill follows the wire stroke: per-kind tone idle, #b3c9b3 selected, #fff\r
   when the whole branch is highlighted. Dark text on the white highlight\r
   keeps the label readable. */\r
.ic-edge-label-bg { fill:var(--ic-edge-tone, var(--color-smoke-700, #9a9)); }\r
.ic-edge-label-text { fill:var(--foreground, #fff); font-family:var(--ic-font-sans, var(--font-inter, Inter, Arial, sans-serif)); font-size:var(--text-xs, 12px);\r
  line-height:1; font-weight:var(--font-weight-normal, 400); letter-spacing:.02em;\r
  text-anchor:middle; dominant-baseline:middle; pointer-events:none; }\r
.ic-edge-label-hit:hover .ic-edge-label-bg { filter:brightness(1.12); }\r
.vue-flow__edge.selected .ic-edge-label-bg { fill:var(--color-primary-comfy-canvas, #b3c9b3); }\r
.ic-edge-g.is-hl .ic-edge-label-bg { fill:var(--foreground, #fff); }\r
.ic-edge-g.is-hl .ic-edge-label-text { fill:var(--background, #000); }\r
.ic-flow.is-far .ic-edge-label-hit { display:none; }\r
.ic-flow.is-far .ic-edge-dot-hit { display:none; }\r
.ic-flow.is-far .ic-edge-dot { display:none; }   /* legacy check_edges.js reads .ic-edge-dot display */\r
.ic-edge-g.is-hl .vue-flow__edge-path.ic-edge { stroke:var(--foreground, #fff); }\r
.ic-edge-g.is-hl .ic-edge-dot-core { fill:var(--foreground, #fff); }\r
/* On cut-highlight only the wire core turns white; the dark outline\r
   (.ic-edge-border) keeps its original rgba(0,0,0,.5) so the wire stays\r
   legible against the white stroke. */\r
.vue-flow__edge.is-cut .vue-flow__edge-path.ic-edge { stroke:var(--foreground, #fff); }\r
.vue-flow__edge.is-cut .ic-edge-dot-core { fill:var(--foreground, #fff); }\r
.ic-flow.is-cut-mode .vue-flow__pane { cursor:crosshair; }\r
/* The Alt-knife stroke: a white core with a soft halo, drawn over the wires. */\r
.ic-cut-trail { position:absolute; inset:0; width:100%; height:100%;\r
  pointer-events:none; z-index:9; overflow:visible; }\r
.ic-cut-trail path { fill:none; stroke:var(--foreground, #fff); stroke-width:2;\r
  stroke-linecap:round; stroke-linejoin:round;\r
  filter:drop-shadow(0 0 3px color-mix(in srgb, var(--foreground, #fff) 65%, transparent)); }\r
/* Multi-selection outline, mirroring ComfyUI's Comfy.SelectionBorder:\r
   host --border colour, 2px dashes at 5/5, 8px corners, never interactive.\r
   The side drawer is a sibling overlay at z=12 so it stays above this rect. */\r
.ic-selection-border { position:absolute; inset:0; width:100%; height:100%;\r
  pointer-events:none; z-index:10; overflow:visible; }\r
/* Groups live INSIDE VueFlow's transformation pane (the zoom-pane slot), in\r
   graph units, so the 12px radius / 1px border / 20px grips scale with the\r
   viewport exactly like a node card. The pane is its own stacking context:\r
   nodes are z=0, so the translucent backdrop sits at z=-1 and the interactive\r
   strip/grips layer sits above them. All metrics below are GRAPH pixels. */\r
/* Group uses the host's two-pass fill pattern (box, then title strip over it),\r
   but at 10% white each: 1-0.9^2 = ~19% over the title, 10% on the body.\r
   Border is 50% white, text at 82% white. */\r
.ic-group { position:absolute; z-index:-1; pointer-events:none; box-sizing:border-box;\r
  border:1px solid color-mix(in srgb, var(--foreground, #fff) 50%, transparent); border-radius:12px;\r
  background:color-mix(in srgb, var(--foreground, #fff) 10%, transparent); color:color-mix(in srgb, var(--foreground, #fff) 82%, transparent); overflow:visible;\r
  font-size:var(--text-xl, 20px); }\r
/* Selected groups mirror a selected node's 3px pure-white highlight ring\r
   (.icn.is-selected uses box-shadow:0 0 0 3px var(--foreground, #fff)). An outline is drawn\r
   outside the border box anyway, so offset stays 0 -- the ring hugs the group\r
   edge exactly like a node's, with no gap. */\r
.ic-group.is-selected { border-color:color-mix(in srgb, var(--foreground, #fff) 85%, transparent);\r
  outline:3px solid var(--foreground, #fff); outline-offset:0; }\r
/* Live drag-in target: identical highlight to a selected group. */\r
.ic-group.is-drop-target { border-color:color-mix(in srgb, var(--foreground, #fff) 85%, transparent);\r
  outline:3px solid var(--foreground, #fff); outline-offset:0; }\r
.ic-group-ui.is-drop-target .ic-group-title { color:var(--foreground, #fff); }\r
/* The layer itself is inert (the pane already is); only its children take\r
   pointers. No z-index here on purpose: this must NOT be a stacking context,\r
   so the title can sit BELOW node cards (a group is a backdrop, not an overlay)\r
   while its tools/grips/palette stay above them via their own z-index. */\r
.ic-group-ui { position:absolute; pointer-events:none; box-sizing:border-box; }\r
/* Group title follows the node badge-title pattern: no full-width band. The\r
   name and tag are 20px accent badges parked at the group's top-right corner;\r
   the whole cluster stays the drag / dblclick-rename / contextmenu handle. */\r
.ic-group-title { position:absolute; left:0; right:0; top:auto; bottom:calc(100% + 4px); z-index:-1;\r
  display:flex; align-items:center; justify-content:flex-end; gap:6px; box-sizing:border-box;\r
  height:20px; white-space:nowrap; pointer-events:auto; cursor:grab; user-select:none; }\r
/* Same dragging feedback as Vue Flow's .vue-flow__node.draggable.dragging. */\r
.ic-group-ui.is-dragging .ic-group-title { cursor:grabbing; }\r
/* Same 20px badges as .icn--badge-title .icn__name / .icn__tag-add / .icn__tag-chip. */\r
.ic-group-name { display:inline-block; box-sizing:border-box; max-width:200px; height:20px;\r
  padding:0 6px; border-radius:5px; background:var(--accent, #313235); color:var(--ic-soft, #b1b1b1);\r
  font-size:var(--text-xs, 12px); line-height:20px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }\r
.ic-group-title .icn__tag-chip, .ic-group-title .icn__tag-add {\r
  box-sizing:border-box; height:20px; padding:0 7px; border:1px solid var(--studio-border, var(--border, #494a50));\r
  border-radius:5px; background:var(--accent, #313235); color:var(--ic-soft, #b1b1b1);\r
  font-size:var(--text-xs, 12px); line-height:20px; }\r
.ic-group-title .icn__tag-add { width:20px; padding:0; border-color:transparent; }\r
.ic-group-title .icn__tag-chip { max-width:130px; gap:5px; border-color:transparent; }\r
.ic-group-title .icn__tag-chip .icn__tag-chip-dot { width:6px; height:6px; }\r
.ic-group-title .icn__tag-add:hover, .ic-group-title .icn__tag-chip:hover {\r
  background:var(--studio-accent, var(--icnw-hover, #3c3d42)); color:var(--foreground, #fff); }\r
/* The palette is the very same .icn__tagmenu component; anchor it just below\r
   the badge, which now floats ABOVE the group's top edge. */\r
.icn__tagmenu.ic-group-tagmenu { left:auto; right:6px; width:max-content;\r
  top:0; pointer-events:auto; }\r
.ic-group-title-input { position:absolute; right:0; top:auto; bottom:calc(100% + 4px); z-index:-1; box-sizing:border-box;\r
  width:200px; max-width:100%; height:20px; padding:0 6px; border:0;\r
  border-radius:5px; outline:none; background:var(--accent, #313235); color:var(--foreground, #fff);\r
  font-size:var(--text-xs, 12px); line-height:20px; pointer-events:auto; }\r
/* Corner grips: same 20px box / 8px glyph / upstream SVG path as node resize. */\r
.ic-group__rz { position:absolute; width:20px; height:20px; z-index:2;\r
  opacity:0; transition:opacity .12s ease; pointer-events:auto; }\r
/* Resize grips appear only while the group is selected (or actively dragged),\r
   never on hover \u2014 moving the pointer across the title bar must not restyle\r
   the group. */\r
.ic-group-ui.is-selected .ic-group__rz,\r
.ic-group__rz.is-active { opacity:1; }\r
.ic-group__rz svg { position:absolute; width:40%; height:40%; }\r
.ic-group__rz svg path { fill:none; stroke:var(--color-muted-foreground, rgba(255,255,255,.62));\r
  stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }\r
.ic-group__rz:hover svg path, .ic-group__rz.is-active svg path { stroke:var(--primary, #0b8ce9); }\r
.ic-group__rz--se { right:-4px; bottom:-4px; cursor:se-resize; }\r
.ic-group__rz--se svg { top:4px; left:4px; }\r
.ic-group__rz--ne { right:-4px; top:-4px; cursor:ne-resize; }\r
.ic-group__rz--ne svg { bottom:4px; left:4px; transform:scaleY(-1); }\r
.ic-group__rz--sw { left:-4px; bottom:-4px; cursor:sw-resize; }\r
.ic-group__rz--sw svg { top:4px; right:4px; transform:scaleX(-1); }\r
.ic-group__rz--nw { left:-4px; top:-4px; cursor:nw-resize; }\r
.ic-group__rz--nw svg { bottom:4px; right:4px; transform:scale(-1,-1); }\r
/* Group + multi-select toolbars live OUTSIDE the zoom pane (siblings of the\r
   selection border in #infcanvas-vueflow), positioned in screen pixels so they\r
   keep a constant size and never skew while the canvas zooms. The host div is\r
   placed by JS at the anchor's screen centre/top, so translate(-50%,-100%)\r
   keeps the panel centred and hovering above the target.\r
   Chrome + buttons now match the node action row (.icn__tools / .icn__tool):\r
   same 32px panel, 26px buttons, --background fill and --shadow-color shadow.\r
   Only the positioning differs (screen space vs the zoomed node layer), so the\r
   two container rules below keep their own transform/z-index/pointer-events. */\r
.ic-group-tools { position:absolute; z-index:11;\r
  display:flex; align-items:center; gap:6px; height:calc(var(--studio-control-height, 32px) + 8px); padding:4px;\r
  box-sizing:border-box; white-space:nowrap; transform:translate(-50%,-100%);\r
  -webkit-user-select:none; user-select:none; pointer-events:auto;\r
  border:0; border-radius:var(--studio-float-radius, var(--radius-xl, 12px));\r
  background:var(--studio-float-bg, var(--background, #171718));\r
  box-shadow:var(--studio-float-shadow, 0 2px 16px 0 var(--shadow-color, #0006)); }\r
/* Selection toolbox: layer-outside (screen pixels, see .ic-group-tools),\r
   centred 10px above the selection box. */\r
.ic-selection-tools { position:absolute; z-index:11; display:flex; align-items:center;\r
  gap:6px; height:calc(var(--studio-control-height, 32px) + 8px); padding:4px; box-sizing:border-box; white-space:nowrap;\r
  transform:translate(-50%, -100%); pointer-events:auto;\r
  -webkit-user-select:none; user-select:none;\r
  border:0; border-radius:var(--studio-float-radius, var(--radius-xl, 12px));\r
  background:var(--studio-float-bg, var(--background, #171718));\r
  box-shadow:var(--studio-float-shadow, 0 2px 16px 0 var(--shadow-color, #0006)); }\r
/* Buttons in BOTH toolbars reuse .icn__tool (the node action-row button), so\r
   dimensions / hover / icon opacity / --danger state stay identical to the\r
   node tools. Only extra rule needed: the old <i> glyph sizing is replaced by\r
   .icn__tool-icon; no per-toolbar button rules remain. */\r
/* Marquee box: window mode (left->right, SelectionMode.Full) = blue solid,\r
   crossing mode (right->left, SelectionMode.Partial) = green dashed. The\r
   .ic-flow container gets .marquee-crossing while a crossing stroke is active. */\r
.vue-flow__selection { background:color-mix(in srgb, var(--color-blue-400) 8%, transparent); border:1px solid color-mix(in srgb, var(--color-blue-400) 60%, transparent);\r
  border-style:solid; }\r
.ic-flow.marquee-crossing .vue-flow__selection { background:color-mix(in srgb, var(--color-green-400) 10%, transparent);\r
  border:1px dashed color-mix(in srgb, var(--color-green-400) 75%, transparent); }\r
/* Vue Flow renders a full-box NodesSelection rect on top of multi-selected\r
   nodes (pointer-events:all by default). It swallows every click, so a plain\r
   click can no longer replace the selection and Shift/Ctrl+click cannot toggle\r
   individual nodes -- the exact "selection feels broken" symptom. LiteGraph\r
   has no such overlay: clicking a node selects it, dragging any selected node\r
   moves the whole group, and the empty space between nodes belongs to the\r
   pane. Let the rect be visual only; group dragging still works via nodes. */\r
.vue-flow__nodesselection-rect { pointer-events:none!important; background:transparent; border:0; }\r
.ic-hide-edges .vue-flow__edge { display:none; }\r
\r
/* ---- asset node shell: reference .demo-node (border:0 / padding:0 / radius 12),\r
   selected ring = ComfyUI's NODE_BOX_OUTLINE_COLOR (var(--foreground, #FFF)) at\r
   LGraphCanvas.connections_width (3). The node name is a top-left capsule\r
   instead of a 30px title bar; the hover tool row sits above the frame. ---- */\r
/* Node shadow mirrors host Nodes 2.0 LGraphNode.vue: the root carries the\r
   Tailwind drop-shadow-lg filter = drop-shadow(0 9px 7px var(--shadow-color)),\r
   and --shadow-color is #0006 (rgba(0,0,0,.4)). It is a FILTER, not a\r
   box-shadow: it follows the card's rounded/transparent silhouette. The node\r
   lives in the zoom pane, so these px are graph units and scale with it.\r
   The 3px white selection ring is a separate box-shadow (host outline). */\r
/* State colour lives on the NAME badge as an outline, never on the node frame.\r
   The frame keeps only the white selection ring; running/waiting/error tint\r
   .icn__name instead, so a coloured state ring never fights the selection ring. */\r
/* Muted (Ctrl+M) / ignored (Ctrl+B) mirror ComfyUI's node-mode visuals\r
   (LGraphNode.vue + LiteGraph): BOTH dim to 0.5 opacity \u2014 they never run \u2014\r
   but only BYPASS gets ComfyUI's 60%-transparent --color-bypass veil\r
   (#6a246a99), the before:bg-bypass/60 overlay. So a muted node reads\r
   neutral/dimmed while an ignored (pass-through) node reads PURPLE. The veil\r
   is pointer-events:none, rounded to the card, above the header (z-index 6)\r
   yet below the toolbars (30) and tag menu (70), so controls stay reachable. */\r
.icn.is-muted, .icn.is-ignored { opacity:.45; }\r
.icn.is-ignored::before {\r
  content:""; position:absolute; inset:0; z-index:8; border-radius:12px;\r
  background:color-mix(in srgb, var(--color-bypass) 60%, transparent);\r
  background:color-mix(in oklab, var(--color-bypass, #6a246a) 60%, transparent);\r
  pointer-events:none;\r
}\r
.icn__status-flag { display:inline-flex; align-items:center; justify-content:center;\r
  flex:0 0 auto; margin-left:6px; pointer-events:auto; }\r
/* Flag glyphs echo the node treatment: muted = neutral grey, ignored = the\r
   bypass purple (derived from the same native token, lifted for legibility). */\r
.icn__status-flag.is-muted { color:var(--muted-foreground, #8a8a8a); }\r
.icn__status-flag.is-ignored {\r
  color:color-mix(in oklab, var(--color-bypass, #6a246a) 55%, white);\r
}\r
/* \u6240\u6709\u8282\u70B9\u5361\u7247\u7684\u4E0B\u89D2\u90FD\u4FDD\u6301 12px \u5706\u89D2\uFF08\u4E0E .icn \u5916\u58F3\u4E00\u81F4\uFF09\u3002\u4E4B\u524D\u628A media body\r
   \u8BBE\u6210\u76F4\u89D2 0\uFF0C\u4E0D\u900F\u660E\u65B9\u5F62\u80CC\u666F\u628A\u5916\u58F3\u7684\u4E0B\u5706\u89D2\u586B\u5E73\uFF0C\u89C6\u89C9\u4E0A\u5DE6\u53F3\u4E0B\u89D2\u53D8\u5C16\u3002\u56FE\u7247\u7528\r
   object-fit:contain + \u540C\u8272\u80CC\u666F\uFF0Cbody \u5706\u89D2\u53EA\u88C1\u540C\u8272\u7559\u767D\u3001\u4E0D\u4F1A\u88C1\u56FE\u7247\u5185\u5BB9\u3002 */\r
\r
/* ComfyUI 2.0 node header: a REAL strip at the top of the card, not an overlay.\r
   LGraphNode.vue wraps everything in bg-node-header (charcoal-700 #202121) and\r
   paints the body bg-node (charcoal-600 #262729) underneath it, so the title\r
   band reads as a darker block \u2014 that is the whole trick. NodeHeader.vue is\r
   p-1 (4px) around an icon-sm control with a truncating title at text-xs.\r
   The collapse chevron is intentionally omitted (we have no collapse). */\r
/* While generating, the header band itself is the progress bar: a #133A56\r
   fill grows left\u2192right across the full header width, behind the title text\r
   (title keeps pointer-events:auto so it stays legible & editable). */\r
\r
/* ComfyUI draws the title as BARE TEXT inside the header band (NodeHeader.vue\r
   wraps an EditableText, whose resting state is a plain span and whose editing\r
   state is a borderless input: rounded-none, zero padding, no focus ring).\r
   No capsule, no chip, no hover plate \u2014 the darker band IS the affordance. */\r
.icn__name--edit { min-width:60px; max-width:260px; overflow:hidden; text-overflow:clip;\r
  background:transparent; outline:none; box-shadow:none;\r
  cursor:text; user-select:text; }\r
/* Header tag: a single colour capsule (or the add icon) pinned to the right of\r
   the title band. The title above is flex-shrunk so a long name can never push\r
   the tag out (name gets the ellipsis, tag stays put). Header is pointer-events\r
   :none, so the control opts back in. z-index 2 keeps it above the progress fill. */\r
.icn__name { flex:0 1 auto; min-width:0; }\r
.icn__tag { flex:0 0 auto; margin-left:auto; position:relative; z-index:2; pointer-events:auto;\r
  display:inline-flex; align-items:center; align-self:center; line-height:0; }\r
.icn__tag-add, .icn__tag-chip { display:inline-flex; align-items:center; justify-content:center;\r
  box-sizing:border-box; border:0; padding:0; cursor:pointer; }\r
.icn__tag-add { width:18px; height:18px; border-radius:4px; color:var(--ic-soft, #8a8a8a);\r
  background:transparent; transition:background-color .15s ease, color .15s ease; }\r
.icn__tag-add:hover { color:var(--foreground, #fff); background:color-mix(in srgb, var(--foreground, #fff) 12%, transparent); }\r
.icn__tag-chip { height:20px; max-width:130px; padding:0 9px; border-radius:var(--studio-radius-control, 10px);\r
  gap:6px; box-sizing:border-box; border:1px solid color-mix(in srgb, var(--foreground, #fff) 12%, transparent);\r
  background:color-mix(in srgb, var(--foreground, #fff) 8%, transparent);\r
  color:var(--foreground, #fff); font-size:var(--text-xs, 12px); line-height:1; font-weight:var(--font-weight-normal, 400); letter-spacing:.02em;\r
  overflow:hidden; transition:background-color .15s ease, border-color .15s ease, filter .15s ease; }\r
.icn__tag-chip-dot { flex:0 0 auto; width:6px; height:6px; border-radius:50%;\r
  background:var(--icn-tag-color, var(--foreground, #fff));\r
  box-shadow:0 0 0 2px color-mix(in srgb, var(--icn-tag-color, var(--foreground, #fff)) 20%, transparent); }\r
.icn__tag-chip-name { display:inline-flex; align-items:center; height:100%; min-width:0;\r
  line-height:1; overflow:hidden; white-space:nowrap; }\r
.icn__tag-chip:hover { filter:brightness(1.12); }\r
/* ---- ComfyUI badge title (Studio image + LoRA stack only) ----\r
   The native canvas draws its badge row just ABOVE the node's top-right corner\r
   (LGraphNode.drawBadges: height 20, radius 5, --accent plate, --ic-soft text).\r
   These two cards drop the full-width title band: the node title is the first\r
   badge and the existing tag control is the second one. */\r
.icn--badge-title .icn__head { position:absolute; left:0; right:0; top:auto; bottom:calc(100% + 8px);\r
  height:20px; padding:0; display:flex; align-items:center; justify-content:flex-end; gap:8px;\r
  background:transparent; border-radius:0; overflow:visible; pointer-events:none; }\r
.icn--badge-title .icn__name { display:inline-block; box-sizing:border-box; max-width:100%; height:20px;\r
  padding:0 6px; border-radius:5px; background:var(--accent, #313235); color:var(--ic-soft, #8a8a8a);\r
  font-size:var(--text-xs, 12px); line-height:20px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;\r
  pointer-events:auto; }\r
.icn--badge-title .icn__name--edit { min-width:60px; max-width:260px; }\r
.icn--badge-title .icn__tag { margin-left:0; height:20px; }\r
.icn--badge-title .icn__tag-add, .icn--badge-title .icn__tag-chip {\r
  box-sizing:border-box; height:20px; padding:0 7px;\r
  border:1px solid var(--studio-border, var(--border, #494a50));\r
  border-radius:var(--studio-radius-control, 6px);\r
  background:var(--studio-secondary, var(--accent, #313235));\r
  color:var(--studio-foreground, var(--foreground, #fff));\r
  font-size:var(--studio-text-ui, var(--text-xs, 12px));\r
  transition:background-color .15s ease, color .15s ease, border-color .15s ease; }\r
.icn--badge-title .icn__tag-add { width:20px; padding:0; border-color:transparent;\r
  background:var(--accent, #313235); border-radius:5px;\r
  color:var(--ic-soft, #8a8a8a); }\r
.icn--badge-title .icn__tag-add:hover { background:var(--studio-accent, var(--icnw-hover, #3c3d42));\r
  color:var(--studio-foreground, var(--foreground, #fff)); }\r
.icn--badge-title .icn__tag-chip { max-width:130px; gap:5px; border-color:transparent;\r
  background:var(--accent, #313235); border-radius:5px; }\r
.icn--badge-title .icn__tag-chip-dot { width:6px; height:6px; box-shadow:none; }\r
.icn--badge-title .icn__tag-chip:hover { background:var(--studio-accent, var(--icnw-hover, #3c3d42));\r
  border-color:transparent; }\r
.icn--badge-title .icn__status-flag { margin-left:0; box-sizing:border-box; height:20px; min-width:20px;\r
  padding:0 5px; border-radius:5px; background:var(--accent, #313235); }\r
.icn--badge-title .icn__tagmenu { top:-2px; }\r
.icn--badge-title .icn__body { border-radius:12px; }\r
/* Studio image card shares the LoRA node surface token so the two new node\r
   types read as one family. Only the Studio node is targeted; media/text\r
   results keep their original backgrounds. */\r
.icn--studio .icn__body, .icn--studio .icn__gen-empty, .icn--studio .icn__empty, .icn--studio .icn__media {\r
  background:var(--studio-node-glow), var(--icn-node-bg); }\r
.icn--studio .icn__gen-empty > i { width:var(--ic-empty-size, 120px); height:var(--ic-empty-size, 120px); line-height:1; }\r
/* Studio popovers are children of the Studio rowbox: top layer, own scroll.\r
   Declared BEFORE the individual popover blocks so each block's own\r
   z-index/overflow (when it differs) still wins by source order. */\r
.icn__st-pop { z-index:2400; overflow-y:auto; }\r
/* Palette menu: shares the node popover skin below; keeps anchor + width. */\r
.icn__tagmenu { right:6px; top:calc(var(--ic-head-h, 28px) + 4px); z-index:70; min-width:168px; }\r
.icn__tagmenu-item > i { margin-left:auto; color:var(--ic-text, var(--studio-foreground)); }\r
.icn__tagmenu-dot { flex:0 0 auto; width:9px; height:9px; border-radius:50%; }\r
.icn__tagmenu-name { flex:1 1 auto; min-width:0; }\r
.icn__tagmenu-clear { margin-top:4px; padding:8px 10px 4px; border:0; border-top:1px solid var(--border); cursor:pointer;\r
  background:transparent; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground)));\r
  font:inherit; font-size:12px; text-align:left; }\r
.icn__tagmenu-clear:hover { color:var(--ic-text, var(--studio-foreground)); }\r
\r
/* Single-node action row mirrors the multi-select toolbox (.ic-selection-tools):\r
   one dark floating panel with a border/radius/shadow, transparent buttons that\r
   highlight on hover. Centred above the node via left:50% + translate, which\r
   also carries the show/hide slide so the transform never fights for both. */\r
/* Layer-outside chrome: the action row lives inside VueFlow's scale(zoom)\r
   pane, so it is multiplied by --ic-iz (= 1/zoom) to stay a constant SCREEN\r
   size. transform-origin is the bottom-centre anchor so the inverse scale\r
   never drags it off the node's top edge. The gap stays literal graph-space\r
   (calc(100% + 20px)), so it scales together with the node card on zoom. */\r
/* Zoom must NOT transition transform on inverse-scaled chrome: --ic-iz\r
   changes on every viewport tick, so a transform tween plays as a brief\r
   size jump and snap-back. Only opacity/visibility animate on show/hide. */\r
.icn__tools { position:absolute; left:50%; bottom:calc(100% + 20px); width:max-content; z-index:30;\r
  display:flex; align-items:center; gap:6px; height:calc(var(--studio-control-height, 32px) + 8px); padding:4px; box-sizing:border-box;\r
  white-space:nowrap; pointer-events:none; opacity:0; visibility:hidden;\r
  transform-origin:bottom center; transform:translate(-50%, 4px) scale(var(--ic-iz, 1));\r
  transition:opacity .12s ease, visibility 0s linear .12s;\r
  border:1px solid var(--studio-border, var(--border, #494a50)); border-radius:var(--studio-float-radius, var(--radius-xl, 12px));\r
  background:var(--studio-float-bg, var(--background, #171718));\r
  box-shadow:var(--studio-float-shadow, 0 2px 16px 0 var(--shadow-color, #0006)); }\r
/* The panel belongs to the SELECTED node only: hovering a node no longer pops\r
   a floating toolbar over its neighbours. Selecting is one click on the node\r
   itself (or a Ctrl box-select), so the row is still one click away. */\r
.icn.is-selected .icn__tools {\r
  opacity:1; visibility:visible; z-index:36; transform:translate(-50%, 0) scale(var(--ic-iz, 1));\r
  transition:opacity .12s ease, visibility 0s; }\r
/* Toolbar buttons reuse the Studio bottom main-menu button skin\r
   (.icn__gpv--studio .icn__st-btn): ONE shared declaration so the selected\r
   node action row and the Studio bottom menu row can never drift apart \u2014\r
   6% foreground pill, 8px radius, 12px/500 label, 8px icon gap, 14px icon,\r
   hover lifts to 10%. */\r
.icn__tool { pointer-events:auto; }\r
.icn__tool,\r
.icn__gpv--studio .icn__st-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px;\r
  box-sizing:border-box; height:var(--studio-control-height, 32px); padding:8px; border:0; border-radius:var(--studio-radius-control, 8px);\r
  background:color-mix(in srgb, var(--studio-foreground) 6%, transparent); color:inherit;\r
  font:inherit; font-size:12px; font-weight:500; line-height:16px; white-space:nowrap; cursor:pointer;\r
  transition:background-color .15s ease; }\r
.icn__tool-icon { flex:0 0 auto; display:block; width:14px; height:14px; }\r
.icn__tool:hover,\r
.icn__gpv--studio .icn__st-btn:hover:not(:disabled) { background:color-mix(in srgb, var(--studio-foreground) 10%, transparent); }\r
.icn__tool--danger:hover { background:var(--destructive, var(--ic-danger, #b33a3a)); color:var(--studio-foreground, var(--ic-text, #ffffff)); }\r
\r
/* Media fills the whole card; media elements are inert so dragging the node\r
   and clicking the canvas behave exactly like the reference .vp-video. */\r
.icn__media { position:absolute; inset:0; width:100%; height:100%; object-fit:contain;\r
  background:var(--ic-node-bg, #262729); display:block; pointer-events:none; }\r
/* Generation history popover: mounted INSIDE the node toolbar (.icn__tools),\r
   so it moves with the toolbar and inherits its inverse scale (1:1 screen\r
   pixels). Anchored below the toolbar, left-aligned with the \u5386\u53F2 button\r
   (toolbar padding 4px). Lists every snapshot in resultHistory newest-first;\r
   each row previews on click and ends with its own rerun button. Chrome uses\r
   the same Studio card tokens as .icn__tagmenu (card / border / radius /\r
   popover shadow). */\r
.icn__st-pop.icn__histpop { left:4px; top:calc(100% + 6px); z-index:75; width:340px;\r
  max-height:min(320px, 60vh); overflow:hidden; pointer-events:auto; }\r
/* Head also carries .pop-title (6px 10px 4px, 12px muted); only the row\r
   layout and counter alignment stay here. */\r
.icn__histhead { display:flex; align-items:center; justify-content:space-between; gap:8px; }\r
.icn__histtitle { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__histcount { flex:0 0 auto; font-variant-numeric:tabular-nums; }\r
.icn__histempty { text-align:center; }\r
.icn__histlist { flex:1 1 auto; }\r
.icn__st-pop .icn__histrow { flex:none; outline:none; }\r
.icn__histrow:focus-visible { box-shadow:0 0 0 1px var(--ring, var(--ic-brand, #0b8ce9)); }\r
.icn__st-pop .icn__histrow.is-active { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); }\r
.icn__hist-thumb { flex:0 0 auto; width:38px; height:38px; padding:0; overflow:hidden; box-sizing:border-box;\r
  display:flex; align-items:center; justify-content:center;\r
  background:var(--ic-input, #171718); color:var(--ic-soft, #8a8a8a);\r
  border:1px solid var(--border, var(--ic-border, #494a50)); border-radius:var(--studio-radius-control, 8px); }\r
/* Non-image rows (video/audio/text) use the Studio model-list icon tile:\r
   22px filled rounded square, 10% foreground, no outline border. Image\r
   rows keep the 38px preview frame above. */\r
.icn__hist-thumb--icon { width:22px; height:22px; border:0; border-radius:6px;\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent);\r
  color:var(--ic-text, var(--studio-foreground)); }\r
.icn__history-thumb { width:100%; height:100%; object-fit:cover; display:block; }\r
.icn__history-kind { line-height:1; }\r
.icn__histmeta { flex:1 1 auto; min-width:0; display:flex; flex-direction:column; gap:2px; }\r
.icn__histframe { flex:0 0 auto; }\r
.icn__histtime { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;\r
  font-size:12px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground)));\r
  font-variant-numeric:tabular-nums; }\r
.icn__hist-rerun { flex:0 0 auto; }\r
.icn__wave-audio { display:none; }\r
/* The waveform owns the whole node: the control bar is a transparent overlay,\r
   so reserving its 98px left a dead band under the bars and made the wave look\r
   jammed against the top edge. plotBox() keeps the bars clear of the button row\r
   instead. */\r
.icn__wave-host { position:absolute; inset:0; overflow:hidden; background:var(--icw-bg);\r
  cursor:inherit; touch-action:none; user-select:none; }\r
.icn__wave { display:block; width:100%; height:100%; pointer-events:none; }\r
/* Static preview: waveform fills the area above the native controls and\r
   stays transparent so the Studio card surface shows through. */\r
.icn__wave-host--static { inset:0 0 56px 0; background:transparent; pointer-events:none; }\r
/* The name capsule floats at top-left (top:8, height:22) and the copy button\r
   at top-right (top:6, height:22). Reserve the whole first line (30px) so the\r
   text starts on line two and is never covered by either corner affordance. */\r
/* Layout only: typography and Markdown spacing come from the host's\r
   .comfy-markdown-content (design-system _markdown.css), added in the template.\r
   pre-wrap used to turn the newlines between marked's tags into extra blank\r
   lines; local p/h/ul/ol margins duplicated (and fought) the host rules. */\r
.icn__text { position:absolute; inset:0; padding:30px 10px 8px;\r
  color:var(--ic-text, #ffffff); overflow:auto; word-break:break-word; }\r
/* Corner copy/translate controls on text results: square corner labels.\r
   Rest = --accent plate (#313235) with --ic-soft glyph (#b1b1b1); hover\r
   = --studio-accent plate with --foreground glyph \u2014 exactly the Studio\r
   control tokens. Anchored top-LEFT in the reserved first line so neither\r
   corner control collides with the right-side scrollbar thumb. */\r
.icn__text-copy { position:absolute; left:6px; top:6px; z-index:6;\r
  box-sizing:border-box; width:20px; height:20px; display:inline-flex;\r
  align-items:center; justify-content:center; border:0; padding:0;\r
  border-radius:5px; cursor:pointer;\r
  color:var(--ic-soft, #b1b1b1); background:var(--accent, #313235);\r
  transition:background-color .12s ease, color .12s ease; }\r
.icn__text-copy:hover { color:var(--foreground, #fff);\r
  background:var(--studio-accent, var(--ic-hover, #3c3d42)); }\r
.icn__text-copy svg { display:block; }\r
/* Translate label sits right of copy with a 4px gap. Active = showing a\r
   translation; busy = generation in flight (dimmed, guarded in the handler). */\r
.icn__text-translate { left:30px; }\r
.icn__text-translate.is-active { opacity:1; color:var(--ic-brand, #0b8ce9); }\r
.icn__text-translate.is-busy { opacity:.4; }\r
.icn__text code { padding:0 3px; border-radius:3px; background:var(--ic-hover, #313235); }\r
.icn__text a { color:var(--ic-brand, #0b8ce9); }\r
.icn__text-edit { position:absolute; inset:0; z-index:5; box-sizing:border-box; padding:8px 10px;\r
  border:0; border-radius:var(--icnw-r, 6px); outline:none; resize:none; cursor:text;\r
  background:var(--icnw-bg, #313235); color:var(--ic-text, #ffffff); font:12px/1.5 ui-monospace, Consolas, monospace; }\r
.icn__text-edit:focus { box-shadow:0 0 0 1px var(--icnw-ring, #8a8a8a); }\r
.icn__empty { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center;\r
  justify-content:center; gap:6px; padding:0; border:0; border-radius:12px;\r
  color:var(--color-smoke-700, #a0a0a0); background:var(--ic-node-bg, #262729); font:inherit; cursor:pointer;\r
  transition:color .12s ease; }\r
.icn__file { display:none; }\r
.icn__empty-line { font-size:var(--text-xs, 12px); white-space:nowrap; }\r
.icn:hover .icn__empty { color:var(--ic-text, #ffffff); }\r
/* Generate nodes never upload from the body \u2014 a centred glyph of the medium\r
   stands in for the result until one exists. Kept low-contrast so the node\r
   frame still reads as empty rather than as a button. */\r
.icn__gen-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;\r
  box-sizing:border-box; border-radius:12px; background:var(--ic-node-bg, #262729);\r
  color:var(--color-charcoal-100, #5c5d63); user-select:none; pointer-events:none; }\r
.icn__gen-empty svg { display:block; }\r
.icn:hover .icn__gen-empty { color:var(--color-zinc-500, #787980); }\r
.icn.is-selected .icn__gen-empty { color:var(--color-smoke-800, #8b8c93); }\r
/* Text nodes keep their own background (the empty editor underneath), so the\r
   glyph layer must not paint over it. */\r
.icn__gen-empty--ghost { background:transparent; }\r
\r
/* ---- control bar: 1:1 port of the native video controls ----\r
   This is the bar ComfyUI's Load Video node shows: it renders a plain video\r
   element with native controls, so everything below is pixel-sampled from a\r
   real one (480x270 frame at 2x DPR):\r
     panel    98px tall, NO background (the native black scrim was dropped on\r
              request: it turned the whole lower third into one dark block and\r
              made the audio waveform look squeezed into the top of the node)\r
     seek     full-width 4px capsule, centred 32px above the bottom edge and\r
              ABOVE the icon row (native control-bar order); x 16..464;\r
              unplayed rgba(255,255,255,.66), played var(--foreground, #fff)\r
     row 2    icon row: 24px boxes centred 16px above the bottom edge;\r
              equal 16px gaps from the seek centre above and the node edge below\r
     play     triangle 8.5 x 12px, centre x = 24.75 (row padding 12px)\r
     time     14px white starting at x = 48.5  => 12px gap after the button\r
     volume   speaker 14.5px tall, same row, flush with the right padding\r
   The fullscreen key and the three-dot overflow menu are NOT reproduced --\r
   they were explicitly dropped from this node.\r
   Never write backticks inside this CSS string. ---- */\r
.icn__bar { position:absolute; left:0; right:0; bottom:0; z-index:4;\r
  box-sizing:border-box; height:98px;\r
  /* No scrim: the black gradient made the whole lower third read as one dark\r
     block, which visually pushed the audio waveform into the top of the node.\r
     Controls sit directly on the media/waveform instead. */\r
  background:transparent;\r
  color:var(--foreground, #fff); touch-action:none; user-select:none;\r
  /* Hover-only overlay, like a native player: at rest nothing is drawn over the\r
     media. The strip itself NEVER takes the pointer -- only the real controls do\r
     (--ic-bar-hit), so a drag started anywhere in the lower third still moves\r
     the node instead of dying on empty bar space. */\r
  opacity:0; pointer-events:none; --ic-bar-hit:none;\r
  transition:opacity .16s ease; }\r
/* Revealed by hovering ANYWHERE on the card (not just the invisible strip,\r
   which cannot be hovered while inert), by KEYBOARD focus inside the bar\r
   (:focus-visible only -- a plain :focus-within kept the bar pinned after any\r
   mouse click on play), and for the whole duration of a slider drag: pointer\r
   capture keeps that gesture alive after the pointer leaves the card. The custom property\r
   inherits into the controls, which is the only place we switch hit-testing on. */\r
.icn:hover .icn__bar,\r
.icn__bar:has(:focus-visible),\r
.icn__bar.is-dragging,\r
.icn__bar:has(.is-dragging) { opacity:1; --ic-bar-hit:auto; }\r
.icn__bar .icn__btn,\r
.icn__bar .icn__slider,\r
.icn__bar .icn__vol-group { pointer-events:var(--ic-bar-hit, none); }\r
.icn__bar-left { position:absolute; left:12px; right:12px; bottom:4px;\r
  height:24px; display:flex; align-items:center; gap:12px; }\r
.icn__btn { flex:0 0 24px; width:24px; height:24px; display:inline-flex;\r
  align-items:center; justify-content:center; padding:0; border:0; border-radius:50%;\r
  background:transparent; color:var(--foreground, #fff); cursor:pointer; }\r
.icn__btn svg { display:block; width:18px; height:18px; color:var(--foreground, #fff); }\r
.icn__btn--vol svg { width:17px; height:17px; }\r
/* No capsule/wash under the icons, not even on hover: the reference draws the\r
   bare glyph directly on the media. */\r
/* Reference layout: the speaker and its bar sit side by side, both fully\r
   visible for as long as the (hover-only) control bar is shown. No expanding\r
   pill and no second hover needed to reach the volume. */\r
.icn__vol-group { position:absolute; right:12px; bottom:4px; height:24px;\r
  display:inline-flex; flex-direction:row-reverse; align-items:center; gap:4px; }\r
.icn__vol-group > * { position:relative; z-index:1; }\r
.icn__vol { width:56px; opacity:1; }\r
.icn__time { flex:0 0 auto; display:inline-flex; align-items:center;\r
  font-size:var(--text-xs, 12px); font-weight:var(--font-weight-normal, 400); line-height:1; color:var(--foreground, #fff);\r
  font-variant-numeric:tabular-nums; white-space:nowrap; }\r
.icn__time b { display:inline-block; font-weight:var(--font-weight-normal, 400); }\r
.icn__time i { font-style:normal; padding:0 5px; }\r
/* 16px hit area around the 4px visual line. */\r
.icn__slider { position:relative; flex:0 0 auto; height:16px; cursor:pointer;\r
  outline:none; touch-action:none; }\r
.icn__seek { position:absolute; left:0; right:0; bottom:24px; height:16px; }\r
.icn__slider-track, .icn__slider-fill, .icn__slider-thumb { pointer-events:none; }\r
/* KNOB_INSET (10px) is both the visible margin and the travel margin:\r
   makeSlider maps the pointer against width - 2*KNOB_INSET so ratio 0 / 1 land\r
   exactly on the ends of the line. */\r
.icn__slider-track, .icn__slider-fill { position:absolute; top:50%; left:10px; right:10px;\r
  height:4px; margin-top:-2px; border-radius:999px; }\r
.icn__slider-track { background:color-mix(in srgb, var(--color-white, #fff) 20%, transparent); }\r
/* No transform / will-change here: those promote the fill to its own\r
   composited layer, which the viewport's scale(zoom) then upscales as a\r
   bitmap \u2014 so it goes blurry when the canvas is zoomed in. */\r
.icn__slider-fill { background:var(--color-white, #ffffff); right:auto; width:0; }\r
/* Hover knobs: 12px plain white discs, centred on the 4px line. No border and\r
   no shadow. They only exist while that slider is hovered, focused or dragged. */\r
.icn__slider-thumb { position:absolute; top:50%; left:0; width:0; height:0;\r
  margin:0; border-radius:50%; background:var(--color-white); opacity:0;\r
  transition:opacity .12s ease; }\r
.icn__seek:hover .icn__slider-thumb, .icn__seek:focus-visible .icn__slider-thumb,\r
.icn__seek.is-dragging .icn__slider-thumb,\r
.icn__vol:hover .icn__slider-thumb, .icn__vol:focus-visible .icn__slider-thumb,\r
.icn__vol.is-dragging .icn__slider-thumb {\r
  width:12px; height:12px; margin:-6px 0 0 -6px; opacity:1; }\r
.icn__slider:focus-visible .icn__slider-fill { box-shadow:0 0 0 2px color-mix(in srgb, var(--color-white) 45%, transparent); }\r
\r
.icn__form { position:absolute; inset:0; display:flex; flex-direction:column; gap:4px; padding:38px 10px 10px; font-size:var(--ic-ctrl-fs, 12px); overflow:auto; }\r
.icn__row { display:flex; align-items:center; gap:6px; }\r
.icn__label { flex:0 0 42px; color:var(--ic-soft, #8a8a8a); font-size:var(--text-2xs, 10px); }\r
.icn__input { flex:1 1 0; min-width:0; height:var(--ic-ctrl-h, 30px); padding:0 8px;\r
  border-radius:var(--icnw-r, 6px); border:0;\r
  background:var(--icnw-bg, #313235); color:var(--ic-text, #ffffff);\r
  font-size:var(--ic-ctrl-fs, 12px); outline:none; cursor:text; }\r
.icn__input:hover { background:var(--icnw-hover, #3c3d42); }\r
.icn__input:focus { box-shadow:0 0 0 1px var(--icnw-ring, #8a8a8a); }\r
.icn__actions { display:flex; gap:6px; margin-top:2px; }\r
.icn__action { flex:1 1 0; height:var(--ic-ctrl-h, 30px); border-radius:var(--icnw-r, 6px);\r
  border:0; background:var(--icnw-bg, #313235);\r
  color:var(--ic-text, #ffffff); font-size:var(--ic-ctrl-fs, 12px); cursor:pointer; }\r
.icn__action--ghost { background:transparent; }\r
.icn__action:hover { background:var(--icnw-hover, #3c3d42); }\r
.icn__status { display:flex; align-items:center; gap:6px; margin-top:auto; color:var(--ic-soft, #8a8a8a); }\r
.icn__dot { width:6px; height:6px; border-radius:50%; background:var(--ic-soft, #8a8a8a); }\r
.icn__status.is-running .icn__dot { background:var(--color-credit); }\r
.icn__status.is-done .icn__dot { background:var(--color-jade-600); }\r
.icn__status.is-error .icn__dot { background:var(--ic-danger, #b33a3a); }\r
\r
/* Live generation progress while status=running: header carries the bar; body\r
   shows the streamed sample preview with a bottom shade so the text row stays\r
   readable. With no sample the body is just the text row (GEN_RUN_BODY_H). */\r
.icn__genprogress { position:relative; z-index:5; height:100%; box-sizing:border-box; overflow:hidden; }\r
.icn__gp-preview { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }\r
.icn__gp-shade { position:absolute; left:0; right:0; top:0; height:44px;\r
  background:linear-gradient(to bottom, color-mix(in srgb, var(--color-black, #000) 86%, transparent), transparent); }\r
.icn__gp-row { position:absolute; left:0; right:0; top:0; height:44px; display:flex; align-items:flex-start;\r
  padding:9px 12px 0; box-sizing:border-box; justify-content:flex-end; gap:16px;\r
  font-size:var(--text-xs, 12px); line-height:16px; color:var(--foreground, #fff); }\r
.icn__gp-total { flex:0 0 auto; white-space:nowrap; opacity:.9; }\r
.icn__gp-total b, .icn__gp-current b { font-weight:var(--font-weight-bold, 700); font-variant-numeric:tabular-nums; }\r
.icn__gp-eta { font-style:normal; white-space:nowrap; opacity:.8; font-variant-numeric:tabular-nums; }\r
.icn__gp-current { display:inline-flex; align-items:baseline; gap:4px; min-width:0;\r
  color:var(--muted-foreground, rgba(255,255,255,.72)); }\r
.icn__gp-curname { overflow:hidden; text-overflow:ellipsis; white-space:nowrap;\r
  max-width:200px; color:var(--foreground, #fff); }\r
\r
/* ---- LoRA stack node: styled after the Studio bottom-sheet CSS ----\r
   The stack stays a normal node card; its body borrows the bottom-menu\r
   surface (gradient, dark palette, 32px controls) instead of the old tiny\r
   ComfyUI widgets. Height is content-driven: flow-lora-stack.js measures\r
   .icn__lp-main and resizes the card as rows are added or removed. */\r
.icn__lora { --foreground:var(--studio-foreground); --muted-foreground:var(--studio-muted-foreground); --card:var(--studio-card); --surface:var(--studio-surface);\r
  --border:var(--studio-border); --on-primary:var(--studio-window); --destructive:oklch(0.62 0.19 25);\r
  --ring:var(--studio-ring); --ic-text:var(--studio-foreground);\r
  position:absolute; inset:0; box-sizing:border-box; display:flex; flex-direction:column;\r
  gap:6px; padding:10px; overflow:hidden; color:var(--ic-text);\r
  background:var(--studio-node-glow), var(--icn-node-bg); }\r
.icn__lora .icn__lp-main { flex:0 0 auto; display:flex; flex-direction:column; gap:6px; min-width:0; }\r
.icn__lora.is-drop { outline:2px solid var(--primary, #0B8CE9); outline-offset:-2px; }\r
.icn__lora .icn__lp-head { flex:none; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:0 2px; }\r
.icn__lora .icn__lp-title { color:var(--muted-foreground); font-size:var(--studio-text-ui); }\r
.icn__lora .icn__lp-sub { flex:none; padding:0 2px; color:var(--muted-foreground); font-size:var(--studio-text-ui); }\r
.icn__lora .icn__lp-ibtn { flex:none; display:inline-grid; place-items:center; width:var(--studio-control-height); height:var(--studio-control-height); padding:0; border:0; border-radius:6px;\r
  background:transparent; color:var(--muted-foreground); cursor:pointer; }\r
.icn__lora .icn__lp-ibtn:hover { background:var(--studio-accent); color:var(--ic-text); }\r
.icn__lora .lora-stack { flex:none; display:grid; gap:6px; margin:0; padding:0; list-style:none; }\r
.icn__lora .lora-stack li { display:grid; grid-template-columns:28px minmax(0, 1fr) 112px 28px; align-items:center; gap:var(--ic-list-row-gap); }\r
.icn__lora .lora-stack li.is-off .icn__lp-sel,\r
.icn__lora .lora-stack li.is-off .lora-strength { opacity:.62; }\r
.icn__lora .icn__lp-sel { display:flex; align-items:center; gap:8px; min-width:0; height:var(--studio-control-height); padding:0 8px 0 12px; border:0; border-radius:var(--studio-radius-control);\r
  background:var(--studio-secondary); color:var(--ic-text); font:inherit; font-size:var(--studio-text-ui); text-align:left; cursor:pointer; }\r
.icn__lora .icn__lp-sel:hover, .icn__lora .icn__lp-sel.is-open { background:var(--studio-accent); }\r
.icn__lora .icn__lp-selname { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__lora .icn__lp-sel.is-empty .icn__lp-selname { color:var(--muted-foreground); }\r
.icn__lora .icn__lp-caret { flex:none; color:var(--muted-foreground); }\r
.icn__lora .lora-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:var(--studio-text-ui); color:var(--ic-text); }\r
.icn__lora .icn__lp-switch { position:relative; flex:none; width:26px; height:16px; padding:0; border:0; border-radius:999px;\r
  background:color-mix(in srgb, var(--ic-text) 16%, transparent); cursor:pointer; transition:background-color .15s ease; }\r
.icn__lora .icn__lp-switch[aria-checked="true"] { background:var(--foreground); }\r
.icn__lora .icn__lp-knob { position:absolute; top:2px; left:2px; width:12px; height:12px; border-radius:50%;\r
  background:var(--surface); transition:transform .15s ease; }\r
.icn__lora .icn__lp-switch[aria-checked="true"] .icn__lp-knob { transform:translateX(10px); }\r
.icn__lora .lora-strength { display:flex; align-items:stretch; min-width:0; height:var(--studio-control-height); border-radius:var(--studio-radius-control);\r
  background:var(--studio-secondary); overflow:hidden; }\r
.icn__lora .icn__lp-wbtn { flex:0 0 30px; width:30px; height:100%; padding:0; border:0; background:transparent; color:var(--muted-foreground); cursor:pointer;\r
  display:inline-grid; place-items:center; }\r
.icn__lora .icn__lp-wbtn:hover { background:var(--studio-accent); color:var(--ic-text); }\r
.icn__lora .icn__lp-winput { flex:1 1 0; width:0; min-width:0; height:100%; padding:0 2px; border:0; outline:none; background:transparent;\r
  color:var(--ic-text); font:inherit; font-size:var(--studio-text-ui); text-align:center; font-variant-numeric:tabular-nums; }\r
.icn__lora .lora-note { flex:none; margin:0 2px; color:var(--muted-foreground); font-size:var(--studio-text-ui); overflow-wrap:anywhere; }\r
.icn__lora .lora-note:empty { display:none; }\r
.icn__lora .icn__lp-triggers { flex:none; padding:6px 10px; border-radius:var(--studio-radius-control);\r
  background:var(--studio-secondary);\r
  color:var(--ic-text); font-size:var(--studio-text-ui); line-height:1.5; white-space:pre-wrap; overflow-wrap:anywhere; user-select:text; }\r
.icn__lora .lora-wait { flex:none; display:grid; gap:6px; margin:2px 0; }\r
.icn__lora .lora-wait-head { display:flex; align-items:center; gap:8px; padding:4px; font-weight:500; }\r
.icn__lora .lora-wait-head .cs-spin { flex:none; box-sizing:border-box; width:16px; height:16px;\r
  border:2px solid color-mix(in srgb, var(--ic-text) 20%, transparent); border-top-color:currentColor;\r
  border-radius:50%; animation:icnStSpin .8s linear infinite; }\r
.icn__lora .lora-wait i { display:block; height:var(--studio-control-height); border-radius:var(--studio-radius-control);\r
  background:linear-gradient(110deg, var(--studio-secondary) 30%, color-mix(in srgb, var(--ic-text) 12%, transparent) 50%, var(--studio-secondary) 70%) 0 0 / 200% 100%;\r
  animation:icnStShine 1.6s linear infinite; }\r
.icn__lora .lora-wait i:nth-child(3) { opacity:.7; }\r
.icn__lora .lora-wait i:nth-child(4) { opacity:.4; }\r
@media (prefers-reduced-motion: reduce) { .icn__lora .lora-wait i { animation:none; } }\r
\r
/* LoRA name picker dropdown: node-local popover that opts into the shared\r
   .icn__st-pop skin (search row, rows, hover/selected and empty note all\r
   come from the shared groups below); only its anchor layer and scroll cap\r
   live here. */\r
.icn__lora-menu { z-index:66; overflow:hidden; }\r
.icn__lora-menu .lora-options { flex:1 1 auto; max-height:240px; }\r
.icn__lora-menu .lora-options::-webkit-scrollbar { width:6px; }\r
.icn__lora-menu .lora-options::-webkit-scrollbar-thumb { background:rgba(255,255,255,.16); border-radius:3px; }\r
.icn__lora-menu .lora-name { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
\r
/* ---- generate-node parameter PANEL: the body above is an asset-identical\r
   media card; this whole block appears BELOW it only when the node is selected.\r
   Three zones mirroring the reference: mode tabs / prompt input / bottom bar\r
   with a round send button. Sits outside .icn__body so overflow can't clip it. ---- */\r
/* z-index 32 clears the selected node's action row (z-index 30): the settings\r
   popover grows UPWARD out of the panel, and a workflow with a dozen exposed\r
   parameters makes it tall enough to reach the \u4E0A\u4F20/\u5220\u9664 buttons \u2014 at 24 those\r
   buttons' labels showed through the popover's rows. */\r
/* Layer-outside like the action row: inverse-scaled by --ic-iz so the panel\r
   keeps a constant SCREEN size at any canvas zoom. Anchor is the top-centre\r
   (top:calc(100% + 20px)), so scale about that edge to keep it pinned under\r
   the node. Chrome matches .ic-menu / .icn__tools \u2014 one floating-panel look. */\r
/* 2026-11-24 \u7528\u6237\u5B9A\u7A3F\uFF1A\u6240\u6709\u8282\u70B9\u7684\u53C2\u6570\u9762\u677F\u56FA\u5B9A 840px\uFF0C\u5C4F\u5E55\u5C3A\u5BF8\u6052\u5B9A\uFF0C\r
   \u4E0D\u518D\u8DDF\u8282\u70B9\u5BBD\u5EA6\u6216\u8282\u70B9\u7C7B\u578B\u8D70\uFF08\u539F\u5148 420/600 \u4E24\u79CD\u8D77\u70B9\u5BFC\u81F4\u5BBD\u5EA6\u4E0D\u4E00\uFF09\u3002 */\r
/* Same rule as .icn__tools: no transform tween, or zoom plays a 140ms\r
   size tween on the panel while --ic-iz changes. */\r
.icn__genpanel { position:absolute; left:50%; top:calc(100% + 20px); z-index:32;\r
  box-sizing:border-box; width:840px;\r
  display:flex; flex-direction:column; gap:0;\r
  padding:8px; border-radius:var(--studio-radius-panel, 16px); border:1px solid var(--studio-border, var(--border, #494a50));\r
  background:var(--studio-surface, var(--background, #171718));\r
  box-shadow:var(--studio-shadow-popover, 0 2px 16px 0 var(--shadow-color, rgba(0,0,0,.4))); color:var(--studio-foreground, var(--foreground, #ffffff));\r
  opacity:0; visibility:hidden; transform-origin:top center; transform:translate(-50%, -6px) scale(var(--ic-iz, 1));\r
  transition:opacity .14s ease, visibility 0s linear .14s; }\r
/* While one of the panel's own popovers (model catalog, ratio, settings,\r
   clip editor...) is open, lift the panel above the selected node's top\r
   action row (z-index 36): tall popovers open upward past the node top and\r
   must cover the toolbar instead of showing it through their rows. */\r
.icn__genpanel:has(.icn__st-pop) { z-index:40; }\r
.icn--media.is-selected .icn__genpanel,\r
.icn--text.is-selected .icn__genpanel { opacity:1; visibility:visible; transform:translateX(-50%) scale(var(--ic-iz, 1));\r
  transition:opacity .14s ease, visibility 0s; }\r
/* Ctrl/Shift multi-selection is a bulk gesture (move / delete), not an edit\r
   session: the per-node action row and parameter panel would overlap every\r
   other selected card, so both stay away until only one node remains. */\r
.ic-flow.is-multi-select .icn__tools,\r
.ic-flow.is-multi-select .icn__genpanel {\r
  /* opacity is 1 while .icn.is-selected is set even though display:none hides\r
     the row. Grouping drops is-multi-select one render tick before Vue Flow\r
     clears .icn.is-selected, so display would flip back to flex while the row\r
     is still fully opaque -> a one-frame flash. Pin opacity/visibility too. */\r
  display:none !important; opacity:0 !important; visibility:hidden !important;\r
  transition:none !important; }\r
/* Group creation clears the selection in the same tick; hold the per-node\r
   chrome hidden for two frames so it can never flash between the two updates. */\r
.ic-flow.is-grouping .icn__tools,\r
.ic-flow.is-grouping .icn__genpanel { display:none !important; opacity:0 !important; visibility:hidden !important; }\r
/* \u5FFD\u7565(Ctrl+B)/\u9759\u97F3(Ctrl+M)\u7684\u8282\u70B9\u4E0D\u8FDB\u5165\u7F16\u8F91\uFF1A\u6574\u8282\u70B9\u53D8\u6697\u3001\u4E0D\u53C2\u4E0E\u8FD0\u884C\uFF0C\r
   \u9010\u8282\u70B9\u7684\u5DE5\u5177\u6761\u548C\u53C2\u6570\u6846\u4E5F\u4E0D\u8BE5\u5F39\u51FA\u3002\u4E0E\u591A\u9009\u9690\u85CF\u540C\u4E00\u6761\u89C4\u5219\u3001\u540C\u4E00 !important\r
   \u5F3A\u5EA6\uFF0C\u538B\u8FC7 .icn.is-selected \u7684 .icn__tools / .icn__genpanel \u663E\u793A\u6001\u3002 */\r
.icn.is-muted .icn__tools, .icn.is-muted .icn__genpanel,\r
.icn.is-ignored .icn__tools, .icn.is-ignored .icn__genpanel { display:none !important; }\r
/* Prompt input area: every generator now paints the SAME rich box\r
   (.icn__gpv-rich) so the @ picker and its chips work on all of them. */\r
/* Bottom parameter bar */\r
.icn__gp-bar { display:flex; align-items:center; gap:6px; min-width:0; }\r
/* ---- Nodes 2.0 select (ComfyUI src/components/ui/select) ----------------\r
   Native <select> popups are painted by the OS and cannot be themed, so the\r
   trigger is a button and the list is our own popover:\r
     trigger  SelectTrigger size="md"  \u2192 rounded-lg, bg-secondary, hover/open\r
              bg-accent, leading label + chevron-down in muted-foreground;\r
     content  SelectContent            \u2192 bg-background #171718, rounded-lg,\r
              p-2, 8px below the trigger, 1px border + shadow, scrolls;\r
     item     SelectItem               \u2192 rounded-sm, accent on hover, muted\r
              surface + check glyph for the current value.\r
   Height stays 30px so it lines up with seed / \u6B65\u6570 / \u8FD0\u884C. The menu may\r
   overflow the panel on purpose: .icn does not clip, .icn__body does. */\r
.icn__selwrap { position:relative; display:inline-flex; min-width:0; }\r
.icn__sel { display:inline-flex; align-items:center; gap:6px; height:var(--ic-ctrl-h, 30px);\r
  padding:0 8px 0 10px; border:0; border-radius:var(--studio-radius-control); background:var(--icnw-bg, #313235);\r
  color:var(--ic-text, #ffffff); font:inherit; font-size:var(--text-xs, 12px); line-height:1;\r
  max-width:172px; min-width:0; cursor:pointer; transition:background-color .15s ease; }\r
.icn__sel:hover, .icn__sel.is-open { background:var(--icnw-hover, #3c3d42); }\r
/* Empty category: the picker is a plain box, no caret and no hover affordance. */\r
.icn__sel--empty { cursor:default; color:var(--ic-soft, #8a8a8a); }\r
.icn__sel--empty:hover { background:var(--icnw-bg, #313235); }\r
.icn__sel-t { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__sel-caret { flex:0 0 auto; color:var(--ic-soft, #8a8a8a); }\r
.icn__selmenu { left:0; top:calc(100% + 8px); z-index:60; min-width:max(100%, 148px); max-height:240px; overflow:auto; }\r
/* Search row/input and row skin come from the shared .icn__st-pop groups\r
   above; only the select label/check layout and hint item stay here. */\r
.icn__selitem { justify-content:space-between; white-space:nowrap; }\r
.icn__selitem-t { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; }\r
.icn__selitem-check { flex:0 0 auto; color:var(--ic-text, var(--studio-foreground)); }\r
.icn__selitem.icn__selitem--hint { color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); cursor:default; }\r
.icn__selitem.icn__selitem--hint:hover { background:transparent; }\r
/* Searched LoRA picker: the API panel's icn__gpa-fsel listbox with a pinned\r
   search row above the scroll area, so hundreds of names stay filterable. */\r
.icn__lora-search { position:sticky; top:0; z-index:1; display:flex; align-items:center; gap:6px;\r
  flex:0 0 auto; margin:5px 5px 2px; padding:0 8px; height:32px;\r
  border-radius:var(--studio-radius-control, 8px); background:var(--studio-secondary, var(--muted, #3c3d42)); color:var(--studio-muted-foreground, var(--ic-soft, #8a8a8a)); }\r
.icn__lora-searchinput { flex:1 1 auto; min-width:0; height:100%; padding:0; border:0; outline:none;\r
  background:transparent; color:var(--studio-foreground, var(--ic-text, #ffffff)); font:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); }\r
.icn__lora-searchinput::placeholder { color:var(--studio-muted-foreground, var(--ic-soft, #8a8a8a)); }\r
.icn__lora-options { flex:1 1 auto; min-height:0; max-height:236px; overflow-y:auto;\r
  display:flex; flex-direction:column; gap:var(--ic-list-gap); }\r
.icn__lora-options::-webkit-scrollbar { width:6px; }\r
.icn__lora-options::-webkit-scrollbar-thumb { background:var(--studio-border-strong, var(--icnw-hover, #3c3d42)); border-radius:3px; }\r
.icn__gp-send { flex:0 0 auto; height:var(--ic-ctrl-h, 30px); padding:0 12px; margin-left:auto;\r
  display:inline-flex; align-items:center; justify-content:center; border:0;\r
  border-radius:var(--studio-radius-control); background:var(--ic-brand, #0b8ce9); color:var(--foreground, #fff);\r
  font-size:var(--ic-ctrl-fs, 12px); line-height:1; white-space:nowrap; cursor:pointer; }\r
.icn__gp-send:hover:not(:disabled) { background:color-mix(in srgb, var(--ic-brand, #0b8ce9) 90%, transparent); }\r
.icn__gp-send:disabled { opacity:.5; cursor:default; }\r
/* Run row: \u53D6\u6D88 (secondary) + run/sending button, kept together on the right. */\r
.icn__gp-run { display:inline-flex; align-items:center; gap:6px; flex:0 0 auto; margin-left:auto; }\r
.icn__gp-run > .icn__gp-send { margin-left:0; }\r
.icn__gp-cancel { height:var(--ic-ctrl-h, 30px); padding:0 12px; border:0; border-radius:var(--studio-radius-control);\r
  background:var(--icnw-bg, #313235); color:var(--ic-text, #fff);\r
  font-size:var(--ic-ctrl-fs, 12px); line-height:1; white-space:nowrap; cursor:pointer; }\r
.icn__gp-cancel:hover { background:var(--icnw-hover, #3c3d42); }\r
\r
/* ---- VIDEO generator panel (reference layout) ---- */\r
.icn__genpanel.icn__gpv, .icn__genpanel:not(.icn__gpv):not(.icn__gpa):not(.icn__gpv--studio) { width:840px; padding:10px; }\r
/* Wired-assets row: incoming thumbnails */\r
.icn__gpv-assets { display:flex; align-items:center; gap:6px; margin-bottom:9px; min-height:40px; }\r
/* Wrapper is the positioning + hover context for the floating preview. It has\r
   NO overflow clip so the 160px preview can escape the small thumbnail. */\r
.icn__gpv-slot { position:relative; flex:0 0 40px; width:40px; height:40px; cursor:pointer; }\r
.icn__gpv-asset { position:relative; box-sizing:border-box; width:40px; height:40px; flex:0 0 40px;\r
  border-radius:var(--ic-ctrl-r, 8px); border:1px solid var(--ic-line, #494a50);\r
  background:var(--ic-input, #171718); overflow:hidden;\r
  display:inline-flex; align-items:center; justify-content:center; color:var(--ic-soft, #8a8a8a); }\r
.icn__gpv-asset img { width:100%; height:100%; object-fit:cover; display:block; }\r
/* Play triangle overlaid on a video's extracted thumbnail (and shown alone\r
   before extraction completes). Dark disc keeps it legible on bright frames. */\r
.icn__gpv-asset-play { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); z-index:1;\r
  box-sizing:content-box; padding:5px 4px 5px 6px; border-radius:50%; color:var(--foreground, #fff);\r
  background:color-mix(in srgb, var(--color-black) 50%, transparent); display:inline-flex; align-items:center; justify-content:center;\r
  pointer-events:none; }\r
.icn__gpv-asset--empty { border-style:dashed; border-color:var(--ic-line, #494a50);\r
  background:transparent; color:var(--ic-soft, #8a8a8a); cursor:default; }\r
/* Per-slot name label (\u56FE\u72471 / \u89C6\u98911 / \u97F3\u98911) pinned to the bottom edge. */\r
.icn__gpv-asset-label { position:absolute; left:0; right:0; bottom:0; z-index:2;\r
  padding:2px 0 1px; text-align:center; font-size:var(--text-2xs, 10px); line-height:1.1; color:var(--foreground, #fff);\r
  background:linear-gradient(transparent, color-mix(in srgb, var(--color-black, #000) 78%, transparent)); pointer-events:none;\r
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }\r
/* Hover preview popover: 160px wide, height follows media aspect ratio. Anchored\r
   above the thumbnail; a transparent bottom pad bridges the gap so the pointer\r
   can travel from thumbnail into popover without leaving the wrapper. */\r
.icn__gpv-preview { position:absolute; left:50%; bottom:calc(100% + 10px); transform:translateX(-50%);\r
  z-index:80; box-sizing:border-box; width:160px; padding:0; border-radius:var(--studio-radius-card, 12px);\r
  cursor:default; background:var(--ic-panel, #262729); border:1px solid var(--studio-border, var(--ic-line, #494a50));\r
  box-shadow:var(--studio-shadow-popover, 0 8px 28px color-mix(in srgb, var(--color-black) 60%, transparent)); }\r
/* Transparent bridge below the popover covers the 10px gap up to the wrapper so\r
   the pointer can travel into the preview without firing mouseleave. */\r
.icn__gpv-preview::after { content:""; position:absolute; left:0; right:0; top:100%; height:12px; }\r
/* Media fills the CONTENT box (the card is border-box, so 160px minus the 2px\r
   border) and its top corners are the card radius minus that border \u2014 otherwise\r
   the image bleeds over the 1px frame and the corners read as a double curve. */\r
.icn__gpv-preview-media { display:block; width:100%; height:auto; max-height:360px; object-fit:contain;\r
  background:var(--color-black); border-radius:calc(var(--ic-radius, 12px) - 1px) calc(var(--ic-radius, 12px) - 1px) 0 0; }\r
/* Audio preview: no native controls. Hidden player autoplays; only duration +\r
   name are shown, matching the reference's restrained audio presentation. */\r
.icn__gpv-preview-audio-hidden { display:block; width:0; height:0; opacity:0; pointer-events:none; }\r
.icn__gpv-preview-audio-meta { display:flex; align-items:center; gap:8px; min-width:0;\r
  padding:7px 8px; background:var(--ic-input, #171718);\r
  border-radius:calc(var(--ic-radius, 12px) - 1px); }\r
/* Label (\u97F3\u98911) comes first and takes the remaining space; duration trails on\r
   the right as a small muted capsule. */\r
.icn__gpv-preview-audio-name { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis;\r
  white-space:nowrap; font-size:var(--text-2xs, 10px); color:var(--ic-text, #ffffff); font-weight:var(--font-weight-semibold, 600); }\r
.icn__gpv-preview-audio-time { flex:0 0 auto; padding:1px 4px; border-radius:4px;\r
  background:var(--ic-hover, #313235); color:var(--ic-soft, #8a8a8a); font-size:var(--text-2xs, 10px);\r
  font-variant-numeric:tabular-nums; }\r
.icn__gpv-preview-name { padding:3px 6px 4px; font-size:var(--text-2xs, 10px); color:var(--ic-soft, #8a8a8a);\r
  background:var(--ic-input, #171718);\r
  border-radius:0 0 calc(var(--ic-radius, 12px) - 1px) calc(var(--ic-radius, 12px) - 1px); }\r
/* Every exposed multiline-text field is labelled above its own box. */\r
.icn__gpv-label { display:block; margin-bottom:4px; font-size:var(--text-xs, 12px); line-height:1.4;\r
  color:var(--ic-soft, #8a8a8a); }\r
.icn__gpv-extras { display:flex; flex-direction:column; gap:8px; margin-bottom:9px; }\r
.icn__gpv-input { position:relative; margin-bottom:9px; }\r
/* "@" quick-reference picker: opts into the shared .icn__st-pop card skin\r
   and single-line menu rows; only its inline anchor/scroll cap, thumbnail\r
   and secondary name text stay local. */\r
.icn__gpv-atmenu { left:0; right:0; bottom:calc(100% + 6px); z-index:8; max-height:132px; overflow:auto; }\r
.icn__gpv-atitem { white-space:nowrap; }\r
.icn__gpv-atitem.is-on { color:var(--ic-text, var(--studio-foreground)); }\r
.icn__gpv-atthumb { flex:0 0 22px; width:22px; height:22px; display:inline-flex;\r
  align-items:center; justify-content:center; overflow:hidden; border-radius:6px;\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); color:var(--ic-soft, #8a8a8a); }\r
.icn__gpv-atthumb img { display:block; width:100%; height:100%; object-fit:cover; }\r
.icn__gpv-atlabel { flex:0 0 auto; color:inherit; font-weight:var(--font-weight-medium, 500); }\r
.icn__gpv-atname { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis;\r
  white-space:nowrap; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); font-size:12px; }\r
/* Prompt EDITOR: contenteditable, so a reference can be an atomic chip.\r
   Same box as the other prompt areas (input surface) and the SAME type as the\r
   rest of the node: inherited sans, 12px, 1.55 \u2014 no monospace. 104px \u2248 5 lines\r
   at that leading, so a multi-clause prompt is readable without scrolling. */\r
.icn__gpv-rich { box-sizing:border-box; width:100%; height:104px; padding:8px; overflow:auto;\r
  border-radius:var(--icnw-r, 6px); outline:none;\r
  background:var(--icnw-bg, #313235); color:var(--ic-text, #ffffff);\r
  font-family:inherit; font-size:var(--text-xs, 12px); line-height:1.55; text-align:left; cursor:text;\r
  white-space:pre-wrap; word-break:break-word; }\r
.icn__gpv-rich:hover { background:var(--icnw-hover, #3c3d42); }\r
.icn__gpv-rich:focus { box-shadow:0 0 0 1px var(--icnw-ring, #8a8a8a); }\r
.icn__gpv-rich:empty::before { content:attr(data-placeholder); color:var(--ic-soft, #8a8a8a);\r
  pointer-events:none; }\r
/* Text box occupied by a wire / disabled (no workflow or no text input).\r
   Wired boxes read from the connected node, so they are visibly locked and\r
   show the incoming text in brand colour; empty workflow boxes are dimmed. */\r
.icn__gpv-rich.is-wired, .icn__gpa-area.is-wired { color:var(--ic-brand, #0b8ce9); cursor:default; }\r
.icn__gpv-rich.is-disabled, .icn__gpv-rich[contenteditable="false"] { cursor:default; }\r
.icn__gpv-rich[contenteditable="false"]:hover { background:var(--icnw-bg, #313235); }\r
.icn__gpv-rich.is-disabled:not(.is-wired) { opacity:.55; }\r
.icn__gpa-area:disabled { opacity:.75; cursor:default; }\r
.icn__gpa-area:disabled:hover { background:var(--icnw-bg, #313235); }\r
.icn__gpa-area.is-wired::placeholder, .icn__gpv-rich.is-wired[data-placeholder]::before {\r
  color:var(--ic-brand, #0b8ce9); opacity:.9; }\r
/* Reference chip: thumbnail + highlighted "@\u56FE\u72471" as ONE unit \u2014 the caret\r
   cannot enter it (contenteditable=false) and one backspace removes it.\r
   display:inline (NOT inline-flex) on purpose: Chrome treats a flex container\r
   as a block when serialising the selection, which would inject line breaks\r
   into a copied prompt. Inline keeps it inside the running text. */\r
.icn__gpv-ref { display:inline; padding:0 2px; border-radius:3px;\r
  vertical-align:baseline; user-select:text; cursor:default; }\r
.icn__gpv-ref:hover { background:color-mix(in srgb, var(--color-electric-400) 12%, transparent); }\r
.icn__gpv-ref-img { display:inline-block; width:14px; height:14px; margin-right:3px;\r
  border-radius:3px; object-fit:cover; vertical-align:-3px;\r
  user-select:none; pointer-events:none; }\r
.icn__gpv-ref-t { color:var(--icnw-ref, #c8f169); font-weight:var(--font-weight-medium, 500); }\r
/* Hover card for a chip. It reuses .icn__gpv-preview wholesale (surface,\r
   radius, media sizing, name strip); only the anchoring is overridden \u2014 a chip\r
   sits in a scrolling text run, so the card is fixed, horizontally centred on\r
   the chip and lifted 8px above it (clamped into the viewport by the caller). */\r
.icn__gpv-refprev { position:fixed; left:0; top:0; right:auto; bottom:auto; z-index:3000;\r
  /* the card lives in the canvas root, where --ic-line is a 42% tint; pin it to\r
     the node-local value so it matches the slot thumbnail card exactly. */\r
  --ic-line:var(--color-charcoal-200, #494a50);\r
  transform:translate(-50%, calc(-100% - 8px)); pointer-events:none; }\r
.icn__gpv-refprev .icn__gpv-preview-media { max-height:min(360px, 62vh); }\r
/* Placeholder frame when the media itself is unreachable (e.g. the chip was\r
   restored from saved text but its asset node is gone). */\r
.icn__gpv-refprev-ph { display:flex; align-items:center; justify-content:center;\r
  height:64px; border-radius:calc(var(--ic-radius, 12px) - 1px) calc(var(--ic-radius, 12px) - 1px) 0 0;\r
  background:var(--color-black); color:var(--ic-soft, #8a8a8a); font-size:var(--text-xs, 12px); }\r
/* Bottom bar: workflow select + param select + round send button */\r
\r
/* ---- Studio image composer (Image and Video Studio desktop source) ----\r
   Native composer card: 16px radius, card surface, popover shadow, 8px gaps.\r
   Controls follow the design-system button (32px / 8px radius / 6% surface,\r
   10% on hover), model face (22px logo tile), stepper, seed mark, LoRA editor\r
   and the inverted white Generate button. */\r
/* Studio node: the node itself stays a normal media card; the native Studio\r
   composer is its bottom parameter panel (appears below the card while\r
   selected): 16px radius, surface gradient, popover shadow, dark palette. */\r
.icn__genpanel.icn__gpv--studio { --foreground:var(--studio-foreground); --muted-foreground:var(--studio-muted-foreground); --card:var(--studio-card); --surface:var(--studio-surface);\r
  --border:var(--studio-border); --on-primary:var(--studio-window); --destructive:oklch(0.62 0.19 25);\r
  --ring:var(--studio-ring); --ic-text:var(--studio-foreground);\r
  width:800px; padding:10px; gap:8px; border:1px solid var(--studio-border, var(--border, #494a50)); border-radius:var(--studio-radius-panel);\r
  background:var(--icn-node-bg);\r
  box-shadow:var(--studio-shadow-popover);\r
  color:var(--ic-text); }\r
.icn__gpv--studio .icn__st-main { display:grid; grid-template-columns:minmax(0, 1fr) auto;\r
  grid-template-areas:"prompt prompt" "row dock"; gap:8px; align-items:end; min-width:0; }\r
.icn__gpv--studio .icn__st-box { grid-area:prompt; display:flex; flex-direction:column; gap:8px; min-width:0; }\r
.icn__gpv--studio .icn__st-pics { display:flex; flex-wrap:wrap; align-items:center; gap:6px;\r
  position:relative; z-index:5; overflow:visible; }\r
/* Native openClip(): clip header, video/audio player, trim bar + note + sound checkbox. */\r
.icn__gpv--studio .icn__st-textarea { display:block; box-sizing:border-box; width:100%; min-height:52px; max-height:332px;\r
  padding:6px 8px; border:0; border-radius:var(--studio-radius-control); outline:none; background:transparent; color:inherit;\r
  font:inherit; font-size:var(--studio-text-body); line-height:1.42857; resize:none; field-sizing:content; }\r
.icn__gpv--studio .icn__st-textarea::placeholder { color:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 76%, transparent); }\r
.icn__gpv--studio .icn__st-textarea:hover:not(:disabled) { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 4%, transparent); }\r
.icn__gpv--studio .icn__st-textarea:focus-visible { box-shadow:0 0 0 1px var(--studio-ring, var(--ring)); }\r
.icn__gpv--studio .icn__st-textarea.is-resized { field-sizing:fixed; }\r
.icn__gpv--studio .icn__st-prompt { position:relative; display:flex; min-width:0; }\r
.icn__gpv--studio .icn__st-prompt > .icn__st-textarea { flex:1 1 auto; min-width:0; }\r
.icn__gpv--studio .icn__st-grip { position:absolute; right:3px; bottom:3px; display:grid; place-items:center;\r
  width:14px; height:14px; padding:0; border:0; border-radius:4px; background:transparent;\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); opacity:.55; cursor:ns-resize; touch-action:none; }\r
.icn__gpv--studio .icn__st-grip:hover { opacity:1; background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 8%, transparent); }\r
.icn__gpv--studio .icn__st-grip > svg { display:block; }\r
.icn__gpv--studio .icn__st-rowbox { grid-area:row; position:relative; min-width:0; }\r
.icn__gpv--studio .icn__st-row { display:flex; flex-wrap:nowrap; align-items:center; gap:6px; min-width:0;\r
  overflow-x:auto; scrollbar-width:none; }\r
.icn__gpv--studio .icn__st-row > * { flex:none; }\r
.icn__gpv--studio .icn__st-rowarrow { display:none !important; position:absolute; top:50%; z-index:2; transform:translateY(-50%);\r
  display:grid; place-items:center; box-sizing:border-box; width:20px; height:20px; padding:0;\r
  border:0; border-radius:6px; background:var(--studio-card); color:var(--ic-text, #f0f0f0);\r
  box-shadow:var(--studio-shadow-popover); cursor:pointer; }\r
.icn__gpv--studio .icn__st-rowarrow[hidden] { display:none !important; }\r
.icn__gpv--studio .icn__st-rowarrow.is-left { left:0; }\r
.icn__gpv--studio .icn__st-rowarrow.is-right { right:0; }\r
.icn__gpv--studio .icn__st-rowarrow:hover { background:var(--studio-card-hover); }\r
/* Base skin + hover come from the shared .icn__tool rule above; these are the\r
   bottom-menu-only states and variants. */\r
.icn__gpv--studio .icn__st-btn:disabled { opacity:.5; cursor:not-allowed; }\r
.icn__gpv--studio .icn__st-btn[data-size="icon"] { width:32px; padding:0; }\r
.icn__gpv--studio .icn__st-btn[data-size="icon-sm"] { width:20px; height:20px; padding:0; border-radius:6px; }\r
.icn__gpv--studio .icn__st-btn[data-variant="textonly"] { background:transparent; }\r
.icn__gpv--studio .icn__st-btn[data-variant="textonly"]:hover:not(:disabled) { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
.icn__gpv--studio .icn__st-btn[data-variant="inverted"] { background:var(--foreground, var(--ic-text, var(--studio-foreground))); color:var(--on-primary, var(--studio-window)); }\r
.icn__gpv--studio .icn__st-btn[data-variant="inverted"]:hover:not(:disabled) { background:color-mix(in oklch, var(--foreground, #f2f4f8) 88%, var(--surface, var(--studio-card-hover))); }\r
.icn__gpv--studio .icn__st-btn > svg,\r
.icn__gpv--studio .icn__st-btn > i { flex:none; }\r
.icn__gpv--studio .model-face { flex:1; display:flex; align-items:center; gap:8px; min-width:0; }\r
.icn__gpv--studio .icn__st-row .model-face { flex:none; gap:6px; }\r
.icn__gpv--studio .model-face > :first-child { margin-left:0; }\r
.icn__gpv--studio .model-face > svg,\r
.icn__gpv--studio .model-face > i { flex:none; margin-left:auto; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__gpv--studio .model-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__gpv--studio .model-logo { flex:none; display:grid; place-items:center; width:22px; height:22px;\r
  border-radius:6px; background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent);\r
  color:var(--ic-text, var(--studio-foreground)); font-size:11px; font-weight:600; line-height:1; }\r
.icn__gpv--studio .model-logo img { display:block; width:14px; height:14px; object-fit:contain; filter:brightness(0) invert(1); }\r
.icn__gpv--studio .model-logo img[src$=".png"], .icn__gpv--studio .model-logo img[src$=".jpg"] { width:100%; height:100%; object-fit:cover; border-radius:6px; filter:none; }\r
.icn__gpv--studio .ratio-shape { flex:none; display:grid; place-items:center; width:18px; height:18px;\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__gpv--studio .ratio-shape > svg { display:block; }\r
.icn__gpv--studio .stepper { display:flex; align-items:center; gap:2px; box-sizing:border-box; height:32px;\r
  padding:0 2px; border-radius:8px; background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); }\r
.icn__gpv--studio .stepper span { min-width:30px; text-align:center; font-size:14px; font-weight:400;\r
  font-variant-numeric:tabular-nums; }\r
.icn__gpv--studio .seed-mark { flex:none; display:grid; place-items:center; min-width:16px; height:16px;\r
  font-size:12px; font-weight:600; font-variant-numeric:tabular-nums; }\r
.icn__gpv--studio .icn__st-seed .seed-mark { width:16px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__gpv--studio .icn__st-seed .model-name { font-variant-numeric:tabular-nums; }\r
.icn__gpv--studio .icn__st-btn > .cs-spin { display:none; flex:none; box-sizing:border-box; width:14px; height:14px;\r
  border:2px solid color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 20%, transparent); border-top-color:currentColor;\r
  border-radius:50%; animation:icnStSpin .8s linear infinite; }\r
.icn__gpv--studio .icn__st-btn[aria-busy="true"] > .cs-spin { display:block; }\r
.icn__gpv--studio .icn__st-btn[aria-busy="true"] > svg,\r
.icn__gpv--studio .icn__st-btn[aria-busy="true"] > i { display:none; }\r
@keyframes icnStSpin { to { transform:rotate(360deg); } }\r
.icn__gpv--studio .icn__st-run { grid-area:dock; display:flex; flex-direction:row; align-items:stretch;\r
  justify-content:flex-end; gap:8px; min-width:0; }\r
.icn__gpv--studio .go { position:relative; flex:none; box-sizing:border-box; height:var(--studio-control-height, 32px); padding:8px;\r
  display:inline-flex; align-items:center; justify-content:center; gap:8px; border:0; border-radius:var(--studio-radius-control);\r
  background:var(--foreground, var(--ic-text, var(--studio-foreground))); color:var(--on-primary, var(--studio-window));\r
  font:inherit; font-size:12px; font-weight:500; line-height:16px; white-space:nowrap; text-align:center; cursor:pointer;\r
  transition:background-color .15s ease; }\r
.icn__gpv--studio .go:hover:not(:disabled) { background:color-mix(in oklch, var(--foreground, #f2f4f8) 88%, var(--surface, var(--studio-card-hover))); }\r
.icn__gpv--studio .go:disabled { opacity:.5; cursor:not-allowed; }\r
/* Cancel matches the Generate button's metrics (--studio-control-height / 12px\r
   / 8px padding), so the run row shows two equal-height buttons; only the\r
   surface differs (secondary tint vs the filled primary). */\r
.icn__gpv--studio .icn__st-cancel { flex:none; box-sizing:border-box;\r
  height:var(--studio-control-height, 32px); padding:8px;\r
  display:inline-flex; align-items:center; justify-content:center;\r
  border:0; border-radius:var(--studio-radius-control);\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); color:inherit;\r
  font:inherit; font-size:12px; font-weight:500; line-height:16px; white-space:nowrap; cursor:pointer; }\r
.icn__gpv--studio .icn__st-cancel:hover { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
.icn__gpv--studio .status { margin:0; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); font-size:14px;\r
  line-height:1.5; text-align:center; overflow-wrap:anywhere; white-space:pre-line; }\r
.icn__gpv--studio .status.is-bad { color:var(--destructive, oklch(0.62 0.19 25)); }\r
.icn__gpv--studio .icn__st-link { display:inline-flex; align-items:center; height:24px; margin-left:6px; padding:0 8px;\r
  border:0; border-radius:6px; background:transparent; color:inherit; font:inherit; font-size:13px;\r
  font-weight:500; cursor:pointer; }\r
.icn__gpv--studio .icn__st-link:hover { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
/* ---- Universal generator under the Studio card skin -----------------\r
   The omni panel adopts .icn__gpv--studio (badge title + Studio surface).\r
   Its workflow/API bar keeps its functional class names (view.js anchors\r
   popovers to .icn__gpa-pop / .icn__selwrap / .icn__gpa-fsel), so re-skin only\r
   the visible chrome with Studio tokens: translucent controls, 8px radius,\r
   and the inverted white Generate button. */\r
.icn__gpv--studio .icn__gpv-label { color:var(--studio-muted-foreground); }\r
.icn__gpv--studio .icn__gpv-rich { background:color-mix(in srgb, var(--studio-foreground) 5%, transparent); color:var(--studio-foreground); border-radius:var(--studio-radius-control); }\r
.icn__gpv--studio .icn__gpv-rich:hover { background:color-mix(in srgb, var(--studio-foreground) 9%, transparent); }\r
.icn__gpv--studio .icn__gpv-rich:empty::before { color:var(--studio-muted-foreground); }\r
.icn__gpv--studio .icn__gpa-set,\r
.icn__gpv--studio .icn__sel { height:32px; border-radius:var(--studio-radius-control); background:color-mix(in srgb, var(--studio-foreground) 6%, transparent); color:var(--studio-foreground); }\r
.icn__gpv--studio .icn__gpa-set:hover,\r
.icn__gpv--studio .icn__sel:hover,\r
.icn__gpv--studio .icn__sel.is-open { background:color-mix(in srgb, var(--studio-foreground) 12%, transparent); }\r
.icn__gpv--studio .icn__gp-cancel { height:32px; border-radius:var(--studio-radius-control); color:var(--studio-foreground); }\r
.icn__gpv--studio .icn__gp-send { height:32px; border-radius:var(--studio-radius-control); background:var(--studio-foreground); color:var(--studio-window); }\r
.icn__gpv--studio .icn__gp-send:hover:not(:disabled) { background:color-mix(in oklch, var(--studio-foreground) 88%, var(--studio-card-hover)); }\r
\r
/* ---- Shared node popover skin (single source) ----\r
   Bottom Studio popovers (.icn__st-pop) are the reference. Every node\r
   popover/menu root opts into the SAME card declaration list (see the comma\r
   group below) instead of re-declaring its own card tokens: 6px padding,\r
   2px list gap, 12px radius, card surface, popover shadow, 14px/1.5 body\r
   type and the Studio token aliases its contents read. Individual blocks\r
   keep only their positioning, width and scroll rules. */\r
.icn__st-pop,\r
.icn__tagmenu,\r
.icn__selmenu,\r
.icn__lora-menu,\r
.icn__gpa-pop,\r
.icn__gpa-fsel,\r
.icn__gpa-modes,\r
.icn__gpv-atmenu,\r
.icn__st-fe-menu,\r
.icn__histpop {\r
  --foreground:var(--studio-foreground); --muted-foreground:var(--studio-muted-foreground); --card:var(--studio-card); --surface:var(--studio-surface);\r
  --border:var(--studio-border); --on-primary:var(--studio-window); --destructive:oklch(0.62 0.19 25);\r
  --ring:var(--studio-ring); --ic-text:var(--studio-foreground);\r
  position:absolute; display:flex; flex-direction:column; gap:var(--ic-list-gap); box-sizing:border-box;\r
  margin:0; padding:6px; border:1px solid var(--border); border-radius:var(--studio-radius-card);\r
  background:var(--studio-card, var(--icn-menu-bg, #1d1d1d));\r
  box-shadow:var(--studio-shadow-popover, 0 12px 32px oklch(0 0 0 / 0.45));\r
  color:var(--ic-text); font-family:inherit; font-size:var(--studio-text-body); line-height:1.5;\r
  text-align:left; scrollbar-width:thin; }\r
/* Single-line choice lists size themselves from their content (one shared\r
   rhythm for height/gap/padding); the modest min keeps short lists visually\r
   consistent and the viewport cap prevents long labels overflowing. */\r
.icn__st-pop--seed, .icn__st-pop--role, .icn__st-pop--format,\r
.icn__st-pop--out, .icn__st-pop--upscaleVariant, .icn__st-pop--upscaleScale,\r
.icn__st-pop--colorMethod, .icn__st-pop--refImageSize, .icn__st-pop--size,\r
.icn__st-pop--ratio { width:max-content; min-width:180px; max-width:calc(100vw - 16px); }\r
/* Re-declare the studio button skin here so popovers keep it even if they\r
   are ever mounted outside .icn__gpv--studio again. */\r
.icn__st-pop .icn__st-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px;\r
  box-sizing:border-box; height:var(--studio-control-height); padding:8px; border:0;\r
  border-radius:var(--studio-radius-control);\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); color:inherit;\r
  font:inherit; font-size:12px; font-weight:500; line-height:16px; white-space:nowrap; cursor:pointer;\r
  transition:background-color .15s ease; }\r
.icn__st-pop .icn__st-btn:hover:not(:disabled) { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
.icn__st-pop .icn__st-btn:disabled { opacity:.5; cursor:not-allowed; }\r
.icn__st-pop .icn__st-btn[data-size="icon"] { width:32px; padding:0; }\r
.icn__st-pop .icn__st-btn > svg,\r
.icn__st-pop .icn__st-btn > i { flex:none; }\r
/* Settings model-card default-parameter row: lives outside .icn__gpv--studio,\r
   so re-declare the node row + pill face + inverted switch (same values as\r
   the .icn__gpv--studio block above) so the settings buttons match the node\r
   studio toolbar pixel for pixel. */\r
/* Bottom corners follow the host model card's rounded-lg border (inner\r
   radius = --radius-lg minus the card's 1px border) so the param skin\r
   never paints over the card's bottom border arcs. */\r
.icn__st-pop.icn__model-params { border-radius:0 0 calc(var(--radius-lg, .5rem) - 1px) calc(var(--radius-lg, .5rem) - 1px); }\r
.icn__model-params .icn__st-row { display:flex; flex-wrap:nowrap; align-items:center; gap:6px; min-width:0;\r
  overflow-x:auto; scrollbar-width:none; }\r
.icn__model-params .icn__st-row > * { flex:none; }\r
.icn__model-params .model-face { flex:none; display:flex; align-items:center; gap:6px; min-width:0; }\r
.icn__model-params .model-face > :first-child { margin-left:0; }\r
.icn__model-params .model-face > svg,\r
.icn__model-params .model-face > i { flex:none; margin-left:auto; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__model-params .model-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__model-params .icn__st-seed .seed-mark { width:16px; }\r
.icn__model-params .icn__st-seed .model-name { font-variant-numeric:tabular-nums; }\r
.icn__model-params .icn__st-btn[data-variant="inverted"] { background:var(--foreground, var(--ic-text, var(--studio-foreground))); color:var(--on-primary, var(--studio-window)); }\r
.icn__model-params .icn__st-btn[data-variant="inverted"]:hover:not(:disabled) { background:color-mix(in oklch, var(--foreground, #f2f4f8) 88%, var(--surface, var(--studio-card-hover))); }\r
/* Leading reset-to-defaults icon: bare glyph, no pill background (the\r
   node's own textonly variant), hover lifts like the other controls. */\r
.icn__model-params .icn__st-btn[data-variant="textonly"] { background:transparent; }\r
.icn__model-params .icn__st-btn[data-variant="textonly"]:hover:not(:disabled) { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
.icn__st-pop.icn__st-pop--model { width:380px; max-height:min(520px, calc(100vh - 220px)); gap:6px; overflow:hidden; }\r
.icn__st-pop.icn__st-pop--seed { width:230px; }\r
.icn__st-pop.icn__st-pop--lora { width:min(340px, calc(100vw - 16px)); padding:8px; }\r
/* Popover search inputs share one skin (32px, 6% foreground fill, 12px\r
   inset, 14px type): bottom .ds-input, select-menu search rows and LoRA. */\r
.icn__st-pop .ds-input,\r
.icn__sel-search,\r
.icn__lora-menu .lora-search {\r
  box-sizing:border-box; width:100%; min-width:0; height:32px; padding:0 12px;\r
  border:0; border-radius:8px; outline:none;\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); color:inherit;\r
  font:inherit; font-size:14px; }\r
.icn__st-pop .ds-input { display:block; }\r
.icn__sel-search,\r
.icn__lora-menu .lora-search { flex:0 0 auto; display:flex; align-items:center; gap:8px;\r
  position:sticky; top:0; z-index:1; margin:0;\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__sel-searchinput,\r
.icn__lora-menu .lora-search-input { flex:1 1 auto; min-width:0; height:100%; padding:0;\r
  border:0; outline:none; background:transparent; color:var(--ic-text, var(--studio-foreground));\r
  font:inherit; font-size:14px; }\r
.icn__st-pop .ds-input::placeholder,\r
.icn__sel-searchinput::placeholder,\r
.icn__lora-menu .lora-search-input::placeholder { color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop .ds-input:focus-visible { box-shadow:0 0 0 1px var(--studio-ring, var(--ring)); }\r
.icn__st-pop--seed .ds-input { width:calc(100% - 20px); margin:2px 10px 8px; }\r
.icn__st-pop--maxLength { gap:0; }\r
.icn__st-pop--maxLength .scrub-head { display:flex; align-items:baseline; justify-content:space-between; padding-right:10px; }\r
.icn__st-pop--maxLength .scrub-head .pop-title { padding:6px 10px 4px; }\r
.icn__st-pop--maxLength .scrub-now { font-variant-numeric:tabular-nums; font-size:14px; }\r
.icn__st-pop--maxLength .ds-slider { display:block; width:calc(100% - 20px); margin:10px; cursor:pointer; touch-action:none; appearance:none; padding-block:8px; background-color:transparent; }\r
.icn__st-pop--maxLength .ds-slider::-webkit-slider-runnable-track { height:2px; background-color:color-mix(in oklab, var(--muted-foreground, #b1b1b1) 20%, transparent); border-radius:9999px; width:100%; overflow:visible; }\r
.icn__st-pop--maxLength .ds-slider::-webkit-slider-thumb { width:14px; height:14px; cursor:grab; appearance:none; background-color:var(--foreground, #f3f3f3); box-shadow:0 1px 4px var(--shadow-color, oklch(0% 0 0 / 0.4)); border-radius:9999px; display:block; position:relative; margin-top:-6px; }\r
.icn__st-pop--maxLength .ds-slider:focus-visible::-webkit-slider-thumb { box-shadow:0 0 0 2px var(--foreground, #f3f3f3), 0 1px 4px var(--shadow-color, oklch(0% 0 0 / 0.4)); }\r
.icn__st-pop--maxLength .scrub-ends { display:flex; justify-content:space-between; padding:0 10px 6px; color:var(--muted-foreground, #b1b1b1); font-size:12px; }\r
.icn__st-pop--lora > .ds-input { margin:2px 0 4px; }\r
.icn__st-pop .model-list { display:flex; flex-direction:column; gap:var(--ic-list-gap); min-height:0; overflow-y:auto; scrollbar-width:thin; }\r
.icn__st-pop .model-group { margin:8px 10px 2px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); font-size:12px; }\r
.icn__st-pop .model-item { display:flex; align-items:center; gap:var(--ic-list-row-gap); width:100%; min-height:40px; padding:6px var(--ic-list-row-pad-x);\r
  border:0; border-radius:8px; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }\r
/* Shared menu-row hover/selected tint (6% foreground) for every node menu. */\r
.icn__st-pop .model-item:hover,\r
.icn__st-pop .model-item[aria-selected="true"],\r
.icn__tagmenu-item:hover,\r
.icn__selitem:hover,\r
.icn__lora-menu .model-item:hover,\r
.icn__gpv-atitem:hover,\r
.icn__selitem.is-on,\r
.icn__lora-menu .model-item.is-on,\r
.icn__gpv-atitem.is-on { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); }\r
.icn__st-pop.icn__st-pop--seed .model-item,\r
.icn__st-pop.icn__st-pop--size .model-item,\r
.icn__st-pop.icn__st-pop--ratio .model-item,\r
.icn__st-pop.icn__st-pop--upscaleVariant .model-item,\r
.icn__st-pop.icn__st-pop--upscaleScale .model-item,\r
.icn__st-pop.icn__st-pop--refImageSize .model-item,\r
.icn__st-pop.icn__st-pop--format .model-item,\r
.icn__st-pop.icn__st-pop--colorMethod .model-item,\r
.icn__st-pop.icn__st-pop--tune .model-item,\r
.icn__st-pop.icn__st-pop--role .model-item,\r
.icn__st-pop .lora-list .model-item { flex:none; height:var(--ic-list-row-h); min-height:var(--ic-list-row-h); padding:0 var(--ic-list-row-pad-x); }\r
/* Shared single-line menu row (34px, 8px gap, 10px inset, 8px radius) used\r
   by the tag palette, select menus, LoRA name picker and "@" reference menu. */\r
.icn__tagmenu-item,\r
.icn__selitem,\r
.icn__lora-menu .model-item,\r
.icn__gpv-atitem { flex:none; display:flex; align-items:center; gap:var(--ic-list-row-gap); width:100%;\r
  height:var(--ic-list-row-h); min-height:var(--ic-list-row-h); padding:0 var(--ic-list-row-pad-x); box-sizing:border-box;\r
  border:0; border-radius:var(--studio-radius-control, 8px); background:transparent; color:inherit; font:inherit;\r
  text-align:left; cursor:pointer; }\r
.icn__st-pop .model-logo { flex:none; display:grid; place-items:center; width:22px; height:22px; border-radius:6px;\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent);\r
  color:var(--ic-text, var(--studio-foreground)); font-size:11px; font-weight:600; line-height:1; }\r
.icn__st-pop .model-logo img { display:block; width:14px; height:14px; object-fit:contain; filter:brightness(0) invert(1); }\r
.icn__st-pop .model-logo img[src$=".png"], .icn__st-pop .model-logo img[src$=".jpg"] { width:100%; height:100%; object-fit:cover; border-radius:6px; filter:none; }\r
.icn__st-pop .model-text { flex:1 1 auto; display:flex; flex-direction:column; min-width:0; }\r
.icn__st-pop .model-line { display:flex; align-items:center; min-width:0; }\r
.icn__st-pop .model-name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__st-pop .model-note { display:flex; align-items:center; gap:8px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground)));\r
  font-size:12px; white-space:nowrap; overflow:hidden; }\r
.icn__st-pop .model-fact { display:inline-flex; align-items:center; gap:3px; }\r
.icn__st-pop .model-fact > svg,\r
.icn__st-pop .model-fact > i { flex:none; }\r
.icn__st-pop .model-tag { flex:none; margin-left:6px; padding:1px 5px; border-radius:4px;\r
  background:var(--ic-text, var(--studio-foreground)); color:var(--card, var(--studio-card));\r
  font-size:9px; font-weight:700; letter-spacing:.04em; text-transform:uppercase; }\r
.icn__st-pop .model-maker { margin-left:auto; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground)));\r
  font-size:12px; white-space:nowrap; }\r
.icn__st-pop .model-check { flex:none; display:grid; place-items:center; width:16px; height:16px; }\r
.icn__st-pop .model-none { margin:12px 10px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop .pop-title { padding:6px 10px 4px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); font-size:12px; }\r
.icn__st-pop .icn__st-menu-sep { flex:none; height:1px; margin:3px 10px 2px; background:var(--border); }\r
.icn__st-pop .pop-grid { display:grid; grid-template-columns:repeat(var(--cols, 2), minmax(0, 1fr)); gap:var(--ic-list-gap); }\r
.icn__st-pop .pop-grid .model-item { gap:var(--ic-list-row-gap); padding:0 var(--ic-list-row-pad-x); }\r
.icn__st-pop .ratio-shape { flex:none; display:grid; place-items:center; width:18px; height:18px;\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop .ratio-shape > svg { display:block; }\r
.icn__st-pop .ratio-value { flex:none; min-width:40px; font-weight:600; }\r
.icn__st-pop .pop-grid .ratio-value { min-width:0; }\r
.icn__st-pop .pop-grid .model-item[aria-selected="true"] .ratio-shape { color:var(--ic-text, var(--studio-foreground)); }\r
.icn__st-pop .pop-grid .model-item:not([aria-selected="true"]) .ratio-value { color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop .ratio-name { color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__st-pop .seed-mark { flex:none; display:grid; place-items:center; width:22px; height:16px;\r
  font-size:12px; font-weight:600; font-variant-numeric:tabular-nums;\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop .model-item[aria-selected="true"] .seed-mark { color:var(--ic-text, var(--studio-foreground)); }\r
.icn__st-pop--seed .model-item[aria-selected="true"] .ratio-value { color:var(--ic-text, var(--studio-foreground)); }\r
.icn__st-pop .icn__st-ibtn { flex:none; display:inline-grid; place-items:center; width:20px; height:20px; padding:0;\r
  border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\r
.icn__st-pop .icn__st-ibtn:hover { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
.icn__st-pop .icn__st-ibtn > svg,\r
.icn__st-pop .icn__st-ibtn > i { flex:none; }\r
.icn__st-pop .lora-top { display:flex; align-items:center; justify-content:space-between; gap:8px; }\r
.icn__st-pop .lora-top .pop-title { padding:2px 4px; }\r
.icn__st-pop .lora-stack { display:grid; gap:4px; margin:4px 0 6px; padding:0; list-style:none; }\r
.icn__st-pop .lora-stack:empty { display:none; }\r
.icn__st-pop .lora-stack li { display:grid; grid-template-columns:minmax(0, 1fr) 108px 28px; align-items:center; gap:var(--ic-list-row-gap); padding-left:4px; }\r
.icn__st-pop .lora-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px;\r
  color:var(--ic-text, var(--studio-foreground)); }\r
.icn__st-pop .lora-stack .lora-name { padding-left:0; }\r
.icn__st-pop .lora-strength { display:flex; align-items:center; gap:2px; min-width:0; }\r
.icn__st-pop .lora-strength .ds-input { flex:1 1 0; width:0; min-width:0; height:28px; padding:0 6px;\r
  text-align:center; font-variant-numeric:tabular-nums; }\r
.icn__st-pop .lora-list { display:flex; flex-direction:column; gap:var(--ic-list-gap); max-height:176px; overflow-y:auto; scrollbar-width:thin; }\r
.icn__st-pop .lora-list:empty { display:none; }\r
.icn__st-pop .lora-list .model-item { gap:var(--ic-list-row-gap); }\r
.icn__st-pop .lora-list .lora-name { flex:1; min-width:0; color:inherit; font-size:14px; }\r
.icn__st-pop .lora-note { margin:6px 4px 2px; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground)));\r
  font-size:12px; overflow-wrap:anywhere; }\r
.icn__st-pop .lora-note:empty { display:none; }\r
.icn__st-pop .lora-all { display:flex; align-items:center; gap:8px; margin:8px 4px 2px; font-size:12px; cursor:pointer; }\r
.icn__st-pop .lora-all input[type="checkbox"] { flex:none; box-sizing:border-box; width:16px; height:16px; margin:0;\r
  border:1px solid var(--studio-border-strong, var(--border-strong)); border-radius:4px; background:transparent;\r
  appearance:none; -webkit-appearance:none; cursor:pointer; }\r
.icn__st-pop .lora-all input[type="checkbox"]:checked { border-color:var(--ic-text, var(--studio-foreground)); background:var(--ic-text, var(--studio-foreground));\r
  -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='black' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M20 6L9 17l-5-5'/%3E%3C/svg%3E") center / 12px no-repeat, linear-gradient(#000 0 0);\r
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='black' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M20 6L9 17l-5-5'/%3E%3C/svg%3E") center / 12px no-repeat, linear-gradient(#000 0 0);\r
  -webkit-mask-composite:xor; mask-composite:exclude; }\r
.icn__st-pop .lora-wait { display:grid; gap:6px; margin:4px 0 2px; }\r
.icn__st-pop .lora-wait-head { display:flex; align-items:center; gap:8px; padding:6px 4px; font-weight:500; }\r
.icn__st-pop .lora-wait-head .cs-spin { flex:none; box-sizing:border-box; width:16px; height:16px;\r
  border:2px solid color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 20%, transparent); border-top-color:currentColor;\r
  border-radius:50%; animation:icnStSpin .8s linear infinite; }\r
.icn__st-pop .lora-wait i { display:block; height:32px; border-radius:8px;\r
  background:linear-gradient(110deg, color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent) 30%, color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 12%, transparent) 50%, color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent) 70%) 0 0 / 200% 100%;\r
  animation:icnStShine 1.6s linear infinite; }\r
.icn__st-pop .lora-wait i:nth-child(3) { opacity:.7; }\r
.icn__st-pop .lora-wait i:nth-child(4) { opacity:.4; }\r
@keyframes icnStShine { to { background-position:-200% 0; } }\r
@media (prefers-reduced-motion: reduce) { .icn__st-pop .lora-wait i { animation:none; } }\r
\r
/* ---- AUDIO generator panel -------------------------------------------\r
   Same Nodes 2.0 surfaces as the video panel (mode row / input surface /\r
   30px bottom bar). The two prompt areas are labelled boxes so the meaning of\r
   each one is explicit (\u63D0\u793A\u8BCD/\u6B4C\u8BCD vs \u8BED\u6C14/\u6717\u8BFB\u6587\u672C); the workflow's exposed\r
   API parameters live behind the gear button on the left of the API picker. */\r
.icn__genpanel.icn__gpa { width:840px; padding:10px; }\r
.icn__gpa-inputs { display:flex; flex-direction:column; gap:8px; margin-bottom:9px; }\r
.icn__gpa-box { display:flex; flex-direction:column; gap:4px; min-width:0; }\r
.icn__gpa-label { font-size:var(--text-xs, 12px); line-height:1.4; color:var(--ic-soft, var(--studio-muted-foreground)); }\r
/* Wired text node marker: the text is a PROMPT, it feeds this first area at\r
   run time (never the lyrics / reading-text area below). */\r
.icn__gpa-wired { color:var(--ic-brand, #0b8ce9); white-space:nowrap; }\r
.icn__gpa-area { box-sizing:border-box; width:100%; padding:8px; resize:none; border:0; outline:none;\r
  border-radius:var(--icnw-r, 6px); background:var(--icnw-bg, #313235); color:var(--ic-text, #ffffff);\r
  font-family:inherit; font-size:var(--text-xs, 12px); line-height:1.55; text-align:left; cursor:text; }\r
.icn__gpa-area:hover { background:var(--icnw-hover, #3c3d42); }\r
.icn__gpa-area:focus { box-shadow:0 0 0 1px var(--icnw-ring, #8a8a8a); }\r
.icn__gpa-area::placeholder { color:var(--ic-soft, #8a8a8a); }\r
/* 2026-11-24 \u7528\u6237\u5B9A\u7A3F\uFF1A\u9762\u677F\u5185\u6240\u6709\u63D0\u793A\u8BCD\u8F93\u5165\u6846\u7EDF\u4E00 104px\uFF08\u539F\u6765 a \u6846\u662F 76px\uFF09\u3002 */\r
.icn__gpa-area--b { height:104px; }\r
/* Both pickers keep their intrinsic width; only the run button eats the slack,\r
   so a long workflow name can never be squeezed to "\u97F3\u9891\u9762\u2026". */\r
.icn__gpa-setwrap { flex:0 0 auto; }\r
/* The video/image bars share the audio settings gear + API picker. Keep both\r
   at intrinsic width and cap the picker so a long workflow name truncates\r
   rather than squeezing the run button off the row. */\r
.icn__gp-bar > .icn__selwrap { flex:0 0 auto; }\r
.icn__gp-bar > .icn__selwrap > .icn__sel { max-width:220px; }\r
/* The API picker may carry a full workflow filename (\u6587\u751F\u97F3\u4E50\uFF1AMiniMax Music 3),\r
   so it gets a wider cap than the shared 172px \u2014 still truncated. */\r
\r
/* ---- API params popover ----------------------------------------------\r
   Every row used to be hand-drawn in pixels, which is what made the card look\r
   stitched together: a 164px numeric pill sat next to a 152px select next to a\r
   40px switch, at two different heights, so no two right edges lined up.\r
   The rows are now ComfyUI's Nodes 2.0 widget grid -- the markup copies\r
   WidgetGrid.vue / WidgetLayoutField.vue / ScrubableNumberInput.vue /\r
   WidgetSelectDefault.vue / WidgetToggleSwitch.vue class for class, and the\r
   host's own Tailwind build supplies the measurements (24px controls, 4px row\r
   gap, 12px port gutter, minmax(80px,min-content) label, minmax(125px,1fr)\r
   control). Only the card chrome and the popover anchoring live here. */\r
.icn__gpa-setwrap { position:relative; display:inline-flex; }\r
.icn__gpa-set { position:relative; display:inline-flex; align-items:center; justify-content:center;\r
  width:var(--ic-ctrl-h, 30px); height:var(--ic-ctrl-h, 30px); padding:0; border:0; border-radius:8px;\r
  background:var(--icnw-bg, #313235); color:var(--ic-soft, #8a8a8a); cursor:pointer;\r
  transition:background-color .15s ease, color .15s ease; }\r
.icn__gpa-set:hover, .icn__gpa-set.is-open {\r
  background:var(--icnw-hover, #3c3d42); color:var(--ic-text, #ffffff); }\r
.icn__gpa-set:disabled, .icn__gpa-set.is-disabled { opacity:.45; cursor:not-allowed; }\r
.icn__gpa-set:disabled:hover, .icn__gpa-set.is-disabled:hover {\r
  background:var(--icnw-bg, #313235); color:var(--ic-soft, #8a8a8a); }\r
/* Dot = "this API has parameters behind the gear" (they are no longer inline). */\r
.icn__gpa-setdot { position:absolute; top:5px; right:5px; width:5px; height:5px;\r
  border-radius:50%; background:var(--ic-brand, #0b8ce9); }\r
/* The left offset here is only the fallback: placePop() measures the gear and\r
   pins the card inside the panel (it hangs off the gear, sliding left when the\r
   card would run past the panel's right edge). */\r
/* Nodes 2.0 node body is --card (#262729), NOT --background (#171718). The\r
   footer band uses the host's bg-node-header (#202121), which is DARKER than\r
   the body -- on a #171718 card the same band reads as a bright stripe, i.e.\r
   the opposite of the real node. */\r
/* API parameter popover: opts into the shared node popover skin (.icn__st-pop\r
   group above). Its native WidgetGrid body brings its own edges, so the frame\r
   only drops the shared padding/gap and keeps anchor + width here. */\r
.icn__gpa-pop { left:0; bottom:calc(100% + 8px); z-index:62; width:348px; padding:0; gap:0; overflow:visible; }\r
/* Header reuses .pop-title; only flex layout and the count badge stay here. */\r
.icn__gpa-pophead { display:flex; align-items:center; gap:6px; }\r
/* The card is now one flat surface: no node-style band for the body to cover. */\r
.icn__gpa-body { position:relative; z-index:1; }\r
.icn__gpa-popcnt { padding:0 5px; border-radius:999px; background:var(--studio-secondary, var(--muted, #3c3d42));\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); font-size:var(--text-2xs, 10px); line-height:14px; }\r
/* The exposed-parameter listbox / value-mode chooser share the popover skin. */\r
.icn__gpa-fsel { z-index:66; overflow:hidden; }\r
/* ValueControlPopover is w-113 (452px) upstream, but next to a 348px settings\r
   card that reads as a blown-up dialog for four rows. The chooser is the card's\r
   own size, so it looks like the card grew a section rather than a second window. */\r
.icn__gpa-modes { z-index:66; width:348px; overflow:hidden; }\r
\r
/* Four corner resize grips \u2014 verbatim port of ComfyUI's vueNodes renderer\r
   (LGraphNode.vue + resize/resizeHandleConfig.ts). The glyph is the upstream\r
   SVG path "M11 1L1 11M11 6L6 11" in a 12x12 viewBox: one long + one short\r
   parallel diagonal. Container is h-5 w-5 (20px), SVG is size-2/5 (8px),\r
   stroke uses the host token var(--color-muted-foreground), width 2, round\r
   caps/joins. The four corners FLIP the SVG via scale (not rotate the box),\r
   exactly like upstream. Grips stay hidden until the node is hovered. */\r
.icn__rz { position:absolute; width:20px; height:20px; z-index:21;\r
  opacity:0; transition:opacity .12s ease; }\r
.icn:hover .icn__rz, .icn__rz.is-active { opacity:1; }\r
.icn__rz svg { position:absolute; width:40%; height:40%; }\r
.icn__rz svg path { fill:none; stroke:var(--color-muted-foreground, rgba(255,255,255,.62));\r
  stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }\r
.icn__rz:hover svg path, .icn__rz.is-active svg path { stroke:var(--primary, #0b8ce9); }\r
/* Corners are offset -1 (-4px) so the glyph straddles the node edge, exactly\r
   as ComfyUI's -right-1/-bottom-1 etc. positionClasses do. */\r
.icn__rz--se { right:-4px; bottom:-4px; cursor:se-resize; }\r
.icn__rz--se svg { top:4px; left:4px; }\r
.icn__rz--ne { right:-4px; top:-4px; cursor:ne-resize; }\r
.icn__rz--ne svg { bottom:4px; left:4px; transform:scaleY(-1); }\r
.icn__rz--sw { left:-4px; bottom:-4px; cursor:sw-resize; }\r
.icn__rz--sw svg { top:4px; right:4px; transform:scaleX(-1); }\r
.icn__rz--nw { left:-4px; top:-4px; cursor:nw-resize; }\r
.icn__rz--nw svg { bottom:4px; right:4px; transform:scale(-1,-1); }\r
\r
/* The console panel publishes its live height as --ic-console-h on the shared\r
   shell (infcanvas-console.js), so the minimap rides up above it when open. */\r
.ic-minimap-wrap { position:absolute; right:8px; bottom:calc(54px + var(--ic-console-h, 0px)); z-index:1000; display:flex; flex-direction:row; }\r
.ic-minimap { position:relative; width:253px; height:200px; border:1px solid var(--border,#333);\r
  border-radius:8px; background:var(--background,#1a1a1a); box-shadow:0 4px 12px color-mix(in srgb, var(--color-black) 35%, transparent); overflow:hidden; }\r
/* Vue Flow's Panel adds margin:15px + a -30px inset, which shifts the SVG\r
   up/left inside our fixed container: the viewport box then reaches the left\r
   and top edges but can never reach right/bottom. Cancel that offset so the\r
   minimap fills the frame and the box tracks all four sides symmetrically. */\r
.ic-minimap .vue-flow__minimap { background:transparent!important; margin:0!important; inset:0!important;\r
  top:0!important; left:0!important; right:0!important; bottom:0!important; width:100%; height:100%; }\r
.ic-minimap .vue-flow__minimap svg { display:block; width:100%; height:100%; }\r
/* Native GraphView.minimap rules are scoped by Vue (data-v-fc302be1), so\r
   .minimap-canvas / .minimap-viewport get no layout from the host: the\r
   canvas sat inline and the viewport box fell below it in normal flow,\r
   leaving the white frame clipped by overflow:hidden (or drifting in from\r
   the bottom whenever its translate went negative). Re-state the two\r
   native rules unscoped so the canvas fills the frame and the box is\r
   positioned against the minimap container at 0,0. */\r
.ic-minimap__canvas { display:block; width:100%; height:100%; pointer-events:none; }\r
.ic-minimap__viewport { position:absolute; top:0; left:0; pointer-events:none; }\r
/* Native MiniMap.vue viewport: a foreground outline with no dimming mask\r
   (the native one never darkens the outside; it draws the viewport rect).\r
   Vue Flow paints the OUTSIDE via this path, so keep it transparent and only\r
   keep the 2px foreground outline. CSS overrides the SVG presentation attrs. */\r
.ic-minimap .vue-flow__minimap-mask { fill:transparent!important; stroke:var(--foreground, #fff)!important; stroke-width:1.5!important; vector-effect:non-scaling-stroke!important; }\r
/* Native MiniMap paints the viewport rect with a 20% foreground fill over the\r
   nodes; Vue Flow's evenodd mask fills the OUTSIDE, so a separate inner path\r
   (kept in sync in flow-root.js) supplies the tint. */\r
.ic-minimap .vue-flow__minimap .ic-minimap__viewport-fill { fill:color-mix(in srgb, var(--foreground, #fff) 20%, transparent); stroke:none; pointer-events:none; }\r
/* Close button pinned to the top-right corner (class string on the element in\r
   flow-root.js). The border rule sits below the 32px button row so it never\r
   crosses the control. */\r
.ic-minimap__btn { position:absolute; top:0; z-index:10; }\r
.ic-minimap__close { right:0; }\r
.ic-minimap__rule { position:absolute; top:32px; left:0; z-index:5; height:1px; width:100%;\r
  margin:0; border:0; background:var(--border, #494a50); }\r
\r
/* ---- Two-row generator bottom bar -----------------------------------\r
   Row 1 = settings: the gear (opens the full API-param editor) followed by a\r
   read-only, dot-separated summary of the plain params. Row 2 = the workflow\r
   picker on the left, cancel/run on the right. The popover still anchors to\r
   .icn__gpa-setwrap, so placePop() needs no change. */\r
.icn__gp-bar { display:flex; flex-direction:column; align-items:stretch; gap:8px; min-width:0; }\r
.icn__bar2-row { display:flex; align-items:center; gap:6px; min-width:0; }\r
.icn__bar2-setrow > .icn__gpa-setwrap { flex:0 0 auto; }\r
.icn__bar2-runrow > .icn__selwrap { flex:0 0 auto; min-width:0; }\r
.icn__bar2-runrow > .icn__selwrap > .icn__sel { max-width:220px; }\r
.icn__bar2-runrow > .icn__gp-run { margin-left:auto; }\r
.icn__bar2-params { flex:1 1 auto; min-width:0; display:flex; align-items:center; flex-wrap:wrap;\r
  column-gap:7px; row-gap:2px; cursor:pointer; font-size:var(--text-xs, 12px); line-height:var(--text-base--line-height, 1.5);\r
  color:var(--ic-soft, #8a8a8a); }\r
/* \u53C2\u6570\u6458\u8981\u884C\u7684\u6587\u5B57\u6837\u5F0F\u7EDF\u4E00\u8D70\u5BBF\u4E3B ComfyUI class\uFF1A\u6A21\u677F\u91CC\u6807\u7B7E\u7528\r
   text-xs/font-medium/leading-tight/text-muted-foreground\uFF0C\u503C\u7528\r
   text-xs/leading-snug/text-foreground\uFF0C\u4E0E API \u53C2\u6570\u5F39\u51FA\u6846 (.icn__gpa-body)\r
   \u7684\u53C2\u6570\u6807\u7B7E/\u503C\u540C\u4E00\u5957\u505A\u6CD5\u3002\u6837\u5F0F\u53EA\u5728\u5BBF\u4E3B CSS + token \u4E00\u5904\u5B9A\u4E49\u3001\u4E24\u5904\u590D\u7528\uFF0C\r
   \u4E0D\u518D\u5404\u5199\u4E00\u4EFD\u88F8 px\u3002 */\r
.icn__bar2-params:hover .icn__bar2-param b { color:var(--foreground, #fff); }\r
/* Random-field mode badge in the read-only summary: same capsule + colour as\r
   the gear popover's ValueControlButton (bg-primary/30 + rounded-full for the\r
   active modes, transparent + muted for fixed), placed right AFTER the param\r
   name. Size/colour come from the host classes in the template; this rule only\r
   keeps the summary click-through to the gear via openSetFromBar. */\r
.icn__bar2-mode { pointer-events:none; }\r
.icn__bar2-dot { flex:0 0 auto; color:var(--border, #494a50); }\r
.icn__bar2-empty { opacity:.6; }\r
\r
/* Native openClip() dialog: scope all trim rules to the teleported popover. */\r
.icn__st-pop--duration { gap:0; }\r
.icn__st-pop--duration .scrub-head { display:flex; align-items:baseline; justify-content:space-between; padding-right:10px; }\r
.icn__st-pop--duration .scrub-head .pop-title { padding:6px 10px 4px; }\r
.icn__st-pop--duration .scrub-now { font-variant-numeric:tabular-nums; font-size:14px; }\r
.icn__st-pop--duration .ds-slider { display:block; width:calc(100% - 20px); margin:10px; cursor:pointer; touch-action:none; appearance:none; padding-block:8px; background-color:transparent; }\r
.icn__st-pop--duration .ds-slider::-webkit-slider-runnable-track { height:2px; background-color:color-mix(in oklab, var(--muted-foreground, #b1b1b1) 20%, transparent); border-radius:9999px; width:100%; overflow:visible; }\r
.icn__st-pop--duration .ds-slider::-webkit-slider-thumb { width:14px; height:14px; cursor:grab; appearance:none; background-color:var(--foreground, #f3f3f3); box-shadow:0 1px 4px var(--shadow-color, oklch(0% 0 0 / 0.4)); border-radius:9999px; display:block; position:relative; margin-top:-6px; }\r
.icn__st-pop--duration .ds-slider:focus-visible::-webkit-slider-thumb { box-shadow:0 0 0 2px var(--foreground, #f3f3f3), 0 1px 4px var(--shadow-color, oklch(0% 0 0 / 0.4)); }\r
.icn__st-pop--duration .scrub-ends { display:flex; justify-content:space-between; padding:0 10px 6px; color:var(--muted-foreground, #b1b1b1); font-size:12px; }\r
/* ---- Studio reference area (official Image and Video Studio 1:1) ----\r
   pic-strip rows + role menu + openClip() trim dialog + hover sound card.\r
   Official colours (--secondary/--card-hover/--border-strong/\r
   --media-overlay(-strong)/--window) map onto the --studio-* tokens. */\r
.icn__gpv--studio .pic-strip[hidden] { display:none; }\r
.icn__gpv--studio .icn__st-file { display:none; }\r
.icn__gpv--studio .pic-strip .ds-button { display:inline-grid; place-items:center; box-sizing:border-box;\r
  margin:0; border:0; padding:0; background:transparent; color:inherit; font:inherit; line-height:1; cursor:pointer; }\r
.icn__gpv--studio .pic-strip .ds-button:focus-visible { outline:2px solid var(--studio-ring); outline-offset:1px; }\r
.icn__gpv--studio .pic-thumb { position:relative; width:52px; height:52px; border-radius:8px; background:var(--studio-secondary); }\r
.icn__gpv--studio .pic-thumb > :is(img, video) { display:block; width:100%; height:100%; border-radius:inherit; object-fit:cover; }\r
.icn__gpv--studio .pic-thumb::after { content:''; position:absolute; inset:0; border-radius:inherit;\r
  background:var(--studio-media-overlay); backdrop-filter:blur(4px); opacity:0; transition:opacity .15s; pointer-events:none; }\r
.icn__gpv--studio .pic-role { position:absolute; left:0; right:0; bottom:0; padding:1px 0; border-radius:0 0 8px 8px;\r
  background:var(--studio-media-overlay-strong); color:var(--studio-foreground); font-size:10px; font-weight:600;\r
  line-height:14px; text-align:center; pointer-events:none; white-space:nowrap; overflow:hidden; }\r
.icn__gpv--studio .pic-role svg { display:inline-block; vertical-align:-1px; margin-right:2px; }\r
.icn__gpv--studio .pic-thumb > .ds-button { position:absolute; top:-6px; right:-6px; z-index:2; width:20px; height:20px;\r
  min-width:0; padding:0; border-radius:999px; background:var(--studio-card-hover); box-shadow:0 0 0 1px var(--studio-border-strong);\r
  color:var(--studio-foreground); }\r
.icn__gpv--studio .pic-thumb > .ds-button svg { width:12px; height:12px; }\r
.icn__gpv--studio .pic-use { position:absolute; inset:0; z-index:1; display:grid; place-items:center; }\r
.icn__gpv--studio .pic-use .ds-button { width:28px; height:28px; border-radius:8px;\r
  background:var(--studio-media-overlay-strong); color:var(--studio-foreground); }\r
.icn__gpv--studio .pic-use .ds-button:hover { background:var(--studio-card-hover); }\r
.icn__gpv--studio .pic-sound { display:grid; place-items:center; width:100%; height:100%; border-radius:inherit;\r
  color:var(--studio-muted-foreground); }\r
.icn__gpv--studio .pic-thumb > .pic-sound { padding-bottom:14px; box-sizing:border-box; }\r
.icn__gpv--studio .pic-strip > .ds-button { width:32px; height:32px; border-radius:8px; color:var(--studio-muted-foreground); }\r
.icn__gpv--studio .pic-strip > .ds-button:hover { background:color-mix(in srgb, var(--studio-foreground) 8%, transparent); color:var(--studio-foreground); }\r
@media (hover: hover) {\r
  .icn__gpv--studio .pic-thumb:not(:hover, :focus-within, .is-menu-open) .ds-button { opacity:0; }\r
  .icn__gpv--studio .pic-thumb:is(:hover, :focus-within, .is-menu-open)::after { opacity:1; }\r
}\r
/* Role menu (pic-use more button): native chip-pop rows. */\r
.icn__st-pop--role { gap:var(--ic-list-gap); }\r
.icn__st-pop--role .pop-title { padding:6px 10px 4px; }\r
/* Trim dialog (official openClip): clip head, player, trim bar + note + sound. */\r
.icn__st-pop--clip { padding:10px; gap:0; }\r
.icn__st-pop--clip .clip-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\r
.icn__st-pop--clip .clip-head .pop-title { padding:0; }\r
.icn__st-pop--clip .clip-head .pop-title:first-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__st-pop--clip .clip-head .pop-title:last-child { flex:none; }\r
.icn__st-pop--clip audio { display:block; width:100%; }\r
.icn__st-pop--clip video { display:block; width:100%; max-height:240px; border-radius:8px; background:var(--studio-secondary); }\r
.icn__st-pop--clip .ds-check-label { display:inline-flex; align-items:center; gap:8px; margin-top:10px;\r
  color:var(--studio-muted-foreground); font-size:12px; cursor:pointer; }\r
.icn__st-pop--clip .ds-checkbox { flex:none; width:14px; height:14px; margin:0; accent-color:var(--studio-foreground); cursor:pointer; }\r
.icn__st-pop--clip .trim { position:relative; height:48px; margin-top:8px; padding:0 14px; border-radius:10px;\r
  background:var(--studio-secondary); touch-action:none; user-select:none; -webkit-user-select:none; cursor:pointer; }\r
.icn__st-pop--clip .trim-rail { position:relative; height:100%; }\r
.icn__st-pop--clip .trim-film { position:absolute; top:4px; left:0; display:block; width:100%; height:calc(100% - 8px);\r
  border-radius:3px; color:var(--studio-muted-foreground); }\r
.icn__st-pop--clip .trim-off { position:absolute; top:4px; bottom:4px; background:var(--studio-media-overlay-strong); pointer-events:none; }\r
.icn__st-pop--clip .trim-off.after { right:0; }\r
.icn__st-pop--clip .trim-keep { position:absolute; top:0; bottom:0; border-block:3px solid var(--studio-foreground); cursor:grab; }\r
.icn__st-pop--clip .trim-keep:active { cursor:grabbing; }\r
.icn__st-pop--clip .trim-grip { position:absolute; top:0; bottom:0; width:14px; display:grid; place-items:center;\r
  background:var(--studio-foreground); cursor:ew-resize; touch-action:none; }\r
.icn__st-pop--clip .trim-grip:focus-visible { outline:2px solid var(--studio-ring); outline-offset:2px; }\r
.icn__st-pop--clip .trim-grip::after { content:''; width:2px; height:16px; border-radius:1px; background:var(--studio-window); }\r
.icn__st-pop--clip .trim-grip.from { border-radius:8px 0 0 8px; transform:translateX(-100%); }\r
.icn__st-pop--clip .trim-grip.to { border-radius:0 8px 8px 0; }\r
.icn__st-pop--clip .trim-play { position:absolute; top:3px; bottom:3px; width:2px; margin-left:-1px; border-radius:1px;\r
  background:var(--studio-foreground); pointer-events:none; }\r
.icn__st-pop--clip .trim-note { display:flex; justify-content:space-between; gap:8px; margin:8px 2px 0;\r
  color:var(--studio-muted-foreground); font-size:12px; font-variant-numeric:tabular-nums; }\r
\r
/* Extend the Picture: frame editor popover. Ported from the official\r
   Extend the Picture app; all colours/sizes map to Studio native tokens. */\r
/* Width 500px inclusive of the 1px card border: padding 10px leaves a 478px\r
   content box, so the square .icn__st-fe-stage below renders at exactly\r
   478 x 478. */\r
.icn__st-pop.icn__st-pop--frame { gap:8px; padding:10px; overflow:visible; }\r
\r
.icn__st-fe { display:grid; grid-template-rows:auto auto; min-height:0; }\r
.icn__st-fe-stage { position:relative; container-type:size; display:grid; place-items:center; align-self:start; min-height:0;\r
  aspect-ratio:1 / 1; width:100%; padding:16px; border-radius:var(--studio-radius-card, 12px); overflow:hidden;\r
  background:var(--studio-window, var(--studio-surface, var(--background))); }\r
.icn__st-fe-stage.over { outline:1.5px dashed var(--studio-ring, var(--ring)); outline-offset:-4px; }\r
.icn__st-fe .icn__st-fr { width:min(100cqw, calc(100cqh * var(--ar, 1.5))); }\r
.icn__st-fe-empty { display:grid; place-items:center; aspect-ratio:1 / 1; width:100%; padding:16px; text-align:center;\r
  border-radius:var(--studio-radius-card, 12px); background:var(--studio-window, var(--studio-surface, var(--background)));\r
  color:var(--studio-muted-foreground, var(--muted-foreground)); font-size:var(--studio-text-body, var(--text-sm, 13px)); }\r
\r
.icn__st-fr { position:relative; flex:none; aspect-ratio:var(--ar, 1.5); user-select:none; -webkit-user-select:none; touch-action:none;\r
  background:repeating-linear-gradient(135deg, var(--studio-secondary, var(--accent)) 0 6px, transparent 6px 22px), var(--studio-card, var(--card));\r
  outline:1.5px dashed var(--studio-ring, var(--ring)); }\r
.icn__st-fr.is-dragging .icn__st-fr-pic { cursor:grabbing; }\r
.icn__st-fr.still .icn__st-fr-pic { cursor:default; }\r
.icn__st-fr-pic { position:absolute; display:block; max-width:none; cursor:grab; touch-action:none;\r
  box-shadow:0 0 0 1px var(--studio-media-overlay, var(--studio-media-overlay-strong)); }\r
.icn__st-fr-n { position:absolute; display:grid; place-items:center; overflow:hidden; pointer-events:none;\r
  color:var(--studio-muted-foreground, var(--muted-foreground)); font-size:var(--studio-text-body, var(--text-xs, 12px));\r
  font-variant-numeric:tabular-nums; white-space:nowrap; }\r
.icn__st-fr-n[data-side="l"] { top:0; bottom:0; left:0; }\r
.icn__st-fr-n[data-side="r"] { top:0; right:0; bottom:0; }\r
.icn__st-fr-n[data-side="t"] { top:0; right:0; left:0; }\r
.icn__st-fr-n[data-side="b"] { right:0; bottom:0; left:0; }\r
.icn__st-fr-size { position:absolute; top:8px; left:8px; padding:2px 8px; pointer-events:none;\r
  border-radius:var(--studio-radius-control, 8px); background:var(--studio-media-overlay, var(--studio-media-overlay-strong));\r
  color:var(--studio-foreground, var(--foreground)); font-size:var(--studio-text-body, var(--text-xs, 12px));\r
  font-weight:500; font-variant-numeric:tabular-nums; white-space:nowrap; }\r
.icn__st-fr-h, .icn__st-fr-c { position:absolute; padding:0; touch-action:none;\r
  border:1.5px solid var(--studio-window, var(--studio-surface, var(--background)));\r
  background:var(--studio-foreground, var(--foreground)); }\r
.icn__st-fr-h { border-radius:5px; }\r
.icn__st-fr-c { width:14px; height:14px; border-radius:4px; }\r
.icn__st-fr-h:focus-visible, .icn__st-fr-c:focus-visible { outline:2px solid var(--studio-ring, var(--ring)); outline-offset:2px; }\r
.icn__st-fr-h[data-side="l"], .icn__st-fr-h[data-side="r"] { top:50%; width:12px; height:44px; margin-top:-22px; cursor:ew-resize; }\r
.icn__st-fr-h[data-side="t"], .icn__st-fr-h[data-side="b"] { left:50%; width:44px; height:12px; margin-left:-22px; cursor:ns-resize; }\r
.icn__st-fr-h[data-side="l"] { left:-7px; }\r
.icn__st-fr-h[data-side="r"] { right:-7px; }\r
.icn__st-fr-h[data-side="t"] { top:-7px; }\r
.icn__st-fr-h[data-side="b"] { bottom:-7px; }\r
.icn__st-fr-c[data-corner="nw"] { top:-8px; left:-8px; cursor:nwse-resize; }\r
.icn__st-fr-c[data-corner="ne"] { top:-8px; right:-8px; cursor:nesw-resize; }\r
.icn__st-fr-c[data-corner="sw"] { bottom:-8px; left:-8px; cursor:nesw-resize; }\r
.icn__st-fr-c[data-corner="se"] { right:-8px; bottom:-8px; cursor:nwse-resize; }\r
\r
.icn__st-fe-bar { display:flex; flex-direction:column; align-items:center; gap:8px;\r
  color:var(--studio-muted-foreground, var(--muted-foreground)); font-size:var(--studio-text-body, var(--text-sm, 13px)); }\r
/* One uniform 6px gap between EVERY button in the bottom bar: the left\r
   tool group (shape / scale) and the right dock (center / undo / redo /\r
   reset) are a single centred row, so no pair of neighbours gets a\r
   different spacing. */\r
.icn__st-fe-row { display:flex; flex-wrap:nowrap; align-items:center; justify-content:center; gap:6px; width:100%; max-width:100%; }\r
/* Frame trigger buttons copy the studio row-button skin verbatim from\r
   .icn__gpv--studio above \u2014 button surface, icon colour/size and label\r
   typography line for line. The popover is teleported outside that scope,\r
   so these must be re-declared here: without flex the .ratio-shape block\r
   grid takes its own line and the label drops below the icon. */\r
.icn__st-pop--frame .icn__st-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px;\r
  box-sizing:border-box; height:var(--studio-control-height); padding:8px; border:0; border-radius:var(--studio-radius-control);\r
  background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 6%, transparent); color:inherit;\r
  font:inherit; font-size:12px; font-weight:500; line-height:16px; white-space:nowrap; cursor:pointer;\r
  transition:background-color .15s ease; }\r
.icn__st-pop--frame .icn__st-btn:hover:not(:disabled) { background:color-mix(in srgb, var(--ic-text, var(--studio-foreground)) 10%, transparent); }\r
.icn__st-pop--frame .icn__st-btn:disabled { opacity:.5; cursor:not-allowed; }\r
.icn__st-pop--frame .icn__st-btn > svg,\r
.icn__st-pop--frame .icn__st-btn > i { flex:none; }\r
.icn__st-pop--frame .model-face { flex:1; display:flex; align-items:center; gap:8px; min-width:0; }\r
.icn__st-pop--frame .icn__st-fe-row .model-face { flex:none; gap:6px; }\r
.icn__st-pop--frame .model-face > :first-child { margin-left:0; }\r
.icn__st-pop--frame .model-face > svg,\r
.icn__st-pop--frame .model-face > i { flex:none; margin-left:auto; color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop--frame .model-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__st-pop--frame .ratio-shape { flex:none; display:grid; place-items:center; width:18px; height:18px;\r
  color:var(--muted-foreground, var(--ic-soft, var(--studio-muted-foreground))); }\r
.icn__st-pop--frame .ratio-shape > svg { display:block; }\r
.icn__st-fe-tools { display:inline-flex; align-items:center; gap:6px; min-width:0; }\r
.icn__st-fe-tool { position:relative; display:inline-flex; }\r
/* Frame menus opt into the shared .icn__st-pop skin and its pop-title /\r
   model-item / pop-grid / ratio rules; only the anchor, widths and compact\r
   single-line row height (buttons sit inside a 32px toolbar) stay here.\r
   Widths mirror stPopSize(): ratio = 16 + 2*92 = 200px, size = 180px;\r
   hard-coded because the menu is absolute inside a narrow tool where an\r
   intrinsic width collapses. */\r
.icn__st-fe-menu { bottom:calc(100% + 4px); left:0; z-index:10; }\r
.icn__st-pop .icn__st-fe-menu .model-item { height:var(--ic-list-row-h); min-height:var(--ic-list-row-h); padding:0 var(--ic-list-row-pad-x); }\r
.icn__st-fe-menu:has(.pop-grid) { width:200px; max-width:calc(100vw - 32px); }\r
.icn__st-fe-menu:not(:has(.pop-grid)) { width:180px; max-width:calc(100vw - 32px); max-height:220px; overflow-y:auto; }\r
.icn__st-fe-note { margin:0; text-align:center; color:var(--studio-foreground, var(--foreground)); line-height:1.4; }\r
.icn__st-fe-note:empty { display:none; }\r
.icn__st-fe-note.bad { color:var(--destructive, var(--studio-destructive, oklch(0.62 0.19 25))); }\r
.icn__st-fe-dock { display:inline-flex; flex:none; align-items:center; justify-content:flex-end; gap:6px; }\r
`;

// ../../web/canvas/css/infcanvas-nodes.css
var infcanvas_nodes_default = "/* ---- CANVAS NODE DESIGN SYSTEM (canonical) --------------------------------\r\n   Source of truth for EVERY canvas node, node accessory, edge, handle, widget\r\n   and group. Sidebar / floating bars / tabs (already finished) are intentionally\r\n   out of scope.\r\n\r\n   Tokens below are copied verbatim from:\r\n   1) ComfyUI frontend main CSS :root node tokens (dark theme)\r\n      --node-header / --node-border / --node / --node-radius /\r\n      --node-title-font-size / --node-widget-height / --node-widget-radius /\r\n      --node-widget-border-width / --node-widget-gap\r\n   2) Image and Video Studio desktop source (ivstudio-app.css :root) for the\r\n      card/control typography and radii the Studio composer/popup follows.\r\n\r\n   New node UI must consume these variables (never hardcode colours/sizes).\r\n   Scoping on #infcanvas-vueflow keeps them off ComfyUI's own UI.\r\n--------------------------------------------------------------------------- */\r\n#infcanvas-vueflow, .icn__st-pop, .ict-panel {\r\n  /* ComfyUI dark-theme palette (main CSS :root) */\r\n  --color-charcoal-100: #55565e;\r\n  --color-charcoal-200: #494a50;\r\n  --color-charcoal-300: #3c3d42;\r\n  --color-charcoal-400: #313235;\r\n  --color-charcoal-500: #2d2e32;\r\n  --color-charcoal-600: #262729;\r\n  --color-charcoal-700: #202121;\r\n  --color-charcoal-800: #171718;\r\n  --color-charcoal-950: #09090a;\r\n  --color-smoke-100: #f3f3f3;\r\n  --color-smoke-200: #e9e9e9;\r\n  --color-smoke-400: #d9d9d9;\r\n  --color-smoke-500: #c5c5c5;\r\n  --color-smoke-600: #b4b4b4;\r\n  --color-smoke-700: #a0a0a0;\r\n  --color-smoke-800: #8a8a8a;\r\n\r\n  /* Base host palette (ComfyUI main CSS :root, dark). Defined here too so the\r\n     canvas never falls back to raw values when the host sheet changes. */\r\n  --background: var(--color-charcoal-800);\r\n  --foreground: var(--color-white);\r\n  --card: var(--color-charcoal-600);\r\n  --secondary: var(--color-charcoal-600);\r\n  --muted: var(--color-charcoal-300);\r\n  --muted-foreground: var(--color-smoke-800);\r\n  --accent: var(--color-charcoal-400);\r\n  --primary: var(--color-accent);\r\n  --destructive: var(--color-coral-700);\r\n  --border: var(--color-charcoal-200);\r\n  --border-strong: var(--color-charcoal-100);\r\n  --ring: var(--color-smoke-800);\r\n  --input: var(--color-charcoal-400);\r\n  --shadow-color: #0006;\r\n  --color-white: #fff;\r\n  --color-black: #000;\r\n  --color-azure-600: #0b8ce9;\r\n  --color-accent: #F2FF59;   /* canvas theme accent \u2014 inherited from the reference project */\r\n  --color-coral-700: #b33a3a;\r\n  --color-gold-600: #fd9903;\r\n  --color-jade-600: #00cd72;\r\n  --color-green-400: oklch(0.78 0.15 155);\r\n  --color-blue-400: oklch(0.65 0.15 250);\r\n  --color-electric-400: #f0ff41;\r\n  --color-neutral-300: #d4d4d4;\r\n  --color-zinc-500: #71717b;\r\n  --color-ocean-900: #0b2a3a;\r\n  --color-bypass: #6a246a;\r\n  --color-credit: #ddbd31;\r\n  --color-primary-comfy-canvas: #c2bfb9;\r\n  --color-muted-foreground: var(--muted-foreground);\r\n  --spacing: .25rem;\r\n  --text-2xs: 10px;\r\n  --text-xs: .75rem;\r\n  --text-sm: .875rem;\r\n  --text-base: 1rem;\r\n  --text-lg: 1.125rem;\r\n  --text-xl: 1.25rem;\r\n  --text-xs--line-height: calc(1 / .75);\r\n  --text-sm--line-height: calc(1.25 / .875);\r\n  --text-base--line-height: 1.5;\r\n  --text-primary: var(--foreground);\r\n  --fg-color: var(--foreground);\r\n  --radius-sm: .25rem;\r\n  --radius-md: .375rem;\r\n  --radius-lg: .5rem;\r\n  --radius-xl: .75rem;\r\n  --radius-2xl: 1rem;\r\n  --radius-3xl: 1.5rem;\r\n  --font-weight-normal: 400;\r\n  --font-weight-medium: 500;\r\n  --font-weight-semibold: 600;\r\n  --font-weight-bold: 700;\r\n  --font-inter: 'Inter', sans-serif;\r\n  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\r\n\r\n  /* Native node tokens (ComfyUI main CSS :root) */\r\n  --node-foreground: var(--color-smoke-700);\r\n  --node-header: var(--color-charcoal-700);\r\n  --node-border: var(--color-charcoal-100);\r\n  --node-radius: .75rem;              /* 12px */\r\n  --node-title-font-size: .75rem;     /* 12px */\r\n  --node-widget-height: 1.5rem;       /* 24px */\r\n  --node-widget-radius: .375rem;      /* 6px */\r\n  --node-widget-border-width: 0;\r\n  --node-widget-gap: .25rem;          /* 4px */\r\n  --node-header-height: 30px;         /* litegraph dark theme node-header-height */\r\n  --node-card-radius: var(--radius-2xl, 1rem); /* Vue node root rounded-2xl = 16px */\r\n  --node: var(--card, #262729);\r\n  --component-node-background: var(--node);\r\n  --component-node-widget-background: var(--input, var(--accent, #313235));\r\n  --component-node-widget-background-hovered: var(--accent, #313235);\r\n\r\n  /* Native Studio desktop palette (ivstudio-app.css :root) */\r\n  --studio-window: oklch(0.119 0 0);\r\n  --studio-content: oklch(0.14 0 0);\r\n  --studio-surface: oklch(0.196 0 0);\r\n  --studio-card: oklch(0.23 0 0);\r\n  --studio-card-hover: oklch(0.265 0 0);\r\n  --studio-foreground: oklch(0.955 0 0);\r\n  --studio-muted-foreground: oklch(0.76 0 0);\r\n  --studio-secondary: oklch(1 0 0 / 0.06);\r\n  --studio-accent: oklch(1 0 0 / 0.1);\r\n  --studio-border: oklch(1 0 0 / 0.08);\r\n  --studio-border-strong: oklch(1 0 0 / 0.14);\r\n  --studio-ring: oklch(1 0 0 / 0.45);\r\n  --studio-media-overlay: oklch(0 0 0 / 0.55);\r\n  --studio-media-overlay-strong: oklch(0 0 0 / 0.6);\r\n  --studio-radius-panel: 16px;\r\n  --studio-radius-card: 12px;\r\n  --studio-radius-control: 8px;\r\n  --studio-control-height: 32px;\r\n  --studio-shadow-popover: 0 12px 32px oklch(0 0 0 / 0.45);\r\n  /* Floating-bar skin: --radius-xl, --background, 0 2px 16px --shadow-color.\r\n     The node action row and Studio bottom panel carry a 1px popover border;\r\n     the inset top highlight is dropped so the frame stays a single clean edge. */\r\n  --studio-float-bg: var(--background, #171718);\r\n  --studio-float-radius: var(--radius-xl, 12px);\r\n  --studio-float-shadow: 0 2px 16px 0 var(--shadow-color, #0006);\r\n  /* Node-card radial glow (restored from the original Studio/LoRA card):\r\n     a warm highlight in the top-right of card bodies only \u2014 never menus,\r\n     dialogs or toolbars. */\r\n  --studio-node-glow: radial-gradient(ellipse 120% 70% at 100% 0%, oklch(0.87 0.017 65 / 0.12), oklch(0.87 0.017 65 / 0.045) 50%, transparent 100%);\r\n  --studio-font-sans: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;\r\n  --studio-text-ui: 13px;\r\n  --studio-text-body: 14px;\r\n  --studio-text-heading: 16px;\r\n  --studio-text-title: 22px;\r\n\r\n  /* Canvas aliases \u2014 existing node rules consume these; keep one direction:\r\n     canvas alias -> native token, never a raw hex. */\r\n  --ic-node-bg: var(--node);\r\n  --ic-head-bg: var(--node-header);\r\n  --ic-head-h: calc(var(--node-widget-height) + var(--node-widget-gap)); /* 28px */\r\n  --ic-radius: var(--node-radius);\r\n  --ic-text: var(--studio-foreground);\r\n  --ic-soft: var(--studio-muted-foreground);\r\n  --ic-line: var(--studio-border);\r\n  --ic-hover: var(--studio-accent);\r\n  --ic-panel: var(--studio-card);\r\n  --ic-input: var(--studio-surface);\r\n  --ic-ctrl-h: var(--studio-control-height);\r\n  --ic-ctrl-r: var(--studio-radius-control);\r\n  --ic-ctrl-fs: 12px; /* ds-button md: --text-xs */\r\n  /* One metric set for every canvas selection list (Studio popovers, select\r\n     menus, LoRA pickers, tag menus). Two-line model rows keep their 40px. */\r\n  --ic-list-row-h: 34px;\r\n  --ic-list-gap: 2px;\r\n  --ic-list-row-pad-x: 10px;\r\n  --ic-list-row-gap: 8px;\r\n  --icnw-height: var(--node-widget-height);\r\n  --icnw-r: var(--node-widget-radius);\r\n  --icnw-border: var(--node-widget-border-width);\r\n  --icnw-gap: var(--node-widget-gap);\r\n  --icnw-bg: var(--component-node-widget-background);\r\n  --icnw-hover: var(--component-node-widget-background-hovered);\r\n  --icnw-ring: var(--ring, var(--studio-ring));\r\n  --icnw-panel: var(--studio-card);\r\n  --on-primary: var(--studio-window);\r\n  --surface: var(--studio-surface);\r\n  --icnw-r-sm: var(--radius-sm, .25rem);\r\n  --icw-bg: var(--color-charcoal-300);\r\n  --ic-font-sans: var(--font-inter, Inter, Arial, sans-serif);\r\n  --ic-brand: var(--primary, #0b8ce9);\r\n  --ic-danger: var(--destructive, #b33a3a);\r\n  /* Canvas runtime defaults (set dynamically where applicable) */\r\n  --ic-conn-tone: var(--foreground);\r\n  --ic-edge-tone: var(--foreground);\r\n  --ic-empty-size: 120px;\r\n  --ic-group-title-h: 40px;\r\n  --ic-iz: 1;\r\n  --ic-sidebar-width: 300px;\r\n  --ic-console-h: 0px;\r\n  --infcanvas-panel-width: 300px;\r\n  --icnw-ref: var(--studio-card-hover);\r\n  --cols: 2;\r\n  --ic-z-canvas: 20000;\r\n  --ic-z-menu: 2400;\r\n  --ic-z-toast: 2600;\r\n}\r\n\r\n/* Base chassis \u2014 low specificity (:where) so variant classes and Studio keep\r\n   their own rules while every new node inherits the native geometry. */\r\n\r\n/* ---- Node chassis \u2014 every canvas node inherits native geometry from here --- */\r\n:where(#infcanvas-vueflow) .vue-flow__node { font-family: var(--studio-font-sans); }\r\n:where(#infcanvas-vueflow) .icn {\r\n  position: relative;\r\n  border-radius: var(--node-radius);\r\n  background: var(--node-header);\r\n  color: var(--studio-foreground);\r\n  user-select: none;\r\n  filter: drop-shadow(0 9px 7px var(--shadow-color, rgba(0, 0, 0, .4)));\r\n}\r\n:where(#infcanvas-vueflow) .icn.is-selected { box-shadow: 0 0 0 3px var(--foreground, var(--studio-foreground)); }\r\n/* State colour is carried by the NAME and TAG badges, never by the node frame.\r\n   Keep the white selection ring on the card; running/waiting/error outline BOTH\r\n   badges with a 3px ring OUTSIDE the badge (layout and glyphs stay untouched).\r\n   Badge-title nodes have overflow:visible heads so the ring is never clipped. */\r\n:where(#infcanvas-vueflow) .icn.is-running .icn__name,\r\n:where(#infcanvas-vueflow) .icn.is-running .icn__tag-add,\r\n:where(#infcanvas-vueflow) .icn.is-running .icn__tag-chip { box-shadow: 0 0 0 3px var(--primary, var(--studio-foreground)); }\r\n:where(#infcanvas-vueflow) .icn.is-waiting .icn__name,\r\n:where(#infcanvas-vueflow) .icn.is-waiting .icn__tag-add,\r\n:where(#infcanvas-vueflow) .icn.is-waiting .icn__tag-chip { box-shadow: 0 0 0 3px var(--color-gold-600); }\r\n:where(#infcanvas-vueflow) .icn.is-error .icn__name,\r\n:where(#infcanvas-vueflow) .icn.is-error .icn__tag-add,\r\n:where(#infcanvas-vueflow) .icn.is-error .icn__tag-chip { box-shadow: 0 0 0 3px var(--destructive, #B33A3A); }\r\n:where(#infcanvas-vueflow) .icn__head {\r\n  position: relative; z-index: 6; box-sizing: border-box;\r\n  height: var(--ic-head-h, 28px); padding: 0 10px; display: flex; align-items: center;\r\n  border-radius: var(--node-radius) var(--node-radius) 0 0;\r\n  background: var(--node-header); color: var(--studio-foreground);\r\n  overflow: hidden; pointer-events: none;\r\n}\r\n:where(#infcanvas-vueflow) .icn__body {\r\n  position: relative; overflow: hidden;\r\n  background: var(--icn-node-bg);\r\n}\r\n:where(#infcanvas-vueflow) .icn--media .icn__body,\r\n:where(#infcanvas-vueflow) .icn--text .icn__body,\r\n:where(#infcanvas-vueflow) .icn--lora .icn__body { border-radius: 0 0 var(--node-radius) var(--node-radius); }\r\n:where(#infcanvas-vueflow) .icn--badge-title .icn__body { border-radius: var(--node-radius); }\r\n:where(#infcanvas-vueflow) .icn__name {\r\n  display: inline-block; max-width: 100%; box-sizing: border-box;\r\n  padding: 0; border-radius: 0; background: transparent;\r\n  color: var(--studio-foreground); font-size: var(--node-title-font-size); line-height: 1;\r\n  font-weight: var(--font-weight-medium, 500); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;\r\n  user-select: none; pointer-events: auto; cursor: default;\r\n}\r\n/* Generation progress traces OUTSIDE the node frame once, clockwise from the\r\n   top, on the same 3px band as the white selection ring. The SVG overlays the\r\n   card with overflow:visible; CSS geometry keeps the rect hugging any node\r\n   size and radius. pathLength=100 maps dash values to percent. */\r\n:where(#infcanvas-vueflow) .icn__frame-progress {\r\n  position: absolute; inset: 0; z-index: 8; width: 100%; height: 100%;\r\n  pointer-events: none; overflow: visible;\r\n}\r\n:where(#infcanvas-vueflow) .icn__frame-progress rect {\r\n  /* Outside the card, centred on the same 3px band as the selection ring.\r\n     stroke-width 3px at x=-1.5px fills exactly the 0..3px outside the node. */\r\n  x: -1.5px; y: -1.5px; width: calc(100% + 3px); height: calc(100% + 3px);\r\n  rx: calc(var(--node-radius) + 1.5px); ry: calc(var(--node-radius) + 1.5px);\r\n  fill: none; stroke-width: 3px;\r\n}\r\n:where(#infcanvas-vueflow) .icn__frame-progress-fill {\r\n  stroke: var(--ic-gen-progress-color, var(--primary, var(--studio-foreground)));\r\n  stroke-dasharray: 100; stroke-dashoffset: 100; stroke-linecap: round;\r\n  /* Layered bloom: a tight bright core plus two wider halos for a strong glow. */\r\n  filter: drop-shadow(0 0 2px var(--ic-gen-progress-color, var(--primary, var(--studio-foreground))))\r\n          drop-shadow(0 0 6px var(--ic-gen-progress-color, var(--primary, var(--studio-foreground))))\r\n          drop-shadow(0 0 12px var(--ic-gen-progress-color, var(--primary, var(--studio-foreground))));\r\n  transition: stroke-dashoffset .25s ease;\r\n}\r\n:where(#infcanvas-vueflow) .icn__head.is-generating .icn__name { position: relative; z-index: 1; }\r\n\r\n/* ---- Groups \u2014 same native card radius/border; translucent backdrop --------- */\r\n:where(#infcanvas-vueflow) .ic-group {\r\n  border-radius: var(--node-radius);\r\n  border: 1px solid var(--studio-border-strong);\r\n  background: color-mix(in srgb, var(--studio-foreground) 10%, transparent);\r\n  color: color-mix(in srgb, var(--studio-foreground) 82%, transparent);\r\n}\r\n:where(#infcanvas-vueflow) .ic-group.is-selected {\r\n  border-color: color-mix(in srgb, var(--studio-foreground) 85%, transparent);\r\n  outline: 3px solid var(--studio-foreground); outline-offset: 0;\r\n}\r\n\r\n/* ---- Node top toolbar menu (floating action bar above selected node) -------- */\r\n:where(#infcanvas-vueflow) .icn__tools {\r\n  display: flex; align-items: center; gap: 6px;\r\n  height: calc(var(--studio-control-height) + 8px); padding: 4px; box-sizing: border-box;\r\n  border: 1px solid var(--studio-border, var(--border, #494a50));\r\n  border-radius: var(--studio-float-radius);\r\n  background: var(--studio-float-bg);\r\n  box-shadow: var(--studio-float-shadow);\r\n}\r\n/* Button skin (.icn__tool / .icn__tool-icon / hover / danger) is owned by the\r\n   shared bottom-menu rule in infcanvas-vueflow.css \u2014 do not redeclare it here:\r\n   this sheet loads later and used to override gap/transition/hover silently. */\r\n\r\n\r\n";

// ../../web/canvas/css/infcanvas-gallery.css
var infcanvas_gallery_default = `\r
/* The assets panel now mounts ComfyUI's native component structures and class\r
   strings (TabList, SearchInput, MediaAssetFilterBar, MediaAssetCard,\r
   AssetsListItem, VirtualGrid, MediaAssetSelectionBar, MediaLightbox). Every\r
   visual below is therefore owned by the host UnoCSS build. This sheet carries\r
   only the tokens and the layout hooks UnoCSS cannot express for the canvas\r
   drawer (header/footer slots, the flex scroll chain, portal layers). */\r
\r
/* Context menu, lightbox, marquee and the selection bar (inside the sidebar\r
   footer) live outside .xog, so the tokens are declared on every layer. */\r
.xog,\r
.xog-ctx,\r
.xog-selbar,\r
.xog-lb,\r
.xog-marquee {\r
    --xog-fg: var(--text-primary, var(--fg-color, #e8e8e8));\r
    --xog-muted: var(--text-secondary, color-mix(in srgb, var(--fg-color, #e8e8e8) 62%, transparent));\r
    --xog-line: var(--interface-stroke, color-mix(in srgb, var(--fg-color, #e8e8e8) 18%, transparent));\r
    --xog-surface: var(--secondary-background, var(--comfy-input-bg, rgba(127, 127, 127, 0.14)));\r
    --xog-surface-hover: var(--secondary-background-hover, rgba(127, 127, 127, 0.22));\r
    --xog-accent: var(--border-default, var(--p-primary-color, #4a9eff));\r
}\r
\r
/* [hidden] must beat the host display utilities (flex / inline-flex / grid)\r
   mounted on the same element by the native class strings. */\r
.xog [hidden],\r
.xog-ctx[hidden],\r
.xog-lb[hidden],\r
.xog-marquee[hidden],\r
.xog-selbar[hidden],\r
.xog-lb-nav[hidden],\r
.xog-lb-delete[hidden] {\r
    display: none !important;\r
}\r
\r
/* ---- sidebar host + slots ---------------------------------------------\r
   #infcanvas-panel-body is the .xog host; the header slot (#header) sits in\r
   the header wrapper above it, the footer slot (#footer) after it. */\r
.xog {\r
    display: flex;\r
    flex-direction: column;\r
    gap: 0;\r
    padding: 0;\r
    box-sizing: border-box;\r
    color: var(--xog-fg);\r
    font-family: inherit;\r
}\r
.xog-header { flex: none; }\r
.xog-footer {\r
    position: relative;\r
    flex: none;\r
    height: 0;\r
    z-index: 30;\r
}\r
.xog-view {\r
    display: flex;\r
    flex-direction: column;\r
    flex: 1 1 auto;\r
    min-height: 0;\r
}\r
.xog-view > .xog-skeleton,\r
.xog-view > .xog-empty-wrap {\r
    flex: 1 1 auto;\r
    min-height: 0;\r
    overflow-y: auto;\r
}\r
.xog-skeleton { align-content: start; }\r
.xog-view > .xog-stage {\r
    display: flex;\r
    flex-direction: column;\r
    flex: 1 1 auto;\r
    min-height: 0;\r
    height: auto;\r
}\r
.xog-stage > .xog-scroller {\r
    flex: 1 1 auto;\r
    min-height: 0;\r
    height: auto;\r
}\r
.xog-scroller > .xog-scroll {\r
    flex: 1 1 auto;\r
    min-height: 0;\r
    height: auto;\r
}\r
.xog-sentinel { height: 1px; }\r
\r
/* ---- header slot: tab strip + filter bar ------------------------------- */\r
.xog-srctabs { min-width: 0; }\r
/* mode:media replaces the two source tabs with one folder chip. A block-level\r
   label is required for text-overflow: ellipsis to clip a long Windows path. */\r
.xog-media-path {\r
    max-width: 100%;\r
    min-width: 0;\r
    overflow: hidden;\r
}\r
.xog-media-label {\r
    display: block;\r
    min-width: 0;\r
    overflow: hidden;\r
    text-overflow: ellipsis;\r
    white-space: nowrap;\r
}\r
.xog-searchbox { box-sizing: border-box; }\r
.xog-search-clear { box-sizing: border-box; }\r
.xog-viewwrap { flex: none; }\r
/* Popover.vue: sideOffset 5 + arrow height 5 -> bubble 10px below trigger. */\r
.xog-menu {\r
    position: absolute;\r
    top: calc(100% + 10px);\r
    inset-inline-end: 0;\r
    z-index: 20;\r
    display: flex;\r
    flex-direction: column;\r
    box-sizing: border-box;\r
}\r
.xog-menu-arrow {\r
    position: absolute;\r
    top: -5px;\r
    right: 11px;\r
    transform: rotate(180deg);\r
    pointer-events: none;\r
}\r
\r
/* ---- card / list hooks ------------------------------------------------- */\r
.xog-card {\r
    min-width: 0;\r
    box-sizing: border-box;\r
    text-align: start;\r
}\r
/* MediaAssetCard meta line: keep it on one line so the right-aligned time\r
   never pushes "FORMAT size" into a two-line wrap on narrow grid tiles. */\r
.xog-sub {\r
    min-width: 0;\r
    white-space: nowrap;\r
    overflow: hidden;\r
}\r
.xog-sub > span {\r
    min-width: 0;\r
    overflow: hidden;\r
    text-overflow: ellipsis;\r
    white-space: nowrap;\r
}\r
/* AssetsListItem's hover-only actions slot: keep it in flow (so the timestamp\r
   never jumps) and reveal it on row hover / focus. */\r
.xog-row:hover .xog-row-actions,\r
.xog-row:focus-within .xog-row-actions {\r
    opacity: 1;\r
    pointer-events: auto;\r
}\r
\r
/* ---- empty state ------------------------------------------------------- */\r
/* NoResultsPlaceholder's <h3> carries only color: it keeps the UA heading\r
   metrics (1.17em bold) exactly like the native panel. */\r
\r
/* ---- selection bar (in #footer) --------------------------------------- */\r
/* MediaAssetSelectionBar.vue: relative mx-2 wrapper, the bar floats bottom-6\r
   centred with max-w-78. Its native classes carry the rest. The standalone\r
   fallback mount appends the wrapper to <body>, where it pins to the viewport\r
   bottom-right corner just like the canvas shell's footer slot. */\r
/* The bar is inverted (bg-foreground / text-background): white bar, dark ink.\r
   The icon buttons get text-background from their native class, but the count\r
   span (NATIVE_SELCOUNT) carries no colour class and inherits the panel's\r
   --xog-fg fallback (#e8e8e8), so "\u5DF2\u9009\u62E9\u8D44\u4EA7\uFF1AN" renders near-white on the\r
   white bar. Pin the label to the same inverted ink the buttons already use. */\r
.xog-selbar .xog-selcount {\r
    color: var(--background, var(--color-charcoal-950, #09090a));\r
}\r
.xog-selbar-fixed {\r
    position: fixed;\r
    right: 0;\r
    bottom: 0;\r
    left: 0;\r
    z-index: 1000;\r
}\r
\r
/* ---- context menu ------------------------------------------------------ */\r
.xog-ctx {\r
    position: fixed;\r
    z-index: 10050;\r
    display: flex;\r
    flex-direction: column;\r
    max-width: 320px;\r
    box-sizing: border-box;\r
}\r
.xog-ctx-sep { flex: none; }\r
\r
/* ---- marquee (teleported to <body>) ----------------------------------- */\r
.xog-marquee {\r
    position: fixed;\r
    z-index: 9999;\r
    pointer-events: none;\r
    border: 1px solid var(--primary-background, var(--xog-accent));\r
    background: color-mix(in srgb, var(--primary-background, var(--xog-accent)) 20%, transparent);\r
}\r
\r
/* ---- lightbox ---------------------------------------------------------- */\r
/* Root classes are MediaLightbox.vue's own: fixed inset-0 flex items-center\r
   justify-center bg-black/90 outline-none. The canvas keeps its generation\r
   info column as a right-hand aside beside the native stage. */\r
.xog-lb {\r
    z-index: 10000;\r
    color: var(--xog-fg);\r
    font-family: inherit;\r
}\r
.xog-lb-main {\r
    display: flex;\r
    width: 100vw;\r
    height: 100vh;\r
    min-width: 0;\r
    min-height: 0;\r
}\r
.xog-lb-stage {\r
    position: relative;\r
    display: flex;\r
    flex: 1 1 0;\r
    align-items: center;\r
    justify-content: center;\r
    min-width: 0;\r
    min-height: 0;\r
}\r
.xog-lb-body {\r
    max-width: 100%;\r
    max-height: 100%;\r
    min-width: 0;\r
    min-height: 0;\r
}\r
/* Media sits inside the stage (viewport minus the 360px info column). The\r
   native 90vw cap can be wider than that stage, so cap against both the\r
   viewport and the remaining stage width, and keep it inside 86vh. */\r
.xog-lb-body img,\r
.xog-lb-body video {\r
    display: block;\r
    width: auto;\r
    height: auto;\r
    max-width: min(90vw, max(120px, calc(100vw - 440px)));\r
    max-height: 86vh;\r
    object-fit: contain;\r
}\r
.xog-lb-body audio { width: 100%; }\r
.xog-lb-face {\r
    display: flex;\r
    flex-direction: column;\r
    align-items: center;\r
    gap: 8px;\r
    padding: 48px;\r
    color: var(--xog-fg);\r
    font-size: var(--text-sm, 14px);\r
}\r
.xog-lb-info {\r
    display: flex;\r
    flex-direction: column;\r
    flex: 0 0 360px;\r
    width: 360px;\r
    min-height: 0;\r
    border-left: 1px solid var(--xog-line);\r
    background: var(--comfy-menu-bg, var(--dialog-surface, #171718));\r
    color: var(--xog-fg);\r
    overflow: hidden;\r
}\r
.xog-lb-info-head {\r
    display: flex;\r
    align-items: flex-start;\r
    justify-content: space-between;\r
    gap: 8px;\r
    padding: 16px;\r
    border-bottom: 1px solid var(--xog-line);\r
}\r
.xog-lb-info-titles {\r
    display: flex;\r
    flex-direction: column;\r
    gap: 4px;\r
    min-width: 0;\r
}\r
.xog-lb-name { min-width: 0; }\r
.xog-lb-actions {\r
    display: flex;\r
    flex: none;\r
    gap: 8px;\r
}\r
.xog-lb-info-body {\r
    display: flex;\r
    flex-direction: column;\r
    flex: 1 1 auto;\r
    min-height: 0;\r
    padding: 16px;\r
    overflow-y: auto;\r
    scrollbar-width: thin;\r
    scrollbar-color: var(--muted, var(--xog-muted)) transparent;\r
}\r
.xog-lb-prompts {\r
    display: flex;\r
    flex: 0 0 auto;\r
    flex-direction: column;\r
    gap: 6px;\r
    min-width: 0;\r
}\r
.xog-lb-prompts + .xog-lb-badges { margin-top: 10px; }\r
.xog-lb-prompts-head {\r
    display: flex;\r
    align-items: center;\r
    justify-content: space-between;\r
    gap: 8px;\r
    margin-bottom: 4px;\r
}\r
.xog-lb-prompts-title { color: var(--xog-muted); }\r
.xog-lb-prompt {\r
    display: flex;\r
    flex-direction: column;\r
    gap: 6px;\r
    padding: 7px 8px;\r
    border: 1px solid var(--xog-line);\r
    border-radius: 6px;\r
    background: var(--xog-surface-hover, transparent);\r
    color: var(--xog-fg);\r
}\r
.xog-lb-prompt-text {\r
    white-space: pre-wrap;\r
    overflow-wrap: anywhere;\r
}\r
.xog-lb-badges {\r
    display: flex;\r
    flex-direction: column;\r
    flex-wrap: nowrap;\r
    flex: none;\r
    gap: 6px;\r
    width: 100%;\r
}\r
.xog-lb-badge {\r
    display: flex;\r
    align-items: baseline;\r
    gap: 4px;\r
    width: 100%;\r
    min-width: 0;\r
    padding: 5px 8px;\r
    border: 1px solid var(--xog-line);\r
    border-radius: 6px;\r
    background: var(--xog-surface-hover, rgba(127, 127, 127, 0.1));\r
    box-sizing: border-box;\r
}\r
.xog-lb-badge-tag {\r
    flex: 0 0 auto;\r
    min-width: 46px;\r
    color: var(--xog-muted);\r
    white-space: nowrap;\r
}\r
.xog-lb-badge-val {\r
    flex: 1 1 auto;\r
    min-width: 0;\r
    color: var(--xog-fg);\r
    white-space: nowrap;\r
    overflow: hidden;\r
    text-overflow: ellipsis;\r
}\r
.xog-lb-badge-val.xog-lb-badge-lora {\r
    display: flex;\r
    align-items: baseline;\r
    gap: 6px;\r
    text-overflow: clip;\r
}\r
.xog-lb-badge-name {\r
    flex: 1 1 auto;\r
    min-width: 0;\r
    white-space: nowrap;\r
    overflow: hidden;\r
    text-overflow: ellipsis;\r
}\r
.xog-lb-badge-weight {\r
    flex: 0 0 auto;\r
    margin-left: auto;\r
    color: var(--xog-muted);\r
    white-space: nowrap;\r
}\r
/* LoRA sidecar chips: trigger words + tags wrap as small rounded pills. */\r
.xog-lora-triggers {\r
    display: flex;\r
    flex-wrap: wrap;\r
    gap: 5px;\r
    min-width: 0;\r
}\r
.xog-lora-trigger,\r
.xog-lora-tag {\r
    display: inline-flex;\r
    align-items: center;\r
    max-width: 100%;\r
    padding: 2px 8px;\r
    border: 1px solid var(--xog-line);\r
    border-radius: 9999px;\r
    background: var(--xog-surface-hover, rgba(127, 127, 127, 0.1));\r
    color: var(--xog-fg);\r
    font-size: var(--text-xs, 12px);\r
    line-height: 18px;\r
    overflow-wrap: anywhere;\r
    white-space: normal;\r
}\r
.xog-lora-trigger { color: var(--xog-accent, var(--comfy-accent, var(--xog-fg))); }\r
.xog-lb-info-empty { color: var(--xog-muted); }\r
/* Lightbox info column scrollbar: same thin recipe as the native\r
   .scrollbar-custom utility used by the sidebar body. */\r
.xog-lb ::-webkit-scrollbar { background-color: transparent; width: 10px; height: 10px; }\r
.xog-lb ::-webkit-scrollbar-track { background: transparent; }\r
.xog-lb ::-webkit-scrollbar-thumb {\r
    background: var(--muted, var(--xog-muted));\r
    border: 2px solid transparent;\r
    border-radius: 9999px;\r
}\r
.xog-lb ::-webkit-scrollbar-corner { background: transparent; }\r
`;

// ../../web/canvas/css/infcanvas-tools.css
var infcanvas_tools_default = `\r
/* ---- dialog design tokens ------------------------------------------------\r
   Single source for every .ict-* dimension: component rules below consume\r
   these tokens (or the Studio palette scoped in infcanvas-nodes.css), so the\r
   dialog chrome is driven by CSS, never by inline styles or magic numbers. */\r
.ict-mask, .ict-panel {\r
  --ict-sp-2:2px; --ict-sp-3:3px; --ict-sp-4:4px; --ict-sp-5:5px; --ict-sp-6:6px;\r
  --ict-sp-8:8px; --ict-sp-9:9px; --ict-sp-10:10px; --ict-sp-11:11px;\r
  --ict-sp-12:12px; --ict-sp-14:14px; --ict-sp-16:16px;\r
  --ict-r-2:2px; --ict-r-4:4px; --ict-r-5:5px; --ict-r-6:6px; --ict-r-pill:999px;\r
  --ict-r:var(--studio-radius-control, 8px);\r
  --ict-r-card:var(--studio-radius-card, 12px);\r
  --ict-hairline:1px; --ict-line:2px; --ict-ring:3px;\r
  --ict-pad-x:16px; --ict-pad-y:14px; --ict-mask-pad:24px;\r
  --ict-panel-h:calc(100vh - 48px);\r
  --ict-w-sm:440px; --ict-w-md:560px; --ict-w-lg:760px; --ict-w-xl:860px; --ict-w-2xl:880px;\r
  --ict-w-crop:500px;\r
  --ict-panel-w:var(--ict-w-lg);\r
  --ict-ctrl-h:var(--studio-control-height, 32px);\r
  --ict-icon:calc(var(--spacing, 4px) * 4);\r
  --ict-field-w:calc(var(--ict-ctrl-h) * 3.75);\r
  --ict-time-w:calc(var(--ict-ctrl-h) * 2.75);\r
  --ict-num-w:auto;\r
  --ict-slider-track:2px; --ict-slider-thumb:14px;\r
  --ict-slider-label-w:74px; --ict-slider-val-w:calc(var(--ict-ctrl-h) * 1.75);\r
  --ict-spinner:28px;\r
  --ict-progress-w:320px; --ict-progress-h:112px;\r
  --ict-crop-handle:9px; --ict-crop-handle-off:-5px; --ict-crop-dim:9999px;\r
  --ict-preview-h:300px;\r
  --ict-preview-sq:480px;\r
  --ict-side-w:280px;\r
  --ict-w-split:calc(var(--ict-preview-sq) + var(--ict-sp-14) + var(--ict-side-w) + var(--ict-pad-x) * 2);\r
  --ict-clip-wave-h:120px;\r
  --ict-track-h:56px; --ict-clip-track-h:34px;\r
  --ict-tl-grip-w:14px; --ict-tl-grip-h:34px;\r
  --ict-strip-gap:2px;\r
  --ict-ruler-h:16px; --ict-caption-h:14px;\r
  --ict-hit-pad:7px;\r
  --ict-grid-col:180px;\r
  --ict-preset-icon:30px; --ict-check-size:24px;\r
  --ict-speed-value-size:calc(var(--studio-text-body, 14px) * 2);\r
  --ict-sep-h:20px; --ict-lut-label-w:40px;\r
  --ict-danger:var(--destructive, #b33a3a);\r
  --ict-danger-soft:color-mix(in srgb, var(--ict-danger) 16%, transparent);\r
}\r
.ict-mask { position:fixed; inset:0; z-index:9999; display:flex; align-items:center;\r
  justify-content:center; padding:var(--ict-mask-pad); box-sizing:border-box;\r
  background:color-mix(in srgb, var(--color-black) 66%, transparent); }\r
.ict-panel { display:flex; flex-direction:column; max-width:100%; max-height:var(--ict-panel-h);\r
  width:var(--ict-w, var(--ict-panel-w));\r
  box-sizing:border-box;\r
  /* Panel surface = the Studio card itself (same hairline / radius / card\r
     colour as .ict-card); no extra floating-bar frame around the dialog. */\r
  border:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08));\r
  border-radius:var(--studio-radius-card, 12px);\r
  background:var(--studio-card, #1d1d1d); color:var(--studio-foreground, #ffffff);\r
  box-shadow:0 12px 32px oklch(0 0 0 / .45);\r
  font-size:var(--studio-text-body, 14px); overflow:hidden; }\r
.ict-panel--sm { --ict-w:var(--ict-w-sm); }\r
.ict-panel--md { --ict-w:var(--ict-w-md); }\r
.ict-panel--lg { --ict-w:var(--ict-w-lg); }\r
.ict-panel--xl { --ict-w:var(--ict-w-xl); }\r
.ict-panel--split { --ict-w:var(--ict-w-split); }\r
.ict-panel--crop { --ict-w:var(--ict-w-crop); }\r
.ict-panel--2xl { --ict-w:var(--ict-w-2xl); }\r
.ict-btn svg, .ict-btn i, .ict-num > button svg, .ict-num > button i { flex:0 0 auto; }\r
.ict-body { position:relative; flex:1 1 auto; min-height:0; overflow:auto; padding:var(--ict-pad-y) var(--ict-pad-x); }\r
/* Actions share the last content row (bottom-right inside the card): no own\r
   bar, no new line, no divider. */\r
.ict-foot { position:absolute; right:var(--ict-pad-x); bottom:var(--ict-pad-y); display:flex; align-items:center;\r
  justify-content:flex-end; gap:var(--ict-sp-10); box-sizing:border-box; }\r
/* Dense content reaches the bottom-right corner: drop below the content\r
   as a normal row instead of overlapping it. */\r
.ict-foot.is-clear { position:static; margin-top:var(--ict-sp-10); }\r
.ict-status { flex:1; min-width:0; color:var(--studio-muted-foreground, #8a8a8a); font-size:var(--studio-text-ui, 12px);\r
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.ict-actions { display:flex; gap:var(--ict-sp-8); }\r
/* Studio ds-button md: control height / 8px radius / 6% surface, 10% on\r
   hover; the dialog footer keeps the lg (+8px) height with the inverted-white\r
   primary. */\r
.ict-btn { display:inline-flex; align-items:center; justify-content:center; gap:var(--ict-sp-8);\r
  height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10); box-sizing:border-box; border:0; border-radius:var(--ict-r);\r
  background:var(--studio-secondary, #262729); color:var(--studio-foreground, #ffffff);\r
  font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); font-weight:var(--font-weight-medium, 500); line-height:1; white-space:nowrap;\r
  cursor:pointer; transition:background-color .12s ease, color .12s ease; }\r
.ict-btn:hover:not(:disabled) { background:var(--studio-accent, #313235); }\r
.ict-btn:focus-visible { outline:none; box-shadow:0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-btn:disabled { opacity:.5; cursor:not-allowed; }\r
.ict-btn svg, .ict-btn i { display:block; width:var(--ict-icon, 16px); height:var(--ict-icon, 16px); }\r
.ict-btn--primary { background:var(--studio-foreground, #ffffff); color:var(--studio-window, #09090a); }\r
.ict-btn--primary:hover:not(:disabled) { background:color-mix(in oklch, var(--studio-foreground, #f2f4f8) 88%, var(--studio-card-hover, #434343)); }\r
.ict-btn.is-active { background:var(--studio-accent, #313235); color:var(--studio-foreground, #ffffff); }\r
/* Dialog footer = Studio .go dock: +8px tall, textonly secondary cancel +\r
   inverted-white primary action. */\r
.ict-actions .ict-btn { height:var(--ict-ctrl-h); padding:0 var(--ict-sp-12); border-radius:var(--ict-r);\r
  background:transparent; color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-actions .ict-btn:hover:not(:disabled) { background:var(--studio-accent, #313235); }\r
.ict-actions .ict-btn--primary { background:var(--studio-foreground, #ffffff); color:var(--studio-window, #09090a); }\r
.ict-actions .ict-btn--primary:hover:not(:disabled) { background:color-mix(in oklch, var(--studio-foreground, #f2f4f8) 88%, var(--studio-card-hover, #434343)); color:var(--studio-window, #09090a); }\r
/* Body copy = Studio text-ui / muted-foreground. */\r
.ict-hint { margin:var(--ict-sp-8) 0 0; color:var(--studio-muted-foreground, #8a8a8a); font-size:var(--studio-text-ui, var(--text-xs, 12px)); line-height:var(--text-base--line-height, 1.5); }\r
.ict-row { display:flex; align-items:center; gap:var(--ict-sp-8); flex-wrap:wrap; }\r
.ict-summary { margin:0; font-size:var(--studio-text-ui, var(--text-xs, 12px)); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-chips { display:flex; flex-wrap:wrap; gap:var(--ict-sp-4); }\r
/* Chip = same box as the controls (control height / 8px radius / 6% surface /\r
   text-ui) so chip rows and button rows read as one system; active = 10%\r
   surface + hairline ring. */\r
.ict-chip { display:inline-flex; align-items:center; justify-content:center; height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10);\r
  box-sizing:border-box; border:0; border-radius:var(--ict-r); background:var(--studio-secondary, #262729);\r
  color:var(--studio-foreground, #ffffff); font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); font-weight:var(--font-weight-normal, 400); line-height:1;\r
  cursor:pointer; transition:background-color .12s ease, color .12s ease, box-shadow .12s ease; }\r
.ict-chip:hover:not(:disabled) { background:var(--studio-accent, #313235); }\r
.ict-chip.is-active { background:var(--studio-accent, #313235);\r
  box-shadow:inset 0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
/* Crop ratio chips: equal-width grid so \u539F\u56FE / 16:9 / 21:9 etc. all align. */\r
.ict-ratios { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:var(--ict-sp-6); }\r
.ict-ratio { min-width:0; padding:0 var(--ict-sp-4); text-align:center; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
/* Studio control input: control height / 8px radius / 6% surface / text-ui. */\r
.ict-input { height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10); box-sizing:border-box; border:0;\r
  border-radius:var(--ict-r); background:var(--studio-secondary, #262729);\r
  color:var(--studio-foreground, #ffffff);\r
  font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); line-height:1; }\r
.ict-input:focus { outline:none; box-shadow:0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
/* Number field = Studio stepper (control height / 8px radius / 6% surface):\r
   square xB1 buttons (muted icon, accent hover), tabular value input. */\r
.ict-num { flex:0 0 auto; display:flex; overflow:hidden; height:var(--ict-ctrl-h); box-sizing:border-box;\r
  width:var(--ict-num-w); min-width:calc(var(--studio-control-height, 32px) * 3.75);\r
  border-radius:var(--ict-r); background:var(--studio-secondary, #262729);\r
  color:var(--studio-foreground, #ffffff); font-size:var(--studio-text-ui, var(--text-xs, 12px)); }\r
.ict-num > button { flex:0 0 auto; width:var(--ict-ctrl-h); height:var(--ict-ctrl-h); display:inline-flex;\r
  align-items:center; justify-content:center; padding:0; border:0; border-radius:0;\r
  background:transparent; color:var(--studio-muted-foreground, #8a8a8a); cursor:pointer;\r
  transition:background-color .12s ease, color .12s ease; }\r
.ict-num > button:hover:not(:disabled) { background:var(--studio-accent, #313235); color:var(--studio-foreground, #ffffff); }\r
.ict-num > button:disabled { opacity:.3; cursor:not-allowed; }\r
.ict-num > button svg, .ict-num > button i { display:block; width:var(--ict-icon, 16px); height:var(--ict-icon, 16px); }\r
.ict-num > .ict-num-cell { position:relative; flex:1 1 auto; min-width:0;\r
  margin:var(--ict-hairline) 0; padding:var(--ict-sp-8) 0; }\r
.ict-num > .ict-num-cell > input { position:absolute; inset:0; width:100%; height:100%;\r
  margin:0; padding:0 4px; box-sizing:border-box; border:0; background:transparent;\r
  color:inherit; text-align:left; font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); line-height:1;\r
  font-variant-numeric:tabular-nums; text-overflow:ellipsis; outline:none; }\r
.ict-num > .ict-num-cell > input::-webkit-outer-spin-button,\r
.ict-num > .ict-num-cell > input::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }\r
.ict-num > .ict-num-cell > input[type=number] { -moz-appearance:textfield; }\r
.ict-num > .ict-num-cell > input:focus { box-shadow:none; outline:none; }\r
.ict-num > .ict-num-cell > .ict-num-swipe { position:absolute; inset:0; z-index:1;\r
  cursor:ew-resize; touch-action:pan-y; }\r
.ict-num.is-editing > .ict-num-cell > .ict-num-swipe { display:none; }\r
/* Widget row: slider + number field side by side, exactly like InputSlider.vue\r
   (Slider w-20 + FormNumberField w-32, flex items-center gap-2). */\r
.ict-slider-field { display:flex; align-items:center; gap:var(--ict-sp-8); }\r
.ict-slider-field input[type=range] { flex:1 1 auto; min-width:0; }\r
.ict-slider-field .ict-input { flex:0 0 auto; width:var(--ict-field-w); }\r
.ict-slider-field .ict-num { width:var(--ict-field-w); }\r
/* ComfyUI ui/slider: pill track (muted-foreground/20), foreground fill +\r
   round thumb. --ict-p is painted from the current value. */\r
.ict-body input[type=range] { -webkit-appearance:none; appearance:none; width:100%;\r
  height:var(--ict-slider-thumb); margin:0; background:transparent; cursor:pointer; }\r
.ict-body input[type=range]::-webkit-slider-runnable-track { height:var(--ict-slider-track); border-radius:var(--ict-r-pill);\r
  background:linear-gradient(to right, var(--studio-foreground, #8a8a8a) 0 var(--ict-p, 0%),\r
    color-mix(in srgb, var(--studio-muted-foreground, #b1b1b1) 20%, transparent) var(--ict-p, 0%) 100%); }\r
.ict-body input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:var(--ict-slider-thumb); height:var(--ict-slider-thumb);\r
  margin-top:calc((var(--ict-slider-track) - var(--ict-slider-thumb)) / 2); border:0; border-radius:50%; background:var(--studio-foreground, #8a8a8a);\r
  box-shadow:0 1px 2px color-mix(in srgb, var(--color-black) 35%, transparent); }\r
.ict-body input[type=range]:focus-visible { outline:none; }\r
.ict-body input[type=range]:focus-visible::-webkit-slider-thumb { box-shadow:0 0 0 calc(var(--ict-hairline) * 2) var(--studio-ring, color-mix(in srgb, var(--color-white) 22%, transparent)); }\r
.ict-body input[type=range]::-moz-range-track { height:var(--ict-slider-track); border-radius:var(--ict-r-pill); background:color-mix(in srgb, var(--studio-muted-foreground, #b1b1b1) 20%, transparent); }\r
.ict-body input[type=range]::-moz-range-progress { height:var(--ict-slider-track); border-radius:var(--ict-r-pill); background:var(--studio-foreground, #8a8a8a); }\r
.ict-body input[type=range]::-moz-range-thumb { width:var(--ict-slider-thumb); height:var(--ict-slider-thumb); border:0; border-radius:50%;\r
  background:var(--studio-foreground, #8a8a8a); }\r
.ict-split { display:grid; grid-template-columns:var(--ict-preview-sq) var(--ict-side-w); gap:var(--ict-sp-14); align-items:start; }\r
/* Media preview = Studio card shelf (fixed height, card face, hairline border,\r
   8px inner padding). JS measures the content box so the crop / grid stage\r
   fits inside the padding instead of touching the rounded frame. */\r
.ict-preview { display:flex; align-items:center; justify-content:center; box-sizing:border-box;\r
  width:var(--ict-preview-sq); height:var(--ict-preview-sq); aspect-ratio:1/1; flex:0 0 auto; padding:var(--ict-sp-8);\r
  border:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08));\r
  border-radius:var(--ict-r-card); background:var(--studio-card, #1d1d1d); overflow:hidden; }\r
.ict-preview img { display:block; max-width:100%; max-height:100%; object-fit:contain; }\r
.ict-preview canvas { display:block; width:100%; height:100%; object-fit:contain; }\r
.ict-side { display:flex; flex-direction:column; gap:var(--ict-sp-10); min-width:0; }\r
.ict-crop-stage { position:relative; display:inline-block; line-height:0; max-width:100%; max-height:100%;\r
  background:var(--color-black); user-select:none; touch-action:none; overflow:hidden; }\r
.ict-crop-stage img { display:block; max-width:100%; pointer-events:none; }\r
.ict-crop-frame { position:absolute; box-sizing:border-box; border:var(--ict-hairline) solid var(--color-white);\r
  box-shadow:0 0 0 var(--ict-crop-dim) color-mix(in srgb, var(--color-black) 55%, transparent); cursor:move; }\r
.ict-crop-frame::before { content:""; position:absolute; inset:0; pointer-events:none;\r
  background:linear-gradient(to right, transparent 33.2%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 33.2%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 33.5%, transparent 33.5%, transparent 66.4%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 66.4%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 66.7%, transparent 66.7%),\r
             linear-gradient(to bottom, transparent 33.2%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 33.2%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 33.5%, transparent 33.5%, transparent 66.4%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 66.4%, color-mix(in srgb, var(--color-white, #fff) 35%, transparent) 66.7%, transparent 66.7%); }\r
.ict-handle { position:absolute; box-sizing:border-box; width:var(--ict-crop-handle); height:var(--ict-crop-handle);\r
  border:var(--ict-hairline) solid color-mix(in srgb, var(--color-black) 55%, transparent); border-radius:var(--ict-r-2);\r
  background:var(--studio-foreground, #ffffff);\r
  box-shadow:0 1px 3px color-mix(in srgb, var(--color-black) 45%, transparent); }\r
.ict-h-nw { left:var(--ict-crop-handle-off); top:var(--ict-crop-handle-off); cursor:nwse-resize; } .ict-h-n { left:calc(50% + var(--ict-crop-handle-off)); top:var(--ict-crop-handle-off); cursor:ns-resize; }\r
.ict-h-ne { right:var(--ict-crop-handle-off); top:var(--ict-crop-handle-off); cursor:nesw-resize; } .ict-h-e { right:var(--ict-crop-handle-off); top:calc(50% + var(--ict-crop-handle-off)); cursor:ew-resize; }\r
.ict-h-se { right:var(--ict-crop-handle-off); bottom:var(--ict-crop-handle-off); cursor:nwse-resize; } .ict-h-s { left:calc(50% + var(--ict-crop-handle-off)); bottom:var(--ict-crop-handle-off); cursor:ns-resize; }\r
.ict-h-sw { left:var(--ict-crop-handle-off); bottom:var(--ict-crop-handle-off); cursor:nesw-resize; } .ict-h-w { left:var(--ict-crop-handle-off); top:calc(50% + var(--ict-crop-handle-off)); cursor:ew-resize; }\r
.ict-grid-overlay { position:absolute; inset:0; pointer-events:none; }\r
.ict-cell { position:absolute; box-sizing:border-box; border:var(--ict-hairline) dashed color-mix(in srgb, var(--color-white) 70%, transparent);\r
  color:var(--foreground, #fff); font-size:var(--text-xs, 12px); line-height:1; padding:var(--ict-sp-3); text-shadow:0 1px 3px var(--color-black, #000); }\r
.ict-4 { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:var(--ict-sp-8); }\r
.ict-4 label { display:flex; flex-direction:column; align-items:stretch; gap:var(--ict-sp-4);\r
  font-size:var(--studio-text-ui, var(--text-xs, 12px)); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-4 .ict-num, .ict-4 .ict-input { width:100%; min-width:0; }\r
.ict-adjust { display:grid; grid-template-columns:var(--ict-preview-sq) var(--ict-side-w); gap:var(--ict-sp-14); align-items:start; }\r
.ict-sliders { display:flex; flex-direction:column; gap:var(--ict-sp-8); }\r
.ict-slider { display:grid; grid-template-columns:var(--ict-slider-label-w) minmax(0,1fr) var(--ict-slider-val-w); align-items:center; gap:var(--ict-sp-8);\r
  font-size:var(--studio-text-ui, var(--text-xs, 12px)); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-slider > span { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.ict-slider output { display:inline-flex; align-items:center; justify-content:flex-end; box-sizing:border-box;\r
  height:var(--ict-ctrl-h); padding:0 var(--ict-sp-8); border-radius:var(--ict-r);\r
  background:var(--studio-secondary, #262729);\r
  font-variant-numeric:tabular-nums; color:var(--studio-foreground, #ffffff); }\r
.ict-slider output.is-changed { color:var(--studio-foreground, #ffffff); }\r
/* ---- backend readiness / progress ------- */\r
.ict-warn { margin:var(--ict-sp-10) var(--ict-pad-x) 0; padding:var(--ict-sp-9) var(--ict-sp-11); border-radius:var(--ict-r-card); font-size:var(--studio-text-ui, 12px); line-height:1.6;\r
  border:var(--ict-hairline) solid var(--ict-danger); background:var(--ict-danger-soft);\r
  color:var(--ict-danger); }\r
.ict-warn[hidden] { display:none; }\r
.ict-warn strong { font-weight:var(--font-weight-bold, 700); }\r
.ict-status.is-error { color:var(--ict-danger); }\r
.ict-progress { min-width:var(--ict-progress-w); min-height:var(--ict-progress-h); display:flex; flex-direction:column;\r
  align-items:center; justify-content:center; gap:var(--ict-sp-14); }\r
.ict-spinner { width:var(--ict-spinner); height:var(--ict-spinner); box-sizing:border-box; border-radius:50%;\r
  border:var(--ict-ring) solid color-mix(in srgb, var(--color-white) 18%, transparent); border-top-color:var(--studio-foreground, #f2f2f2);\r
  animation:ict-spin .8s linear infinite; }\r
@keyframes ict-spin { to { transform:rotate(360deg); } }\r
.ict-progress-text { font-size:var(--studio-text-ui, 12px); color:var(--studio-muted-foreground, #8a8a8a); text-align:center; }\r
/* ---- dialog body groups ---------------------------------------------------\r
   The dialog shell (.ict-panel) is the single card frame; every .ict-card /\r
   .ict-trim-card inside the body is a plain layout group - no second frame,\r
   no nested background, no extra padding. */\r
.ict-card { display:flex; flex-direction:column; gap:var(--ict-sp-10); box-sizing:border-box; min-width:0; }\r
.ict-trim-card { display:flex; flex-direction:column; gap:var(--ict-sp-10); box-sizing:border-box; min-width:0; }\r
.ict-video-preview { display:flex; align-items:center; justify-content:center; box-sizing:border-box;\r
  width:100%; height:var(--ict-preview-h); padding:var(--ict-sp-8); border-radius:var(--ict-r);\r
  background:var(--studio-surface, #151515); overflow:hidden; }\r
.ict-video-preview video { display:block; max-width:100%; max-height:100%; border-radius:var(--ict-r-6);\r
  background:var(--color-black); }\r
.ict-tl { position:relative; }\r
.ict-track { position:relative; height:var(--ict-track-h); border-radius:var(--ict-r);\r
  background:var(--studio-surface, #151515); touch-action:none; user-select:none; cursor:pointer; }\r
.ict-strip { position:absolute; inset:0; display:flex; gap:var(--ict-strip-gap); border-radius:inherit; overflow:hidden;\r
  background:var(--studio-surface, #151515); }\r
.ict-strip img { flex:1 1 0; width:0; min-width:0; height:100%; object-fit:cover; opacity:1; }\r
.ict-strip i { flex:1 1 0; background:var(--studio-card, #1d1d1d); }\r
.ict-tl-mask { position:absolute; top:0; bottom:0; background:color-mix(in srgb, var(--color-black) 62%, transparent); pointer-events:none; }\r
.ict-tl-sel { position:absolute; top:0; bottom:0; box-sizing:border-box; border:2px solid var(--color-white);\r
  border-radius:var(--ict-r); pointer-events:none; }\r
.ict-tl-playhead { position:absolute; top:var(--ict-sp-4); bottom:var(--ict-sp-4); width:var(--ict-line); border-radius:var(--ict-hairline);\r
  background:color-mix(in srgb, var(--color-white) 85%, transparent); pointer-events:none; }\r
.ict-tl-handle { position:absolute; top:50%; width:var(--ict-tl-grip-w); height:var(--ict-tl-grip-h); margin:0; padding:0; border:0;\r
  transform:translate(-50%, -50%); background:transparent; cursor:ew-resize; z-index:2; }\r
.ict-tl-handle span { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;\r
  border-radius:var(--ict-r-5); background:var(--color-white);\r
  box-shadow:0 1px 4px color-mix(in srgb, var(--color-black) 45%, transparent); }\r
.ict-tl-handle span::before { content:""; width:var(--ict-line); height:var(--ict-caption-h); border-radius:var(--ict-hairline);\r
  background:color-mix(in srgb, var(--color-black) 70%, transparent); }\r
.ict-tl-meta { display:flex; align-items:center; justify-content:space-between; gap:var(--ict-sp-10); padding:var(--ict-sp-2) var(--ict-sp-2) 0;\r
  font-size:var(--studio-text-ui, 13px); line-height:1.4; font-variant-numeric:tabular-nums; }\r
.ict-tl-picked { color:var(--studio-foreground, #f2f2f2); font-weight:var(--font-weight-medium, 500); }\r
.ict-tl-range { color:var(--studio-muted-foreground, #c2c2c2); }\r
.ict-times { display:flex; flex-wrap:wrap; gap:var(--ict-sp-10); align-items:center; padding-top:var(--ict-sp-10); margin-top:0;\r
  border-top:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08));\r
  font-size:var(--studio-text-ui, 12px); color:var(--studio-muted-foreground, #c2c2c2); }\r
.ict-times label { display:inline-flex; align-items:center; gap:var(--ict-sp-6); }\r
.ict-times .ict-input { width:var(--ict-time-w); text-align:right; font-variant-numeric:tabular-nums; }\r
.ict-times .ict-input::-webkit-outer-spin-button,\r
.ict-times .ict-input::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }\r
.ict-times .ict-input[type=number] { -moz-appearance:textfield; appearance:textfield; }\r
.ict-times .ict-length { margin-left:auto; }\r
.ict-trim-card .ict-hint { margin:0; font-size:var(--studio-text-ui, 12px); }\r
/* ---- audio clip: waveform + segment editor on a Studio card ---- */\r
.ict-clip-card { gap:var(--ict-sp-10); }\r
.ict-clip-tl { position:relative; display:flex; flex-direction:column; gap:var(--ict-sp-6); }\r
.ict-clip-stage { position:relative; border-radius:var(--ict-r); background:var(--studio-surface, #151515); overflow:hidden; }\r
.ict-clip-wave { display:block; width:100%; height:var(--ict-clip-wave-h); border-radius:0; background:transparent;\r
  --icw-bg:var(--studio-surface, #151515); --icw-wave:var(--studio-foreground, #f2f2f2); }\r
.ict-clip-ruler { position:relative; height:var(--ict-ruler-h); font-size:var(--text-2xs, 10px); line-height:var(--ict-ruler-h);\r
  color:var(--studio-muted-foreground, #8a8a8a); font-variant-numeric:tabular-nums; }\r
.ict-clip-ruler span { position:absolute; transform:translateX(-50%); }\r
.ict-clip-ruler span:nth-child(1) { left:0; }\r
.ict-clip-ruler span:nth-child(2) { left:20%; }\r
.ict-clip-ruler span:nth-child(3) { left:40%; }\r
.ict-clip-ruler span:nth-child(4) { left:60%; }\r
.ict-clip-ruler span:nth-child(5) { left:80%; }\r
.ict-clip-ruler span:nth-child(6) { left:100%; }\r
/* End labels stay inside the frame instead of hanging over the padding. */\r
.ict-clip-ruler span:first-child { transform:none; }\r
.ict-clip-ruler span:last-child { transform:translateX(-100%); }\r
.ict-clip-track { position:relative; height:var(--ict-clip-track-h); border-radius:0;\r
  background:color-mix(in srgb, var(--color-white) 5%, transparent); overflow:hidden; }\r
/* Segment buttons keep the Studio control contract: 6% surface chip, hover\r
   10%, selected = inverted white. */\r
.ict-clip-seg { position:absolute; top:var(--ict-sp-3); bottom:var(--ict-sp-3); box-sizing:border-box; border:0;\r
  border-radius:var(--ict-r-6); background:var(--studio-secondary, #262729);\r
  color:var(--studio-muted-foreground, #8a8a8a); font-family:inherit; font-size:var(--text-2xs, 10px); font-weight:var(--font-weight-medium, 500);\r
  padding:0 var(--ict-sp-6); overflow:hidden; text-align:left; white-space:nowrap; text-overflow:ellipsis;\r
  cursor:pointer; transition:background-color .12s ease, color .12s ease; }\r
.ict-clip-seg:hover { background:var(--studio-accent, #313235); color:var(--studio-foreground, #ffffff); }\r
.ict-clip-seg.is-selected { background:var(--studio-foreground, #ffffff); color:var(--studio-window, #09090a); }\r
/* The white playhead line is itself the drag handle: hovering it shows the\r
   left/right arrows (ew-resize), pressing and dragging it scrubs the playhead\r
   along the waveform \u2014 exactly like the reference clip editor. */\r
.ict-clip-head { position:absolute; top:0; bottom:0; width:var(--ict-line); background:var(--color-white);\r
  pointer-events:auto; cursor:ew-resize; z-index:3; }\r
.ict-clip-head::after { content:""; position:absolute; left:calc(var(--ict-hit-pad) * -1); right:calc(var(--ict-hit-pad) * -1); top:calc(var(--ict-line) * -1); bottom:calc(var(--ict-line) * -1); }\r
.ict-clip-head::before { content:"\\u2039  \\u203A"; position:absolute; top:var(--ict-hairline); left:50%;\r
  transform:translateX(-50%); background:var(--color-white); color:var(--color-neutral-900, #111); font-size:var(--text-2xs, 10px); line-height:var(--ict-caption-h);\r
  padding:0 var(--ict-sp-5); border-radius:var(--ict-r); white-space:nowrap; opacity:0; pointer-events:none;\r
  transition:opacity .1s ease; }\r
.ict-clip-head:hover::before, .ict-clip-head.dragging::before,\r
.ict-clip-stage.is-scrubbing .ict-clip-head::before { opacity:1; }\r
.ict-clip-stage.is-scrubbing { cursor:ew-resize; }\r
.ict-toolrow { display:flex; gap:var(--ict-sp-8); align-items:center; flex-wrap:wrap; margin-top:0;\r
  padding-top:var(--ict-sp-10); border-top:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08)); }\r
.ict-toolrow .ict-sep { width:var(--ict-hairline); height:var(--ict-sep-h); background:var(--studio-border, #494a50); }\r
.ict-player { display:flex; align-items:center; gap:var(--ict-sp-10); margin-top:0; padding-top:var(--ict-sp-10);\r
  border-top:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08)); font-size:var(--studio-text-ui, 12px); }\r
.ict-player .ict-play { width:var(--ict-ctrl-h); height:var(--ict-ctrl-h); padding:0; border-radius:var(--ict-r-pill);\r
  background:var(--studio-foreground, #ffffff); color:var(--studio-window, #09090a); }\r
.ict-player .ict-play:hover:not(:disabled) { background:color-mix(in oklch, var(--studio-foreground, #f2f4f8) 88%, var(--studio-card-hover, #434343)); color:var(--studio-window, #09090a); }\r
.ict-player time { font-variant-numeric:tabular-nums; color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-player time b { color:var(--studio-foreground, #ffffff); font-weight:var(--font-weight-medium, 500); }\r
/* ---- grid presets / mirror buttons ---- */\r
/* Tile / list buttons: Studio preset tile \u2014 transparent at rest, 10% accent on\r
   hover, 6% surface + hairline ring when active. */\r
.ict-grid-presets { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:var(--ict-sp-6); }\r
.ict-grid-preset { display:flex; flex-direction:column; align-items:center; gap:var(--ict-sp-4); padding:var(--ict-sp-8) var(--ict-sp-4);\r
  border:0; border-radius:var(--ict-r); background:transparent;\r
  color:var(--studio-muted-foreground, #8a8a8a); font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); cursor:pointer;\r
  transition:background-color .12s ease, color .12s ease; }\r
.ict-grid-preset:hover { background:var(--studio-accent, #313235); color:var(--studio-foreground, #ffffff); }\r
.ict-grid-preset.is-active { background:var(--studio-secondary, #262729); color:var(--studio-foreground, #ffffff);\r
  box-shadow:inset 0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-grid-preset i { display:grid; gap:var(--ict-sp-2); width:var(--ict-preset-icon); height:var(--ict-preset-icon); }\r
.ict-grid-preset i b { border-radius:var(--ict-hairline); background:currentColor; opacity:.7; }\r
.ict-grid-preset span { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.ict-grid-custom-btn { display:flex; align-items:center; justify-content:center; width:100%; height:var(--ict-ctrl-h);\r
  border:0; border-radius:var(--ict-r); background:var(--studio-secondary, #262729);\r
  color:var(--studio-foreground, #ffffff); font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); font-weight:var(--font-weight-medium, 500); cursor:pointer;\r
  transition:background-color .12s ease, color .12s ease; }\r
.ict-grid-custom-btn:hover { background:var(--studio-accent, #313235); }\r
.ict-grid-custom-btn.is-active { background:var(--studio-accent, #313235); }\r
.ict-grid-custom { display:flex; flex-direction:column; gap:var(--ict-sp-10); }\r
.ict-grid-custom[hidden] { display:none; }\r
.ict-grid-slider-row { display:grid; grid-template-columns:var(--ict-ctrl-h) minmax(0,1fr) var(--ict-check-size); align-items:center; gap:var(--ict-sp-8);\r
  font-size:var(--text-xs, 12px); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-grid-slider-row input[type=range] { width:100%; }\r
.ict-grid-slider-row output { text-align:center; font-variant-numeric:tabular-nums; color:var(--studio-foreground, #ffffff); }\r
.ict-mirror-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--ict-sp-8); }\r
.ict-mirror-btn { display:flex; align-items:center; justify-content:flex-start; gap:var(--ict-sp-8);\r
  height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10);\r
  box-sizing:border-box; border:0; border-radius:var(--ict-r); background:var(--studio-secondary, #262729);\r
  color:var(--studio-foreground, #ffffff); font-family:inherit; font-size:var(--studio-text-ui, var(--text-xs, 12px)); line-height:1;\r
  cursor:pointer; text-align:left; transition:background-color .12s ease; }\r
.ict-mirror-btn:hover, .ict-mirror-btn:focus-visible { background:var(--studio-accent, #313235); outline:none; }\r
.ict-mirror-icon { flex:0 0 auto; display:inline-flex; align-items:center; justify-content:center;\r
  width:var(--ict-icon, 16px); height:var(--ict-icon, 16px); }\r
.ict-mirror-icon svg, .ict-mirror-icon i { display:block; width:var(--ict-icon, 16px); height:var(--ict-icon, 16px); }\r
.ict-mirror-label { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.ict-mirror-preview img { max-height:100%; transition:transform .15s ease; }\r
/* Scene split: control card (sensitivity + status + re-detect) over a shot\r
   card grid; selection via .is-selected (icon toggled in JS). */\r
.ict-scene-controls { gap:var(--ict-sp-10); }\r
.ict-scene-sens { margin-bottom:0; }\r
.ict-scene-bar { display:flex; align-items:center; gap:var(--ict-sp-10); flex-wrap:wrap;\r
  padding-top:var(--ict-sp-10); border-top:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08)); }\r
.ict-scene-status { margin:0; color:var(--studio-foreground, #ffffff); font-size:var(--studio-text-ui, 12px); }\r
.ict-scene-status[hidden] { display:none; }\r
.ict-scene-count { margin:0; color:var(--studio-muted-foreground, #8a8a8a); font-size:var(--studio-text-ui, 12px); }\r
.ict-scene-redetect { margin-left:auto; }\r
.ict-scene-grid { margin-top:var(--ict-sp-12); display:grid; grid-template-columns:repeat(auto-fill, minmax(var(--ict-grid-col), 1fr)); gap:var(--ict-sp-10); }\r
.ict-scene-grid[hidden] { display:none; }\r
.ict-scene-card { position:relative; display:flex; flex-direction:column; overflow:hidden; padding:0;\r
  box-sizing:border-box; border:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08)); border-radius:var(--ict-r-card);\r
  background:var(--studio-card, #1d1d1d); color:var(--studio-foreground, #ffffff);\r
  font-family:inherit; text-align:left; cursor:pointer; transition:border-color .12s ease, background-color .12s ease; }\r
.ict-scene-card:hover, .ict-scene-card:focus-visible { outline:none; border-color:var(--studio-border-strong, #8a8a8a); }\r
.ict-scene-card.is-selected { border-color:var(--studio-foreground, #ffffff); }\r
.ict-scene-thumb { display:block; width:100%; aspect-ratio:16 / 9; background:var(--studio-secondary, #313235); }\r
.ict-scene-thumb img { display:block; width:100%; height:100%; object-fit:cover; }\r
.ict-scene-meta { display:flex; flex-direction:column; gap:var(--ict-sp-2); padding:var(--ict-sp-6) var(--ict-sp-8) var(--ict-sp-8);\r
  font-size:var(--studio-text-ui, var(--text-xs, 12px)); }\r
.ict-scene-meta b { color:var(--studio-foreground, #ffffff); }\r
.ict-scene-meta span { color:var(--studio-foreground, #ffffff); font-variant-numeric:tabular-nums; }\r
.ict-scene-meta small { color:var(--studio-muted-foreground, #8a8a8a); font-size:var(--text-2xs, 10px); }\r
.ict-scene-check { position:absolute; top:var(--ict-sp-8); right:var(--ict-sp-8); width:var(--ict-check-size); height:var(--ict-check-size);\r
  display:flex; align-items:center; justify-content:center; border-radius:var(--ict-r-pill);\r
  background:var(--studio-media-overlay, color-mix(in srgb, var(--color-black) 60%, transparent)); color:var(--studio-foreground, #ffffff); }\r
.ict-scene-check i { display:block; width:var(--ict-icon, 16px); height:var(--ict-icon, 16px); font-size:var(--ict-icon, 16px); }\r
.ict-scene-card.is-selected .ict-scene-check { background:var(--studio-foreground, #ffffff); color:var(--studio-window, #09090a); }\r
.ict-lut-block { display:flex; flex-direction:column; gap:var(--ict-sp-8); }\r
.ict-lut-file { display:flex; align-items:center; gap:var(--ict-sp-6); }\r
.ict-lut-file input[type=file] { display:none; }\r
.ict-lut-name { margin:0; font-size:var(--studio-text-ui, 12px); color:var(--studio-foreground, #ffffff); overflow-wrap:anywhere; }\r
.ict-lut-name.is-empty { color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-lut-strength { display:grid; grid-template-columns:var(--ict-lut-label-w) minmax(0,1fr) var(--ict-lut-label-w); align-items:center;\r
  gap:var(--ict-sp-8); font-size:var(--studio-text-ui, 12px); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-lut-strength input[type=range] { width:100%; }\r
.ict-lut-strength output { text-align:right; font-variant-numeric:tabular-nums; color:var(--studio-foreground, #ffffff); }\r
.ict-lut-detail { display:flex; flex-direction:column; gap:var(--ict-sp-8); }\r
.ict-lut-detail[hidden] { display:none; }\r
/* Speed dialogs (audio / video): Studio readout card \u2014 large live multiplier\r
   beside the duration estimate, then slider + preset chips + audition row. */\r
.ict-speed-card { gap:var(--ict-sp-12); }\r
.ict-speed-head { display:flex; align-items:baseline; justify-content:space-between; gap:var(--ict-sp-12); flex-wrap:wrap; }\r
.ict-speed-value { font-size:var(--ict-speed-value-size, 28px); font-weight:var(--font-weight-semibold, 600); line-height:1;\r
  color:var(--studio-foreground, #ffffff); font-variant-numeric:tabular-nums; letter-spacing:-0.01em; }\r
.ict-speedinfo { flex:1 1 180px; min-width:0; margin:0; text-align:right; }\r
.ict-section { margin-top:0; }\r
.ict-presets { margin-top:0; }\r
.ict-speed-preview { display:flex; align-items:center; gap:var(--ict-sp-10); flex-wrap:wrap;\r
  padding-top:var(--ict-sp-10); border-top:var(--ict-hairline) solid var(--studio-border, oklch(1 0 0 / .08)); }\r
/* ---- toolbar-anchored tool popovers --------------------------------------\r
   Every media tool dialog (crop / speed / rotate / trim / splitScenes / grid\r
   / adjust / frame progress ...) mounts inside the node's .icn__tools and\r
   shares the .icn__st-pop Studio card skin (tokens, border, radius, popover\r
   shadow, type). This block only adds positioning + drops the shared 6px\r
   popover inset so .ict-body keeps its own dialog padding. */\r
.ict-panel.ict-pop { position:absolute; left:0; top:calc(100% + 6px); z-index:80; display:flex; flex-direction:column;\r
  gap:0; padding:0; max-width:calc(100vw - 16px); overflow:hidden; pointer-events:auto; white-space:normal;\r
  font-family:inherit; font-size:var(--studio-text-body, 14px); line-height:1.5; }\r
.ict-panel.ict-pop.is-above { top:auto; bottom:calc(100% + 6px); }\r
.ict-panel.ict-pop > .ict-body { flex:1 1 auto; min-height:0; }\r
.ict-panel.ict-pop > .ict-warn { flex:none; }\r
.ict-panel.ict-pop > .ict-foot { z-index:1; }\r
/* Frame grab / small toolbar menus use the single-line Studio menu row. */\r
.icn__st-pop.icn__toolmenu { left:0; top:calc(100% + 6px); z-index:80; width:220px; pointer-events:auto; }\r
.icn__st-pop.icn__toolmenu.is-above { top:auto; bottom:calc(100% + 6px); }\r
.icn__st-pop.icn__toolmenu .model-item { flex:none; height:var(--ic-list-row-h, 34px); min-height:var(--ic-list-row-h, 34px);\r
  padding:0 var(--ic-list-row-pad-x, 10px); gap:var(--ic-list-row-gap, 8px); }\r
.icn__toolmenu-icon { flex:none; display:block; width:14px; height:14px; font-size:14px; line-height:1; }\r
.icn__toolmenu-label { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.icn__toolmenu-value { flex:none; color:var(--muted-foreground, var(--studio-muted-foreground, #8a8a8a));\r
  font-size:12px; font-variant-numeric:tabular-nums; }\r
\r
/* ---- crop tools: single-column frame-editor shell -------------------------\r
   Image and video crop mirror the Extend Picture popover (.icn__st-pop--frame):\r
   500px card (1px border + 10px body padding = 478px content), a 478 square\r
   dark stage on top, then a centred row of 6% Studio pills \u2014 ratio dropdown,\r
   width / height fields \u2014 with a muted note line below. The\r
   footer (status + Cancel / Apply) docks in the reserved 48px bottom band. */\r
.ict-panel--crop > .ict-body { padding:10px 10px 48px; }\r
.ict-panel--crop .ict-foot { right:10px; bottom:10px; }\r
.ict-cropfe { display:flex; flex-direction:column; align-items:stretch; gap:var(--ict-sp-8); min-width:0; }\r
.ict-cropfe-stage { position:relative; display:grid; place-items:center; box-sizing:border-box;\r
  width:100%; aspect-ratio:1 / 1; padding:var(--ict-sp-16); min-height:0; border-radius:var(--ict-r-card); overflow:hidden;\r
  background:var(--studio-window, var(--studio-surface, var(--background, #0b0b0c))); }\r
.ict-cropfe-bar { display:flex; flex-direction:column; align-items:center; gap:var(--ict-sp-8); min-width:0; }\r
.ict-cropfe-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:var(--ict-sp-6); width:100%; max-width:100%; }\r
/* The pill row wraps instead of squeezing: in English the three controls\r
   (Original / Width / Height) can exceed the 478px content box on longer\r
   locales, and flex-shrink only made them overlap. Every pill keeps its\r
   natural width and wraps to a second centred row when space runs out. */\r
.ict-cropfe-tools { display:inline-flex; flex:none; max-width:100%; flex-wrap:wrap; align-items:center; justify-content:center; gap:var(--ict-sp-6); row-gap:var(--ict-sp-6); min-width:0; }\r
.ict-cropfe-tool { position:relative; display:inline-flex; flex:none; }\r
.ict-cropfe-btn { display:inline-flex; flex:none; align-items:center; justify-content:center; gap:var(--ict-sp-6); box-sizing:border-box;\r
  height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10); border:0; border-radius:var(--ict-r);\r
  background:color-mix(in srgb, var(--studio-foreground, #ffffff) 6%, transparent);\r
  color:var(--studio-foreground, #ffffff); font-family:inherit; font-size:var(--studio-text-ui, 12px);\r
  font-weight:500; line-height:16px; white-space:nowrap; cursor:pointer;\r
  transition:background-color .15s ease; }\r
.ict-cropfe-btn:hover:not(:disabled),\r
.ict-cropfe-btn.is-open { background:color-mix(in srgb, var(--studio-foreground, #ffffff) 10%, transparent); }\r
.ict-cropfe-btn:disabled { opacity:.5; cursor:not-allowed; }\r
.ict-cropfe-btn:focus-visible { outline:none; box-shadow:0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-cropfe-ico, .ict-cropfe-caret { flex:none; display:grid; place-items:center; }\r
.ict-cropfe-ico > svg, .ict-cropfe-caret > svg { display:block; }\r
.ict-cropfe-caret { color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-cropfe-ratio-label { flex:none; }\r
.ict-cropfe-field { display:inline-flex; flex:none; align-items:center; gap:var(--ict-sp-6); box-sizing:border-box;\r
  height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10); border-radius:var(--ict-r);\r
  background:color-mix(in srgb, var(--studio-foreground, #ffffff) 6%, transparent);\r
  color:var(--studio-muted-foreground, #8a8a8a); font-size:var(--studio-text-ui, 12px); font-weight:500; line-height:16px; }\r
.ict-cropfe-field:focus-within { background:color-mix(in srgb, var(--studio-foreground, #ffffff) 10%, transparent);\r
  box-shadow:inset 0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-cropfe-field > span { flex:none; }\r
/* Crop width/height steppers: dimensions are always at most 4 digits, so\r
   size the value cell to the widest 4-digit tabular number (4ch + the\r
   8px input padding + 2px slack) instead of the shared 3.75x minimum.\r
   Two 32px step buttons plus that cell = ~107px (was 120px). */\r
.ict-cropfe-field .ict-num {\r
  width:calc(var(--ict-ctrl-h) * 2 + 4ch + var(--ict-sp-10)); min-width:0; }\r
.ict-cropfe-input { width:48px; margin:0; padding:0; border:0; background:transparent;\r
  color:var(--studio-foreground, #ffffff); font:inherit; font-size:var(--studio-text-ui, 12px);\r
  font-weight:500; line-height:16px; font-variant-numeric:tabular-nums; text-align:left; outline:none;\r
  appearance:textfield; -moz-appearance:textfield; }\r
.ict-cropfe-input::-webkit-outer-spin-button,\r
.ict-cropfe-input::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }\r
.ict-cropfe .ict-crop-size { text-align:center; }\r
/* Crop ratio dropdown: Studio popover card floating above the trigger pill,\r
   matching the frame editor's shape / scale menus. */\r
.icn__st-pop.ict-cropfe-menu { position:absolute; left:0; bottom:calc(100% + 6px); z-index:20;\r
  width:300px; max-width:calc(100vw - 24px); max-height:min(320px, 60vh); overflow:hidden;\r
  padding:var(--ict-sp-6); gap:var(--ict-sp-2); }\r
.icn__st-pop.ict-cropfe-menu[hidden] { display:none; }\r
.ict-cropfe-menu-title { padding:var(--ict-sp-6) var(--ict-sp-10) var(--ict-sp-4);\r
  color:var(--studio-muted-foreground, #8a8a8a); font-size:12px; }\r
.ict-cropfe-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--ict-sp-2);\r
  min-height:0; overflow-y:auto; scrollbar-width:thin; }\r
.ict-cropfe-option { display:flex; align-items:center; gap:var(--ict-sp-6); min-width:0;\r
  height:var(--ic-list-row-h, 34px); padding:0 var(--ict-sp-8); box-sizing:border-box; border:0;\r
  border-radius:var(--ict-r); background:transparent; color:var(--studio-muted-foreground, #8a8a8a);\r
  font:inherit; font-size:12px; font-weight:500; line-height:16px; text-align:left; cursor:pointer;\r
  transition:background-color .15s ease, color .15s ease; }\r
.ict-cropfe-option:hover,\r
.ict-cropfe-option[aria-selected="true"] { background:color-mix(in srgb, var(--studio-foreground, #ffffff) 6%, transparent);\r
  color:var(--studio-foreground, #ffffff); }\r
.ict-cropfe-option:focus-visible { outline:none; box-shadow:inset 0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-cropfe-option-label { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\r
.ict-cropfe-option-check { flex:none; display:grid; place-items:center; width:16px; height:16px; opacity:0; }\r
.ict-cropfe-option[aria-selected="true"] .ict-cropfe-option-check { opacity:1; }\r
.ict-cropfe-option-check svg { display:block; }\r
/* Live crop-size badge on the selection frame (same pill as .icn__st-fr-size). */\r
.ict-crop-badge { position:absolute; top:8px; left:8px; padding:2px 8px; pointer-events:none;\r
  border-radius:var(--ict-r); background:var(--studio-media-overlay, var(--studio-media-overlay-strong, rgba(0, 0, 0, .55)));\r
  color:var(--studio-foreground, #ffffff); font-size:var(--studio-text-body, 12px); font-weight:500; line-height:1.5;\r
  font-variant-numeric:tabular-nums; white-space:nowrap; }\r
\r
/* ---- mirror / rotate + grid: reuse the crop frame-editor shell -----------\r
   Both now share the crop popover (.ict-panel--crop, 500px card, 478px dark\r
   square stage + centred pill row) instead of the old split layout. */\r
.ict-rotfe-row { flex-wrap:wrap; row-gap:var(--ict-sp-6); }\r
.ict-rotfe-btn { flex:none; padding:0 var(--ict-sp-8); }\r
.ict-rotfe-label { flex:none; }\r
.ict-rotfe-img { display:block; max-width:100%; max-height:100%; object-fit:contain;\r
  transition:transform .15s ease; }\r
.ict-gridfe-row { flex-wrap:wrap; row-gap:var(--ict-sp-6); }\r
.ict-gridfe-presets { display:inline-flex; align-items:center; gap:var(--ict-sp-6); flex-wrap:wrap; }\r
.ict-gridfe-preset, .ict-gridfe-custom { flex:none; padding:0 var(--ict-sp-8); }\r
.ict-gridfe-preset.is-active, .ict-gridfe-custom.is-active {\r
  background:color-mix(in srgb, var(--studio-foreground, #ffffff) 10%, transparent);\r
  box-shadow:inset 0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-gridfe-ico { flex:none; display:grid; place-items:center; width:14px; height:14px; }\r
.ict-gridfe-ico > i { display:grid; gap:1px; width:12px; height:12px; }\r
.ict-gridfe-ico b { border-radius:1px; background:currentColor; opacity:.75; }\r
/* Grid custom sliders as two 6% Studio pills under the preset row. */\r
.ict-cropfe .ict-grid-custom { display:flex; flex-direction:column; gap:var(--ict-sp-6); width:100%; }\r
.ict-cropfe .ict-grid-custom[hidden] { display:none; }\r
.ict-cropfe .ict-grid-slider-row { display:grid; grid-template-columns:36px minmax(0,1fr) 28px; align-items:center;\r
  gap:var(--ict-sp-8); box-sizing:border-box; height:var(--ict-ctrl-h); padding:0 var(--ict-sp-10);\r
  border-radius:var(--ict-r); background:color-mix(in srgb, var(--studio-foreground, #ffffff) 6%, transparent);\r
  font-size:var(--studio-text-ui, 12px); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-cropfe .ict-grid-slider-row input[type=range] { width:100%; }\r
.ict-cropfe .ict-grid-slider-row output { text-align:center; font-variant-numeric:tabular-nums;\r
  color:var(--studio-foreground, #ffffff); }\r
\r
/* ---- color adjust: filter pill strip + strength slider ------------------\r
   Reuses the crop frame-editor shell (.ict-panel--crop 500px card, 478px\r
   square stage). Filters sit in one horizontally scrollable row (mouse wheel\r
   is mapped to horizontal scroll, and the left mouse button drags the row\r
   left/right in JS); picking a filter reveals the 6%\r
   Studio strength pill right under the row. */\r
.ict-filt-canvas { display:block; max-width:100%; max-height:100%; width:auto; height:auto; }\r
.ict-filt-strip { position:relative; display:flex; flex-wrap:nowrap; align-items:center; gap:var(--ict-sp-6);\r
  box-sizing:border-box; width:100%; max-width:100%; overflow-x:auto; overflow-y:hidden;\r
  scrollbar-width:none; -ms-overflow-style:none; overscroll-behavior-x:contain; touch-action:pan-x;\r
  cursor:grab; }\r
.ict-filt-strip.is-dragging { cursor:grabbing; user-select:none; }\r
.ict-filt-strip.is-dragging * { cursor:grabbing; }\r
.ict-filt-strip::-webkit-scrollbar { display:none; }\r
.ict-filt-chip { flex:none; padding:0 var(--ict-sp-10); }\r
.ict-filt-chip.is-active { background:color-mix(in srgb, var(--studio-foreground, #ffffff) 10%, transparent);\r
  box-shadow:inset 0 0 0 var(--ict-hairline) var(--studio-ring, #8a8a8a); }\r
.ict-filt-lut { max-width:140px; overflow:hidden; text-overflow:ellipsis; }\r
.ict-filt-import { color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-filt-strength { width:100%; box-sizing:border-box; }\r
.ict-filt-strength[hidden] { display:none; }\r
.ict-filt-slider { display:grid; grid-template-columns:var(--ict-lut-label-w) minmax(0,1fr) var(--ict-lut-label-w);\r
  align-items:center; gap:var(--ict-sp-8); box-sizing:border-box; height:var(--ict-ctrl-h);\r
  padding:0 var(--ict-sp-10); border-radius:var(--ict-r);\r
  background:color-mix(in srgb, var(--studio-foreground, #ffffff) 6%, transparent);\r
  font-size:var(--studio-text-ui, 12px); color:var(--studio-muted-foreground, #8a8a8a); }\r
.ict-filt-slider input[type=range] { width:100%; }\r
.ict-filt-slider output { text-align:right; font-variant-numeric:tabular-nums; color:var(--studio-foreground, #ffffff); }\r
.ict-filt-file { display:none; }\r
`;

// ../../web/canvas/css/infcanvas-control-panel.css
var infcanvas_control_panel_default = '\r\n.__XCAT_CP_P__ { box-sizing: border-box; font-family: inherit; font-size:var(--text-xs, 12px); line-height: 1.45;\r\n  color: var(--node-component-slot-text, #d8d8d8);\r\n  padding: __XCAT_CP_LIST_PAD__px; user-select: none; overflow: hidden; }\r\n.__XCAT_CP_P__ * { box-sizing: border-box; }\r\n.__XCAT_CP_P__-list { overflow: visible; }\r\n.__XCAT_CP_P__-row { position: relative; display: flex; align-items: center; gap: 10px;\r\n  height: __XCAT_CP_ROW_H__px; padding: 0 8px 0 15px; border-radius: 6px; cursor: pointer;\r\n  transition: background .12s ease; }\r\n.__XCAT_CP_P__-row::before { content: ""; position: absolute; left: 6px; top: 50%;\r\n  transform: translateY(-50%); width: 3px; height: 12px; border-radius: 2px;\r\n  background: var(--__XCAT_CP_P__-tint, transparent); }\r\n.__XCAT_CP_P__-row:hover { background: var(--node-component-surface-hovered, #2b2b2b); }\r\n.__XCAT_CP_P__-name { flex: 1 1 auto; overflow: hidden; white-space: nowrap;\r\n  text-overflow: ellipsis; font-size:var(--text-xs, 12px); }\r\n.__XCAT_CP_P__-row.off .__XCAT_CP_P__-name { color: var(--p-text-muted-color, #8a8a8a); }\r\n.__XCAT_CP_P__-sw { position: relative; flex: 0 0 auto; width: 32px; height: 18px;\r\n  border-radius: 999px; background: var(--node-component-border, #4a4a4a);\r\n  border: 1px solid var(--node-component-border, #4a4a4a);\r\n  transition: background .15s ease, border-color .15s ease; }\r\n.__XCAT_CP_P__-sw i { position: absolute; top: 2px; left: 2px; width: 12px; height: 12px;\r\n  border-radius: 50%; background: var(--node-component-slot-text, #e6e6e6);\r\n  box-shadow: 0 1px 2px color-mix(in srgb, var(--color-black) 35%, transparent); transition: transform .15s ease; }\r\n.__XCAT_CP_P__-sw.on { background: var(--p-primary-color, #6d9dc5);\r\n  border-color: var(--p-primary-color, #6d9dc5); }\r\n.__XCAT_CP_P__-sw.on i { transform: translateX(14px); background: var(--color-white); }\r\n.__XCAT_CP_P__-foot { display: flex; justify-content: center; align-items: center;\r\n  height: __XCAT_CP_FOOT_H__px; margin-top: 4px; padding-top: 6px;\r\n  border-top: 1px solid var(--node-divider, #303030); }\r\n.__XCAT_CP_P__-gear { width: 100%; height: 26px; display: flex; align-items: center;\r\n  justify-content: center; gap: 6px; border-radius: 6px; cursor: pointer;\r\n  font-family: inherit; font-size:var(--text-xs, 12px);\r\n  background: var(--button-surface, #262626);\r\n  color: var(--button-surface-contrast, #ccc);\r\n  border: 1px solid var(--border-default, #3f3f3f);\r\n  transition: background .12s ease, border-color .12s ease; }\r\n.__XCAT_CP_P__-gear:hover { background: var(--button-hover-surface, #303030); }\r\n.__XCAT_CP_P__-gear:active { background: var(--button-active-surface, #3a3a3a); }\r\n.__XCAT_CP_P__-empty { padding: 10px; text-align: center; color: var(--p-text-muted-color, #777); }\r\n.__XCAT_CP_P__-hint { margin: -6px 0 10px; font-size:var(--text-xs, 12px);\r\n  color: var(--p-text-muted-color, #8a8a8a); }\r\n.__XCAT_CP_P__-mask { position: fixed; inset: 0; z-index: 100000; backdrop-filter: blur(2px);\r\n  background: color-mix(in srgb, var(--color-black) 55%, transparent); }\r\n.__XCAT_CP_P__-panel { position: fixed; z-index: 100001; left: 50%; top: 50%;\r\n  transform: translate(-50%, -50%); width: 340px; max-height: 86vh; overflow-y: auto;\r\n  padding: 16px; border-radius: 12px; background: var(--dialog-surface, #1f1f1f);\r\n  border: 1px solid var(--border-default, #3d3d3d);\r\n  box-shadow: 0 16px 48px color-mix(in srgb, var(--color-black) 50%, transparent); color: var(--p-text-color, #ddd);\r\n  font-family: inherit; font-size:var(--text-xs, 12px); line-height: 1.5; }\r\n.__XCAT_CP_P__-panel h3 { margin: 0 0 12px; font-size:var(--text-sm, 14px); font-weight: 600;\r\n  color: var(--p-text-color, #fff); }\r\n.__XCAT_CP_P__-field { margin-bottom: 12px; }\r\n.__XCAT_CP_P__-field > span { display: block; margin-bottom: 6px; font-size:var(--text-xs, 12px);\r\n  color: var(--p-text-muted-color, #9a9a9a); }\r\n.__XCAT_CP_P__-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }\r\n.__XCAT_CP_P__-segbtn { padding: 5px 0; border-radius: 6px; cursor: pointer;\r\n  font-family: inherit; font-size:var(--text-xs, 12px);\r\n  background: var(--button-surface, #262626);\r\n  color: var(--button-surface-contrast, #bbb);\r\n  border: 1px solid var(--border-default, #3f3f3f);\r\n  transition: background .12s ease, color .12s ease, border-color .12s ease; }\r\n.__XCAT_CP_P__-segbtn:hover { background: var(--button-hover-surface, #303030); }\r\n.__XCAT_CP_P__-segbtn.sel { background: var(--p-primary-color, #3b5a75);\r\n  border-color: var(--p-primary-color, #3b5a75); color:var(--foreground, #fff); }\r\n.__XCAT_CP_P__-input { width: 100%; padding: 6px 8px; border-radius: 6px; outline: none;\r\n  font-family: inherit; font-size:var(--text-xs, 12px);\r\n  background: var(--node-component-widget-input-surface, #141414);\r\n  color: var(--p-text-color, #ddd);\r\n  border: 1px solid var(--p-form-field-border-color, #3f3f3f); }\r\n.__XCAT_CP_P__-input:focus { border-color: var(--p-primary-color, #4d7ea1);\r\n  box-shadow: 0 0 0 2px color-mix(in srgb, var(--p-primary-color, #4d7ea1) 30%, transparent); }\r\n.__XCAT_CP_P__-swatches { display: flex; flex-wrap: wrap; gap: 8px; }\r\n.__XCAT_CP_P__-swatch { width: 22px; height: 22px; border-radius: 50%; cursor: pointer;\r\n  border: 1px solid var(--border-default, #3f3f3f); transition: transform .1s ease; }\r\n.__XCAT_CP_P__-swatch:hover { transform: scale(1.08); }\r\n.__XCAT_CP_P__-swatch.sel { outline: 2px solid var(--p-primary-color, #6d9dc5); outline-offset: 2px; }\r\n.__XCAT_CP_P__-none { color: var(--p-text-muted-color, #777); }\r\n.__XCAT_CP_P__-actions { display: flex; gap: 8px; margin-top: 16px; }\r\n.__XCAT_CP_P__-actions button { flex: 1 1 0; padding: 7px 0; border-radius: 6px; cursor: pointer;\r\n  font-family: inherit; font-size:var(--text-xs, 12px);\r\n  border: 1px solid var(--border-default, #3f3f3f);\r\n  background: var(--button-surface, #262626);\r\n  color: var(--button-surface-contrast, #ccc); }\r\n.__XCAT_CP_P__-actions button:hover { background: var(--button-hover-surface, #303030); }\r\n.__XCAT_CP_P__-actions button.primary { background: var(--p-primary-color, #3b5a75);\r\n  border-color: var(--p-primary-color, #3b5a75); color:var(--foreground, #fff); }\r\n';

// style-entry.js
var CSS = [infcanvas_isolation_default, infcanvas_tokens_default, infcanvas_layout_default, infcanvas_panels_default, infcanvas_overlays_default, infcanvas_lora_default, infcanvas_console_default].join("\n");
var CSS_VUEFLOW = infcanvas_vueflow_default;
var CSS_NODES = infcanvas_nodes_default;
var CSS_GALLERY = infcanvas_gallery_default;
var CSS_TOOLS = infcanvas_tools_default;
var CSS_CONTROL_PANEL = infcanvas_control_panel_default;
(() => {
  const NS = window.InfCanvas = window.InfCanvas || {};
  NS.css = CSS;
})();
export {
  CSS_CONTROL_PANEL,
  CSS_GALLERY,
  CSS_NODES,
  CSS_TOOLS,
  CSS_VUEFLOW
};
