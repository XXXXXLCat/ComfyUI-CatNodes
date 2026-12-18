/* UI layer: a standalone canvas-mode shell (tab bar + left rail + drawer panel
   + graph stage). None of these elements live inside ComfyUI's own sidebar or
   topbar: they are mounted under #infcanvas-root, a sibling of #vue-app. */
(() => {
  const NS = (window.InfCanvas = window.InfCanvas || {});
  /* Native ComfyUI tooltip (shared engine in native-tip.js). Replaces every
     `el.title = ...` so the bubble is the host's themed Reka tooltip, not the
     browser's unthemeable black title bubble. Fallback keeps `title` if the
     shared module has not loaded yet (ComfyUI loads web modules in parallel). */
  const bindTip = (el, text, side) => {
    if (!el) return el;
    if (NS.tip?.bindTip) return NS.tip.bindTip(el, text, side);
    return el; // native-tip.js is always installed; no browser title fallback
  };
  /* i18n: lazy reference; i18n.js loads after most modules, but every call
     site runs after app init when NS.i18n is available. */
  const t = (key, params) => (NS.i18n ? NS.i18n.t(key, params) : key);
  /* A few labels/tooltips are computed at call time (e.g. tooltips that wrap
     t(...)): pass a function and resolve it at render + every locale repaint,
     same as a normal dictionary key. The language switch now lives in the settings
     dialog, so the sidebar no longer has a functional label for the target language,
     though tips still generally use the function form. */
  const displayOf = (value) => (typeof value === "function" ? value() : t(value));
  const st = () => NS.state;
  const api = () => NS.api;
  const backend = () => NS.backend;
  /* Studio extension nodes are exclusive within their media group (video:
     video extend / video upscale; image: image extend / remove background /
     image upscale): api().studioExtensionBlock(spec) is "" while the spec may
     still be added, else the reason shown to the user. Blocked entries stay
     visible but dimmed in both the node library panel and the add / connect
     menus, and clicking them explains why nothing happens. */
  const extensionBlockOf = (spec) => api()?.studioExtensionBlock?.(spec) || "";
  let nodeLibraryRows = [];
  function syncNodeLibrary() {
    for (const entry of nodeLibraryRows) {
      const block = extensionBlockOf(entry.spec);
      if (block) {
        entry.el.dataset.disabled = "true";
        entry.el.setAttribute("aria-disabled", "true");
        entry.el.style.opacity = "0.5";
        entry.el.style.cursor = "not-allowed";
      } else {
        delete entry.el.dataset.disabled;
        entry.el.removeAttribute("aria-disabled");
        entry.el.style.opacity = "";
        entry.el.style.cursor = "";
      }
    }
  }
  /* One grouping definition for the whole node palette: the sidebar node
     library and the add-node menu must show the same three sections in the
     same SPECS order. Extensions include the two Extend composers and LoRA. */
  const NODE_LIBRARY_GROUPS = [
    { id: "generate", title: "panel.nodeGroupGenerate", match: (spec) => !spec.assetOnly && !spec.extension && ["text", "image", "video", "audio"].includes(spec.kind) },
    { id: "extensions", title: "panel.nodeGroupExtensions", match: (spec) => !!spec.extension },
    { id: "assets", title: "panel.nodeGroupAssets", match: (spec) => !!spec.assetOnly },
  ];
  const esc = (value) => api()?.esc ? api().esc(value) : String(value ?? "");
  /* Native ComfyUI class strings, copied verbatim from the frontend sources
     (searchInput.variants.ts + SearchInput.vue + button.variants.ts). The shell
     is mounted in the host document (#infcanvas-root is a sibling of #vue-app),
     so these UnoCSS classes apply directly — the same way the rail's native
     side-bar-button classes already do. Only layout/state hooks (.ic-*) stay
     custom; all visual styling comes from the host stylesheet. */
  const NATIVE_SEARCH_ANCHOR =
    "relative flex shrink-0 w-full cursor-text items-center rounded-lg bg-secondary text-foreground " +
    "focus-within:ring-1 focus-within:ring-ring h-8 px-2 py-1.5";
  const NATIVE_SEARCH_ICON =
    "pointer-events-none absolute left-3 size-4 icon-[lucide--search]";
  const NATIVE_SEARCH_INPUT =
    "size-full border-none bg-transparent outline-none pl-7 text-xs";
  /* Button variant=textonly size=icon-sm, used by SearchInput's clear slot.
     No Button base `relative`: callers add `absolute left-2.5`, and the two
     position utilities would collide (as cn() merges them in the host). */
  const NATIVE_BTN_TEXTONLY_ICON =
    "inline-flex cursor-pointer touch-manipulation appearance-none items-center justify-center " +
    "gap-2 rounded-md border-none font-inter text-sm font-medium whitespace-nowrap transition-colors " +
    "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none " +
    "disabled:opacity-50 bg-transparent text-foreground hover:bg-accent size-5 p-0";
  /* SelectTrigger.vue size=md border=none, verbatim from the native source. */
  const NATIVE_SELECT_TRIGGER =
    "flex w-full cursor-pointer items-center justify-between select-none " +
    "h-8 px-3 py-1 text-xs rounded-lg bg-secondary text-foreground " +
    "transition-all duration-200 ease-in-out hover:bg-accent " +
    "border-[2.5px] border-solid border-transparent focus:border-border " +
    "data-[state=open]:border-border focus:outline-none " +
    "disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-secondary";
  const NATIVE_SELECT_CHEVRON = "icon-[lucide--chevron-down] shrink-0 text-muted-foreground";
  /* Button.vue base, verbatim from button.variants.ts. The LoRA lightbox now
     reuses the 资产 panel's MediaLightbox singleton, so no separate close/nav
     button classes are needed here. */
  const NATIVE_BTN_BASE =
    "relative inline-flex cursor-pointer touch-manipulation appearance-none items-center " +
    "justify-center gap-2 border-none font-inter text-sm font-medium whitespace-nowrap " +
    "transition-colors focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0";

  /* Canvas manager (workflows sidebar) native class strings, verbatim from the
     host sources: treeStyles.ts + TreeItem.vue + TreeExplorer.vue +
     TreeExplorerTreeNode.vue + WorkflowTreeLeaf.vue + TextDivider.vue +
     NoResultsPlaceholder.vue + button.variants.ts. The panel is mounted in the
     host document (#infcanvas-root is a sibling of #vue-app), so these UnoCSS
     classes apply directly; only layout/state hooks (.ic-*) stay custom. */
  /* treeItemClass from treeStyles.ts — the outer UiTreeItem row. `level=1`
     indent (treeItemIndent) is 8px, applied inline below. data-selected:bg-muted
     needs a real data-selected attribute (set on the row when active). */
  const NATIVE_TREE_ROW =
    "group/tree-node flex w-full min-w-0 cursor-pointer items-center gap-3 " +
    "rounded-sm py-(--tree-item-padding,--spacing(2)) pr-2 text-sm text-foreground " +
    "outline-none select-none hover:bg-accent focus-visible:bg-accent data-selected:bg-muted";
  /* TreeExplorer.vue: icon wrapper + leaf icon. getTreeNodeIcon() leaf = pi-file. */
  const NATIVE_TREE_ICON_WRAP = "relative size-4 shrink-0";
  const NATIVE_TREE_ICON = "tree-explorer-node-icon size-4 text-muted-foreground";
  /* TreeItem.vue: leaf rows reserve a size-5 chevron placeholder BEFORE the icon. */
  const NATIVE_TREE_CHEVRON = "size-5 shrink-0";
  /* TreeExplorer.vue: flex-1 host that wraps the tree-node after the icon. */
  const NATIVE_TREE_NODE_HOST = "flex min-w-0 flex-1 items-center";
  /* TreeExplorerTreeNode.vue: node > content(label) + actions(bookmark). */
  const NATIVE_TREE_NODE = "tree-node flex w-full items-center justify-between rounded-sm";
  const NATIVE_TREE_CONTENT = "flex min-w-0 flex-1 items-center";
  const NATIVE_TREE_LABEL = "node-label block min-w-0 truncate";
  const NATIVE_TREE_ACTIONS =
    "node-actions flex gap-1 motion-safe:opacity-0 " +
    "motion-safe:group-focus-within/tree-node:opacity-100 " +
    "motion-safe:group-hover/tree-node:opacity-100 touch:opacity-100";
  /* WorkflowTreeLeaf.vue: Button variant=muted-textonly size=icon-sm + pi. */
  const NATIVE_BTN_MUTED_ICON_SM =
    NATIVE_BTN_BASE.replace("relative ", "") +
    " bg-transparent text-muted-foreground hover:bg-accent size-5 p-0";
  const NATIVE_BOOKMARK_ICON = "size-3.5";
  /* TextDivider.vue (type=dashed, position=left) + BaseWorkflowsSidebarTab's ml-2. */
  const NATIVE_DIVIDER = "flex items-center ml-2";
  const NATIVE_DIVIDER_LABEL = "mr-2 shrink-0";
  const NATIVE_DIVIDER_LINE = "grow border-0 border-t border-dashed";
  /* NoResultsPlaceholder.vue (icon/title/message parts). */
  const NATIVE_EMPTY = "h-full p-8";
  const NATIVE_EMPTY_INNER = "flex flex-col items-center bg-(--surface-ground) text-center";
  const NATIVE_EMPTY_ICON = "mb-4 text-5xl";
  const NATIVE_EMPTY_TITLE = "mb-2 text-foreground";
  const NATIVE_EMPTY_MSG = "mb-4 text-center whitespace-pre-line";
  /* selectContentClass + selectItemVariants(single) from select.variants.ts. */
  const NATIVE_SELECT_CONTENT =
    "z-overlay overflow-hidden rounded-lg p-2 bg-background text-foreground border border-solid shadow-md";
  const NATIVE_SELECT_ITEM =
    "relative flex w-full cursor-pointer items-center justify-between gap-3 " +
    "rounded-sm py-3 text-sm select-none focus:bg-accent";
  /* menuStyles.ts, verbatim — surface/items/separator of ComfyUI's own menu. */
  const NATIVE_MENU_CONTENT =
    "z-overlay min-w-48 overflow-y-auto rounded-lg border bg-background " +
    "p-1 text-foreground shadow-lg outline-none";
  const NATIVE_MENU_ITEM =
    "flex min-h-8 cursor-default items-center gap-2 rounded-md px-3 py-1.5 " +
    "text-sm outline-none data-disabled:opacity-50 data-highlighted:bg-accent " +
    "w-full justify-start border-0 bg-transparent text-left hover:bg-accent " +
    "focus-visible:bg-accent disabled:pointer-events-none disabled:opacity-50";
  const NATIVE_MENU_SEP = "my-1 h-px bg-border/50";
  /* OverlayIcon.vue: 8-way dark outline keeps the 0.5em sub-glyph legible
     where it overlaps the main glyph, in both light and dark host themes. */
  const OVERLAY_SUB_TEXT_SHADOW = [
    "-1px -1px 0 rgba(0,0,0,.7)", "1px -1px 0 rgba(0,0,0,.7)",
    "-1px 1px 0 rgba(0,0,0,.7)", "1px 1px 0 rgba(0,0,0,.7)",
    "-1px 0 0 rgba(0,0,0,.7)", "1px 0 0 rgba(0,0,0,.7)",
    "0 -1px 0 rgba(0,0,0,.7)", "0 1px 0 rgba(0,0,0,.7)",
  ].join(", ");
  /* Shared with tools.js, which builds its own menu DOM in its own scope. */
  NS.NATIVE_MENU = {
    content: NATIVE_MENU_CONTENT,
    item: NATIVE_MENU_ITEM,
    sep: NATIVE_MENU_SEP,
  };
  /* MediaAssetSettingsMenu.vue view switcher (the 资产 panel's search-row
     button + list/grid popover), reused for the LoRA library so both panels
     expose the same control. Popover.vue content + arrow are the real source
     (NOT menuStyles.ts): p-2 / border-border/50 / shadow-sm, no min-width. */
  const NATIVE_BTN_SECONDARY_ICON =
    NATIVE_BTN_BASE + " size-8 rounded-lg bg-secondary text-foreground hover:bg-accent";
  const NATIVE_VIEW_ITEM =
    "relative inline-flex cursor-pointer touch-manipulation appearance-none items-center " +
    "justify-between gap-2 rounded-lg border-none font-inter text-xs font-medium " +
    "whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:ring-ring " +
    "focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 " +
    "w-full bg-transparent text-foreground hover:bg-accent h-8 p-2";
  const NATIVE_POPOVER_CONTENT =
    "z-overlay rounded-lg border border-border/50 bg-background p-2 shadow-sm " +
    "will-change-[transform,opacity] text-foreground";
  const NATIVE_POPOVER_ARROW_SVG =
    '<svg width="10" height="5" viewBox="0 0 12 6" preserveAspectRatio="none" ' +
    'class="fill-background stroke-border/50" style="display:block">' +
    '<path d="M0 0L6 6L12 0"></path></svg>';

  /* Icons come from ComfyUI 1.59.1 source:
     src/composables/sidebarTabs/useNodeLibrarySidebarTab.ts -> icon-[comfy--node]
     .../useAssetsSidebarTab.ts -> icon-[comfy--image-ai-edit]
     .../useNodeLibrarySidebarTab.ts -> icon-[comfy--node]
     .../useWorkflowsSidebarTab.ts -> icon-[comfy--workflow]
     .../useModelLibrarySidebarTab.ts -> icon-[comfy--ai-model]
     src/platform/workflow/management/composables/useAppsSidebarTab.ts
       -> icon-[lucide--panels-top-left] (the ComfyUI Apps icon) */
  /* label/tip are i18n source keys (Chinese); resolved through t() at render
     and on every language change so the rail never shows a stale language. */
  const SIDEBAR_ITEMS = [
    /* Job history — mirror of ComfyUI's core job-history sidebar tab
       (useJobHistorySidebarTab.ts: icon-[lucide--history], id job-history).
       Placed first, straight below the canvas logo in the rail. */
    { key: "job-history", icon: "icon-[lucide--history]", label: "core.jobHistory", tip: () => t("core.jobHistory") },
    /* Gallery — the panel itself is the same history-gallery builder used by
       ComfyUI's own sidebar tab (setPanel -> NS.galleryPanel.mount). */
    { key: "gallery", icon: "icon-[comfy--image-ai-edit]", label: "sidebar.assets", tip: () => t("shortcuts.mediaAssets") + " (a)" },
    { key: "nodes", icon: "icon-[comfy--node]", label: "shortcuts.group.node", tip: () => t("shortcuts.addNode") + " (n)" },
    /* LoRA library: auto-grouped by subfolder, same-stem previews; drag onto the canvas
       to create a LoRA node or onto a LoRA stack to append. Icon follows ComfyUI's model. */
    { key: "lora", icon: "icon-[comfy--ai-model]", label: "panel.lora", tip: () => t("shortcuts.loraLibrary") + " \u00a0(m)" },
    { key: "canvases", icon: "icon-[comfy--workflow]", label: "sidebar.canvas", tip: () => t("shortcuts.canvasList") + " (c)" },
    /* Saved prompts: a small per-account snippet library in its own drawer,
       placed right above 收藏. */
    { key: "prompts", icon: "icon-[lucide--text]", label: "field.prompt", tip: "media.savedPrompts" },
    /* Favorites: icon follows ComfyUI's template icon. 2026-11-21: config moved to the
       bottom toolbar (above the console), no longer in the main button group. */
    { key: "media", icon: "icon-[comfy--template]", label: "media.favorites", tip: () => t("sidebar.savedAssets") },
    /* Settings left the main button group; built separately and mounted in the bottomToolbar group. */
  ];
  const PANEL_TITLES = {
    gallery: "shortcuts.mediaAssets", nodes: "panel.nodeLibraryTitle", media: "media.favorites", prompts: "media.savedPrompts", canvases: "sidebar.canvasManage",
    lora: "panel.loraLibrary", "job-history": "core.jobHistory",
  };
  /* "停靠的作业历史" is a persistent preference (one source of truth shared
     by the rail and the active-task capsule). The job-history rail button is
     only shown while docked; when undocked the tab disappears from the rail. */
  const DOCK_PREF = "InfCanvas.JobHistoryDocked";
  const isJobHistoryDocked = () => !!NS.prefs?.get?.(DOCK_PREF, false);

  function syncJobHistoryRail() {
    const shell = st().shell;
    const btn = shell?.buttons?.get("job-history");
    if (btn) btn.style.display = isJobHistoryDocked() ? "" : "none";
  }

  function setJobHistoryDocked(on) {
    NS.prefs?.set?.(DOCK_PREF, !!on);
    syncJobHistoryRail();
    /* Undocking also closes the tab if it was the active panel. */
    if (!on && st().panelKey === "job-history") setPanel(null);
  }
  /* Cleanup returned by NS.galleryPanel.mount — the gallery installs global
     listeners and body-portaled popovers, so it must be torn down on switch. */
  let galleryCleanup = null;
  /* Set when switching into the canvas panel so renderCanvasList can mirror
     BaseWorkflowsSidebarTab's onMounted search focus exactly once. */
  let focusCanvasSearch = false;

  /* Resizable drawer, copied from ComfyUI 1.59.1 (frontend sourcesContent):
     - LiteGraphCanvasSplitterOverlay.vue / SplitterResizeHandle.vue:
       a SplitterResizeHandle sits between the side panel and the graph,
       role=separator / tabindex=0 / data-state=inactive|hover|drag,
       1px line with a 4px ::after hit area, bg-border/50 -> bg-primary on
       hover/drag, inline touch-action:none + user-select:none.
     - usePanelSizing.ts: the panel width in PIXELS is captured on drag start
       and written to localStorage on drag end (100ms debounce via
       splitterPersistence.ts); the same value is restored on open.
     - splitterConstants: SIDEBAR_MIN_WIDTH (= default, measured 311.5px),
       CENTER_PANEL_MIN_WIDTH (graph keeps ~160px), SIDE_PANEL_SIZE=20.4
       (measured data-panel-size="20.4").
     - reka-ui calculate.js: ArrowLeft/Right ±10% of group (Shift 100%),
       Home/End jump to min/max.
     All visuals come from the host's own classes/stylesheet; no CSS copied. */
  const SIDEBAR_MIN_WIDTH = 312;
  const CENTER_PANEL_MIN_WIDTH = 160;
  const SIDE_PANEL_SIZE = 20.4;
  const PANEL_WIDTH_KEY = "InfCanvas.Sidebar.LeftWidth";
  const HANDLE_CLASSES = [
    "relative z-10 flex w-px shrink-0 items-center justify-center outline-none",
    "after:absolute after:inset-y-0 after:left-1/2 after:w-2.75 after:-translate-x-1/2 pointer-coarse:data-[orientation=horizontal]:after:w-7.75",
    "hover:bg-primary data-[state=drag]:bg-primary",
    "focus-visible:ring-1 focus-visible:ring-ring",
    "data-[orientation=vertical]:h-px data-[orientation=vertical]:w-full",
    "data-[orientation=vertical]:after:inset-x-0 data-[orientation=vertical]:after:top-1/2 data-[orientation=vertical]:after:h-2.75 data-[orientation=vertical]:after:w-full data-[orientation=vertical]:after:translate-x-0 data-[orientation=vertical]:after:-translate-y-1/2 pointer-coarse:data-[orientation=vertical]:after:h-7.75",
    "pointer-events-auto bg-border/50",
  ].join(" ");

  /* SideToolbar.vue / SidebarIcon.vue / ComfyMenuButton.vue / SidebarTabTemplate.vue
     / SidebarTabCloseButton.vue / BaseWorkflowsSidebarTab.vue — verbatim host
     class strings. State classes (small/connected/floating/overflowing) are
     recomputed by applySidebarState() from the host's Comfy.Sidebar.* settings,
     the open drawer and vertical overflow. */
  const SIDEBAR_NAV_BASE =
    "side-tool-bar-container flex h-full flex-col items-center bg-transparent " +
    "transition-[max-width,opacity,transform] duration-300 ease-in-out";
  const SIDEBAR_GROUP_BASE = "sidebar-item-group flex shrink-0 flex-col items-center overflow-hidden";
  const NATIVE_SIDEBAR_BTN =
    "relative inline-flex cursor-pointer touch-manipulation appearance-none " +
    "items-center justify-center gap-2 border-none font-inter font-medium " +
    "whitespace-nowrap transition-colors focus-visible:ring-1 " +
    "focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 " +
    "[&_svg:not([width]):not([height])]:size-4 " +
    "bg-transparent text-muted-foreground hover:bg-accent " +
    "side-bar-button h-(--sidebar-item-height) w-(--sidebar-width) " +
    "shrink-0 rounded-none p-2 text-xs";
  const NATIVE_COMFY_MENU_BTN =
    "relative cursor-pointer touch-manipulation appearance-none items-center " +
    "justify-center gap-2 border-none font-inter text-sm font-medium " +
    "whitespace-nowrap transition-colors focus-visible:ring-inset " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 " +
    "[&_svg:not([width]):not([height])]:size-4 " +
    "bg-transparent text-foreground hover:bg-accent " +
    "flex h-(--sidebar-item-height) w-(--sidebar-width) shrink-0 flex-col " +
    "rounded-none p-2";
  /* Button variant=muted-textonly size=icon (BaseWorkflowsSidebarTab refresh /
     SidebarTabCloseButton). */
  const NATIVE_BTN_MUTED_ICON =
    "relative inline-flex cursor-pointer touch-manipulation appearance-none " +
    "items-center justify-center gap-2 border-none font-inter text-sm " +
    "font-medium whitespace-nowrap transition-colors focus-visible:ring-1 " +
    "focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 " +
    "[&_svg:not([width]):not([height])]:size-4 " +
    "bg-transparent text-muted-foreground hover:bg-accent size-8 rounded-lg";
  const NATIVE_TOOL_BUTTONS_WRAP =
    "flex gap-2 overflow-hidden transition-all duration-200 " +
    "has-aria-expanded:w-auto has-aria-expanded:opacity-100 " +
    "motion-safe:w-0 motion-safe:opacity-0 " +
    "motion-safe:group-focus-within/sidebar-tab:w-auto motion-safe:group-focus-within/sidebar-tab:opacity-100 " +
    "motion-safe:group-hover/sidebar-tab:w-auto motion-safe:group-hover/sidebar-tab:opacity-100 " +
    "touch:w-auto touch:opacity-100";
  /* ComfyLogo.vue (mode="fill", color="currentColor"). */
  const COMFY_LOGO_PATH =
    "M14.8193 0.600586C15.1248 0.600586 15.3296 0.70893 15.459 0.881836C15.5914 1.05888 15.6471 1.33774 15.5527 1.66895L14.8037 4.30176C14.7063 4.64386 14.4729 4.97024 14.1641 5.21191C13.8544 5.45415 13.496 5.58984 13.1699 5.58984H13.1689L9.5791 5.59668H7.90625C7.52654 5.59668 7.19496 5.84986 7.09082 6.21289L5.69434 11.0889C5.63007 11.3133 5.66134 11.5534 5.77734 11.7529L5.83203 11.8359C5.99177 12.0491 6.24252 12.1758 6.50977 12.1758H6.51074L8.88281 12.1709H11.4971C11.7643 12.171 11.9541 12.254 12.084 12.3906L12.1357 12.4521C12.2685 12.6295 12.3249 12.9089 12.2305 13.2402L11.4805 15.8721C11.383 16.2144 11.1498 16.5415 10.8408 16.7832C10.5314 17.0252 10.1736 17.161 9.84766 17.1611H9.84668L6.25684 17.168H3.64258C3.33762 17.1679 3.13349 17.0588 3.00391 16.8857C2.87135 16.7087 2.81482 16.43 2.90918 16.0986L3.39551 14.3887C3.46841 14.1327 3.41794 13.8576 3.25879 13.6445V13.6436C3.09901 13.4303 2.84745 13.3037 2.58008 13.3037H1.18066C0.875088 13.3037 0.670398 13.1953 0.541016 13.0225C0.408483 12.8451 0.351891 12.5655 0.446289 12.2344L2.11914 6.38965L2.30371 5.74707V5.74609C2.40139 5.40341 2.63456 5.07671 2.94336 4.83496C3.25302 4.59258 3.61143 4.45705 3.9375 4.45703H5.6123C5.94484 4.45703 6.24083 4.26316 6.37891 3.9707L6.42773 3.83984L6.98145 1.89551C7.07894 1.55317 7.31212 1.22614 7.62109 0.984375C7.93074 0.742127 8.2892 0.606445 8.61523 0.606445H8.61621L12.1982 0.600586H14.8193Z";

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  /* Native ComfyUI icon classes. The host bundle inlines the Iconify SVG at
     build time (UnoCSS preset-icons), so `icon-[lucide--*]` is the only way to
     get the exact host glyph/stroke weight — no hand-inlined SVG paths here.
     image / film / audio-lines / message-square-text mirror the host's own
     add-node menu glyphs; all four are verified inlined in the bundled CSS.
     layers-3 is NOT in the shipped lucide subset, so lora falls back to the
     closest shipped glyph layers. */
  const NODE_ICON_OF = {
    text: "icon-[lucide--message-square-text]",
    image: "icon-[lucide--image]",
    video: "icon-[lucide--film]",
    audio: "icon-[lucide--audio-lines]",
    lora: "icon-[lucide--layers]",
    upload: "icon-[lucide--upload]",
  };
  const nodeIconHtml = (kind, extra) =>
    '<i class="' + (NODE_ICON_OF[kind] || "icon-[lucide--image]")
    + ' size-4 shrink-0' + (extra ? " " + extra : "") + '"></i>';
  /* treeStyles.ts treeItemClass — the row class ComfyUI's own node-library
     sidebar uses. Mounted verbatim on our add-node rows instead of the old
     hand-drawn .ic-item surface. */
  const NATIVE_TREE_ITEM =
    "group/tree-node flex w-full min-w-0 cursor-pointer items-center gap-3 " +
    "rounded-sm py-(--tree-item-padding,--spacing(2)) pr-2 text-sm text-foreground " +
    "outline-none select-none hover:bg-accent focus-visible:bg-accent data-selected:bg-muted";

  function injectStyles() {
    if (!NS.css || document.querySelector("#infcanvas-style")) return;
    const style = document.createElement("style");
    style.id = "infcanvas-style";
    style.textContent = NS.css;
    document.head.appendChild(style);
  }

  function attachPanelResizer(shell, handle) {
    const bounds = () => {
      const rail = shell.sidebar.getBoundingClientRect().width || 56;
      return {
        min: SIDEBAR_MIN_WIDTH,
        max: Math.max(SIDEBAR_MIN_WIDTH,
          window.innerWidth - rail - CENTER_PANEL_MIN_WIDTH - 1),
        group: Math.max(1, window.innerWidth - rail),
      };
    };
    let width = SIDEBAR_MIN_WIDTH;
    let saveTimer = 0;
    let drag = null;

    const apply = (px) => {
      const { min, max } = bounds();
      width = Math.max(min, Math.min(max, Math.round(px)));
      shell.root.style.setProperty("--infcanvas-panel-width", width + "px");
      return width;
    };
    const save = () => {
      NS.prefs?.set(PANEL_WIDTH_KEY, width);
    };
    const scheduleSave = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 100);
    };

    try {
      const stored = Number(NS.prefs?.get(PANEL_WIDTH_KEY, null));
      const rail = shell.sidebar.getBoundingClientRect().width || 56;
      const fallback = Math.max(SIDEBAR_MIN_WIDTH,
        Math.round((SIDE_PANEL_SIZE / 100) * (window.innerWidth - rail)));
      apply(Number.isFinite(stored) && stored > 0 ? stored : fallback);
    } catch (error) {
      apply(SIDEBAR_MIN_WIDTH);
    }

    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !st().panelKey) return;
      event.preventDefault();
      event.stopPropagation();
      try { handle.setPointerCapture(event.pointerId); } catch (error) { /* optional */ }
      drag = { x: event.clientX, width };
      handle.dataset.state = "drag";
      shell.root.classList.add("is-resizing");
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag) return;
      event.preventDefault();
      const direction = shell.root.classList.contains("ic-sidebar-right") ? -1 : 1;
      apply(drag.width + direction * (event.clientX - drag.x));
    });
    const finish = () => {
      if (!drag) return;
      drag = null;
      handle.dataset.state = "hover";
      shell.root.classList.remove("is-resizing");
      scheduleSave();
    };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("lostpointercapture", finish);
    handle.addEventListener("pointerenter", () => {
      if (!drag) handle.dataset.state = "hover";
    });
    handle.addEventListener("pointerleave", () => {
      if (!drag) handle.dataset.state = "inactive";
    });
    handle.addEventListener("keydown", (event) => {
      const { min, max, group } = bounds();
      const step = (event.shiftKey ? 100 : 10) / 100 * group;
      let next;
      const direction = shell.root.classList.contains("ic-sidebar-right") ? -1 : 1;
      switch (event.key) {
        case "ArrowRight": next = width + step * direction; break;
        case "ArrowLeft": next = width - step * direction; break;
        case "End": next = max; break;
        case "Home": next = min; break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
      apply(next);
      scheduleSave();
    });

    const onWindowResize = () => apply(width);
    window.addEventListener("resize", onWindowResize);
    return () => {
      window.removeEventListener("resize", onWindowResize);
      clearTimeout(saveTimer);
      save(); // onBeforeUnmount(flushLayouts) in LiteGraphCanvasSplitterOverlay.vue
      shell.root.classList.remove("is-resizing");
    };
  }

  /* ----------------------- sidebar host-state binding -------------------- */
  /* SideToolbar.vue reads three host settings; the canvas rail mirrors the
     same values so Appearance → Sidebar (Location / Size / Style) behaves
     identically in canvas mode. */
  const sidebarHost = { size: "normal", location: "left", style: "connected", overflowing: false };
  const hostSetting = (id) => {
    try {
      const app = NS.app || window.comfyAPI?.app?.app;
      return app?.extensionManager?.setting?.get?.(id);
    } catch (error) { return undefined; }
  };
  function applySidebarState() {
    const shell = st().shell;
    if (!shell || !shell.sidebar) return;
    const { size, location, style, overflowing } = sidebarHost;
    const small = size === "small";
    const connected = style === "connected" || !!st().panelKey || overflowing;
    let navClass = SIDEBAR_NAV_BASE;
    if (small) navClass += " small-sidebar";
    if (connected) {
      navClass += " connected-sidebar pointer-events-auto";
    } else {
      navClass += " floating-sidebar py-(--comfy-canvas-gutter)";
      navClass += location === "right" ? " mr-(--comfy-canvas-gutter)" : " ml-(--comfy-canvas-gutter)";
    }
    if (overflowing) navClass += " overflowing-sidebar";
    if (connected) navClass += " overflow-hidden border-r border-border/50 shadow-md";
    shell.sidebar.className = navClass;
    if (shell.sidebarInner) {
      shell.sidebarInner.className = overflowing
        ? "side-tool-bar-container overflow-y-auto"
        : "flex h-full flex-col";
    }
    const groupClass = SIDEBAR_GROUP_BASE + " "
      + (connected ? "border border-transparent" : "pointer-events-auto floating-panel p-0");
    if (shell.sidebarTop) shell.sidebarTop.className = groupClass;
    if (shell.sidebarBottom) shell.sidebarBottom.className = "mt-auto " + groupClass;
    shell.root.classList.toggle("ic-sidebar-right", location === "right");
    shell.root.classList.toggle("ic-sidebar-small", small);
    shell.root.classList.toggle("ic-sidebar-floating", style === "floating");
    if (shell.sideRefs) {
      for (const ref of shell.sideRefs.values()) {
        if (small) {
          if (ref.label.parentElement) ref.label.remove();
        } else if (!ref.label.parentElement && ref.content) {
          ref.content.appendChild(ref.label);
        }
      }
    }
  }
  function syncSidebarHostSettings(force) {
    const shell = st().shell;
    if (!shell) return;
    const next = {
      size: hostSetting("Comfy.Sidebar.Size") === "small" ? "small" : "normal",
      location: hostSetting("Comfy.Sidebar.Location") === "right" ? "right" : "left",
      style: hostSetting("Comfy.Sidebar.Style") === "floating" ? "floating" : "connected",
    };
    const changed = force
      || next.size !== sidebarHost.size
      || next.location !== sidebarHost.location
      || next.style !== sidebarHost.style;
    if (!changed) return;
    sidebarHost.size = next.size;
    sidebarHost.location = next.location;
    sidebarHost.style = next.style;
    applySidebarState();
  }
  /* SideToolbar.vue overflow handling: ResizeObserver + 16ms debounce, with a
     20px enter / 50px exit hysteresis; overflowing turns the inner wrapper
     into a scroll container (side-tool-bar-container overflow-y-auto). */
  function attachSidebarRuntime(shell) {
    let overflowTimer = 0;
    const scheduleOverflow = () => {
      clearTimeout(overflowTimer);
      overflowTimer = setTimeout(() => {
        overflowTimer = 0;
        const current = st().shell;
        if (!current || current !== shell || !shell.sidebar.isConnected) return;
        const navHeight = shell.sidebar.clientHeight;
        if (!navHeight) return;
        const contentHeight = (shell.sidebarTop?.scrollHeight || 0)
          + (shell.sidebarBottom?.scrollHeight || 0);
        const margin = sidebarHost.overflowing ? 50 : 20;
        const next = navHeight < contentHeight + margin;
        if (next !== sidebarHost.overflowing) {
          sidebarHost.overflowing = next;
          applySidebarState();
        }
      }, 16);
    };
    let ro = null;
    if (typeof ResizeObserver === "function") {
      ro = new ResizeObserver(() => scheduleOverflow());
      ro.observe(shell.sidebar);
    }
    /* The hidden host SideToolbar keeps reacting to Comfy.Sidebar.* settings;
       observing its nav class gives an immediate settings-change hook. */
    let hostObserver = null;
    const hostNav = document.querySelector("#vue-app nav.side-tool-bar-container");
    if (hostNav && typeof MutationObserver === "function") {
      hostObserver = new MutationObserver(() => syncSidebarHostSettings());
      hostObserver.observe(hostNav, { attributes: true, attributeFilter: ["class"] });
    }
    const pollTimer = setInterval(() => {
      if (st().shell !== shell) return;
      syncSidebarHostSettings();
    }, 700);
    const onResize = () => { syncSidebarHostSettings(); scheduleOverflow(); };
    const onFocus = () => syncSidebarHostSettings();
    window.addEventListener("resize", onResize);
    window.addEventListener("focus", onFocus);
    sidebarHost.overflowing = false;
    shell.rescheduleSidebarOverflow = scheduleOverflow;
    syncSidebarHostSettings(true);
    scheduleOverflow();
    return () => {
      clearTimeout(overflowTimer);
      clearInterval(pollTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("focus", onFocus);
      if (ro) ro.disconnect();
      if (hostObserver) hostObserver.disconnect();
      shell.rescheduleSidebarOverflow = null;
    };
  }

  /* --------------------------- standalone shell --------------------------- */

  function mountShell() {
    if (st().shell) return st().shell;
    const root = node("div");
    root.id = "infcanvas-root";
    root.setAttribute("data-testid", "infcanvas-root");

    /* Native WorkflowTabs.vue / App.vue wrapper: .workflow-tabs-container with
       the host's own height token, border, background and shadow classes.
       flex items-center is required: the topbar-comfy-menu-corner and the tab
       strip are siblings that must sit on ONE row (GraphCanvas.vue), not
       stack vertically. */
    const tabbar = node("header",
      "workflow-tabs-container pointer-events-auto flex items-center " +
      "h-(--workflow-tabs-height) w-full border-b border-border/50 shadow-md");
    tabbar.id = "infcanvas-tabbar";
    root.appendChild(tabbar);

    const body = node("div");
    body.id = "infcanvas-body";

    /* SideToolbar.vue + SidebarIcon.vue: every state class (small-sidebar,
       connected-sidebar / floating-sidebar, overflowing-sidebar, sidebar-item-group
       floating-panel) is recomputed by applySidebarState() from the host's
       Comfy.Sidebar.* settings, the open drawer and vertical overflow. */
    const sidebar = node("nav", SIDEBAR_NAV_BASE);
    sidebar.id = "infcanvas-sidebar";
    sidebar.setAttribute("data-testid", "side-toolbar");
    /* SideToolbar.vue: :style="{ maxWidth: isHidden ? '0px' : 'var(--sidebar-width)' }" */
    sidebar.style.maxWidth = "var(--sidebar-width)";
    const sidebarInner = node("div", "flex h-full flex-col");
    sidebar.appendChild(sidebarInner);
    const topGroup = node("div", SIDEBAR_GROUP_BASE + " border border-transparent");
    sidebarInner.appendChild(topGroup);

    /* ComfyUI 1.62.3 GraphCanvas.vue menuInTopbarCorner: the ComfyMenuButton
       is no longer a top-of-rail item. It lives in a dedicated corner at the
       left end of the workflow-tab topbar (data-testid=topbar-comfy-menu-corner),
       sized to --sidebar-width with a right divider, and SideToolbar drops its
       own copy via :hide-menu-button. The canvas rail mirrors that: the logo
       is anchored here, before the tab strip, with a bottom tooltip. */
    const menuCorner = node("div",
      "flex h-full w-(--sidebar-width) shrink-0 border-r border-border/50 " +
      "transition-[max-width,opacity] duration-300 ease-in-out [--sidebar-item-height:100%]");
    menuCorner.id = "infcanvas-menu-corner";
    menuCorner.setAttribute("data-testid", "topbar-comfy-menu-corner");
    tabbar.appendChild(menuCorner);

    /* ComfyMenuButton.vue: a bare ComfyLogo mark — 1.62.x dropped the
       chevron + grid wrapper. In the topbar corner it uses a bottom tooltip. */
    const logoBtn = node("button", NATIVE_COMFY_MENU_BTN);
    logoBtn.type = "button";
    logoBtn.setAttribute("data-testid", "comfy-menu-button");
    logoBtn.setAttribute("data-variant", "textonly");
    logoBtn.setAttribute("aria-haspopup", "menu");
    logoBtn.setAttribute("aria-expanded", "false");
    logoBtn.setAttribute("aria-label", t("panel.menu"));
    logoBtn.setAttribute("data-state", "closed");
    logoBtn.innerHTML =
      '<svg class="comfyui-logo size-4.5" width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" alt="ComfyUI Logo">' +
      '<path d="' + COMFY_LOGO_PATH + '" fill="currentColor"></path></svg>';
    bindTip(logoBtn, () => t("panel.menu"), "bottom");
    logoBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      const shellNow = st().shell;
      const existing = shellNow?.comfyMenu && shellNow.comfyMenu.isConnected ? shellNow.comfyMenu : null;
      if (existing) { closeMenu(existing); if (shellNow) shellNow.comfyMenu = null; return; }
      showComfyMenu(logoBtn);
    });
    menuCorner.appendChild(logoBtn);

    const buttons = new Map();
    const sideRefs = new Map();   // key -> { label, content, item, button }
    const makeSideButton = (item) => {
      const button = node("button", NATIVE_SIDEBAR_BTN);
      button.type = "button";
      button.setAttribute("data-variant", "muted-textonly");
      button.dataset.key = item.key;
      button.setAttribute("aria-label", displayOf(item.tip));
      const content = node("div", "side-bar-button-content flex flex-col items-center gap-2");
      const iconWrap = node("div", "sidebar-icon-wrapper relative");
      /* SidebarIcon.vue: icon-[...] side-bar-button-icon size-5 (20px box;
         .side-bar-button-icon pins the glyph font-size to --sidebar-icon-size). */
      iconWrap.appendChild(node("i", item.icon + " side-bar-button-icon size-5"));
      content.appendChild(iconWrap);
      const labelEl = node("span",
        "side-bar-button-label line-clamp-2 w-max " +
        "max-w-[calc(var(--sidebar-width)-var(--sidebar-padding))] " +
        "text-center text-2xs leading-none wrap-break-word whitespace-normal",
        displayOf(item.label));
      content.appendChild(labelEl);
      button.appendChild(content);
      /* Native ComfyUI tooltip (Reka) on the right, matching the host's own
         "模板"-style bubble: themed + arrow. Function form keeps the label
         live across language switches without a repaint hook. */
      bindTip(button, () => displayOf(item.tip), "right");
      sideRefs.set(item.key, { label: labelEl, content, item, button });
      return button;
    };
    for (const item of SIDEBAR_ITEMS) {
      const button = makeSideButton(item);
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        togglePanel(item.key);
      });
      topGroup.appendChild(button);
      buttons.set(item.key, button);
    }

    /* Bottom toolbar group: SideToolbar.vue's bottomToolbarRef — the second `sidebar-item-group`
       with `mt-auto` in an h-full flex column, absorbing all remaining height. Order:
       console / shortcuts / settings. */
    const bottomGroup = node("div", "mt-auto " + SIDEBAR_GROUP_BASE + " border border-transparent");
    sidebarInner.appendChild(bottomGroup);

    /* Console: follows ComfyUI's sidebar-bottom terminal button. Click toggles
       the native-style log panel inside the canvas (infcanvas-console.js). */
    const consoleItem = { key: "console", icon: "icon-[ph--terminal-bold]", label: "console.title", tip: () => t("console.panel") };
    const consoleButton = makeSideButton(consoleItem);
    consoleButton.addEventListener("click", (event) => {
      event.stopPropagation();
      NS.consolePanel?.toggle?.("terminal");
    });
    bottomGroup.appendChild(consoleButton);

    /* Shortcuts: 1:1 against ComfyUI's SidebarShortcutsToggleButton. */
    const shortcutsItem = {
      key: "shortcuts", icon: "icon-[lucide--keyboard]",
      label: "shortcuts.shortcuts", tip: () => t("shortcuts.keyboardShortcuts"),
    };
    const shortcutsButton = makeSideButton(shortcutsItem);
    shortcutsButton.addEventListener("click", (event) => {
      event.stopPropagation();
      NS.consolePanel?.toggle?.("shortcuts");
    });
    bottomGroup.appendChild(shortcutsButton);

    /* Settings: follows ComfyUI, ordered below the shortcuts switch. */
    const settingsItem = { key: "settings", icon: "icon-[lucide--settings]", label: "settings.settings", tip: () => t("settings.settings") + " \u00a0(Ctrl + , )" };
    const settingsButton = makeSideButton(settingsItem);
    settingsButton.addEventListener("click", (event) => {
      event.stopPropagation();
      NS.settings?.open?.();
    });
    bottomGroup.appendChild(settingsButton);

    /* LiteGraphCanvasSplitterOverlay.vue + SidebarTabTemplate.vue +
       SidebarTabCloseButton.vue: the panel appears instantly (no width tween;
       reka-ui splitter sets flex:20.4 1 0). Only .sidebar-content-container
       fades its opacity over 200ms. */
    const panel = node("aside",
      "min-h-0 min-w-0 side-bar-panel pointer-events-auto bg-background " +
      "focus-visible:outline-hidden");
    panel.id = "infcanvas-panel";
    panel.setAttribute("data-testid", "infcanvas-panel");
    panel.setAttribute("role", "complementary");
    panel.setAttribute("aria-label", t("panel.sidebar"));
    const contentWrap = node("div",
      "sidebar-content-container size-full overflow-x-hidden overflow-y-auto " +
      "transition-opacity duration-200 ease-in-out");
    const container = node("div",
      "comfy-vue-side-bar-container group/sidebar-tab flex size-full flex-col");
    const headerWrap = node("div", "comfy-vue-side-bar-header flex flex-col");
    const panelHead = node("div", "flex min-h-16 items-center justify-between border-b px-4");
    const titleBox = node("div", "flex min-w-0 flex-1 items-center overflow-hidden");
    const panelTitle = node("span", "truncate font-bold", "");
    titleBox.appendChild(panelTitle);
    const actions = node("div", "flex items-center gap-2");
    /* SidebarTabTemplate's tool-buttons wrapper: native long class string,
       w-0 opacity-0 revealed by group-hover/sidebar-tab (parent container
       carries group/sidebar-tab), plus aria-expanded / touch always-on. */
    const toolButtons = node("div", NATIVE_TOOL_BUTTONS_WRAP);
    /* BaseWorkflowsSidebarTab refresh: Button variant=muted-textonly size=icon. */
    const panelRefresh = node("button", NATIVE_BTN_MUTED_ICON);
    panelRefresh.type = "button";
    panelRefresh.setAttribute("data-variant", "muted-textonly");
    bindTip(panelRefresh, () => t("panel.refreshCanvasList"), "bottom");
    panelRefresh.setAttribute("aria-label", t("panel.refreshCanvasList"));
    panelRefresh.setAttribute("data-testid", "workflows-refresh-button");
    panelRefresh.innerHTML = '<i aria-hidden="true" data-testid="workflows-refresh-icon" class="icon-[lucide--refresh-cw]"></i>';
    panelRefresh.style.display = "none";
    toolButtons.appendChild(panelRefresh);
    /* Per-panel tool button slot (assets refresh). Sits in the same native
       tool-buttons wrapper, immediately left of the close X. */
    const panelToolSlot = node("div", "flex items-center gap-2");
    toolButtons.appendChild(panelToolSlot);
    actions.appendChild(toolButtons);
    /* Workflows panel puts its file count + refresh button into this slot so
       they sit in the title row, immediately left of the close X. */
    const headSlot = node("div", "xog-head-slot");
    actions.appendChild(headSlot);
    /* SidebarTabCloseButton: variant=muted-textonly size=icon + shrink-0. */
    const panelClose = node("button", NATIVE_BTN_MUTED_ICON + " shrink-0");
    panelClose.type = "button";
    panelClose.setAttribute("data-variant", "muted-textonly");
    bindTip(panelClose, () => t("panel.closeSidebar"), "bottom");
    panelClose.setAttribute("aria-label", t("panel.closeSidebar"));
    panelClose.setAttribute("data-testid", "sidebar-close-button");
    panelClose.innerHTML = '<i class="icon-[lucide--x]"></i>';
    panelClose.addEventListener("click", () => setPanel(null));
    actions.appendChild(panelClose);
    panelHead.append(titleBox, actions);
    headerWrap.appendChild(panelHead);
    /* SidebarTabTemplate's #header slot sits inside the header wrapper right
       after the title row: the assets panel puts its TabList + filter bar
       there, outside the scrolling body. */
    const panelHeaderSlot = node("div", "");
    headerWrap.appendChild(panelHeaderSlot);
    const panelBody = node("div", "comfy-vue-side-bar-body scrollbar-custom h-0 grow overflow-x-hidden");
    panelBody.id = "infcanvas-panel-body";
    panelBody.setAttribute("data-testid", "infcanvas-panel-body");
    /* SidebarTabTemplate's #footer slot: MediaAssetSelectionBar floats above
       this zero-height strip at the bottom of the sidebar. */
    const panelFooterSlot = node("div", "");
    container.append(headerWrap, panelBody, panelFooterSlot);
    contentWrap.appendChild(container);
    panel.appendChild(contentWrap);

    /* SplitterResizeHandle.vue: hidden while no panel is mounted, 1px line,
       native ::after hit area, role=separator, keyboard resizable. */
    const resizeHandle = node("div", HANDLE_CLASSES);
    resizeHandle.id = "infcanvas-panel-resize-handle";
    resizeHandle.setAttribute("data-testid", "infcanvas-panel-resize-handle");
    resizeHandle.setAttribute("role", "separator");
    resizeHandle.setAttribute("tabindex", "0");
    resizeHandle.setAttribute("data-resize-handle", "");
    resizeHandle.setAttribute("data-orientation", "horizontal");
    resizeHandle.setAttribute("data-state", "inactive");
    resizeHandle.setAttribute("data-resize-handle-state", "inactive");
    resizeHandle.setAttribute("data-panel-resize-handle-enabled", "true");
    resizeHandle.setAttribute("data-panel-resize-handle-id", "infcanvas-panel-resize-handle");
    resizeHandle.setAttribute("aria-controls", "infcanvas-panel");
    /* reka-ui sets these inline on the handle (measured on the native DOM). */
    resizeHandle.style.touchAction = "none";
    resizeHandle.style.userSelect = "none";

    const stage = node("main");
    stage.id = "infcanvas-stage";
    stage.setAttribute("data-testid", "infcanvas-stage");
    body.append(sidebar, panel, resizeHandle, stage);
    root.appendChild(body);

    const shell = {
      root, tabbar, sidebar, sidebarInner, sidebarTop: topGroup, sidebarBottom: bottomGroup,
      logoBtn, buttons, sideRefs,
      panel, panelTitle, panelBody, panelRefresh, headSlot, panelHeaderSlot, panelFooterSlot, panelToolSlot, stage, resizeHandle,
    };
    shell.destroyResizer = attachPanelResizer(shell, resizeHandle);
    st().shell = shell;
    /* Apply Comfy.Sidebar.* settings BEFORE the shell enters the document.
       Native SideToolbar renders with its real state classes on first paint;
       doing it after the monitor/console mounts (which force layout) made the
       nav start from the host base class (--sidebar-width = 48px floating)
       and then animate max-width 48→56 on every canvas entry. */
    sidebarHost.overflowing = false;
    syncSidebarHostSettings(true);
    document.body.appendChild(root);
    /* Canvas-mode system monitor: the ComfyUI menu-bar status strip (fig. 2)
       + active-job count (fig. 3), mirrored inside the canvas. Mounted after
       the root is in the document so its absolute top-left placement and
       first telemetry fetch see a live DOM. */
    try { NS.canvasMonitor?.mount?.(root); } catch (error) { console.warn("[InfCanvas] monitor mount failed", error); }
    /* ComfyUI console: native-style bottom logs panel (infcanvas-console.js).
       Mounted under #infcanvas-root so it is removed with the shell on exit. */
    try { NS.consolePanel?.mount?.(body); } catch (error) { console.warn("[InfCanvas] console mount failed", error); }

    shell.destroySidebar = attachSidebarRuntime(shell);
    /* Subscribe once for native-DOM locale repaint (Vue nodes react via $t). */
    if (!NS._i18nUiSubscribed && NS.i18n?.onChange) {
      NS.i18n.onChange(() => repaintLocale());
      NS._i18nUiSubscribed = true;
    }
    st().panelKey = null;
    st().panelBody = panelBody;
    st().panelToken = (st().panelToken || 0) + 1;
    /* Job-history tab is hidden until "停靠的作业历史" is enabled. Needs the
       shell assigned above so syncJobHistoryRail() can find the rail button. */
    syncJobHistoryRail();
    return shell;
  }

  function unmountShell() {
    if (tabObserver) { tabObserver.disconnect(); tabObserver = null; }
    tabDocsSig = "";
    if (st().tabProgressUnsub) {
      try { st().tabProgressUnsub(); } catch (error) { /* no-op */ }
      st().tabProgressUnsub = null;
    }
    closeAllMenus();
    try { NS.canvasMonitor?.unmount?.(); } catch (error) { /* optional */ }
    try { NS.consolePanel?.unmount?.(); } catch (error) { /* optional */ }
    if (galleryCleanup) { galleryCleanup(); galleryCleanup = null; }
    const shell = st().shell;
    try { shell?.destroySidebar?.(); } catch (error) { /* optional */ }
    try { shell?.destroyResizer?.(); } catch (error) { /* optional */ }
    if (shell?.root) shell.root.remove();
    st().shell = null;
    st().tabsHost = null;
    st().panelKey = null;
    st().panelBody = null;
    st().panelToken = (st().panelToken || 0) + 1;
  }

  /* ------------------------------ tab bar -------------------------------- */

  let tabObserver = null;
  let tabDragId = null;
  let tabJustDragged = false;
  /* Last docs/name signature the open tab menus were built for. */
  let tabDocsSig = "";
  /* Settled job signature each doc has already "seen" (viewed while active).
     Mirrors useWorkflowStatusDismissal: an active workflow's finished status
     is cleared, so switching away later never resurrects a stale badge. */
  const tabSeenSettled = new Map();
  /* WorkflowTabStatus.vue labels map onto the canvas job phases. */
  const TAB_STATUS_LABEL = {
    waiting: "core.queuedStatus",
    busy: "core.runningStatus",
    failed: "core.failed",
    completed: "core.completed",
  };
  /* WorkflowTabStatus.vue ICON_CLASSES / DOT_CLASSES, verbatim. */
  const TAB_STATUS_ICON = {
    failed: "icon-[lucide--octagon-alert] text-destructive",
    busy: "icon-[lucide--loader-circle] text-muted-foreground motion-safe:animate-spin",
    completed: "icon-[lucide--circle-check] text-success",
  };
  const TAB_STATUS_DOT = {
    waiting: "bg-warning",
    unseen: "bg-primary",
  };

  function tabStatusElement(kind) {
    if (Object.prototype.hasOwnProperty.call(TAB_STATUS_ICON, kind)) {
      const icon = node("i", TAB_STATUS_ICON[kind]);
      icon.setAttribute("role", "img");
      icon.setAttribute("aria-label", t(TAB_STATUS_LABEL[kind] || kind));
      icon.setAttribute("data-testid", "workflow-tab-status");
      icon.dataset.status = kind;
      return icon;
    }
    if (Object.prototype.hasOwnProperty.call(TAB_STATUS_DOT, kind)) {
      const dot = node("span", "size-2 rounded-full " + TAB_STATUS_DOT[kind]);
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", t(TAB_STATUS_LABEL[kind] || kind));
      dot.setAttribute("data-testid", "workflow-tab-status");
      dot.dataset.status = kind;
      return dot;
    }
    return null;
  }

  /* resolvePrimaryTabStatus for the canvas job snapshot: queued jobs -> waiting
     dot, running/sampling -> busy spinner, newest settled error/done -> failed
     or completed, shown only on inactive tabs until that doc is viewed. */
  function resolveTabStatus(doc, jobs, activeId) {
    const own = jobs.filter((job) => job && job.docId === doc.id);
    const running = own.some((job) => job.phase === "running" || job.phase === "sampling");
    const queued = own.some((job) => job.phase === "queued");
    const settled = own
      .filter((job) => job.phase === "done" || job.phase === "error")
      .sort((a, b) => (Number(b.endedAt) || Number(b.startedAt) || 0)
        - (Number(a.endedAt) || Number(a.startedAt) || 0))[0];
    const sig = settled ? settled.promptId + ":" + settled.phase : "";
    if (doc.id === activeId && !running && !queued) {
      if (sig) tabSeenSettled.set(doc.id, sig);
      else tabSeenSettled.delete(doc.id);
    }
    if (doc.id === activeId) return null;
    if (running) return "busy";
    if (queued) return "waiting";
    if (settled && sig !== tabSeenSettled.get(doc.id)) {
      return settled.phase === "error" ? "failed" : "completed";
    }
    return null;
  }

  function syncTabStatuses(snapshot) {
    const bar = st().tabsHost;
    if (!bar) return;
    const jobs = Array.isArray(snapshot) ? snapshot : (NS.genProgress?.snapshot?.() || []);
    const activeId = st().activeId;
    const tabs = new Map();
    bar.querySelectorAll(".workflow-tab").forEach((tab) => tabs.set(tab.dataset.id, tab));
    for (const doc of st().docs || []) {
      const tab = tabs.get(doc.id);
      if (!tab) continue;
      const slot = tab.querySelector('[data-testid="workflow-tab-status-slot"]');
      if (!slot) continue;
      const kind = resolveTabStatus(doc, jobs, activeId) || "";
      if ((slot.dataset.kind || "") === kind) continue;
      slot.dataset.kind = kind;
      slot.replaceChildren();
      if (!kind) { slot.setAttribute("aria-hidden", "true"); continue; }
      const el = tabStatusElement(kind);
      slot.removeAttribute("aria-hidden");
      if (el) slot.appendChild(el);
    }
  }

  function syncOverflow() {
    const bar = st().tabsHost;
    if (!bar) return;
    const strip = bar.querySelector('[data-testid="workflow-tab-strip"]');
    const list = strip?.querySelector('[data-testid="workflow-tabs-list"]');
    const wrap = bar.querySelector(".ic-tab-overflow-wrap");
    if (!strip || !wrap) return;
    const overflowing = strip.scrollWidth > strip.clientWidth + 1;
    wrap.style.display = overflowing ? "" : "none";
    /* WorkflowTabs.vue TabsList: while overflowing, append a zero-size
       after: pseudo element so the last compact tab keeps its left gap. */
    if (list) {
      for (const cls of TAB_LIST_AFTER) list.classList.toggle(cls, overflowing);
    }
    if (!overflowing) {
      const open = document.querySelector('.ic-menu[data-kind="overflow"]');
      if (open) closeMenu(open);
    }
  }

  /* WorkflowTabs.revealActiveTab: keep the selected tab inside the strip. */
  function revealActiveTab() {
    const bar = st().tabsHost;
    if (!bar) return;
    const strip = bar.querySelector('[data-testid="workflow-tab-strip"]');
    const activeTab = strip?.querySelector('[role="tab"][aria-selected="true"]');
    if (!strip || !activeTab) return;
    activeTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    const stripRect = strip.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    if (tabRect.left < stripRect.left) {
      strip.scrollLeft -= Math.ceil(stripRect.left - tabRect.left);
    } else if (tabRect.right > stripRect.right) {
      strip.scrollLeft += Math.ceil(tabRect.right - stripRect.right);
    }
  }

  /* WorkflowOverflowMenu.vue: one entry per open doc, check on the active one,
     status badge for the others. Re-clicking the button closes the menu. */
  function showTabOverflowMenu(anchor) {
    const open = document.querySelector('.ic-menu[data-kind="overflow"]');
    if (open) { closeMenu(open); return; }
    const snap = NS.genProgress?.snapshot?.() || [];
    const activeId = st().activeId;
    const items = (st().docs || []).map((doc) => ({
      label: doc.name || t("core.unsavedCanvasName"),
      icon: doc.id === activeId ? "icon-[lucide--check]" : undefined,
      status: resolveTabStatus(doc, snap, activeId) || "",
      command: () => api().switchDoc(doc.id),
    }));
    anchor.setAttribute("aria-expanded", "true");
    openMenu(null, items, "ic-menu--overflow", {
      anchorEl: anchor,
      kind: "overflow",
      onClose: () => anchor.setAttribute("aria-expanded", "false"),
    });
  }

  function mountTabs() {
    const shell = st().shell;
    if (!shell || document.querySelector("#infcanvas-tabs")) return;
    if (tabObserver) { tabObserver.disconnect(); tabObserver = null; }
    if (st().tabProgressUnsub) {
      try { st().tabProgressUnsub(); } catch (error) { /* no-op */ }
      st().tabProgressUnsub = null;
    }
    /* WorkflowTabs.vue root: .workflow-tabs-container flex h-full flex-auto
       flex-row gap-1 overflow-hidden bg-background px-1 max-w-full. */
    const bar = node("div",
      "workflow-tabs-container flex h-full flex-auto flex-row gap-1 overflow-hidden " +
      "bg-background px-1 max-w-full");
    bar.id = "infcanvas-tabs";
    bar.setAttribute("data-testid", "infcanvas-tabs");
    /* WorkflowTabs.handleWheel: a vertical wheel scrolls the strip sideways.
       Ctrl/meta (zoom) and already-horizontal gestures stay untouched. */
    bar.addEventListener("wheel", (event) => {
      const strip = bar.querySelector('[data-testid="workflow-tab-strip"]');
      if (!strip) return;
      if (event.ctrlKey || event.metaKey) return;
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? (strip.clientWidth || 0) : 1;
      strip.scrollBy({ left: event.deltaY * unit });
    }, { passive: false });
    shell.tabbar.appendChild(bar);
    st().tabsHost = bar;
    renderTabs();
    /* Live tab status badges (WorkflowTabStatus.vue). The canvas job snapshot
       carries docId, so execution state maps onto the same tab slots. */
    if (NS.genProgress?.subscribe) {
      st().tabProgressUnsub = NS.genProgress.subscribe((snap) => syncTabStatuses(snap));
    }
  }

  function removeTabs() {
    if (tabObserver) { tabObserver.disconnect(); tabObserver = null; }
    if (st().tabProgressUnsub) {
      try { st().tabProgressUnsub(); } catch (error) { /* no-op */ }
      st().tabProgressUnsub = null;
    }
    tabDragId = null;
    tabJustDragged = false;
    tabDocsSig = "";
    const bar = st().tabsHost;
    if (bar) bar.remove();
    st().tabsHost = null;
    closeAllMenus();
  }

  /* One menu surface for every context menu in the canvas: the tab menu, the
     canvas row menu and the node list all render through here, so they stay
     identical. Surface + items follow menuStyles.ts / MenuItemContent.vue /
     MenuSeparator.vue. */
  function closeMenu(menu) {
    if (!menu) return;
    const cleanup = menu._icCleanup;
    menu._icCleanup = null;
    if (cleanup) cleanup();
    menu.remove();
  }

  function closeAllMenus() {
    document.querySelectorAll(".ic-menu").forEach((menu) => closeMenu(menu));
  }

  function openMenu(event, items, extraClass, options) {
    closeAllMenus();
    const opts = options || {};
    const menu = node("div", NATIVE_MENU_CONTENT + " ic-menu" + (extraClass ? " " + extraClass : ""));
    menu.setAttribute("role", "menu");
    if (opts.kind) menu.dataset.kind = opts.kind;

    for (const item of items) {
      if (item.separator) { menu.appendChild(node("div", NATIVE_MENU_SEP + " ic-menu-sep")); continue; }
      const button = node("button", NATIVE_MENU_ITEM + " ic-menu-item");
      button.type = "button";
      /* Native dropdown items with a selection state are menuitemradio with
         an aria-checked value and a trailing check indicator (invisible when
         unchecked), as in NodeLibrarySidebarTab's filter/sort menus. */
      const checkable = item.checked !== undefined;
      button.setAttribute("role", checkable ? "menuitemradio" : "menuitem");
      if (checkable) button.setAttribute("aria-checked", item.checked ? "true" : "false");
      if (item.disabled) {
        button.disabled = true;
        button.setAttribute("aria-disabled", "true");
      }
      /* MenuItemContent.vue: OverlayIcon (compound main + sub glyph) or a
         direct <i>, then min-w-0 flex-1 > block truncate. The leading icon is
         optional (the workflow overflow menu only shows a check on the active
         entry), matching MenuItem's `v-if="item.icon"`. */
      let iconEl = null;
      if (item.overlayIcon) {
        const oi = item.overlayIcon;
        iconEl = node("span", "relative inline-flex size-[1em] items-center justify-center shrink-0");
        iconEl.appendChild(node("i", oi.mainIcon + " text-[1em]"));
        const sub = node("i", oi.subIcon +
          " pointer-events-none absolute leading-none " +
          (oi.positionX === "left" ? "left-0" : "right-0") + " " +
          (oi.positionY === "top" ? "top-0" : "bottom-0"));
        sub.style.fontSize = (oi.subIconScale || 0.6) + "em";
        sub.style.textShadow = OVERLAY_SUB_TEXT_SHADOW;
        iconEl.appendChild(sub);
      } else if (item.icon) {
        iconEl = node("i", item.icon + " size-4 shrink-0");
        /* Native `text-[1em]` icons: glyph tracks the item's 14px font, not 16. */
        if (item.iconEm) iconEl.style.fontSize = "1em";
      }
      if (iconEl) button.appendChild(iconEl);
      if (item.status) button.appendChild(tabStatusElement(item.status));
      const labelWrap = node("span", "min-w-0 flex-1");
      labelWrap.appendChild(node("span", "block truncate", item.label));
      button.appendChild(labelWrap);
      if (checkable) {
        const check = node("i", "ml-auto icon-[lucide--check]" + (item.checked ? "" : " invisible"));
        check.setAttribute("data-testid", "menu-item-indicator");
        button.appendChild(check);
      }
      button.addEventListener("click", (clickEvent) => {
        clickEvent.stopPropagation();
        closeMenu(menu);
        if (!item.disabled) item.command();
      });
      menu.appendChild(button);
    }

    (st().shell?.root || document.body).appendChild(menu);
    const rect = typeof menu.getBoundingClientRect === "function"
      ? menu.getBoundingClientRect() : { width: 224, height: 340 };
    let x = event ? event.clientX : 0;
    let y = event ? event.clientY : 0;
    if (opts.anchorEl) {
      /* Reka Menu default side=bottom / align=start with sideOffset 2. */
      const anchorRect = opts.anchorEl.getBoundingClientRect();
      x = anchorRect.left;
      y = anchorRect.bottom + 2;
    }
    menu.style.left = Math.max(0, Math.min(x, window.innerWidth - rect.width - 4)) + "px";
    menu.style.top = Math.max(0, Math.min(y, window.innerHeight - rect.height - 4)) + "px";
    const dismiss = (clickEvent) => {
      if (opts.anchorEl && opts.anchorEl.contains(clickEvent.target)) return;
      if (!menu.contains(clickEvent.target)) closeMenu(menu);
    };
    const onKey = (keyEvent) => {
      if (keyEvent.key === "Escape") { keyEvent.stopPropagation(); closeMenu(menu); }
    };
    menu._icCleanup = () => {
      document.removeEventListener("click", dismiss, true);
      document.removeEventListener("keydown", onKey, true);
      if (opts.onClose) { try { opts.onClose(); } catch (error) { /* no-op */ } }
    };
    setTimeout(() => {
      if (!menu.isConnected) return;
      document.addEventListener("click", dismiss, true);
      document.addEventListener("keydown", onKey, true);
    }, 0);
    return menu;
  }

  /* ComfyMenuButton.vue's menu surface: native menu content/item classes plus
     the host's `.comfy-command-menu` class; anchored under the logo trigger. */
  function showComfyMenu(button) {
    const shell = st().shell;
    const items = [
      { label: t("panel.newCanvas"), icon: "icon-[lucide--plus]", command: () => api().newCanvas() },
      { label: t("sidebar.canvasManage"), icon: "icon-[comfy--workflow]", command: () => togglePanel("canvases") },
      { separator: true },
      { label: t("panel.save"), icon: "icon-[lucide--save]", command: async () => { await api().saveActive(false); } },
      { label: t("panel.saveAs"), icon: "icon-[lucide--save]", command: async () => { await api().saveActive(true); } },
      { separator: true },
      { label: t("settings.settings"), icon: "icon-[lucide--settings]", command: () => NS.settings?.open?.() },
      { label: t("shortcuts.title"), icon: "icon-[lucide--keyboard]", command: () => NS.consolePanel?.toggle?.("shortcuts") },
      { separator: true },
      { label: t("sidebar.exitCanvas"), icon: "icon-[lucide--log-out]", command: () => api().exit() },
    ];
    const resetButton = () => {
      button.dataset.state = "closed";
      button.setAttribute("aria-expanded", "false");
      button.classList.remove("bg-muted", "hover:bg-muted");
    };
    button.dataset.state = "open";
    button.setAttribute("aria-expanded", "true");
    button.classList.add("bg-muted", "hover:bg-muted");
    if (!shell) { resetButton(); return; }
    shell.comfyMenu = openMenu(null, items, "ic-menu--comfy comfy-command-menu", {
      anchorEl: button,
      onClose: () => {
        resetButton();
        if (shell.comfyMenu && !shell.comfyMenu.isConnected) shell.comfyMenu = null;
      },
    });
  }

  /* Tab menu mirrors WorkflowTab.contextMenuItems + useWorkflowActionsMenu:
     rename, duplicate | separator | save, save-as | separator | close-tab,
     close-left, close-right, close-others. */
  function showTabMenu(event, doc, index, count) {
    const isFirst = index === 0;
    const isLast = index === count - 1;
    const items = [
      { label: t("panel.rename"), icon: "icon-[lucide--pencil]", disabled: !doc.saved, command: () => api().renameDoc(doc.id) },
      { label: t("panel.copyCanvas"), icon: "icon-[lucide--copy]", command: () => api().duplicateDoc(doc.id) },
      { separator: true },
      { label: t("panel.save"), icon: "icon-[lucide--save]", command: async () => {
        if (api().activeId() !== doc.id) api().switchDoc(doc.id);
        await api().saveActive(false);
      } },
      { label: t("panel.saveAs"), icon: "icon-[lucide--save]", command: async () => {
        if (api().activeId() !== doc.id) api().switchDoc(doc.id);
        await api().saveActive(true);
      } },
      { separator: true },
      { label: t("panel.closeTab"), icon: "icon-[lucide--x]", command: () => api().closeDoc(doc.id) },
      /* WorkflowTab.vue: close-left/right/others use `overlayIcon` — a lucide x
         cross with a 0.5em direction arrow pinned bottom-right (arrow-left /
         arrow-right / move-horizontal), outlined for legibility. Mirrored verbatim. */
      {
        label: t("panel.closeTabsLeft"),
        overlayIcon: {
          mainIcon: "icon-[lucide--x]", subIcon: "icon-[lucide--arrow-left]",
          positionX: "right", positionY: "bottom", subIconScale: 0.5,
        },
        disabled: isFirst, command: () => api().closeDocsAt(doc.id, "left"),
      },
      {
        label: t("panel.closeTabsRight"),
        overlayIcon: {
          mainIcon: "icon-[lucide--x]", subIcon: "icon-[lucide--arrow-right]",
          positionX: "right", positionY: "bottom", subIconScale: 0.5,
        },
        disabled: isLast, command: () => api().closeDocsAt(doc.id, "right"),
      },
      {
        label: t("panel.closeOtherTabs"),
        overlayIcon: {
          mainIcon: "icon-[lucide--x]", subIcon: "icon-[lucide--move-horizontal]",
          positionX: "right", positionY: "bottom", subIconScale: 0.5,
        },
        disabled: isFirst && isLast, command: () => api().closeDocsAt(doc.id, "others"),
      },
    ];

    openMenu(event, items, "ic-menu--tab");
  }

  /* Canvas row menu: same surface and same rename/duplicate semantics as the
     tab menu — rename asks for a name, duplicate copies straight away under
     "<name> (Copy)" and opens the copy. Item order follows the native tree
     menu (rename, delete, duplicate) with no separator and no red delete. */
  function showCanvasMenu(event, canvas, reload, names) {
    const uniqueCanvasName = (base) => {
      const taken = new Set((names || []).map((entry) => entry.name));
      let name = base;
      let counter = 2;
      while (taken.has(name)) {
        name = `${base} (${counter})`;
        counter += 1;
      }
      return name;
    };
    const items = [
      { label: t("panel.rename"), icon: "icon-[lucide--pencil]", command: async () => {
        const value = await api().promptDialog({
          title: t("panel.renameCanvas"), message: t("panel.canvasName"), defaultValue: canvas.name,
        });
        if (value === null || !String(value).trim()) return;
        const entered = String(value).trim();
        if (entered === canvas.name) return;
        const name = api().normalizeCanvasName(entered);
        if (!name) { api().toast("error", t("panel.renameFailed"), t("core.invalidCanvasName")); return; }
        if (name === canvas.name) return;
        if (name !== entered) api().toast("info", t("core.canvasNameAdjusted", { name }), "", 5000);
        try {
          await api().renameCanvas(canvas.name, name);
          await reload();
        } catch (error) { api().toast("error", t("panel.renameFailed"), String(error?.message || error)); }
      } },
      { label: t("panel.delete"), icon: "icon-[lucide--trash-2]", command: async () => {
        const ok = await api().confirmDialog({
          title: t("panel.deleteCanvas"), message: t("panel.confirmDeleteNamed", { name: canvas.name }), hint: t("panel.actionCannotUndone"),
          type: "delete", key: "infcanvas-delete-canvas",
        });
        if (!ok) return;
        try {
          await backend().remove(canvas.name);
          await reload();
        } catch (error) { api().toast("error", t("panel.deleteFailed"), String(error)); }
      } },
      /* 复制 ≠ 保存: the copy opens as an unsaved tab, nothing is written to
         disk, and the canvas list therefore gains no new row. */
      { label: t("panel.copyCanvas"), icon: "icon-[lucide--copy]", command: async () => {
        const base = String(canvas.name).replace(/\s*\(\d+\)$/, "");
        const name = uniqueCanvasName(base + " (Copy)");
        try {
          await api().duplicateCanvas(canvas.name, name, (names || []).map((entry) => entry.name));
        } catch (error) { api().toast("error", t("panel.duplicateFailed"), String(error)); }
      } },
    ];
    openMenu(event, items);
  }

  /* One popover drives both node lists:
       - double click on empty canvas -> every registered type (only the 8
         infcanvas types; ComfyUI's node search box is what we deliberately
         replaced, see onCanvasEvent in infcanvas-core.js);
       - releasing a wire over empty canvas -> ONLY the types that can take
         that wire, picked by infcanvas-flow.js.
     `options.specs` limits the list, `options.title` adds a caption and
     `options.onPick(spec)` replaces the default "create at the pointer".
     The menu surface is the one menuStyles.ts defines for ComfyUI's own
     context menus, so it reads as part of the host UI. */
  function showNodePickMenu(anchor, options = {}) {
    document.querySelectorAll(".ic-menu").forEach((menu) => menu.remove());
    const menu = node("div", NATIVE_MENU_CONTENT + " ic-menu ic-node-menu");
    menu.id = options.id || "infcanvas-node-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", options.label || t("shortcuts.addNode"));

    const allowed = options.specs ? new Set(options.specs.map((spec) => spec.type)) : null;
    /* Same three groups and SPECS order as the sidebar node library:
       generators / extensions / materials. Divider only BETWEEN adjacent
       non-empty groups — no per-group headings, no top or trailing divider. */
    const specs = (NS.SPECS || []).filter((entry) => !allowed || allowed.has(entry.type));
    menu.appendChild(node("div", "ic-menu-section", options.title || t("shortcuts.addNode")));
    let firstGroup = true;
    for (const group of NODE_LIBRARY_GROUPS) {
      const inGroup = specs.filter(group.match);
      if (!inGroup.length) continue;
      if (!firstGroup) menu.appendChild(node("div", NATIVE_MENU_SEP + " ic-menu-sep"));
      firstGroup = false;
      for (const spec of inGroup) {
        const block = extensionBlockOf(spec);
        const button = node("button", NATIVE_MENU_ITEM + " ic-menu-item");
        button.type = "button";
        button.setAttribute("role", "menuitem");
        if (block) {
          button.dataset.disabled = "true";
          button.setAttribute("aria-disabled", "true");
          button.style.opacity = "0.5";
          button.style.cursor = "not-allowed";
          bindTip(button, block);
        }
        button.insertAdjacentHTML("beforeend", nodeIconHtml(spec.kind));
        const specLabel = node("span", "min-w-0 flex-1");
        specLabel.appendChild(node("span", "block truncate", t(spec.title)));
        button.appendChild(specLabel);
        button.addEventListener("click", (clickEvent) => {
          clickEvent.stopPropagation();
          /* A blocked extension entry stays open and explains the one-slot
             rule instead of starting placement that would be refused. */
          const denied = extensionBlockOf(spec);
          if (denied) { api().toast("warning", t("prompt.cannotConnect"), denied); return; }
          /* A pick hands off to a placement flow (ghost follows the pointer), so
             DON'T dismiss the frozen wire here — only real cancellation does. */
          closeMenu(false);
          if (options.onPick) { options.onPick(spec, clickEvent); return; }
          /* Menu picks now use the same live placement as a wire drop: the node
             follows the pointer and the FINAL left click decides both position
             and group membership. Fall back only if the flow bridge is absent. */
          const begin = NS.flow?.state?.placementActions?.beginPlacement;
          if (begin && Array.isArray(anchor.world)) {
            begin(spec, null, { x: anchor.world[0], y: anchor.world[1] });
            return;
          }
          api().addNodeByType(spec.type, anchor.world);
        });
        menu.appendChild(button);
      }
    }
    if (!menu.querySelector(".ic-menu-item")) {
      menu.appendChild(node("div", "ic-menu-empty", t("panel.noConnectableNodes")));
    }

    /* Double-click "添加节点" only: a 添加资源 section with one 上传 action.
       Clicking opens the native file picker; picked files are uploaded and
       turned into nodes at the menu's world position (same path as drop). */
    if (options.withAssets) {
      menu.appendChild(node("div", NATIVE_MENU_SEP + " ic-menu-sep"));
      menu.appendChild(node("div", "ic-menu-section", t("panel.addResource")));
      const upload = node("button", NATIVE_MENU_ITEM + " ic-menu-item");
      upload.type = "button";
      upload.setAttribute("role", "menuitem");
      upload.insertAdjacentHTML("beforeend", nodeIconHtml("upload"));
      const upLabel = node("span", "min-w-0 flex-1");
      upLabel.appendChild(node("span", "block truncate", t("image.upload")));
      upload.appendChild(upLabel);
      upload.addEventListener("click", (clickEvent) => {
        clickEvent.stopPropagation();
        closeMenu();
        const w = anchor.world || [0, 0];
        api()?.pickFiles?.({ x: w[0], y: w[1] });
      });
      menu.appendChild(upload);
    }

    const root = st().shell?.root || document.body;
    root.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    const x = Number.isFinite(anchor.clientX) ? anchor.clientX : 0;
    const y = Number.isFinite(anchor.clientY) ? anchor.clientY : 0;
    menu.style.left = Math.max(4, Math.min(x, window.innerWidth - rect.width - 4)) + "px";
    menu.style.top = Math.max(4, Math.min(y, window.innerHeight - rect.height - 4)) + "px";

    function closeMenu(dismiss = true) {
      menu.remove();
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("wheel", closeMenu, true);
      if (dismiss && options.onDismiss) options.onDismiss();
    }
    function onOutside(event) {
      if (!menu.contains(event.target)) closeMenu();
    }
    function onKey(event) {
      if (event.key === "Escape") { event.stopPropagation(); closeMenu(); }
    }
    setTimeout(() => {
      if (!document.body.contains(menu)) return;
      document.addEventListener("pointerdown", onOutside, true);
      document.addEventListener("keydown", onKey, true);
      // Wheel over the canvas zooms; the menu would stay pinned to stale
      // screen coordinates, so dismiss it like ComfyUI's own popovers do.
      document.addEventListener("wheel", closeMenu, true);
    }, 0);
    return menu;
  }

  /* Double-click on empty canvas: every node type, at the pointer. */
  function showAddNodeMenu(anchor) {
    return showNodePickMenu(anchor, { withAssets: true });
  }
  /* Wire released over empty canvas: only the types that can take it. The
     candidate list and the "create + connect" step both live in
     infcanvas-flow.js — this is the surface. */
  function showConnectNodeMenu(anchor) {
    return showNodePickMenu(anchor, {
      id: "infcanvas-connect-menu",
      label: t("panel.wireNewNode"),
      title: t("panel.connectNewNode"),
      specs: anchor.specs || [],
      onPick: anchor.onPick,
      onDismiss: anchor.onDismiss,
    });
  }

  /* WorkflowTab.vue markup. Tabs are reconciled in place like Vue's keyed
     v-for so the surviving DOM keeps its class/attribute patches: when a tab
     is added or activated, the old active tab flips shrink-0 -> shrink and
     `transition-[flex-shrink]` compresses the strip over 200ms instead of
     snapping after a full rebuild. */
  const TAB_WRAP_CLASS =
    "workflow-tab group/tab relative h-full min-w-22.5 " +
    "motion-safe:transition-[flex-shrink] motion-safe:duration-200 motion-safe:ease-out";
  const TAB_TRIGGER_CLASS =
    "inline-flex h-full w-full shrink-0 cursor-pointer items-center justify-center gap-0 " +
    "rounded-lg border-none bg-transparent px-2 py-2 text-sm whitespace-nowrap " +
    "text-muted-foreground transition-all duration-200 outline-none " +
    "focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 " +
    "data-[state=active]:bg-secondary data-[state=active]:text-foreground " +
    "data-[state=inactive]:hover:bg-secondary/50";
  const TAB_CLOSE_CLASS =
    NATIVE_BTN_BASE.replace("relative ", "") +
    " absolute top-1/2 right-2 size-4 -translate-y-1/2 rounded-none p-0 " +
    "bg-transparent text-muted-foreground hover:bg-accent " +
    "group-focus-within/tab:visible group-hover/tab:visible close-button";
  /* WorkflowTabs.vue TabsList overflow tail pseudo element. */
  const TAB_LIST_AFTER = [
    "after:-ml-1", "after:h-px", "after:w-px", "after:shrink-0", "after:content-['']",
  ];

  function createDirtyIndicator() {
    const dot = node("span",
      "absolute top-1/2 right-[calc(100%+0.25rem)] z-10 size-2 -translate-y-1/2 rounded-full " +
      "group-focus-within/tab:right-[max(calc(100%+0.25rem),1rem)] " +
      "group-hover/tab:right-[max(calc(100%+0.25rem),1rem)] " +
      "@max-[0.25rem]/close-space:group-focus-within/tab:invisible " +
      "@max-[0.25rem]/close-space:group-hover/tab:invisible");
    dot.setAttribute("data-testid", "workflow-dirty-indicator");
    return dot;
  }

  /* Create the static tab bar scaffold once (strip, list, overflow menu
     button, new-tab button); later renders only reconcile the tab nodes. */
  function ensureTabShell(bar) {
    let strip = bar.querySelector('[data-testid="workflow-tab-strip"]');
    if (strip) {
      return { strip, list: strip.querySelector('[data-testid="workflow-tabs-list"]') };
    }
    /* WorkflowTabs.vue: scroll strip (no-drag scrollbar-thin ...) wrapping the
       TabsList (.workflow-tabs flex flex-nowrap gap-1). */
    strip = node("div",
      "no-drag scrollbar-thin scrollbar-thumb-smoke-500/50 scrollbar-track-transparent " +
      "overflow-x-auto overflow-y-hidden");
    strip.setAttribute("data-testid", "workflow-tab-strip");
    /* WorkflowTabs.vue @transitionend=handleTabResize: once the flex-shrink
       animation settles, re-check overflow and keep the active tab visible. */
    strip.addEventListener("transitionend", (event) => {
      if (event.propertyName !== "flex-shrink") return;
      syncOverflow();
      revealActiveTab();
    });
    /* Block-level flex container: item flex-shrink compresses tabs down to
       min-w-22.5 before anything overflows into the strip's scrollbar. */
    const list = node("div", "workflow-tabs flex h-full flex-nowrap items-center gap-1");
    list.setAttribute("data-testid", "workflow-tabs-list");
    strip.appendChild(list);
    bar.appendChild(strip);

    /* WorkflowOverflowMenu.vue: rendered only while the strip overflows. */
    const overflowWrap = node("div", "shrink-0 self-center ic-tab-overflow-wrap");
    overflowWrap.style.display = "none";
    const overflow = node("button",
      NATIVE_BTN_BASE + " bg-transparent text-muted-foreground hover:bg-accent " +
      "size-8 rounded-lg ic-tab-overflow");
    overflow.type = "button";
    overflow.setAttribute("aria-label", t("panel.moreCanvases"));
    overflow.setAttribute("aria-haspopup", "menu");
    overflow.setAttribute("aria-expanded", "false");
    overflow.innerHTML = '<i class="icon-[lucide--ellipsis]" aria-hidden="true"></i>';
    bindTip(overflow, () => t("panel.moreCanvases"));
    overflow.addEventListener("click", (clickEvent) => {
      clickEvent.stopPropagation();
      showTabOverflowMenu(overflow);
    });
    overflowWrap.appendChild(overflow);
    bar.appendChild(overflowWrap);

    /* WorkflowTabs.vue: Button variant=muted-textonly size=icon + plus size-6. */
    const add = node("button",
      NATIVE_BTN_BASE + " bg-transparent text-muted-foreground hover:bg-accent " +
      "size-8 rounded-lg shrink-0 self-center no-drag new-blank-workflow-button");
    add.type = "button";
    add.innerHTML = '<i class="icon-[lucide--plus] size-6" aria-hidden="true"></i>';
    bindTip(add, () => t("panel.newCanvas"));
    add.addEventListener("click", () => api().newCanvas());
    bar.appendChild(add);
    /* The exit-canvas button moved to the far left of the top monitor bar (see
       infcanvas-monitor.js); the tab bar no longer keeps a second exit entry. */
    return { strip, list };
  }

  /* WorkflowTab.vue DOM for one doc; handlers read dataset.id live so nodes
     survive reorder/rename without rebinding. */
  function createTab(doc) {
    /* WorkflowTab.vue wrapper: group/tab + shrink-0 when active, shrink else. */
    const tab = node("div", TAB_WRAP_CLASS);
    tab.dataset.id = doc.id;
    tab.setAttribute("data-testid", "workflow-tab");
    tab.draggable = true;

    /* TabsTrigger.vue + WorkflowTab's `h-full w-full gap-0 px-2 py-2`:
       the trigger base classes with the size overrides cn() would keep. */
    const trigger = node("button", TAB_TRIGGER_CLASS);
    trigger.type = "button";
    trigger.setAttribute("role", "tab");
    trigger.setAttribute("data-slot", "tabs-trigger");

    /* WorkflowTab.vue: leading flex-1, centred label group, trailing flex-1
       close-space that holds the unsaved dot and sits under the close button. */
    trigger.appendChild(node("span", "flex-1"));
    const middle = node("span", "inline-flex min-w-0 items-center gap-2");
    middle.appendChild(node("span",
      "workflow-label inline-block max-w-[150px] truncate font-inter text-sm leading-none font-normal text-inherit"));
    const statusSlot = node("span",
      "order-first inline-flex size-4 shrink-0 items-center justify-center");
    statusSlot.setAttribute("data-testid", "workflow-tab-status-slot");
    statusSlot.setAttribute("aria-hidden", "true");
    statusSlot.dataset.kind = "";
    middle.appendChild(statusSlot);
    middle.appendChild(node("span", "size-4 shrink-0"));
    trigger.appendChild(middle);
    trigger.appendChild(node("span", "@container/close-space relative flex-1 self-stretch"));
    tab.appendChild(trigger);

    /* Button variant=muted-textonly size=unset with WorkflowTab's placement
       overrides; closeButtonVisibility = active && !unsaved ? visible : invisible. */
    const close = node("button", TAB_CLOSE_CLASS);
    close.type = "button";
    close.setAttribute("data-testid", "close-workflow-button");
    bindTip(close, () => t("panel.closeTab"));
    close.innerHTML = '<i data-testid="close-workflow-icon" class="icon-[lucide--x]" aria-hidden="true"></i>';
    close.addEventListener("click", (clickEvent) => {
      clickEvent.stopPropagation();
      api().closeDoc(tab.dataset.id);
    });
    tab.appendChild(close);

    tab.addEventListener("click", () => {
      if (tabJustDragged) { tabJustDragged = false; return; }
      api().switchDoc(tab.dataset.id);
    });
    tab.addEventListener("auxclick", (auxEvent) => {
      if (auxEvent.button === 1) { auxEvent.preventDefault(); api().closeDoc(tab.dataset.id); }
    });
    tab.addEventListener("contextmenu", (menuEvent) => {
      menuEvent.preventDefault();
      const docs = st().docs || [];
      const index = docs.findIndex((entry) => entry.id === tab.dataset.id);
      if (index < 0) return;
      showTabMenu(menuEvent, docs[index], index, docs.length);
    });
    /* WorkflowTab.vue usePragmaticDraggable / Droppable -> reorderWorkflows. */
    tab.addEventListener("dragstart", (dragEvent) => {
      if (!dragEvent.dataTransfer) return;
      tabDragId = tab.dataset.id;
      tabJustDragged = false;
      dragEvent.dataTransfer.effectAllowed = "move";
      dragEvent.dataTransfer.setData("text/plain", tab.dataset.id);
    });
    tab.addEventListener("dragover", (dragEvent) => {
      if (!tabDragId || tabDragId === tab.dataset.id) return;
      dragEvent.preventDefault();
      if (dragEvent.dataTransfer) dragEvent.dataTransfer.dropEffect = "move";
    });
    tab.addEventListener("drop", (dragEvent) => {
      if (!tabDragId || tabDragId === tab.dataset.id) return;
      dragEvent.preventDefault();
      const from = tabDragId;
      tabDragId = null;
      tabJustDragged = true;
      setTimeout(() => { tabJustDragged = false; }, 0);
      api().reorderDoc?.(from, tab.dataset.id);
    });
    tab.addEventListener("dragend", () => { tabDragId = null; });
    return tab;
  }

  function docShowsUnsavedIndicator(doc) {
    const check = NS.api?.showsUnsavedIndicator;
    return check ? !!check(doc) : !!(doc && doc.dirty);
  }

  /* Vue-style patch for an existing tab node: only the classes/attributes that
     differ from the previous state are flipped, so the wrapper's flex-shrink
     transition runs between active and inactive. */
  function updateTab(tab, doc, active) {
    const wrapClass = TAB_WRAP_CLASS + (active ? " shrink-0" : " shrink");
    if (tab.className !== wrapClass) tab.className = wrapClass;
    const trigger = tab.querySelector('[role="tab"]');
    trigger.dataset.state = active ? "active" : "inactive";
    trigger.setAttribute("aria-selected", active ? "true" : "false");
    trigger.tabIndex = active ? 0 : -1;

    const label = tab.querySelector(".workflow-label");
    const name = doc.name || t("core.unsavedCanvasName");
    if (label.textContent !== name) label.textContent = name;

    const showUnsaved = docShowsUnsavedIndicator(doc);
    const closeSpace = trigger.querySelector('[class*="@container/close-space"]');
    let dot = closeSpace.querySelector('[data-testid="workflow-dirty-indicator"]');
    if (showUnsaved) {
      if (!dot) { dot = createDirtyIndicator(); closeSpace.appendChild(dot); }
      dot.classList.toggle("bg-foreground", active);
      dot.classList.toggle("bg-muted-foreground", !active);
    } else if (dot) {
      dot.remove();
    }

    const close = tab.querySelector('[data-testid="close-workflow-button"]');
    const showClose = active && !showUnsaved;
    close.classList.toggle("visible", showClose);
    close.classList.toggle("invisible", !showClose);
    close.setAttribute("aria-label", t("panel.closeTab"));
  }

  function renderTabs() {
    const bar = st().tabsHost;
    if (!bar) return;
    const { strip, list } = ensureTabShell(bar);
    const docs = st().docs || [];
    const activeId = st().activeId;
    const docsSig = docs.map((doc) => doc.id + ":" + (doc.name || "")).join("|");
    if (docsSig !== tabDocsSig) {
      closeAllMenus();
      tabDocsSig = docsSig;
    }
    const existing = new Map();
    for (const tab of [...list.children]) existing.set(tab.dataset.id, tab);
    for (let index = 0; index < docs.length; index += 1) {
      const doc = docs[index];
      let tab = existing.get(doc.id);
      if (tab) existing.delete(doc.id);
      else tab = createTab(doc);
      updateTab(tab, doc, doc.id === activeId);
      const current = list.children[index] || null;
      if (current !== tab) list.insertBefore(tab, current);
    }
    for (const tab of existing.values()) tab.remove();

    syncTabStatuses();
    if (typeof ResizeObserver === "function" && !tabObserver) {
      tabObserver = new ResizeObserver(() => {
        if (!st().tabsHost) return;
        syncOverflow();
        revealActiveTab();
      });
      tabObserver.observe(strip);
    }
    requestAnimationFrame(() => {
      if (!st().tabsHost) return;
      syncOverflow();
      revealActiveTab();
    });
  }


  /* --------------------------- drawer panels ----------------------------- */

  function isCurrent(container, key) {
    return st().panelKey === key
      && st().panelBody === container
      && document.body.contains(container);
  }

  /* Shared by rail clicks and the A/N/M/C mnemonics: pressing the same key
     again closes the drawer, exactly like clicking the button a second time. */
  function togglePanel(key) {
    setPanel(st().panelKey === key ? null : key);
  }

  function setPanel(key) {
    const state = st();
    const shell = state.shell;
    if (!shell) return;
    /* Gallery owns document/window listeners + body-portaled popovers. Tear the
       previous instance down before its host is cleared (or before switching
       to a different panel), otherwise those listeners pile up on every switch. */
    if (state.panelKey === "job-history" && key !== "job-history") {
      try { NS.controls?.closeTaskList?.(); } catch (e) { /* no-op */ }
    }
    if (galleryCleanup) { galleryCleanup(); galleryCleanup = null; }
    closeLoraLightbox();
    closeLoraFolderMenu();
    closeLoraViewMenu();
    shell.panelBody.classList.remove("ic-gallery-host");
    /* BaseWorkflowsSidebarTab's onMounted focuses the SearchInput. Mirror that
       once per switch into the canvas panel — not on every refreshPanels()
       re-render, which would yank the caret away while typing. */
    if (key === "canvases" && state.panelKey !== "canvases") focusCanvasSearch = true;
    state.panelKey = key;
    state.panelToken = (state.panelToken || 0) + 1;
    shell.root.classList.toggle("has-panel", !!key);
    applySidebarState();
    shell.rescheduleSidebarOverflow?.();
    for (const [itemKey, button] of shell.buttons) {
      const selected = !!key && itemKey === key;
      /* .side-bar-button-selected is SidebarIcon.vue's own global rule */
      button.classList.toggle("side-bar-button-selected", selected);
      button.classList.toggle("is-active", selected);
    }
    const panelTitleText = key ? t(PANEL_TITLES[key] || "") : "";
    shell.panelTitle.textContent = panelTitleText;
    if (panelTitleText) shell.panelTitle.setAttribute("title", panelTitleText);
    else shell.panelTitle.removeAttribute("title");
    shell.panelRefresh.style.display = key === "canvases" ? "" : "none";
    shell.panelRefresh.onclick = null;
    /* The workflows panel moves its count + refresh into the title-row slot;
       clear it on every switch so they never leak into a different panel. */
    shell.headSlot.replaceChildren();
    shell.panelToolSlot.replaceChildren();
    shell.panelToolSlot.hidden = true;
    /* SidebarTabTemplate #header / #footer slots: only the mounted panel owns
       them, so reset both (children + host class) on every switch. */
    shell.panelHeaderSlot.classList.remove("xog-header");
    shell.panelHeaderSlot.replaceChildren();
    shell.panelFooterSlot.classList.remove("xog-footer");
    shell.panelFooterSlot.replaceChildren();
    shell.panelBody.replaceChildren();
    if (!key) return;
    if (key === "gallery" || key === "media") {
      /* Both panels use the same builder; 媒体 only swaps the output/input
         tabs for a folder chip (mode:media) and lists the chosen folder. The
         header/footer slots mirror native SidebarTabTemplate's #header and
         #footer; the body only hosts the tabpanel + scrolling grid. */
      shell.panelBody.classList.add("ic-gallery-host");
      galleryCleanup = NS.galleryPanel?.mount?.(
          shell.panelBody,
          {
            ...(key === "media" ? { mode: "media" } : {}),
            headerSlot: shell.panelHeaderSlot,
            footerSlot: shell.panelFooterSlot,
            toolSlot: shell.panelToolSlot,
          }
      ) || null;
    } else if (key === "nodes") renderNodeLibrary(shell.panelBody);
    else if (key === "lora") renderLoraLibrary(shell.panelBody);
    else if (key === "prompts") renderPrompts(shell.panelBody);
    else if (key === "canvases") renderCanvasList(shell.panelBody);
    else if (key === "job-history") NS.controls?.renderJobHistoryPanel?.(shell.panelBody, { headerSlot: shell.panelHeaderSlot, toolSlot: shell.panelToolSlot });
  }

  /* Repaint every native-DOM string in the shell when language changes.
     Vue-driven nodes react on their own through the shared lang ref. */
  function repaintLocale() {
    try { NS.canvasMonitor?.repaintLocale?.(); } catch (error) { /* optional */ }
    try { NS.consolePanel?.repaintLocale?.(); } catch (error) { /* optional */ }
    try { NS.settings?.repaintLocale?.(); } catch (error) { /* optional */ }
    const shell = st().shell;
    if (!shell) return;
    for (const [key, ref] of shell.sideRefs) {
      ref.label.textContent = displayOf(ref.item.label);
      ref.button.setAttribute("aria-label", displayOf(ref.item.tip));
      /* Tooltip text is a function (bindTip), so it re-reads displayOf() on
         each hover — no separate tip element to repaint. */
    }
    if (shell.logoBtn) shell.logoBtn.setAttribute("aria-label", t("panel.menu"));
    if (shell.panel) shell.panel.setAttribute("aria-label", t("panel.sidebar"));
    /* These aria-labels are set once at mount; unlike tooltips they never
       re-resolve, so a language switch leaves the old text behind. */
    const refresh = shell.root?.querySelector('[data-testid="workflows-refresh-button"]');
    if (refresh) refresh.setAttribute("aria-label", t("panel.refreshCanvasList"));
    const sideClose = shell.root?.querySelector('[data-testid="sidebar-close-button"]');
    if (sideClose) sideClose.setAttribute("aria-label", t("panel.closeSidebar"));
    shell.tabbar?.querySelectorAll('[data-testid="close-workflow-button"]').forEach((el) => {
      el.setAttribute("aria-label", t("panel.closeTab"));
    });
    /* Unnamed tabs show a localised fallback; named tabs keep their saved name. */
    shell.tabbar?.querySelectorAll(".workflow-tab .workflow-label").forEach((el) => {
      const doc = st().docs?.find((d) => d.id === el.closest(".workflow-tab")?.dataset?.id);
      if (doc && !doc.name) el.textContent = t("core.unsavedCanvasName");
    });
    /* Re-render the currently open drawer so its static labels switch too. */
    if (st().panelKey) setPanel(st().panelKey);
    /* Tab status badges carry a translated aria-label (WorkflowTabStatus.vue). */
    shell.tabbar?.querySelectorAll('[data-testid="workflow-tab-status"]').forEach((el) => {
      const key = TAB_STATUS_LABEL[el.dataset.status];
      if (key) el.setAttribute("aria-label", t(key));
    });
    const overflow = shell.tabbar?.querySelector(".ic-tab-overflow");
    if (overflow) {
      overflow.setAttribute("aria-label", t("panel.moreCanvases"));
      bindTip(overflow, () => t("panel.moreCanvases"));
    }
    const add = shell.tabbar?.querySelector(".new-blank-workflow-button");
    if (add) bindTip(add, () => t("panel.newCanvas"));
    /* Exit-button label / tooltip are refreshed by canvasMonitor.repaintLocale(). */
  }

  /* Panel chrome follows ComfyUI's SidebarTabTemplate.vue: the title lives in
     the 64px header; the body holds the panel's own content. */
  function panelHeader(hintText) {
    const panel = node("div", "ic-panel");
    if (hintText) panel.appendChild(node("div", "ic-hint", hintText));
    return panel;
  }

  /* Saved prompts drawer. Every visual class below is copied verbatim from
     the host sourcesContent (button.variants.ts default secondary/md,
     Input.vue, Textarea.vue, treeStyles.ts + TreeItem.vue, MenuItemContent.vue,
     NoResultsPlaceholder.vue). Only .ic-* hooks stay for state/listeners. */
  /* Button base + variant=secondary + size=md. The base's rounded-md is
     dropped here because the md size overrides it with rounded-lg (cn() in
     the host does the same merge). */
  const BTN_BASE =
    "relative inline-flex cursor-pointer touch-manipulation appearance-none " +
    "items-center justify-center gap-2 border-none font-inter " +
    "text-sm font-medium whitespace-nowrap transition-colors " +
    "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 " +
    "[&_svg:not([width]):not([height])]:size-4";
  const NATIVE_BTN =
    BTN_BASE + " bg-secondary text-foreground hover:bg-accent " +
    "h-8 rounded-lg p-2 text-xs";
  const NATIVE_INPUT =
    "flex h-10 w-full min-w-0 appearance-none rounded-lg border-none bg-secondary " +
    "px-4 py-2 text-sm text-foreground placeholder:text-muted-foreground " +
    "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "aria-invalid:ring-1 aria-invalid:ring-destructive";
  const NATIVE_TEXTAREA =
    "flex min-h-16 w-full scrollbar-gutter-stable resize-y rounded-lg border-none bg-secondary " +
    "px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground " +
    "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "aria-invalid:ring-1 aria-invalid:ring-destructive";
  /* Native NoResultsPlaceholder.vue structure, reused for empty/load-error. */
  function promptPlaceholder(title, icon) {
    const empty = node("div", NATIVE_EMPTY);
    const inner = node("div", NATIVE_EMPTY_INNER);
    inner.appendChild(node("i", "pi pi-" + icon + " " + NATIVE_EMPTY_ICON));
    inner.appendChild(node("h3", NATIVE_EMPTY_TITLE, title));
    empty.appendChild(inner);
    return empty;
  }

  async function renderPrompts(container) {
    if (!isCurrent(container, "prompts")) return;
    /* No .ic-panel here: its hand-written padding/gap/font would override
       the native utilities below (our injected CSS comes after the host's). */
    const panel = node("div", "ic-prompt-panel flex h-full min-h-0 flex-col gap-2 pb-4 text-sm text-foreground");

    /* SidebarTabTemplate's #header slot in SidebarTopArea form (flex
       items-center gap-2 px-4 py-2 > min-w-0 flex-1): native tabs keep their
       fixed top controls above the scrolling body instead of inside it. */
    const shell = st().shell;
    const header = node("div", "flex items-center gap-2 px-4 py-2");
    const headerCell = node("div", "min-w-0 flex-1");
    const addBtn = node("button", NATIVE_BTN + " w-full");
    addBtn.type = "button";
    addBtn.textContent = t("media.addPrompt");
    headerCell.appendChild(addBtn);
    header.appendChild(headerCell);
    if (shell?.panelHeaderSlot) shell.panelHeaderSlot.replaceChildren(header);
    else panel.appendChild(header);

    /* SidebarTabTemplate's #tool-buttons slot — same native hover-only wrapper
       the LoRA and 资产 panels use for refresh (revealed on sidebar hover or
       focus-within). No backend cache: load() re-reads prompts.json each call. */
    const refresh = shell?.panelToolSlot
      ? node("button", NATIVE_BTN_MUTED_ICON + " ic-prompt-refresh")
      : null;
    if (refresh) {
      refresh.type = "button";
      refresh.setAttribute("data-variant", "muted-textonly");
      bindTip(refresh, () => t("panel.refreshPromptList"), "bottom");
      refresh.setAttribute("aria-label", t("panel.refreshPromptList"));
      refresh.innerHTML = '<i aria-hidden="true" class="icon-[lucide--refresh-cw]"></i>';
      refresh.addEventListener("click", () => { if (!refresh.disabled) load(); });
      shell.panelToolSlot.hidden = false;
      shell.panelToolSlot.replaceChildren(refresh);
    }

    /* The editor is created lazily and toggled, so the list stays put. */
    const editor = node("div", "mx-4 flex flex-col gap-2 hidden");
    const titleInput = node("input", NATIVE_INPUT + " ic-prompt-title");
    titleInput.type = "text";
    titleInput.placeholder = t("media.promptTitle");
    titleInput.setAttribute("aria-label", t("media.promptTitle"));
    const textInput = node("textarea", NATIVE_TEXTAREA);
    textInput.placeholder = t("media.promptText");
    textInput.setAttribute("aria-label", t("media.promptText"));
    textInput.rows = 5;
    const actions = node("div", "flex justify-end gap-2");
    const saveBtn = node("button", NATIVE_BTN + " ic-prompt-save");
    saveBtn.type = "button";
    saveBtn.textContent = t("panel.save");
    const cancelBtn = node("button", NATIVE_BTN + " ic-prompt-cancel");
    cancelBtn.type = "button";
    cancelBtn.textContent = t("api.cancel");
    actions.appendChild(saveBtn);
    actions.appendChild(cancelBtn);
    editor.appendChild(titleInput);
    editor.appendChild(textInput);
    editor.appendChild(actions);
    panel.appendChild(editor);

    /* TreeExplorer.vue uses "tree-explorer px-2"; buttons/editor keep the
       native 16px search-box inset, the tree itself the native 8px inset. */
    const list = node("div", "tree-explorer scrollbar-custom flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-2");
    panel.appendChild(list);
    container.replaceChildren(panel);

    /* null = adding a new prompt; a string id = editing that prompt. */
    let editingId = null;
    const openEditor = (item = null) => {
      editingId = item ? item.id : null;
      editor.classList.remove("hidden");
      titleInput.value = item ? (item.title || "") : "";
      textInput.value = item ? (item.text || "") : "";
      titleInput.focus();
    };
    const closeEditor = () => { editor.classList.add("hidden"); editingId = null; };
    addBtn.addEventListener("click", () => openEditor(null));
    cancelBtn.addEventListener("click", closeEditor);

    saveBtn.addEventListener("click", async () => {
      const title = titleInput.value.trim();
      const text = textInput.value;
      if (!title && !text.trim()) {
        api().toast("error", t("media.titlePromptCannotBothEmpty"));
        return;
      }
      saveBtn.disabled = true;
      try {
        if (editingId) {
          await api().updatePrompt(editingId, title, text);
        } else {
          await api().addPrompt(title, text);
        }
        closeEditor();
        await load();
      } catch (error) {
        api().toast("error", t("media.saveFailed"), String(error?.message || error));
      } finally {
        saveBtn.disabled = false;
      }
    });

    const load = async () => {
      if (!isCurrent(container, "prompts")) return;
      if (refresh) {
        refresh.disabled = true;
        refresh.setAttribute("aria-busy", "true");
        refresh.querySelector("i")?.classList.add("animate-spin");
      }
      let items = [];
      try {
        const data = await api().listPrompts();
        items = Array.isArray(data?.items) ? data.items : [];
      } catch (error) {
        if (refresh) {
          refresh.disabled = false;
          refresh.removeAttribute("aria-busy");
          refresh.querySelector("i")?.classList.remove("animate-spin");
        }
        list.replaceChildren(promptPlaceholder(t("media.couldNotLoadPrompts"), "exclamation-triangle"));
        return;
      }
      if (refresh) {
        refresh.disabled = false;
        refresh.removeAttribute("aria-busy");
        refresh.querySelector("i")?.classList.remove("animate-spin");
      }
      if (!isCurrent(container, "prompts")) return;
      if (!items.length) {
        list.replaceChildren(promptPlaceholder(t("media.noSavedPromptsYet"), "file"));
        return;
      }
      list.replaceChildren();
      for (const item of items) {
        /* TreeItem.vue leaf: size-5 chevron placeholder, then slot icon,
           then the flex-1 node host. TreeExplorerTreeNode.vue supplies the
           label wrapper; only the two stacked text lines are ours, built
           from native utilities. */
        const row = node("div", NATIVE_TREE_ROW + " ic-prompt-item");
        row.appendChild(node("span", NATIVE_TREE_CHEVRON));
        const iconWrap = node("span", NATIVE_TREE_ICON_WRAP);
        iconWrap.appendChild(node("i", "pi pi-file " + NATIVE_TREE_ICON));
        row.appendChild(iconWrap);
        const rowHost = node("div", NATIVE_TREE_NODE_HOST);
        const treeNode = node("div", NATIVE_TREE_NODE);
        const content = node("div", NATIVE_TREE_CONTENT);
        const body = node("div", "flex min-w-0 flex-1 flex-col");
        /* Keep the original newlines; line-clamp-3 is ComfyUI's own utility. */
        body.appendChild(node("div", "block min-w-0 truncate text-sm text-foreground",
          item.title || t("media.untitled")));
        body.appendChild(node("div",
          "line-clamp-3 min-w-0 wrap-anywhere whitespace-pre-wrap text-xs text-muted-foreground",
          String(item.text || "").trim()));
        content.appendChild(body);
        treeNode.appendChild(content);
        rowHost.appendChild(treeNode);
        row.appendChild(rowHost);

        const copyPrompt = async () => {
          try {
            await navigator.clipboard.writeText(String(item.text || ""));
          } catch (error) {
            api().toast("error", t("media.couldNotCopyPrompt"), String(error?.message || error));
          }
        };
        const editPrompt = () => openEditor(item);
        const deletePrompt = async () => {
          const ok = await api().confirmDialog({
            title: t("media.deletePrompt"),
            message: t("panel.confirmDeleteNamed", { name: item.title || t("media.untitled") }),
            type: "delete", key: "infcanvas-delete-prompt",
          });
          if (ok !== true) return;
          try {
            await api().removePrompt(item.id);
            await load();
          } catch (error) {
            api().toast("error", t("panel.deleteFailed"), String(error?.message || error));
          }
        };
        /* Same context-menu surface as the tab / canvas / node menus. */
        row.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          event.stopPropagation();
          openMenu(event, [
            { label: t("media.copyPrompt"), icon: "icon-[lucide--copy]", command: copyPrompt },
            { label: t("media.editPrompt"), icon: "icon-[lucide--pencil]", command: editPrompt },
            { label: t("media.deletePrompt"), icon: "icon-[lucide--trash-2]", command: deletePrompt },
          ]);
        });
        list.appendChild(row);
      }
    };
    await load();
  }

  /* ---- LoRA library ---------------------------------------------------------
     List models from all ComfyUI lora dirs (via backend folder_paths, including
     extra_model_paths shared dirs), auto-grouped by subfolder, with same-stem previews.
     Clicking a card only opens an enlarged preview; nothing is added to the canvas.
     Backend /infcanvas/loras returns items[{name,file,stem,subfolder,category,preview}];
     preview is a same-stem image relative path, read via the /infcanvas/lora/preview proxy. */
  /* Previews may be same-basename images OR videos (.mp4/.webm). The backend
     already proxies both; the UI must pick the right media element or a video
     fed to <img> shows as a broken image. */
  function isLoraVideo(preview) {
    return !!preview && /\.(mp4|webm)$/i.test(preview);
  }
  /* LoRA previews reuse the 资产 panel's MediaLightbox singleton, so panel
     switches only need to close that shared dialog — no LoRA-owned overlay. */
  function closeLoraLightbox() {
    NS.galleryPanel?.closeLightbox?.();
  }
  /* Folder dropdown is portaled to #infcanvas-root (fixed) so the panel's
     overflow never clips it. Track it module-wide so setPanel / lightbox can
     tear it down (and unbind document listeners) on every panel switch. */
  let loraFolderMenu = null;
  function closeLoraFolderMenu() {
    if (!loraFolderMenu) return;
    const m = loraFolderMenu;
    m.el.remove();
    document.removeEventListener("pointerdown", m.onDown, true);
    window.removeEventListener("keydown", m.onKey, true);
    if (m.btn) { m.btn.setAttribute("aria-expanded", "false"); m.btn.dataset.state = "closed"; }
    loraFolderMenu = null;
  }
  /* View-switcher popover (native MediaAssetSettingsMenu): kept local to the
     panel, hidden rather than removed so its item/check DOM stays bound. */
  let loraViewMenu = null;
  function closeLoraViewMenu() {
    if (!loraViewMenu) return;
    const m = loraViewMenu;
    m.el.hidden = true;
    m.btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", m.onDown, true);
    window.removeEventListener("keydown", m.onKey, true);
    loraViewMenu = null;
  }
  /* LoRA pinned items — names promoted to the top of the library. Stored as
     an ordered array (oldest pin first) in per-user prefs, like the view mode. */
  const LORA_PIN_KEY = "xcat.lora.pinned";
  function getLoraPinned() {
    const v = NS.prefs?.get(LORA_PIN_KEY, []);
    return Array.isArray(v) ? v.filter((n) => typeof n === "string") : [];
  }
  function setLoraPinned(names) { NS.prefs?.set(LORA_PIN_KEY, names); }
  function toggleLoraPin(name) {
    const pinned = getLoraPinned();
    const i = pinned.indexOf(name);
    if (i >= 0) pinned.splice(i, 1);
    else pinned.push(name);
    setLoraPinned(pinned);
    return i < 0;
  }
  function isLoraPinned(name) { return getLoraPinned().indexOf(name) >= 0; }

  /* LoRA view mode mirrors the gallery's three modes, under its own prefs key. */
  const LORA_VIEW_KEY = "xcat.lora.view";
  const LORA_VIEW_MODES = ["list", "grid-small", "grid"];
  function getLoraViewMode() {
    const v = NS.prefs?.get(LORA_VIEW_KEY, "");
    return LORA_VIEW_MODES.includes(v) ? v : "grid-small";
  }
  function loraGridColumns(mode) {
    const minWidth = mode === "grid-small" ? 128 : 240;
    return `repeat(auto-fill, minmax(min(${minWidth}px, 30vw), 1fr))`;
  }
  /* LoRA items have no /xcat/gallery/prompt metadata, so the shared lightbox
     gets a native info column supplied by this panel and hides the gallery's
     delete action. Preview URLs are minted by the same backend proxy. */
  function loraLightboxFile(it) {
    const preview = it.preview || "";
    const previewName = preview.split("/").pop().split("\\").pop() || (it.stem || "preview");
    return {
      id: it.name,
      title: it.name,
      filename: previewName,
      metaText: it.category || t("panel.lora"),
      kind: isLoraVideo(preview) ? "video" : (preview ? "image" : "other"),
      url: preview ? backend().loraPreviewUrl(preview) : "",
    };
  }

  /* Sidecar metadata (``<stem>.metadata.json``) is richer than the gallery's
     PNG prompt graph. Cache it per lora name so paging back is instant and a
     single request is shared by repeated opens. Failures are not cached so a
     later open retries. */
  const loraDetailCache = new Map();
  const loraDetailPending = new Map();
  function ensureLoraDetail(name) {
    const key = String(name || "");
    if (!key || loraDetailCache.has(key)) return Promise.resolve(loraDetailCache.get(key) || null);
    if (loraDetailPending.has(key)) return loraDetailPending.get(key);
    const job = Promise.resolve()
      .then(() => backend()?.loraMeta?.([key]))
      .then((res) => {
        const info = (res && res.items && res.items[key] && res.items[key].info) || null;
        loraDetailCache.set(key, info);
        return info;
      })
      .catch(() => null)
      .finally(() => loraDetailPending.delete(key));
    loraDetailPending.set(key, job);
    return job;
  }
  function fmtLoraSize(bytes) {
    const n = Number(bytes) || 0;
    if (!n) return "";
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + " GB";
    if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
    if (n >= 1024) return (n / 1024).toFixed(0) + " KB";
    return n + " B";
  }
  function fmtLoraDate(ts) {
    const n = Number(ts) || 0;
    if (!n) return "";
    try {
      return new Date(n * 1000).toLocaleString();
    } catch {
      return "";
    }
  }
  function fmtLoraCount(n) {
    const v = Number(n) || 0;
    return v >= 10000 ? (v / 10000).toFixed(1) + "w" : v ? String(v) : "";
  }

  /* Build the rich info column. Every rebuild is idempotent: media_assets.js
     calls this again on locale change, and step() calls it on each page turn. */
  function renderLoraInfo(body, src, active) {
    body.dataset.loraName = src.name;
    const name = src.name;
    const info = loraDetailCache.get(name) || null;
    const box = node("div", "xog-lb-prompts xog-lb-lora-info");

    const card = node("div", "xog-lb-prompt");
    const head = node("div", "xog-lb-prompts-head");
    head.appendChild(node("span", "xog-lb-prompts-title text-2xs font-bold tracking-wider", t("panel.loraInfoTitle")));
    card.appendChild(head);
    const addRow = (label, value) => {
      if (value === undefined || value === null || value === "") return;
      const row = node("div", "xog-lb-prompt-text text-xs/normal");
      row.appendChild(node("span", "text-muted-foreground", label + ": "));
      row.appendChild(document.createTextNode(String(value)));
      card.appendChild(row);
    };
    addRow(t("panel.loraFolder"), src.category || t("panel.allLora"));
    addRow(t("panel.loraFile"), src.name);
    box.appendChild(card);

    const badges = node("div", "xog-lb-badges");
    const addBadge = (tag, value) => {
      if (value === undefined || value === null || value === "") return;
      const b = node("div", "xog-lb-badge");
      b.appendChild(node("span", "xog-lb-badge-tag text-xs/normal", tag));
      b.appendChild(node("span", "xog-lb-badge-val text-xs/normal", String(value)));
      badges.appendChild(b);
    };
    box.appendChild(badges);

    if (!info) {
      box.appendChild(node("div", "xog-lb-info-empty text-xs", t("panel.loraInfoLoading")));
      const loadSeq = (body.dataset.loraInfoSeq = String((Number(body.dataset.loraInfoSeq) || 0) + 1));
      body.replaceChildren(box);
      ensureLoraDetail(name).then((fresh) => {
        if (!body.isConnected || body.dataset.loraName !== name) return;
        if (body.dataset.loraInfoSeq !== loadSeq || !fresh) return;
        renderLoraInfo(body, src, active);
      });
      return;
    }

    addBadge(t("panel.loraInfoModel"), info.modelName || info.versionName || src.stem || "");
    addBadge(t("panel.loraInfoVersion"), info.versionName);
    addBadge(t("panel.loraInfoBase"), info.baseModel);
    addBadge(t("panel.loraInfoCreator"), info.creator);
    const stats = [];
    const dl = fmtLoraCount(info.downloads);
    const like = fmtLoraCount(info.thumbsUp);
    if (dl) stats.push(t("panel.loraInfoDownloads") + " " + dl);
    if (like) stats.push(t("panel.loraInfoLikes") + " " + like);
    if (stats.length) addBadge(t("panel.loraInfoTitle"), stats.join(" · "));
    addBadge(t("panel.loraInfoFormat"), fmtLoraSize(info.size));
    addBadge(t("panel.loraInfoModified"), fmtLoraDate(info.modified));

    const triggers = Array.isArray(info.triggers) ? info.triggers.filter(Boolean) : [];
    const trigCard = node("div", "xog-lb-prompt");
    const trigHead = node("div", "xog-lb-prompts-head");
    trigHead.appendChild(node("span", "xog-lb-prompts-title text-2xs font-bold tracking-wider", t("panel.loraInfoTriggers")));
    if (triggers.length) {
      const copyBtn = node("button", NATIVE_BTN_MUTED_ICON_SM + " size-6", "");
      copyBtn.type = "button";
      copyBtn.appendChild(node("span", "icon-[lucide--copy] size-3.5"));
      bindTip(copyBtn, () => t("panel.loraInfoCopyTip"));
      copyBtn.setAttribute("aria-label", t("panel.loraInfoCopyTip"));
      copyBtn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        try {
          await navigator.clipboard.writeText(triggers.join(", "));
          api()?.toast?.("success", t("panel.loraInfoCopyTip"));
        } catch (error) {
          api()?.toast?.("error", String(error?.message || error));
        }
      });
      trigHead.appendChild(copyBtn);
    }
    trigCard.appendChild(trigHead);
    if (triggers.length) {
      const chips = node("div", "xog-lora-triggers");
      for (const word of triggers) chips.appendChild(node("span", "xog-lora-trigger", word));
      trigCard.appendChild(chips);
    } else {
      trigCard.appendChild(node("div", "xog-lb-prompt-text text-xs/normal text-muted-foreground", t("panel.loraInfoNoTriggers")));
    }
    box.appendChild(trigCard);

    const tags = Array.isArray(info.tags) ? info.tags.filter(Boolean) : [];
    if (tags.length) {
      const tagCard = node("div", "xog-lb-prompt");
      const tagHead = node("div", "xog-lb-prompts-head");
      tagHead.appendChild(node("span", "xog-lb-prompts-title text-2xs font-bold tracking-wider", t("panel.loraInfoTags")));
      tagCard.appendChild(tagHead);
      const tagChips = node("div", "xog-lora-triggers");
      for (const tag of tags) tagChips.appendChild(node("span", "xog-lora-tag", tag));
      tagCard.appendChild(tagChips);
      box.appendChild(tagCard);
    }

    if (info.description) {
      const descCard = node("div", "xog-lb-prompt");
      const descHead = node("div", "xog-lb-prompts-head");
      descHead.appendChild(node("span", "xog-lb-prompts-title text-2xs font-bold tracking-wider", t("panel.loraInfoDescription")));
      descCard.appendChild(descHead);
      descCard.appendChild(node("div", "xog-lb-prompt-text text-xs/normal", info.description));
      box.appendChild(descCard);
    }

    body.replaceChildren(box);
  }

  function openLoraLightbox(item, list) {
    closeLoraFolderMenu();
    closeLoraViewMenu();
    const navItems = Array.isArray(list) && list.length ? list : [item];
    const files = navItems.map(loraLightboxFile).filter((f) => f.url);
    const file = files.find((f) => f.id === item.name) || files[0];
    if (!file) return;
    NS.galleryPanel?.openLightbox?.(file, files, {
      hideDelete: true,
      info: (body, active) => {
        const src = navItems.find((it) => it.name === active.id) || item;
        renderLoraInfo(body, src, active);
      },
    });
  }

  async function renderLoraLibrary(container) {
    let countEl = null;
    if (!isCurrent(container, "lora")) return;
    closeLoraLightbox();
    closeLoraViewMenu();
    /* Same scroll chain as the prompts/node panels: native flex utilities on
       the panel root (h-full min-h-0 flex-col) and a single inner scroller
       (min-h-0 flex-1 overflow-y-auto, overscroll contained). No .ic-panel
       base here — its fixed height/padding would fight these utilities. */
    const panel = node("div", "ic-lora-panel flex h-full min-h-0 flex-col gap-2 pb-4 text-sm text-foreground");
    /* Folder Select — native SelectTrigger.vue size=md (text + SelectIcon
       chevron), opens a fixed menu of all lora folders in alphabetical order.
       First entry 全部 clears the filter and shows every lora. */
    const folderBtn = node("button", NATIVE_SELECT_TRIGGER + " ic-lora-folder-btn");
    folderBtn.type = "button";
    folderBtn.dataset.state = "closed";
    bindTip(folderBtn, () => t("panel.selectLoraFolder"));
    folderBtn.setAttribute("aria-label", t("panel.selectLoraFolder"));
    folderBtn.setAttribute("aria-haspopup", "menu");
    folderBtn.setAttribute("aria-expanded", "false");
    const folderText = node("span", "flex flex-1 items-center overflow-hidden whitespace-nowrap");
    const folderLabel = node("span", "truncate", t("panel.allLora"));
    folderText.appendChild(folderLabel);
    /* selectDropdownClass = flex shrink-0 cursor-pointer items-center
       justify-center pl-3; icon from SelectIcon = lucide--chevron-down. */
    const folderChev = node("div", "flex shrink-0 cursor-pointer items-center justify-center pl-3");
    folderChev.appendChild(node("i", NATIVE_SELECT_CHEVRON));
    folderBtn.append(folderText, folderChev);
    const folderWrap = node("div", "ic-lora-folder");
    folderWrap.appendChild(folderBtn);

    /* SidebarTabTemplate's #header slot stacks two rows, both 16px inset and
       8px apart: the folder Select on top (user-specified order), then the
       native SearchInput md (clear button + debounced search) with the 资产
       panel's view-settings button in its actions slot. The body keeps only
       the count and preview grid. */
    const shell = st().shell;
    const header = node("div", "flex flex-col gap-2 px-4 py-2");
    const searchRow = node("div", "flex items-center gap-2");
    const searchCell = node("div", "min-w-0 flex-1");
    /* Native SearchInput md sits directly in SidebarTopArea's wrapper; no
       local margin/width hook (that lived on the old .ic-search class). */
    const search = node("div", NATIVE_SEARCH_ANCHOR + " ic-lora-search");
    const searchGlyph = node("i", NATIVE_SEARCH_ICON + " ic-search-glyph");
    search.appendChild(searchGlyph);
    const searchInput = node("input", NATIVE_SEARCH_INPUT + " ic-search-input");
    searchInput.type = "text";
    searchInput.setAttribute("role", "combobox");
    searchInput.placeholder = t("panel.searchLora");
    searchInput.setAttribute("aria-label", t("panel.searchLoraInput"));
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    const searchClear = node("button", NATIVE_BTN_TEXTONLY_ICON + " absolute left-2.5 ic-lora-search-clear");
    searchClear.type = "button";
    searchClear.hidden = true;
    bindTip(searchClear, () => t("panel.clearSearch"));
    searchClear.setAttribute("aria-label", t("panel.clearSearch"));
    searchClear.appendChild(node("i", "icon-[lucide--x] size-4"));
    search.append(searchInput, searchClear);
    searchCell.appendChild(search);

    const actions = node("div", "flex shrink-0 items-center gap-2");
    const viewWrap = node("div", "ic-lora-viewwrap");
    const viewBtn = node("button", NATIVE_BTN_SECONDARY_ICON + " ic-lora-viewbtn");
    viewBtn.type = "button";
    viewBtn.setAttribute("aria-haspopup", "menu");
    viewBtn.setAttribute("aria-expanded", "false");
    bindTip(viewBtn, () => t("panel.viewSettings"));
    viewBtn.setAttribute("aria-label", t("panel.viewSettings"));
    viewBtn.appendChild(node("i", "icon-[lucide--settings-2] size-4"));
    const viewMenu = node("div", "ic-lora-viewmenu " + NATIVE_POPOVER_CONTENT);
    viewMenu.setAttribute("role", "menu");
    viewMenu.hidden = true;
    viewWrap.append(viewBtn, viewMenu);
    actions.appendChild(viewWrap);
    searchRow.append(searchCell, actions);
    header.append(folderWrap, searchRow);
    if (shell?.panelHeaderSlot) shell.panelHeaderSlot.replaceChildren(header);
    else panel.appendChild(header);
    const countWrap = node("div", "ic-lora-count-wrap px-4 pt-1");
    countEl = node("span", "text-xs text-muted-foreground whitespace-nowrap ic-lora-count");
    countEl.setAttribute("aria-label", t("panel.loraCount"));
    countWrap.appendChild(countEl);
    panel.appendChild(countWrap);

    const listWrap = node("div", "ic-lora-list scrollbar-custom min-h-0 flex-1 overflow-x-hidden overflow-y-auto scrollbar-gutter-stable overscroll-none");
    panel.appendChild(listWrap);
    container.replaceChildren(panel);

    let items = [];
    let loading = true;
    let loadingError = "";
    let selectedFolder = "";   /* "" = 全部 */
    let currentGrid = null;

    /* Header count: N = the currently listed LoRAs (after folder + search
       filters, i.e. matched.length), N = library total. Driven from render()
       so folder switches AND search input both refresh it. */
    function syncLoraCount(listed) {
      if (!countEl) return;
      /* Same format as the gallery's xog-count: "N / N files" (EN) / "N / N 个文件" (ZH). */
      countEl.textContent = listed + " / " + items.length + " " + t("panel.files");
    }

    /* View-switcher menu — MediaAssetSettingsMenu.vue entries verbatim:
       textonly Button h-8 p-2, icon size-4, trailing check ml-auto. Same three
       modes / glyphs / wording as the 资产 panel, resolved through our i18n. */
    const VIEW_ITEMS = [
      { mode: "list", icon: "table-of-contents", label: "panel.listView" },
      { mode: "grid-small", icon: "grid-3x3", label: "panel.gridSmall" },
      { mode: "grid", icon: "layout-grid", label: "panel.gridLarge" },
    ];
    for (const spec of VIEW_ITEMS) {
      const btn = node("button", NATIVE_VIEW_ITEM + " ic-lora-viewitem");
      btn.type = "button";
      btn.dataset.mode = spec.mode;
      btn.setAttribute("role", "menuitemradio");
      btn.setAttribute("aria-checked", "false");
      const label = node("span", "flex min-w-0 items-center gap-2");
      label.appendChild(node("i", "icon-[lucide--" + spec.icon + "] size-4 shrink-0"));
      label.appendChild(node("span", undefined, t(spec.label)));
      const check = node("i", "icon-[lucide--check] ic-lora-viewcheck ml-auto size-4 shrink-0 opacity-0");
      btn.append(label, check);
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeLoraViewMenu();
        setLoraView(spec.mode);
      });
      viewMenu.appendChild(btn);
    }
    /* Popover.vue arrow: 10x5 at the surface's top edge, centred on the 32px
       trigger (inset-inline-end:0 => 16px from right edge => right 11px). */
    const viewArrow = node("span", "ic-lora-viewmenu-arrow");
    viewArrow.innerHTML = NATIVE_POPOVER_ARROW_SVG;
    viewMenu.appendChild(viewArrow);

    /* Apply a mode to the live grid + check marks without a data reload. */
    function applyViewToGrid(mode) {
      if (currentGrid) {
        currentGrid.dataset.view = mode;
        currentGrid.style.gridTemplateColumns =
          mode === "list" ? "minmax(0, 1fr)" : loraGridColumns(mode);
        /* Native icon sizes: grid empty/broken glyph is size-8 (32px), the
           list view reuses the compact size-4 (16px) row icon. */
        const addSize = mode === "list" ? "size-4" : "size-8";
        const dropSize = mode === "list" ? "size-8" : "size-4";
        for (const icon of currentGrid.querySelectorAll(
          ".ic-lora-thumb.is-empty i, .ic-lora-thumb.is-broken i")) {
          icon.classList.remove(dropSize);
          icon.classList.add(addSize);
        }
      }
      for (const btn of viewMenu.querySelectorAll(".ic-lora-viewitem")) {
        const active = btn.dataset.mode === mode;
        btn.dataset.active = String(active);
        const check = btn.querySelector(".ic-lora-viewcheck");
        if (check) check.classList.toggle("opacity-0", !active);
        btn.setAttribute("aria-checked", String(active));
      }
    }
    function setLoraView(mode) {
      if (!LORA_VIEW_MODES.includes(mode)) return;
      NS.prefs?.set(LORA_VIEW_KEY, mode);
      applyViewToGrid(mode);
    }

    const NATIVE_SKELETON = "animate-pulse rounded-md bg-secondary";
    function showSkeleton() {
      const grid = node("div", "ic-lora-grid gap-2 p-2");
      grid.style.gridTemplateColumns = getLoraViewMode() === "list"
        ? "minmax(0, 1fr)" : loraGridColumns(getLoraViewMode());
      for (let i = 0; i < 8; i += 1) {
        const card = node("div", "flex flex-col gap-2 rounded-lg p-2");
        card.append(
          node("div", "aspect-square w-full rounded-lg " + NATIVE_SKELETON),
          node("div", "h-4 w-3/4 " + NATIVE_SKELETON),
          node("div", "h-3 w-1/2 " + NATIVE_SKELETON));
        grid.appendChild(card);
      }
      listWrap.appendChild(grid);
    }
    function showState(title, message, glyph) {
      const root = node("div", "h-full p-8");
      const inner = node("div", "flex flex-col items-center bg-(--surface-ground) text-center");
      inner.appendChild(node("i", "icon-[lucide--" + glyph + "] mb-4 size-12 text-5xl"));
      inner.appendChild(node("h3", "mb-2 text-foreground", title));
      inner.appendChild(node("p", "mb-4 text-center whitespace-pre-line", message));
      root.appendChild(inner);
      listWrap.appendChild(root);
    }

    function render() {
      if (!isCurrent(container, "lora")) return;
      listWrap.replaceChildren();
      syncLoraCount(0);   /* default; overwritten with matched.length below */
      if (loading) {
        showSkeleton();
        return;
      }
      if (loadingError) {
        showState(t("panel.loraErrorTitle"), loadingError, "info");
        return;
      }
      if (!items.length) {
        showState(t("panel.loraEmptyTitle"), t("panel.loraEmptyHint"), "info");
        return;
      }
      const query = (searchInput.value || "").trim().toLowerCase();
      const matched = items.filter((it) =>
        (!selectedFolder || it.category === selectedFolder)
        && (!query
          || it.stem.toLowerCase().includes(query)
          || it.category.toLowerCase().includes(query)));
      syncLoraCount(matched.length);
      /* Pinned loras float to the top, keeping both the pin order and the
         original relative order of unpinned entries (stable sort). */
      const pinOrder = getLoraPinned();
      matched.sort((a, b) => {
        const pa = pinOrder.indexOf(a.name);
        const pb = pinOrder.indexOf(b.name);
        if (pa < 0 && pb < 0) return 0;
        if (pa < 0) return 1;
        if (pb < 0) return -1;
        return pa - pb;
      });
      if (!matched.length) {
        showState(t("panel.loraNoMatchTitle"), t("panel.loraNoMatchHint"), "info");
        return;
      }
      /* One flat grid — the folder dropdown already provides the grouping,
         so no per-group category heading/divider is shown above the cards. */
      const grid = node("div", "ic-lora-grid");
      currentGrid = grid;
      applyViewToGrid(getLoraViewMode());
      for (const it of matched) {
        /* Root classes are MediaAssetCard.vue's own: the card reads as a
           padded poster + two-line title + muted meta line, with the native
           hover tint. .ic-lora-card keeps only geometry hooks + list mode. */
        const card = node("button",
          "ic-lora-card flex cursor-pointer flex-col gap-2 overflow-hidden rounded-lg p-2 " +
          "transition-colors duration-200 select-none hover:bg-accent/20");
        card.type = "button";
        /* Drag onto the canvas: an empty spot seeds a new LoRA stack with this
           lora; dropping on an existing stack appends it. Uses the same MIME
           drag contract as the asset cards (handled in infcanvas-core.js). */
        card.draggable = true;
        card.addEventListener("dragstart", (ev) => {
          if (!ev.dataTransfer) return;
          ev.dataTransfer.setData("application/x-infcanvas-lora", JSON.stringify({
            name: it.name, stem: it.stem, category: it.category,
          }));
          ev.dataTransfer.effectAllowed = "copy";
        });
        const thumb = node("span", "ic-lora-thumb");
        if (it.preview) {
          const url = backend().loraPreviewUrl(it.preview);
          if (isLoraVideo(it.preview)) {
            /* Short clips: stay on a still first frame until hover, then play
               on loop; leaving pauses and rewinds so the grid stays quiet. */
            const vid = node("video", "ic-lora-thumb-img");
            vid.src = url;
            vid.draggable = false;
            vid.muted = true;
            vid.playsInline = true;
            vid.loop = true;
            vid.preload = "metadata";
            vid._hoverPlaying = false;
            const poster = () => { if (!vid._hoverPlaying) { try { vid.currentTime = 0.1; } catch (e) {} } };
            vid.addEventListener("loadeddata", poster);
            card.addEventListener("mouseenter", () => {
              vid._hoverPlaying = true;
              const p = vid.play();
              if (p && typeof p.catch === "function") p.catch(() => {});
            });
            card.addEventListener("mouseleave", () => {
              vid._hoverPlaying = false;
              vid.pause();
              poster();
            });
            thumb.appendChild(vid);
            thumb.appendChild(node("i", "ic-lora-play-badge icon-[lucide--play]"));
          } else {
            const img = node("img", "ic-lora-thumb-img");
            img.loading = "lazy";
            img.src = url;
            img.draggable = false;
            img.alt = it.stem;
            img.addEventListener("error", () => thumb.classList.add("is-broken"));
            thumb.appendChild(img);
          }
        } else {
          thumb.classList.add("is-empty");
          thumb.appendChild(node("i", "icon-[lucide--image-off] "
            + (getLoraViewMode() === "list" ? "size-4" : "size-8")));
        }
        card.appendChild(thumb);
        /* Pinned badge: the exact same native bookmark glyph the 画布管理
           sidebar uses (pi-bookmark-fill size-3.5, muted-foreground). Only the
           anchor position differs — thumbnail top-right in grid, row end in
           list. */
        if (isLoraPinned(it.name)) {
          const badge = node("span", "ic-lora-pin-badge");
          badge.appendChild(node("i", "pi pi-bookmark-fill size-3.5"));
          bindTip(badge, () => t("panel.unpin"));
          badge.addEventListener("click", (ev) => {
            ev.stopPropagation();
            toggleLoraPin(it.name);
            render();
          });
          card.appendChild(badge);
        }
        /* Text block mirrors MediaAssetCard.vue exactly: native MediaTitle
           (line-clamp-2 — wraps to at most two lines with ellipsis) above the
           muted meta line, which shows the LoRA's base model (底模) read from
           its sidecar metadata. */
        const bottom = node("div", "flex-1 min-w-0");
        const row = node("div", "flex items-end justify-between gap-1.5");
        const info = node("div", "flex min-w-0 flex-col gap-1");
        const label = node("p", "ic-lora-name m-0 line-clamp-2 text-sm/tight break-all text-foreground", it.stem);
        bindTip(label, it.name, "bottom");
        info.appendChild(label);
        if (it.baseModel) {
          const metaRow = node("div", "ic-lora-meta flex items-center gap-1.5 text-xs text-muted-foreground");
          metaRow.appendChild(node("span", "min-w-0 truncate", it.baseModel));
          info.appendChild(metaRow);
        }
        row.appendChild(info);
        bottom.appendChild(row);
        card.appendChild(bottom);
        card.addEventListener("click", () => openLoraLightbox(it, matched));
        card.addEventListener("contextmenu", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeLoraViewMenu();
          closeLoraFolderMenu();
          const pinned = isLoraPinned(it.name);
          openMenu(ev, [
            { label: t("panel.copyCanvas"), icon: "icon-[lucide--copy]", command: () => {
              try {
                api().copyLora(it);
                api().toast("success", t("panel.loraCopied"), t("panel.pasteCanvasCreateLoraStack"));
              } catch (error) { api().toast("error", t("panel.duplicateFailed"), String(error)); }
            } },
            { label: pinned ? t("panel.unpin") : t("panel.pinTop"), icon: pinned ? "pi pi-bookmark" : "pi pi-bookmark-fill", command: () => {
              toggleLoraPin(it.name);
              render();
            } },
          ]);
        });
        grid.appendChild(card);
      }
      listWrap.appendChild(grid);
    }

    let searchTimer = 0;
    searchInput.addEventListener("input", () => {
      const hasValue = !!searchInput.value;
      searchClear.hidden = !hasValue;
      /* Native SearchInput swaps the magnifier for the clear X (v-if/v-else). */
      searchGlyph.style.display = hasValue ? "none" : "";
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        if (isCurrent(container, "lora")) render();
      }, 300);
    });
    searchClear.addEventListener("click", (event) => {
      event.stopPropagation();
      searchInput.value = "";
      searchClear.hidden = true;
      searchGlyph.style.display = "";
      window.clearTimeout(searchTimer);
      render();
      searchInput.focus();
    });

    async function load(force = false) {
      loading = true;
      loadingError = "";
      const refresh = shell?.panelToolSlot?.querySelector(".ic-lora-refresh");
      if (refresh) {
        refresh.disabled = true;
        refresh.setAttribute("aria-busy", "true");
        refresh.querySelector("i")?.classList.add("animate-spin");
      }
      render();
      try {
        const data = await backend().loras(force);
        items = Array.isArray(data?.items) ? data.items : [];
      } catch (error) {
        items = [];
        loadingError = t("panel.failedLoadLora") + esc(error?.message || error);
      }
      loading = false;
      if (refresh) {
        refresh.disabled = false;
        refresh.setAttribute("aria-busy", "false");
        refresh.querySelector("i")?.classList.remove("animate-spin");
      }
      render();
    }

    /* Build the fixed folder menu from whatever the latest load returned.
       Folder names are sorted alphabetically (localeCompare); 全部 is first. */
    const openFolderMenu = () => {
      closeLoraFolderMenu();
      const menu = node("div", "ic-lora-fmenu " + NATIVE_SELECT_CONTENT + " outline-none");
      menu.setAttribute("role", "listbox");
      const entry = (label, value) => {
        const active = selectedFolder === value;
        /* reka-ui SelectItem renders a div[role=option], NOT a <button>. Using a
           button inherits the browser UA default border (ComfyUI ships no global
           button reset), which paints every option as a boxed chip instead of
           the native borderless row. Mirror the real element + ARIA state. */
        const item = node("div", NATIVE_SELECT_ITEM + " px-2 outline-none " +
          (active ? "bg-muted hover:bg-muted" : "hover:bg-accent"));
        item.dataset.state = active ? "checked" : "unchecked";
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", active ? "true" : "false");
        item.tabIndex = -1;
        /* SelectItemText wraps the label in a truncate span. */
        item.appendChild(node("span", "truncate", label));
        if (active) {
          /* SelectItemIndicator = lucide--check at size-4. */
          item.appendChild(node("i", "flex size-4 shrink-0 items-center justify-center text-foreground icon-[lucide--check]"));
        }
        item.addEventListener("click", (event) => {
          event.stopPropagation();
          closeLoraFolderMenu();
          if (!active) {
            selectedFolder = value;
            folderLabel.textContent = value || t("panel.allLora");
            render();
          }
        });
        menu.appendChild(item);
      };
      entry(t("panel.allLora"), "");
      const folders = [...new Set(items.map((it) => it.category).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b));
      for (const folder of folders) entry(folder, folder);
      (document.getElementById("infcanvas-root") || document.body).appendChild(menu);
      const onDown = (event) => {
        if (menu.contains(event.target) || folderBtn.contains(event.target)) return;
        closeLoraFolderMenu();
      };
      const onKey = (event) => { if (event.key === "Escape") { event.stopPropagation(); closeLoraFolderMenu(); } };
      document.addEventListener("pointerdown", onDown, true);
      window.addEventListener("keydown", onKey, true);
      folderBtn.setAttribute("aria-expanded", "true");
      folderBtn.dataset.state = "open";
      loraFolderMenu = { el: menu, btn: folderBtn, onDown, onKey };
      const r = folderBtn.getBoundingClientRect();
      const w = Math.max(Math.round(r.width), 192);
      const h = menu.offsetHeight;
      menu.style.width = w + "px";
      menu.style.left = Math.round(Math.min(Math.max(8, r.left), innerWidth - w - 8)) + "px";
      menu.style.top = (r.bottom + h > innerHeight - 8
        ? Math.max(8, Math.round(r.top - h - 6))
        : Math.round(r.bottom + 6)) + "px";
    };
    folderBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      closeLoraViewMenu();
      if (loraFolderMenu && loraFolderMenu.btn === folderBtn) closeLoraFolderMenu();
      else openFolderMenu();
    });

    /* View switcher toggles the Popover; outside pointerdown / Escape closes
       it, mirroring the folder menu's teardown contract. */
    function openLoraViewMenu() {
      applyViewToGrid(getLoraViewMode());
      viewMenu.hidden = false;
      viewBtn.setAttribute("aria-expanded", "true");
      const onDown = (event) => {
        if (viewMenu.contains(event.target) || viewBtn.contains(event.target)) return;
        closeLoraViewMenu();
      };
      const onKey = (event) => { if (event.key === "Escape") { event.stopPropagation(); closeLoraViewMenu(); } };
      document.addEventListener("pointerdown", onDown, true);
      window.addEventListener("keydown", onKey, true);
      loraViewMenu = { el: viewMenu, btn: viewBtn, onDown, onKey };
    }
    viewBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      closeLoraFolderMenu();
      if (loraViewMenu && loraViewMenu.btn === viewBtn) closeLoraViewMenu();
      else openLoraViewMenu();
    });

    /* SidebarTabTemplate's #tool-buttons slot — the same native hover-only
       wrapper the 资产 panel uses for its refresh (immediately left of the
       close X, revealed on sidebar hover/focus-within). */
    if (shell?.panelToolSlot) {
      const refresh = node("button", NATIVE_BTN_MUTED_ICON + " ic-lora-refresh");
      refresh.type = "button";
      refresh.setAttribute("data-variant", "muted-textonly");
      bindTip(refresh, () => t("panel.refreshLoraList"), "bottom");
      refresh.setAttribute("aria-label", t("panel.refreshLoraList"));
      refresh.innerHTML = '<i aria-hidden="true" class="icon-[lucide--refresh-cw]"></i>';
      refresh.addEventListener("click", () => { if (!refresh.disabled) load(true); });
      shell.panelToolSlot.hidden = false;
      shell.panelToolSlot.replaceChildren(refresh);
    }

    try { searchInput.focus({ preventScroll: true }); } catch { searchInput.focus(); }
    await load();
  }

  /* Native node library (NodeLibrarySidebarTab.vue + TreeExplorerV2Node.vue):
     #header slot = TabList ("全部节点") + SidebarTopArea (SearchInput with
     filter/sort actions); body = flex column > scrollbar-custom scroller >
     tabpanel > section h3 + ul[role=tree] with treeItemClass leaf rows
     (icon + truncating label). This drawer is the canvas node palette, so it
     keeps its own groups and lucide glyphs while following the native shell,
     tree layout and keyboard model. */
  function renderNodeLibrary(container) {
    if (!isCurrent(container, "nodes")) return;
    const GROUPS = NODE_LIBRARY_GROUPS;
    const allSpecs = NS.SPECS || [];

    const root = node("div", "flex h-full flex-col");
    const scroller = node("div", "scrollbar-custom min-h-0 flex-1 scrollbar-gutter-stable overscroll-none pb-2");
    const tabpanel = node("div", "ic-node-tabpanel");
    tabpanel.id = "tabpanel-all";
    tabpanel.setAttribute("role", "tabpanel");
    tabpanel.setAttribute("tabindex", "0");
    tabpanel.setAttribute("aria-labelledby", "tab-all");
    const view = node("div", "h-full flex-1 overflow-y-auto");
    tabpanel.appendChild(view);
    scroller.appendChild(tabpanel);
    root.appendChild(scroller);
    container.replaceChildren(root);

    let query = "";
    let groupFilter = "all";
    let sortMode = "original";
    let activeMenu = null;
    let activeMenuBtn = null;

    function toggleDropdown(btn, items) {
      /* Native dropdown-menu trigger: click toggles the menu, aria-expanded
         and data-state follow it, and a choice closes the menu like Reka. */
      if (activeMenu && activeMenuBtn === btn) {
        closeMenu(activeMenu);
        return;
      }
      closeAllMenus();
      activeMenuBtn = btn;
      btn.setAttribute("aria-expanded", "true");
      btn.dataset.state = "open";
      const menu = openMenu(null, items, "ic-node-filter-menu", {
        anchorEl: btn,
        onClose: () => {
          btn.setAttribute("aria-expanded", "false");
          btn.dataset.state = "closed";
          if (activeMenu === menu) {
            activeMenu = null;
            activeMenuBtn = null;
          }
        },
      });
      activeMenu = menu;
    }

    function nodeRow(spec) {
      /* TreeExplorerV2Node leaf: treeItemClass + overflow-hidden, inline
         level-1 indent (8px), icon + span.min-w-0.flex-1.truncate. Rows are
         focusable programmatically (tabindex=-1) like Reka's collection items.
         .ic-canvas-item restores the build-time-only treeItemClass utilities
         (py-(--tree-item-padding) + data-selected:bg-muted). */
      const row = node("div", NATIVE_TREE_ITEM + " overflow-hidden ic-canvas-item ic-node-item");
      row.setAttribute("role", "treeitem");
      row.setAttribute("aria-level", "1");
      row.setAttribute("aria-selected", "false");
      row.dataset.indent = "1";
      row.tabIndex = -1;
      row.style.paddingLeft = "8px";
      row.innerHTML = nodeIconHtml(spec.kind, "text-muted-foreground")
        + `<span class="min-w-0 flex-1 truncate">${esc(t(spec.title))}</span>`;
      /* Hovering a dimmed Studio extension row explains the one-slot rule. */
      bindTip(row, () => extensionBlockOf(spec));
      row.addEventListener("click", () => {
        const denied = extensionBlockOf(spec);
        if (denied) {
          syncNodeLibrary();
          api().toast("warning", t("prompt.cannotConnect"), denied);
          return;
        }
        /* Same placement contract as the canvas menu: start at the last
           canvas pointer (or viewport centre), then let the user move and
           left-click to commit both the position and the group. */
        const begin = NS.flow?.state?.placementActions?.beginPlacement;
        if (begin) {
          const p = api().pastePoint();
          begin(spec, null, { x: p.x, y: p.y });
          return;
        }
        api().addNodeByType(spec.type);
      });
      return row;
    }

    function wireTree(ul, rows) {
      /* Reka Tree keyboard contract: Up/Down walk the items, Home/End jump
         to the ends, Enter/Space activate. The tree owns the tab stop; rows
         keep tabindex=-1 and receive focus programmatically, with
         aria-selected + data-selected marking the active row. */
      const setActive = (index) => {
        rows.forEach((row, i) => {
          const on = i === index;
          row.toggleAttribute("data-selected", on);
          row.setAttribute("aria-selected", on ? "true" : "false");
        });
        const row = rows[index];
        if (row) row.focus();
      };
      ul.addEventListener("focusin", (ev) => {
        const index = rows.indexOf(ev.target.closest?.('[role="treeitem"]'));
        if (index >= 0) setActive(index);
      });
      ul.addEventListener("focusout", (ev) => {
        if (ev.relatedTarget && ul.contains(ev.relatedTarget)) return;
        rows.forEach((row) => {
          row.removeAttribute("data-selected");
          row.setAttribute("aria-selected", "false");
        });
      });
      ul.addEventListener("keydown", (ev) => {
        const current = rows.indexOf(document.activeElement);
        let next = -1;
        if (ev.key === "ArrowDown") next = current < 0 ? 0 : Math.min(rows.length - 1, current + 1);
        else if (ev.key === "ArrowUp") next = current < 0 ? rows.length - 1 : Math.max(0, current - 1);
        else if (ev.key === "Home") next = 0;
        else if (ev.key === "End") next = rows.length - 1;
        else if (ev.key === "Enter" || ev.key === " ") {
          if (current >= 0) {
            ev.preventDefault();
            rows[current].click();
          }
          return;
        }
        if (next < 0 || !rows.length) return;
        ev.preventDefault();
        setActive(next);
      });
    }

    function emptyState() {
      /* NoResultsPlaceholder.vue: h-full p-8 > centered column with the
         text-5xl glyph, title and pre-line message. */
      const box = node("div", NATIVE_EMPTY);
      const inner = node("div", NATIVE_EMPTY_INNER);
      inner.append(
        node("i", "icon-[lucide--info] mb-4 size-12 text-5xl"),
        node("h3", NATIVE_EMPTY_TITLE, t("panel.noMatchingNodes")),
        node("p", NATIVE_EMPTY_MSG, t("panel.noMatchingNodesHint"))
      );
      box.appendChild(inner);
      return box;
    }

    function draw() {
      view.replaceChildren();
      nodeLibraryRows = [];
      const q = query.trim().toLowerCase();
      let shown = 0;
      for (const group of GROUPS) {
        if (groupFilter !== "all" && group.id !== groupFilter) continue;
        let specs = allSpecs
          .filter((spec) => group.match(spec))
          .filter((spec) => !q
            || t(spec.title).toLowerCase().includes(q)
            || String(spec.kind).toLowerCase().includes(q));
        /* Native sort strategy `alphabetical` compares display_name with
           localeCompare inside each group; `original` keeps SPECS order. */
        if (sortMode === "alphabetical") {
          specs = specs.slice().sort((a, b) => t(a.title).localeCompare(t(b.title)));
        }
        if (!specs.length) continue;
        shown += specs.length;
        /* Native node library section: plain div > h3.mb-0.px-4.py-2.text-xs
           tracking-wide uppercase + ul[role=tree].m-0.min-w-0.p-0.px-2.pb-2
           tabindex=0. Each section is its own tree, like the native panel. */
        const section = node("div", "");
        section.appendChild(node(
          "h3",
          "mb-0 px-4 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase",
          t(group.title)
        ));
        const ul = node("ul", "m-0 min-w-0 p-0 px-2 pb-2 ic-node-tree");
        ul.setAttribute("role", "tree");
        ul.setAttribute("tabindex", "0");
        ul.setAttribute("dir", "ltr");
        ul.setAttribute("data-orientation", "vertical");
        ul.setAttribute("aria-label", t(group.title));
        const rows = specs.map((spec) => {
          const row = nodeRow(spec);
          nodeLibraryRows.push({ el: row, spec });
          ul.appendChild(row);
          return row;
        });
        wireTree(ul, rows);
        section.appendChild(ul);
        view.appendChild(section);
      }
      syncNodeLibrary();
      if (!shown) view.appendChild(emptyState());
    }

    /* SidebarTabTemplate #header: TabList row ("全部节点") above the
       SidebarTopArea search row, exactly like NodeLibrarySidebarTab.vue. */
    const headerSlot = st().shell?.panelHeaderSlot;
    if (headerSlot) {
      const tabsWrap = node("div", "overflow-x-auto px-4 pt-2 pb-px");
      const tablist = node("div", "flex w-full items-center gap-2");
      tablist.setAttribute("role", "tablist");
      const tab = node("button",
        "flex h-8 shrink-0 items-center justify-center px-2.5 cursor-pointer rounded-lg " +
        "border-none text-sm outline-hidden transition-all duration-200 " +
        "focus-visible:ring-1 focus-visible:ring-ring bg-accent text-foreground");
      tab.id = "tab-all";
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", "true");
      tab.setAttribute("aria-controls", "tabpanel-all");
      tab.dataset.state = "active";
      tab.tabIndex = 0;
      tab.textContent = t("panel.allNodes");
      tablist.appendChild(tab);
      tabsWrap.appendChild(tablist);

      const area = node("div", "flex items-center gap-2 px-4 py-2");
      const cell = node("div", "min-w-0 flex-1");
      const anchor = node("div", NATIVE_SEARCH_ANCHOR);
      const glyph = node("i", NATIVE_SEARCH_ICON + " ic-search-glyph");
      const input = node("input", NATIVE_SEARCH_INPUT + " ic-search-input");
      input.type = "text";
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-controls", "");
      input.setAttribute("autocomplete", "off");
      input.placeholder = t("panel.searchNodes");
      input.setAttribute("aria-label", t("panel.searchNodesInput"));
      const clear = node("button", NATIVE_BTN_TEXTONLY_ICON + " absolute left-2.5 ic-search-clear");
      clear.type = "button";
      clear.style.display = "none";
      bindTip(clear, () => t("panel.clearSearch"));
      clear.setAttribute("aria-label", t("panel.clearSearch"));
      clear.innerHTML = '<i class="icon-[lucide--x] size-4"></i>';
      const syncClear = () => {
        const has = !!input.value;
        /* Swap glyph/clear with inline display (matching SearchInput.vue's
           v-if/v-else clear Button slot). */
        glyph.style.display = has ? "none" : "";
        clear.style.display = has ? "inline-flex" : "none";
      };
      input.addEventListener("input", () => {
        query = input.value;
        syncClear();
        draw();
      });
      clear.addEventListener("click", () => {
        input.value = "";
        query = "";
        syncClear();
        draw();
        input.focus();
      });
      anchor.append(glyph, input, clear);
      cell.appendChild(anchor);

      /* Search-row actions: Button variant=secondary size=icon for 过滤
         (list-filter) and 排序 (settings-2), both opening native dropdown
         menus anchored under the trigger. */
      const actions = node("div", "flex shrink-0 items-center gap-2");
      const filterBtn = node("button", NATIVE_BTN_SECONDARY_ICON + " ic-node-filter-btn");
      filterBtn.type = "button";
      filterBtn.setAttribute("aria-haspopup", "menu");
      filterBtn.setAttribute("aria-expanded", "false");
      filterBtn.setAttribute("data-state", "closed");
      filterBtn.setAttribute("aria-label", t("panel.filter"));
      bindTip(filterBtn, () => t("panel.filter"), "bottom");
      filterBtn.innerHTML = '<i class="icon-[lucide--list-filter]" aria-hidden="true"></i>';
      filterBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleDropdown(filterBtn, [
          { label: t("panel.all"), checked: groupFilter === "all", command: () => { groupFilter = "all"; draw(); } },
          { label: t("panel.nodeGroupGenerate"), checked: groupFilter === "generate", command: () => { groupFilter = "generate"; draw(); } },
          { label: t("panel.nodeGroupExtensions"), checked: groupFilter === "extensions", command: () => { groupFilter = "extensions"; draw(); } },
          { label: t("panel.nodeGroupAssets"), checked: groupFilter === "assets", command: () => { groupFilter = "assets"; draw(); } },
        ]);
      });
      const sortBtn = node("button", NATIVE_BTN_SECONDARY_ICON + " ic-node-sort-btn");
      sortBtn.type = "button";
      sortBtn.setAttribute("aria-haspopup", "menu");
      sortBtn.setAttribute("aria-expanded", "false");
      sortBtn.setAttribute("data-state", "closed");
      sortBtn.setAttribute("aria-label", t("panel.sort"));
      bindTip(sortBtn, () => t("panel.sort"), "bottom");
      sortBtn.innerHTML = '<i class="icon-[lucide--settings-2]" aria-hidden="true"></i>';
      sortBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleDropdown(sortBtn, [
          { label: t("panel.sortOriginal"), checked: sortMode === "original", command: () => { sortMode = "original"; draw(); } },
          { label: t("panel.sortAlphabetical"), checked: sortMode === "alphabetical", command: () => { sortMode = "alphabetical"; draw(); } },
        ]);
      });
      actions.append(filterBtn, sortBtn);

      area.append(cell, actions);
      headerSlot.replaceChildren(tabsWrap, area);
    }

    draw();
  }

  async function renderCanvasList(container) {
    if (!isCurrent(container, "canvases")) return;
    const panel = panelHeader(null);
    /* Native sidebar body has no padding/gap wrapper (see .ic-panel--canvases). */
    panel.classList.add("ic-panel--canvases");

    /* BaseWorkflowsSidebarTab mounts its SearchInput in SidebarTabTemplate's
       #header slot inside SidebarTopArea (flex items-center gap-2 px-4 py-2
       > min-w-0 flex-1). SearchInput.vue md: icon-[lucide--search] size-4 at
       left-3, and the clear Button (variant=textonly, size=icon-sm) REPLACES
       it at the same spot (v-if/v-else). The body starts flush with the tree. */
    const shell = st().shell;
    const header = node("div", "flex items-center gap-2 px-4 py-2");
    const searchCell = node("div", "min-w-0 flex-1");
    const search = node("div", NATIVE_SEARCH_ANCHOR + " ic-canvas-search");
    const searchGlyph = node("i", NATIVE_SEARCH_ICON + " ic-search-glyph");
    search.appendChild(searchGlyph);
    const searchInput = node("input", NATIVE_SEARCH_INPUT + " ic-search-input");
    searchInput.type = "text";
    /* Native: $t('g.searchPlaceholder', { subject }) -> "搜索 {subject}…"
       with the space; subject for this tab is 画布. */
    searchInput.placeholder = t("panel.searchCanvases");
    searchInput.setAttribute("aria-label", t("panel.searchCanvasInput"));
    search.appendChild(searchInput);
    const clear = node("button", NATIVE_BTN_TEXTONLY_ICON + " absolute left-2.5 ic-canvas-search-clear");
    clear.type = "button";
    clear.hidden = true;
    bindTip(clear, () => t("panel.clearSearch"));
    clear.setAttribute("aria-label", t("panel.clearSearch"));
    clear.innerHTML = '<i class="icon-[lucide--x] size-4"></i>';
    search.appendChild(clear);
    const syncSearch = () => {
      const has = !!searchInput.value;
      clear.hidden = !has;
      /* Native SearchInput swaps the magnifier for the clear X (v-if/v-else). */
      searchGlyph.style.display = has ? "none" : "";
    };
    searchInput.addEventListener("input", () => {
      syncSearch();
      render();
    });
    clear.addEventListener("click", () => {
      searchInput.value = "";
      syncSearch();
      render();
      searchInput.focus();
    });
    searchCell.appendChild(search);
    header.appendChild(searchCell);
    if (shell?.panelHeaderSlot) shell.panelHeaderSlot.replaceChildren(header);
    else panel.appendChild(header);
    const refreshBtn = shell?.panelRefresh;
    if (refreshBtn) refreshBtn.onclick = load;

    const list = node("div", "ic-list ic-canvas-list scrollbar-custom");
    panel.appendChild(list);
    container.replaceChildren(panel);
    if (focusCanvasSearch) {
      focusCanvasSearch = false;
      searchInput.focus();
    }

    let canvases = [];

    function divider(text) {
      /* TextDivider.vue: flex items-center > span.mr-2.shrink-0 + div.grow
         .border-0.border-t.border-dashed; BaseWorkflowsSidebarTab adds ml-2. */
      const wrap = node("div", NATIVE_DIVIDER + " ic-divider");
      wrap.appendChild(node("span", NATIVE_DIVIDER_LABEL, text));
      const line = node("div", NATIVE_DIVIDER_LINE);
      line.setAttribute("role", "separator");
      wrap.appendChild(line);
      return wrap;
    }

    function rowFor(canvas) {
      /* Mirror the native tree row structure instead of a flattened fake:
         UiTreeItem(row, treeItemClass + level indent) > icon span + leaf chevron
         placeholder + TreeExplorerTreeNode(.tree-node > .node-content label +
         .node-actions bookmark Button). Native classes carry all visuals. */
      const row = node("div", NATIVE_TREE_ROW + " ic-canvas-item");
      row.style.paddingLeft = "8px"; /* treeItemIndent(level=1) = 8px */
      const active = (api().docs() || []).some(
        (entry) => entry.saved && entry.name === canvas.name && entry.id === api().activeId());
      /* data-selected:bg-muted comes from treeItemClass; Reka sets this on the
         selected native item. Mirror it with the real attribute. */
      if (active) row.setAttribute("data-selected", "");
      row.dataset.testid = "tree-node-" + canvas.name;

      /* TreeItem.vue renders the size-5 chevron placeholder BEFORE the slotted
         icon on leaf rows; the row's gap-3 then separates chevron from icon.
         Native icon x = padding 8 + chevron 20 + gap 12 = 40px. Placing the
         placeholder after the icon pulled every icon ~32px too far left. */
      row.appendChild(node("span", NATIVE_TREE_CHEVRON));
      const iconWrap = node("span", NATIVE_TREE_ICON_WRAP);
      iconWrap.appendChild(node("i", "pi pi-file " + NATIVE_TREE_ICON));
      row.appendChild(iconWrap);

      const treeNode = node("div", NATIVE_TREE_NODE);
      const content = node("div", NATIVE_TREE_CONTENT);
      content.appendChild(node("span", NATIVE_TREE_LABEL, canvas.name));
      treeNode.appendChild(content);

      const actions = node("div", NATIVE_TREE_ACTIONS);
      const bookmark = node("button", NATIVE_BTN_MUTED_ICON_SM + " ic-bookmark");
      bookmark.type = "button";
      const paint = (on) => {
        bookmark.innerHTML = '<i class="pi ' + (on ? "pi-bookmark-fill" : "pi-bookmark") +
          " " + NATIVE_BOOKMARK_ICON + '"></i>';
        bookmark.setAttribute("aria-label", t(on ? "panel.removeBookmark" : "panel.addBookmark"));
        bindTip(bookmark, () => (on ? t("panel.removeBookmark") : t("panel.addBookmark")));
      };
      paint(api().isBookmarked(canvas.name));
      bookmark.addEventListener("click", (event) => {
        event.stopPropagation();
        paint(api().toggleBookmark(canvas.name));
        render();
      });
      actions.appendChild(bookmark);
      treeNode.appendChild(actions);
      const nodeHost = node("div", NATIVE_TREE_NODE_HOST);
      nodeHost.appendChild(treeNode);
      row.appendChild(nodeHost);

      row.addEventListener("click", () => api().openByName(canvas.name));
      row.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        event.stopPropagation();
        showCanvasMenu(event, canvas, load, canvases);
      });
      return row;
    }

    function render() {
      const query = String(searchInput.value || "").trim().toLocaleLowerCase();
      const filtered = canvases.filter(
        (canvas) => String(canvas.name).toLocaleLowerCase().includes(query));
      list.replaceChildren();
      const marked = filtered.filter((canvas) => api().isBookmarked(canvas.name));
      if (marked.length) {
        list.appendChild(divider(t("panel.bookmarks")));
        for (const canvas of marked) list.appendChild(rowFor(canvas));
      }
      if (filtered.length) {
        /* Native TextDivider label for the "all workflows" group is 浏览. */
        list.appendChild(divider(t("panel.browse")));
        for (const canvas of filtered) list.appendChild(rowFor(canvas));
      } else {
        /* NoResultsPlaceholder.vue: h-full p-8 > flex flex-col items-center
           bg-(--surface-ground) text-center, with title + message. */
        const empty = node("div", NATIVE_EMPTY);
        const inner = node("div", NATIVE_EMPTY_INNER);
        inner.appendChild(node("i", "pi pi-folder " + NATIVE_EMPTY_ICON));
        inner.appendChild(node("h3", NATIVE_EMPTY_TITLE, t("panel.noMatchingCanvases")));
        inner.appendChild(node("p", NATIVE_EMPTY_MSG,
          query ? t("panel.noMatchingCanvases") : t("panel.noSavedCanvasesYetCreate")));
        empty.appendChild(inner);
        list.appendChild(empty);
      }
    }

    async function load() {
      try {
        const { canvases: items = [] } = await backend().canvases();
        if (!isCurrent(container, "canvases")) return;
        canvases = items;
        render();
      } catch (error) {
        if (!isCurrent(container, "canvases")) return;
        const empty = node("div", NATIVE_EMPTY);
        const inner = node("div", NATIVE_EMPTY_INNER);
        inner.appendChild(node("p", NATIVE_EMPTY_MSG, t("panel.loadFailed") + esc(error)));
        empty.appendChild(inner);
        list.replaceChildren(empty);
      }
    }
    await load();
  }

  function refreshPanels() {
    const state = st();
    try {
      if (!state.shell || !state.panelBody || !document.body.contains(state.panelBody)) return;
      if (state.panelKey === "canvases") renderCanvasList(state.panelBody);
    } catch (error) { console.warn("[InfCanvas] refreshPanels failed", error); }
  }

  /* No toast/dialog implementation here: infcanvas-core.js calls ComfyUI's
     own extensionManager.toast / .dialog.confirm / .dialog.prompt, and the
     stylesheet keeps DialogPortal / the toast dock above #infcanvas-root.
     Reimplementing them would only drift from ComfyUI's real appearance. */

  NS.ui = {
    injectStyles, mountShell, unmountShell, mountTabs, removeTabs, renderTabs,
    setPanel, togglePanel, getPanelKey: () => st().panelKey,
    isJobHistoryDocked, setJobHistoryDocked, syncJobHistoryRail,
    renderNodeLibrary, renderCanvasList, refreshPanels,
    syncNodeLibrary,
    showAddNodeMenu, showConnectNodeMenu,
  };
})();
