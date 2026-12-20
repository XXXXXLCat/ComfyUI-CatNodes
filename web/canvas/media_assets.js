// Media Assets 🐈‍⬛ — the canvas-only media browser. It lists every file in
// the account's output/ and input/ trees, mounted in the infinite canvas's own
// sidebar drawer (infcanvas-ui.js -> window.InfCanvas.galleryPanel.mount).
// There is intentionally NO ComfyUI main-UI sidebar tab: this panel belongs to
// the canvas and only features that work inside the canvas shell are exposed.
//
// Data comes from canvas/media_assets.py:
//   GET  /xcat/gallery         manifest (each entry carries its own signed URLs)
//   GET  /xcat/gallery/file    the file itself, or a thumbnail with preview=1
//   POST /xcat/gallery/zip     multi-file download as a single archive
//   POST /xcat/gallery/delete  removes the files from disk
// Under --multi-user the server scopes everything to the signed-in account.
//
// Layout and interaction are ported from the native Assets panel — read those
// sources rather than guessing:
//   AssetsSidebarTab.vue       output/input TabList, empty-space deselect,
//                              marquee rectangle teleported to <body>, context
//                              menu opened with show(event) i.e. at the pointer
//   MediaAssetCard.vue         preview click selects, dblclick zooms, and the
//                              hover-only check / download / ellipsis controls
//   MediaAssetSelectionBar.vue floating bar: x / N selected / download / delete
//   useAssetSelection.ts       shift range, ctrl toggle, plain click collapse
//   useAssetGridSelection.ts   4px threshold, rectsIntersect, suppressNextClick
//   marqueeSelectionUtil.ts    normalise + intersect helpers
//
// The panel is plain DOM (no Vue) so it can mount into the canvas shell's
// drawer directly, independent of the frontend's Vue internals.

import { api } from "../../../scripts/api.js";
import { langCode } from "../platform/i18n.js";
import { bindTip } from "../platform/native-tip.js";
import { CSS_GALLERY as CSS } from "./infcanvas-style.js";

const LIST_URL = "/xcat/gallery";
const MEDIA_FOLDER_URL = "/xcat/media/folder";
const MEDIA_PICK_URL = "/xcat/media/folder/pick";
const PROMPT_URL = "/xcat/gallery/prompt";
const ZIP_URL = "/xcat/gallery/zip";
const DELETE_URL = "/xcat/gallery/delete";
const BATCH = 60;
const CACHE_TTL = 5000;

// ------------------------------------------------------------------ strings

const STRINGS = {
    zh: {
        // Sidebar strip label is deliberately short — the full name would wrap
        // to two lines and push the whole tab column around.
        title: "媒体资产",
        panelTitle: "媒体资产",
        tooltip: "浏览 output 与 input 目录里的所有文件",
        mediaFolder: "存放文件夹",
        chooseMediaFolder: "选择存放文件夹",
        mediaFolderNotSet: "尚未设置存放文件夹，点击上方选择",
        mediaFolderOpening: "正在打开文件夹选择…",
        mediaFolderPicked: "存放文件夹已更新",
        mediaFolderPickFailed: "选择文件夹失败",
        mediaFolderSaveFailed: "保存文件夹设置失败",
        tabOutput: "已生成",
        tabInput: "已导入",
        all: "全部",
        text: "文本",
        image: "图像",
        video: "视频",
        audio: "音频",
        other: "其他",
        kinds: "文件类型",
        // Native: $t('g.searchPlaceholder', { subject: $t('sideToolbar.labels.assets') })
        // -> "搜索 {subject}..." with subject "资产". Three dots, not an ellipsis.
        search: "搜索 资产...",
        refresh: "刷新",
        files: "个文件",
        empty: "这里还没有文件",
        noMatch: "没有符合条件的文件",
        loading: "读取中…",
        unauthorized: "登录已过期，请重新登录",
        failed: "读取失败",
        open: "打开原文件",
        close: "关闭",
        viewMenu: "查看设置",
        viewList: "列表视图",
        viewGridSmall: "网格（小）",
        viewGridLarge: "网格（大）",
        audioFace: "音频",
        threeDFace: "3D 模型",
        play: "播放",
        pause: "暂停",
        // Actions below mirror mediaAsset.actions / mediaAsset.selection in the
        // official locale pack, so both panels use the same wording.
        inspect: "查看资产",
        download: "下载",
        moreOptions: "更多选项",
        delete: "删除",
        multipleSelected: "已选择多个资源",
        downloadAll: "全部下载",
        deleteAll: "全部删除",
        deselectAll: "取消全选",
        selectedCount: "已选择资产：{count}",
        deleteItems: "删除这些项目",
        deleteToTrash: "它们将被移动到回收站。",
        cancel: "取消",
        deleteFailed: "删除失败",
        model: "模型",
        prompt: "提示词",
        params: "参数",
        noMetadata: "此文件没有可读取的生成信息",
        metadataFailed: "生成信息读取失败",
        copyPrompt: "复制提示词",
        copied: "提示词已复制",
        copyFailed: "复制失败",
        prevAsset: "上一个素材",
        nextAsset: "下一个素材",
        gallery: "画廊",
        clear: "清除",
        insertAsNode: "插入为节点",
        insertAll: "全部插入为节点",
        badgeWeightOpen: "（",
        badgeWeightClose: "）",
    },
    en: {
        title: "Media Assets",
        panelTitle: "Media Assets",
        tooltip: "Browse every file in the output and input directories",
        mediaFolder: "Storage folder",
        chooseMediaFolder: "Choose storage folder",
        mediaFolderNotSet: "No storage folder yet — click above to choose",
        mediaFolderOpening: "Opening folder picker…",
        mediaFolderPicked: "Storage folder updated",
        mediaFolderPickFailed: "Could not choose folder",
        mediaFolderSaveFailed: "Could not save folder",
        tabOutput: "Generated",
        tabInput: "Imported",
        all: "All",
        text: "Text",
        image: "Image",
        video: "Video",
        audio: "Audio",
        other: "Other",
        kinds: "File type",
        search: "Search Assets...",
        refresh: "Refresh",
        files: "files",
        empty: "No files here yet",
        noMatch: "No matching files",
        loading: "Loading…",
        unauthorized: "Session expired — sign in again",
        failed: "Failed to load",
        open: "Open in new tab",
        close: "Close",
        viewMenu: "View settings",
        viewList: "List view",
        viewGridSmall: "Grid (small)",
        viewGridLarge: "Grid (large)",
        audioFace: "Audio",
        threeDFace: "3D model",
        play: "Play",
        pause: "Pause",
        inspect: "Inspect asset",
        download: "Download",
        moreOptions: "More options",
        delete: "Delete",
        multipleSelected: "Multiple assets selected",
        downloadAll: "Download all",
        deleteAll: "Delete all",
        deselectAll: "Deselect all",
        selectedCount: "Selected assets: {count}",
        deleteItems: "Delete these items",
        deleteToTrash: "They will be moved to the Recycle Bin.",
        cancel: "Cancel",
        deleteFailed: "Delete failed",
        model: "Model",
        prompt: "Prompt",
        params: "Parameters",
        noMetadata: "No generation info in this file",
        metadataFailed: "Could not read generation info",
        copyPrompt: "Copy prompt",
        copied: "Prompt copied",
        copyFailed: "Could not copy prompt",
        prevAsset: "Previous asset",
        nextAsset: "Next asset",
        gallery: "Gallery",
        clear: "Clear",
        insertAsNode: "Insert as node",
        insertAll: "Insert all as nodes",
        badgeWeightOpen: "(",
        badgeWeightClose: ")",
    },
};

// The gallery is mounted inside the canvas shell, so it must follow the SAME
// language switch as the rest of the canvas: the rail's language button calls
// Canvas i18n now mirrors ComfyUI's own `Comfy.Locale` setting, so current()
// already tracks it. `langCode()` is only a fallback for a standalone mount
// where the canvas i18n bus is absent. Resolve on every call — a value captured
// at mount time would stay stale after a language switch.
function activeLang() {
    const fromCanvas = window.InfCanvas?.i18n?.current?.();
    return fromCanvas === "en" || fromCanvas === "zh" ? fromCanvas : langCode();
}
const t = (key) => (STRINGS[activeLang()] || STRINGS.en)[key] ?? key;

// Small convenience wrapper over the canvas toast API for module-level
// helpers (deleteFiles / download failures) that run outside the panel.
function notify(message, options = {}) {
    const text = options.detail ? `${message}: ${options.detail}` : message;
    window.InfCanvas?.api?.toast?.(options.severity || "error", text);
}

// --------------------------------------------------- native class strings
// Copied from the shipped ComfyUI frontend sources (sourcemap):
//   Tab.vue / TabList.vue / tab.variants.ts
//   SearchInput.vue / searchInput.variants.ts (md)
//   SidebarTopArea.vue
//   MediaAssetFilterBar.vue / MediaAssetSettingsMenu.vue
//   MediaAssetCard.vue / MediaTitle.vue / MediaImageTop.vue / MediaVideoTop.vue
//   MediaAudioTop.vue / MediaTextTop.vue / Media3DTop.vue / MediaOtherTop.vue
//   AssetsSidebarListView.vue / AssetsListItem.vue / AssetsListItemPreview.vue
//   MediaAssetSelectionBar.vue
//   MediaLightbox.vue / ResultVideo.vue / ResultAudio.vue / ResultText.vue
// The host's UnoCSS rules live in the same document as the canvas panel, so
// mounting these strings lets ComfyUI own the typography, spacing and colours
// instead of hand-written replica CSS.
const NATIVE_TAB_LIST = "flex w-full items-center gap-2";
const NATIVE_TAB_BASE =
    "flex h-8 shrink-0 items-center justify-center px-2.5 cursor-pointer " +
    "rounded-lg border-none text-sm outline-hidden transition-all duration-200 " +
    "focus-visible:ring-1 focus-visible:ring-ring";
const NATIVE_TAB_ON = "bg-accent text-foreground";
const NATIVE_TAB_OFF = "bg-transparent text-muted-foreground hover:bg-accent focus:bg-accent";

// MediaAssetFilterBar.vue: SidebarTopArea (px-4 py-2) + SearchInput + actions.
const NATIVE_FILTER_ROW = "flex items-center gap-2 px-4 py-2";
const NATIVE_FILTER_SEARCH = "min-w-0 flex-1";
const NATIVE_FILTER_ACTIONS = "flex shrink-0 items-center gap-2";
const NATIVE_SEARCH_ANCHOR =
    "relative flex w-full cursor-text items-center rounded-lg bg-secondary " +
    "text-foreground focus-within:ring-1 focus-within:ring-ring h-8 px-2 py-1.5";
const NATIVE_SEARCH_INPUT =
    "size-full border-none bg-transparent outline-none pl-7 text-xs";
const NATIVE_SEARCH_ICON = "pointer-events-none absolute left-3 size-4";

// Button.vue + button.variants.ts base; per-use variant/size appended.
const NATIVE_BTN_BASE =
    "inline-flex cursor-pointer touch-manipulation appearance-none items-center " +
    "justify-center gap-2 border-none font-inter text-sm font-medium " +
    "whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:ring-ring " +
    "focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([width]):not([height])]:size-4";
const NATIVE_BTN_CLEAR =
    NATIVE_BTN_BASE + " rounded-md bg-transparent text-foreground hover:bg-accent size-5 p-0 absolute left-2.5";
const NATIVE_BTN_SECONDARY_ICON =
    NATIVE_BTN_BASE + " rounded-lg bg-secondary text-foreground hover:bg-accent size-8";
const NATIVE_BTN_MUTED_ICON =
    NATIVE_BTN_BASE + " rounded-lg bg-transparent text-muted-foreground hover:bg-accent size-8";
const NATIVE_BTN_SECONDARY_LG =
    NATIVE_BTN_BASE + " size-10 rounded-full bg-secondary text-foreground hover:bg-accent";
const NATIVE_BTN_INVERTED_LG =
    NATIVE_BTN_BASE + " size-10 rounded-lg bg-foreground text-background hover:bg-background/10";
const NATIVE_BTN_OVERLAY_BASE =
    NATIVE_BTN_BASE;
const NATIVE_BTN_OVERLAY_WHITE =
    NATIVE_BTN_OVERLAY_BASE + " bg-white text-gray-600 hover:bg-white/90";
const NATIVE_BTN_OVERLAY_ON =
    NATIVE_BTN_OVERLAY_WHITE + " size-8 rounded-lg";
const NATIVE_BTN_COPY_SM =
    NATIVE_BTN_BASE + " size-7 shrink-0 rounded-md bg-transparent p-0 " +
    "text-muted-foreground hover:bg-accent hover:text-foreground " +
    "focus-visible:ring-inset";
// MediaAssetSettingsMenu.vue entries are Button variant=textonly class=w-full.
const NATIVE_VIEW_ITEM =
    "w-full bg-transparent text-foreground hover:bg-accent h-8 rounded-lg p-2 " +
    "relative inline-flex cursor-pointer touch-manipulation appearance-none items-center " +
    "justify-between gap-2 border-none font-inter text-xs font-medium whitespace-nowrap " +
    "transition-colors focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none " +
    "disabled:pointer-events-none disabled:opacity-50";

// Menu surface / items — menuStyles.ts verbatim (context menu).
const NATIVE_MENU_CONTENT =
    "min-w-48 overflow-y-auto rounded-lg border bg-background p-1 text-foreground shadow-lg outline-none";
const NATIVE_MENU_ITEM =
    "flex min-h-8 cursor-default items-center gap-2 rounded-md px-3 py-1.5 " +
    "text-sm outline-none data-disabled:opacity-50 data-highlighted:bg-accent " +
    "w-full justify-start border-0 bg-transparent text-left hover:bg-accent " +
    "focus-visible:bg-accent disabled:pointer-events-none disabled:opacity-50";
const NATIVE_MENU_SEP = "my-1 h-px bg-border/50";

// MediaAssetSettingsButton.vue: PopoverContent + PopoverArrow.
const NATIVE_POPOVER_CONTENT =
    "z-overlay rounded-lg border border-border/50 bg-background p-2 shadow-sm " +
    "will-change-[transform,opacity] text-foreground";
const NATIVE_POPOVER_ARROW_SVG =
    '<svg width="10" height="5" viewBox="0 0 12 6" preserveAspectRatio="none" ' +
    'class="fill-background stroke-border/50" style="display:block">' +
    '<path d="M0 0L6 6L12 0"></path></svg>';

// MediaAssetCard.vue (grid card).
const NATIVE_CARD_BASE =
    "flex cursor-pointer flex-col overflow-hidden rounded-lg p-2 transition-colors " +
    "duration-200 group gap-2 select-none";
const NATIVE_CARD_IDLE = "hover:bg-accent/20";
const NATIVE_CARD_SELECTED = "ring-3 ring-muted-foreground ring-inset";
const NATIVE_CARD_PREVIEW = "relative aspect-square overflow-hidden";
const NATIVE_CARD_BOTTOM = "flex-1";
const NATIVE_CARD_ROW = "flex items-end justify-between gap-1.5";
const NATIVE_CARD_INFO = "flex min-w-0 flex-col gap-1";
const NATIVE_CARD_TITLE = "m-0 line-clamp-2 text-sm/tight break-all text-foreground";
const NATIVE_CARD_META = "flex items-center gap-1.5 text-xs text-muted-foreground";
const NATIVE_CARD_TIME = "text-xs text-muted-foreground tabular-nums whitespace-nowrap";
const NATIVE_CARD_CHECK_WRAP =
    "pointer-events-none absolute top-2 left-2 z-1 size-6 rounded-full opacity-0 transition-opacity " +
    "group-hover:pointer-events-auto group-hover:opacity-100 " +
    "focus-visible:pointer-events-auto focus-visible:opacity-100";
const NATIVE_CARD_CHECK_OFF =
    "bg-transparent text-white shadow-sm ring-2 ring-white ring-inset hover:bg-white/20";
const NATIVE_CARD_ACTIONS_WRAP =
    "absolute top-2 right-2 z-1 flex flex-wrap justify-end gap-2 " +
    "pointer-events-none opacity-0 transition-opacity " +
    "group-hover:pointer-events-auto group-hover:opacity-100 " +
    "[.group:has(:focus-visible)_&]:pointer-events-auto [.group:has(:focus-visible)_&]:opacity-100 " +
    "touch:pointer-events-auto touch:opacity-100";
const NATIVE_ICON_GROUP =
    "flex shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-white p-0 " +
    "shadow-sm outline-hidden transition-all duration-200";

// AssetsSidebarListView.vue + AssetsListItem.vue (list row).
const NATIVE_ROW_BASE =
    "w-full text-foreground transition-colors hover:bg-accent cursor-pointer";
const NATIVE_ROW_SELECTED = "bg-accent ring-1 ring-muted-foreground ring-inset";
const NATIVE_LIST_ITEM =
    "relative flex items-center gap-2 overflow-hidden rounded-lg p-2 select-none";
const NATIVE_LIST_THUMB =
    "relative z-1 flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-secondary";
const NATIVE_LIST_META = "relative z-1 flex min-w-0 flex-1 flex-col gap-1 text-xs leading-none";
const NATIVE_LIST_TITLE_WRAP = "min-w-0 text-foreground";
const NATIVE_LIST_TITLE_TEXT = "block truncate";
const NATIVE_LIST_SUB_WRAP = "min-w-0 text-muted-foreground";
const NATIVE_LIST_SUB_TEXT = "block truncate";
const NATIVE_LIST_ACTIONS = "relative z-1 flex shrink-0 items-center gap-2";

// Media*Top.vue preview plates inside the square preview wrapper.
const NATIVE_PREVIEW_IMAGE = "relative size-full overflow-hidden rounded-sm bg-muted";
const NATIVE_PREVIEW_VIDEO = "relative size-full overflow-hidden rounded-sm bg-black";
const NATIVE_PREVIEW_PLAIN = "relative size-full overflow-hidden rounded-sm";
const NATIVE_PREVIEW_IMG =
    "size-full object-contain transition-transform duration-300 group-hover:scale-105 group-data-[selected=true]:scale-105";
const NATIVE_IMAGE_FAILED =
    "flex size-full items-center justify-center bg-muted";
// MediaAudioTop.vue + WaveAudioPlayer compact (bar-count 40, height 32).
const NATIVE_AUDIO_FACE =
    "flex size-full flex-col items-center justify-center gap-2 bg-muted text-foreground " +
    "transition-transform duration-300 group-hover:scale-105";
const NATIVE_AUDIO_PLAYER = "flex w-full gap-2 items-end";
const NATIVE_AUDIO_BTN =
    NATIVE_BTN_BASE + " size-7 shrink-0 rounded-full p-0 " +
    "bg-muted-foreground/15 hover:bg-muted-foreground/25 text-foreground";
const NATIVE_AUDIO_WAVE = "flex min-w-0 flex-1 cursor-pointer gap-px items-end";
const NATIVE_AUDIO_BAR = "min-h-0.5 flex-1 rounded-full bg-muted-foreground/20";
const NATIVE_AUDIO_BAR_READY = "min-h-0.5 flex-1 rounded-full bg-muted-foreground/40";
const NATIVE_AUDIO_BAR_PLAYED = "min-h-0.5 flex-1 rounded-full bg-foreground";
const NATIVE_AUDIO_TIME = "shrink-0 text-xs text-muted-foreground tabular-nums";
// MediaTextTop.vue
const NATIVE_TEXT_FILL =
    "size-full bg-muted transition-transform duration-300 group-hover:scale-105 group-data-[selected=true]:scale-105";
const NATIVE_TEXT_BODY =
    "m-0 size-full overflow-hidden p-2 text-left text-xs/4 wrap-break-word whitespace-pre-wrap text-foreground";
// Media3DTop.vue / MediaOtherTop.vue fallback faces.
const NATIVE_FACE_3D =
    "flex size-full flex-col items-center justify-center gap-2 bg-muted transition-transform duration-300 group-hover:scale-105";
const NATIVE_FACE_OTHER =
    "flex size-full items-center justify-center bg-muted transition-transform duration-300 group-hover:scale-105";
// VideoPlayOverlay.vue
const NATIVE_PLAY_OVERLAY = "pointer-events-none absolute inset-0 bg-black/15";
const NATIVE_PLAY_CENTER = "pointer-events-none absolute inset-0 flex items-center justify-center";

// NoResultsPlaceholder.vue
const NATIVE_EMPTY_ROOT = "h-full p-8";
const NATIVE_EMPTY_INNER = "flex flex-col items-center bg-(--surface-ground) text-center";
const NATIVE_EMPTY_ICON = "mb-4 size-12 text-5xl";
const NATIVE_EMPTY_TITLE = "mb-2 text-foreground";
const NATIVE_EMPTY_MESSAGE = "mb-4 text-center whitespace-pre-line";
// Skeleton.vue
const NATIVE_SKELETON = "animate-pulse rounded-md bg-secondary";

// MediaAssetSelectionBar.vue (outer wrapper + floating bar).
const NATIVE_SEL_ROOT = "relative mx-2 xog-selbar";
const NATIVE_SELBAR =
    "absolute bottom-6 left-1/2 z-40 flex w-full max-w-78 -translate-x-1/2 items-center gap-2 " +
    "rounded-lg bg-foreground p-2 text-background shadow-md";
const NATIVE_SELCOUNT = "pr-6 text-sm font-bold whitespace-nowrap tabular-nums";
const NATIVE_SELRIGHT = "ml-auto flex shrink-0 items-center gap-1";
const NATIVE_SELDIV = "h-6 w-px bg-background/20";

// MediaLightbox.vue / ResultVideo.vue / ResultAudio.vue / ResultText.vue
const NATIVE_LB_ROOT = "fixed inset-0 z-overlay flex items-center justify-center bg-black/90 outline-none";
const NATIVE_LB_CONTENT = "flex max-h-full max-w-full items-center justify-center";
const NATIVE_LB_IMG = "size-auto max-h-[90vh] max-w-[90vw] object-contain";
const NATIVE_LB_VIDEO = "max-h-[90vh] max-w-[90vw]";
const NATIVE_LB_AUDIO =
    "m-auto w-[min(90vw,42rem)] rounded-2xl bg-background/80 p-8 backdrop-blur-sm";
const NATIVE_LB_TEXT =
    "m-auto max-h-[80vh] w-[min(90vw,42rem)] scroll-shadows-secondary overflow-y-auto " +
    "rounded-lg bg-secondary p-4 whitespace-pre-wrap";
const NATIVE_LB_TITLE = "truncate text-sm/normal font-normal text-foreground";
const NATIVE_LB_META = "truncate text-xs text-muted-foreground";

// ------------------------------------------------------------------- icons



/* Native glyphs only: ComfyUI inlines lucide SVGs into its build-time CSS as
   icon-[lucide--*] (mask-image + currentColor). Every name below was verified
   to exist in main-*.css. Keeping the old svgIcon(name, cls) call signature so
   no call site changes shape; only the element/classes differ. */
const LUCIDE_NAME = {
    search: "search",
    settings: "settings-2",
    list: "table-of-contents",
    gridSmall: "grid-3x3",
    gridLarge: "layout-grid",
    check: "check",
    checkCheck: "check-check",
    info: "info",
    refresh: "refresh-cw",
    play: "play",
    pause: "pause",
    music: "music",
    box: "box",
    text: "text",
    file: "file",
    image: "image",
    video: "video",
    download: "download",
    copy: "copy",
    externalLink: "external-link",
    trash: "trash-2",
    x: "x",
    zoomIn: "zoom-in",
    ellipsis: "ellipsis",
    chevronLeft: "chevron-left",
    chevronRight: "chevron-right",
};
function svgIcon(name, cls) {
    const el = document.createElement("i");
    // Delete uses PrimeIcons `pi pi-trash` — the same glyph the canvas
    // management context menus draw, so all delete actions look alike.
    if (name === "trash") {
        el.className = "pi pi-trash" + (cls ? " " + cls : "");
    } else if (name === "insertNode") {
        // MediaAssetCard / AssetsSidebarTab context menu: icon-[comfy--node].
        el.className = "icon-[comfy--node]" + (cls ? " " + cls : "");
    } else {
        const glyph = LUCIDE_NAME[name] || "file";
        el.className = "icon-[lucide--" + glyph + "]" + (cls ? " " + cls : "");
    }
    el.setAttribute("aria-hidden", "true");
    return el;
}

// Tooltip engine lives in ./native-tip.js (shared by all canvas modules).

// Mirrors the native panel's three view modes. Kept under our own key so the
// two sidebars can be set independently.
const VIEW_KEY = "xcat.gallery.view";
const VIEW_MODES = ["list", "grid-small", "grid"];

// Marquee constants, straight from useAssetGridSelection.ts.
const DRAG_THRESHOLD_PX = 4;
const CARD_SELECTOR = "[data-asset-id]";
const INTERACTIVE_SELECTOR =
    'button, input, textarea, select, a[href], [role="slider"], [role="tab"], [contenteditable]';

function getViewMode() {
    const v = window.InfCanvas?.prefs?.get(VIEW_KEY, "");
    return VIEW_MODES.includes(v) ? v : "grid-small";
}

// getMediaAssetGridColumns() from the frontend source, verbatim.
function gridColumns(mode) {
    const minWidth = mode === "grid-small" ? 128 : 240;
    return `repeat(auto-fill, minmax(min(${minWidth}px, 30vw), 1fr))`;
}

// ------------------------------------------------------------------ helpers

const APP_JSON_SUFFIX = "app.json";
const APP_JSON_EXT = "." + APP_JSON_SUFFIX;

// formatUtil.ts getFilenameDetails(), verbatim: "x.app.json" keeps the full
// "app.json" suffix; dot-less names have no suffix.
function getFilenameDetails(fullFilename) {
    const name = String(fullFilename || "");
    const lower = name.toLowerCase();
    if (lower.endsWith(APP_JSON_EXT) && name.length > APP_JSON_EXT.length) {
        return { filename: name.slice(0, -APP_JSON_EXT.length), suffix: APP_JSON_SUFFIX };
    }
    const dotIndex = name.lastIndexOf(".");
    if (dotIndex <= 0) return { filename: name, suffix: null };
    return { filename: name.slice(0, dotIndex), suffix: name.slice(dotIndex + 1) };
}

// formatUtil.ts truncateFilename(), verbatim: keep the extension and put the
// ellipsis in the middle of an over-long base name.
function truncateFilename(filename, maxLength = 20) {
    if (!filename || filename.length <= maxLength) return filename;
    const lastDotIndex = filename.lastIndexOf(".");
    const nameWithoutExt =
        lastDotIndex > -1 ? filename.substring(0, lastDotIndex) : filename;
    const extension = lastDotIndex > -1 ? filename.substring(lastDotIndex) : "";
    if (nameWithoutExt.length <= maxLength) return filename;
    const halfLength = Math.floor((maxLength - 3) / 2);
    const start = nameWithoutExt.substring(0, halfLength);
    const end = nameWithoutExt.substring(nameWithoutExt.length - halfLength);
    return `${start}...${end}${extension}`;
}

function displayName(file) {
    return file?.filename || file?.name || "";
}

// MediaAssetCard's metaInfo compares against the capitalised '3D' media type;
// the backend manifest uses lowercase '3d'.
function kindKey(file) {
    const kind = file?.kind || "other";
    return kind === "3d" ? "3D" : kind;
}

// MediaAssetCard.vue: format = suffix.toUpperCase() (empty when dot-less).
function formatLabel(file) {
    const details = getFilenameDetails(displayName(file));
    return details.suffix ? details.suffix.toUpperCase() : "";
}

function fmtSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    const units = ["KB", "MB", "GB", "TB"];
    let value = n / 1024;
    let i = 0;
    while (value >= 1024 && i < units.length - 1) {
        value /= 1024;
        i += 1;
    }
    return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

function fmtTime(ts) {
    const d = new Date((Number(ts) || 0) * 1000);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const sameYear = d.getFullYear() === now.getFullYear();
    const pad = (v) => String(v).padStart(2, "0");
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return sameYear
        ? `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fmtCount(template, count) {
    return String(template).replace("{count}", String(count));
}

// Every URL the grid needs is minted by the server (signed), so a native
// <img> / <a download> can fetch it without carrying any identity header.
function fileUrl(file, preview) {
    if (preview) return file?.preview_url || file?.url || "";
    return file?.url || "";
}

function relPath(file) {
    return file.subfolder ? `${file.subfolder}/${file.filename}` : file.filename;
}

// "app.json" → "JSON"; a dot-less name has no format to show.
function fileExt(file) {
    const name = file.filename || "";
    const dot = name.lastIndexOf(".");
    if (dot <= 0) return "";
    return name.slice(dot + 1).toUpperCase();
}

function payload(files) {
    return { files: files.map((f) => ({ source: f.source, path: f.path })) };
}

// The canvas shell is a separate IIFE with its own drop contract: it accepts
// `application/x-infcanvas-asset` carrying a flat asset record, NOT ComfyUI's
// main-UI `x-comfy-asset-info`. Rebuild that record from the gallery entry and
// keep its signed URL verbatim — re-deriving a /view? URL would 404 for
// multi-user files and for thumbnails served by the gallery route.
function toCanvasAsset(file) {
    return {
        name: file.filename,
        filename: file.filename,
        subfolder: file.subfolder || "",
        type: file.source === "input" ? "input" : "output",
        kind: file.kind || "other",
        size: file.size,
        mtime: file.mtime,
        path: file.path,
        url: fileUrl(file),
    };
}

// formatUtil.ts formatTime(), used by WaveAudioPlayer's compact time readout.
function formatTime(seconds) {
    if (Number.isNaN(seconds) || !seconds) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return mins + ":" + String(secs).padStart(2, "0");
}

// Waveform peaks for an audio tile. Decoding a whole file into an AudioBuffer is
// the only way to get real amplitudes (that is what the native player does too),
// so the call is gated on visibility and on a size ceiling.
const WAVE_DECODE_LIMIT = 40 * 1024 * 1024;

async function decodeWaveform(file, barList) {
    if ((Number(file.size) || 0) > WAVE_DECODE_LIMIT) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    let ctx;
    try {
        const res = await fetch(fileUrl(file, false), {
            credentials: "same-origin",
        });
        if (!res.ok) return;
        const bytes = await res.arrayBuffer();
        ctx = new Ctor();
        const buffer = await ctx.decodeAudioData(bytes);
        const data = buffer.getChannelData(0);
        if (!data.length) return;

        const peaks = [];
        for (let i = 0; i < barList.length; i += 1) {
            const start = Math.floor((i * data.length) / barList.length);
            const end = Math.max(
                start + 1,
                Math.floor(((i + 1) * data.length) / barList.length)
            );
            let sum = 0;
            for (let j = start; j < end && j < data.length; j += 1) {
                sum += Math.abs(data[j]);
            }
            peaks.push(sum / (end - start));
        }
        const max = Math.max(...peaks) || 1;
        peaks.forEach((peak, i) => {
            barList[i].style.height = `${Math.max(8, (peak / max) * 100)}%`;
        });
    } catch {
        /* codec unsupported or decode failed — keep the placeholder bars */
    } finally {
        try {
            await ctx?.close();
        } catch {
            /* already closed */
        }
    }
}

// ------------------------------------------------------------------ styles


function ensureStyle() {
    if (document.getElementById("xog-style")) return;
    const style = document.createElement("style");
    style.id = "xog-style";
    style.textContent = CSS;
    document.head.appendChild(style);
}

// ------------------------------------------------------------------ lightbox

let lightbox = null;
// The file currently shown, so the header's delete button always acts on the
// asset the user is looking at (it changes with the prev/next arrows too).
let currentLbFile = null;
// Bumped every time the lightbox opens or closes so a slow metadata response
// for a previous file cannot overwrite the info strip of the current one.
let infoSeq = 0;
let lbSeq = 0;

function ensureLightbox() {
    if (lightbox) return lightbox;
    ensureStyle();

    const el = document.createElement("div");
    el.className = "xog-lb " + NATIVE_LB_ROOT;
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", t("gallery"));
    el.setAttribute("tabindex", "-1");
    el.setAttribute("data-mask", "");
    el.innerHTML = `
        <div class="xog-lb-main">
            <div class="xog-lb-stage" data-mask>
                <button class="xog-btn xog-lb-close ${NATIVE_BTN_SECONDARY_LG} absolute top-4 right-4 z-10" type="button"></button>
                <button class="xog-lb-nav xog-lb-prev ${NATIVE_BTN_SECONDARY_LG} absolute top-1/2 left-4 z-10 -translate-y-1/2" type="button" hidden></button>
                <div class="xog-lb-body ${NATIVE_LB_CONTENT}"></div>
                <button class="xog-lb-nav xog-lb-next ${NATIVE_BTN_SECONDARY_LG} absolute top-1/2 right-4 z-10 -translate-y-1/2" type="button" hidden></button>
            </div>
            <aside class="xog-lb-info">
                <div class="xog-lb-info-head">
                    <div class="xog-lb-info-titles">
                        <span class="xog-lb-name line-clamp-2 text-sm/tight break-all text-foreground"></span>
                        <span class="xog-lb-meta text-xs text-muted-foreground"></span>
                    </div>
                    <div class="xog-lb-actions">
                        <button class="xog-btn xog-lb-open ${NATIVE_BTN_SECONDARY_ICON}" type="button"></button>
                        <button class="xog-btn xog-lb-download ${NATIVE_BTN_SECONDARY_ICON}" type="button"></button>
                        <button class="xog-btn xog-lb-delete ${NATIVE_BTN_SECONDARY_ICON}" type="button"></button>
                    </div>
                </div>
                <div class="xog-lb-info-body"></div>
            </aside>
        </div>`;
    document.body.appendChild(el);

    const openBtn = el.querySelector(".xog-lb-open");
    const downloadBtn = el.querySelector(".xog-lb-download");
    const deleteBtn = el.querySelector(".xog-lb-delete");
    const closeBtn = el.querySelector(".xog-lb-close");
    bindTip(openBtn, () => t("open"));
    openBtn.setAttribute("aria-label", t("open"));
    openBtn.appendChild(svgIcon("externalLink", "size-4"));
    bindTip(downloadBtn, () => t("download"));
    downloadBtn.setAttribute("aria-label", t("download"));
    downloadBtn.appendChild(svgIcon("download", "size-4"));
    bindTip(deleteBtn, () => t("delete"));
    deleteBtn.setAttribute("aria-label", t("delete"));
    deleteBtn.appendChild(svgIcon("trash", "size-4"));
    bindTip(closeBtn, () => t("close"));
    closeBtn.setAttribute("aria-label", t("close"));
    closeBtn.appendChild(svgIcon("x", "size-5"));

    deleteBtn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        if (deleteBtn.disabled) return;
        const file = currentLbFile;
        if (!file) return;
        deleteBtn.disabled = true;
        try {
            const done = await deleteFiles([file]);
            if (!done) return;
            document.dispatchEvent(new CustomEvent("xog-lightbox-deleted", { detail: { file } }));
            close();
        } finally {
            deleteBtn.disabled = false;
        }
    });

    const infoEl = el.querySelector(".xog-lb-info");
    const infoBody = el.querySelector(".xog-lb-info-body");
    const nameEl = el.querySelector(".xog-lb-name");
    const metaEl = el.querySelector(".xog-lb-meta");

    let infoBuilder = null;

    const close = () => {
        infoSeq++;
        infoBuilder = null;
        currentLbFile = null;
        el.hidden = true;
        el.querySelector(".xog-lb-body").replaceChildren();
        infoBody.replaceChildren();
        nameEl.textContent = "";
        metaEl.textContent = "";
        navFiles = [];
        navIndex = -1;
        updateNav();
    };

    // MediaLightbox.vue dismisses on a mask press that starts and ends on the
    // mask itself (onMaskMouseDown / onMaskMouseUp).
    let maskMouseDownTarget = null;
    el.addEventListener("mousedown", (ev) => {
        maskMouseDownTarget = ev.target;
    });
    el.addEventListener("mouseup", (ev) => {
        if (
            maskMouseDownTarget === ev.target &&
            ev.target instanceof HTMLElement &&
            ev.target.hasAttribute("data-mask")
        ) {
            close();
        }
    });
    closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", (ev) => {
        if (el.hidden) return;
        if (ev.key === "Escape") close();
        else if (ev.key === "ArrowLeft" && navFiles.length > 1) {
            ev.preventDefault();
            lightbox.step(-1);
        } else if (ev.key === "ArrowRight" && navFiles.length > 1) {
            ev.preventDefault();
            lightbox.step(1);
        }
    });

    // Short, stable labels for the badges. The backend already collapses the
    // widget names to Checkpoint/UNet/LoRA/strength and cfg/steps/seed; keep a
    // fallback for any other spelling a custom node might use.
    const BADGE_ORDER = { CHECKPOINT: 0, UNET: 0, LORA: 1, SEED: 2, STEP: 3, CFG: 4 };
    function badgeTag(field) {
        const key = String(field.key || "").toLowerCase();
        if (key.includes("checkpoint")) return "CHECKPOINT";
        if (key.includes("unet")) return "UNET";
        if (key.includes("lora")) return "LORA";
        if (key === "strength" || key === "强度") return "强度";
        if (key === "step" || key === "steps") return "STEP";
        if (key === "seed") return "SEED";
        if (key === "cfg") return "CFG";
        return String(field.key || "").toUpperCase();
    }

    function showInfoMessage(message) {
        infoBody.replaceChildren();
        const empty = document.createElement("div");
        empty.className = "xog-lb-info-empty text-xs text-muted-foreground";
        empty.textContent = message;
        infoBody.appendChild(empty);
    }

    async function loadInfo(file) {
        const seq = ++infoSeq;
        infoBody.replaceChildren();
        // Reuse the signed file URL's query (source/path/token) so the prompt
        // route is scoped to exactly the file this lightbox is showing.
        // Canvas task results carry no signed token (their preview is a plain
        // /view? link), so use the explicit source/path the caller supplied:
        // the prompt route falls back to the Comfy-User request header.
        let query;
        if (file.metaSource && file.metaPath) {
            const q = new URLSearchParams({
                source: file.metaSource,
                path: file.metaPath,
            });
            query = "?" + q.toString();
        } else {
            try {
                query = new URL(file.url || "", location.href).search;
            } catch {
                return;
            }
        }
        if (!query) return;
        try {
            const res = await api.fetchApi(PROMPT_URL + query, { cache: "no-store" });
            if (seq !== infoSeq || el.hidden) return;
            if (!res.ok) throw new Error(String(res.status));
            const data = await res.json();
            if (seq !== infoSeq || el.hidden) return;
            const models = data.models || [];
            const prompts = data.prompts || [];
            const params = data.params || [];
            if (!data.found || (!models.length && !prompts.length && !params.length)) {
                showInfoMessage(t("noMetadata"));
            } else {
                // Prompt text gets a dedicated, readable block of its own,
                // with the label and copy button inside that box.
                if (prompts.length) {
                    const box = document.createElement("div");
                    box.className = "xog-lb-prompts";
                    const card = document.createElement("div");
                    card.className = "xog-lb-prompt";
                    const head = document.createElement("div");
                    head.className = "xog-lb-prompts-head";
                    const title = document.createElement("span");
                    title.className = "xog-lb-prompts-title text-2xs font-bold tracking-wider";
                    title.textContent = t("prompt");
                    const copyBtn = document.createElement("button");
                    copyBtn.type = "button";
                    copyBtn.className = `xog-btn xog-lb-prompt-copy ${NATIVE_BTN_COPY_SM}`;
                    bindTip(copyBtn, () => t("copyPrompt"));
                    copyBtn.setAttribute("aria-label", t("copyPrompt"));
                    copyBtn.appendChild(svgIcon("copy", "size-4"));
                    copyBtn.addEventListener("click", async () => {
                        const text = prompts.map((field) => String(field.value ?? "")).join("\n");
                        try {
                            await navigator.clipboard.writeText(text);
                            window.InfCanvas?.api?.toast?.("success", t("copied"));
                        } catch {
                            window.InfCanvas?.api?.toast?.("error", t("copyFailed"));
                        }
                    });
                    head.append(title, copyBtn);
                    card.appendChild(head);
                    for (const field of prompts) {
                        const item = document.createElement("div");
                        item.className = "xog-lb-prompt-text text-xs/normal";
                        item.textContent = String(field.value ?? "");
                        card.appendChild(item);
                    }
                    box.appendChild(card);
                    infoBody.appendChild(box);
                }

                // Everything else is a badge. LoRA strength is a separate
                // widget on the same node, so fold it into the filename badge
                // as "（0.2）" rather than showing a second, orphan chip.
                // Pair by the SAME LoRA row (node id + entry index), not by
                // display title: one loader can hold several rows, and a
                // disabled row must not shift the strength onto the next one.
                const entryKey = (field) => `${field.id || field.node || ""}::${field.group || ""}`;
                const strengthByEntry = new Map();
                for (const field of models) {
                    if (badgeTag(field) !== "强度") continue;
                    const key = entryKey(field);
                    const list = strengthByEntry.get(key) || [];
                    list.push(String(field.value ?? ""));
                    strengthByEntry.set(key, list);
                }
                const loraSeen = new Map();
                const badges = [];
                const addBadge = (tag, value, weight = "") => {
                    // Model/LoRA selectors store "folder/name.safetensors";
                    // both the folder and the model extension are noise in a
                    // badge. Numeric params have neither and stay intact. The
                    // strength is kept separately so it can sit at the right
                    // edge while the name ellipsizes on one line.
                    const text = String(value ?? "")
                        .split(/[\\/]/).pop()
                        .replace(/\.(safetensors|ckpt|pt|pth|bin|onnx)/gi, "");
                    if (!badges.some((b) => b.tag === tag && b.value === text && b.weight === weight)) {
                        badges.push({ tag, value: text, weight });
                    }
                };
                for (const field of models) {
                    const tag = badgeTag(field);
                    if (tag === "强度") continue;
                    const value = String(field.value ?? "");
                    let weight = "";
                    if (tag === "LORA") {
                        const key = entryKey(field);
                        const i = loraSeen.get(key) || 0;
                        loraSeen.set(key, i + 1);
                        const strength = (strengthByEntry.get(key) || [])[i];
                        if (strength) weight = String(strength);
                    }
                    addBadge(tag, value, weight);
                }
                for (const field of params) addBadge(badgeTag(field), field.value);
                badges.sort((a, b) => (BADGE_ORDER[a.tag] ?? 9) - (BADGE_ORDER[b.tag] ?? 9));
                if (badges.length) {
                    const box = document.createElement("div");
                    box.className = "xog-lb-badges";
                    for (const badge of badges) {
                        const chip = document.createElement("span");
                        chip.className = "xog-lb-badge text-xs/normal";
                        const tag = document.createElement("span");
                        tag.className = "xog-lb-badge-tag text-2xs font-bold tracking-wide";
                        tag.textContent = `${badge.tag}:`;
                        const val = document.createElement("span");
                        val.className = "xog-lb-badge-val";
                        if (badge.weight) {
                            val.classList.add("xog-lb-badge-lora");
                            const name = document.createElement("span");
                            name.className = "xog-lb-badge-name";
                            name.textContent = badge.value;
                            bindTip(name, () => badge.value);
                            const weight = document.createElement("span");
                            weight.className = "xog-lb-badge-weight";
                            weight.textContent = t("badgeWeightOpen") + badge.weight + t("badgeWeightClose");
                            val.append(name, weight);
                        } else {
                            val.textContent = badge.value;
                            bindTip(val, () => badge.value);
                        }
                        chip.append(tag, val);
                        box.appendChild(chip);
                    }
                    infoBody.appendChild(box);
                }
            }
        } catch {
            if (seq !== infoSeq || el.hidden) return;
            showInfoMessage(t("metadataFailed"));
        }
    }

    // Ordered list backing the prev/next arrows. The caller passes the current
    // (filtered) gallery view so stepping follows exactly what the user sees.
    let navFiles = [];
    let navIndex = -1;
    const prevBtn = el.querySelector(".xog-lb-prev");
    const nextBtn = el.querySelector(".xog-lb-next");
    prevBtn.appendChild(svgIcon("chevronLeft", "size-6"));
    nextBtn.appendChild(svgIcon("chevronRight", "size-6"));
    bindTip(prevBtn, () => t("prevAsset"));
    bindTip(nextBtn, () => t("nextAsset"));
    prevBtn.setAttribute("aria-label", t("prevAsset"));
    nextBtn.setAttribute("aria-label", t("nextAsset"));

    function sameFile(a, b) {
        if (!a || !b) return false;
        if (a.id !== undefined && b.id !== undefined) return a.id === b.id;
        return a.source === b.source && a.path === b.path && a.filename === b.filename;
    }

    function updateNav() {
        // MediaLightbox.vue: hasMultiple controls visibility; navigation wraps.
        const multiple = navFiles.length > 1;
        prevBtn.hidden = !multiple;
        nextBtn.hidden = !multiple;
    }

    lightbox = {
        el,
        close,
        open(file, files, options) {
            // Task-result previews are read-only: hide the gallery "delete"
            // action (it would POST a fake source/path to the asset delete
            // route). The 资产 grid calls open() without options → unchanged.
            deleteBtn.hidden = !!(options && options.hideDelete);
            infoBuilder = typeof options?.info === "function" ? options.info : null;
            navFiles = Array.isArray(files) && files.length ? files : [file];
            navIndex = navFiles.findIndex((f) => sameFile(f, file));
            if (navIndex < 0) {
                navFiles = [file];
                navIndex = 0;
            }
            updateNav();
            this.show(file);
            try {
                el.focus({ preventScroll: true });
            } catch {
                /* focus not essential */
            }
        },
        step(delta) {
            const len = navFiles.length;
            if (len <= 1) return;
            navIndex = (navIndex + delta + len) % len;
            updateNav();
            this.show(navFiles[navIndex]);
        },
        show(file) {
            currentLbFile = file;
            const url = fileUrl(file, false);
            const seq = ++lbSeq;
            const displayName = file.title || file.filename || "";
            nameEl.textContent = displayName;
            nameEl.title = displayName;
            const metaParts = [];
            if (file.metaText) metaParts.push(file.metaText);
            else {
                if (Number(file.size)) metaParts.push(fmtSize(file.size));
                if (Number(file.mtime)) metaParts.push(fmtTime(file.mtime));
            }
            const baseMeta = metaParts.join(" · ");
            metaEl.textContent = baseMeta;
            const setDims = (w, h) => {
                if (seq !== lbSeq || !w || !h) return;
                metaEl.textContent = `${w}×${h} · ${baseMeta}`;
            };

            const body = el.querySelector(".xog-lb-body");
            body.replaceChildren();
            let node;
            if (file.kind === "image") {
                node = document.createElement("img");
                node.className = NATIVE_LB_IMG;
                node.addEventListener("load", () => setDims(node.naturalWidth, node.naturalHeight));
                node.src = url;
                node.alt = file.filename || "";
                if (node.complete && node.naturalWidth) setDims(node.naturalWidth, node.naturalHeight);
            } else if (file.kind === "video") {
                node = document.createElement("video");
                node.className = NATIVE_LB_VIDEO;
                node.addEventListener("loadedmetadata", () => setDims(node.videoWidth, node.videoHeight));
                node.src = url;
                node.controls = true;
                node.autoplay = true;
                node.loop = true;
                node.playsInline = true;
            } else if (file.kind === "audio") {
                // ResultAudio.vue wraps the expanded player in this card shell.
                node = document.createElement("div");
                node.className = NATIVE_LB_AUDIO;
                const audio = document.createElement("audio");
                audio.src = url;
                audio.controls = true;
                audio.autoplay = true;
                node.appendChild(audio);
            } else if (file.kind === "text") {
                // ResultText.vue: scrollable article, whitespace preserved.
                node = document.createElement("article");
                node.className = NATIVE_LB_TEXT;
                node.textContent = t("loading");
                fetch(url, { credentials: "same-origin" })
                    .then((res) => (res.ok ? res.text() : ""))
                    .then((text) => {
                        node.textContent = text.slice(0, 200000) || file.filename;
                    })
                    .catch(() => {
                        node.textContent = file.filename;
                    });
            } else {
                // 3D models and unknown files have no in-browser preview; show
                // the same glyph the grid tile uses.
                node = document.createElement("div");
                node.className = "xog-lb-face";
                node.appendChild(svgIcon(file.kind === "3d" ? "box" : "file", "size-12"));
                const label = document.createElement("span");
                label.textContent = file.kind === "3d" ? t("threeDFace") : fileExt(file);
                node.appendChild(label);
            }
            body.appendChild(node);

            openBtn.onclick = () => window.open(url, "_blank", "noopener");
            downloadBtn.onclick = () => triggerDownload([file]);
            el.hidden = false;
            // Images, videos and audio saved by ComfyUI all carry the same
            // prompt/workflow graph in their metadata; textual/other files do
            // not, so show the info column's empty message straight away.
            if (infoBuilder) {
                infoBody.replaceChildren();
                try {
                    infoBuilder(infoBody, file);
                } catch {
                    showInfoMessage(t("noMetadata"));
                }
            } else if (["image", "video", "audio"].includes(file.kind)) loadInfo(file);
            else showInfoMessage(t("noMetadata"));
        },
    };
    prevBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        lightbox.step(-1);
    });
    nextBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        lightbox.step(1);
    });

    // The lightbox is a module-level singleton: a language switch only rebuilds
    // the drawer panel, not this element. Repaint its own static labels and any
    // metadata strip already on screen. Subscribe once, outside the panel's
    // cleanup lifetime, so it keeps working across panel remounts.
    if (!window.InfCanvas?._xogLbLocaleSubscribed && window.InfCanvas?.i18n?.onChange) {
        window.InfCanvas.i18n.onChange(() => {
            el.setAttribute("aria-label", t("gallery"));
            bindTip(openBtn, () => t("open"));
            openBtn.setAttribute("aria-label", t("open"));
            bindTip(downloadBtn, () => t("download"));
            downloadBtn.setAttribute("aria-label", t("download"));
            bindTip(deleteBtn, () => t("delete"));
            deleteBtn.setAttribute("aria-label", t("delete"));
            bindTip(closeBtn, () => t("close"));
            closeBtn.setAttribute("aria-label", t("close"));
            bindTip(prevBtn, () => t("prevAsset"));
            bindTip(nextBtn, () => t("nextAsset"));
            prevBtn.setAttribute("aria-label", t("prevAsset"));
            nextBtn.setAttribute("aria-label", t("nextAsset"));
            if (currentLbFile && !el.hidden) {
                if (infoBuilder) {
                    infoBody.replaceChildren();
                    infoBuilder(infoBody, currentLbFile);
                } else if (["image", "video", "audio"].includes(currentLbFile.kind)) {
                    void loadInfo(currentLbFile);
                } else {
                    showInfoMessage(t("noMetadata"));
                }
            }
        });
        window.InfCanvas._xogLbLocaleSubscribed = true;
    }
    return lightbox;
}

// ------------------------------------------------------------- download / zip

function filenameFromDisposition(header) {
    const match = /filename\*?=(?:"([^"]+)"|([^;]+))/i.exec(header || "");
    if (!match) return "";
    return decodeURIComponent((match[1] || match[2] || "").trim());
}

function triggerDownload(files) {
    if (!files.length) return;
    if (files.length === 1) {
        const file = files[0];
        const a = document.createElement("a");
        a.href = fileUrl(file, false);
        a.download = file.filename || "download";
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
    }
    void downloadZip(files);
}

async function downloadZip(files) {
    try {
        const res = await api.fetchApi(ZIP_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload(files)),
        });
        if (!res.ok) return;
        const blob = await res.blob();
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download =
            filenameFromDisposition(res.headers.get("Content-Disposition")) ||
            "comfyui-gallery.zip";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(href), 10000);
    } catch {
        /* download aborted or server refused — nothing to surface here */
    }
}

// ------------------------------------------------------------ delete confirm

let confirmDialog = null;

function ensureConfirmDialog() {
    if (confirmDialog) return confirmDialog;
    /* Every delete in the product uses ComfyUI's own dialog.confirm(type:delete)
       so the look matches ComfyUI exactly — no hand-rolled dialog. Keep the
       .ask(files) shape so all callers stay unchanged. */
    confirmDialog = {
        /** Resolves true when the user confirms; mirrors dialogService.confirm. */
        async ask(files) {
            const paths = files.slice(0, 50).map((file) => relPath(file));
            if (files.length > 50) paths.push(`… +${files.length - 50}`);
            const api = window.InfCanvas?.api;
            if (api?.confirmDialog) {
                return await api.confirmDialog({
                    title: t("deleteItems"),
                    message: t("deleteToTrash"),
                    itemList: paths,
                    type: "delete", key: "xog-delete-items",
                });
            }
            /* Fallback (canvas API not ready): plain confirm. */
            return window.confirm(t("deleteItems") + "\n\n" + t("deleteToTrash") +
                "\n\n" + paths.join("\n"));
        },
    };
    return confirmDialog;
}

async function deleteFiles(files) {
    if (!files.length) return false;
    const ok = await ensureConfirmDialog().ask(files);
    if (!ok) return false;
    try {
        const res = await api.fetchApi(DELETE_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload(files)),
        });
        if (!res.ok) {
            notify(t("deleteFailed"), { severity: "error" });
            return false;
        }
        // The batch reaches the Recycle Bin in one shell call, so the reply is
        // all-or-nothing; failures still carry a reason worth showing.
        const data = await res.json().catch(() => null);
        const failed = Array.isArray(data?.failed) ? data.failed : [];
        if (failed.length) {
            // A failed item is echoed back as {source, path, error}, not as the
            // manifest entry, so relPath() would print "undefined".
            const names = failed
                .map((f) => f.path || f.filename || "")
                .filter(Boolean);
            notify(t("deleteFailed"), {
                detail: names.join(" · "),
                severity: "error",
            });
        }
        return true;
    } catch {
        notify(t("deleteFailed"), { severity: "error" });
        return false;
    }
}

// ------------------------------------------------------------------ panel

// Last manifest, so switching tabs repaints instantly instead of flashing.
let cache = { at: 0, data: null };

function buildPanel(host, options = {}) {
    const mediaMode = options.mode === "media";
    ensureStyle();
    host.classList.add("xog");
    host.classList.toggle("xog-media", mediaMode);

    /* Native SidebarTabTemplate puts the TabList and MediaAssetFilterBar in
       the #header slot (outside the scrolling body). The canvas shell passes
       that slot in; a standalone mount falls back to a local header block. */
    const headerHost = options.headerSlot || document.createElement("div");
    if (!options.headerSlot) {
        headerHost.className = "xog-header xog-header-inline";
        host.appendChild(headerHost);
    } else {
        headerHost.classList.add("xog-header");
    }
    headerHost.innerHTML = `
        <div class="xog-srctabs-row overflow-x-auto px-4 pt-2 pb-px">
            <div class="xog-srctabs ${NATIVE_TAB_LIST}" role="tablist"></div>
        </div>
        <div class="xog-searchrow ${NATIVE_FILTER_ROW}">
            <div class="xog-searchcell ${NATIVE_FILTER_SEARCH}">
                <div class="xog-searchbox ${NATIVE_SEARCH_ANCHOR}">
                    <input class="xog-search ${NATIVE_SEARCH_INPUT}" type="text" role="combobox" aria-expanded="false" autocomplete="off" spellcheck="false" />
                    <button class="xog-btn xog-search-clear ${NATIVE_BTN_CLEAR}" type="button" hidden></button>
                </div>
            </div>
            <div class="xog-viewactions ${NATIVE_FILTER_ACTIONS}">
                <div class="xog-viewwrap relative inline-flex items-center">
                    <button class="xog-btn xog-viewbtn ${NATIVE_BTN_SECONDARY_ICON}" type="button" aria-haspopup="dialog" aria-expanded="false"></button>
                    <div class="xog-menu ${NATIVE_POPOVER_CONTENT}" hidden></div>
                </div>
            </div>
        </div>
        <div class="xog-kinds-row flex flex-wrap items-center gap-1.5 px-4 pb-2">
            <div class="xog-kinds flex flex-wrap items-center gap-1.5" role="group"></div>
        </div>`;

    /* Body: native tabpanel wrapper > empty/skeleton OR stage > VirtualGrid
       scroller. The sidebar body is the flex host, so the scroller owns the
       vertical scrollbar exactly like the native Assets tab. */
    host.insertAdjacentHTML(
        "beforeend",
        `
        <div class="xog-view size-full">
            <div class="xog-skeleton grid gap-2 p-2" hidden></div>
            <div class="xog-empty-wrap" hidden></div>
            <div class="xog-stage relative size-full py-2">
                <div class="xog-scroller flex h-full flex-col">
                    <div class="xog-scroll h-full scrollbar-thin scrollbar-thumb-(--muted) scrollbar-track-transparent scrollbar-gutter-stable overflow-y-auto [overflow-anchor:none]">
                        <div class="xog-grid"></div>
                        <div class="xog-sentinel"></div>
                    </div>
                </div>
            </div>
        </div>`
    );

    const search = headerHost.querySelector(".xog-search");
    search.placeholder = t("search");
    search.setAttribute("aria-label", t("search"));
    // Native SearchInput mounts the icon <i> itself as the absolutely
    // positioned flex child. Do not wrap it in a positioned <span>: the
    // inline icon then sits on a line box baseline and drops ~2px below the
    // optical centre.
    search.insertAdjacentElement(
        "beforebegin",
        svgIcon("search", NATIVE_SEARCH_ICON + " xog-search-icon")
    );
    const searchClear = headerHost.querySelector(".xog-search-clear");
    searchClear.setAttribute("aria-label", t("clear"));
    searchClear.appendChild(svgIcon("x", "size-4"));

    // BaseWorkflowsSidebarTab's header refresh button: muted-textonly icon
    // button in SidebarTabTemplate's tool-buttons slot (immediately left of
    // the close X), spinning + disabled while the manifest reloads.
    let refreshBtn = null;
    if (options.toolSlot) {
        refreshBtn = document.createElement("button");
        refreshBtn.type = "button";
        refreshBtn.className = "xog-btn xog-refresh " + NATIVE_BTN_MUTED_ICON;
        refreshBtn.setAttribute("data-variant", "muted-textonly");
        refreshBtn.setAttribute("data-testid", "assets-refresh-button");
        refreshBtn.setAttribute("aria-label", t("refresh"));
        bindTip(refreshBtn, () => t("refresh"), "bottom");
        refreshBtn.appendChild(svgIcon("refresh", "size-4"));
        refreshBtn.addEventListener("click", () => {
            if (loading) return;
            cache = { at: 0, data: null };
            void load();
        });
        options.toolSlot.hidden = false;
        options.toolSlot.replaceChildren(refreshBtn);
    }

    // Output / input switch, the same pair the native panel puts above its
    // filter bar (sideToolbar.labels.generated / imported).
    const srcTabs = headerHost.querySelector(".xog-srctabs");
    let folderBtn = null;
    let folderLabel = null;
    if (mediaMode) {
        // Same pill row as output/input, but one chip: the chosen save folder.
        // It is deliberately not a source tab (no dataset.source), so the
        // generic tab switch below never mistakes it for "output".
        folderBtn = document.createElement("button");
        folderBtn.type = "button";
        folderBtn.className = "xog-srctab xog-media-path " + NATIVE_TAB_BASE + " " + NATIVE_TAB_ON;
        folderBtn.dataset.active = "true";
        folderLabel = document.createElement("span");
        folderLabel.className = "xog-media-label";
        folderLabel.textContent = t("chooseMediaFolder");
        folderBtn.appendChild(folderLabel);
        bindTip(folderBtn, () => t("mediaFolder"));
        srcTabs.replaceChildren(folderBtn);
    } else {
        const sources = [
            { source: "output", label: "tabOutput" },
            { source: "input", label: "tabInput" },
        ];
        srcTabs.replaceChildren(
            ...sources.map((item) => {
                const btn = document.createElement("button");
                btn.type = "button";
                const active = item.source === "output";
                btn.id = "tab-" + item.source;
                btn.className = "xog-srctab " + NATIVE_TAB_BASE + " " + (active ? NATIVE_TAB_ON : NATIVE_TAB_OFF);
                btn.setAttribute("role", "tab");
                btn.setAttribute("aria-controls", "tabpanel-" + item.source);
                btn.setAttribute("aria-selected", String(active));
                btn.setAttribute("data-state", active ? "active" : "inactive");
                btn.tabIndex = active ? 0 : -1;
                btn.dataset.source = item.source;
                btn.dataset.active = String(active);
                btn.textContent = t(item.label);
                return btn;
            })
        );
    }
    // Tab.vue keyboard navigation inside TabList.
    srcTabs.addEventListener("keydown", (ev) => {
        const tabs = [...srcTabs.querySelectorAll('[role="tab"]')];
        if (!tabs.length) return;
        const current = tabs.indexOf(document.activeElement);
        let target = -1;
        if (ev.key === "ArrowRight" || ev.key === "ArrowDown") target = (current + 1) % tabs.length;
        else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") target = (current - 1 + tabs.length) % tabs.length;
        else if (ev.key === "Home") target = 0;
        else if (ev.key === "End") target = tabs.length - 1;
        if (target !== -1) {
            ev.preventDefault();
            tabs[target].focus();
        }
    });

    // Kind filter chips. "other" collects every non-media kind (text, 3D,
    // unknown) so nothing in the manifest is unreachable. Styled as the same
    // Tab.vue pills the output/input tabs use.
    const KINDS = ["all", "image", "video", "audio", "other"];
    let kindFilter = "all";
    const kindHost = headerHost.querySelector(".xog-kinds");
    kindHost.setAttribute("aria-label", t("kinds"));
    const paintKinds = () => {
        for (const chip of kindHost.children) {
            const on = chip.dataset.kind === kindFilter;
            chip.className = "xog-chip " + NATIVE_TAB_BASE + " " + (on ? NATIVE_TAB_ON : NATIVE_TAB_OFF);
            chip.dataset.active = String(on);
            chip.setAttribute("aria-pressed", String(on));
        }
    };
    kindHost.replaceChildren(
        ...KINDS.map((kind) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "xog-chip " + NATIVE_TAB_BASE + " " + (kind === kindFilter ? NATIVE_TAB_ON : NATIVE_TAB_OFF);
            btn.dataset.kind = kind;
            btn.textContent = t(kind);
            return btn;
        })
    );
    paintKinds();
    kindHost.addEventListener("click", (ev) => {
        const btn = ev.target.closest(".xog-chip");
        if (!btn) return;
        kindFilter = btn.dataset.kind || "all";
        paintKinds();
        applyFilter();
    });

    // View switcher — same trigger (lucide settings-2) and entries as the
    // native MediaAssetSettingsButton / MediaAssetSettingsMenu.
    const viewBtn = headerHost.querySelector(".xog-viewbtn");
    bindTip(viewBtn, () => t("viewMenu"));
    viewBtn.setAttribute("aria-label", t("viewMenu"));
    viewBtn.appendChild(svgIcon("settings", "size-4"));

    const menu = headerHost.querySelector(".xog-menu");
    menu.replaceChildren(
        ...[
            { mode: "list", icon: "list", label: "viewList" },
            { mode: "grid-small", icon: "gridSmall", label: "viewGridSmall" },
            { mode: "grid", icon: "gridLarge", label: "viewGridLarge" },
        ].map((item) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "xog-menu-item " + NATIVE_VIEW_ITEM;
            btn.dataset.mode = item.mode;
            const label = document.createElement("span");
            label.className = "flex items-center gap-2";
            label.appendChild(svgIcon(item.icon));
            const text = document.createElement("span");
            text.textContent = t(item.label);
            label.appendChild(text);
            const check = svgIcon(
                "check",
                "xog-menu-check ml-auto" + (item.mode === getViewMode() ? "" : " opacity-0")
            );
            btn.append(label, check);
            btn.addEventListener("click", () => {
                applyView(item.mode);
                closeViewMenu();
            });
            return btn;
        })
    );
    // Popover.vue renders a PopoverArrow at the content's top edge, centred on
    // the settings trigger. Match it with the native SVG/class so the arrow
    // inherits bg-background + stroke-border/50 from the host theme.
    const menuArrow = document.createElement("span");
    menuArrow.className = "xog-menu-arrow";
    menuArrow.innerHTML = NATIVE_POPOVER_ARROW_SVG;
    menu.appendChild(menuArrow);

    function openViewMenu() {
        menu.hidden = false;
        viewBtn.setAttribute("aria-expanded", "true");
    }

    function closeViewMenu() {
        menu.hidden = true;
        viewBtn.setAttribute("aria-expanded", "false");
    }

    viewBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (menu.hidden) openViewMenu();
        else closeViewMenu();
    });

    const grid = host.querySelector(".xog-grid");
    const skeleton = host.querySelector(".xog-skeleton");
    const emptyWrap = host.querySelector(".xog-empty-wrap");
    const stage = host.querySelector(".xog-stage");
    const sentinel = host.querySelector(".xog-sentinel");

    /* Native MediaAssetSelectionBar lives in SidebarTabTemplate's #footer
       slot. The floating bar is absolutely positioned against its zero-height
       relative wrapper, so it needs no fixed-position tracking. */
    const selOuter = document.createElement("div");
    selOuter.className = NATIVE_SEL_ROOT;
    selOuter.hidden = true;
    selOuter.innerHTML = `
        <div data-testid="assets-selection-bar" class="${NATIVE_SELBAR}">
            <button class="xog-selbtn xog-sel-clear ${NATIVE_BTN_INVERTED_LG}" type="button" data-testid="assets-deselect-selected"></button>
            <span class="xog-selcount ${NATIVE_SELCOUNT}"></span>
            <div class="xog-selright ${NATIVE_SELRIGHT}">
                <button class="xog-selbtn xog-sel-download ${NATIVE_BTN_INVERTED_LG}" type="button" data-testid="assets-download-selected"></button>
                <span class="xog-seldiv ${NATIVE_SELDIV}" aria-hidden="true"></span>
                <button class="xog-selbtn xog-sel-delete ${NATIVE_BTN_INVERTED_LG}" type="button" data-testid="assets-delete-selected"></button>
            </div>
        </div>`;
    if (options.footerSlot) {
        options.footerSlot.classList.add("xog-footer");
        options.footerSlot.replaceChildren(selOuter);
    } else {
        document.body.appendChild(selOuter);
        selOuter.classList.add("xog-selbar-fixed");
    }
    const selCount = selOuter.querySelector(".xog-selcount");
    /* The bar is inverted (white bg-foreground / dark text-background). This
       span carries no colour class, so it inherited the panel's light --xog-fg
       fallback and read as near-white on the white bar. Pin the inverted ink
       inline so it is dark on the bar regardless of cached CSS or tokens. */
    selCount.style.color = "var(--background, #171718)";
    const selClear = selOuter.querySelector(".xog-sel-clear");
    const selDownload = selOuter.querySelector(".xog-sel-download");
    const selDelete = selOuter.querySelector(".xog-sel-delete");

    // The bar floats on the panel footer; lift its tooltips clear of the bar's
    // top edge and pin the side to top so they never flip below the bar.
    for (const b of [selClear, selDownload, selDelete]) b.dataset.tipOffset = "12";
    bindTip(selClear, () => t("deselectAll"), "top");
    selClear.setAttribute("aria-label", t("deselectAll"));
    selClear.replaceChildren(svgIcon("x", "size-4"));
    bindTip(selDownload, () => t("download"), "top");
    selDownload.setAttribute("aria-label", t("download"));
    selDownload.replaceChildren(svgIcon("download", "size-4"));
    bindTip(selDelete, () => t("delete"), "top");
    selDelete.setAttribute("aria-label", t("delete"));
    selDelete.replaceChildren(svgIcon("trash", "size-4"));

    const state = {
        files: [],
        source: mediaMode ? "media" : "output",
        query: "",
        matched: [],
        shown: 0,
    };
    let mediaFolder = "";
    let loading = false;
    const setLoading = (busy) => {
        loading = busy;
        if (!refreshBtn) return;
        refreshBtn.disabled = busy;
        refreshBtn.setAttribute("aria-busy", String(busy));
        const icon = refreshBtn.querySelector("i");
        if (icon) icon.classList.toggle("animate-spin", busy);
    };
    // Natural image dimensions keyed by asset id (MediaAssetCard image-loaded).
    const dimensions = new Map();

    // ---- selection (useAssetSelection.ts)

    const selection = new Set();
    let anchorIndex = -1;
    let anchorIdValue = null;

    function listForSelection() {
        return state.matched;
    }

    function setAnchor(index, id) {
        anchorIndex = index;
        anchorIdValue = id;
    }

    function syncAnchorFromSelection() {
        const list = listForSelection();
        if (!selection.size) {
            setAnchor(-1, null);
            return;
        }
        for (let i = list.length - 1; i >= 0; i -= 1) {
            if (selection.has(list[i].id)) {
                setAnchor(i, list[i].id);
                return;
            }
        }
        setAnchor(-1, null);
    }

    // Recompute the native class set for a grid card / list row from its
    // selection state. Grid cards use the ring-3 grey selected frame and the
    // hover:bg-accent/20 idle state; list rows use bg-accent + ring-1. Kept in
    // one place so paintSelection and view switches cannot disagree.
    function paintCardClasses(card, on) {
        card.dataset.selected = String(on);
        const isList = grid.dataset.view === "list";
        if (isList) {
            card.className =
                "xog-row " + NATIVE_LIST_ITEM + " " + NATIVE_ROW_BASE + (on ? " " + NATIVE_ROW_SELECTED : "");
            return;
        }
        card.className =
            "xog-card " + NATIVE_CARD_BASE + " " + (on ? NATIVE_CARD_SELECTED : NATIVE_CARD_IDLE);
        const check = card.querySelector(".xog-check");
        if (check) {
            check.className =
                "xog-check " +
                (on
                    ? NATIVE_BTN_OVERLAY_WHITE + " " + NATIVE_CARD_CHECK_WRAP
                    : NATIVE_BTN_OVERLAY_BASE + " " + NATIVE_CARD_CHECK_WRAP + " " + NATIVE_CARD_CHECK_OFF);
            check.setAttribute("aria-pressed", String(on));
            const icon = check.querySelector("i, svg");
            if (icon) icon.setAttribute("class", "icon-[lucide--check]" + (on ? "" : " opacity-0"));
        }
    }

    function paintSelection() {
        for (const card of grid.querySelectorAll(CARD_SELECTOR)) {
            const on = selection.has(card.dataset.assetId);
            paintCardClasses(card, on);
        }
        if (selection.size) {
            selOuter.hidden = false;
            selCount.textContent = fmtCount(t("selectedCount"), selection.size);
        } else {
            selOuter.hidden = true;
        }
    }

    function setSelection(ids) {
        selection.clear();
        for (const id of ids) selection.add(id);
        syncAnchorFromSelection();
        paintSelection();
    }

    function clearSelection() {
        if (!selection.size) return;
        selection.clear();
        setAnchor(-1, null);
        paintSelection();
    }

    function toggleSelection(id, index) {
        if (selection.has(id)) selection.delete(id);
        else selection.add(id);
        setAnchor(index, id);
        paintSelection();
    }

    function handleCardClick(file, index, ev) {
        const list = listForSelection();
        if (ev.shiftKey && anchorIndex >= 0) {
            const start = Math.min(anchorIndex, index);
            const end = Math.max(anchorIndex, index);
            // A shift range replaces the selection and leaves the anchor put.
            setSelection(list.slice(start, end + 1).map((f) => f.id));
            return;
        }
        if (ev.ctrlKey || ev.metaKey) {
            toggleSelection(file.id, index);
            return;
        }
        // Clicking the only selected asset does not clear the selection.
        if (selection.has(file.id) && selection.size === 1) return;
        setSelection([file.id]);
        setAnchor(index, file.id);
    }

    function selectedFiles() {
        return state.matched.filter((file) => selection.has(file.id));
    }

    // ---- context menu (AssetsSidebarTab.handleAssetContextMenu)

    let ctxMenu = null;

    function ensureCtxMenu() {
        if (ctxMenu) return ctxMenu;
        const el = document.createElement("div");
        // Layer-external context menu: native surface classes + a high z-index
        // hook (the canvas root stacks at 20000, native z-overlay is far lower).
        el.className = "xog-ctx " + NATIVE_MENU_CONTENT;
        el.hidden = true;
        document.body.appendChild(el);
        ctxMenu = el;

        const close = () => {
            el.hidden = true;
        };
        const onDown = (ev) => {
            if (el.hidden) return;
            if (el.contains(ev.target)) return;
            close();
        };
        const onKey = (ev) => {
            if (ev.key === "Escape" && !el.hidden) close();
        };
        // Native dismisses the overlay on scroll too.
        const onScroll = () => {
            if (!el.hidden) close();
        };
        document.addEventListener("pointerdown", onDown, true);
        document.addEventListener("keydown", onKey, true);
        window.addEventListener("scroll", onScroll, true);
        return el;
    }

    function menuItem({ icon, label, disabled, onClick }) {
        if (label === "-") {
            const sep = document.createElement("div");
            sep.className = "xog-ctx-sep " + NATIVE_MENU_SEP;
            return sep;
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "xog-ctx-item " + NATIVE_MENU_ITEM;
        if (disabled) btn.disabled = true;
        if (icon) btn.appendChild(svgIcon(icon));
        const text = document.createElement("span");
        text.textContent = label;
        btn.appendChild(text);
        btn.addEventListener("click", () => {
            ctxMenu.hidden = true;
            onClick?.();
        });
        return btn;
    }

    // Canvas adaptation of the native "insert as node" action: create the
    // matching canvas media node via the canvas API (same asset contract the
    // drag-and-drop path uses).
    function canInsertAsNode(file) {
        const api = window.InfCanvas?.api;
        const type = window.InfCanvas?.TYPE_BY_KIND?.[file.kind];
        return !!(type && typeof api?.addNodeByType === "function");
    }

    function insertAssetNode(file) {
        const api = window.InfCanvas?.api;
        const type = window.InfCanvas?.TYPE_BY_KIND?.[file.kind];
        if (!api?.addNodeByType || !type) return;
        api.addNodeByType(type, null, toCanvasAsset(file), null);
    }

    function openContextMenu(event, file) {
        const el = ensureCtxMenu();
        const chosen = selection.size > 1 && selection.has(file.id)
            ? selectedFiles()
            : [file];
        const isBulk = chosen.length > 1;
        const kind = file.kind || "other";
        const canInspect = kind !== "other";
        const canInsert = canInsertAsNode(file);

        const items = [];
        if (isBulk) {
            items.push(menuItem({ label: t("multipleSelected"), disabled: true }));
            if (chosen.some(canInsertAsNode)) {
                items.push(
                    menuItem({
                        icon: "insertNode",
                        label: t("insertAll"),
                        onClick: () => {
                            for (const f of chosen) insertAssetNode(f);
                            clearSelection();
                        },
                    })
                );
            }
            items.push(
                menuItem({
                    icon: "download",
                    label: t("downloadAll"),
                    onClick: () => {
                        triggerDownload(chosen);
                        clearSelection();
                    },
                })
            );
            items.push(
                menuItem({
                    icon: "trash",
                    label: t("deleteAll"),
                    onClick: async () => {
                        const ids = new Set(chosen.map((f) => f.id));
                        const done = await deleteFiles(chosen);
                        if (done) {
                            clearSelection();
                            state.files = state.files.filter((f) => !ids.has(f.id));
                            await load();
                        }
                    },
                })
            );
        } else {
            if (canInspect) {
                items.push(
                    menuItem({
                        icon: "zoomIn",
                        label: t("inspect"),
                        onClick: () => ensureLightbox().open(file, state.matched),
                    })
                );
            }
            if (canInsert) {
                items.push(
                    menuItem({
                        icon: "insertNode",
                        label: t("insertAsNode"),
                        onClick: () => insertAssetNode(file),
                    })
                );
            }
            items.push(
                menuItem({
                    icon: "download",
                    label: t("download"),
                    onClick: () => triggerDownload([file]),
                })
            );
            items.push(
                menuItem({
                    icon: "trash",
                    label: t("delete"),
                    onClick: async () => {
                        const done = await deleteFiles([file]);
                        if (done) await load();
                    },
                })
            );
        }

        el.replaceChildren(...items);
        el.hidden = false;

        // The native menu opens at the pointer (contextMenuRef.show(event));
        // clamp so it never hangs off the viewport.
        const rect = el.getBoundingClientRect();
        const x = Math.min(event.clientX, Math.max(0, window.innerWidth - rect.width - 8));
        const y = Math.min(event.clientY, Math.max(0, window.innerHeight - rect.height - 8));
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
    }

    // ---- marquee (useAssetGridSelection.ts + marqueeSelectionUtil.ts)

    const marquee = document.createElement("div");
    marquee.className = "xog-marquee";
    marquee.hidden = true;
    document.body.appendChild(marquee);

    let drag = null;
    let suppressNextClick = false;
    let suppressTimer = null;
    let pointerX = 0;
    let pointerY = 0;
    let hasPointerSample = false;

    function normaliseRect(startX, startY, endX, endY) {
        return {
            left: Math.min(startX, endX),
            top: Math.min(startY, endY),
            right: Math.max(startX, endX),
            bottom: Math.max(startY, endY),
        };
    }

    function clipRect(rect, bounds) {
        return {
            left: Math.max(rect.left, bounds.left),
            top: Math.max(rect.top, bounds.top),
            right: Math.min(rect.right, bounds.right),
            bottom: Math.min(rect.bottom, bounds.bottom),
        };
    }

    function rectsIntersect(a, b) {
        return !(
            a.right < b.left ||
            a.left > b.right ||
            a.bottom < b.top ||
            a.top > b.bottom
        );
    }

    function collectCards() {
        return [...grid.querySelectorAll(CARD_SELECTOR)].flatMap((el) => {
            const id = el.dataset.assetId;
            return id ? [{ id, rect: el.getBoundingClientRect() }] : [];
        });
    }

    function applyMarquee(clientX, clientY) {
        if (!drag) return;
        const rect = clipRect(
            normaliseRect(drag.startX, drag.startY, clientX, clientY),
            drag.bounds
        );
        marquee.hidden = false;
        marquee.style.left = `${rect.left}px`;
        marquee.style.top = `${rect.top}px`;
        marquee.style.width = `${Math.max(0, rect.right - rect.left)}px`;
        marquee.style.height = `${Math.max(0, rect.bottom - rect.top)}px`;

        const hits = new Set(drag.baseIds);
        for (const card of drag.cards) {
            if (!rectsIntersect(card.rect, rect)) continue;
            if (drag.subtract) hits.delete(card.id);
            else hits.add(card.id);
        }
        setSelection([...hits]);
    }

    function onPointerMove(ev) {
        pointerX = ev.clientX;
        pointerY = ev.clientY;
        hasPointerSample = true;
        if (!drag) return;
        if (
            !drag.active &&
            Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) <
                DRAG_THRESHOLD_PX
        ) {
            return;
        }
        if (!drag.active) {
            drag.active = true;
            drag.cards = collectCards();
            drag.bounds = host.getBoundingClientRect();
            try {
                host.setPointerCapture(drag.pointerId);
            } catch {
                /* stale pointer id — window listeners still end the drag */
            }
        }
        applyMarquee(ev.clientX, ev.clientY);
    }

    function endDrag() {
        if (!drag) return;
        const wasActive = drag.active;
        drag = null;
        marquee.hidden = true;
        if (wasActive) {
            // Swallow the click the drag ends with, or it would collapse the
            // selection we just made.
            suppressNextClick = true;
            if (suppressTimer) clearTimeout(suppressTimer);
            suppressTimer = setTimeout(() => {
                suppressNextClick = false;
                suppressTimer = null;
            }, 0);
        }
    }

    function onPointerDown(ev) {
        if (ev.button !== 0 || drag) return;
        // useAssetGridSelection is disabled in list view (isEnabled: !isListView).
        if (grid.dataset.view === "list") return;
        if (!grid.querySelector(CARD_SELECTOR)) return;
        const target = ev.target;
        if (!(target instanceof HTMLElement)) return;
        if (target.closest(INTERACTIVE_SELECTOR)) return;
        // Pressing on a card starts a marquee only with a modifier held.
        if (target.closest(CARD_SELECTOR) && !ev.ctrlKey && !ev.metaKey) return;

        drag = {
            startX: ev.clientX,
            startY: ev.clientY,
            pointerId: ev.pointerId,
            baseIds: ev.shiftKey || ev.ctrlKey || ev.metaKey ? [...selection] : [],
            subtract: (ev.ctrlKey || ev.metaKey) && ev.shiftKey,
            active: false,
            cards: [],
            bounds: null,
        };
        if (suppressTimer) clearTimeout(suppressTimer);
        suppressNextClick = false;
    }

    function onClickCapture(ev) {
        if (!suppressNextClick) return;
        suppressNextClick = false;
        if (suppressTimer) clearTimeout(suppressTimer);
        ev.stopImmediatePropagation();
        ev.preventDefault();
    }

    function onDragStart(ev) {
        if (drag) ev.preventDefault();
    }

    function onSelectStart(ev) {
        if (!drag) return;
        if (ev.target instanceof Node && host.contains(ev.target)) {
            ev.preventDefault();
        }
    }

    function isTextEntryTarget(el) {
        return (
            el instanceof HTMLInputElement ||
            el instanceof HTMLTextAreaElement ||
            (el instanceof HTMLElement && el.isContentEditable)
        );
    }

    function pointerInsidePanel() {
        if (!hasPointerSample) return false;
        const { left, top, right, bottom } = host.getBoundingClientRect();
        return (
            pointerX >= left &&
            pointerX <= right &&
            pointerY >= top &&
            pointerY <= bottom
        );
    }

    function onKeydown(ev) {
        if (!(ev.ctrlKey || ev.metaKey) || (ev.key !== "a" && ev.key !== "A")) return;
        if (!pointerInsidePanel()) return;
        if (isTextEntryTarget(document.activeElement)) return;
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        const list = listForSelection();
        setSelection(list.map((f) => f.id));
    }

    host.addEventListener("pointerdown", onPointerDown);
    host.addEventListener("dragstart", onDragStart, true);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("click", onClickCapture, true);
    window.addEventListener("keydown", onKeydown, true);
    window.addEventListener("selectstart", onSelectStart, true);

    // ---- rendering

    // Column tracks come from the frontend's own getMediaAssetGridColumns().
    function applyView(mode) {
        grid.dataset.view = mode;
        grid.style.display = "grid";
        grid.style.gridTemplateColumns =
            mode === "list" ? "minmax(0, 1fr)" : gridColumns(mode);
        grid.style.padding = "0 0.5rem";
        grid.style.gap = "0.5rem";
        for (const btn of menu.querySelectorAll(".xog-menu-item")) {
            const active = btn.dataset.mode === mode;
            btn.dataset.active = String(active);
            const check = btn.querySelector(".xog-menu-check");
            if (check) check.classList.toggle("opacity-0", !active);
        }
        /* Gallery view mode is a canvas parameter: per-user prefs.json. */
        window.InfCanvas?.prefs?.set(VIEW_KEY, mode);
        if (mode !== "list") {
            endDrag();
            marquee.hidden = true;
        }
        // A different view changes the item DOM (MediaAssetCard / AssetsListItem),
        // so rebuild what is currently rendered for the new mode.
        state.shown = 0;
        grid.replaceChildren();
        renderNext();
        fillViewport();
        paintSelection();
    }

    // Native Skeleton.vue grid shown while the first load is in flight.
    function buildSkeleton() {
        skeleton.replaceChildren();
        skeleton.style.gridTemplateColumns = gridColumns(
            grid.dataset.view === "grid" ? "grid" : "grid-small"
        );
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 6; i += 1) {
            const cell = document.createElement("div");
            cell.className = "flex flex-col gap-2 p-2";
            const plate = document.createElement("div");
            plate.className = "aspect-square w-full rounded-lg " + NATIVE_SKELETON;
            const lines = document.createElement("div");
            lines.className = "flex flex-col gap-1";
            const l1 = document.createElement("div");
            l1.className = "h-4 w-3/4 " + NATIVE_SKELETON;
            const l2 = document.createElement("div");
            l2.className = "h-3 w-1/2 " + NATIVE_SKELETON;
            lines.append(l1, l2);
            cell.append(plate, lines);
            frag.appendChild(cell);
        }
        skeleton.appendChild(frag);
    }

    function setBodyMode(mode) {
        skeleton.hidden = mode !== "skeleton";
        emptyWrap.hidden = mode !== "empty";
        stage.hidden = mode !== "grid";
    }

    // Mirrors the native Assets panel empty state: NoResultsPlaceholder
    // (info glyph + heading; message only when supplied).
    function showEmpty(title, message) {
        emptyWrap.replaceChildren();
        const box = document.createElement("div");
        box.className = "xog-empty " + NATIVE_EMPTY_ROOT;
        const inner = document.createElement("div");
        inner.className = NATIVE_EMPTY_INNER;
        const icon = document.createElement("i");
        icon.className = "icon-[lucide--info] " + NATIVE_EMPTY_ICON;
        const heading = document.createElement("h3");
        heading.className = NATIVE_EMPTY_TITLE;
        heading.textContent = title;
        inner.append(icon, heading);
        if (message) {
            const p = document.createElement("p");
            p.className = NATIVE_EMPTY_MESSAGE;
            p.textContent = message;
            inner.appendChild(p);
        }
        box.appendChild(inner);
        emptyWrap.appendChild(box);
        setBodyMode("empty");
    }

    // Heavy per-tile work — decoding an audio waveform, reading a text snippet —
    // waits until the tile is actually on screen. A 500-file grid must not fire
    // 500 downloads the moment it paints.
    const lazy = (() => {
        const jobs = new WeakMap();
        const io = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    io.unobserve(entry.target);
                    const job = jobs.get(entry.target);
                    jobs.delete(entry.target);
                    job?.();
                }
            },
            { root: null, rootMargin: "200px" }
        );
        return {
            run(el, job) {
                jobs.set(el, job);
                io.observe(el);
            },
            stop() {
                io.disconnect();
            },
        };
    })();

    const FACE_ICON = {
        image: "image",
        video: "video",
        audio: "music",
        "3d": "box",
        text: "text",
        other: "checkCheck",
    };

    function fileTitle(file) {
        return getFilenameDetails(displayName(file)).filename;
    }

    // MediaAssetCard.vue metaInfo: FORMAT + (image dimensions | media size).
    function metaInfo(file) {
        const parts = [];
        const format = formatLabel(file);
        if (format) parts.push(format);
        const kind = kindKey(file);
        if (kind === "image") {
            const dims = dimensions.get(file.id);
            if (dims && dims.width && dims.height) parts.push(`${dims.width}x${dims.height}`);
        } else if (file.size && ["video", "audio", "3D"].includes(kind)) {
            parts.push(fmtSize(file.size));
        }
        return parts.join(" ");
    }

    function addPreviewImage(root, file) {
        const img = document.createElement("img");
        img.loading = "lazy";
        img.decoding = "async";
        img.alt = displayName(file);
        // Native MediaImageTop ships :draggable="false" — an image that is its
        // own drag source overwrites text/uri-list with the thumbnail URL.
        img.draggable = false;
        img.className = "xog-preview-img " + NATIVE_PREVIEW_IMG;
        img.src = fileUrl(file, true);
        root.appendChild(img);
        return img;
    }

    function makeFailedImage() {
        const fail = document.createElement("div");
        fail.className = NATIVE_IMAGE_FAILED;
        const icon = document.createElement("i");
        icon.className = "icon-[lucide--image] size-7.5 text-muted-foreground";
        fail.appendChild(icon);
        return fail;
    }

    function addVideoOverlay(root, size) {
        // VideoPlayOverlay.vue
        const overlay = document.createElement("div");
        overlay.className = NATIVE_PLAY_OVERLAY;
        const center = document.createElement("div");
        center.className = NATIVE_PLAY_CENTER;
        center.appendChild(svgIcon("play", size + " text-white"));
        root.append(overlay, center);
    }

    function makeAudioThumb(file) {
        const root = document.createElement("div");
        root.className = "xog-preview " + NATIVE_PREVIEW_PLAIN;
        const face = document.createElement("div");
        face.className = "xog-fill " + NATIVE_AUDIO_FACE;
        face.appendChild(svgIcon("music", "text-3xl text-foreground"));
        const label = document.createElement("span");
        label.textContent = t("audioFace");
        face.appendChild(label);
        root.appendChild(face);

        // MediaAudioTop.vue: absolute bottom-0 left-0 w-full p-2 > player.
        const wave = document.createElement("div");
        wave.className = "xog-wave absolute bottom-0 left-0 w-full p-2";
        const player = document.createElement("div");
        player.className = NATIVE_AUDIO_PLAYER;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = NATIVE_AUDIO_BTN;
        bindTip(btn, () => t("play"));
        btn.setAttribute("aria-label", t("play"));
        btn.appendChild(svgIcon("play", "ml-0.5 size-3 text-foreground"));

        const bars = document.createElement("div");
        bars.className = NATIVE_AUDIO_WAVE;
        bars.style.height = "32px";
        const barList = [];
        for (let i = 0; i < 40; i += 1) {
            const bar = document.createElement("div");
            // generatePlaceholderBars() in useWaveAudioPlayer.ts: 10–70%.
            bar.className = NATIVE_AUDIO_BAR;
            bar.style.height = (Math.random() * 60 + 10) + "%";
            bars.appendChild(bar);
            barList.push(bar);
        }

        const time = document.createElement("span");
        time.className = NATIVE_AUDIO_TIME;
        time.textContent = "0:00 / 0:00";

        const audio = document.createElement("audio");
        audio.preload = "metadata";
        audio.className = "hidden";
        audio.src = fileUrl(file, false);

        let decoded = false;
        const paint = () => {
            const dur = audio.duration;
            const played =
                dur > 0 ? Math.floor((audio.currentTime / dur) * barList.length) - 1 : -1;
            barList.forEach((bar, i) => {
                if (decoded) bar.className = i <= played ? NATIVE_AUDIO_BAR_PLAYED : NATIVE_AUDIO_BAR_READY;
            });
            time.textContent = formatTime(audio.currentTime) + " / " + formatTime(audio.duration);
        };
        const setPlaying = (playing) => {
            btn.replaceChildren(svgIcon(playing ? "pause" : "play",
                (playing ? "" : "ml-0.5 ") + "size-3 text-foreground"));
            const label = t(playing ? "pause" : "play");
            bindTip(btn, () => label);
            btn.setAttribute("aria-label", label);
        };

        btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (audio.paused) void audio.play().catch(() => setPlaying(false));
            else audio.pause();
        });
        bars.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const rect = bars.getBoundingClientRect();
            if (!audio.duration || !rect.width) return;
            const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
            audio.currentTime = ratio * audio.duration;
            paint();
        });
        audio.addEventListener("play", () => setPlaying(true));
        audio.addEventListener("pause", () => setPlaying(false));
        audio.addEventListener("ended", () => setPlaying(false));
        audio.addEventListener("loadedmetadata", paint);
        audio.addEventListener("timeupdate", paint);

        // The transport lives inside the card, so its presses must not open the
        // lightbox.
        wave.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        wave.addEventListener("click", (ev) => ev.stopPropagation());
        player.append(btn, bars, time);
        wave.appendChild(player);
        root.appendChild(wave);
        root.appendChild(audio);

        lazy.run(root, async () => {
            await decodeWaveform(file, barList);
            decoded = true;
            paint();
        });
        return root;
    }

    // MediaTextTop.vue: a real snippet of the opening lines (first 1000 chars)
    // replaces the centred text glyph once loaded.
    function makeTextThumb(file) {
        const root = document.createElement("div");
        root.className = "xog-preview " + NATIVE_PREVIEW_PLAIN;
        const fill = document.createElement("div");
        fill.className = NATIVE_TEXT_FILL;
        const placeholder = document.createElement("div");
        placeholder.className = "flex size-full items-center justify-center";
        placeholder.appendChild(svgIcon("text", "text-3xl text-foreground"));
        fill.appendChild(placeholder);
        root.appendChild(fill);

        lazy.run(root, async () => {
            try {
                const res = await fetch(fileUrl(file, true), { credentials: "same-origin" });
                if (!res.ok) return;
                const text = (await res.text()).slice(0, 1000).trim();
                if (!text) return;
                const body = document.createElement("p");
                body.className = NATIVE_TEXT_BODY;
                body.textContent = text;
                fill.replaceChildren(body);
            } catch {
                /* keep the glyph */
            }
        });
        return root;
    }

    function make3DFace() {
        const root = document.createElement("div");
        root.className = "xog-preview " + NATIVE_PREVIEW_PLAIN;
        const face = document.createElement("div");
        face.className = NATIVE_FACE_3D;
        face.appendChild(svgIcon("box", "text-3xl text-muted-foreground"));
        const label = document.createElement("span");
        label.className = "text-sm text-foreground";
        label.textContent = t("threeDFace");
        face.appendChild(label);
        root.appendChild(face);
        return root;
    }

    function makeOtherFace() {
        const root = document.createElement("div");
        root.className = "xog-preview " + NATIVE_PREVIEW_PLAIN;
        const face = document.createElement("div");
        face.className = NATIVE_FACE_OTHER;
        face.appendChild(svgIcon("checkCheck", "text-3xl text-foreground"));
        root.appendChild(face);
        return root;
    }

    function makeGridThumb(file) {
        const thumb = document.createElement("div");
        thumb.className = "xog-thumb " + NATIVE_CARD_PREVIEW;
        thumb.dataset.kind = file.kind || "other";
        const kind = file.kind || "other";
        if (kind === "image") {
            const root = document.createElement("div");
            root.className = "xog-preview " + NATIVE_PREVIEW_IMAGE;
            const img = addPreviewImage(root, file);
            img.addEventListener("error", () => {
                root.replaceChildren(makeFailedImage());
            });
            thumb.appendChild(root);
        } else if (kind === "video") {
            const root = document.createElement("div");
            root.className = "xog-preview " + NATIVE_PREVIEW_VIDEO;
            addPreviewImage(root, file);
            addVideoOverlay(root, "size-6");
            thumb.appendChild(root);
        } else if (kind === "audio") {
            thumb.appendChild(makeAudioThumb(file));
        } else if (kind === "text") {
            thumb.appendChild(makeTextThumb(file));
        } else if (kind === "3d") {
            thumb.appendChild(make3DFace());
        } else {
            thumb.appendChild(makeOtherFace());
        }
        return thumb;
    }

    function wireImageDims(card, file, metaSpan) {
        const img = card.querySelector(".xog-preview-img");
        if (!img) return;
        const update = () => {
            if (!img.naturalWidth || !img.naturalHeight) return;
            dimensions.set(file.id, { width: img.naturalWidth, height: img.naturalHeight });
            metaSpan.textContent = metaInfo(file);
        };
        img.addEventListener("load", update);
        if (img.complete && img.naturalWidth) update();
    }

    function makeGridCard(file, index) {
        const card = document.createElement("div");
        card.className = "xog-card"; // native classes set via paintCardClasses
        card.dataset.assetId = file.id;
        card.dataset.selected = "false";
        // Drag a card onto the canvas to create a matching asset node. The
        // payload is the canvas shell's own contract (see toCanvasAsset), not
        // ComfyUI's main-UI asset-info one.
        card.draggable = true;
        card.addEventListener("dragstart", (ev) => {
            if (!ev.dataTransfer) return;
            ev.dataTransfer.setData(
                "application/x-infcanvas-asset",
                JSON.stringify(toCanvasAsset(file))
            );
            ev.dataTransfer.effectAllowed = "copy";
        });

        const thumb = makeGridThumb(file);
        const kind = file.kind || "other";

        // Selection circle, top-left inside the square preview (MediaAssetCard).
        const check = document.createElement("button");
        check.type = "button";
        check.className =
            "xog-check " + NATIVE_BTN_OVERLAY_BASE + " " + NATIVE_CARD_CHECK_WRAP + " " + NATIVE_CARD_CHECK_OFF;
        check.setAttribute("aria-label", displayName(file));
        check.setAttribute("aria-pressed", "false");
        check.appendChild(svgIcon("check"));
        check.addEventListener("click", (ev) => {
            ev.stopPropagation();
            toggleSelection(file.id, index);
        });
        thumb.appendChild(check);

        // Action buttons overlay (top-right): IconGroup(bg-white) > download +
        // ellipsis (more options opens the same ContextMenu as right-click).
        const actions = document.createElement("div");
        actions.className = "xog-actions " + NATIVE_CARD_ACTIONS_WRAP;
        const group = document.createElement("div");
        group.className = NATIVE_ICON_GROUP;
        const dl = document.createElement("button");
        dl.type = "button";
        dl.className = "xog-act " + NATIVE_BTN_OVERLAY_ON;
        dl.setAttribute("aria-label", t("download"));
        dl.appendChild(svgIcon("download"));
        dl.addEventListener("click", (ev) => {
            ev.stopPropagation();
            triggerDownload([file]);
        });
        const more = document.createElement("button");
        more.type = "button";
        more.className = "xog-act " + NATIVE_BTN_OVERLAY_ON;
        more.setAttribute("aria-label", t("moreOptions"));
        more.appendChild(svgIcon("ellipsis"));
        more.addEventListener("click", (ev) => {
            ev.stopPropagation();
            openContextMenu(ev, file);
        });
        group.append(dl, more);
        actions.appendChild(group);
        thumb.appendChild(actions);

        // Bottom info area: MediaTitle + native meta line; canvas keeps the
        // file timestamp as a right-aligned trailing slot.
        const bottom = document.createElement("div");
        bottom.className = NATIVE_CARD_BOTTOM;
        const row = document.createElement("div");
        row.className = "xog-card-row " + NATIVE_CARD_ROW;
        const info = document.createElement("div");
        info.className = "xog-meta " + NATIVE_CARD_INFO;
        const title = document.createElement("p");
        title.className = "xog-name " + NATIVE_CARD_TITLE;
        title.textContent = fileTitle(file);
        title.title = displayName(file);
        const metaRow = document.createElement("div");
        metaRow.className = "xog-sub " + NATIVE_CARD_META;
        const metaSpan = document.createElement("span");
        metaSpan.textContent = metaInfo(file);
        // Canvas extension: the file timestamp sits at the right end of the
        // meta line (native cards have no timestamp). Keeping it in this line
        // instead of a sibling column leaves the title its full card width.
        const time = document.createElement("span");
        time.className = "xog-time ml-auto shrink-0 " + NATIVE_CARD_TIME;
        time.textContent = fmtTime(file.mtime);
        metaRow.append(metaSpan, time);
        info.append(title, metaRow);
        row.append(info);
        bottom.appendChild(row);

        // Native card: the preview and info row select, dblclick inspects.
        thumb.addEventListener("click", (ev) => {
            ev.stopPropagation();
            handleCardClick(file, index, ev);
        });
        thumb.addEventListener("dblclick", (ev) => {
            ev.stopPropagation();
            if (kind === "image" || kind === "video") {
                ensureLightbox().open(file, state.matched);
            }
        });
        row.addEventListener("click", (ev) => {
            ev.stopPropagation();
            handleCardClick(file, index, ev);
        });
        card.addEventListener("click", (ev) => ev.stopPropagation());
        card.addEventListener("contextmenu", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            openContextMenu(ev, file);
        });

        card.append(thumb, bottom);
        if (kind === "image") wireImageDims(card, file, metaSpan);
        paintCardClasses(card, selection.has(file.id));
        return card;
    }

    // AssetsListItem.vue + AssetsListItemPreview.vue (list view).
    function makeListThumb(file) {
        const thumb = document.createElement("div");
        thumb.className = "xog-list-thumb " + NATIVE_LIST_THUMB;
        const kind = file.kind || "other";
        const previewable = kind === "image" || kind === "video";
        if (previewable) {
            const box = document.createElement("div");
            box.className = "xog-list-preview relative size-full";
            const img = document.createElement("img");
            img.loading = "lazy";
            img.decoding = "async";
            img.alt = displayName(file);
            img.draggable = false;
            img.className = "size-full object-cover";
            img.src = fileUrl(file, true);
            img.addEventListener("error", () => {
                img.remove();
                box.replaceChildren(listGlyph(kind));
            });
            box.appendChild(img);
            if (kind === "video") addVideoOverlay(box, "size-3");
            box.addEventListener("click", (ev) => {
                ev.stopPropagation();
                if (kind !== "other") ensureLightbox().open(file, state.matched);
            });
            thumb.appendChild(box);
        } else {
            const box = document.createElement("div");
            box.className = "flex size-full items-center justify-center";
            box.appendChild(listGlyph(kind));
            box.addEventListener("click", (ev) => {
                ev.stopPropagation();
                if (kind !== "other") ensureLightbox().open(file, state.matched);
            });
            thumb.appendChild(box);
        }
        return thumb;
    }

    function listGlyph(kind) {
        return svgIcon(FACE_ICON[kind] || "checkCheck", "text-muted-foreground");
    }

    function makeListRow(file, index) {
        const row = document.createElement("div");
        row.className = "xog-row";
        row.dataset.assetId = file.id;
        row.dataset.selected = "false";
        row.setAttribute("role", "button");
        row.tabIndex = 0;
        const primary = truncateFilename(displayName(file), 20);
        row.setAttribute("aria-label", primary);
        row.draggable = true;
        row.addEventListener("dragstart", (ev) => {
            if (!ev.dataTransfer) return;
            ev.dataTransfer.setData(
                "application/x-infcanvas-asset",
                JSON.stringify(toCanvasAsset(file))
            );
            ev.dataTransfer.effectAllowed = "copy";
        });

        const thumb = makeListThumb(file);
        const meta = document.createElement("div");
        meta.className = "xog-row-meta " + NATIVE_LIST_META;
        const titleWrap = document.createElement("div");
        titleWrap.className = NATIVE_LIST_TITLE_WRAP;
        const titleText = document.createElement("span");
        titleText.className = "xog-list-name " + NATIVE_LIST_TITLE_TEXT;
        titleText.textContent = primary;
        titleText.title = displayName(file);
        titleWrap.appendChild(titleText);
        const subWrap = document.createElement("div");
        subWrap.className = NATIVE_LIST_SUB_WRAP;
        const subText = document.createElement("span");
        subText.className = "xog-list-sub " + NATIVE_LIST_SUB_TEXT;
        const secondary = fmtSize(file.size);
        subText.textContent = secondary;
        subText.title = secondary;
        subWrap.appendChild(subText);
        meta.append(titleWrap, subWrap);

        const actions = document.createElement("div");
        actions.className =
            "xog-row-actions relative z-1 flex shrink-0 items-center gap-2 opacity-0 pointer-events-none transition-opacity";
        const more = document.createElement("button");
        more.type = "button";
        more.className = "xog-act " + NATIVE_BTN_SECONDARY_ICON;
        more.setAttribute("aria-label", t("moreOptions"));
        more.appendChild(svgIcon("ellipsis"));
        more.addEventListener("click", (ev) => {
            ev.stopPropagation();
            openContextMenu(ev, file);
        });
        actions.appendChild(more);

        const right = document.createElement("div");
        right.className = "relative z-1 flex shrink-0 items-center gap-2";
        const time = document.createElement("span");
        time.className = "xog-time " + NATIVE_CARD_TIME;
        time.textContent = fmtTime(file.mtime);
        right.append(actions, time);

        row.append(thumb, meta, right);
        row.addEventListener("click", (ev) => {
            ev.stopPropagation();
            handleCardClick(file, index, ev);
        });
        row.addEventListener("dblclick", (ev) => {
            ev.stopPropagation();
            if ((file.kind || "other") !== "other") {
                ensureLightbox().open(file, state.matched);
            }
        });
        row.addEventListener("contextmenu", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            openContextMenu(ev, file);
        });
        row.addEventListener("keydown", (ev) => {
            if (ev.key !== "Enter" && ev.key !== " ") return;
            ev.preventDefault();
            handleCardClick(file, index, ev);
        });

        paintCardClasses(row, selection.has(file.id));
        return row;
    }

    function makeItem(file, index) {
        return grid.dataset.view === "list" ? makeListRow(file, index) : makeGridCard(file, index);
    }

    function renderNext() {
        if (state.shown >= state.matched.length) return;
        const start = state.shown;
        const slice = state.matched.slice(start, start + BATCH);
        const frag = document.createDocumentFragment();
        // The card keeps its index in the current view: shift-range selection
        // works on those positions, not on render order.
        slice.forEach((file, i) => {
            const slot = document.createElement("div");
            slot.setAttribute("data-virtual-grid-item", "");
            const item = makeItem(file, start + i);
            if (grid.dataset.view === "list") {
                // AssetsSidebarListView wraps each list item in div.relative
                // for the deletion LoadingOverlay.
                const rel = document.createElement("div");
                rel.className = "relative";
                rel.appendChild(item);
                slot.appendChild(rel);
            } else {
                slot.appendChild(item);
            }
            frag.appendChild(slot);
        });
        grid.appendChild(frag);
        state.shown = start + slice.length;
    }

    // A tall sidebar can show more than one batch at once; the IntersectionObserver
    // only fires on transitions, so top up until the sentinel is safely below the
    // fold (or everything is rendered).
    function fillViewport() {
        if (stage.hidden) return;
        for (let guard = 0; guard < 40; guard += 1) {
            if (state.shown >= state.matched.length) break;
            if (sentinel.getBoundingClientRect().top > window.innerHeight + 300) break;
            renderNext();
        }
    }

    function applyFilter() {
        const q = state.query.trim().toLowerCase();
        const wantKind = kindFilter;
        state.matched = state.files.filter((file) => {
            if (file.source !== state.source) return false;
            if (wantKind !== "all") {
                const isMedia = file.kind === "image" || file.kind === "video" || file.kind === "audio";
                if (wantKind === "other") {
                    if (isMedia) return false;
                } else if (file.kind !== wantKind) {
                    return false;
                }
            }
            if (!q) return true;
            return `${file.subfolder || ""}/${file.filename}`.toLowerCase().includes(q);
        });
        state.shown = 0;
        grid.replaceChildren();

        // Selection is scoped to what this view can act on, like the native
        // reconcileSelection pass.
        const visible = new Set(state.matched.map((f) => f.id));
        for (const id of [...selection]) {
            if (!visible.has(id)) selection.delete(id);
        }
        syncAnchorFromSelection();

        if (loading && !state.files.length) {
            buildSkeleton();
            setBodyMode("skeleton");
            paintSelection();
            return;
        }
        if (state.matched.length === 0) {
            if (mediaMode && !mediaFolder) {
                showEmpty(t("mediaFolderNotSet"));
            } else if (state.files.length === 0) {
                showEmpty(t("empty"));
            } else {
                showEmpty(t("noMatch"));
            }
            paintSelection();
            return;
        }
        setBodyMode("grid");
        renderNext();
        fillViewport();
        paintSelection();
    }

    async function load() {
        setLoading(true);
        if (!state.files.length) {
            buildSkeleton();
            setBodyMode("skeleton");
        }
        try {
            const res = await api.fetchApi(LIST_URL, { cache: "no-store" });
            if (res.status === 401) {
                showEmpty(t("unauthorized"));
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            cache = { at: Date.now(), data };
            state.files = Array.isArray(data.files) ? data.files : [];
            applyFilter();
        } catch (err) {
            showEmpty(`${t("failed")}: ${err?.message || err}`);
        } finally {
            setLoading(false);
        }
    }

    // Infinite scroll: pull the next batch when the sentinel enters the viewport.
    const observer = new IntersectionObserver(
        (entries) => {
            if (!entries.some((e) => e.isIntersecting)) return;
            if (state.shown < state.matched.length) {
                renderNext();
                fillViewport();
            }
        },
        { root: null, rootMargin: "200px" }
    );
    observer.observe(sentinel);

    // Dismiss the view menu the way the native popover does: outside press, Esc,
    // or picking an entry.
    const onDocDown = (ev) => {
        if (menu.hidden) return;
        if (menu.contains(ev.target) || viewBtn.contains(ev.target)) return;
        closeViewMenu();
    };
    const onDocKey = (ev) => {
        if (ev.key === "Escape" && !menu.hidden) closeViewMenu();
    };
    document.addEventListener("pointerdown", onDocDown, true);
    document.addEventListener("keydown", onDocKey);

    // Clicking empty space inside the body clears the selection, the way the
    // native panel body handler does.
    stage.addEventListener("click", (ev) => {
        if (ev.target.closest(CARD_SELECTOR)) return;
        clearSelection();
    });

    const syncClear = () => {
        searchClear.hidden = !search.value;
    };
    searchClear.addEventListener("click", () => {
        search.value = "";
        state.query = "";
        syncClear();
        applyFilter();
        search.focus();
    });

    if (folderBtn) {
        const toast = (kind, message) => window.InfCanvas?.api?.toast?.(kind, message);
        let pickerBusy = false;
        const paintFolder = (folder) => {
            // The initial GET may resolve while the dialog is opening; never
            // let it overwrite the visible "opening…" feedback.
            if (pickerBusy) return;
            mediaFolder = folder || "";
            folderLabel.textContent = mediaFolder || t("chooseMediaFolder");
            bindTip(folderBtn, () => mediaFolder || t("mediaFolder"));
        };
        folderBtn.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            pickerBusy = true;
            folderBtn.disabled = true;
            folderLabel.textContent = t("mediaFolderOpening");
            try {
                const pickRes = await api.fetchApi(MEDIA_PICK_URL, { method: "POST" });
                if (!pickRes.ok) throw new Error(`HTTP ${pickRes.status}`);
                const picked = (await pickRes.json()).folder || "";
                if (!picked) return; // native dialog cancelled: leave everything alone
                const saveRes = await api.fetchApi(MEDIA_FOLDER_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ folder: picked }),
                });
                if (!saveRes.ok) {
                    const body = await saveRes.json().catch(() => ({}));
                    throw new Error(body.error || `HTTP ${saveRes.status}`);
                }
                const saved = (await saveRes.json()).folder || picked;
                mediaFolder = saved;
                cache = { at: 0, data: null };
                await load();
            } catch (err) {
                toast("error", `${t("mediaFolderPickFailed")}: ${err?.message || err}`);
            } finally {
                pickerBusy = false;
                folderBtn.disabled = false;
                paintFolder(mediaFolder);
            }
        });
        // Initial folder label; the manifest load that follows supplies files.
        api.fetchApi(MEDIA_FOLDER_URL, { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : {}))
            .then((data) => paintFolder(data.folder || ""))
            .catch(() => {});
    }

    search.addEventListener("input", () => {
        state.query = search.value;
        syncClear();
        applyFilter();
    });

    srcTabs.addEventListener("click", (ev) => {
        const btn = ev.target.closest(".xog-srctab");
        if (!btn || btn === folderBtn) return;
        state.source = btn.dataset.source || "output";
        for (const tab of srcTabs.children) {
            const on = tab === btn;
            tab.dataset.active = String(on);
            tab.setAttribute("aria-selected", String(on));
            tab.setAttribute("data-state", on ? "active" : "inactive");
            tab.tabIndex = on ? 0 : -1;
            // Mirror Tab.vue's class-level active state (bg/text), not just the
            // data attribute — the host UnoCSS classes carry the real styling.
            tab.className = "xog-srctab " + NATIVE_TAB_BASE + " " + (on ? NATIVE_TAB_ON : NATIVE_TAB_OFF);
        }
        // Switching tabs starts from a clean selection and clears the search,
        // like the native panel watcher on activeTab.
        clearSelection();
        state.query = "";
        search.value = "";
        syncClear();
        applyFilter();
        load();
    });

    selClear.addEventListener("click", clearSelection);
    selDownload.addEventListener("click", () => {
        triggerDownload(selectedFiles());
        clearSelection();
    });
    selDelete.addEventListener("click", async () => {
        const chosen = selectedFiles();
        const ids = new Set(chosen.map((f) => f.id));
        const done = await deleteFiles(chosen);
        if (done) {
            clearSelection();
            state.files = state.files.filter((f) => !ids.has(f.id));
            await load();
        }
    });

    // Apply the saved view first so the skeleton/grid use the right columns.
    grid.dataset.view = getViewMode();
    grid.style.display = "grid";
    grid.style.gridTemplateColumns =
        grid.dataset.view === "list" ? "minmax(0, 1fr)" : gridColumns(grid.dataset.view);
    grid.style.padding = "0 0.5rem";
    grid.style.gap = "0.5rem";
    for (const btn of menu.querySelectorAll(".xog-menu-item")) {
        const active = btn.dataset.mode === getViewMode();
        btn.dataset.active = String(active);
        const check = btn.querySelector(".xog-menu-check");
        if (check) check.classList.toggle("opacity-0", !active);
    }

    // A deletion from the lightbox must repaint this panel too; the lightbox
    // lives at module scope, so it announces the removal instead of reaching
    // back into the mounted panel.
    const onLbDeleted = () => { void load(); };
    document.addEventListener("xog-lightbox-deleted", onLbDeleted);

    // An "add to 收藏" from a canvas node announces the new asset. Drop the warm
    // cache and reload so an open 收藏 panel shows it without a manual refresh.
    const onFavChanged = () => { cache = { at: 0, data: null }; void load(); };
    document.addEventListener("xcat-favorites-changed", onFavChanged);

    // Warm-start from the previous fetch, then revalidate in the background.
    if (cache.data && Date.now() - cache.at < CACHE_TTL) {
        state.files = Array.isArray(cache.data.files) ? cache.data.files : [];
        setLoading(false);
        applyFilter();
        void load();
    } else {
        void load();
    }

    return () => {
        document.removeEventListener("xog-lightbox-deleted", onLbDeleted);
        document.removeEventListener("xcat-favorites-changed", onFavChanged);
        observer.disconnect();
        lazy.stop();
        document.removeEventListener("pointerdown", onDocDown, true);
        document.removeEventListener("keydown", onDocKey);
        selOuter.remove();
        ctxMenu?.remove();
        refreshBtn?.remove();
        headerHost.replaceChildren();
        // The host element is shared by every drawer panel; drop the gallery
        // layout classes so the next panel does not inherit its flex column.
        host.classList.remove("xog", "xog-media");
        host.removeEventListener("pointerdown", onPointerDown);
        host.removeEventListener("dragstart", onDragStart, true);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", endDrag);
        window.removeEventListener("pointercancel", endDrag);
        window.removeEventListener("click", onClickCapture, true);
        window.removeEventListener("keydown", onKeydown, true);
        window.removeEventListener("selectstart", onSelectStart, true);
        marquee.remove();
    };
}

// Canvas bridge: the embedded canvas shell (infcanvas-ui.js, a separate IIFE)
// cannot import this ES module, so publish the panel builder on the shared
// namespace for the canvas rail's "画廊" entry. This is the ONLY entry point —
// there is no ComfyUI main-UI tab; the gallery is canvas-only. The caller owns
// the returned cleanup and must run it when the panel is switched or the canvas
// is exited.
(window.InfCanvas = window.InfCanvas || {}).galleryPanel = {
    mount(host, options) {
        return buildPanel(host, options);
    },
    // Reuse the exact same MediaLightbox the 资产 grid uses. Callers pass a
    // file-like record ({ url, filename, kind, size?, mtime? }) and the ordered
    // sibling list for prev/next. No second lightbox implementation.
    openLightbox(file, files, options) {
        if (!file || !file.url) return;
        ensureLightbox().open(file, files, options);
    },
    closeLightbox() {
        if (lightbox) lightbox.close();
    },
};
