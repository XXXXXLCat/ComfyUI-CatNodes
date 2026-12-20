/* 画布设置面板（可扩展框架）。
 *
 * 侧栏「设置」按钮打开本弹窗。所有设置项都在下面的 SETTINGS 注册表里声明：
 * 以后新增设置只需往 SETTINGS 追加一项，面板会自动渲染，open()/渲染逻辑不用改。
 *
 * 外观 1:1 复刻 ComfyUI 原生 SettingDialog.vue（size="md"）+ BaseModalLayout：
 *   - 外壳 relative overflow-hidden rounded-2xl border bg-background shadow-lg
 *     + h-[80vh] w-[90vw] max-w-[1400px]（BaseModalLayout SIZE_CLASSES.md）
 *   - 内部 grid 两列 leftPanelWidth=14rem / 1fr
 *   - 左栏 nav(bg-card)：h-18 标题头 + px-3 搜索框 + nav(NavTitle/NavItem)
 *   - 右栏(bg-background)：h-18 头(关闭按钮) + content(px-6 pb-10)
 *   - 设置行 FormItem：flex min-h-8 gap-2 / label text-sm text-muted-foreground
 * 外壳与控件逐字复用宿主 class，不引入自定义配色。设置值由 NS.prefs 写入
 * user/<用户>/Cat-Nodes/prefs.json，键名即设置项 id，core 侧走同一份缓存。
 */
import {
  ICONS as FLOW_ICONS,
} from "./flow-icons.js";
import {
  MODELS as IMAGE_MODEL_SPECS,
  OPEN_IMAGE_ORDER as IMAGE_MODEL_ORDER,
  READER_FILES as IMAGE_READER_FILES,
  DEFAULT_MODEL as IMAGE_DEFAULT_MODEL,
  tuneOf as IMAGE_TUNE_OF,
  IMAGE_RATIOS as IMAGE_RATIO_OPTIONS,
} from "./studio-image.js";
import {
  MODELS as IMAGE_EXTEND_MODEL_SPECS,
  OPEN_IMAGE_ORDER as IMAGE_EXTEND_MODEL_ORDER,
  READER_FILES as IMAGE_EXTEND_READER_FILES,
  DEFAULT_MODEL as IMAGE_EXTEND_DEFAULT_MODEL,
  tuneOf as IMAGE_EXTEND_TUNE_OF,
} from "./studio-image-extend.js";
import {
  MODELS as VIDEO_MODEL_SPECS,
  DEFAULT_MODEL as VIDEO_DEFAULT_MODEL,
  secondsRange as VIDEO_SECONDS_RANGE,
  tuneOf as VIDEO_TUNE_OF,
  refImageSizeOf as VIDEO_REF_IMAGE_SIZE_OF,
  schedulersOf as VIDEO_SCHEDULERS_OF,
  VIDEO_RATIOS as VIDEO_RATIO_OPTIONS,
} from "./studio-video.js";
import {
  MODELS as VIDEO_EXTEND_MODEL_SPECS,
  OPEN_VIDEO_ORDER as VIDEO_EXTEND_MODEL_ORDER,
  DEFAULT_MODEL as VIDEO_EXTEND_DEFAULT_MODEL,
  addRange as VIDEO_EXTEND_ADD_RANGE,
  ADD_DEFAULT as VIDEO_EXTEND_ADD_DEFAULT,
  tuneOf as VIDEO_EXTEND_TUNE_OF,
  schedulersOf as VIDEO_EXTEND_SCHEDULERS_OF,
} from "./studio-video-extend.js";
import {
  MODELS as AUDIO_MODEL_SPECS,
  DEFAULT_MODEL as AUDIO_DEFAULT_MODEL,
  secondsRange as AUDIO_SECONDS_RANGE,
  formatOf as AUDIO_FORMAT_OF,
} from "./studio-audio.js";
import {
  MODELS as TEXT_MODEL_SPECS,
  DEFAULT_MODEL as TEXT_DEFAULT_MODEL,
  maxLengthRange as TEXT_MAX_LENGTH_RANGE,
} from "./studio-text.js";
import {
  MODELS as REMOVE_BACKGROUND_MODEL_SPECS,
  advancedOf as REMOVE_BACKGROUND_ADVANCED_OF,
  DEFAULT_MODEL as REMOVE_BACKGROUND_DEFAULT_MODEL,
  tuneOf as REMOVE_BACKGROUND_TUNE_OF,
} from "./studio-remove-background.js";
import {
  MODELS as IMAGE_UPSCALE_MODEL_SPECS,
  DEFAULT_MODEL as IMAGE_UPSCALE_DEFAULT_MODEL,
  variantIdOf as IMAGE_UPSCALE_VARIANT_ID_OF,
  scaleOf as IMAGE_UPSCALE_SCALE_OF,
  colorMethodOf as IMAGE_UPSCALE_COLOR_METHOD_OF,
} from "./studio-image-upscale.js";
import {
  MODELS as VIDEO_UPSCALE_MODEL_SPECS,
  DEFAULT_MODEL as VIDEO_UPSCALE_DEFAULT_MODEL,
  scaleOf as VIDEO_UPSCALE_SCALE_OF,
  colorMethodOf as VIDEO_UPSCALE_COLOR_METHOD_OF,
} from "./studio-video-upscale.js";
import {
  MODELS as VIDEO_INTERPOLATE_MODEL_SPECS,
  DEFAULT_MODEL as VIDEO_INTERPOLATE_DEFAULT_MODEL,
  variantIdOf as VIDEO_INTERPOLATE_VARIANT_ID_OF,
  scaleOf as VIDEO_INTERPOLATE_SCALE_OF,
} from "./studio-video-interpolate.js";

(() => {
  const NS = (window.InfCanvas = window.InfCanvas || {});
  const t = (key, params) => (NS.i18n ? NS.i18n.t(key, params) : key);
  /* Model names are literal file names, not i18n keys: route them through
     optLabel() so the i18n layer never logs a "missing key" warning. */
  const optLabel = (opt) => (opt && opt.labelKey ? t(opt.labelKey) : String(opt?.label ?? opt?.value ?? ""));
  /* Default-parameter option values: map the node's literal values to the
     same wording the node shows (flow-node-template.js button faces and
     popovers), without inventing new labels. */
  const PARAM_OPTION_I18N = {
    seedMode: { random: "studio.seedRandom", fixed: "studio.seedFixed",
      up: "studio.seedUp", down: "studio.seedDown" },
    extendOut: { join: "studio.extendWhole", new: "studio.extendNewClip" },
    colorCorrection: { none: "studio.upscaleColorNone", lab: "studio.upscaleColorLab",
      wavelet: "studio.upscaleColorWavelet", adain: "studio.upscaleColorAdain" },
  };
  const paramOptionLabel = (key, value, labels) => {
    const raw = String(value);
    if (key === "format" || key === "size") return raw.toUpperCase();
    if (key === "scale") return raw + "x";
    if (key === "ratio") return raw === "auto" ? t("studio.ratioAuto") : raw;
    if (key === "upscaleVariant" && labels && labels[raw]) return labels[raw];
    /* Fixed-sigma schedulers render as Default on the node too
       (flow-node-view.js studioSchedulerLabel). */
    if (key === "scheduler" && (raw === "default" || raw === "pika"))
      return t("studio.extendSchedulerDefault");
    const map = PARAM_OPTION_I18N[key];
    return map && map[raw] ? t(map[raw]) : raw;
  };
  /* Node toolbar glyphs, named exactly as the node's <IcIcon :local="true">
     names in flow-node-template.js. makeParamIcon() reads the shared canvas
     icon table (flow-icons.js) so the settings row draws pixel-identical SVGs
     instead of host lucide masks (the host sheet lacks several of them). */
  const PARAM_BOOL_ICON = {
    cleanup: "st-brush-cleaning", thinking: "brain", turbo: "bolt",
    extendSound: "volume-2", splitLatent: "blocks", fpsMultiplier: "gauge",
    mossBase: "image-sparkles", mossSlg: "layers-minus",
  };
  const PARAM_ICON = {
    maxLength: "ruler", seconds: "clock", size: "gem", scale: "image-upscale",
    colorCorrection: "aperture", extendOut: "layers", format: "save-plus",
  };
  /* Node studio toolbar order (flow-node-template.js <.icn__st-row>).
     Settings renders the same buttons in the same sequence in ONE row,
     with no heading and no per-control labels. "tune" is the single
     settings-2 icon button standing for sampler/scheduler/steps/CFG. */
  const NODE_ROW_ORDER = ["upscaleVariant", "refImageSize", "scale", "fpsMultiplier",
    "colorCorrection", "splitLatent", "maxLength", "ratio", "size", "seconds",
    "seedMode", "extendSound", "extendOut", "tune", "thinking", "format", "turbo",
    "mossBase", "mossSlg", "cleanup"];
  const makeParamIcon = (name, size = 14) => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = FLOW_ICONS[name] || "";
    return svg;
  };
  /* ---- Node-skin primitives reused by the default-param area ------------
     flow-node-template.js renders these seed marks / ratio outlines inline;
     re-create them here so the settings control faces match the node. */
  function fillSeedMark(host, mode) {
    host.replaceChildren();
    const m = mode || "random";
    if (m === "fixed") host.appendChild(makeParamIcon("pencil-off", 14));
    else if (m === "up") host.textContent = "+1";
    else if (m === "down") host.textContent = "−1";
    else host.appendChild(makeParamIcon("shuffle", 14));
  }
  function seedMarkNode(mode) {
    const host = el("span", "seed-mark");
    host.setAttribute("aria-hidden", "true");
    fillSeedMark(host, mode);
    return host;
  }
  /* Mirrors flow-node-view.js::studioRatioRectOf (14px-max outline in 18px box). */
  function ratioRectOf(value) {
    const [a, b] = String(value || "1:1").split(":").map(Number);
    const scale = 14 / Math.max(a || 1, b || 1);
    const w = Math.max(5, (a || 1) * scale);
    const h = Math.max(5, (b || 1) * scale);
    return { x: (18 - w) / 2, y: (18 - h) / 2, w, h };
  }
  function fillRatioShape(host, value) {
    host.replaceChildren();
    const r = ratioRectOf(value);
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 18 18");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("aria-hidden", "true");
    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", r.x.toFixed(2));
    rect.setAttribute("y", r.y.toFixed(2));
    rect.setAttribute("width", r.w.toFixed(2));
    rect.setAttribute("height", r.h.toFixed(2));
    rect.setAttribute("rx", "1.5");
    svg.appendChild(rect);
    host.appendChild(svg);
  }
  /* Native ComfyUI tooltip (shared engine in native-tip.js). */
  const bindTip = (el, text, side) => {
    if (!el) return el;
    if (NS.tip?.bindTip) return NS.tip.bindTip(el, text, side);
    return el;
  };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  /* ---- 原生 class 常量：逐字抄自宿主前端（见 sourcemap）---- */
  /* buttonVariants() base（packages/design-system/src/button.variants.ts）。 */
  const BTN = "relative inline-flex cursor-pointer touch-manipulation appearance-none "
    + "items-center justify-center gap-2 rounded-md border-none font-inter text-sm font-medium "
    + "whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:ring-ring "
    + "focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 "
    + "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([width]):not([height])]:size-4";
  /* BaseModalLayout 关闭按钮：variant=secondary（默认）+ size=lg + class w-10，
     默认图标 icon-[lucide--x]。 */
  const BTN_CLOSE = BTN + " h-10 rounded-lg px-4 py-2 text-sm "
    + "bg-secondary text-foreground hover:bg-accent w-10";
  /* SearchInput.vue md（searchInput.variants.ts base + size.md）+ SettingDialog
     传入的 `rounded-lg ring-1 ring-border/50`。 */
  const SEARCH_ANCHOR = "relative flex w-full cursor-text items-center rounded-lg ring-1 ring-border/50 "
    + "bg-secondary text-foreground focus-within:ring-1 focus-within:ring-ring h-8 px-2 py-1.5";
  /* sizeConfig.md: icon size-4 / iconPos left-3 / inputPl pl-7 / inputText text-xs
     / clearPos left-2.5。
     注意 icon 与 clear 互斥：有输入时左侧放大镜换成 X 按钮，不是右侧另放一个。 */
  const SEARCH_ICON = "pointer-events-none absolute left-3 size-4 icon-[lucide--search]";
  const SEARCH_ICON_POS = "absolute left-3";
  const SEARCH_INPUT = "size-full border-none bg-transparent outline-none pl-7 text-xs";
  /* Button variant=textonly + size=icon-sm（size-5 p-0）+ clearPos left-2.5。
     刻意不用 BTN 常量：其 base 带 `relative`，会压掉这里的 `absolute`。 */
  const BTN_ICON_SM = "absolute left-2.5 inline-flex cursor-pointer touch-manipulation appearance-none "
    + "items-center justify-center border-none rounded-md bg-transparent text-foreground "
    + "font-inter text-sm font-medium transition-colors hover:bg-accent "
    + "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none size-5 p-0";
  /* NavItem.vue（active → bg-muted，否则 hover:bg-accent）。 */
  const NAV_ITEM = "flex cursor-pointer items-center-safe gap-2 rounded-md p-3 "
    + "text-sm text-foreground transition-colors select-none";
  /* 设置项 name-prefix 图标（Comfy.Locale 的 pi pi-language）：原生是 Tag
     severity=primary，实测 30x22 / rounded-md px-2 py-1 / text-sm font-bold /
     bg-primary/10 / text-foreground，嵌在 label span 内、文字前面。 */
  const SETTING_ICON = "inline-flex shrink-0 items-center justify-center gap-1 "
    + "whitespace-nowrap rounded-md px-2 py-1 text-sm font-bold bg-primary/10 text-foreground ";
  /* 语言 combo 下拉真值（从 sourcemap 提取，勿改）：
     FormItem.vue 对 combo 用 AppSingleSelect → SingleSelect，size 默认 'lg'，
     class=w-44。select.variants.ts selectTriggerVariants({size:'lg',border:'none'}):
       base: relative inline-flex cursor-pointer items-center rounded-lg
             border-[2.5px] border-solid bg-secondary text-foreground
             transition-all duration-200 ease-in-out outline-none select-none hover:bg-accent
       lg:   h-10   |   border none: border-transparent focus-visible/data-[state=open]:border-border
     内部值容器（SingleSelect.vue）: flex flex-1 items-center gap-2 overflow-hidden py-2 pl-2 + text-sm(lg)
     箭头容器 selectDropdownClass: flex shrink-0 cursor-pointer items-center justify-center pl-3
     箭头图标: icon-[lucide--chevron-down] text-muted-foreground
     实测截图 176x40 / 圆角8 / bg-secondary(38,39,41) / 白字14 / 灰箭头。
     ★真机量原生 Comfy.Locale trigger：computed padding=1px 6px、font=16px，
     故箭头右边距 = 6+2.5(border)=8.5px、icon=19px；我们的 root 继承 14px，
     必须在 makeSelect 里显式写回 1px 6px / 16px，否则箭头贴右且偏小。 */
  const SELECT_TRIGGER = "relative inline-flex h-10 w-44 cursor-pointer items-center "
    + "rounded-lg border-[2.5px] border-solid border-transparent bg-secondary "
    + "text-foreground transition-all duration-200 ease-in-out outline-none "
    + "select-none hover:bg-accent focus-within:border-border "
    + "data-[state=open]:border-border";
  const SELECT_DROPDOWN = "flex shrink-0 cursor-pointer items-center justify-center pl-3 [&_i]:size-5";
  /* SingleSelect.vue → SelectPortal/SelectContent（selectContentClass + 原生
     min-w-(--reka-select-trigger-width)）：popper sideOffset=8 / align=start，
     z-overlay + rounded-lg p-2 bg-background border shadow-md，条目 layout=single。
     挂 body 后由 infcanvas-style.js 现有的 body > div.z-overlay 白名单抬到
     2147483000（高于画布根 20000），不要另设 inline z-index 去压它。 */
  const SELECT_CONTENT = "z-overlay overflow-hidden rounded-lg p-2 bg-background text-foreground "
    + "border border-solid shadow-md data-[state=closed]:animate-out "
    + "data-[state=open]:animate-in data-[state=closed]:fade-out-0 "
    + "data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 "
    + "data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 "
    + "min-w-(--reka-select-trigger-width)";
  const SELECT_ITEM = "flex cursor-pointer items-center px-2 outline-none hover:bg-accent "
    + "relative w-full justify-between gap-3 rounded-sm py-3 text-sm select-none "
    + "focus:bg-accent data-[state=checked]:bg-muted data-[state=checked]:hover:bg-muted";
  const SELECT_ITEM_CHECK = "flex shrink-0 items-center justify-center";
  /* NavIcon.vue：size-4 shrink-0 text-foreground。 */
  const NAV_ICON = "size-4 shrink-0 text-foreground";
  /* NavTitle.vue：外层 div 承担 px-3/pt-5 与排布，h3 自带 m-0。 */
  const NAV_TITLE_WRAP = "m-0 flex items-center justify-between px-3 py-0 pt-5";
  const NAV_TITLE = "m-0 text-xs font-bold text-muted-foreground uppercase";

  /* 读的是内存缓存、写的是 per-user prefs.json，键名不变。 */
  const readVal = (id, def) => (NS.prefs ? NS.prefs.get(id, def) : def);
  const writeVal = (id, value) => NS.prefs?.set(id, value);

  /* ---- 生成进度环颜色：空字符串 = 跟随主题色（--primary）---- */
  const GEN_PROGRESS_COLOR_ID = "InfCanvas.GenProgressColor";
  const applyGenProgressColor = (value) => {
    const root = document.querySelector("#infcanvas-vueflow");
    if (!root) return;
    if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) {
      root.style.setProperty("--ic-gen-progress-color", value);
    } else {
      root.style.removeProperty("--ic-gen-progress-color");
    }
  };

  /* ---- 画布翻译模型（Hunyuan MT3，models/Translate）---- */
  const TRANSLATE_BUILTIN_MODEL_ID = "InfCanvas.TranslateBuiltinModel";
  let builtinModelsReady = false;
  let builtinModelsPromise = null;

  async function loadBuiltinModels() {
    const item = SETTINGS.find((s) => s.id === TRANSLATE_BUILTIN_MODEL_ID);
    if (!item) return;
    let names = [];
    try {
      const api = window.comfyAPI?.api?.api;
      if (api?.fetchApi) {
        const response = await api.fetchApi("/api/infcanvas/translate/models");
        if (response.ok) {
          const data = await response.json();
          names = (Array.isArray(data?.models) ? data.models : [])
            .map((m) => String(m?.name || "")).filter(Boolean);
        }
      }
    } catch { /* backend unavailable: leave the list empty */ }
    const current = item.get();
    if (names.length && (!current || !names.includes(current))) {
      item.set(names[0]);
    } else if (!names.length && current) {
      item.set("");
    }
    /* Only models that are actually installed under models/Translate; an empty
       folder yields an empty dropdown. */
    item.options = names.map((name) => ({ value: name, label: name }));
    builtinModelsReady = true;
  }

  function ensureBuiltinModels() {
    if (!builtinModelsPromise) builtinModelsPromise = loadBuiltinModels();
    return builtinModelsPromise;
  }

  /* ---- 设置注册表：新增设置往这里加一项即可 ----
     type 支持 "switch" / "number" / "select" / "color"；group 决定它落在左侧哪个分类。 */
  const SETTINGS = [
    {
      id: "InfCanvas.ShowPreviewText",
      type: "switch",
      group: "canvas",
      label: "settings.showPreviewText",
      desc: "settings.generatingImagesVideosAlsoShow",
      def: false,
      get: () => readVal("InfCanvas.ShowPreviewText", false),
      set: (value) => writeVal("InfCanvas.ShowPreviewText", value),
    },
    {
      id: "InfCanvas.Setting.WriteLoraTriggers",
      type: "switch",
      group: "canvas",
      label: "settings.writeLoraTriggers",
      desc: "settings.writeLoraTriggersHint",
      def: true,
      get: () => readVal("InfCanvas.Setting.WriteLoraTriggers", true),
      set: (value) => writeVal("InfCanvas.Setting.WriteLoraTriggers", value),
    },
    {
      id: GEN_PROGRESS_COLOR_ID,
      type: "color",
      group: "canvas",
      label: "settings.genProgressColor",
      desc: "settings.genProgressColorDesc",
      def: "",
      get: () => readVal(GEN_PROGRESS_COLOR_ID, ""),
      set: (value) => { writeVal(GEN_PROGRESS_COLOR_ID, value); applyGenProgressColor(value); },
    },
    {
      id: TRANSLATE_BUILTIN_MODEL_ID,
      type: "select",
      group: "canvas",
      section: "translation",
      sectionLabel: "settings.translationSection",
      label: "settings.builtinTranslateModel",
      desc: "settings.builtinTranslateModelDesc",
      hint: "settings.builtinTranslateModelHint",
      def: "",
      options: [{ value: "", label: "" }],
      get: () => readVal(TRANSLATE_BUILTIN_MODEL_ID, ""),
      set: (value) => writeVal(TRANSLATE_BUILTIN_MODEL_ID, value),
    },
  ];
  /* 提前拉取模型列表；面板打开时若还没回来，open() 会等它并补一次重绘。 */
  void ensureBuiltinModels();

  /* 左侧导航分组（useSettingUI.ts navGroups 的简化版）。每一项 id 对应一个
     分类；点击后右侧只渲染 group===id 的设置。 */
  const NAV_GROUPS = [
    {
      title: "sidebar.canvas",
      items: [
        { id: "canvas", label: "shortcuts.canvasSettings", icon: "icon-[lucide--settings]" },
        { id: "models", label: "settings.modelManager", icon: "icon-[lucide--layers]" },
      ],
    },
  ];

  /* ---- 模型管理（按节点分组的模型目录 + 下载状态 + 节点列表显隐）----
     目录直接来自四个 Studio 节点的模型表：主模型一张卡片，附属文件（文本
     编码器 / VAE / LoRA / 上采样器 / 提示词改写器）逐行列出，右侧勾号表示
     该文件已在本地模型目录（用宿主 object_info 各加载器节点的 combo 实时
     核对，与节点运行时的可选列表同一来源）。每张卡片一个开关控制该主模型
     是否出现在节点的模型列表：写入 prefs「InfCanvas.Models.Hidden」并广播
     infcanvas:models-changed，节点视图监听同一事件即时过滤。卡片名称前的
     折叠箭头只收起文件明细，默认折叠，展开状态写入 prefs「InfCanvas.Models.Expanded」。 */

  const MODELS_HIDDEN_KEY = "InfCanvas.Models.Hidden";
  const MODELS_EXPANDED_KEY = "InfCanvas.Models.Expanded";
  const MODELS_DEFAULT_KEY = "InfCanvas.Models.Default";
  const MODELS_CHANGED_EVENT = "infcanvas:models-changed";

  const readHiddenModels = () => {
    const value = NS.prefs ? NS.prefs.get(MODELS_HIDDEN_KEY, {}) : {};
    return (value && typeof value === "object" && !Array.isArray(value)) ? value : {};
  };
  const writeHiddenModels = (map) => {
    NS.prefs?.set(MODELS_HIDDEN_KEY, map);
    window.dispatchEvent(new CustomEvent(MODELS_CHANGED_EVENT));
  };
  const readExpandedModels = () => {
    const value = NS.prefs ? NS.prefs.get(MODELS_EXPANDED_KEY, {}) : {};
    return (value && typeof value === "object" && !Array.isArray(value)) ? value : {};
  };
  const writeExpandedModels = (map) => {
    NS.prefs?.set(MODELS_EXPANDED_KEY, map);
  };
  const readDefaultModels = () => {
    const value = NS.prefs ? NS.prefs.get(MODELS_DEFAULT_KEY, {}) : {};
    return (value && typeof value === "object" && !Array.isArray(value)) ? value : {};
  };
  const writeDefaultModels = (map) => {
    NS.prefs?.set(MODELS_DEFAULT_KEY, map);
    window.dispatchEvent(new CustomEvent(MODELS_CHANGED_EVENT));
  };

  /* 文件类型标签与图标（图标只用画布已打包的 lucide 子集）。 */
  const FILE_LABELS = {
    diffusion_models: "Diffusion",
    text_encoders: "Text Encoders",
    vae: "VAE",
    loras: "Loras",
    checkpoints: "Checkpoint",
    audio_encoders: "Audio Encoder",
    latent_upscale_models: "Upscaler",
    background_removal: "Background Removal",
  };
  const FILE_ICONS = {
    diffusion_models: "icon-[lucide--layers]",
    checkpoints: "icon-[lucide--layers]",
    text_encoders: "icon-[lucide--text]",
    vae: "icon-[lucide--image]",
    latent_upscale_models: "icon-[lucide--image]",
    loras: "icon-[lucide--settings-2]",
    audio_encoders: "icon-[lucide--audio-lines]",
    background_removal: "icon-[lucide--image]",
  };

  /* 清单内文件显示顺序：主模型(Diffusion/Checkpoint 同为权重档) →
     Text Encoders → VAE → Loras → 其余附属(Audio Encoder / Upscaler)。
     同档内保持原顺序（稳定排序），未知类型排末尾。 */
  const FILE_SORT_RANK = {
    diffusion_models: 0,
    checkpoints: 0,
    background_removal: 0,
    text_encoders: 1,
    vae: 2,
    loras: 3,
    audio_encoders: 4,
    latent_upscale_models: 5,
  };
  const fileSortRank = (folder) => (folder in FILE_SORT_RANK ? FILE_SORT_RANK[folder] : 99);

  /* files()/writerFiles() 的参数变体：把 turbo / 参考图 / 首尾帧 / Fast 各
     路径用到的文件并集成一份完整清单（与节点真实构图可能加载的一致）。 */
  const FILE_VARIANTS = {
    image: [{}, { turbo: true }, { refs: true }, { turbo: true, refs: true }, { base: true }],
    video: [{}, { refs: true }, { fast: true }, { refs: true, fast: true }, { both: true }],
    audio: [],
    text: [],
  };

  /* audio 的权重表：studio-audio.js 的文件名内嵌在 GRAPH_* 代码构图常量里
     （CheckpointLoaderSimple / AudioEncoderLoader / UNETLoader / CLIPLoader /
     VAELoader），这里按构图 1:1 抄成同一份清单；size 未知时为 0。 */
  const AUDIO_FILE_TABLE = {
    ace_music_flash: [
      { folder: "checkpoints", node: "CheckpointLoaderSimple", field: "ckpt_name", name: "ace_music_v1_flash_int8_convrot.safetensors", size: 0 },
    ],
    yue2: [
      { folder: "checkpoints", node: "CheckpointLoaderSimple", field: "ckpt_name", name: "yue2_3b_int8_convrot.safetensors", size: 0 },
      { folder: "audio_encoders", node: "AudioEncoderLoader", field: "audio_encoder_name", name: "sheetsage2_bf16.safetensors", size: 0 },
    ],
    minimax_music_3: [
      { folder: "diffusion_models", node: "UNETLoader", field: "unet_name", name: "minimax_music3_dit_fp16.safetensors", size: 0 },
      { folder: "text_encoders", node: "CLIPLoader", field: "clip_name", name: "minimax_music3_text_encoder_pruned_int8_convrot.safetensors", size: 0 },
      { folder: "vae", node: "VAELoader", field: "vae_name", name: "minimax_music3_dav.safetensors", size: 0 },
    ],
    stable_audio_3_small_sfx: [
      { folder: "checkpoints", node: "CheckpointLoaderSimple", field: "ckpt_name", name: "stable_audio_3_small_sfx.safetensors", size: 0 },
      { folder: "text_encoders", node: "CLIPLoader", field: "clip_name", name: "t5gemma_b_b_ul2.safetensors", size: 0 },
      { folder: "text_encoders", node: "CLIPLoader", field: "clip_name", name: "qwen3.5_2b_bf16.safetensors", size: 0 },
    ],
  };

  const unionFiles = (spec, variants, extra = []) => {
    const byName = new Map();
    const lists = variants.map((variant) => {
      try {
        return typeof spec.files === "function" ? (spec.files(variant) || []) : [];
      } catch { return []; }
    });
    if (typeof spec.writerFiles === "function") {
      lists.push(spec.writerFiles() || [], spec.writerFiles({ both: true }) || []);
    }
    /* 增强用的 reader/writer 是全局共享依赖：任何模型只要能点增强，就必须
       把它的文件列出来，否则用户无从知道缺哪个模型。按 name 去重避免重复。 */
    lists.push(extra);
    for (const list of lists) {
      for (const file of list) {
        if (file && file.name && !byName.has(file.name)) byName.set(file.name, file);
      }
    }
    return [...byName.values()];
  };

  /* 每个节点一份主模型目录，顺序与「添加节点」菜单一致：
     文本生成、图像生成、视频生成、音频生成、图像扩展、图像放大、
     移除背景、视频延长、视频放大、视频补帧。 */
  const NODE_MODEL_GROUPS = [
    {
      kind: "text",
      labelKey: "settings.modelNodeText",
      models: Object.values(TEXT_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker,
        files: [{ folder: "text_encoders", node: "CLIPLoader", field: "clip_name", name: spec.file, size: 0 }],
      })),
    },
    {
      kind: "image",
      labelKey: "settings.modelNodeImage",
      models: IMAGE_MODEL_ORDER.map((id) => {
        const spec = IMAGE_MODEL_SPECS[id];
        return { id: spec.id, name: spec.name, maker: spec.maker,
          files: unionFiles(spec, FILE_VARIANTS.image, IMAGE_READER_FILES) };
      }),
    },
    {
      kind: "video",
      labelKey: "settings.modelNodeVideo",
      models: Object.values(VIDEO_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker, files: unionFiles(spec, FILE_VARIANTS.video),
      })),
    },
    {
      kind: "audio",
      labelKey: "settings.modelNodeAudio",
      models: Object.values(AUDIO_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker, files: (AUDIO_FILE_TABLE[spec.id] || []).slice(),
      })),
    },
    {
      kind: "image_extend",
      labelKey: "settings.modelNodeImageExtend",
      models: IMAGE_EXTEND_MODEL_ORDER.map((id) => {
        const spec = IMAGE_EXTEND_MODEL_SPECS[id];
        return { id: spec.id, name: spec.name, maker: spec.maker,
          files: unionFiles(spec, [{}], IMAGE_EXTEND_READER_FILES) };
      }),
    },
    {
      kind: "image_upscale",
      labelKey: "settings.modelNodeImageUpscale",
      models: Object.values(IMAGE_UPSCALE_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker,
        files: unionFiles(spec, [{}]),
      })),
    },
    {
      kind: "remove_background",
      labelKey: "settings.modelNodeRemoveBackground",
      models: Object.values(REMOVE_BACKGROUND_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker,
        files: unionFiles(spec, [{}]),
      })),
    },
    {
      kind: "video_extend",
      labelKey: "settings.modelNodeVideoExtend",
      models: VIDEO_EXTEND_MODEL_ORDER.map((id) => {
        const spec = VIDEO_EXTEND_MODEL_SPECS[id];
        return { id: spec.id, name: spec.name, maker: spec.maker,
          files: unionFiles(spec, [{}]) };
      }),
    },
    {
      kind: "video_upscale",
      labelKey: "settings.modelNodeVideoUpscale",
      models: Object.values(VIDEO_UPSCALE_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker,
        files: unionFiles(spec, [{}]),
      })),
    },
    {
      kind: "video_interpolate",
      labelKey: "settings.modelNodeVideoInterpolate",
      models: Object.values(VIDEO_INTERPOLATE_MODEL_SPECS).map((spec) => ({
        id: spec.id, name: spec.name, maker: spec.maker,
        files: unionFiles(spec, [{}]),
      })),
    },
  ];

  /* 每个分组内的模型按模型名称排序（与节点库「字母排序」同一比较方式）。 */
  const byModelName = (a, b) => String(a.name).localeCompare(String(b.name));
  for (const group of NODE_MODEL_GROUPS) {
    group.models = group.models.slice().sort(byModelName);
  }

  /* 每个节点分组一个默认模型（新建节点自动选中）；未自定义时回到各节点
     模块内置的 DEFAULT_MODEL。 */
  const MODEL_DEFAULTS = {
    text: TEXT_DEFAULT_MODEL,
    image: IMAGE_DEFAULT_MODEL,
    video: VIDEO_DEFAULT_MODEL,
    audio: AUDIO_DEFAULT_MODEL,
    image_extend: IMAGE_EXTEND_DEFAULT_MODEL,
    image_upscale: IMAGE_UPSCALE_DEFAULT_MODEL,
    remove_background: REMOVE_BACKGROUND_DEFAULT_MODEL,
    video_extend: VIDEO_EXTEND_DEFAULT_MODEL,
    video_upscale: VIDEO_UPSCALE_DEFAULT_MODEL,
    video_interpolate: VIDEO_INTERPOLATE_DEFAULT_MODEL,
  };
  const modelDefaultOf = (group) => {
    const picked = readDefaultModels()[group.kind];
    if (typeof picked === "string" && group.models.some((m) => m.id === picked)) return picked;
    return MODEL_DEFAULTS[group.kind] || "";
  };

  /* ---- Per-model default parameter overrides ----------------------------
     Which tunable params a model exposes, used by the model card's inline
     "default parameters" area. Only what the node can actually change is
     shown. Specs differ per generator, so probe defensively. */
  const SPECS_BY_KIND = {
    text: TEXT_MODEL_SPECS, image: IMAGE_MODEL_SPECS, video: VIDEO_MODEL_SPECS,
    audio: AUDIO_MODEL_SPECS, image_extend: IMAGE_EXTEND_MODEL_SPECS,
    image_upscale: IMAGE_UPSCALE_MODEL_SPECS, remove_background: REMOVE_BACKGROUND_MODEL_SPECS,
    video_extend: VIDEO_EXTEND_MODEL_SPECS, video_upscale: VIDEO_UPSCALE_MODEL_SPECS,
    video_interpolate: VIDEO_INTERPOLATE_MODEL_SPECS,
  };
  /* Mirrors the node's sampler/scheduler lists (studio-image.js SAMPLERS /
     SCHEDULERS). flowmatch is not offered by any node sample node. */
  const SAMPLER_OPTIONS = ["euler", "euler_ancestral", "er_sde", "dpmpp_2m", "dpmpp_2m_sde",
    "dpmpp_sde", "res_multistep", "lcm", "uni_pc", "heun", "dpmpp_2s_ancestral", "dpmpp_3m_sde",
    "ddim", "deis", "sa_solver"];
  const SCHEDULER_OPTIONS = ["simple", "normal", "karras", "exponential", "sgm_uniform", "beta",
    "linear_quadratic", "kl_optimal", "ddim_uniform"];
  /* Node size button (v-if studioSizes.length > 1): image, video,
     image-extend and video-extend. Node ratio button excludes
     studioImageExtend / studioExtend and the upscale / audio / text kinds,
     so ratio is image + video only. */
  const SIZE_KINDS = new Set(["image", "video", "image_extend", "video_extend"]);
  const RATIO_KINDS = new Set(["image", "video"]);
  const SECONDS_KINDS = new Set(["video", "audio", "video_extend"]);
  const SEED_MODE_OPTIONS = ["random", "fixed", "up", "down"];
  const AUDIO_FORMAT_OPTIONS = ["flac", "mp3", "opus"];
  const COLOR_METHOD_OPTIONS = ["none", "lab", "wavelet", "adain"];
  const SPEC_SUPPORTS_TURBO = {
    image: (spec) => !!spec.turbo,
    video: (spec) => !!spec.fast,
    video_extend: (spec) => !!spec.fast,
  };
  /* Variant pill origins mirror flow-node-template.js: image upscale always;
     DMAD for video / video-extend; RIFE for interpolate only. Video upscale
     (SeedVR2 / RelayVSR) renders no variant button and FILM Net has a single
     checkpoint, so neither gets a pill in Settings. */
  const UPSCALE_VARIANTS_OF = {
    image_upscale: () => ["3b", "7b"],
    video: (spec) => (spec.dmad ? (spec.variants || []).map((v) => v.id) : []),
    video_extend: (spec) => (spec.dmad ? (spec.variants || []).map((v) => v.id) : []),
    video_interpolate: (spec) => (spec.id === "rife" ? (spec.variants || []).map((v) => v.id) : []),
  };
  /* Node shows each variant's own label (3B / 7B / fp16 / v4.25 ...), not the
     raw id; the settings row and its listbox display the same word. */
  const UPSCALE_VARIANT_LABELS_OF = {
    image_upscale: () => ({ "3b": "3B", "7b": "7B" }),
    video: (spec) => Object.fromEntries(
      (spec.variants || []).map((v) => [v.id, v.label || v.id])),
    video_extend: (spec) => Object.fromEntries(
      (spec.variants || []).map((v) => [v.id, v.label || v.id])),
    video_interpolate: (spec) => Object.fromEntries(
      (spec.variants || []).map((v) => [v.id, v.label || v.id])),
  };
  const UPSCALE_SCALES_OF = {
    image_upscale: () => [2, 4],
    video_upscale: (spec) => (spec.scales || []).slice(),
    /* Interpolate specs omit `scales`; the node falls back to SCALES [2,4,8]. */
    video_interpolate: (spec) => ((spec.scales && spec.scales.length) ? spec.scales : [2, 4, 8]).slice(),
  };
  /* Every node exposes a seed-mode control; cleanup is on every studio node.
     PARAM_ORDER drives display order; unknown keys sort last. */
  const PARAM_ORDER = ["size", "ratio", "seconds", "maxLength", "steps", "cfg", "sampler",
    "scheduler", "seedMode", "turbo", "thinking", "format", "cleanup", "extendOut", "extendSound",
    "splitLatent", "fpsMultiplier", "mossBase", "mossSlg", "upscaleVariant", "scale",
    "colorCorrection", "refImageSize"];

  /* The node's Advanced card (flow-node-view.js::studioAdvanced) is the
     single source of truth for which sampling fields are user-editable.
     Mirror it exactly instead of inferring from spec.settings(): several
     video specs define settings() yet the node hardcodes
     ["sampler","scheduler","steps"] with no CFG, which used to surface a
     phantom CFG control in Settings. brightness has no node control at all. */
  const TUNE_KINDS = new Set(["image", "video", "image_extend", "remove_background", "video_extend"]);
  /* Shipped defaults for the tune params (steps / cfg / sampler / scheduler),
     read through the same tuneOf() the node uses, with user overrides masked
     so an unset control always displays the model's shipped value. Image uses
     the non-turbo baseline: its maximal control set comes from advanced(false),
     and the turbo-only sigma plans omit fields (e.g. scheduler = null). */
  function shippedTune(kind, modelId) {
    const prefs = NS.prefs;
    const original = prefs?.modelParamOverride;
    try {
      if (prefs && typeof prefs === "object") prefs.modelParamOverride = () => undefined;
      const spec = SPECS_BY_KIND[kind]?.[modelId];
      if (kind === "image") return IMAGE_TUNE_OF(modelId, { turbo: false, refs: false }) || {};
      if (kind === "video") {
        return VIDEO_TUNE_OF(modelId, { fast: shippedBool(kind, "turbo", spec), refs: false }) || {};
      }
      if (kind === "video_extend") {
        return VIDEO_EXTEND_TUNE_OF(modelId, { turbo: shippedBool(kind, "turbo", spec) }) || {};
      }
      if (kind === "image_extend") return IMAGE_EXTEND_TUNE_OF(modelId) || {};
      if (kind === "remove_background") return REMOVE_BACKGROUND_TUNE_OF(modelId) || {};
    } catch (error) { /* keep whatever defaults we can derive */ }
    finally {
      if (prefs && typeof prefs === "object") prefs.modelParamOverride = original;
    }
    return {};
  }
  function modelParams(kind, modelId) {
    const spec = SPECS_BY_KIND[kind]?.[modelId];
    if (!spec) return [];
    const out = [];
    const tune = shippedTune(kind, modelId);
    const pickShipped = (value, options) => (options.includes(value) ? value : options[0]);
    if (SIZE_KINDS.has(kind)) {
      if (Array.isArray(spec.sizes) && spec.sizes.length > 1) {
        const sizes = spec.sizes.slice();
        out.push({ key: "size", type: "select", options: sizes,
          shipped: sizes.includes(spec.size) ? spec.size : sizes[0] });
      }
      if (RATIO_KINDS.has(kind)) {
        /* Same list and order as the node (flow-node-view.js studioRatios:
           video -> VIDEO_RATIOS, image -> IMAGE_RATIOS). Video ships "16:9"
           as the node's fallback; image starts at its catalog ratio. */
        const ratios = (kind === "video" ? VIDEO_RATIO_OPTIONS : IMAGE_RATIO_OPTIONS).slice();
        const start = kind === "video"
          ? "16:9"
          : (IMAGE_RATIO_OPTIONS.includes(spec.ratio) ? spec.ratio : "1:1");
        out.push({ key: "ratio", type: "select", options: ratios,
          shipped: ratios.includes(start) ? start : ratios[0] });
      }
    }
    if (SECONDS_KINDS.has(kind) && (Array.isArray(spec.seconds) || spec.defaultSeconds)) {
      /* Same range / shipped default the node's duration slider uses
         (flow-node-view.js studioSecondsRange + studioSeconds). */
      let range = [1, 600];
      let shipped = 1;
      try {
        if (kind === "video") {
          range = VIDEO_SECONDS_RANGE(modelId) || range;
          shipped = Number(range[0]) || 1;
        } else if (kind === "audio") {
          range = AUDIO_SECONDS_RANGE(modelId) || range;
          shipped = Number(spec.defaultSeconds) > 0 ? Number(spec.defaultSeconds) : Number(range[0]) || 1;
        } else if (kind === "video_extend") {
          range = VIDEO_EXTEND_ADD_RANGE() || range;
          shipped = Number(VIDEO_EXTEND_ADD_DEFAULT) > 0 ? Number(VIDEO_EXTEND_ADD_DEFAULT) : Number(range[0]) || 1;
        }
      } catch (error) { /* fall back to generic bounds */ }
      const min = Number(range?.[0]) > 0 ? Number(range[0]) : 1;
      const max = Number(range?.[1]) >= min ? Number(range[1]) : Math.max(min, 600);
      shipped = Math.max(min, Math.min(max, Math.round(shipped)));
      out.push({ key: "seconds", type: "number", slider: true, min, max, shipped, step: 1 });
    }
    let advanced = [];
    if (TUNE_KINDS.has(kind)) {
      if (kind === "remove_background") {
        /* Node calls the module-level advancedOf(engine), not spec.advanced;
           only sampled models actually render the Advanced card. */
        if (spec.sampled) {
          try { advanced = REMOVE_BACKGROUND_ADVANCED_OF(modelId) || []; }
          catch (error) { advanced = []; }
        }
      } else if (kind === "image") {
        /* Node passes runtime turbo to image.advanced(); probe non-turbo,
           which is the maximal set (turbo only ever narrows the list). */
        try {
          advanced = typeof spec.advanced === "function" ? (spec.advanced(false) || []) : [];
        } catch (error) { advanced = []; }
      } else {
        /* video / image_extend / video_extend: fixed node-side whitelist. */
        advanced = ["sampler", "scheduler", "steps"];
      }
    }
    if (advanced.includes("steps")) {
      const shipped = Number(tune?.steps) > 0 ? Math.round(Number(tune.steps)) : 20;
      out.push({ key: "steps", type: "number", min: 1, max: 100, step: 1, shipped });
    }
    if (advanced.includes("cfg")) {
      const shipped = Number(tune?.cfg) > 0 ? Math.round(Number(tune.cfg) * 10) / 10 : 1;
      out.push({ key: "cfg", type: "number", min: 0.1, max: 100, step: 0.1, shipped });
    }
    if (advanced.includes("sampler"))
      out.push({ key: "sampler", type: "select", options: SAMPLER_OPTIONS,
        shipped: pickShipped(tune?.sampler, SAMPLER_OPTIONS) });
    if (advanced.includes("scheduler")) {
      /* Video / Extend add fixed-sigma schedulers ("default" / "pika") to the
         standard list; mirror schedulersOf() so the shipped value exists. */
      let schedulerOptions = SCHEDULER_OPTIONS;
      try {
        if (kind === "video") schedulerOptions = VIDEO_SCHEDULERS_OF(modelId) || schedulerOptions;
        else if (kind === "video_extend") schedulerOptions = VIDEO_EXTEND_SCHEDULERS_OF(modelId) || schedulerOptions;
      } catch (error) { /* fall back to the standard list */ }
      out.push({ key: "scheduler", type: "select", options: schedulerOptions,
        shipped: pickShipped(tune?.scheduler, schedulerOptions) });
    }

    /* ---- Config-style controls, mirroring the node toolbar -------------
       Every studio node has a seed-mode control and a cleanup switch. */
    out.push({ key: "seedMode", type: "select", options: SEED_MODE_OPTIONS, shipped: "random" });
    out.push({ key: "cleanup", type: "bool" });

    /* Text: max length + thinking switch (only models that support thinking). */
    if (kind === "text") {
      const range = TEXT_MAX_LENGTH_RANGE();
      const min = Number(range?.[0]) > 0 ? Number(range[0]) : 1;
      const max = Number(range?.[1]) > min ? Number(range[1]) : 32768;
      const shipped = Math.max(min, Math.min(max, Math.round(spec.defaultMaxLength || 4096)));
      out.push({ key: "maxLength", type: "number", slider: true, min, max, shipped, step: 1 });
      if (spec.thinking) out.push({ key: "thinking", type: "bool" });
    }
    /* Turbo: only models the node marks as turbo-capable. */
    if (SPEC_SUPPORTS_TURBO[kind]?.(spec)) out.push({ key: "turbo", type: "bool" });
    /* Audio: output format. */
    if (kind === "audio") {
      const format = AUDIO_FORMAT_OF(undefined);
      out.push({ key: "format", type: "select", options: AUDIO_FORMAT_OPTIONS,
        shipped: AUDIO_FORMAT_OPTIONS.includes(format) ? format : AUDIO_FORMAT_OPTIONS[0] });
    }
    /* Video extend: whole-clip vs new-clip, sound switch. */
    if (kind === "video_extend") {
      out.push({ key: "extendOut", type: "select", options: ["join", "new"], shipped: "join" });
      out.push({ key: "extendSound", type: "bool" });
    }
    /* Video upscale: split-latent switch (seedvr2 only on the node). */
    if (kind === "video_upscale" && spec.id === "seedvr2")
      out.push({ key: "splitLatent", type: "bool" });
    /* Video interpolate: fps-multiplier switch. */
    if (kind === "video_interpolate") out.push({ key: "fpsMultiplier", type: "bool" });
    /* MOSS image: SFT/base and manual SLG switches. */
    if (kind === "image" && spec.id === "moss") {
      out.push({ key: "mossBase", type: "bool" });
      out.push({ key: "mossSlg", type: "bool" });
    }
    /* Upscale family: variant / scale / colour method (per available values). */
    const variants = UPSCALE_VARIANTS_OF[kind]?.(spec) || [];
    if (variants.length) {
      let shipped = variants[0];
      try {
        const picked = kind === "image_upscale" ? IMAGE_UPSCALE_VARIANT_ID_OF(undefined)
          : kind === "video_interpolate" ? VIDEO_INTERPOLATE_VARIANT_ID_OF(modelId, undefined)
          : variants[0];
        if (variants.includes(picked)) shipped = picked;
      } catch (error) { /* fall back to first variant */ }
      out.push({ key: "upscaleVariant", type: "select", options: variants,
        labels: UPSCALE_VARIANT_LABELS_OF[kind]?.(spec) || {}, shipped });
    }
    const scales = UPSCALE_SCALES_OF[kind]?.(spec) || [];
    if (scales.length) {
      const options = scales.map(String);
      let shipped = options[0];
      try {
        const picked = kind === "image_upscale" ? IMAGE_UPSCALE_SCALE_OF(undefined)
          : kind === "video_upscale" ? VIDEO_UPSCALE_SCALE_OF(modelId, undefined)
          : VIDEO_INTERPOLATE_SCALE_OF(undefined);
        if (options.includes(String(picked))) shipped = String(picked);
      } catch (error) { /* fall back to first scale */ }
      out.push({ key: "scale", type: "select", options, shipped });
    }
    if (kind === "image_upscale" || (kind === "video_upscale" && spec.id === "seedvr2")) {
      let shipped = COLOR_METHOD_OPTIONS[0];
      try {
        const picked = kind === "image_upscale" ? IMAGE_UPSCALE_COLOR_METHOD_OF(undefined)
          : VIDEO_UPSCALE_COLOR_METHOD_OF(undefined);
        if (COLOR_METHOD_OPTIONS.includes(picked)) shipped = picked;
      } catch (error) { /* fall back to none */ }
      out.push({ key: "colorCorrection", type: "select", options: COLOR_METHOD_OPTIONS, shipped });
    }
    /* Video ref-image size (match / max). */
    if (kind === "video" && spec.refs) {
      const shipped = VIDEO_REF_IMAGE_SIZE_OF(undefined);
      out.push({ key: "refImageSize", type: "select", options: ["match", "max"],
        shipped: shipped === "max" ? "max" : "match" });
    }

    return out.sort((a, b) => PARAM_ORDER.indexOf(a.key) - PARAM_ORDER.indexOf(b.key));
  }
  /* An unset boolean follows the node's shipped value, not "off". Only three
     controls ship as on; everything else starts off. Mirrors the node's own
     computed defaults in flow-node-view.js (studioTurbo / studioExtendSound /
     studioFpsMultiplier). */
  const SHIPPED_BOOL_ON = new Set(["extendSound", "fpsMultiplier"]);
  function shippedBool(kind, key, spec) {
    if (SHIPPED_BOOL_ON.has(key)) return true;
    if (key === "turbo") return !!SPEC_SUPPORTS_TURBO[kind]?.(spec) && spec?.turboDefault !== false;
    return false;
  }
  /* 某个节点分组下的模型是否全部被关闭：全关时该节点本身也从节点库/
     添加菜单/连线候选里隐藏。 */
  const modelGroupHidden = (kind) => {
    const group = NODE_MODEL_GROUPS.find((g) => g.kind === kind);
    if (!group || !group.models.length) return false;
    const map = readHiddenModels();
    return group.models.every((m) => map[kind + ":" + m.id] === true);
  };
  /* 同一分组里只有一个「默认」项：切到其它卡片时同步刷新已渲染按钮。 */
  const defaultSyncers = new Set();

  /* ---- 下载状态核对：object_info 的加载器 combo 就是节点运行时真正可选
     的模型清单，名字可能带子目录（如 MiniMax-H3\xxx），按 basename 兜底。 */
  let installOptions = new Map();
  let installStatusPromise = null;

  const basenameOf = (path) => String(path || "").split(/[\\/]/).pop().trim();

  async function fetchLoaderCombos() {
    const wanted = new Map();
    for (const group of NODE_MODEL_GROUPS) {
      for (const model of group.models) {
        for (const file of model.files) {
          if (!wanted.has(file.node)) wanted.set(file.node, new Set());
          wanted.get(file.node).add(file.field);
        }
      }
    }
    const options = new Map();
    const api = window.comfyAPI?.api?.api;
    for (const [cls, fields] of wanted) {
      const set = new Set();
      try {
        let defs = null;
        if (api?.fetchApi) {
          const response = await api.fetchApi("/object_info/" + encodeURIComponent(cls));
          if (response.ok) defs = await response.json();
        }
        const required = defs?.[cls]?.input?.required || {};
        for (const field of fields) {
          const raw = required[field];
          const list = Array.isArray(raw?.[0]) ? raw[0]
            : (Array.isArray(raw?.[1]?.options) ? raw[1].options : []);
          for (const item of list) {
            if (typeof item === "string" && item.trim()) set.add(item.trim());
          }
        }
      } catch { /* object_info 不可用时全部按未安装显示 */ }
      options.set(cls, set);
    }
    return options;
  }

  const fileInstalled = (file) => {
    const set = installOptions.get(file.node);
    if (!set || set.size === 0) return false;
    if (set.has(file.name)) return true;
    const base = basenameOf(file.name);
    for (const item of set) {
      if (basenameOf(item) === base) return true;
    }
    return false;
  };

  const humanSize = (bytes) => {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return "";
    const gb = n / 1024 ** 3;
    if (gb >= 1) return gb.toFixed(2) + " GB";
    return (n / 1024 ** 2).toFixed(2) + " MB";
  };

  function ensureInstallStatus() {
    if (!installStatusPromise) {
      installStatusPromise = fetchLoaderCombos().then((options) => {
        installOptions = options;
        if (ui && activeGroup === "models") renderGroups(ui.content);
      }).catch(() => {});
    }
    return installStatusPromise;
  }

  /* ---- 模型管理页渲染（activeGroup === "models" 时替代普通设置行）---- */
  function modelCard(group, model) {
    const card = el("div", "mb-4 rounded-lg border transition-colors");
    const collapseKey = group.kind + ":" + model.id;
    const head = el("div", "flex min-h-10 items-center gap-2 px-3 py-2");
    const collapseBtn = el("button", "inline-flex size-5 shrink-0 cursor-pointer touch-manipulation "
      + "appearance-none items-center justify-center rounded-md border-none bg-transparent p-0 "
      + "text-muted-foreground transition-colors hover:bg-accent hover:text-foreground "
      + "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none");
    collapseBtn.type = "button";
    const chevron = el("i", "size-4");
    collapseBtn.appendChild(chevron);
    bindTip(collapseBtn, () => (readExpandedModels()[collapseKey]
      ? t("settings.modelCollapse") : t("settings.modelExpand")));
    const filesBox = el("div", "");
    const syncCollapse = () => {
      const expanded = !!readExpandedModels()[collapseKey];
      chevron.className = "size-4 " + (expanded
        ? "icon-[lucide--chevron-down]" : "icon-[lucide--chevron-right]");
      collapseBtn.setAttribute("aria-expanded", String(expanded));
      collapseBtn.setAttribute("aria-label",
        t(expanded ? "settings.modelCollapse" : "settings.modelExpand"));
      filesBox.style.display = expanded ? "" : "none";
    };
    collapseBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      const map = readExpandedModels();
      if (map[collapseKey]) delete map[collapseKey];
      else map[collapseKey] = true;
      writeExpandedModels(map);
      syncCollapse();
    });
    /* 是否显示开关紧跟折叠箭头、位于模型名称前。 */
    const controlBox = el("div", "flex shrink-0 items-center");
    const hiddenKey = group.kind + ":" + model.id;
    controlBox.appendChild(makeSwitch({
      label: "settings.modelShowInNode",
      tip: "settings.modelShowInNodeHint",
      get: () => !readHiddenModels()[hiddenKey],
      set: (value) => {
        const map = readHiddenModels();
        if (value) delete map[hiddenKey];
        else map[hiddenKey] = true;
        writeHiddenModels(map);
      },
    }));
    head.appendChild(collapseBtn);
    head.appendChild(controlBox);
    head.appendChild(el("span", "text-sm text-foreground", model.name));
    if (installOptions.size > 0 && model.files.every((file) => fileInstalled(file))) {
      head.appendChild(el("i", "icon-[lucide--circle-check] size-4 shrink-0 text-success"));
    }
    if (model.maker) head.appendChild(el("span", "text-xs text-muted-foreground", model.maker));
    const spacer = el("div", "flex grow items-center");
    spacer.style.flex = "1 1 auto";
    head.appendChild(spacer);
    /* 默认项放在最右侧：每组只能选一个模型，新建对应节点时自动选中。
       按钮保持普通次级样式，选中状态用整张卡片的灰底表示。 */
    const defaultBtn = el("button", "inline-flex h-6 shrink-0 cursor-pointer touch-manipulation "
      + "appearance-none items-center gap-1 rounded-md border px-2 "
      + "text-xs transition-colors "
      + "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none");
    defaultBtn.type = "button";
    const defaultIcon = el("i", "size-3.5");
    defaultBtn.appendChild(defaultIcon);
    defaultBtn.appendChild(el("span", "", t("settings.modelDefault")));
    bindTip(defaultBtn, () => t("settings.modelDefaultHint"));
    const syncDefault = () => {
      const active = modelDefaultOf(group) === model.id;
      defaultIcon.className = "size-3.5 " + (active
        ? "icon-[lucide--circle-check]" : "icon-[lucide--circle]");
      card.classList.toggle("bg-secondary", active);
      /* Active default: solid inverted fill (host bg-foreground /
         text-background pair, same scheme as the node's inverted switch)
         instead of the faint outlined pill; inactive keeps the quiet
         outline look. Classes are swapped, never stacked, so the host
         token utilities cannot fight over the same property. */
      for (const [cls, on] of [
        ["bg-transparent", !active], ["text-muted-foreground", !active],
        ["border-border", !active], ["hover:bg-accent", !active],
        ["hover:text-foreground", !active],
        ["bg-foreground", active], ["text-background", active],
        ["border-transparent", active], ["font-medium", active],
      ]) defaultBtn.classList.toggle(cls, on);
      defaultBtn.setAttribute("aria-pressed", String(active));
      defaultBtn.setAttribute("aria-label", t("settings.modelDefaultHint"));
    };
    defaultBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (modelDefaultOf(group) === model.id) return;
      const map = readDefaultModels();
      map[group.kind] = model.id;
      writeDefaultModels(map);
      for (const fn of defaultSyncers) fn();
    });
    defaultSyncers.add(syncDefault);
    syncDefault();
    head.appendChild(defaultBtn);
    card.appendChild(head);
    const orderedFiles = model.files
      .map((file, i) => ({ file, i }))
      .sort((a, b) => (fileSortRank(a.file.folder) - fileSortRank(b.file.folder)) || (a.i - b.i))
      .map((entry) => entry.file);
    for (const file of orderedFiles) {
      const row = el("div", "flex items-center gap-3 px-3 py-1.5");
      const glyph = el("i", (FILE_ICONS[file.folder] || "icon-[lucide--circle]")
        + " size-4 shrink-0 text-muted-foreground");
      const textBox = el("div", "flex min-w-0 flex-col");
      textBox.appendChild(el("span", "truncate text-sm", file.name));
      const bits = [FILE_LABELS[file.folder] || file.folder];
      const size = humanSize(file.size);
      if (size) bits.push(size);
      bits.push(t("settings.modelUsedBy", { loader: file.node }));
      textBox.appendChild(el("span", "truncate text-xs text-muted-foreground", bits.join(" · ")));
      row.append(glyph, textBox);
      const status = el("div", "flex size-5 shrink-0 items-center justify-center");
      if (installOptions.size === 0) {
        status.appendChild(el("i", "icon-[lucide--loader-circle] size-4 text-muted-foreground"));
      } else if (fileInstalled(file)) {
        status.appendChild(el("i", "icon-[lucide--circle-check] size-4 text-success"));
      } else {
        const miss = el("i", "icon-[lucide--circle-slash-2] size-4 text-muted-foreground");
        bindTip(miss, () => t("settings.modelNotDownloaded"));
        status.appendChild(miss);
      }
      row.appendChild(status);
      filesBox.appendChild(row);
    }
    syncCollapse();
    card.appendChild(filesBox);

    /* Inline per-model default parameter area. Every control is a 1:1 DOM
       recreation of the node's studio toolbar (flow-node-template.js
       <.icn__st-row>): the same pill/switch buttons in the same order, laid
       out in ONE horizontal row, with no heading and no per-control labels.
       An unset control shows the model's shipped value itself (no prefs key
       behind it). */
    const params = modelParams(group.kind, model.id);
    if (params.length) {
      const paramBox = el("div", "icn__st-pop icn__model-params");
      paramBox.style.position = "static";
      paramBox.style.zIndex = "auto";
      paramBox.style.width = "auto";
      paramBox.style.maxWidth = "none";
      paramBox.style.border = "0";
      paramBox.style.borderTop = "1px solid var(--studio-border, var(--border))";
      paramBox.style.boxShadow = "none";
      paramBox.style.padding = "8px 12px";
      paramBox.style.overflow = "visible";
      const row = el("div", "icn__st-row");
      const byKey = new Map(params.map((p) => [p.key, p]));
      /* Every control registers its refresh hook here so the leading
         reset button can repaint the whole row after clearing prefs. */
      const syncers = [];
      /* Sampler / scheduler / steps / CFG are not separate node controls: the
         node shows them inside one "tune" card opened by a single settings-2
         icon button. Keep the same grouping here (same DOM/order as the node
         popover). */
      const TUNE_CARD_KEYS = ["sampler", "scheduler", "steps", "cfg"];
      const tuneParams = TUNE_CARD_KEYS
        .map((key) => byKey.get(key))
        .filter(Boolean);
      const getOf = (key) => () => NS.prefs?.modelParamOverride?.(group.kind, model.id, key);
      const setOf = (key) => (v) => NS.prefs?.setModelParam?.(group.kind, model.id, key, v);
      /* MOSS SFT/Base switch: the settings override stores the raw
         studioMossBase boolean, but the node switch and its tooltip read
         "On: SFT | Off: Base", so mirror the node's wording. */
      const tipOf = (key) => t(key === "mossBase" ? "studio.mossVariantTip" : "settings.param." + key);
      const numberOf = (p, v) => (v == null || !Number.isFinite(Number(v)) ? p.shipped : Number(v));
      const displayOf = (p, v) => {
        const eff = v == null ? p.shipped : v;
        if (p.key === "seconds") {
          return (group.kind === "video_extend" ? "+" : "") + numberOf(p, eff) + "s";
        }
        if (p.key === "maxLength") return String(numberOf(p, eff));
        if (p.key === "seedMode") return t("field.seed");
        return paramOptionLabel(p.key, eff == null ? "" : String(eff), p.labels);
      };
      const faceOf = (lead, chevron) => {
        const face = el("span", "model-face");
        if (lead) face.appendChild(lead);
        const name = el("span", "model-name");
        face.appendChild(name);
        if (chevron) face.appendChild(makeParamIcon("chevron-down", 16));
        return { face, name };
      };
      const boolButton = (p) => {
        /* Node switch: icon-only button (data-size="icon") flipping the
           inverted (on) skin; split-latent alone carries a glyph + label.
           Unset follows the node's shipped state, so the switch simply shows
           that state; no "默认" marker. */
        const btn = el("button", "icn__st-btn");
        btn.type = "button";
        btn.setAttribute("role", "switch");
        btn.setAttribute("data-param", p.key);
        btn.setAttribute("aria-label", tipOf(p.key));
        bindTip(btn, () => tipOf(p.key));
        const getVal = getOf(p.key);
        const setVal = setOf(p.key);
        const shipped = shippedBool(group.kind, p.key, SPECS_BY_KIND[group.kind]?.[model.id]);
        /* Node MOSS switch is ON for SFT, i.e. the negation of the stored
           studioMossBase flag; its shipped state is SFT (on), not off. */
        const inverted = p.key === "mossBase";
        const isOn = () => {
          const v = getVal();
          if (v === undefined) return inverted ? true : shipped;
          return inverted ? !v : !!v;
        };
        if (p.key === "splitLatent") {
          const face = el("span", "model-face");
          face.appendChild(makeParamIcon(PARAM_BOOL_ICON[p.key], 14));
          face.appendChild(el("span", "model-name", t("studio.upscaleSplitLatent")));
          btn.appendChild(face);
        } else {
          btn.setAttribute("data-size", "icon");
          btn.appendChild(makeParamIcon(PARAM_BOOL_ICON[p.key] || "layers", 14));
        }
        const sync = () => {
          const on = isOn();
          btn.setAttribute("aria-checked", on ? "true" : "false");
          if (on) btn.setAttribute("data-variant", "inverted");
          else btn.removeAttribute("data-variant");
          if (p.key === "extendSound") {
            /* Node swaps its speaker glyph with the switch state. */
            btn.replaceChildren(makeParamIcon(on ? "volume-2" : "volume-x", 14));
          }
        };
        sync();
        syncers.push(sync);
        btn.addEventListener("click", () => {
          /* Inverted (SFT) switch: flipping the visible state stores the
             negated raw flag so the node sees the same Base/SFT value. */
          setVal(inverted ? isOn() : !isOn());
          sync();
        });
        return btn;
      };
      const pillButton = (p) => {
        /* Node pill: leading glyph (ratio outline / seed mark / local lucide
           SVG), current value word and — on the two ref-style pills only — a
           trailing chevron, exactly as the node's row renders them. Opens the
           node's listbox popover with check marks (or the node scrub card for
           the two number pills). Unset displays the shipped value. */
        const isSlider = !!p.slider;
        const btn = el("button", "icn__st-btn");
        btn.type = "button";
        btn.setAttribute("data-param", p.key);
        btn.setAttribute("aria-haspopup", isSlider ? "dialog" : "listbox");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", tipOf(p.key));
        bindTip(btn, () => tipOf(p.key));
        if (p.key === "seconds") {
          btn.classList.add("ds-button", "icn__st-duration");
          btn.setAttribute("data-size", "md");
        }
        if (p.key === "seedMode") btn.classList.add("icn__st-seed");
        const getVal = getOf(p.key);
        const setVal = setOf(p.key);
        let lead = null;
        if (p.key === "ratio") {
          lead = el("span", "ratio-shape");
          fillRatioShape(lead, "1:1");
        } else if (p.key === "seedMode") {
          lead = seedMarkNode("random");
        } else if (PARAM_ICON[p.key]) {
          lead = makeParamIcon(PARAM_ICON[p.key], 14);
        }
        const chevron = p.key === "upscaleVariant" || p.key === "refImageSize";
        const { face, name } = faceOf(lead, chevron);
        btn.appendChild(face);
        const sync = () => {
          const eff = getVal() == null ? p.shipped : getVal();
          name.textContent = displayOf(p, eff);
          if (p.key === "ratio") fillRatioShape(lead, eff == null ? "1:1" : String(eff));
          if (p.key === "seedMode") fillSeedMark(lead, eff == null ? "random" : String(eff));
        };
        sync();
        syncers.push(sync);
        const getEffective = () => {
          const v = getVal();
          return v == null ? p.shipped : v;
        };
        btn.addEventListener("click", () => {
          if (paramMenu?.trigger === btn) { closeParamMenu(); return; }
          openParamMenu(btn, p, isSlider ? getVal : getEffective, (value) => { setVal(value); sync(); });
        });
        return btn;
      };
      const tuneButton = () => {
        /* Node tune trigger: bare settings-2 icon (no model-face, no label). */
        const btn = el("button", "icn__st-btn icn__param-tune");
        btn.type = "button";
        btn.setAttribute("data-param", "tune");
        btn.setAttribute("aria-haspopup", "dialog");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", t("studio.extendTune"));
        btn.appendChild(makeParamIcon("settings-2", 14));
        bindTip(btn, () => t("studio.extendTuneTip"));
        btn.addEventListener("click", () => {
          if (paramMenu?.trigger === btn) { closeParamMenu(); return; }
          openParamTuneMenu(btn, tuneParams, group.kind, model.id);
        });
        return btn;
      };
      const resetButton = () => {
        /* Front-most reset control: bare refresh-cw glyph with NO pill
           skin (node-native data-variant="textonly" unboxed variant),
           clearing every default override stored for this model. */
        const btn = el("button", "icn__st-btn icn__param-reset");
        btn.type = "button";
        btn.setAttribute("data-param", "resetAll");
        btn.setAttribute("data-size", "icon");
        btn.setAttribute("data-variant", "textonly");
        btn.setAttribute("aria-label", t("settings.modelParamResetAll"));
        btn.appendChild(makeParamIcon("refresh-cw", 14));
        bindTip(btn, () => t("settings.modelParamResetAll"));
        btn.addEventListener("click", () => {
          closeParamMenu();
          const stored = NS.prefs?.modelParamDefaults?.()?.[group.kind]?.[model.id] || {};
          for (const key of Object.keys(stored)) {
            NS.prefs?.setModelParam?.(group.kind, model.id, key, null);
          }
          for (const sync of syncers) sync();
        });
        return btn;
      };
      row.appendChild(resetButton());
      for (const key of NODE_ROW_ORDER) {
        if (key === "tune") {
          if (tuneParams.length) row.appendChild(tuneButton());
          continue;
        }
        const p = byKey.get(key);
        if (!p) continue;
        row.appendChild(p.type === "bool" ? boolButton(p) : pillButton(p));
      }
      paramBox.appendChild(row);
      card.appendChild(paramBox);
    }
    return card;
  }

  function renderModelManager(host) {
    const frag = document.createDocumentFragment();
    defaultSyncers.clear();
    for (const group of NODE_MODEL_GROUPS) {
      const box = el("div", "setting-group");
      const title = el("h3", "text-base", t(group.labelKey));
      title.style.marginBottom = "calc(var(--spacing, 4px) * 5)";
      box.appendChild(title);
      for (const model of group.models) {
        if (model.files.length > 0) box.appendChild(modelCard(group, model));
      }
      frag.appendChild(box);
    }
    host.replaceChildren(frag);
  }

  let ui = null;
  let activeGroup = NAV_GROUPS[0].items[0].id;
  let searchQuery = "";
  /* 当前展开的原生式下拉浮层（同一时刻只允许一个）。 */
  let selectMenu = null;
  /* 当前展开的自定义色盘浮层（颜色设置项专用，与下拉互斥）。 */
  let colorMenu = null;
  /* Per-model default parameter popover. Reuses the node's listbox / slider
     popover DOM (.icn__st-pop + .model-list / .model-item / .scrub-*) and the
     settings dialog's dismissable-layer behaviour. Mounted on <body> and
     whitelisted by infcanvas-isolation.css (.icn__param-menu) — otherwise
     html.infcanvas-mode hides every non-whitelisted body child and
     #infcanvas-root (z-index 20000) paints over it. */
  let paramMenu = null;
  function closeParamMenu() {
    if (!paramMenu) return;
    const m = paramMenu;
    paramMenu = null;
    document.removeEventListener("pointerdown", m.onDown, true);
    document.removeEventListener("keydown", m.onKey, true);
    window.removeEventListener("scroll", m.onPlace, true);
    window.removeEventListener("resize", m.onPlace);
    m.trigger.removeAttribute("data-state");
    m.trigger.setAttribute("aria-expanded", "false");
    m.node.remove();
  }
  function openParamMenu(trigger, param, getVal, choose) {
    closeParamMenu();
    closeSelectMenu();
    closeColorMenu();
    const node = el("div", "icn__st-pop icn__st-pop--param icn__param-menu");
    node.style.position = "fixed";
    node.style.zIndex = "var(--ic-z-overlay, 2147483000)";
    node.style.fontFamily = "Inter, Arial, sans-serif";
    const current = getVal();
    const titleText = t("settings.param." + param.key);

    if (param.slider) {
      /* Node scrub card (same DOM/CSS as .icn__st-pop--maxLength / --duration). */
      node.classList.add(param.key === "seconds" ? "icn__st-pop--duration" : "icn__st-pop--maxLength");
      node.style.width = "260px";
      const effective = current == null || !Number.isFinite(Number(current))
        ? param.shipped : Number(current);
      const head = el("div", "scrub-head");
      head.appendChild(el("span", "pop-title", titleText));
      const now = el("b", "scrub-now", String(effective));
      head.appendChild(now);
      const slider = el("input", "ds-slider");
      slider.type = "range";
      slider.min = String(param.min);
      slider.max = String(param.max);
      slider.step = String(param.step || 1);
      slider.value = String(effective);
      slider.setAttribute("aria-label", titleText);
      const unit = param.key === "seconds" ? "s" : "";
      const ends = el("div", "scrub-ends");
      ends.append(el("span", "", param.min + unit), el("span", "", param.max + unit));
      const clampValue = (raw) => {
        const n = Number(raw);
        if (!Number.isFinite(n)) return effective;
        const rounded = param.step && param.step < 1 ? Math.round(n * 10) / 10 : Math.round(n);
        return Math.max(param.min, Math.min(param.max, rounded));
      };
      let preview = effective;
      const syncNow = () => { now.textContent = String(preview) + unit; };
      slider.addEventListener("input", () => {
        preview = clampValue(slider.value);
        syncNow();
      });
      slider.addEventListener("change", () => {
        preview = clampValue(slider.value);
        syncNow();
        choose(preview);
      });
      const reset = el("button", "icn__st-btn", t("settings.modelParamReset"));
      reset.type = "button";
      reset.style.width = "calc(100% - 20px)";
      reset.style.margin = "2px 10px 8px";
      reset.addEventListener("click", (event) => {
        event.stopPropagation();
        closeParamMenu();
        choose(null);
      });
      node.append(head, slider, ends, reset);
    } else {
      /* Node listbox card (.model-list / .pop-title / .model-item + check). */
      const variant = param.key === "seedMode" ? "seed"
        : param.key === "ratio" ? "ratio"
        : param.key === "format" ? "format" : "tune";
      node.classList.add("icn__st-pop--" + variant);
      node.appendChild(el("div", "pop-title", titleText));
      const list = el("div", param.key === "ratio" ? "pop-grid" : "model-list");
      if (param.key === "ratio") {
        list.style.setProperty("--cols", "2");
        list.style.width = "260px";
        list.style.maxWidth = "320px";
      } else if (param.key !== "seedMode") {
        list.style.minWidth = "180px";
      }
      list.setAttribute("role", "listbox");
      list.setAttribute("aria-label", titleText);
      const item = (value, text) => {
        const b = el("button", "model-item");
        b.type = "button";
        b.setAttribute("role", "option");
        const selected = value == null ? current == null : String(value) === String(current);
        b.setAttribute("aria-selected", selected ? "true" : "false");
        if (param.key === "seedMode") b.appendChild(seedMarkNode(value == null ? "random" : String(value)));
        else if (param.key === "ratio" && value != null) {
          const shape = el("span", "ratio-shape");
          fillRatioShape(shape, String(value));
          b.appendChild(shape);
        }
        b.appendChild(el("span", "ratio-value", text));
        const check = el("span", "model-check");
        check.style.marginLeft = "auto";
        if (selected) check.appendChild(el("i", "icon-[lucide--check] size-4"));
        b.appendChild(check);
        b.addEventListener("click", (event) => {
          event.stopPropagation();
          closeParamMenu();
          choose(value);
        });
        list.appendChild(b);
      };
      for (const option of param.options || []) item(option, paramOptionLabel(param.key, String(option), param.labels));
      node.appendChild(list);
    }
    mountParamPopover(trigger, node, { minWidthFromTrigger: !param.slider });
  }
  /* Shared body-mounted popover host for the per-model parameter cards:
     fixed positioning above the canvas root, viewport-clamped placement with
     upward flip, outside-pointer / Escape / resize / scroll dismissal. */
  function mountParamPopover(trigger, node, opts = {}) {
    document.body.appendChild(node);
    const place = () => {
      const r = trigger.getBoundingClientRect();
      if (opts.minWidthFromTrigger) node.style.minWidth = Math.round(Math.max(r.width, 120)) + "px";
      const cap = typeof opts.maxHeight === "function" ? opts.maxHeight() : Math.min(360, window.innerHeight - 16);
      node.style.maxHeight = Math.round(cap) + "px";
      const width = node.offsetWidth || r.width;
      let left = r.right - width;
      if (left < 8) left = 8;
      if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - 8 - width);
      node.style.left = Math.round(left) + "px";
      const below = r.bottom + 8;
      const height = node.offsetHeight;
      /* Flip above the trigger when the dialog's bottom would clip the menu. */
      const top = below + height > window.innerHeight - 8
        ? Math.max(8, r.top - height - 8) : below;
      node.style.top = Math.round(top) + "px";
    };
    place();
    trigger.setAttribute("data-state", "open");
    trigger.setAttribute("aria-expanded", "true");
    const onDown = (event) => {
      if (node.contains(event.target) || trigger.contains(event.target)) return;
      event.stopPropagation();
      closeParamMenu();
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.stopImmediatePropagation();
      closeParamMenu();
      trigger.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    paramMenu = { node, trigger, onDown, onKey, onPlace: place };
  }
  /* Node "tune" card: sampler + scheduler lists, steps + CFG inputs in one
     popup (same DOM as flow-node-template.js stPop === 'tune'), replacing the
     four standalone rows the settings page used to show. */
  function openParamTuneMenu(trigger, tuneParams, kind, modelId) {
    closeParamMenu();
    closeSelectMenu();
    closeColorMenu();
    const node = el("div", "icn__st-pop icn__st-pop--tune icn__param-menu");
    node.style.position = "fixed";
    node.style.zIndex = "var(--ic-z-overlay, 2147483000)";
    node.style.fontFamily = "Inter, Arial, sans-serif";
    node.style.width = "250px";
    const getVal = (key) => NS.prefs?.modelParamOverride?.(kind, modelId, key);
    const setVal = (key, value) => NS.prefs?.setModelParam?.(kind, modelId, key, value);
    for (const p of tuneParams) {
      node.appendChild(el("div", "pop-title", t("settings.param." + p.key)));
      if (p.type === "select") {
        const getEffective = () => {
          const v = getVal(p.key);
          return v == null ? p.shipped : v;
        };
        const list = el("div", "model-list");
        list.style.maxHeight = p.key === "sampler" ? "180px" : "150px";
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", t("settings.param." + p.key));
        const entries = [];
        const sync = () => {
          const eff = getEffective();
          for (const [option, b, check] of entries) {
            const on = String(option) === String(eff);
            b.setAttribute("aria-selected", on ? "true" : "false");
            check.replaceChildren();
            if (on) check.appendChild(el("i", "icon-[lucide--check] size-4"));
          }
        };
        for (const option of p.options || []) {
          const b = el("button", "model-item");
          b.type = "button";
          b.setAttribute("role", "option");
          b.appendChild(el("span", "ratio-value", paramOptionLabel(p.key, String(option), p.labels)));
          const check = el("span", "model-check");
          check.style.marginLeft = "auto";
          b.appendChild(check);
          b.addEventListener("click", (event) => {
            event.stopPropagation();
            setVal(p.key, option);
            sync();
          });
          entries.push([option, b, check]);
          list.appendChild(b);
        }
        sync();
        node.appendChild(list);
      } else {
        /* Steps / CFG: node tune-card .ds-input; valid edits write the prefs
           override directly, blank clears it back to the shipped value, and
           invalid text echoes the effective number on blur. */
        const input = el("input", "ds-input");
        input.type = "text";
        input.inputMode = p.step && p.step < 1 ? "decimal" : "numeric";
        input.spellcheck = false;
        const numberOf = (v) => (v == null || !Number.isFinite(Number(v)) ? p.shipped : Number(v));
        input.value = String(numberOf(getVal(p.key)));
        input.setAttribute("aria-label", t("settings.param." + p.key));
        const clamp = (raw) => {
          const n = Number(raw);
          if (raw === "" || !Number.isFinite(n)) return null;
          return Math.max(p.min, Math.min(p.max, p.step && p.step < 1 ? Math.round(n * 10) / 10 : Math.round(n)));
        };
        input.addEventListener("input", () => {
          const v = clamp(input.value.trim());
          if (v == null) return;
          setVal(p.key, v);
        });
        const normalize = () => {
          if (input.value.trim() === "") setVal(p.key, null);
          input.value = String(numberOf(getVal(p.key)));
        };
        input.addEventListener("change", normalize);
        input.addEventListener("blur", normalize);
        node.appendChild(input);
      }
    }
    mountParamPopover(trigger, node, {
      maxHeight: () => Math.max(180, Math.min(460, window.innerHeight - 24)),
    });
  }

  /* Switch：class 逐字抄自 ui/switch/Switch.vue（FormItem 直接渲染 SwitchRoot，
     中间没有包装 div——原实现多套了一层 flex 容器）。 */
  function makeSwitch(item) {
    const on = item.get() === true;
    const btn = el("button",
      "group inline-flex h-6 w-10 shrink-0 cursor-pointer touch-manipulation "
      + "items-center justify-center rounded-full border-0 bg-transparent p-0 outline-none "
      + "transition-shadow focus-visible:ring-1 focus-visible:ring-ring");
    btn.type = "button";
    btn.setAttribute("role", "switch");
    btn.setAttribute("aria-label", t(item.label));
    if (item.tip) bindTip(btn, () => t(item.tip));
    btn.dataset.state = on ? "checked" : "unchecked";
    const track = el("span", "pointer-events-none inline-flex h-5 w-9 items-center rounded-full "
      + "border border-transparent bg-border px-0.5 transition-colors group-data-[state=checked]:bg-foreground");
    const knob = el("span", "pointer-events-none block size-4 rounded-full bg-background shadow-sm "
      + "transition-transform data-[state=checked]:translate-x-3.5 data-[state=unchecked]:translate-x-0");
    knob.dataset.state = on ? "checked" : "unchecked";
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const next = item.get() !== true;
      item.set(next);
      btn.dataset.state = next ? "checked" : "unchecked";
      knob.dataset.state = next ? "checked" : "unchecked";
    });
    track.appendChild(knob);
    btn.appendChild(track);
    return btn;
  }

  /* 数字输入：1:1 复刻 FormNumberField.vue → NumberField.vue（shadcn 风格）。
     NumberFieldRoot: flex h-10 w-32 items-center rounded-lg bg-secondary
       text-foreground focus-within:ring-1 focus-within:ring-ring hover:bg-accent
     Decrement/Increment: h-full w-6 shrink-0 rounded-l-lg / rounded-r-lg,
       默认图标 icon-[lucide--minus] / icon-[lucide--plus] size-4
     Input: min-w-0 flex-1 border-none bg-transparent text-center text-base
     原生没有单位后缀（单位写在 label 里），故不再追加「秒」。 */
  function makeNumber(item) {
    const min = item.min ?? 1;
    const max = item.max ?? 3600;
    const fallback = item.def ?? 3;
    const clamp = (value) => Math.max(min, Math.min(max, value));
    const wrap = el("div", "flex h-10 w-32 items-center rounded-lg bg-secondary "
      + "text-foreground focus-within:ring-1 focus-within:ring-ring hover:bg-accent "
      + "data-disabled:pointer-events-none data-disabled:opacity-50");
    const input = el("input", "min-w-0 flex-1 border-none bg-transparent text-center "
      + "text-base outline-none focus-visible:outline-none");
    /* 原生 NumberFieldInput 用的是 text，不是 number（避免浏览器自带步进箭头）。 */
    input.type = "text";
    input.inputMode = "numeric";
    input.setAttribute("aria-label", t(item.label));
    const current = Number(item.get());
    input.value = String(Number.isFinite(current) && current > 0 ? current : fallback);
    const read = () => {
      const parsed = Number.parseInt(input.value, 10);
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const commit = (next) => {
      const value = clamp(next);
      input.value = String(value);
      item.set(value);
    };
    input.addEventListener("change", () => commit(read()));
    input.addEventListener("blur", () => commit(read()));
    const stepBtn = (icon, delta, radius, label) => {
      const btn = el("button", "flex h-full w-6 shrink-0 cursor-pointer items-center "
        + "justify-center border-none bg-transparent text-muted-foreground "
        + "hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring "
        + "focus-visible:outline-none focus-visible:ring-inset "
        + "disabled:pointer-events-none disabled:opacity-30 " + radius);
      btn.type = "button";
      btn.setAttribute("aria-label", t(label));
      btn.appendChild(el("i", "icon-[lucide--" + icon + "] size-4"));
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        commit(read() + delta);
      });
      return btn;
    };
    wrap.append(
      stepBtn("minus", -1, "rounded-l-lg", "core.decrease"),
      input,
      stepBtn("plus", 1, "rounded-r-lg", "controls.increase"),
    );
    return wrap;
  }

  /* 颜色设置：自定义色盘，替代原生 <input type=color> 的灰色系统小方块。
     触发器 = 圆角色块(当前色) + hex 文本 + chevron；点击 portal 一个
     z-overlay 浮层：SV 取色面板 + 色相条 + hex 输入 + 预设色 + 跟随主题色。
     空串偏好 = 跟随主题色（--primary，当前 #F2FF59）。 */
  const DEFAULT_PROGRESS_COLOR = "#F2FF59";
  const COLOR_PRESETS = ["#F2FF59", "#FF6B6B", "#FF9F43", "#4DABF7", "#9775FA", "#20C997", "#FFFFFF"];
  const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  const effectiveColor = (v) => (isHex(v) ? v : DEFAULT_PROGRESS_COLOR);

  /* HSV <-> RGB，SV 面板与色相条用：h∈[0,360), s/v∈[0,1]。 */
  function hsvToRgb(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return [r + m, g + m, b + m];
  }
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
    }
    h = (h * 60 + 360) % 360;
    return [h, max ? d / max : 0, max];
  }
  function hexToHsv(hex) {
    const n = parseInt(hex.slice(1), 16);
    return rgbToHsv((n >> 16) & 255, (n >> 8) & 255, n & 255);
  }
  function rgbToHex(r, g, b) {
    const h = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0");
    return "#" + h(r) + h(g) + h(b);
  }

  function closeColorMenu() {
    if (!colorMenu) return;
    const m = colorMenu;
    colorMenu = null;
    document.removeEventListener("pointerdown", m.onDown, true);
    document.removeEventListener("keydown", m.onKey, true);
    window.removeEventListener("scroll", m.onPlace, true);
    window.removeEventListener("resize", m.onPlace);
    m.trigger.removeAttribute("data-state");
    m.trigger.setAttribute("aria-expanded", "false");
    m.node.remove();
    if (ui) ui.dropdownOpen = false;
  }

  function openColorMenu(item, trigger, swatch, hexLabel) {
    closeColorMenu();
    closeSelectMenu();
    const node = el("div", "z-overlay text-foreground");
    node.setAttribute("role", "dialog");
    node.setAttribute("aria-label", t(item.label));
    node.style.cssText = "position:fixed;min-width:236px;padding:12px;border-radius:12px;"
      + "border:1px solid var(--border);background:var(--background);box-shadow:0 8px 30px rgba(0,0,0,.45);"
      + "font-family:Inter,Arial,sans-serif;user-select:none";
    node.style.fontFamily = "Inter, Arial, sans-serif";

    /* 当前值：空串按主题色显示，但状态标记为「跟随」。 */
    const stored = item.get();
    let following = !isHex(stored);
    let [h, s, v] = hexToHsv(effectiveColor(stored));

    /* ---- SV 取色面板 ---- */
    const sv = el("div");
    sv.style.cssText = "position:relative;width:100%;height:132px;border-radius:8px;overflow:hidden;cursor:crosshair";
    const svWhite = el("div");
    svWhite.style.cssText = "position:absolute;inset:0;background:linear-gradient(to right,#fff,transparent)";
    const svBlack = el("div");
    svBlack.style.cssText = "position:absolute;inset:0;background:linear-gradient(to top,#000,transparent)";
    const svDot = el("div");
    svDot.style.cssText = "position:absolute;width:14px;height:14px;border-radius:50%;border:2px solid #fff;"
      + "box-shadow:0 0 0 1px rgba(0,0,0,.6);transform:translate(-50%,-50%);pointer-events:none";
    sv.append(svWhite, svBlack, svDot);

    /* ---- 色相条 ---- */
    const hue = el("div");
    hue.style.cssText = "position:relative;width:100%;height:14px;margin-top:12px;border-radius:999px;cursor:pointer;"
      + "background:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)";
    const hueDot = el("div");
    hueDot.style.cssText = "position:absolute;top:50%;width:16px;height:16px;border-radius:50%;border:2px solid #fff;"
      + "box-shadow:0 0 0 1px rgba(0,0,0,.6);transform:translate(-50%,-50%);pointer-events:none";
    hue.appendChild(hueDot);

    /* ---- 预览 + hex 输入 ---- */
    const row = el("div");
    row.style.cssText = "display:flex;gap:10px;align-items:center;margin-top:14px";
    const preview = el("div");
    preview.style.cssText = "width:36px;height:36px;flex:0 0 36px;border-radius:8px;border:1px solid var(--border)";
    const hexInput = el("input");
    hexInput.type = "text";
    hexInput.setAttribute("aria-label", t("settings.colorHex"));
    hexInput.style.cssText = "flex:1;min-width:0;height:36px;padding:0 10px;border-radius:8px;"
      + "border:1px solid var(--border);background:var(--secondary-background);color:var(--foreground);"
      + "font:13px/1 ui-monospace,SFMono-Regular,Menlo,monospace;outline:none";
    row.append(preview, hexInput);

    /* ---- 预设色 ---- */
    const presets = el("div");
    presets.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:14px";
    const presetLabel = el("span", "text-xs text-muted-foreground", t("settings.colorPresets"));
    presetLabel.style.cssText = "margin-right:2px;white-space:nowrap";
    presets.appendChild(presetLabel);

    /* ---- 跟随主题色按钮 ---- */
    const follow = el("button");
    follow.type = "button";
    follow.style.cssText = "width:100%;height:34px;margin-top:14px;display:flex;align-items:center;justify-content:center;gap:6px;"
      + "border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);"
      + "cursor:pointer;font-size:13px;transition:background-color .15s,color .15s";
    follow.appendChild(el("i", "icon-[lucide--rotate-ccw] size-4"));
    follow.appendChild(el("span", "", t("settings.colorFollowTheme")));
    bindTip(follow, () => t("settings.genProgressColorDesc"));

    /* ---- 渲染同步 ---- */
    const paint = () => {
      const hex = rgbToHex(...hsvToRgb(h, s, v));
      sv.style.background = "hsl(" + h + ",100%,50%)";
      svDot.style.left = (s * 100) + "%";
      svDot.style.top = ((1 - v) * 100) + "%";
      hueDot.style.left = ((h / 360) * 100) + "%";
      preview.style.background = hex;
      swatch.style.background = hex;
      if (document.activeElement !== hexInput) hexInput.value = hex;
      hexLabel.textContent = following ? t("settings.colorFollowTheme") : hex.toUpperCase();
      follow.style.borderColor = following ? "var(--primary)" : "var(--border)";
      follow.style.color = following ? "var(--primary)" : "var(--muted-foreground)";
    };
    const commit = (isFollowing, hex) => {
      following = isFollowing;
      if (!isFollowing) {
        const n = parseInt(hex.slice(1), 16);
        const hsv = rgbToHsv((n >> 16) & 255, (n >> 8) & 255, n & 255);
        h = hsv[0]; s = hsv[1]; v = hsv[2];
      }
      item.set(isFollowing ? "" : hex);
      paint();
    };

    /* SV 拖动 */
    const dragSv = (e) => {
      const r = sv.getBoundingClientRect();
      s = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      v = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
      commit(false, rgbToHex(...hsvToRgb(h, s, v)));
    };
    sv.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      dragSv(e);
      const move = (ev) => { ev.preventDefault(); dragSv(ev); };
      const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    /* 色相拖动 */
    const dragHue = (e) => {
      const r = hue.getBoundingClientRect();
      h = Math.max(0, Math.min(359, (e.clientX - r.left) / r.width * 360));
      commit(false, rgbToHex(...hsvToRgb(h, s, v)));
    };
    hue.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      dragHue(e);
      const move = (ev) => { ev.preventDefault(); dragHue(ev); };
      const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    /* hex 输入 */
    hexInput.addEventListener("input", () => {
      const val = hexInput.value.trim();
      if (isHex(val)) commit(false, val.toLowerCase());
    });
    hexInput.addEventListener("blur", paint);
    follow.addEventListener("click", (e) => { e.stopPropagation(); commit(true, ""); });

    /* 预设色按钮 */
    for (const preset of COLOR_PRESETS) {
      const b = el("button");
      b.type = "button";
      b.style.cssText = "width:22px;height:22px;flex:0 0 22px;padding:0;border-radius:6px;border:1px solid var(--border);cursor:pointer";
      b.style.background = preset;
      b.setAttribute("aria-label", preset);
      bindTip(b, () => preset);
      b.addEventListener("click", (e) => { e.stopPropagation(); commit(false, preset); });
      presets.appendChild(b);
    }

    node.append(sv, hue, row, presets, follow);
    document.body.appendChild(node);
    const place = () => {
      const r = trigger.getBoundingClientRect();
      const w = node.offsetWidth || 236;
      const hgt = node.offsetHeight || 300;
      const margin = 8;
      let left = r.right - w;
      if (left < margin) left = margin;
      if (left + w > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - margin - w);
      /* 下方空间不足则翻到触发器上方。 */
      let top = r.bottom + 8;
      if (top + hgt > window.innerHeight - margin) top = Math.max(margin, r.top - hgt - 8);
      node.style.left = Math.round(left) + "px";
      node.style.top = Math.round(top) + "px";
    };
    place();
    trigger.setAttribute("data-state", "open");
    trigger.setAttribute("aria-expanded", "true");
    if (ui) ui.dropdownOpen = true;
    const onDown = (event) => {
      if (node.contains(event.target) || trigger.contains(event.target)) return;
      event.stopPropagation();
      closeColorMenu();
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.stopImmediatePropagation();
      closeColorMenu();
      trigger.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    /* 首次绘制：填好 SV 底色、手柄位置、预览块与 hex 输入（初始化不触发事件）。 */
    paint();
    colorMenu = { node, trigger, onDown, onKey, onPlace: place };
  }

  function makeColor(item) {
    const wrap = el("div", "flex h-10 items-center gap-1");
    const trigger = el("div", SELECT_TRIGGER);
    trigger.style.width = "150px";
    trigger.style.padding = "1px 8px";
    trigger.setAttribute("role", "button");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.tabIndex = 0;
    const swatch = el("span");
    swatch.style.cssText = "width:20px;height:20px;flex:0 0 20px;border-radius:6px;border:1px solid var(--border)";
    swatch.style.background = effectiveColor(item.get());
    const hexLabel = el("span", "truncate text-sm");
    hexLabel.style.cssText = "flex:1;min-width:0;padding-left:8px;text-align:left";
    hexLabel.textContent = isHex(item.get()) ? item.get().toUpperCase() : t("settings.colorFollowTheme");
    const arrowBox = el("div", SELECT_DROPDOWN + " pointer-events-none");
    arrowBox.appendChild(el("i", "icon-[lucide--chevron-down] text-muted-foreground"));
    trigger.append(swatch, hexLabel, arrowBox);
    bindTip(trigger, () => t("settings.genProgressColorDesc"));
    const toggle = (event) => {
      event.stopPropagation();
      if (colorMenu) closeColorMenu();
      else openColorMenu(item, trigger, swatch, hexLabel);
    };
    trigger.addEventListener("click", toggle);
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      toggle(event);
    });
    wrap.appendChild(trigger);
    return wrap;
  }

  /* 原生 <select> 弹的是系统菜单，不是 ComfyUI 的 SelectContent 浮层。这里改成
     SingleSelect.vue 同款：trigger 显示选中值 + chevron，展开后往 body portal
     一个 z-overlay / rounded-lg / p-2 / bg-background / border / shadow-md 的列表，
     条目 layout=single（py-3 text-sm，选中项 data-state=checked:bg-muted + check）。 */
  function closeSelectMenu() {
    if (!selectMenu) return;
    const menu = selectMenu;
    selectMenu = null;
    document.removeEventListener("pointerdown", menu.onDown, true);
    document.removeEventListener("keydown", menu.onKey, true);
    window.removeEventListener("scroll", menu.onPlace, true);
    window.removeEventListener("resize", menu.onPlace);
    menu.trigger.removeAttribute("data-state");
    menu.trigger.setAttribute("aria-expanded", "false");
    menu.node.remove();
    if (ui) ui.dropdownOpen = false;
  }

  function openSelectMenu(item, trigger) {
    closeSelectMenu();
    closeColorMenu();
    const node = el("div", SELECT_CONTENT);
    node.setAttribute("role", "listbox");
    node.style.position = "fixed";
    /* z-overlay 已由 infcanvas-style.js 抬到画布根之上，这里不覆盖 z-index。 */
    node.style.fontFamily = "Inter, Arial, sans-serif";
    const current = item.get();
    const viewport = el("div", "scrollbar-custom w-full");
    viewport.style.maxHeight = "min(28rem, 50vh)";
    for (const opt of item.options || []) {
      const row = el("div", SELECT_ITEM);
      const checked = String(opt.value) === String(current);
      row.setAttribute("role", "option");
      row.setAttribute("data-state", checked ? "checked" : "unchecked");
      row.appendChild(el("span", "truncate", optLabel(opt)));
      if (checked) {
        const indicator = el("div", SELECT_ITEM_CHECK);
        indicator.appendChild(el("i", "icon-[lucide--check] text-foreground"));
        row.appendChild(indicator);
      }
      row.addEventListener("click", (event) => {
        event.stopPropagation();
        closeSelectMenu();
        item.set(opt.value);
      });
      viewport.appendChild(row);
    }
    node.appendChild(viewport);
    document.body.appendChild(node);
    const place = () => {
      const r = trigger.getBoundingClientRect();
      node.style.minWidth = Math.round(r.width) + "px";
      /* 下拉与触发器的右边缘对齐：内容比触发器宽时向左展开，避免越过设置
         面板右边界被裁掉。同时夹在视口内，窄屏也不会跑出屏幕。 */
      const margin = 8;
      const width = node.offsetWidth || r.width;
      let left = r.right - width;
      if (left < margin) left = margin;
      if (left + width > window.innerWidth - margin) {
        left = Math.max(margin, window.innerWidth - margin - width);
      }
      node.style.left = Math.round(left) + "px";
      node.style.top = Math.round(r.bottom + 8) + "px";
    };
    place();
    trigger.setAttribute("data-state", "open");
    trigger.setAttribute("aria-expanded", "true");
    if (ui) ui.dropdownOpen = true;
    const onDown = (event) => {
      if (node.contains(event.target) || trigger.contains(event.target)) return;
      /* 原生 dismissable layer：第一次外部指针只收浮层，不吃掉整个设置弹窗。 */
      event.stopPropagation();
      closeSelectMenu();
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      /* 原生 stopEscapeToDocument：先吃掉 Escape，别连带关掉整个设置弹窗。 */
      event.stopPropagation();
      event.stopImmediatePropagation();
      closeSelectMenu();
      trigger.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    selectMenu = { node, trigger, onDown, onKey, onPlace: place };
  }

  function makeSelect(item) {
    const trigger = el("div", SELECT_TRIGGER);
    /* 原生 SelectTrigger 是 button：computed padding 1px 6px / font 16px。
       我们是 div 且挂在 #infcanvas-root（继承 14px），不写回这两项箭头会
       贴右 6px 且从 19px 缩到 12px——用户说的「箭头位置不对」即此处。 */
    trigger.style.padding = "1px 6px";
    trigger.style.fontSize = "16px";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.tabIndex = 0;
    let selectedLabel = "";
    for (const opt of item.options || []) {
      if (String(opt.value) === String(item.get())) selectedLabel = optLabel(opt);
    }
    const valueBox = el("div", "flex flex-1 items-center gap-2 overflow-hidden py-2 pl-2 text-sm");
    valueBox.appendChild(el("span", "truncate", selectedLabel));
    const arrowBox = el("div", SELECT_DROPDOWN + " pointer-events-none");
    arrowBox.appendChild(el("i", "icon-[lucide--chevron-down] text-muted-foreground"));
    trigger.append(valueBox, arrowBox);
    const toggle = (event) => {
      event.stopPropagation();
      if (selectMenu) closeSelectMenu();
      else if ((item.options || []).length) openSelectMenu(item, trigger);
    };
    trigger.addEventListener("click", toggle);
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      toggle(event);
    });
    return trigger;
  }

  function makeControl(item) {
    if (item.type === "number") return makeNumber(item);
    if (item.type === "select") return makeSelect(item);
    if (item.type === "color") return makeColor(item);
    return makeSwitch(item);
  }

  /* FormItem.vue 真值：<div class="flex min-h-8 items-center gap-2"> +
     <div class="flex grow items-center"><span class="text-sm text-muted-foreground">
     名字 + info 图标</span></div> + <div class="flex justify-end">控件</div>。
     截图里加粗的是 SettingGroup 的 <h3 class="text-base"> 分组标题，不是设置名。 */
  function makeFormItem(item) {
    const row = el("div", "flex min-h-8 items-center gap-2");
    const labelBox = el("div", "flex grow items-center");
    const label = el("span", "text-sm text-muted-foreground");
    label.setAttribute("id", item.id + "-label");
    if (item.icon) {
      label.appendChild(el("i", SETTING_ICON + item.icon));
      label.appendChild(document.createTextNode(" "));
    }
    label.appendChild(document.createTextNode(t(item.label)));
    if (item.desc) {
      label.appendChild(document.createTextNode(" "));
      const info = el("i", "icon-[lucide--info]");
      bindTip(info, () => t(item.desc));
      label.appendChild(info);
    }
    labelBox.appendChild(label);
    /* 常驻提醒（如「模型越大越慢」）作为灰色小字跟在名字后面。 */
    if (item.hint) labelBox.appendChild(el("span", "ml-2 text-xs text-muted-foreground", t(item.hint)));
    const controlBox = el("div", "flex justify-end");
    controlBox.appendChild(makeControl(item));
    row.append(labelBox, controlBox);
    return row;
  }

  /* SettingGroup.vue 真值：<div class="my-8 border-t" /> 只放在「分组之间」，
     分组内多个 setting 之间只有 mb-3，没有横线（截图「错误系统」下 4 个开关
     中间就没有线）。每组一个 <h3 class="text-base"> 粗体标题。 */
  function renderGroups(host) {
    /* 模型管理页：自定义目录渲染（非 SETTINGS 注册表行）。 */
    if (activeGroup === "models" && !searchQuery.trim()) {
      renderModelManager(host);
      return;
    }
    const query = searchQuery.trim().toLowerCase();
    const frag = document.createDocumentFragment();
    /* 搜索态：跨分类显示所有匹配项（ComfyUI 的 searchResults）。 */
    const matched = SETTINGS.filter((s) => {
      if (query && !(t(s.label).toLowerCase().includes(query)
        || t(s.desc || "").toLowerCase().includes(query))) return false;
      if (!query && s.group !== activeGroup) return false;
      return true;
    });
    if (matched.length === 0) {
      /* NoResultsPlaceholder.vue: outer h-full p-8 > inner flex flex-col
         items-center bg-(--surface-ground) text-center, icon mb-4 text-5xl,
         title h3 mb-2 text-foreground, message p mb-4 whitespace-pre-line。 */
      const outer = el("div", "h-full p-8");
      const inner = el("div", "flex flex-col items-center text-center");
      inner.style.background = "var(--surface-ground, transparent)";
      inner.append(
        el("i", "icon-[lucide--search] mb-4 size-12 text-5xl"),
        /* 原生 NoResultsPlaceholder 的 h3/p 没有尺寸 class，保留浏览器默认
           （h3 = 1.17em/700 + 默认 margin）——与原生一致，勿补 m-0。 */
        el("h3", "mb-2 text-foreground", t("settings.noMatchingSettingsFound")),
        el("p", "mb-4 text-center whitespace-pre-line", t("settings.noMatchingSettingsTryDifferent")),
      );
      outer.appendChild(inner);
      host.replaceChildren(outer);
      return;
    }
    const title = NAV_GROUPS.flatMap((g) => g.items).find((it) => it.id === activeGroup);
    /* 按 section 拆成多个 SettingGroup：组间 my-8 border-t，组内 mb-3 无横线。
       搜索态所有命中项归到同一组，标题用「搜索结果」。 */
    const sections = [];
    for (const item of matched) {
      const id = query ? "search" : (item.section || "canvas");
      let section = sections.find((s) => s.id === id);
      if (!section) {
        const label = query ? "settings.searchResults"
          : (item.sectionLabel || (title ? title.label : "shortcuts.canvasSettings"));
        section = { id, label, items: [] };
        sections.push(section);
      }
      section.items.push(item);
    }
    sections.forEach((section, index) => {
      if (index > 0) frag.appendChild(el("div", "my-8 border-t"));
      const groupBox = el("div", "setting-group");
      /* 原生 h3 是 16px/700 + 上下 margin 16px，勿补 m-0/font-normal。
         2026-11-21 用户定稿：标题与首个设置项间距 20px。 */
      const groupTitle = el("h3", "text-base", t(section.label));
      groupTitle.style.marginBottom = "calc(var(--spacing, 4px) * 5)";
      groupBox.appendChild(groupTitle);
      for (const item of section.items) {
        const rowWrap = el("div", "setting-item mb-3");
        rowWrap.appendChild(makeFormItem(item));
        groupBox.appendChild(rowWrap);
      }
      frag.appendChild(groupBox);
    });
    host.replaceChildren(frag);
  }

  function renderNav(navEl) {
    const frag = document.createDocumentFragment();
    for (const group of NAV_GROUPS) {
      const box = el("div", "flex flex-col gap-2");
      const titleWrap = el("div", NAV_TITLE_WRAP);
      titleWrap.appendChild(el("h3", NAV_TITLE, t(group.title)));
      box.appendChild(titleWrap);
      for (const item of group.items) {
        const active = item.id === activeGroup;
        const nav = el("div", NAV_ITEM + (active ? " bg-muted" : " hover:bg-accent"));
        nav.setAttribute("role", "button");
        nav.dataset.navId = item.id;
        const glyph = el("i", NAV_ICON);
        glyph.setAttribute("aria-hidden", "true");
        glyph.className += " " + item.icon;
        nav.appendChild(glyph);
        nav.appendChild(el("span", "min-w-0 truncate", t(item.label)));
        nav.addEventListener("click", () => {
          if (activeGroup === item.id) return;
          activeGroup = item.id;
          searchQuery = "";
          if (ui?.searchInput) ui.searchInput.value = "";
          repaint();
        });
        box.appendChild(nav);
      }
      frag.appendChild(box);
    }
    navEl.replaceChildren(frag);
  }

  function repaint() {
    if (!ui) return;
    /* 重绘会换掉 trigger 节点，浮层必须一起收掉，别留孤儿菜单。 */
    closeParamMenu();
    closeSelectMenu();
    closeColorMenu();
    renderNav(ui.nav);
    renderGroups(ui.content);
    /* 搜索框的放大镜/清除按钮互斥由 syncClear 统一维护（输入、清空、重置都走它）。 */
    ui.syncClear?.();
  }

  function open() {
    close();
    const host = document.getElementById("infcanvas-root") || document.body;
    const mask = el("div", "fixed inset-0 flex items-center justify-center bg-black/70 p-6");
    mask.style.zIndex = "9999";
    /* BaseModalLayout root: size md = h-[80vh] w-[90vw] max-w-[1400px]. */
    const panel = el("div", "relative overflow-hidden rounded-2xl border bg-background shadow-lg "
      + "h-[80vh] w-[90vw] max-w-[1400px]");
    /* 原生对话框挂 document.body，字体栈 = body 的 Inter, Arial, sans-serif。
       本弹窗挂 #infcanvas-root，root 用 var(--font-inter,...) 而宿主把该变量
       定义成 "Inter", sans-serif（无 Arial），var() 命中后 fallback 失效 →
       丢 Arial、文字基线偏。这里显式写回原生真值，覆盖继承（不改挂载层级）。 */
    panel.style.fontFamily = "Inter, Arial, sans-serif";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("data-testid", "settings-dialog");
    panel.setAttribute("aria-label", t("shortcuts.canvasSettings"));
    mask.appendChild(panel);

    /* grid size-full; gridTemplateColumns = 14rem 1fr (leftPanelWidth 默认). */
    const grid = el("div", "grid size-full transition-[grid-template-columns] duration-300 ease-out");
    grid.style.gridTemplateColumns = "14rem 1fr";
    panel.appendChild(grid);

    /* ---- 左栏 nav ---- */
    const left = el("nav", "flex h-full flex-col overflow-hidden bg-card");
    const leftHead = el("header", "flex h-18 w-full shrink-0 items-center-safe gap-2 pr-3 pl-6");
    /* SettingDialog #leftPanelHeaderTitle 真值：<i class="icon-[lucide--settings]">
       （裸 class，无 size/包裹；mask 继承 currentColor，实测 19px）+ h2.text-base。
       真机实测原生 h2 为 16px/700、margin 上下 13.28px，勿补 m-0/font-normal。 */
    const settingsGlyph = el("i", "icon-[lucide--settings]");
    settingsGlyph.setAttribute("aria-hidden", "true");
    leftHead.append(settingsGlyph, el("h2", "text-base text-foreground", t("settings.settings")));
    left.appendChild(leftHead);

    /* px-3 内放原生 SearchInput md（SettingDialog #leftPanel）。 */
    const searchWrap = el("div", "px-3");
    const search = el("div", SEARCH_ANCHOR);
    const searchIcon = el("i", SEARCH_ICON);
    const searchInput = el("input", SEARCH_INPUT);
    searchInput.type = "text";
    /* 2026-11-21 用户要求搜索框文字下移 1px。input 是 size-full 且被 flex
       items-center 居中，用 transform 只挪文字、不动框高/对齐/清除按钮。 */
    searchInput.style.transform = "translateY(1px)";
    searchInput.placeholder = t("settings.searchSettings") + "...";
    searchInput.setAttribute("aria-label", t("settings.search"));
    /* SearchInput.vue：清除按钮是「替换左侧放大镜」的 X（absolute left-2.5，
       size-5 p-0），不是右侧另放一个；两者按有无输入互斥。 */
    const clearBtn = el("button", BTN_ICON_SM);
    clearBtn.type = "button";
    clearBtn.setAttribute("aria-label", t("core.clear"));
    clearBtn.appendChild(el("i", "icon-[lucide--x] size-4"));
    const syncClear = () => {
      const hasValue = !!searchInput.value;
      searchIcon.style.display = hasValue ? "none" : "inline-block";
      clearBtn.style.display = hasValue ? "inline-flex" : "none";
    };
    syncClear();
    clearBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      searchQuery = "";
      searchInput.value = "";
      syncClear();
      repaint();
      searchInput.focus();
    });
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      syncClear();
      repaint();
    });
    search.append(searchIcon, searchInput, clearBtn);
    searchWrap.appendChild(search);
    left.appendChild(searchWrap);

    const nav = el("div", "scrollbar-hide flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pt-1 pb-4");
    left.appendChild(nav);

    /* ---- 右栏 ---- */
    const right = el("div", "flex flex-col overflow-hidden bg-background");
    /* BaseModalLayout headerPadding="symmetric" => flex w-full items-center
       justify-between gap-2 px-6 py-5（实测高 80px，关闭按钮 y=112）。 */
    const head = el("header", "flex w-full items-center justify-between gap-2 px-6 py-5");
    /* headerContentClass: flex min-w-0 flex-1 gap-2 + symmetric 时 min-h-10 items-center。 */
    head.appendChild(el("div", "flex min-w-0 flex-1 gap-2 min-h-10 items-center"));
    const closeBtn = el("button", BTN_CLOSE);
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", t("settings.close"));
    bindTip(closeBtn, () => t("settings.close"));
    closeBtn.appendChild(el("i", "icon-[lucide--x]"));
    closeBtn.addEventListener("click", (event) => { event.stopPropagation(); close(); });
    head.appendChild(closeBtn);
    right.appendChild(head);

    /* BaseModalLayout contentContainer: contentPadding=default => px-6 pt-0 pb-10. */
    const content = el("main", "scrollbar-custom flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-0 pb-10");
    right.appendChild(content);

    grid.append(left, right);
    panel.appendChild(grid);
    host.appendChild(mask);

    ui = { mask, nav, content, searchInput, clearBtn, searchIcon, syncClear };
    repaint();
    /* 模型管理页首开即核对下载状态；回来后 renderGroups 会重绘一次。 */
    void ensureInstallStatus();
    /* 首开时后端模型列表可能还没回来；回来后重绘一次。 */
    if (!builtinModelsReady) {
      void ensureBuiltinModels().then(() => { if (ui) repaint(); });
    }

    const onKey = (event) => {
      if (event.key !== "Escape") return;
      /* 浮层自己处理 Escape（原生 stopEscapeToDocument），别连设置弹窗一起关。 */
      if (selectMenu) return;
      event.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onKey, true);
    mask.addEventListener("pointerdown", (event) => { if (event.target === mask) close(); });
    ui.onKey = onKey;
    /* 搜索框 autofocus（SettingDialog SearchInput :autofocus）。 */
    requestAnimationFrame(() => searchInput?.focus());
  }

  function close() {
    closeParamMenu();
    closeSelectMenu();
    closeColorMenu();
    if (!ui) return;
    document.removeEventListener("keydown", ui.onKey, true);
    ui.mask.remove();
    ui = null;
  }

  function repaintLocale() {
    if (!ui) return;
    ui.searchInput.placeholder = t("settings.searchSettings") + "...";
    ui.searchInput.setAttribute("aria-label", t("settings.search"));
    ui.clearBtn.setAttribute("aria-label", t("core.clear"));
    repaint();
  }

  NS.settings = {
    open, close, repaintLocale,
    isOpen: () => !!ui?.mask?.isConnected,
    modelGroupHidden,
    /* 暴露注册表，core 侧/其他模块若需读取默认值可引用。 */
    SETTINGS,
  };
})();
