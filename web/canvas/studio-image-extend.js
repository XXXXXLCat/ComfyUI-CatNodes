/* Studio image extend: the official Extend Picture desktop app ported to the
   canvas as a code-built API graph. Local ComfyUI only — Qwen Image 2.1 and
   MiniMax H3 Image with their official outpaint LoRAs. The frame geometry,
   resolution ladder, auto-describe/Enhance reader and both API graphs match
   the shipped page; nothing here touches the workflow store. */

/* Global per-model default overrides (Settings → Model Manager), read lazily. */
const paramOverride = (id, param) =>
  (typeof window !== "undefined" && window.InfCanvas?.prefs?.modelParamOverride)
    ? window.InfCanvas.prefs.modelParamOverride("image_extend", id, param) : undefined;

import { SAMPLERS, SCHEDULERS } from "./studio-image.js";
import { outPrefix } from "./studio-output-paths.js";

function fileOf(folder, node, field, name, label, size) {
  return { folder, node, field, name, label, size };
}

const FILES = {
  qwen: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "qwen_image_2.1_int8_convrot.safetensors", "Qwen Image 2.1", 7256783064),
  qwenText: fileOf("text_encoders", "CLIPLoader", "clip_name",
    "qwen3vl_8b_int8_convrot.safetensors", "its text encoder", 9350798360),
  qwenVae: fileOf("vae", "VAELoader", "vae_name",
    "qwen_image_2.1_vae_bf16.safetensors", "its VAE", 675509688),
  qwenLora: fileOf("loras", "LoraLoaderModelOnly", "lora_name",
    "qwen-image-2.1-outpaint-v2.safetensors", "the outpaint LoRA", 159436576),
  h3: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "minimax_h3_image_pruned_int8_convrot.safetensors", "MiniMax H3 Image", 20979314802),
  h3Text: fileOf("text_encoders", "CLIPLoader", "clip_name",
    "qwen3vl_32b_minimax_h3_int8_convrot.safetensors", "its text encoder", 27141342152),
  h3Vae: fileOf("vae", "VAELoader", "vae_name",
    "minimax_h3_image_vae_fp16.safetensors", "its VAE", 1168505312),
  h3Lora: fileOf("loras", "LoraLoaderModelOnly", "lora_name",
    "minimax-h3-image-outpaint.safetensors", "the outpaint LoRA", 155110480),
  mossText: fileOf("text_encoders", "CLIPLoader", "clip_name",
    "qwen3.5_9b_w4a8_gptq.safetensors", "the model that describes your picture", 7343591088)
};

const RECIPE = {
  local: { name: "Qwen Image 2.1", pixels: 1024 * 1024, full: 2048 * 2048, steps: 25 },
  h3: { name: "MiniMax H3 Image", pixels: 2048 * 2048, full: 4096 * 4096, steps: 6 },
  cloud: { name: "Qwen Image 2.1", pixels: 1248 * 1248, full: 2048 * 2048, steps: 25 }
};

const READER = { name: FILES.mossText.name, type: "moss_image", size: 7343591088 };
const READ_SAMPLING = {
  sampling_mode: "on",
  "sampling_mode.temperature": 0.3,
  "sampling_mode.top_k": 64,
  "sampling_mode.top_p": 0.95,
  "sampling_mode.min_p": 0.05,
  "sampling_mode.repetition_penalty": 1.05,
  "sampling_mode.presence_penalty": 0,
  "sampling_mode.seed": 20260925,
  thinking: false,
  use_default_template: true,
  mtp: "auto"
};

export const SHAPES = {
  "1:1": [1, 1], "1:2": [1, 2], "2:1": [2, 1], "2:3": [2, 3], "3:2": [3, 2],
  "3:4": [3, 4], "4:3": [4, 3], "4:5": [4, 5], "5:4": [5, 4],
  "9:16": [9, 16], "16:9": [16, 9], "9:21": [9, 21], "21:9": [21, 9]
};
export const SHAPE_KEYS = ["original", ...Object.keys(SHAPES)];
export const SCALES = [1, 1.25, 1.5];
const SIDES = ["l", "t", "r", "b"];
const OLD_SIZES = { full: "1k", fast: "1k", original: "1k" };
const K_SIDES = { "1k": 1024, "1.5k": 1536, "2k": 2048, "4k": 4096 };
const SIZE_OPTIONS = { qwen: ["1k", "1.5k", "2k"], h3: ["1k", "1.5k", "2k", "4k"] };
const H3_AREA = 4096 * 4096;
const H3_SQUEEZE = 0.96;
const MAX_SEED = 2 ** 31;

const MAX_SIDE = 4096;
const MAX_FRAME = 6144;
const MIN_GROW = 1.02;
const MIN_FILL = 0.25;
const WARN_FILL = 0.45;
const MAX_RATIO = 3;
const MIN_BAND = 24;
const FADE = 36;
const MAX_PAD = 2;
export const COUNT_RANGE = [1, 4];
const TRIGGER = "Outpaint the image: replace the solid gray areas with a seamless continuation of the scene, keeping the existing picture unchanged.";
const H3_TRIGGER = "Outpaint <Picture 1>: replace the solid gray areas with a seamless continuation of the scene, keeping the existing picture unchanged.";
const ASK = "Write the text-to-image prompt that would generate this exact picture. One paragraph of 50 to 90 words. Begin with the medium and style in a few words, such as \"Photograph\", \"Smartphone photo\", \"Anime illustration\", \"Oil painting\" or \"3D render\". Then describe the subject, the setting, and what fills every part of the frame from edge to edge, including the background and the areas near the borders. Any flat mid-gray parts, such as corners or a background, are blank space that will be painted to continue the scene: describe the scene as if it filled the whole frame, and don't describe a border, frame or vignette around it. Include materials, colours, lighting, time of day, camera angle and framing. Quote any readable text exactly. Use plain factual language; do not start with 'The image' or 'This picture' and do not give opinions. Output only the prompt.";

/* ---- model table ------------------------------------------------------ */

export const MODELS = {
  qwen: {
    id: "qwen",
    name: "Qwen Image 2.1",
    maker: "Qwen",
    version: "0.39.0",
    where: "local",
    sizes: SIZE_OPTIONS.qwen,
    size: "1k",
    fast: false,
    local: true,
    writer: true,
    needsImage: true,
    files: () => [FILES.qwen, FILES.qwenText, FILES.qwenVae, FILES.qwenLora]
  },
  h3: {
    id: "h3",
    name: "MiniMax H3 Image",
    maker: "MiniMax",
    version: "0.45.0",
    where: "h3",
    sizes: SIZE_OPTIONS.h3,
    size: "1k",
    fast: false,
    local: true,
    writer: true,
    needsImage: true,
    files: () => [FILES.h3, FILES.h3Text, FILES.h3Vae, FILES.h3Lora]
  }
};

/* Auto-describe reader: shared by both image-extend models, listed on each
   model-manager card like the image node's Enhance reader. */
export const READER_FILES = [FILES.mossText];

export const OPEN_IMAGE_ORDER = ["qwen", "h3"];
export const DEFAULT_MODEL = "qwen";
export const DEFAULT_SIZE = "1k";
export const DEFAULT_SHAPE = "16:9";

export const MODEL_LIST = OPEN_IMAGE_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "image",
    group: "open",
    engine: id,
    name: m.name,
    maker: m.maker,
    version: m.version,
    ratios: [],
    ratio: "",
    sizes: m.sizes,
    size: m.size,
    refs: 1,
    files: 1,
    turbo: false,
    writer: true,
    needsImage: true,
    local: true,
    tag: ""
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const isStudioImageExtend = (data) => !!data && data.studio === true && data.studioKind === "image_extend";

export const sizesOf = (id) => specOf(id).sizes;
export const sizeNowOf = (id, value) => {
  const spec = specOf(id);
  const want = OLD_SIZES[value] ?? value;
  return spec.sizes.includes(want) ? want : spec.size;
};
export const clampCount = (value) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.max(COUNT_RANGE[0], Math.min(COUNT_RANGE[1], n)) : COUNT_RANGE[0];
};
export const shapeNowOf = (value) =>
  (value === "original" || value === "custom" || SHAPES[value]) ? value : DEFAULT_SHAPE;

/* ---- frame geometry (official padsOf / zoomedAt / frameOf / resultFrame) ---- */

export const r32 = (n) => Math.round(n / 32) * 32;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function padsOf(w, hgt, { shape, fx = 0.5, fy = 0.5 } = {}) {
  if (shape === "original") return { l: 0, t: 0, r: 0, b: 0 };
  const [a, b] = SHAPES[shape] ?? SHAPES[DEFAULT_SHAPE];
  if (w / hgt < a / b) {
    const extra = Math.max(0, Math.round((hgt * a) / b) - w);
    const l = Math.round(extra * fx);
    return { l, t: 0, r: extra - l, b: 0 };
  }
  const extra = Math.max(0, Math.round((w * b) / a) - hgt);
  const t = Math.round(extra * fy);
  return { l: 0, t, r: 0, b: extra - t };
}

export function zoomedAt(w, hgt, p, by) {
  const fw = w + p.l + p.r;
  const fh = hgt + p.t + p.b;
  const lo = Math.max(w / fw, hgt / fh);
  const hi = Math.max(lo, Math.min((w * (1 + 2 * MAX_PAD)) / fw, (hgt * (1 + 2 * MAX_PAD)) / fh));
  const k = clamp(by, lo, hi);
  const sx = Math.max(0, Math.round(fw * k) - w);
  const sy = Math.max(0, Math.round(fh * k) - hgt);
  const l = Math.round(sx * (p.l + p.r ? p.l / (p.l + p.r) : 0.5));
  const t = Math.round(sy * (p.t + p.b ? p.t / (p.t + p.b) : 0.5));
  return { l, t, r: sx - l, b: sy - t };
}

export function frameOf(w, hgt, p) {
  const k = Math.min(1, MAX_FRAME / Math.max(w + p.l + p.r, hgt + p.t + p.b));
  const ow = Math.round(w * k);
  const oh = Math.round(hgt * k);
  const x = Math.round(p.l * k);
  const y = Math.round(p.t * k);
  return { w: x + ow + Math.round(p.r * k), h: y + oh + Math.round(p.b * k), ow, oh, x, y, scale: k };
}

export function scaleOf(w, hgt, p) {
  return Math.min((w + p.l + p.r) / w, (hgt + p.t + p.b) / hgt);
}
export const listed = (v) => SCALES.find((s) => Math.abs(s - v) < 0.01);
export const scaleText = (v) => `${Number(v.toFixed(2))}x`;

export function reaches(w, hgt, from, v) {
  const p = zoomedAt(w, hgt, from, v / scaleOf(w, hgt, from));
  const fill = (w * hgt) / ((w + p.l + p.r) * (hgt + p.t + p.b));
  return scaleOf(w, hgt, p) > v - 0.01 && Math.round(fill * 100) >= MIN_FILL * 100;
}

export function shapedPads(w, hgt, chip, fx = 0.5, fy = 0.5, wantScale = 1) {
  const base = padsOf(w, hgt, { shape: chip, fx, fy });
  const want = listed(wantScale) ?? 1;
  const fits = SCALES.filter((v) => v <= want && reaches(w, hgt, base, v));
  return zoomedAt(w, hgt, base, fits.length ? fits[fits.length - 1] : 1);
}

export function applyChipPads(w, hgt, pads, chip, wantScale = 1) {
  const sx = pads.l + pads.r;
  const sy = pads.t + pads.b;
  return shapedPads(w, hgt, chip, sx ? pads.l / sx : 0.5, sy ? pads.t / sy : 0.5, wantScale);
}

export function normalizePads(w, hgt, value) {
  if (!value || typeof value !== "object") return null;
  const nums = SIDES.map((s) => Number(value[s]));
  if (!nums.every((n) => Number.isFinite(n) && n >= 0)) return null;
  return {
    l: Math.min(Math.round(nums[0]), Math.round(w * MAX_PAD)),
    t: Math.min(Math.round(nums[1]), Math.round(hgt * MAX_PAD)),
    r: Math.min(Math.round(nums[2]), Math.round(w * MAX_PAD)),
    b: Math.min(Math.round(nums[3]), Math.round(hgt * MAX_PAD))
  };
}

function resultFrame(f, engine, size) {
  if (!f) return f;
  const want = OLD_SIZES[size] ?? size;
  const side = K_SIDES[(SIZE_OPTIONS[engine] ?? []).includes(want) ? want : "1k"];
  const k = side / Math.sqrt(f.w * f.h);
  const w = Math.max(32, Math.round((f.w * k) / 32) * 32);
  const h = Math.max(32, Math.round((f.h * k) / 32) * 32);
  const across = f.x <= 0 && f.x + f.ow >= f.w;
  const down = f.y <= 0 && f.y + f.oh >= f.h;
  const ow = across ? w : Math.min(w, Math.round(f.ow * k));
  const oh = down ? h : Math.min(h, Math.round(f.oh * k));
  const x = across ? 0 : Math.min(w - ow, Math.round(f.x * k));
  const y = down ? 0 : Math.min(h - oh, Math.round(f.y * k));
  return { w, h, ow, oh, x, y, scale: f.scale * k, fit: ow !== f.ow || oh !== f.oh };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function h3Canvas(f) {
  const short = Math.min(f.w, f.h);
  const long = Math.max(f.w, f.h);
  const fitted = short * Math.min(1, Math.sqrt(H3_AREA / (f.w * f.h)));
  if (fitted >= short && short >= 1024 && short <= 2048) return null;
  const longFor = (s) => {
    const half = (32 * s) / gcd(32 * s, 2048);
    const step = s > 2048 ? (32 * half) / gcd(32, half) : 32;
    const want = (long * s) / short;
    const fits = (L) => L >= step && s * L <= H3_AREA && Math.abs(L / want - 1) <= 1 - H3_SQUEEZE;
    const near = Math.round(want / step) * step;
    const under = Math.floor(H3_AREA / s / step) * step;
    return [near, Math.min(near, under)].find(fits) ?? 0;
  };
  const top = Math.max(1024, fitted > 2048 ? Math.min(4096, Math.ceil(fitted / 256) * 256) : Math.round(fitted / 32) * 32);
  let best = [0, top];
  for (let s = top; s >= 1024; s -= s > 2048 ? 256 : 32) {
    const L = longFor(s);
    if (L && s * L > best[0]) best = [s * L, s, L];
    if (s <= 2048 && L) break;
  }
  const [, s, L = Math.max(32, Math.round((long * s) / short / 32) * 32)] = best;
  return f.w >= f.h ? [L, s] : [s, L];
}

const pixelsOf = (f, where, size) => {
  if (where === "h3") {
    const c = h3Canvas(f);
    return c ? c[0] * c[1] : f.w * f.h;
  }
  return size === "fast" ? RECIPE[where].pixels : K_SIDES[size] ? f.w * f.h : clamp(f.w * f.h, RECIPE[where].pixels, RECIPE[where].full);
};

function workOf(f, pixels) {
  const k = Math.sqrt(pixels / (f.w * f.h));
  return workAt(f, Math.max(256, r32(f.w * k)), Math.max(256, r32(f.h * k)));
}

function workExact(f) {
  const W = Math.ceil(f.w / 32) * 32;
  const H = Math.ceil(f.h / 32) * 32;
  const split = (extra, a, b) => (a && b ? Math.floor(extra / 2) : a ? extra : 0);
  const x = split(W - f.w, f.x > 0, f.x + f.ow < f.w);
  const y = split(H - f.h, f.y > 0, f.y + f.oh < f.h);
  const fade = (open, size) => (open ? clamp(FADE, 2, Math.floor(size / 3)) : 0);
  return {
    W, H, sw: f.ow, sh: f.oh, l: x + f.x, t: y + f.y, r: W - x - f.x - f.ow, b: H - y - f.y - f.oh,
    crop: { x, y },
    fade: {
      l: fade(f.x > 0, f.ow), t: fade(f.y > 0, f.oh),
      r: fade(f.x + f.ow < f.w, f.ow), b: fade(f.y + f.oh < f.h, f.oh)
    }
  };
}

function workAt(f, W, H) {
  const sx = W / f.w;
  const sy = H / f.h;
  const x0 = Math.round(f.x * sx);
  const y0 = Math.round(f.y * sy);
  const x1 = f.x + f.ow >= f.w ? W : Math.max(x0 + 32, Math.round((f.x + f.ow) * sx));
  const y1 = f.y + f.oh >= f.h ? H : Math.max(y0 + 32, Math.round((f.y + f.oh) * sy));
  const fade = (open, s, size) => (open ? clamp(Math.round(FADE / s), 2, Math.floor(size / 3)) : 0);
  return {
    W, H, sw: x1 - x0, sh: y1 - y0, l: x0, t: y0, r: W - x1, b: H - y1,
    fade: {
      l: fade(f.x > 0, sx, f.ow), t: fade(f.y > 0, sy, f.oh),
      r: fade(f.x + f.ow < f.w, sx, f.ow), b: fade(f.y + f.oh < f.h, sy, f.oh)
    }
  };
}

function workFor(f, where, size) {
  if (where === "h3") {
    const c = h3Canvas(f);
    return c ? workAt(f, c[0], c[1]) : workExact(f);
  }
  const px = pixelsOf(f, where, size);
  return where !== "local" && size !== "fast" && px === f.w * f.h ? workExact(f) : workOf(f, px);
}

const sayIt = (text) => text.replace(/[.\s]+$/, "");
const askOf = (text) => (text ? `${ASK} Also include in the prompt: ${sayIt(text)}.` : ASK);

/* Official resultOf(): the frame result box (size + pad distribution) shown
   in the editor's size badge and in the verdict copy. */
export function resultSizeOf(picture, pads, engine, size) {
  const w = Number(picture?.w) > 0 ? Number(picture.w) : 1024;
  const h = Number(picture?.h) > 0 ? Number(picture.h) : 1024;
  const r = resultFrame(frameOf(w, h, pads), engine, sizeNowOf(engine, size));
  return {
    w: r.w, h: r.h,
    pads: { l: r.x, t: r.y, r: r.w - r.x - r.ow, b: r.h - r.y - r.oh }
  };
}

/* Official verdict(): frame validity note + Generate gate. Returns a
   translatable { key, params } with level ok | warn | bad. */
export function verdictOf(picture, pads, engine, size) {
  const w = Number(picture?.w) > 0 ? Number(picture.w) : 1024;
  const h = Number(picture?.h) > 0 ? Number(picture.h) : 1024;
  const f = frameOf(w, h, pads);
  const fill = (f.ow * f.oh) / (f.w * f.h);
  const pct = Math.round(fill * 100);
  if (f.w * f.h < MIN_GROW * f.ow * f.oh) return { level: "bad", key: "studio.extendFillsAlready", params: {} };
  if (f.w / f.h > MAX_RATIO || f.h / f.w > MAX_RATIO) return { level: "bad", key: "studio.extendTooThin", params: { ratio: MAX_RATIO } };
  if (pct < MIN_FILL * 100) return { level: "bad", key: "studio.extendTooFar", params: { pct } };
  const sizeNow = sizeNowOf(engine, size);
  const where = engine === "h3" ? "h3" : "local";
  const wk = workFor(resultFrame(f, engine, sizeNow), where, sizeNow);
  const open = { l: f.x > 0, t: f.y > 0, r: f.x + f.ow < f.w, b: f.y + f.oh < f.h };
  const thin = SIDES.find((s) => open[s] && wk[s] < MIN_BAND);
  if (thin) {
    const key = { l: "studio.extendThinLeft", t: "studio.extendThinTop", r: "studio.extendThinRight", b: "studio.extendThinBottom" }[thin];
    return { level: "bad", key, params: {} };
  }
  if (pct < WARN_FILL * 100) return { level: "warn", key: "studio.extendFillsLow", params: { pct, best: WARN_FILL * 100 } };
  return { level: "ok", key: "studio.extendFills", params: { pct } };
}

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const readerNode = () => ({ class_type: "CLIPLoader", inputs: { clip_name: READER.name, type: READER.type, device: "default" } });

/* Official readerGraph(): the shared MOSS text reader describes the picture
   (or rewrites the typed words when Enhance sends them) for the prompt box. */
export function readerGraph({ file, prompt = "" }) {
  return {
    load: { class_type: "LoadImage", inputs: { image: file } },
    reader: readerNode(),
    describe: {
      class_type: "TextGenerateV2",
      inputs: {
        clip: o("reader"),
        prompt: askOf(prompt),
        max_length: 300,
        "images.image1": o("load"),
        ...READ_SAMPLING
      }
    },
    answer: { class_type: "PreviewAny", inputs: { source: o("describe") } }
  };
}

/* Official graph(): the Extend Picture API graph for one run. `engine` is
   qwen or h3; `picture` is the source image size, `pads` the frame offsets in
   source pixels; `describe` adds the auto-describe branch when the prompt is
   empty. Returns the API prompt. */
export function buildGraph({
  engine = DEFAULT_MODEL,
  file,
  picture,
  pads,
  prompt = "",
  count = 1,
  seed = 0,
  size = DEFAULT_SIZE,
  describe = false,
  sampler = "",
  scheduler = "",
  steps = 0
} = {}) {
  const spec = specOf(engine);
  const where = spec.where;
  const q = RECIPE[where];
  const tune = tuneOf(engine, { sampler, scheduler, steps }) || {
    sampler: "euler", scheduler: "simple", steps: q.steps
  };
  const sizeNow = sizeNowOf(engine, size);
  const w = Number(picture?.w) > 0 ? Number(picture.w) : 1024;
  const h = Number(picture?.h) > 0 ? Number(picture.h) : 1024;
  const safePads = normalizePads(w, h, pads) || padsOf(w, h, { shape: DEFAULT_SHAPE });
  const base = frameOf(w, h, safePads);
  const f = resultFrame(base, engine, sizeNow);
  const wk = workFor(f, where, sizeNow);
  const h3 = where === "h3";
  const g = h3
    ? {
        unet: { class_type: "UNETLoader", inputs: { unet_name: FILES.h3.name, weight_dtype: "default" } },
        lora: { class_type: "LoraLoaderModelOnly", inputs: { model: o("unet"), lora_name: FILES.h3Lora.name, strength_model: 1 } },
        clip: { class_type: "CLIPLoader", inputs: { clip_name: FILES.h3Text.name, type: "minimax", device: "default" } },
        vae: { class_type: "VAELoader", inputs: { vae_name: FILES.h3Vae.name } }
      }
    : {
        unet: { class_type: "UNETLoader", inputs: { unet_name: FILES.qwen.name, weight_dtype: "default" } },
        lora: { class_type: "LoraLoaderModelOnly", inputs: { model: o("unet"), lora_name: FILES.qwenLora.name, strength_model: 1 } },
        model: { class_type: "QwenImage21Cache", inputs: { model: o("lora"), device: "auto", dtype: "default" } },
        clip: { class_type: "CLIPLoader", inputs: { clip_name: FILES.qwenText.name, type: "qwen_image", device: "default" } },
        vae: { class_type: "VAELoader", inputs: { vae_name: FILES.qwenVae.name } }
      };
  g.load = { class_type: "LoadImage", inputs: { image: file } };
  /* The official page uploads the picture already scaled to the base frame
     (sendable(picture, frameNow)); we load the wired file as-is and add the
     equivalent ImageScale only when the base frame scaled the picture. */
  let source = o("load");
  if (base.ow !== w || base.oh !== h) {
    g.base = {
      class_type: "ImageScale",
      inputs: { image: o("load"), upscale_method: "lanczos", width: base.ow, height: base.oh, crop: "disabled" }
    };
    source = o("base");
  }
  const src = f.fit ? o("fit") : source;
  if (f.fit) {
    g.fit = {
      class_type: "ImageScale",
      inputs: { image: source, upscale_method: "lanczos", width: f.ow, height: f.oh, crop: "disabled" }
    };
  }
  g.small = {
    class_type: "ImageScale",
    inputs: { image: source, upscale_method: "lanczos", width: wk.sw, height: wk.sh, crop: "disabled" }
  };
  g.pad = {
    class_type: "ImagePadForOutpaint",
    inputs: { image: o("small"), left: wk.l, top: wk.t, right: wk.r, bottom: wk.b, feathering: 0 }
  };
  const lead = h3 ? H3_TRIGGER : TRIGGER;
  let words = prompt ? `${lead} Scene: ${sayIt(prompt)}.` : lead;
  if (describe) {
    const seen = RECIPE[h3 ? "cloud" : where].pixels;
    const look = wk.sw * wk.sh > seen ? "view" : "small";
    if (look === "view") {
      g.view = {
        class_type: "ImageScaleToTotalPixels",
        inputs: { image: source, upscale_method: "lanczos", megapixels: Math.round(seen / 1e4) / 100, resolution_steps: 1 }
      };
    }
    g.reader = readerNode();
    g.describe = {
      class_type: "TextGenerateV2",
      inputs: {
        clip: o("reader"),
        prompt: askOf(prompt),
        max_length: 300,
        "images.image1": o(look),
        ...READ_SAMPLING
      }
    };
    g.join = {
      class_type: "StringConcatenate",
      inputs: { string_a: lead, string_b: o("describe"), delimiter: " Scene: " }
    };
    words = o("join");
  }
  if (h3) {
    g.text = {
      class_type: "MiniMaxH3ImageConditioning",
      inputs: { clip: o("clip"), vae: o("vae"), prompt: words, width: wk.W, height: wk.H, "images.image_0": o("pad") }
    };
    g.blank = { class_type: "ConditioningZeroOut", inputs: { conditioning: o("text") } };
  } else {
    g.text = {
      class_type: "TextEncodeQwenImage21",
      inputs: { clip: o("clip"), vae: o("vae"), prompt: words, negative_prompt: "", resolution: 0, "images.image_1": o("pad") }
    };
  }
  let latent = h3 ? o("text", 1) : o("text", 2);
  const amount = clampCount(count);
  if (amount > 1) {
    g.many = { class_type: "RepeatLatentBatch", inputs: { samples: latent, amount } };
    latent = o("many");
  }
  g.sample = {
    class_type: "KSampler",
    inputs: {
      model: h3 ? o("lora") : o("model"),
      seed,
      steps: tune.steps,
      cfg: 1,
      sampler_name: tune.sampler,
      scheduler: tune.scheduler,
      positive: o("text"),
      negative: h3 ? o("blank") : o("text", 1),
      latent_image: latent,
      denoise: 1
    }
  };
  g.decode = { class_type: "VAEDecode", inputs: { samples: o("sample"), vae: o("vae") } };
  g.rgb = { class_type: "SplitImageWithAlpha", inputs: { image: o("decode") } };
  if (wk.crop) {
    g.box = {
      class_type: "PrimitiveBoundingBox",
      inputs: { x: wk.crop.x, y: wk.crop.y, width: f.w, height: f.h }
    };
    g.size = { class_type: "ImageCropV2", inputs: { image: o("rgb"), crop_region: o("box") } };
  } else {
    g.size = {
      class_type: "ImageScale",
      inputs: { image: o("rgb"), upscale_method: "lanczos", width: f.w, height: f.h, crop: "disabled" }
    };
  }
  g.whole = { class_type: "SolidMask", inputs: { value: 1, width: f.ow, height: f.oh } };
  g.edge = {
    class_type: "FeatherMask",
    inputs: { mask: o("whole"), left: wk.fade.l, top: wk.fade.t, right: wk.fade.r, bottom: wk.fade.b }
  };
  g.put = {
    class_type: "ImageCompositeMasked",
    inputs: { destination: o("size"), source: src, x: f.x, y: f.y, resize_source: false, mask: o("edge") }
  };
  g.save = { class_type: "SaveImage", inputs: { images: o("put"), filename_prefix: outPrefix(spec.name, "Extend") } };
  return g;
}

/* The stored image pick as the build arguments (first wired image). */
export function imageOf(data) {
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs : [];
  const raw = list.find((r) => r && r.name && (r.kind === "image" || !r.kind));
  if (!raw) return null;
  return {
    ...raw,
    name: raw.name,
    filename: raw.filename || raw.name,
    w: Number(raw.w) > 0 ? Number(raw.w) : 0,
    h: Number(raw.h) > 0 ? Number(raw.h) : 0
  };
}

/* One wired picture; Extend needs it before Generate. */
export function pickRulesOf(id) {
  const m = modelOf(id);
  return {
    kind: "image",
    id: m.id,
    name: m.name,
    refs: 1,
    files: 1,
    clips: null,
    audios: null,
    start: false,
    end: undefined,
    needsImage: true,
    extend: true
  };
}

/* Read the node's persisted composer fields into the buildGraph args. */
export function tuneOf(engine, { sampler, scheduler, steps } = {}) {
  const base = RECIPE[specOf(engine).where];
  if (!base) return null;
  /* Shipped defaults → global overrides → node's explicit values. */
  const defSampler = paramOverride(engine, "sampler");
  const defScheduler = paramOverride(engine, "scheduler");
  const defSteps = Number(paramOverride(engine, "steps"));
  const defaultSampler = SAMPLERS.includes(defSampler) ? defSampler : "euler";
  const defaultScheduler = SCHEDULERS.includes(defScheduler) ? defScheduler : "simple";
  const defaultSteps = Number.isFinite(defSteps) && defSteps > 0
    ? Math.min(100, Math.max(1, Math.round(defSteps))) : base.steps;
  const n = Number(steps);
  const custom = Number.isFinite(n) && String(steps ?? "").trim() !== "" && n > 0;
  return {
    sampler: SAMPLERS.includes(sampler) ? sampler : defaultSampler,
    scheduler: SCHEDULERS.includes(scheduler) ? scheduler : defaultScheduler,
    steps: custom ? Math.min(100, Math.max(1, Math.round(n))) : defaultSteps
  };
}

export function planOf(data, promptText) {
  const spec = modelOf(data?.studioModel);
  const engine = spec.id;
  const size = sizeNowOf(engine, data?.studioSize);
  const pic = imageOf(data);
  const w = pic && pic.w > 0 ? pic.w : 1024;
  const h = pic && pic.h > 0 ? pic.h : 1024;
  const shape = shapeNowOf(data?.studioExtendShape);
  const stored = normalizePads(w, h, data?.studioExtendPads);
  const pads = stored || shapedPads(w, h, shape, 0.5, 0.5, 1);
  /* Extend the Picture produces a single result; the count control was
     retired, so ignore any stale studioCount left in saved node data. */
  const count = 1;
  const seedText = data?.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seed = seedText !== "" ? Number(seedText) % MAX_SEED : Math.floor(Math.random() * MAX_SEED);
  const prompt = String(promptText || "");
  return {
    engine,
    size,
    picture: { w, h },
    pads,
    shape,
    prompt,
    count,
    seed,
    seedText,
    describe: !prompt.trim(),
    sampler: typeof data?.studioSampler === "string" ? data.studioSampler : "",
    scheduler: typeof data?.studioScheduler === "string" ? data.studioScheduler : "",
    steps: Number(data?.studioSteps) || 0,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode) ? data.studioSeedMode : "random"
  };
}

/** Run-loop entry: node data + prompt text + resolved input file name +
    wired LoRA stack -> API graph. External LoRAs graft onto the base model
    chain right after the official outpaint LoRA, like the Studio image node. */
export function buildStudioImageExtendPrompt(data, promptText, fileName, externalLoras = []) {
  const plan = planOf(data, promptText);
  const graph = buildGraph({
    engine: plan.engine,
    file: String(fileName || ""),
    picture: plan.picture,
    pads: plan.pads,
    prompt: plan.prompt,
    count: plan.count,
    seed: plan.seed,
    size: plan.size,
    describe: plan.describe,
    sampler: plan.sampler,
    scheduler: plan.scheduler,
    steps: plan.steps
  });
  const loras = (externalLoras || []).filter((e) => e && e.name && e.enabled !== false);
  for (let i = 0; i < loras.length; i += 1) {
    const lora = loras[i];
    const targets = Object.keys(graph).filter((id) => {
      const node = graph[id];
      return node && (node.class_type === "QwenImage21Cache" || node.class_type === "KSampler");
    });
    for (const id of targets) {
      const from = graph[id].inputs.model;
      const lid = "user_lora_" + i + "_" + id;
      graph[lid] = {
        class_type: "LoraLoaderModelOnly",
        inputs: { model: from, lora_name: lora.name, strength_model: Number(lora.strength) || 1 }
      };
      graph[id].inputs.model = [lid, 0];
    }
  }
  const out = resultSizeOf(plan.picture, plan.pads, plan.engine, plan.size);
  return {
    graph,
    model: plan.engine,
    ratio: null,
    size: plan.size,
    seconds: null,
    seeds: [String(plan.seed)],
    count: plan.count,
    width: out.w,
    height: out.h,
    pads: plan.pads,
    shape: plan.shape,
    seedMode: plan.seedMode
  };
}
