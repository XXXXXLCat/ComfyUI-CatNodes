/* Shared engine behind Group Control 🐈‍⬛ and Node Control 🐈‍⬛.

   Both nodes are the same machine pointed at a different subject: a list of
   canvas things, one switch each, plus filters, ordering and an interaction
   mode. The subject-specific half (what counts as a row, what "off" does to
   it) is passed in by the caller; everything else — persistence, node sizing,
   the graph watch — lives here so the two panels can never drift out of sync.

   Settings live in the node's advanced inputs (a keyword box / colour dropdown /
   sort / reverse / mode / close flavour — the widgets behind the ⋮ show-advanced
   toggle), so they are edited in place and travel with the workflow. This
   engine only reads those widget values; the on/off state stays in properties.

   Nothing here is executed by the sampler. The panel writes `node.mode`
   directly, which is exactly what muting or bypassing a node by hand does.
*/

import { app } from "../../scripts/app.js";
import { textOf, langCode, loadTranslations } from "./i18n.js";

/* Panel chrome comes from locales/<lang>/main.json. Subject-specific copy is
   passed in by the caller as a catalogue-backed accessor; textOf() resolves it
   at render time so a language change is picked up without rebuilding the node. */
let renderedLang = null;

/* ---------------------------------------------------------------- constants */

export const MODE_ALWAYS = 0; // LiteGraph.ALWAYS  — node runs (row open)
export const MODE_NEVER = 2; // LiteGraph.NEVER   — node muted (row closed)
export const MODE_BYPASS = 4; // LiteGraph.BYPASS — node bypassed (row closed)

export const NODE_W = 288;
export const MIN_W = 170; // 手动拖拽时允许的最小宽度
export const ROW_H = 26;
export const LIST_PAD = 6;

/* 设置项的合法取值，与后端 schema 的 combo options 一一对应。 */
export const MODES = ["free", "always_one", "at_most_one", "at_least_one"];
export const SORTS = ["name", "position", "state", "color"];

/* 画布颜色菜单（LGraphCanvas.node_colors）的九个预设：名字 → 该预设可能涂在
   node.color / node.bgcolor / group.color 上的归一化 hex。颜色筛选用名字，
   匹配时展开成这些 hex（面板里的 tint 都经过 normColor）。 */
export const CANVAS_COLORS = {
  red: ["#332222", "#553333", "#aa8888"],
  brown: ["#332922", "#593930", "#b06634"],
  green: ["#223322", "#335533", "#88aa88"],
  blue: ["#222233", "#333355", "#8888aa"],
  pale_blue: ["#2a363b", "#3f5159", "#3f789e"],
  cyan: ["#222333", "#335555", "#88aaaa"],
  purple: ["#332233", "#553355", "#a1309b"],
  yellow: ["#443322", "#665533", "#b58b2a"],
  black: ["#222222", "#000000", "#444444"],
};

const DEFAULTS = {
  keyword: "",
  colors: "any",
  sort: "name",
  sortReverse: false,
  mode: "free",
  close: "bypass",
  on: null,
};

/* ------------------------------------------------------------------ helpers */

export function normColor(raw) {
  if (typeof raw === "number") return `#${raw.toString(16).padStart(6, "0")}`;
  if (typeof raw !== "string") return "";
  const c = raw.trim();
  if (!c.startsWith("#")) return "";
  if (c.length === 4) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toLowerCase();
  if (c.length >= 7) return c.slice(0, 7).toLowerCase();
  return "";
}

export function gBounds(g) {
  if (g._bounding) return [...g._bounding];
  if (g.bounding) return [...g.bounding];
  const p = g.pos || [0, 0];
  const s = g.size || [0, 0];
  return [p[0], p[1], s[0], s[1]];
}

export function nCenter(n) {
  const p = n.pos || [0, 0];
  if (n.collapsed || n._collapsed) return [p[0] + 30, p[1] + 12];
  const s = n.size || [100, 60];
  return [p[0] + s[0] / 2, p[1] + s[1] / 2];
}

export function pointIn(pt, r) {
  return pt[0] >= r[0] && pt[0] <= r[0] + r[2] && pt[1] >= r[1] && pt[1] <= r[1] + r[3];
}

export function rectIn(inner, outer) {
  return (
    inner[0] >= outer[0] &&
    inner[1] >= outer[1] &&
    inner[0] + inner[2] <= outer[0] + outer[2] &&
    inner[1] + inner[3] <= outer[1] + outer[3]
  );
}

export function nodeActive(n) {
  return n.mode !== MODE_BYPASS && n.mode !== MODE_NEVER && !(n.flags && n.flags.disabled);
}

/* 滚轮一律转交给画布：面板不做内部滚动，缩放手势不该在列表上失效。 */
function forwardWheel(e) {
  const canvasEl = (app.canvas && app.canvas.canvas) || document.querySelector("canvas");
  if (!canvasEl) return;
  e.preventDefault();
  e.stopPropagation();
  canvasEl.dispatchEvent(
    new WheelEvent("wheel", {
      clientX: e.clientX,
      clientY: e.clientY,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      deltaMode: e.deltaMode,
      bubbles: true,
      cancelable: true,
    })
  );
}

/* Every colour below is pulled from the tokens the ComfyUI front end already
   defines, so the panel follows whatever theme is active instead of carrying its
   own palette. Each var keeps a literal fallback for older front ends. */
function cssFor(p) {
  return `
.${p} { box-sizing: border-box; font-family: inherit; font-size:var(--text-xs, 12px); line-height: 1.45;
  color: var(--node-component-slot-text, #d8d8d8);
  padding: ${LIST_PAD}px; user-select: none; overflow: hidden; }
.${p} * { box-sizing: border-box; }
.${p}-list { overflow: visible; }
.${p}-row { position: relative; display: flex; align-items: center; gap: 10px;
  height: ${ROW_H}px; padding: 0 8px 0 15px; border-radius: 6px; cursor: pointer;
  transition: background .12s ease; }
.${p}-row::before { content: ""; position: absolute; left: 6px; top: 50%;
  transform: translateY(-50%); width: 3px; height: 12px; border-radius: 2px;
  background: var(--${p}-tint, transparent); }
.${p}-row:hover { background: var(--node-component-surface-hovered, #2b2b2b); }
.${p}-name { flex: 1 1 auto; overflow: hidden; white-space: nowrap;
  text-overflow: ellipsis; font-size:var(--text-xs, 12px); }
.${p}-row.off .${p}-name { color: var(--p-text-muted-color, #8a8a8a); }
.${p}-sw { position: relative; flex: 0 0 auto; width: 32px; height: 18px;
  border-radius: 999px; background: var(--node-component-border, #4a4a4a);
  border: 1px solid var(--node-component-border, #4a4a4a);
  transition: background .15s ease, border-color .15s ease; }
.${p}-sw i { position: absolute; top: 2px; left: 2px; width: 12px; height: 12px;
  border-radius: 50%; background: var(--node-component-slot-text, #e6e6e6);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--color-black) 35%, transparent); transition: transform .15s ease; }
.${p}-sw.on { background: var(--p-primary-color, #6d9dc5);
  border-color: var(--p-primary-color, #6d9dc5); }
.${p}-sw.on i { transform: translateX(14px); background: var(--color-white); }
.${p}-empty { padding: 10px; text-align: center; color: var(--p-text-muted-color, #777); }
`;
}

function injectCss(prefix) {
  const id = `${prefix}-style`;
  if (document.getElementById(id)) return;
  const el = document.createElement("style");
  el.id = id;
  el.textContent = cssFor(prefix);
  document.head.appendChild(el);
}

/* ------------------------------------------------------------ registration */

/* Wires one backend node id to a panel built by `build`. Kept here so both
   control nodes share exactly the same lifecycle hooks. */
export function registerControl({ nodeId, name, build }) {
  app.registerExtension({
    name,

    async setup() {
      await loadTranslations();
    },

    async beforeRegisterNodeDef(nodeType, nodeData) {
      if (!nodeData || nodeData.name !== nodeId) return;

      const baseCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const out = baseCreated ? baseCreated.apply(this, arguments) : undefined;
        try {
          build(this);
        } catch (err) {
          console.error(`[${name}] panel failed to build`, err);
        }
        return out;
      };

      const baseRemoved = nodeType.prototype.onRemoved;
      nodeType.prototype.onRemoved = function () {
        if (this._ctl) this._ctl.dispose();
        return baseRemoved ? baseRemoved.apply(this, arguments) : undefined;
      };
    },
  });
}

/* ------------------------------------------------------------------- panel */

/* opts (subject-specific half). Every copy field takes `{ zh, en }` (a plain
   string still works and is shown as-is):
     store             — properties 键前缀，如 "gc" / "nc"
     prefix            — CSS class prefix, e.g. "catgc" / "catnc"
     emptyIdle         — 画布上还没有可控制对象时的文案
     emptyFiltered     — 有对象但被筛选条件挡完时的文案
     emptyNoKeyword    — keyword 高级输入为空时的文案（不列出任何对象）
     readAll           — () => items，item = { key, label, match?, tint, state, pos }
     applyItem         — (item, open, closeFlavor) => 写回画布
   其余设置项（关键词/颜色/排序/倒序/模式/关闭方式）来自节点的高级输入 widget。 */
export function createControlPanel(node, opts) {
  const p = opts.prefix;
  injectCss(p);

  let cfg = loadCfg(node);
  let dirty = true;
  let all = [];
  let shown = [];
  let alive = true;

  /* 宽度由用户说了算：node.size 随时可能被 litegraph 重算或我们的 render 重写，
     所以把「用户最后认可的宽度」单独存在 properties 里，随工作流一起存档。
     appliedW/H 记录最后一次由本面板写入的尺寸，用来区分「用户改的」和「我们自己写的」。 */
  let appliedW = 0;

  const root = document.createElement("div");
  root.className = p;
  const listEl = document.createElement("div");
  listEl.className = `${p}-list`;
  root.appendChild(listEl);

  /* ---- persistence ---- */

  function prop(key) {
    return `${opts.store}_${key}`;
  }

  /* 设置内容住在「显示高级输入」的 widget 里（后端 schema advanced=True）；
     旧工作流的 properties 里可能还留着弹窗时代的设置，作为兜底读一次。 */
  function loadCfg(target) {
    const st = target.properties || (target.properties = {});
    const next = { ...DEFAULTS };
    const wv = (name) => {
      const w = (target.widgets || []).find((w) => w.name === name);
      return w ? w.value : undefined;
    };
    const legacy = (key) => st[prop(key)];

    const kw = wv("keyword") ?? legacy("keyword");
    if (typeof kw === "string") next.keyword = kw;

    /* colors 是普通 Combo，值为预设名或 "any"（不过滤）。旧工作流里可能是
       预设名数组或 hex 数组，取第一个能认出的预设迁到新语义。 */
    const colorW = (target.widgets || []).find((w) => w.name === "colors");
    const rawColors = wv("colors") ?? legacy("colors");
    if (typeof rawColors === "string" && (rawColors === "any" || CANVAS_COLORS[rawColors])) {
      next.colors = rawColors;
    } else if (Array.isArray(rawColors)) {
      const fromNames = rawColors.find((c) => typeof c === "string" && CANVAS_COLORS[c]);
      if (fromNames) {
        next.colors = fromNames;
      } else {
        const hexes = rawColors.map(normColor).filter(Boolean);
        next.colors =
          Object.keys(CANVAS_COLORS).find((name) =>
            hexes.some((h) => CANVAS_COLORS[name].includes(h))
          ) || "any";
      }
      /* 把迁移后的单值写回 widget，避免下拉框里还显示着旧数组。 */
      if (colorW) colorW.value = next.colors;
    }

    const sort = wv("sort") ?? legacy("sort");
    if (SORTS.includes(sort)) next.sort = sort;
    const rev = wv("sort_reverse") ?? legacy("sortReverse");
    if (typeof rev === "boolean") next.sortReverse = rev;
    const mode = wv("mode") ?? legacy("mode");
    if (MODES.includes(mode)) next.mode = mode;
    const close = wv("close") ?? legacy("close");
    if (close === "bypass" || close === "mute") next.close = close;
    if (Array.isArray(st[prop("on")])) next.on = st[prop("on")].slice();
    return next;
  }

  /* 只有面板自己维护的开合状态需要写回；设置项由高级输入 widget 序列化。 */
  function save() {
    const st = node.properties || (node.properties = {});
    st[prop("on")] = (cfg.on || []).slice();
  }

  function reload() {
    cfg = loadCfg(node);
  }

  /* ---- filtering ---- */

  /* 关键词支持多个：仅以分号 `;` 作分隔符，任一命中即显示（OR）。 */
  function keywordList() {
    return (cfg.keyword || "")
      .split(";")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  function visibleItems(src) {
    let list = src.slice();
    const kws = keywordList();
    if (kws.length) {
      list = list.filter((it) => {
        const hay = (it.match || it.label || "").toLowerCase();
        return kws.some((k) => hay.includes(k));
      });
    }
    if (cfg.colors !== "any" && CANVAS_COLORS[cfg.colors]) {
      const allowed = new Set(CANVAS_COLORS[cfg.colors]);
      list = list.filter((it) => it.tint && allowed.has(it.tint.toLowerCase()));
    }
    const byName = (a, b) =>
      (a.label || "").localeCompare(b.label || "", undefined, { sensitivity: "base", numeric: true });
    const byPos = (a, b) =>
      (a.pos ? a.pos[1] : 0) - (b.pos ? b.pos[1] : 0) ||
      (a.pos ? a.pos[0] : 0) - (b.pos ? b.pos[0] : 0);
    /* By state：开（在当前 on 集合里）的浮到顶，关的沉底；同状态内按名稳定排序。 */
    const onSet = new Set(cfg.on || []);
    const byState = (a, b) => {
      const ao = onSet.has(a.key) ? 0 : 1;
      const bo = onSet.has(b.key) ? 0 : 1;
      return ao - bo || byName(a, b);
    };
    /* By color：按 tint 十六进制聚类，无颜色（透明）的排到最后；同色按名排序。 */
    const byColor = (a, b) => {
      const ca = (a.tint || "").toLowerCase();
      const cb = (b.tint || "").toLowerCase();
      if (!ca && !cb) return byName(a, b);
      if (!ca) return 1;
      if (!cb) return -1;
      return ca.localeCompare(cb) || byName(a, b);
    };
    const cmp =
      cfg.sort === "position" ? byPos :
      cfg.sort === "state" ? byState :
      cfg.sort === "color" ? byColor : byName;
    list.sort(cmp);
    if (cfg.sortReverse) list.reverse();
    return list;
  }

  /* ---- state resolution ---- */

  function syncOn(list) {
    if (cfg.on === null) {
      cfg.on = list.filter((it) => it.state !== false).map((it) => it.key);
      return true;
    }
    let changed = false;
    const keys = new Set(list.map((it) => it.key));
    const kept = cfg.on.filter((k) => keys.has(k));
    if (kept.length !== cfg.on.length) changed = true;
    cfg.on = kept;
    for (const it of list) {
      if (it.state === null) continue; // 混合状态：不猜用户的意图
      const has = cfg.on.includes(it.key);
      if (it.state === true && !has) {
        cfg.on.push(it.key);
        changed = true;
      } else if (it.state === false && has) {
        cfg.on = cfg.on.filter((k) => k !== it.key);
        changed = true;
      }
    }
    return changed;
  }

  function enforceMode(list) {
    if (cfg.mode === "always_one") {
      if (!list.length) {
        cfg.on = [];
        return;
      }
      /* 留「列表里最靠前的那一个」而不是存档顺序里碰巧第一个，
         这样排序方式一变，保留下来的行仍然是用户看到的第一行。 */
      const onSet = new Set(cfg.on || []);
      const first = list.find((it) => onSet.has(it.key)) || list[0];
      cfg.on = [first.key];
    } else if (cfg.mode === "at_most_one") {
      if (cfg.on.length > 1) {
        const onSet = new Set(cfg.on);
        const first = list.find((it) => onSet.has(it.key));
        cfg.on = [first ? first.key : cfg.on[0]];
      }
    } else if (cfg.mode === "at_least_one") {
      /* 不允许全部关掉：列表非空但 on 为空时，保留排序后最靠前的那一个。 */
      if (list.length && cfg.on.length === 0) cfg.on = [list[0].key];
    }
  }

  function wantsApply(list) {
    const onSet = new Set(cfg.on || []);
    return list.some((it) => it.state !== null && it.state !== onSet.has(it.key));
  }

  function apply(list) {
    const onSet = new Set(cfg.on || []);
    for (const it of list) {
      if (it.state === null) continue;
      const open = onSet.has(it.key);
      if (it.state === open) continue;
      opts.applyItem(it, open, cfg.close);
      it.state = open;
    }
    /* Mode writes already emit node:property:changed, which the graph watch
       below picks up. change() is kept only for the host's canvas dirty flag. */
    try {
      if (app.graph && app.graph.change) app.graph.change();
    } catch (_) {}
    markCanvas();
  }

  function markCanvas() {
    try {
      if (node.setDirtyCanvas) node.setDirtyCanvas(true, true);
      else if (app.canvas && app.canvas.setDirty) app.canvas.setDirty(true, true);
    } catch (_) {}
  }

  /* ---- rendering ---- */

  /* 高度交给 ComfyUI / DOM 自动：节点高度由面板 DOM 内容的实际渲染高度决定，
     本面板不进行任何 setSize 高度操作，也不把高度存进 properties，从而杜绝
     「刷新一次就涨一点」的反馈循环（强制高度与 DOM 实际高度互相覆盖并被工作流
     存档累积）。宽度仍由用户掌控（见 desiredWidth / node.onResize）。 */

  /* 宽度归用户：litegraph 随时可能重算 node.size，本面板每次 render 也会写尺寸，
     所以「用户最后认可的宽度」必须单独存档，否则一拉宽就被打回默认值。 */
  function desiredWidth() {
    const saved = (node.properties || {})[prop("w")];
    if (typeof saved === "number" && saved >= MIN_W) return saved;
    return NODE_W;
  }

  /* 只改宽度：高度一律不动，留给 ComfyUI 按 DOM 内容自动测量。 */
  function resize() {
    const w = Math.round(desiredWidth());
    if (w === appliedW) return; // 只在宽度真的变了时写，避免重绘抖动
    appliedW = w;
    if (typeof node.setSize === "function" && node.size) {
      node.setSize([w, node.size[1]]);
    } else if (node.size) {
      node.size[0] = w;
    }
    markCanvas();
  }

  function render() {
    renderedLang = langCode();
    listEl.textContent = "";

    if (!keywordList().length) {
      /* Name keywords 为空：不列出任何对象，只给一行提示。 */
      const empty = document.createElement("div");
      empty.className = `${p}-empty`;
      empty.textContent = textOf(opts.emptyNoKeyword);
      listEl.appendChild(empty);
    } else if (!shown.length) {
      const empty = document.createElement("div");
      empty.className = `${p}-empty`;
      empty.textContent = all.length ? textOf(opts.emptyFiltered) : textOf(opts.emptyIdle);
      listEl.appendChild(empty);
    } else {
      const onSet = new Set(cfg.on || []);
      for (const it of shown) {
        const open = onSet.has(it.key);
        const row = document.createElement("div");
        row.className = `${p}-row${open ? "" : " off"}`;
        row.style.setProperty(`--${p}-tint`, it.tint || "transparent");

        const name = document.createElement("div");
        name.className = `${p}-name`;
        name.textContent = it.label;

        const sw = document.createElement("div");
        sw.className = `${p}-sw${open ? " on" : ""}`;
        sw.appendChild(document.createElement("i"));

        row.appendChild(name);
        row.appendChild(sw);
        row.addEventListener("mousedown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggle(it.key);
        });
        row.addEventListener("pointerdown", (e) => e.stopPropagation());
        listEl.appendChild(row);
      }
    }

    resize();
  }

  root.addEventListener("wheel", forwardWheel, { passive: false });

  /* ---- interaction ---- */

  function toggle(key) {
    const open = cfg.on.includes(key);
    if (cfg.mode === "always_one") {
      if (open) return; // one row must stay open
      cfg.on = [key];
    } else if (cfg.mode === "at_most_one") {
      cfg.on = open ? [] : [key];
    } else if (cfg.mode === "at_least_one") {
      if (open && cfg.on.length <= 1) return; // 必须至少留一个开着
      cfg.on = open ? cfg.on.filter((k) => k !== key) : cfg.on.concat([key]);
    } else {
      cfg.on = open ? cfg.on.filter((k) => k !== key) : cfg.on.concat([key]);
    }
    save();
    apply(shown);
    render();
  }

  function refresh(forceApply) {
    all = opts.readAll();
    shown = visibleItems(all);
    const changed = syncOn(shown);
    enforceMode(shown);
    if (changed) save();
    /* Name keywords 为空时面板不列出对象，也不再向画布写任何 mode。 */
    if (keywordList().length && (forceApply || wantsApply(shown))) apply(shown);
    render();
  }

  /* ---- advanced-input watch ----
     设置内容（keyword / colours / sort / reverse / mode / close）是节点的高级
     输入 widget。包一层 callback 让改动立刻生效；widget 没暴露 callback 时，
     现有的轮询 + pointerup 兜底会在半秒内追上。 */

  const SETTING_WIDGETS = ["keyword", "colors", "sort", "sort_reverse", "mode", "close"];
  function watchSettingWidgets() {
    for (const w of node.widgets || []) {
      if (!SETTING_WIDGETS.includes(w.name)) continue;
      const base = w.callback;
      w.callback = function (...args) {
        const out = typeof base === "function" ? base.apply(this, args) : undefined;
        dirty = true;
        return out;
      };
    }
  }
  watchSettingWidgets();

  /* ---- graph change watch ----
     ComfyUI dispatches these events on the graph instance. Subscribing per
     panel avoids the old global `app.graph.change` wrapper, where one panel's
     dispose() could restore the base method and silently remove another
     panel's wrapper. `graph.change()` itself dispatches no event, so keyboard
     shortcuts and pointer-up cover the gaps (group edits, undo/redo, drags). */

  function markDirty() {
    if (alive) dirty = true;
  }

  function onPropertyChanged(event) {
    const property = event?.detail?.property;
    if (
      property === "mode" ||
      property === "title" ||
      property === "color" ||
      property === "bgcolor" ||
      property === "flags.ghost"
    ) {
      markDirty();
    }
  }

  const graphEvents = [
    ["node:added", markDirty],
    ["node:removed", markDirty],
    ["configured", markDirty],
    ["node:property:changed", onPropertyChanged],
  ];
  let watchedGraph = null;

  function bindGraph(graph) {
    if (graph === watchedGraph) return;
    if (watchedGraph?.events?.removeEventListener) {
      for (const [name, handler] of graphEvents) {
        watchedGraph.events.removeEventListener(name, handler);
      }
    }
    watchedGraph = graph;
    if (graph?.events?.addEventListener) {
      for (const [name, handler] of graphEvents) {
        graph.events.addEventListener(name, handler);
      }
    }
  }

  bindGraph(app.graph);

  function onKey(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = String(e.key || "").toLowerCase();
    if (["b", "m", "z", "y"].includes(key)) setTimeout(markDirty, 120);
  }
  function onPointerUp(e) {
    if (root.contains(e.target)) return; // our own controls refresh themselves
    markDirty();
  }
  function onVis() {
    if (!document.hidden) markDirty();
  }
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerup", onPointerUp);
  document.addEventListener("visibilitychange", onVis);

  const timer = setInterval(() => {
    if (!alive) return;
    if (!node.graph) {
      dispose();
      return;
    }
    bindGraph(app.graph); // a workflow load can replace the graph instance
    if (langCode() !== renderedLang) dirty = true;
    if (document.hidden || !dirty) return;
    dirty = false;
    try {
      /* 设置内容住在高级输入 widget 里：每次刷新先重读一遍，用户在 ⋮ 面板里
         改关键词/排序/模式才会生效（widget callback 只是提前标记 dirty）。 */
      reload();
      refresh(false);
    } catch (err) {
      console.error(`[${p}] refresh failed`, err);
    }
  }, 450);

  function dispose() {
    alive = false;
    clearInterval(timer);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerup", onPointerUp);
    document.removeEventListener("visibilitychange", onVis);
    bindGraph(null);
  }

  /* ---- mount ---- */

  const domWidget = node.addDOMWidget(`${opts.store}_panel`, "custom", root, {
    serialize: false,
    hideOnZoom: false,
  });
  /* 不覆盖 computeSize：让 DOM widget 走 ComfyUI 默认测量（高度跟随内容，由
     _arrangeWidgets 基于 DOM 实际渲染高度决定）——即「交给 ComfyUI 自动控制」。 */

  const hadSaved = Array.isArray((node.properties || {})[prop("on")]);

  /* 手动拖拽节点角落时，litegraph 走 setSize() 并回调 onResize：
     把用户拖出来的宽度记进 properties，下次 render 就用它而不是默认宽度。
     注意必须包住已有实现（addDOMWidget 之类可能也挂了 onResize）。 */
  const baseOnResize = node.onResize;
  node.onResize = function (sz) {
    if (typeof baseOnResize === "function") {
      try {
        baseOnResize.call(this, sz);
      } catch (_) {}
    }
    /* 只记录用户拖出来的宽度；高度交给 ComfyUI 自动，不读不存不回写。 */
    const raw = sz && Math.round(sz[0]);
    if (raw > 0) {
      const w = Math.max(MIN_W, raw);
      if (w !== appliedW) {
        node.properties = node.properties || {};
        node.properties[prop("w")] = w;
        appliedW = 0; // 让下一次 render 把（可能被夹到 MIN_W 的）宽度写回去
        dirty = true;
      }
    }
  };

  /* 载入工作流时 litegraph 在 onNodeCreated 之后才还原 properties 与 node.size，
     所以补一次 configure 钩子：既采信存档尺寸（兼容本次更新之前保存的旧工作流），
     也重新读一遍配置——否则面板会一直用着建节点那一刻的默认值。 */
  const baseConfigure = node.onConfigure;
  node.onConfigure = function (info) {
    if (typeof baseConfigure === "function") {
      try {
        baseConfigure.call(this, info);
      } catch (_) {}
    }
    // 只认存档里显式写下的 size（新建节点没有），避免把 litegraph 的默认值当成用户意图
    const restored = info && info.size && info.size[0];
    if (restored >= MIN_W && typeof node.properties[prop("w")] !== "number") {
      node.properties[prop("w")] = Math.round(restored);
      appliedW = 0;
    }
    watchSettingWidgets(); // 载入工作流可能重建 widget，重新包一层
    reload();
    dirty = true;
  };

  refresh(hadSaved);
  dirty = false;

  // The catalogue is fetched asynchronously. Re-render once it lands so the
  // first paint never sticks with the English fallbacks.
  loadTranslations().then(() => {
    if (!alive) return;
    dirty = true;
    refresh(false);
  });

  // 右键菜单 / 移除节点等生命周期钩子通过这里回到面板实例。
  const api = {
    dispose,
    reload,
    refresh,
    get cfg() {
      return cfg;
    },
  };
  node._ctl = api;
  return api;
}
