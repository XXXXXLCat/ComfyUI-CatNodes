/* CatNodes status bar 🐈‍⬛
   ------------------------------------------------------------------
   ComfyUI frontend extension: compact CPU / RAM / GPU / VRAM / TEMP
   readout plus one combined VRAM-then-RAM cleanup button.

   Follows the official extension contract: registerExtension + setup(),
   api.fetchApi for all backend calls, declared commands, host CSS tokens and
   the shared locale lookup. The bar itself is DOM because topbarBadges are
   static and cannot show live readings.
*/
import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";
import { t, langCode, loadTranslations } from "./i18n.js";
// Native-style tooltip engine already shipped with the canvas (host utility
// classes, no custom CSS). Native `title` bubbles are suppressed by this
// frontend, so bind the shared engine instead; getText runs on every hover.

const ROOT_ID = "catnodes-monitor";
const REFRESH_MS = 500;
const BAR_H = 32;
const BAR_RADIUS = 8;

// The canvas entry uses the SVG shipped with the canvas front end. Relative to
// this module (web/monitor.js), the mark lives in web/canvas/.
const CANVAS_LOGO_URL = new URL("./canvas/canvas-logo.svg", import.meta.url).href;

// Lucide brush-cleaning (official 24x24 paths). Inlined because the host front
// end only ships the icon-[lucide--*] glyphs it actually references, and this
// one is not among them. currentColor keeps the mark theme-aware; no icon font
// and no new dependency. A plain <svg> is used instead of a CSS mask so the
// stroke weight survives at 16px.
const SVG_NS = "http://www.w3.org/2000/svg";
const BRUSH_CLEANING_PATHS = [
    "m16 22-1-4",
    "M19 14a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2h-3a1 1 0 0 1-1-1V4a2 2 0 0 0-4 0v5a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2v1a1 1 0 0 0 1 1",
    "M19 14H5l-1.973 6.767A1 1 0 0 0 4 22h16a1 1 0 0 0 .973-1.233z",
    "m8 22 1-4",
];
// Lucide square-arrow-down-left-enter (official 24x24 paths) for the
// import-to-canvas button. Same inline approach and rationale as above.
const IMPORT_ICON_PATHS = [
    "M11 7v6h6",
    "m20 4-9 9",
    "M21 8.67V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10.33",
];

// Same surface / type scale as ComfyUI's native h-8 action-bar buttons.
const SURFACE = "var(--secondary-background, #262729)";
const SURFACE_HOVER = "var(--secondary-background-hover, #313235)";
const INK = "var(--foreground, #ffffff)";
const INK_MUTED = "var(--muted-foreground, #8a8a8a)";
const LABEL_INK = "color-mix(in srgb, var(--foreground, #ffffff) 55%, transparent)";
const SEPARATOR = "color-mix(in srgb, var(--foreground, #ffffff) 14%, transparent)";
const FONT_STACK = "var(--font-inter, Inter, sans-serif)";
const TEXT_XS = "var(--text-xs, 12px)";
const TEXT_2XS = "var(--text-2xs, 10px)";
const FW_MEDIUM = "var(--font-weight-medium, 500)";

// Ten-step ramp shared by all five metrics. CPU/RAM/GPU/VRAM pick a step by
// usage (every 10%), TEMP by temperature (every 5C from 40C); both index this
// one table. Hex literals are intentional: the supplied palette must render
// exactly, so no theme mix is applied to the fill.
const RAMP = [
    "#0B8CE9", "#168FCB", "#2698B0", "#3DA08F", "#60A36F",
    "#849D58", "#A18B4B", "#B57948", "#BD5945", "#B33A3A",
];
const TEMP_MIN = 40;
const TEMP_MAX = 85;

// Node IDs and input keys come straight from the V3 schemas in
// nodes/vram_sweep.py and nodes/ram_reclaim.py. `all` chains RAM off VRAM's
// pass-through output so both run inside one prompt, VRAM first.
// Mirrors the canvas monitor's cleanPrompt("both") exactly.
const VRAM_NODE = "🐈‍⬛CatVRAMSweep";
const RAM_NODE = "🐈‍⬛CatRAMReclaim";

function cleanupPrompt(kind) {
    const vram = { class_type: VRAM_NODE, inputs: { extreme_release: true } };
    const ram = (anything) => ({
        class_type: RAM_NODE,
        inputs: {
            extreme_cleanup: true,
            ...(anything ? { anything } : {}),
        },
    });
    if (kind === "vram") return { clean_1: vram };
    if (kind === "ram") return { clean_1: ram(null) };
    return { clean_1: vram, clean_2: ram(["clean_1", 0]) }; // all
}

let root = null;
let segs = {};
let cleanupParts = null;
let importParts = null;
let maxVRAM = 0;
let lastLang = null;
// Buttons whose native `title` comes from a getter (locale-dependent). Kept so
// refreshLabels() can re-apply them when the UI language changes, matching the
// host's native tooltip behaviour instead of a custom bubble engine.
const tipGetters = [];

function mk(tag) {
    return document.createElement(tag);
}

function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
}

function fmtGB(gb) {
    return gb >= 100 ? gb.toFixed(0) : gb.toFixed(1);
}

// Usage -> step: every 10% advances one colour, 100% saturates at step 10.
function usageIndex(pct) {
    return Math.floor(clamp(pct, 0, 100) / 10);
}

// Temperature -> step: below 40C is step 1, then every +5C advances one colour
// until 80C+ saturates at step 10. Returns a zero-based RAMP index.
function tempIndex(temp) {
    return clamp(Math.floor((temp - 40) / 5) + 1, 0, 9);
}

function rampColor(index) {
    return RAMP[clamp(index, 0, 9)];
}

function mkStatusGroup() {
    const group = mk("div");
    group.dataset.catnodesStatusGroup = "metrics";
    group.style.cssText = [
        "display:flex;flex-direction:row;align-items:stretch;flex-shrink:0;",
        "height:" + BAR_H + "px;overflow:hidden;border-radius:" + BAR_RADIUS + "px;",
        "background:" + SURFACE + ";border:0;box-shadow:none;",
    ].join("");
    return group;
}

function mkSeg(key, label) {
    const seg = mk("div");
    seg.dataset.catnodesStatus = key;
    seg.style.cssText = [
        "position:relative;overflow:hidden;flex:0 0 38px;",
        "width:38px;height:" + BAR_H + "px;border-radius:0;",
        "background:transparent;border:0;box-shadow:none;",
        "user-select:none;cursor:default;",
    ].join("");

    const fill = mk("i");
    fill.style.cssText =
        "position:absolute;left:0;right:0;bottom:0;height:0%;" +
        "background:" + RAMP[0] + ";transition:height .5s;z-index:0;";

    const value = mk("div");
    value.style.cssText =
        "position:absolute;top:3px;left:0;right:0;text-align:center;" +
        "font-family:" + FONT_STACK + ";font-size:" + TEXT_XS +
        ";font-weight:" + FW_MEDIUM + ";line-height:1;color:" + INK +
        ";font-variant-numeric:tabular-nums;z-index:1;";

    const caption = mk("div");
    caption.textContent = label;
    caption.style.cssText =
        "position:absolute;bottom:3px;left:0;right:0;text-align:center;" +
        "font-family:" + FONT_STACK + ";font-size:" + TEXT_2XS +
        ";line-height:1;color:" + LABEL_INK + ";z-index:1;";

    seg.append(fill, value, caption);
    return { seg, fill, value };
}

function setSeg(segment, pct, text, tip, colorIndex) {
    segment.fill.style.height = clamp(pct, 0, 100).toFixed(1) + "%";
    // Usage metrics omit colorIndex and derive it from pct; TEMP passes its own.
    segment.fill.style.background = rampColor(
        colorIndex === undefined ? usageIndex(pct) : colorIndex
    );
    segment.value.textContent = text;
    // Native `title`: exactly what the host's own ComfyButton uses for its
    // tooltip. The frontend renders it with the host theme + native timing, so
    // our status segments match every native control (no custom bubble engine).
    // Re-assigned every tick so the reading stays live.
    if (tip) segment.seg.title = tip;
}

function render(data) {
    if (!data) return;

    if (data.cpu?.percent != null) {
        const p = Math.floor(data.cpu.percent);
        setSeg(segs.cpu, data.cpu.percent, p + "%",
            t("catnodes.monitor.tip.status.cpu", { value: p }, "CPU " + p + "% · processor usage"));
    }
    if (data.ram) {
        const p = Math.floor(data.ram.percent);
        const detail = fmtGB(data.ram.used_gb) + "G / " + fmtGB(data.ram.total_gb) + "G";
        setSeg(segs.ram, data.ram.percent, p + "%",
            t("catnodes.monitor.tip.status.ram", { value: p, detail }, "RAM " + p + "% · " + detail + " used"));
    }

    const gpu = data.gpus?.[0];
    if (gpu) {
        const usage = Math.floor(gpu.usage);
        setSeg(segs.gpu, gpu.usage, usage + "%",
            t("catnodes.monitor.tip.status.gpu", { value: usage, name: gpu.name }, "GPU " + usage + "% · " + gpu.name));

        const total = gpu.vram_total_gb > 0 ? gpu.vram_total_gb : 1;
        const usedPct = 100 * gpu.vram_used_gb / total;
        if (gpu.vram_used_gb > maxVRAM) maxVRAM = gpu.vram_used_gb;
        const vramDetail = fmtGB(gpu.vram_used_gb) + "G / " + fmtGB(gpu.vram_total_gb) + "G" +
            (maxVRAM > 0 ? " · Max " + fmtGB(maxVRAM) + "G" : "");
        setSeg(segs.vram, usedPct, fmtGB(gpu.vram_used_gb) + "G",
            t("catnodes.monitor.tip.status.vram", { value: Math.floor(usedPct), detail: vramDetail },
                "VRAM " + Math.floor(usedPct) + "% · " + vramDetail + " used"));

        const ratio = clamp((gpu.temp - TEMP_MIN) / (TEMP_MAX - TEMP_MIN), 0, 1);
        const temp = Math.round(gpu.temp);
        setSeg(segs.temp, ratio * 100, temp + "°C",
            t("catnodes.monitor.tip.status.temp", { value: temp, name: gpu.name },
                "Temperature " + temp + "°C · " + gpu.name),
            tempIndex(gpu.temp));
    } else {
        for (const key of ["gpu", "vram", "temp"]) {
            setSeg(segs[key], 0, "N/A",
                t("catnodes.monitor.tip.status.noGpu", null, "No NVIDIA GPU detected"));
        }
    }
}

async function tick() {
    refreshLabels();
    try {
        const response = await api.fetchApi("/catnodes-monitor", { cache: "no-store" });
        if (!response.ok) return;
        render(await response.json());
    } catch (error) {
        // Not ready yet, or the server restarted: keep the last readings.
    }
}

function notify(severity, message) {
    const toast = app?.extensionManager?.toast;
    try {
        if (toast?.[severity]) {
            toast[severity](message, { duration: 2500, closable: false });
        } else if (toast?.add) {
            toast.add({ severity, summary: message, life: 2500 });
        }
    } catch (error) {
        /* notifications are best-effort */
    }
}

async function queueCleanup(kind, button) {
    const prompt = cleanupPrompt(kind);
    if (!prompt) return;
    if (button) {
        button.disabled = true;
        button.style.opacity = ".45";
    }
    try {
        const response = await api.fetchApi("/prompt", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                prompt,
                client_id: api.clientId || "catnodes-monitor",
            }),
            timeoutMs: 30000,
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const result = await response.json();
        if (result?.error) throw new Error(result.error.message || "prompt rejected");
        notify("success", t("catnodes.monitor.toast." + kind, null,
            kind === "vram" ? "VRAM cleanup queued"
                : kind === "ram" ? "RAM cleanup queued"
                    : "Full cleanup queued (VRAM then RAM)"));
    } catch (error) {
        notify("error", t("catnodes.monitor.toast.error", null,
            "Cleanup could not be queued; see the ComfyUI log"));
    } finally {
        if (button) {
            button.disabled = false;
            button.style.opacity = "";
        }
    }
}

function cleanupTip(kind) {
    return t("catnodes.monitor.tip.cleanup." + kind, null,
        kind === "vram"
            ? "Clear VRAM: unload models, run garbage collection, soft-empty the cache and flag the queue to free memory."
            : kind === "ram"
                ? "Reclaim RAM: full cleanup of file cache and process working sets, three passes."
                : "Clear VRAM then reclaim RAM in one queue");
}

/* Save the active ComfyUI workflow into the embedded canvas' workflow library.
   The implementation lives in web/canvas/infcanvas.js, which exposes it as
   InfCanvas.importActiveWorkflow. Extensions load in parallel, so poll briefly
   instead of assuming the canvas module is already evaluated. */
/* Toggle the embedded canvas from the status-bar logo. ComfyUI evaluates
   extensions in parallel, so poll briefly if the canvas API is not ready yet. */
function toggleInfCanvas(tries) {
    const canvasApi = window.InfCanvas && window.InfCanvas.api;
    if (canvasApi && canvasApi.enter && canvasApi.exit) {
        if (canvasApi.isActive && canvasApi.isActive()) canvasApi.exit();
        else canvasApi.enter();
        return;
    }
    const left = tries == null ? 30 : tries;
    if (left > 0) window.setTimeout(() => toggleInfCanvas(left - 1), 100);
}

/* Logo entry for the embedded canvas: same geometry as the cleanup buttons,
   showing only the canvas mark. Uses the reference package's own SVG and
   currentColor mask technique, with no new custom styling. */
function mkCanvasButton() {
    const parts = mkBarButton(
        "", "",
        () => t("catnodes.monitor.canvasEntry", null, "Infinite Canvas"),
        { logo: CANVAS_LOGO_URL }
    );
    parts.button.id = "catnodes-infinite-canvas-entry";
    parts.button.addEventListener("click", () => toggleInfCanvas());
    return parts.button;
}

function importWorkflowWithWait(tries) {
    const fn = window.InfCanvas && window.InfCanvas.importActiveWorkflow;
    if (typeof fn === "function") {
        fn();
        return;
    }
    const left = tries == null ? 30 : tries;
    if (left > 0) window.setTimeout(() => importWorkflowWithWait(left - 1), 100);
}

function mkBarButton(top, bottom, tipGetter, palette) {
    const skin = palette || {};
    const bg = skin.bg || SURFACE;
    const bgHover = skin.bgHover || SURFACE_HOVER;
    const ink = skin.ink || INK;
    const button = mk("button");
    button.type = "button";
    // Use the native `title` tooltip, the same mechanism the host's own
    // ComfyButton uses. The frontend renders it with host theme + native timing,
    // so these buttons behave identically to every native control. Store the
    // getter so refreshLabels() can re-apply the localised text on lang change.
    if (typeof tipGetter === "function") {
        button.title = tipGetter();
        tipGetters.push({ button, get: tipGetter });
    }
    button.style.cssText = [
        "display:flex;flex-direction:column;align-items:center;justify-content:center;",
        "width:50px;height:" + BAR_H + "px;flex-shrink:0;border-radius:" + BAR_RADIUS + "px;",
        "box-sizing:border-box;border:0;outline:none;box-shadow:none;background:" + bg + ";",
        "font-family:" + FONT_STACK + ";cursor:pointer;padding:0;line-height:1.15;",
        "transition:background .15s;",
    ].join("");

    if (skin.logo) {
        // Pure-logo mode: no text line. The mark is tinted via currentColor so
        // it follows the active theme instead of disappearing on light themes.
        // Same CSS tokens and mask technique as the reference canvas bar.
        button.style.color = ink;
        const mark = mk("span");
        mark.style.cssText =
            "width:100%;height:100%;display:block;pointer-events:none;background-color:currentColor;" +
            "-webkit-mask:url('" + skin.logo + "') center/contain no-repeat;" +
            "mask:url('" + skin.logo + "') center/contain no-repeat;";
        button.append(mark);
        button.addEventListener("mouseenter", () => {
            if (!button.disabled) button.style.background = bgHover;
        });
        button.addEventListener("mouseleave", () => {
            button.style.background = bg;
        });
        return { button, line1: null, line2: null };
    }

    if (skin.icon) {
        // Icon-only mode: one inline lucide glyph at native size-4 (16px) on a
        // size-8 (32px) square button. Matches the host action-bar icon buttons;
        // currentColor follows the theme and pointer-events none keeps clicks
        // on the button. No text lines to repaint on a locale change.
        button.style.width = "32px";
        button.style.color = ink;
        const glyph = document.createElementNS(SVG_NS, "svg");
        glyph.setAttribute("viewBox", "0 0 24 24");
        glyph.setAttribute("width", "16");
        glyph.setAttribute("height", "16");
        glyph.setAttribute("fill", "none");
        glyph.setAttribute("stroke", "currentColor");
        glyph.setAttribute("stroke-width", "2");
        glyph.setAttribute("stroke-linecap", "round");
        glyph.setAttribute("stroke-linejoin", "round");
        glyph.style.cssText = "display:block;pointer-events:none;";
        for (const d of skin.icon) {
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", d);
            glyph.append(path);
        }
        button.append(glyph);
        button.addEventListener("mouseenter", () => {
            if (!button.disabled) button.style.background = bgHover;
        });
        button.addEventListener("mouseleave", () => {
            button.style.background = bg;
        });
        return { button, line1: null, line2: null };
    }

    const line1 = mk("div");
    line1.textContent = top;
    line1.style.cssText = "font-size:" + TEXT_XS + ";font-weight:" + FW_MEDIUM +
        ";line-height:1.05;color:" + INK + ";";
    const line2 = mk("div");
    line2.textContent = bottom;
    line2.style.cssText = "font-size:" + TEXT_2XS + ";line-height:1.1;color:" + INK_MUTED + ";";
    button.append(line1, line2);

    button.addEventListener("mouseenter", () => {
        if (!button.disabled) button.style.background = SURFACE_HOVER;
    });
    button.addEventListener("mouseleave", () => {
        button.style.background = SURFACE;
    });
    return { button, line1, line2 };
}

function refreshLabels() {
    const lang = langCode();
    if (lang === lastLang) return;
    lastLang = lang;
    // Icon-only buttons have no text to repaint, but their native `title`
    // tooltips are locale-dependent — re-apply them from the stored getters.
    for (const entry of tipGetters) {
        if (entry.button.isConnected) entry.button.title = entry.get();
    }
}

function build() {
    document.getElementById(ROOT_ID)?.remove();
    // The DOM is rebuilt from scratch, so drop title getters bound to detached
    // buttons; the buttons created below re-register themselves.
    tipGetters.length = 0;
    root = mk("div");
    root.id = ROOT_ID;
    // gap:8px mirrors the native menu bar's gap-2 (0.5rem) spacing. The bar
    // carries no outer margin/padding of its own; any space to native buttons
    // comes from the native container and is left untouched.
    root.style.cssText =
        "display:flex;flex-direction:row;gap:8px;flex-wrap:wrap;align-items:center;" +
        "user-select:none;cursor:default;";

    // Canvas entry (logo) and its import button sit together on the left,
    // matching the reference layout. Spacing alone separates the three icons
    // and the metrics, as in the native menu bar (no custom dividers).
    root.append(mkCanvasButton());

    /* Import-to-canvas: inline square-arrow-down-left-enter icon at native
       size-4 on a square size-8 button, replacing the old "Import / Canvas"
       text. Calls the canvas module's shared upload implementation; the
       function-form tooltip carries the localized description. */
    importParts = mkBarButton(
        "", "",
        () => t("catnodes.monitor.tip.importCanvas", null,
            "Save the current workflow to the canvas workflow library"),
        { icon: IMPORT_ICON_PATHS }
    );
    importParts.button.id = "catnodes-import-canvas-entry";
    importParts.button.addEventListener("click", () => importWorkflowWithWait());
    root.append(importParts.button);

    // Single combined cleanup button: an inline brush-cleaning icon at native
    // size-4 on a square size-8 button, replacing the old "ALL / Cleanup" text.
    // The tooltip still carries the full localized description; clicking queues
    // VRAM then RAM in one prompt.
    cleanupParts = mkBarButton(
        "", "",
        () => cleanupTip("all"),
        { icon: BRUSH_CLEANING_PATHS }
    );
    cleanupParts.button.dataset.catnodesCleanup = "all";
    cleanupParts.button.addEventListener("click", () => queueCleanup("all", cleanupParts.button));
    root.append(cleanupParts.button);

    const statusGroup = mkStatusGroup();
    segs.cpu = mkSeg("cpu", "CPU");
    segs.ram = mkSeg("ram", "RAM");
    segs.gpu = mkSeg("gpu", "GPU");
    segs.vram = mkSeg("vram", "VRAM");
    segs.temp = mkSeg("temp", "TEMP");
    const statusKeys = Object.keys(segs);
    statusKeys.forEach((key, index) => {
        const cell = segs[key].seg;
        if (index < statusKeys.length - 1) {
            cell.style.borderRight = "0.5px solid " + SEPARATOR;
        }
        statusGroup.append(cell);
    });
    root.append(statusGroup);
    return root;
}

function attach() {
    // Preferred: the native menu bar, before its settings group. This is an
    // internal frontend structure, so the guarded fallbacks keep the bar alive
    // across frontend upgrades.
    const settingsGroup = app.menu?.settingsGroup?.element;
    if (settingsGroup) {
        settingsGroup.before(root);
        return;
    }
    const bar = document.querySelector(
        "#comfy-menu-bar, #menu-container, .comfy-menu-bar, .menu-bar, .topbar"
    );
    if (bar) {
        bar.appendChild(root);
        return;
    }
    root.style.cssText +=
        "position:fixed;top:44px;right:12px;z-index:9999;width:auto;" +
        "background:color-mix(in srgb, var(--background, #171718) 88%, transparent);" +
        "border:1px solid color-mix(in srgb, var(--border, #494a50) 50%, transparent);" +
        "border-radius:8px;padding:6px 8px;backdrop-filter:blur(6px);";
    document.body.appendChild(root);
}

app.registerExtension({
    name: "CatNodes.Monitor",
    commands: [
        {
            id: "catnodes.cleanup.vram",
            label: "CatNodes: Clear VRAM",
            icon: "pi pi-bolt",
            function: () => queueCleanup("vram"),
        },
        {
            id: "catnodes.cleanup.ram",
            label: "CatNodes: Reclaim RAM",
            icon: "pi pi-bolt",
            function: () => queueCleanup("ram"),
        },
        {
            id: "catnodes.import-canvas",
            label: "CatNodes: Import to Canvas",
            icon: "pi pi-upload",
            function: () => importWorkflowWithWait(),
        },
    ],
    async setup() {
        await loadTranslations();
        build();
        attach();
        refreshLabels();
        window.setInterval(tick, REFRESH_MS);
        tick();
    },
});
