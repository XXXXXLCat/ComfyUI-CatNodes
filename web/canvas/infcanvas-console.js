/* Canvas-mode ComfyUI console (bottom logs panel).
 *
 * Mirrors ComfyUI's native "console" (side-toolbar terminal button ->
 * BottomPanel -> LogsTerminal/xterm) INSIDE the infinite canvas, because
 * canvas mode hides the host's own bottom panel together with #vue-app
 * (infcanvas-style.js). Fidelity rule: no fake transport and no terminal
 * reimplementation — every byte comes from the host ComfyApi:
 *
 *   initial snapshot : api.getRawLogs()          -> { entries: [{ m }, ...] }
 *   live stream      : api.addEventListener('logs', e => e.detail.entries)
 *   subscription     : api.subscribeLogs(true)   (same as useLogsTerminal)
 *   backend reconnect: 'reconnected' event -> reset + getRawLogs + resubscribe
 *
 * The xterm widget itself cannot be reused (it is a Vue component inside the
 * hidden #vue-app), so the terminal AREA is a faithful native-DOM reproduction:
 * ComfyUI's BaseTerminal.vue is `bg-neutral-900` (#171717) with `p-2`, monospace
 * font, ANSI colour via xterm's default theme. We render the log entries as
 * lines and apply xterm's default ANSI palette so it reads identically.
 *
 * Mounted as a child of #infcanvas-root (a sibling of the stage), removed with
 * the shell on canvas exit. All host gestures are stopped in the bubble phase
 * so the panel never pans/zooms/cuts the canvas behind it.
 */
(() => {
  const NS = (window.InfCanvas = window.InfCanvas || {});
  /* Native ComfyUI tooltip (shared engine in native-tip.js) — replaces
      `el.title = ...` with the host's themed Reka tooltip. */
  const bindTip = (el, text, side) => {
    if (!el) return el;
    if (NS.tip?.bindTip) return NS.tip.bindTip(el, text, side);
    return el; // native-tip.js is always installed; no browser title fallback
  };
  const t = (key, params) => (NS.i18n ? NS.i18n.t(key, params) : key);
  const api = () => window.comfyAPI?.api?.api || NS.api?.raw || null;

  /* xterm.js default ANSI palette (the theme ComfyUI uses when not desktop:
     `theme: isDesktop ? { background: '#171717' } : undefined` -> xterm default).
     Foreground 30-37 / 90-97, background 40-47 / 100-107. */
  const ANSI_FG = [
    "#000000", "#e06c75", "#98c379", "#d19a66", "#61afef", "#c678dd", "#56b6c2", "#abb2bf",
    "#5c6370", "#e06c75", "#98c379", "#d19a66", "#61afef", "#c678dd", "#56b6c2", "#ffffff",
  ];
  const ANSI_BG = [
    "#000000", "#e06c75", "#98c379", "#d19a66", "#61afef", "#c678dd", "#56b6c2", "#abb2bf",
    "#5c6370", "#e06c75", "#98c379", "#d19a66", "#61afef", "#c678dd", "#56b6c2", "#ffffff",
  ];
  const MAX_LINES = 2000;       // bound the DOM (xterm scrollback is capped too)
  const SPLIT_STORAGE_KEY = "bottom-panel-splitter"; // native splitterPersistence key
  const MIN_PANEL_H = 120;      // matches min-height on #infcanvas-console
  const DEFAULT_SPLIT = 50;     // native bottomPanelDefaultSizes = [50, 50]

  /* ComfyUI BottomPanel has two mutually exclusive panels: 'terminal' (LOGS)
     and 'shortcuts'. The latter shows two tabs via useShortcutsTab.ts —
     EssentialsPanel ('shortcuts-essentials') and ViewControlsPanel
     ('shortcuts-view-controls') — each rendered by ShortcutsList.vue: a 3-col
     grid of subcategory columns, each row = command label + key badges.
     These are OUR canvas shortcuts (gathered from core.js onKeyDown,
     controls.js onShortcut and infcanvas.js keybindings), grouped the same
     way. Labels are i18n source keys (zh verbatim, EN via dictionary). */
  const KEY_FMT = {
    Control: "Ctrl", Meta: "Cmd", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
    Enter: "↵", Delete: "⌦", Backspace: "⌫", Escape: "Esc", Tab: "⇥", " ": "Space",
  };
  const fmtKey = (k) => KEY_FMT[k] || k;
  const SHORTCUT_PANELS = [
    {
      id: "essentials",
      label: "shortcuts.essentials",
      groups: [
        { title: "shortcuts.group.workflow", items: [
          { label: "shortcuts.toggleCanvas", keys: ["Ctrl", "Shift", "I"] },
          { label: "shortcuts.openCanvas", keys: ["Ctrl", "O"] },
          { label: "shortcuts.saveCanvas", keys: ["Ctrl", "S"] },
          { label: "shortcuts.undo", keys: ["Ctrl", "Z"] },
          { label: "shortcuts.redo", keys: ["Ctrl", "Y"] },
          { label: "shortcuts.selectAll", keys: ["Ctrl", "A"] },
        ]},
        { title: "shortcuts.group.node", items: [
          { label: "shortcuts.refreshNodeDefs", keys: ["R"] },
          { label: "shortcuts.addFrame", keys: ["Ctrl", "G"] },
          { label: "shortcuts.toggleMute", keys: ["Ctrl", "M"] },
          { label: "shortcuts.toggleBypass", keys: ["Ctrl", "B"] },
        ]},
        { title: "shortcuts.group.queue", items: [
          { label: "shortcuts.runSelected", keys: ["Ctrl", "Enter"] },
          { label: "shortcuts.interruptSelected", keys: ["Ctrl", "Alt", "Enter"] },
        ]},
      ],
    },
    {
      id: "view-controls",
      label: "shortcuts.viewControls",
      groups: [
        { title: "shortcuts.group.view", items: [
          { label: "shortcuts.selectUnlock", keys: ["V"] },
          { label: "shortcuts.panLock", keys: ["H"] },
          { label: "shortcuts.fitView", keys: ["."] },
          { label: "shortcuts.zoomIn", keys: ["Alt", "="] },
          { label: "shortcuts.zoomOut", keys: ["Alt", "-"] },
          { label: "shortcuts.toggleMinimap", keys: ["Alt", "Shift", "M"] },
          { label: "shortcuts.snapToGrid", keys: ["S"] },
          { label: "shortcuts.toggleLinks", keys: ["L"] },
        ]},
        { title: "shortcuts.group.panels", items: [
          { label: "shortcuts.mediaAssets", keys: ["A"] },
          { label: "shortcuts.addNode", keys: ["N"] },
          { label: "shortcuts.loraLibrary", keys: ["M"] },
          { label: "shortcuts.canvasList", keys: ["C"] },
          { label: "shortcuts.canvasSettings", keys: ["Ctrl", ","] },
        ]},
      ],
    },
  ];

  /* Native shortcuts content source (ShortcutsList.vue / EssentialsPanel.vue /
     ViewControlsPanel.vue / useCommandSubcategories.ts): the panel lists the
     HOST command store's commands that have a keybinding, categorised as
     'essentials' or 'view-controls' and grouped by the same id-inclusion rules
     the native composable uses. Reading it live keeps labels, key caps, user
     rebindings and command additions identical to the native shortcuts panel;
     SHORTCUT_PANELS above is the fallback when the host store is unreachable. */
  const NATIVE_SUBCATEGORY_KEYS = {
    workflow: "shortcuts.subcategories.workflow",
    node: "shortcuts.subcategories.node",
    queue: "shortcuts.subcategories.queue",
    view: "shortcuts.subcategories.view",
    "panel-controls": "shortcuts.subcategories.panelControls",
  };
  const FALLBACK_SUBCATEGORY_KEYS = {
    workflow: "shortcuts.group.workflow",
    node: "shortcuts.group.node",
    queue: "shortcuts.group.queue",
    view: "shortcuts.group.view",
    "panel-controls": "shortcuts.group.panels",
  };
  /* useCommandSubcategories.ts configs — first match wins, default first. */
  const NATIVE_SUBCATEGORY_CONFIG = {
    essentials: {
      defaultSubcategory: "workflow",
      rules: [
        ["Workflow", "workflow"], ["Node", "node"], ["Queue", "queue"],
      ],
    },
    "view-controls": {
      defaultSubcategory: "view",
      rules: [
        ["Zoom", "view"], ["Fit", "view"], ["Panel", "panel-controls"], ["Sidebar", "panel-controls"],
      ],
    },
  };

  /* Host i18n lookup: app.use(i18n) installs $i18n on globalProperties, so the
     shortcuts labels/titles resolve through the same catalogue (and locale) as
     the rest of ComfyUI. Returns null when the key/store is unavailable. */
  function hostT(key) {
    if (!key) return null;
    try {
      const vueRoot = document.querySelector("#vue-app")?.__vue_app__;
      const i18n = vueRoot?.config?.globalProperties?.$i18n;
      const g = i18n?.global || i18n;
      if (!g || typeof g.t !== "function") return null;
      const value = g.t(key);
      return typeof value === "string" && value && value !== key ? value : null;
    } catch (e) { return null; }
  }
  function hostCommands() {
    try {
      const app = window.comfyAPI?.app?.app || NS.app;
      const list = app?.extensionManager?.command?.commands;
      return Array.isArray(list) ? list : null;
    } catch (e) { return null; }
  }
  /* normalizeI18nKey in the native ShortcutsList: dots -> underscores. */
  const normalizeI18nKey = (key) => String(key || "").replace(/\./g, "_");
  function commandLabel(cmd) {
    const key = "commands." + normalizeI18nKey(cmd.id) + ".label";
    const translated = hostT(key);
    if (translated) return translated;
    try {
      const raw = typeof cmd.label === "function" ? cmd.label() : cmd.label;
      if (raw) return String(raw);
    } catch (e) { /* fall through to id */ }
    return String(cmd.id || "");
  }
  function readNativeShortcutPanels() {
    const commands = hostCommands();
    if (!commands || !commands.length) return null;
    const panels = [];
    for (const panelDef of SHORTCUT_PANELS) {
      const config = NATIVE_SUBCATEGORY_CONFIG[panelDef.id];
      if (!config) continue;
      const buckets = new Map();
      for (const cmd of commands) {
        if (!cmd || cmd.category !== panelDef.id) continue;
        let combo = null;
        try { combo = cmd.keybinding?.combo; } catch (e) { combo = null; }
        let keys = null;
        try { keys = combo?.getKeySequences?.(); } catch (e) { keys = null; }
        if (!Array.isArray(keys) || !keys.length) continue;
        let sub = config.defaultSubcategory;
        for (const [pattern, target] of config.rules) {
          if (String(cmd.id || "").includes(pattern)) { sub = target; break; }
        }
        if (!buckets.has(sub)) buckets.set(sub, []);
        buckets.get(sub).push({ label: commandLabel(cmd), keys: keys.map(fmtKey) });
      }
      if (!buckets.size) return null;
      const groups = [];
      for (const [sub, items] of buckets) {
        const title = hostT(NATIVE_SUBCATEGORY_KEYS[sub]) || t(FALLBACK_SUBCATEGORY_KEYS[sub] || sub);
        groups.push({ title, items });
      }
      const labelKey = panelDef.id === "essentials" ? "shortcuts.essentials" : "shortcuts.viewControls";
      panels.push({
        id: panelDef.id,
        label: hostT(labelKey) || t(panelDef.label),
        groups,
      });
    }
    return panels.length ? panels : null;
  }
  function readShortcutPanels() {
    const native = readNativeShortcutPanels();
    if (native) return native;
    return SHORTCUT_PANELS.map((panelDef) => ({
      id: panelDef.id,
      label: t(panelDef.label),
      groups: panelDef.groups.map((group) => ({
        title: t(group.title),
        items: group.items.map((item) => ({ label: t(item.label), keys: item.keys })),
      })),
    }));
  }

  let root = null;
  let screen = null;            // scrolling log viewport
  let titleEl = null;
  let copyBtn = null;
  let closeBtn = null;
  let resizeHandle = null;
  let dragState = null;         // { startY, startH } while resizing
  let opened = false;
  let activePanel = "terminal"; // "terminal" | "shortcuts" (BottomPanel.activePanel)
  let activeShortcutTab = "essentials"; // "essentials" | "view-controls"
  let shortcutPanels = [];      // resolved Essentials / View Controls models
  let tabsContainer = null;
  let terminalView = null;      // LOGS content wrapper
  let shortcutsView = null;     // shortcuts content wrapper
  let subscribed = false;
  let listeners = [];           // [[type, fn]] — removed on unmount
  let resyncController = null;
  let lineCount = 0;
  let resizeObserver = null;

  const mk = (tag) => document.createElement(tag);

  /* Button variant=muted-textonly/secondary + size=sm, verbatim from the host
     button.variants.ts (base text-sm dropped by cn() because size sm sets
     text-xs). Shared by the bar close button and the terminal copy button. */
  const NATIVE_BTN_SM_BASE =
    "relative inline-flex cursor-pointer touch-manipulation appearance-none items-center " +
    "justify-center gap-2 border-none font-inter font-medium whitespace-nowrap " +
    "transition-colors focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50 h-6 rounded-sm px-2 py-1 text-xs";
  const NATIVE_BTN_MUTED_SM =
    NATIVE_BTN_SM_BASE + " bg-transparent text-muted-foreground hover:bg-accent";
  const NATIVE_BTN_SECONDARY_SM =
    NATIVE_BTN_SM_BASE + " bg-secondary text-foreground hover:bg-accent";

  /* TabsTrigger variant=panel. tabsTriggerVariants base carries px-2.5 and
     panel adds p-3; cn()'s tailwind-merge drops px-2.5, so only p-3 applies
     (keeping both would let stylesheet order pick the 10px side padding).
     The bottom panel strip is the same component; `data-state` drives the
     active pill. */
  const NATIVE_TABS_TRIGGER =
    "inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-2 " +
    "rounded-lg border-none bg-transparent text-sm whitespace-nowrap " +
    "text-muted-foreground transition-all duration-200 outline-none " +
    "focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none " +
    "disabled:opacity-50 data-[state=active]:bg-secondary " +
    "data-[state=active]:text-foreground data-[state=inactive]:hover:bg-secondary/50 " +
    "m-1 mx-2 p-3";
  /* BottomPanel.vue's lone-tab branch: cn() merges the active pill away so
     the LOGS trigger stays transparent + muted (pointer-events-none). */
  const NATIVE_TABS_TRIGGER_SOLO =
    "pointer-events-none inline-flex h-8 shrink-0 items-center justify-center gap-2 " +
    "rounded-lg border-none bg-transparent text-sm whitespace-nowrap " +
    "text-muted-foreground transition-all duration-200 outline-none " +
    "data-[state=active]:bg-transparent data-[state=active]:text-muted-foreground " +
    "m-1 mx-2 p-3";

  /* TabsList variant="panel" (tabs.variants.ts) + BottomPanel's w-full/shrink-0. */
  const NATIVE_TABS_LIST_PANEL =
    "inline-flex items-center gap-2 border-b border-solid bg-transparent py-2 w-full shrink-0";

  /* SplitterResizeHandle.vue (orientation=vertical / horizontal divider) plus
     LiteGraphCanvasSplitterOverlay's translate-y-1 + rounded-t-lg. `relative`
     is omitted because the console overlays the panel and positions it
     absolutely via #infcanvas-console's stylesheet hook. */
  const NATIVE_SPLITTER_HANDLE =
    "pointer-events-auto z-10 flex w-px shrink-0 items-center justify-center bg-border outline-none " +
    "after:absolute after:inset-y-0 after:left-1/2 after:w-2.75 after:-translate-x-1/2 " +
    "pointer-coarse:data-[orientation=horizontal]:after:w-7.75 " +
    "hover:bg-primary data-[state=drag]:bg-primary focus-visible:ring-1 focus-visible:ring-ring " +
    "data-[orientation=vertical]:h-px data-[orientation=vertical]:w-full " +
    "data-[orientation=vertical]:after:inset-x-0 data-[orientation=vertical]:after:top-1/2 " +
    "data-[orientation=vertical]:after:h-2.75 data-[orientation=vertical]:after:w-full " +
    "data-[orientation=vertical]:after:translate-x-0 " +
    "data-[orientation=vertical]:after:-translate-y-1/2 " +
    "pointer-coarse:data-[orientation=vertical]:after:h-7.75 " +
    "translate-y-1 rounded-t-lg";

  /* BaseTerminal.vue's hidden copy button state: cn() swaps transition-colors
     from the Button base for transition-opacity. */
  const COPY_HIDDEN_CLASSES = "pointer-events-none opacity-0 select-none";

  /* Publish the distance from the console's TOP edge to the viewport bottom
     so floating widgets pinned bottom-right (minimap / control toolbar) ride
     above it instead of overlapping. This equals height + the 8px bottom
     gutter (native --comfy-canvas-gutter); computing it from the real rect
     (host bottom - console top) keeps it correct when max-height:70% clamps
     the card on short viewports. Reading getBoundingClientRect after the
     .is-open class flip forces the reflow needed for an accurate value. */
  function syncOffset() {
    const host = root && root.parentElement;
    if (!host) return;
    if (!opened) { host.style.removeProperty("--ic-console-h"); return; }
    const gap = Math.round(window.innerHeight - root.getBoundingClientRect().top);
    host.style.setProperty("--ic-console-h", Math.max(0, gap) + "px");
  }

  /* ---- Resizable height (native vertical SplitterResizeHandle) -----------
     ComfyUI's bottom panel lives in a vertical splitter with default [50, 50]
     and the split is persisted to localStorage under SPLIT_STORAGE_KEY as
     [topPercent, bottomPercent]. We mirror that: read the persisted bottom
     percent on mount, apply it as a pixel height, and on drag write it back. */
  function maxPanelHeight() {
    return Math.max(MIN_PANEL_H, Math.round(window.innerHeight * 0.7));
  }
  function loadPersistedHeight() {
    try {
      const raw = JSON.parse(localStorage.getItem(SPLIT_STORAGE_KEY) || "null");
      if (Array.isArray(raw) && raw.length === 2 &&
          raw.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)) {
        const bottom = raw[1];
        if (bottom > 0) {
          const h = Math.round((bottom / 100) * window.innerHeight);
          return Math.min(maxPanelHeight(), Math.max(MIN_PANEL_H, h));
        }
      }
    } catch (e) { /* no/invalid storage — fall through to default */ }
    return null;
  }
  function applyHeight(h) {
    if (!root) return;
    const clamped = Math.min(maxPanelHeight(), Math.max(MIN_PANEL_H, Math.round(h)));
    root.style.height = clamped + "px";
    syncOffset();
  }
  function persistHeight() {
    if (!root) return;
    const h = root.getBoundingClientRect().height;
    const bottom = (h / window.innerHeight) * 100;
    try {
      localStorage.setItem(SPLIT_STORAGE_KEY, JSON.stringify([100 - bottom, bottom]));
    } catch (e) { /* storage unavailable — resize still works this session */ }
  }
  function onResizeStart(e) {
    if (!root || e.button > 0) return;
    e.preventDefault();
    dragState = { startY: e.clientY, startH: root.getBoundingClientRect().height };
    resizeHandle.setAttribute("data-state", "drag");
    /* pointer capture keeps move/up on the handle even outside the panel. */
    try { resizeHandle.setPointerCapture(e.pointerId); } catch (err) { /* no-op */ }
    window.addEventListener("pointermove", onResizeMove);
    window.addEventListener("pointerup", onResizeEnd);
  }
  function onResizeMove(e) {
    if (!dragState) return;
    /* Dragging the top edge UP grows the panel: delta = startY - currentY. */
    applyHeight(dragState.startH + (dragState.startY - e.clientY));
  }
  function onResizeEnd() {
    if (!dragState) return;
    dragState = null;
    resizeHandle.setAttribute("data-state", "inactive");
    window.removeEventListener("pointermove", onResizeMove);
    window.removeEventListener("pointerup", onResizeEnd);
    persistHeight();
  }
  function onResizeKey(e) {
    /* Reka splitter handles are focusable and arrow-key resizable. */
    const step = e.shiftKey ? 40 : 16;
    let delta = 0;
    if (e.key === "ArrowUp") delta = step;
    else if (e.key === "ArrowDown") delta = -step;
    else return;
    e.preventDefault();
    applyHeight((root ? root.getBoundingClientRect().height : MIN_PANEL_H) + delta);
    persistHeight();
  }

  /* ---- ANSI SGR -> styled spans ------------------------------------------
     xterm writes entries as raw strings that may contain CSI SGR sequences.
     We support the colour/bold subset ComfyUI's server logger emits; anything
     else is stripped so control bytes never reach the DOM. */
  function trim() {
    if (lineCount <= MAX_LINES) return;
    const drop = lineCount - MAX_LINES;
    // Remove from the top until `drop` <br> markers are gone.
    let removed = 0;
    while (screen.firstChild && removed < drop) {
      const node = screen.firstChild;
      node.remove();
      if (node.tagName === "BR") removed += 1;
    }
    lineCount = MAX_LINES;
  }

  function renderEntryText(text, fg, bg, bold) {
    const span = mk("span");
    span.textContent = text;
    if (fg) span.style.color = fg;
    if (bg) span.style.backgroundColor = bg;
    if (bold) span.style.fontWeight = "600";
    return span;
  }

  /* Style-correct writer: tracks SGR state and opens a new span whenever the
     style changes, matching xterm's per-cell colours. */
  function writeEntriesStyled(entries) {
    if (!screen || !Array.isArray(entries)) return;
    const text = entries.map((e) => (e && typeof e.m === "string" ? e.m : "")).join("");
    if (!text) return;

    let fg = null, bg = null, bold = false;
    let frag = document.createDocumentFragment();
    let pending = "";
    const emit = () => {
      if (!pending) return;
      frag.appendChild(renderEntryText(pending, fg, bg, bold));
      pending = "";
    };
    const applySGR = (params) => {
      emit();
      const codes = params === "" ? [0] : params.split(";").map((x) => (x === "" ? 0 : parseInt(x, 10)));
      for (const c of codes) {
        if (c === 0) { fg = null; bg = null; bold = false; }
        else if (c === 1) bold = true;
        else if (c === 22) bold = false;
        else if (c === 39) fg = null;
        else if (c === 49) bg = null;
        else if (c >= 30 && c <= 37) fg = ANSI_FG[c - 30];
        else if (c >= 90 && c <= 97) fg = ANSI_FG[c - 90 + 8];
        else if (c >= 40 && c <= 47) bg = ANSI_BG[c - 40];
        else if (c >= 100 && c <= 107) bg = ANSI_BG[c - 100 + 8];
      }
    };
    const newLine = () => {
      emit();
      screen.appendChild(frag);
      screen.appendChild(mk("br"));
      frag = document.createDocumentFragment();
      lineCount += 1;
    };

    const re = /\x1b\[([0-9;?]*)([A-Za-z])|\r?\n|\r/g;
    let last = 0, m;
    while ((m = re.exec(text)) !== null) {
      pending += text.slice(last, m.index);
      if (m[0] === "\n" || m[0] === "\r\n") newLine();
      else if (m[2] === "m") applySGR(m[1]);
      last = m.index + m[0].length;
    }
    pending += text.slice(last);
    emit();
    if (frag.firstChild) screen.appendChild(frag);

    trim();
    screen.scrollTop = screen.scrollHeight;
  }

  function reset() {
    if (screen) screen.replaceChildren();
    lineCount = 0;
  }

  /* ---- host API bridge --------------------------------------------------- */
  function listen(type, fn) {
    const a = api();
    if (!a || typeof a.addEventListener !== "function") return;
    a.addEventListener(type, fn);
    listeners.push([type, fn]);
  }
  function unlisten() {
    const a = api();
    for (const [type, fn] of listeners) {
      try { a?.removeEventListener?.(type, fn); } catch (e) { /* no-op */ }
    }
    listeners = [];
  }

  async function loadLogs() {
    const a = api();
    if (!a || typeof a.getRawLogs !== "function") {
      writeEntriesStyled([{ m: t("console.logServiceError") + "\r\n" }]);
      return;
    }
    const controller = new AbortController();
    resyncController = controller;
    try {
      const logs = await a.getRawLogs();
      if (controller.signal.aborted) return;
      reset();
      writeEntriesStyled(logs?.entries || []);
      if (!subscribed && typeof a.subscribeLogs === "function") {
        await a.subscribeLogs(true);
        subscribed = true;
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      console.warn("[InfCanvas console] getRawLogs failed", e);
    }
  }

  function bindStream() {
    if (listeners.length) return;
    listen("logs", (e) => writeEntriesStyled(e?.detail?.entries || []));
    listen("reconnected", () => { void loadLogs(); });
  }

  /* ---- DOM --------------------------------------------------------------- */
  /* Rebuild the two shortcuts panes from the live model (native host command
     store when available, canvas fallback list otherwise). Called at build,
     on opening the shortcuts panel (picks up rebinds) and on locale change. */
  function renderShortcutsDom() {
    if (!shortcutsView) return;
    shortcutPanels = readShortcutPanels();
    shortcutsView.replaceChildren();
    for (const panelDef of shortcutPanels) {
      /* EssentialsPanel.vue / ViewControlsPanel.vue: root flex h-full
         flex-col p-4 > min-h-0 flex-1 overflow-auto > ShortcutsList. */
      const pane = mk("div");
      pane.className = "ic-shortcuts-pane flex h-full flex-col p-4";
      pane.dataset.shortcutTab = panelDef.id;
      const scroller = mk("div");
      scroller.className = "min-h-0 flex-1 overflow-auto";
      const list = mk("div");
      list.className = "shortcuts-list flex justify-center";
      const grid = mk("div");
      grid.className =
        "shortcuts-columns grid h-full w-[90%] grid-cols-1 gap-4 md:grid-cols-3 md:gap-24";
      grid.setAttribute("data-testid", "shortcuts-columns");
      for (const group of panelDef.groups) {
        const col = mk("div");
        col.className = "flex flex-col";
        const h3 = mk("h3");
        h3.className =
          "subcategory-title mb-4 text-xs font-bold tracking-wide text-muted-foreground uppercase";
        h3.textContent = group.title;
        col.appendChild(h3);
        const rows = mk("div");
        rows.className = "flex flex-col gap-1";
        for (const item of group.items) {
          const row = mk("div");
          row.className =
            "shortcut-item flex items-center justify-between rounded-sm py-2 transition-colors duration-200";
          const info = mk("div");
          info.className = "shortcut-info grow pr-4";
          const name = mk("div");
          name.className = "shortcut-name text-sm font-medium";
          name.textContent = item.label;
          info.appendChild(name);
          const display = mk("div");
          display.className = "keybinding-display shrink-0";
          const combo = mk("div");
          combo.className = "keybinding-combo flex gap-1";
          combo.dataset.keys = item.keys.join(" + ");
          combo.setAttribute("aria-label", t("shortcuts.keyboardShortcuts") + ": " + item.keys.join(" + "));
          for (const key of item.keys) {
            const badge = mk("span");
            badge.className =
              "key-badge min-w-6 rounded-sm bg-muted px-2 py-1 text-center font-mono text-xs";
            badge.textContent = key;
            combo.appendChild(badge);
          }
          display.appendChild(combo);
          row.append(info, display);
          rows.appendChild(row);
        }
        col.appendChild(rows);
        grid.appendChild(col);
      }
      list.appendChild(grid);
      scroller.appendChild(list);
      pane.appendChild(scroller);
      shortcutsView.appendChild(pane);
    }
    if (!shortcutPanels.some((p) => p.id === activeShortcutTab)) {
      activeShortcutTab = shortcutPanels[0]?.id || "essentials";
    }
  }

  function build() {
    const el = mk("div");
    el.id = "infcanvas-console";
    /* Native bottom-panel card: LiteGraphCanvasSplitterOverlay.vue's
       `rounded-lg border bg-background`; geometry stays in the stylesheet. */
    el.className = "ic-console rounded-lg border bg-background";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", t("console.title"));
    el.setAttribute("data-testid", "infcanvas-console");

    /* Stop canvas gestures (panel sits over the Vue Flow stage). */
    ["pointerdown", "mousedown", "dblclick", "wheel", "contextmenu"].forEach((type) => {
      el.addEventListener(type, (e) => e.stopPropagation());
    });

    /* Native BottomPanel.vue: TabsList variant="panel" (w-full shrink-0,
       border-b, py-2) holding a flex w-full justify-between row: tabs left,
       action buttons right (flex items-center gap-2). The active tab list
       depends on which panel is open: terminal -> LOGS; shortcuts ->
       ESSENTIALS + VIEW CONTROLS (useShortcutsTab.ts). */
    const bar = mk("div");
    bar.className = "ic-console-bar " + NATIVE_TABS_LIST_PANEL;

    const barRow = mk("div");
    barRow.className = "flex w-full justify-between";

    tabsContainer = mk("div");
    tabsContainer.className = "tabs-container";
    tabsContainer.setAttribute("data-testid", "infcanvas-console-tabs");

    const rightOps = mk("div");
    rightOps.className = "flex items-center gap-2";
    closeBtn = mk("button");
    closeBtn.type = "button";
    closeBtn.className = NATIVE_BTN_MUTED_SM + " justify-self-end ic-console-close";
    closeBtn.innerHTML = '<i aria-hidden="true" class="icon-[lucide--x]"></i>';
    closeBtn.addEventListener("click", () => hide());
    rightOps.appendChild(closeBtn);

    barRow.append(tabsContainer, rightOps);
    bar.appendChild(barRow);

    /* Native BaseTerminal.vue: root relative/overflow-hidden/bg-neutral-900;
       inner size-full p-2 around the terminal host; copy Button secondary/sm
       absolute top-2 right-8, hidden (opacity-0 pointer-events-none
       select-none) until the terminal root is hovered. */
    terminalView = mk("div");
    terminalView.className =
      "ic-console-view ic-console-terminal relative h-0 grow overflow-hidden bg-neutral-900";
    terminalView.setAttribute("data-panel-view", "terminal");
    const termInner = mk("div");
    termInner.className = "ic-console-terminal-inner size-full p-2";
    screen = mk("div");
    screen.className = "ic-console-screen h-full";
    screen.setAttribute("data-testid", "infcanvas-console-screen");
    termInner.appendChild(screen);

    copyBtn = mk("button");
    copyBtn.type = "button";
    copyBtn.className =
      NATIVE_BTN_SECONDARY_SM.replace("transition-colors", "transition-opacity") +
      " ic-console-copy absolute top-2 right-8 " + COPY_HIDDEN_CLASSES;
    copyBtn.innerHTML = '<i aria-hidden="true" class="icon-[lucide--copy]"></i>';
    copyBtn.addEventListener("click", copyAll);
    terminalView.append(termInner, copyBtn);
    /* Hover state drives the copy button's hidden classes, exactly like
       useElementHover on BaseTerminal's rootEl. */
    const syncCopyHover = (hovered) => {
      copyBtn.classList.toggle("pointer-events-none", !hovered);
      copyBtn.classList.toggle("opacity-0", !hovered);
      copyBtn.classList.toggle("select-none", !hovered);
    };
    terminalView.addEventListener("mouseenter", () => syncCopyHover(true));
    terminalView.addEventListener("mouseleave", () => syncCopyHover(false));

    /* Shortcuts panel — EssentialsPanel / ViewControlsPanel both mount the same
       ShortcutsList.vue grid; its contents are rebuilt from the live host
       command/keybinding store by renderShortcutsDom(). */
    shortcutsView = mk("div");
    shortcutsView.className = "ic-console-view ic-console-shortcuts h-0 grow";
    shortcutsView.setAttribute("data-panel-view", "shortcuts");
    shortcutsView.setAttribute("data-testid", "infcanvas-console-shortcuts");
    renderShortcutsDom();

    /* Native vertical SplitterResizeHandle between the graph and bottom panel:
       1px hairline with the native ::after hit area, primary on hover/drag.
       Dragging it resizes this panel and persists the split (see resize fns). */
    resizeHandle = mk("div");
    resizeHandle.className = "ic-console-resize-handle " + NATIVE_SPLITTER_HANDLE;
    resizeHandle.setAttribute("role", "separator");
    resizeHandle.setAttribute("aria-orientation", "horizontal");
    resizeHandle.setAttribute("data-orientation", "vertical");
    resizeHandle.setAttribute("data-state", "inactive");
    resizeHandle.setAttribute("data-testid", "infcanvas-console-resize");
    resizeHandle.setAttribute("tabindex", "0");
    resizeHandle.addEventListener("pointerdown", onResizeStart);
    resizeHandle.addEventListener("keydown", onResizeKey);

    el.append(resizeHandle, bar, terminalView, shortcutsView);
    return el;
  }

  /* Rebuild the tab strip for the current panel (BottomPanel.vue iterates
     bottomPanelStore.bottomPanelTabs). Terminal shows one muted, non-clickable
     LOGS trigger; shortcuts shows two clickable triggers with the active pill. */
  function renderTabs() {
    if (!tabsContainer) return;
    tabsContainer.replaceChildren();
    if (activePanel === "terminal") {
      const tab = mk("div");
      tab.className = NATIVE_TABS_TRIGGER_SOLO + " ic-console-tab is-solo";
      tab.setAttribute("data-state", "active");
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", "true");
      tab.setAttribute("data-testid", "infcanvas-console-tab-logs");
      titleEl = mk("span");
      titleEl.className = "font-normal";
      titleEl.textContent = t("console.logs").toUpperCase();
      tab.appendChild(titleEl);
      tabsContainer.appendChild(tab);
      return;
    }
    titleEl = null;
    for (const def of shortcutPanels) {
      const tab = mk("button");
      tab.type = "button";
      tab.className = NATIVE_TABS_TRIGGER + " ic-console-tab";
      tab.setAttribute("data-state", def.id === activeShortcutTab ? "active" : "inactive");
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", def.id === activeShortcutTab ? "true" : "false");
      tab.setAttribute("data-testid", "infcanvas-console-tab-" + def.id);
      tab.dataset.shortcutTab = def.id;
      const span = mk("span");
      span.className = "font-normal";
      span.textContent = def.label;
      tab.appendChild(span);
      tab.addEventListener("click", () => {
        if (activeShortcutTab === def.id) return;
        activeShortcutTab = def.id;
        renderTabs();
        renderPanel();
      });
      tabsContainer.appendChild(tab);
    }
  }

  /* Show exactly one content view and sync the tab-specific header controls. */
  function renderPanel() {
    if (!root) return;
    root.setAttribute("data-panel", activePanel);
    /* TabsContent is `h-0 grow`; the two panel views carry those utilities and
       are shown with inline display. The shortcut pane root is flex-col, so
       it needs display:flex when active. */
    if (terminalView) terminalView.style.display = activePanel === "terminal" ? "block" : "none";
    if (shortcutsView) {
      shortcutsView.style.display = activePanel === "shortcuts" ? "block" : "none";
      for (const pane of shortcutsView.children) {
        pane.style.display = pane.dataset.shortcutTab === activeShortcutTab ? "flex" : "none";
      }
    }
    syncOffset();
  }

  async function copyAll() {
    const text = screen ? screen.innerText : "";
    try { await navigator.clipboard.writeText(text); }
    catch (e) { /* clipboard may be unavailable in insecure context */ }
  }

  function syncButton() {
    /* Both rail buttons reflect the active BottomPanel panel; only one can be
       selected at a time (native activePanel is a single value). */
    const consoleBtn = document.querySelector('#infcanvas-sidebar [data-key="console"]');
    if (consoleBtn) consoleBtn.classList.toggle("side-bar-button-selected", opened && activePanel === "terminal");
    const shortcutsBtn = document.querySelector('#infcanvas-sidebar [data-key="shortcuts"]');
    if (shortcutsBtn) shortcutsBtn.classList.toggle("side-bar-button-selected", opened && activePanel === "shortcuts");
  }

  /* ComfyUI bottomPanelStore.setPanel / togglePanel: opening one panel closes
     the other; clicking the active one again closes it. */
  function setPanel(panel) {
    if (!root) return;
    activePanel = panel === "shortcuts" ? "shortcuts" : "terminal";
    root.classList.add("is-open");
    opened = true;
    /* Opening shortcuts re-reads the host command store (rebinds may have
       changed since the last open). */
    if (activePanel === "shortcuts") renderShortcutsDom();
    renderTabs();
    renderPanel();
    syncButton();
    repaintLocale();
    if (activePanel === "terminal") { bindStream(); void loadLogs(); }
  }
  function show() { setPanel("terminal"); }
  function hide() {
    if (!root) return;
    root.classList.remove("is-open");
    opened = false;
    syncButton();
    syncOffset();
  }
  /* toggle(panel) — native SidebarShortcutsToggleButton calls
     bottomPanelStore.togglePanel('shortcuts'); console calls it with no arg.
     No arg keeps the legacy behaviour: toggle whatever panel is active. */
  function toggle(panel) {
    if (!opened) { setPanel(panel || "terminal"); return; }
    if (panel) {
      if (activePanel === (panel === "shortcuts" ? "shortcuts" : "terminal")) hide();
      else setPanel(panel);
    } else {
      hide();
    }
  }

  function mount(parent) {
    if (root && root.isConnected) return root;
    root = build();
    (parent || document.getElementById("infcanvas-root") || document.body).appendChild(root);
    const savedH = loadPersistedHeight();
    if (savedH) root.style.height = savedH + "px";
    renderTabs();
    renderPanel();
    repaintLocale();
    /* Subscribe to the stream even while hidden so opening shows live lines
       immediately; the initial snapshot is (re)loaded on first open. */
    bindStream();
    /* Keep the offset correct when the viewport shrinks and max-height:70%
       clamps the panel, or when its height is otherwise changed. */
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => { if (opened) syncOffset(); });
      resizeObserver.observe(root);
    }
    return root;
  }

  function unmount() {
    if (resyncController) { resyncController.abort(); resyncController = null; }
    unlisten();
    subscribed = false;
    if (dragState) onResizeEnd();
    window.removeEventListener("pointermove", onResizeMove);
    window.removeEventListener("pointerup", onResizeEnd);
    if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
    if (root && root.parentElement) root.parentElement.style.removeProperty("--ic-console-h");
    if (root) { root.remove(); root = null; }
    screen = null; titleEl = null; copyBtn = null; closeBtn = null; resizeHandle = null;
    tabsContainer = null; terminalView = null; shortcutsView = null;
    shortcutPanels = [];
    opened = false; lineCount = 0; activePanel = "terminal"; activeShortcutTab = "essentials";
  }

  function repaintLocale() {
    if (!root) return;
    root.setAttribute("aria-label", t(activePanel === "shortcuts" ? "shortcuts.title" : "console.title"));
    if (titleEl) titleEl.textContent = t("console.logs").toUpperCase();
    if (copyBtn) {
      copyBtn.setAttribute("aria-label", t("console.copyLogs"));
      bindTip(copyBtn, () => t("console.copyLogs"), "left");
    }
    if (closeBtn) closeBtn.setAttribute("aria-label", t("console.close"));
    /* Shortcuts content is resolved from host i18n at render time, so a locale
       change rebuilds it (labels + tabs + visible pane); the terminal pane has
       no i18n-tagged descendants. */
    if (shortcutsView) {
      renderShortcutsDom();
      renderTabs();
      if (opened) renderPanel();
    }
  }

  NS.consolePanel = {
    mount, unmount, show, hide, toggle, setPanel, repaintLocale,
    writeEntries: writeEntriesStyled,
    isOpen: () => opened,
    activePanel: () => activePanel,
  };
})();
