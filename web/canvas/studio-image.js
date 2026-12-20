import { FIBO_EDIT_SYSTEM, FIBO_NEGATIVE } from "./fibo-guides.js";
import { outPrefix } from "./studio-output-paths.js";

/* Global per-model default overrides (set in Settings → Model Manager).
   Reads NS.prefs lazily so the module never touches prefs at import time. */
const paramOverride = (id, param) =>
  (typeof window !== "undefined" && window.InfCanvas?.prefs?.modelParamOverride)
    ? window.InfCanvas.prefs.modelParamOverride("image", id, param) : undefined;

/* Studio image generator: faithful port of the official Image and Video
   Studio "Open weight models" image engine (desktop app source).

   Everything here mirrors the native app: the model table (sizes, default
   size, rounding, sampling settings, turbo availability, reference limits),
   the code-built ComfyUI API graphs (GRPAPHS + buildGraph, including the
   custom-sampler path for Qwen Turbo and Ideogram's scheduler), the Enhance
   prompt rewriter (TextGenerateV2 + PreviewAny), and the desktop composer's
   catalog metadata (ratio names, LoRA compatibility, seed modes, limits).

   Only local ComfyUI execution is targeted; model file names match the files
   installed under ComfyUI's shared models folders. Nothing here touches the
   backend workflow store. */

const KINDS = {
  unet: ["diffusion_models", "UNETLoader", "unet_name"],
  text: ["text_encoders", "CLIPLoader", "clip_name"],
  vae: ["vae", "VAELoader", "vae_name"],
  lora: ["loras", "LoraLoaderModelOnly", "lora_name"],
  ckpt: ["checkpoints", "CheckpointLoaderSimple", "ckpt_name"],
};

function fileOf(kind, name, label, size) {
  const [folder, node, field] = KINDS[kind];
  return { folder, node, field, name, label, size };
}

const FILES = {
  moss: fileOf("unet", "moss_image_sft_int8_convrot.safetensors", "MOSS Image", 5413698958),
  /* MOSS Base is the same-size sibling unet; SFT stays the edit/refs weights. */
  mossBase: fileOf("unet", "moss_image_base_int8_convrot.safetensors", "MOSS Image Base", 5413698958),
  mossText: fileOf("text", "qwen3.5_9b_w4a8_gptq.safetensors", "its text encoder", 7343591088),
  mossVae: fileOf("vae", "flux2-vae_small.safetensors", "its VAE", 249521340),
  mossEdit: fileOf("lora", "moss_image_edit_lora_rank_64_bf16.safetensors", "the edit LoRA", 297382216),
  h3: fileOf("unet", "minimax_h3_image_pruned_int8_convrot.safetensors", "MiniMax H3 Image", 20979314802),
  h3Text: fileOf("text", "qwen3vl_32b_minimax_h3_int8_convrot.safetensors", "its text encoder", 27141342152),
  h3Vae: fileOf("vae", "minimax_h3_image_vae_fp16.safetensors", "its VAE", 1168505312),
  qwen: fileOf("unet", "qwen_image_2.1_int8_convrot.safetensors", "Qwen Image 2.1", 7256783064),
  qwenTurbo: fileOf("unet", "qwen_image_2.1_turbo_int8_convrot.safetensors", "Qwen Image 2.1 Turbo", 7256787829),
  qwenText: fileOf("text", "qwen3vl_8b_int8_convrot.safetensors", "its text encoder", 9350798360),
  qwenVae: fileOf("vae", "qwen_image_2.1_vae_bf16.safetensors", "its VAE", 675509688),
  krea: fileOf("unet", "krea2_turbo_int8_convrot.safetensors", "Krea 2", 13492686496),
  kreaText: fileOf("text", "qwen3vl_4b_fp8_scaled.safetensors", "its text encoder", 5242467968),
  kreaVae: fileOf("vae", "qwen_image_vae.safetensors", "its VAE", 253806246),
  /* Klein weights use the installed hyphen spelling. Matches the official
     Image and Video Studio templates: the regular build points at the *base*
     weights (image_flux3_klein_t2i / _image_edit), the distilled/Turbo build
     at the non-base weights (image_flux3_klein_distilled_*). Two distinct
     files — giving both the same name collapsed the Turbo row in the
     model manager's filename-keyed unionFiles() and loaded the wrong unet.
     The model catalog lists both regardless of what is installed locally. */
  flux: fileOf("unet", "flux3-image-klein-base-int8-convrot.safetensors", "FLUX 3 Klein", 5807427339),
  fluxTurbo: fileOf("unet", "flux3-image-klein-int8-convrot.safetensors", "FLUX 3 Klein Turbo", 5827874779),
  fluxText: fileOf("text", "qwen3vl_4b_int8_convrot.safetensors", "its text encoder", 4858559240),
  fluxVae: fileOf("vae", "flux2-vae.safetensors", "its VAE", 336211292),
  sensenova: fileOf("ckpt", "sensenova_u1.6_8b_mot_int8_convrot.safetensors", "SenseNova U1.6", 17628895236),
  sensenovaTurbo: fileOf("lora", "sensenova_u1.6_8b_mot_8step_lora_bf16.safetensors", "the Turbo LoRA", 814855596),
  zimage: fileOf("unet", "z_image_turbo_int8_convrot.safetensors", "Z-Image Turbo", 6201001296),
  /* Native names the fp8_mixed build; this install carries the bf16 file. */
  zimageText: fileOf("text", "qwen_3_4b.safetensors", "its text encoder", 5631994051),
  zimageVae: fileOf("vae", "ae.safetensors", "its VAE", 335304388),
  ideogram: fileOf("unet", "ideogram_4.6_int8_convrot.safetensors", "Ideogram 4.6 Dev", 9588217306),
  ideogramText: fileOf("text", "qwen3vl_8b_int8_convrot.safetensors", "its text encoder", 9350798360),
  ideogramVae: fileOf("vae", "flux2-vae.safetensors", "its VAE", 336211292),
  ideogramMagic: fileOf("lora", "qwen3vl_8b_ideogram_4.6_magic_prompt_lora_bf16.safetensors", "the Magic prompt LoRA", 840052936),
  /* Fibo 2.0 ships as two separate edit weights (not one Turbo toggle):
     Dev runs 50 steps / CFG 5, Turbo is its 4-step / CFG-1 distillation.
     Both use Qwen3-VL-4B as the generation encoder and the FLUX.2 VAE.
     The prompt enhancer is a split graph using the shared qwen3.5 reader. */
  fiboDev: fileOf("unet", "fibo2_dev_int8_convrot.safetensors", "Fibo 2.0 Dev", 8408562474),
  fiboTurbo: fileOf("unet", "fibo2_edit_turbo_int8_convrot.safetensors", "Fibo 2.0 Turbo", 8408562474),
  fiboText: fileOf("text", "qwen3vl_4b_bf16.safetensors", "its text encoder", 8875719384),
  fiboVae: fileOf("vae", "flux2-vae.safetensors", "its VAE", 336211292),
};

export const SIDES = { "1k": 1024, "1.5k": 1536, "2k": 2048, "4k": 4096 };

export const SAMPLERS = [
  "euler", "euler_ancestral", "er_sde", "dpmpp_2m", "dpmpp_2m_sde",
  "dpmpp_sde", "res_multistep", "lcm", "uni_pc", "heun",
  "dpmpp_2s_ancestral", "dpmpp_3m_sde", "ddim", "deis", "sa_solver",
];

export const SCHEDULERS = [
  "simple", "normal", "karras", "exponential", "sgm_uniform", "beta",
  "linear_quadratic", "kl_optimal", "ddim_uniform",
];

const ALL = ["steps", "cfg", "sampler", "scheduler"];
const NO_CFG = ["steps", "sampler", "scheduler"];
const setOf = (steps, cfg, sampler = "euler", scheduler = "simple") => ({
  steps, cfg, sampler, scheduler,
});

/* Native OPEN_IMAGES table, in the app's own display order. */
export const MODELS = {
  moss: {
    id: "moss",
    name: "MOSS Image",
    maker: "MOSS",
    version: "0.42.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 16,
    turbo: false,
    refs: { max: 4, version: "0.43.0", sizes: ["1k"], tag: (n) => `image ${n}` },
    settings: (turbo, refs) => (refs ? setOf(30, 4, "euler", "normal") : setOf(25, 2.5, "er_sde")),
    advanced: () => [...ALL],
    files: ({ refs, base } = {}) => [
      base && !refs ? FILES.mossBase : FILES.moss, FILES.mossText, FILES.mossVae,
      ...(refs ? [FILES.mossEdit] : []),
    ],
    /* Edit (refs) is SFT-only: the base unet has no edit-LoRA recipe. */
    baseFor: (base, refs) => !!base && !refs,
  },
  h3: {
    id: "h3",
    name: "MiniMax H3 Image",
    maker: "MiniMax",
    version: "0.45.0",
    sizes: ["1k", "1.5k", "2k", "4k"],
    size: "2k",
    round: 32,
    turbo: false,
    refs: { max: 16, version: "0.45.0", tag: (n) => `<Picture ${n}>` },
    settings: () => setOf(6, 1),
    advanced: () => [...NO_CFG],
    files: () => [FILES.h3, FILES.h3Text, FILES.h3Vae],
  },
  ideogram: {
    id: "ideogram",
    name: "Ideogram 4.6 Dev",
    maker: "Ideogram",
    version: "0.48.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "1.5k",
    round: 32,
    turbo: false,
    refs: { max: 4, version: "0.48.0", tag: (n) => `image ${n}` },
    settings: () => setOf(12, 1, "euler", null),
    advanced: () => ["steps", "sampler"],
    files: () => [FILES.ideogram, FILES.ideogramText, FILES.ideogramVae, FILES.ideogramMagic],
  },
  qwen: {
    id: "qwen",
    name: "Qwen Image 2.1",
    maker: "Qwen",
    version: "0.39.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 32,
    turbo: true,
    refs: { max: 10, version: "0.44.0", tag: (n) => `<image${n}>` },
    settings: (turbo) => (turbo ? setOf(8, 1, "euler", null) : setOf(25, 1)),
    advanced: (turbo) => (turbo ? ["sampler"] : [...ALL]),
    files: ({ turbo } = {}) => [turbo ? FILES.qwenTurbo : FILES.qwen, FILES.qwenText, FILES.qwenVae],
  },
  krea: {
    id: "krea",
    name: "Krea 2 Turbo",
    maker: "Krea",
    version: "0.26.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 8,
    turbo: false,
    settings: () => setOf(8, 1),
    advanced: () => [...NO_CFG],
    files: () => [FILES.krea, FILES.kreaText, FILES.kreaVae],
  },
  flux: {
    id: "flux",
    name: "FLUX 3 Klein",
    maker: "Black Forest Labs",
    version: "0.41.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 16,
    turbo: true,
    refs: { max: 4, version: "0.44.0", tag: (n) => `<ref_image_${n - 1}>` },
    settings: (turbo) => (turbo ? setOf(16, 1) : setOf(50, 3.5)),
    advanced: (turbo) => [...(turbo ? NO_CFG : ALL)],
    files: ({ turbo } = {}) => [turbo ? FILES.fluxTurbo : FILES.flux, FILES.fluxText, FILES.fluxVae],
  },
  sensenova: {
    id: "sensenova",
    name: "SenseNova U1.6",
    maker: "SenseTime",
    version: "0.46.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "2k",
    round: 32,
    turbo: true,
    refs: { max: 4, version: "0.46.0", tag: (n) => `image ${n}` },
    settings: (turbo) => (turbo ? setOf(8, 1) : setOf(50, 4)),
    advanced: (turbo) => [...(turbo ? NO_CFG : ALL)],
    files: ({ turbo } = {}) => [FILES.sensenova, ...(turbo ? [FILES.sensenovaTurbo] : [])],
  },
  zimage: {
    id: "zimage",
    name: "Z-Image Turbo",
    maker: "Tongyi-MAI",
    version: "0.11.0",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 16,
    turbo: false,
    settings: () => setOf(8, 1, "res_multistep"),
    advanced: () => [...NO_CFG],
    files: () => [FILES.zimage, FILES.zimageText, FILES.zimageVae],
  },
  fibo: {
    id: "fibo",
    name: "Fibo 2.0",
    maker: "BRIA",
    version: "2.0.0",
    sizes: ["1k", "1.5k"],
    size: "1k",
    round: 16,
    /* One card with the node's Turbo switch: Dev is the default, Turbo swaps
       the unet / sampling / negative caption; both cap at 1.5k. */
    turbo: true,
    turboDefault: true,
    fastSizes: ["1k", "1.5k"],
    editOnly: true,
    refs: { max: 5, version: "2.0.0" },
    settings: (turbo) => (turbo ? setOf(4, 1) : setOf(50, 5)),
    advanced: (turbo) => (turbo ? [...NO_CFG] : [...ALL]),
    files: ({ turbo } = {}) => [
      turbo ? FILES.fiboTurbo : FILES.fiboDev, FILES.fiboText, FILES.fiboVae,
    ],
  },
};

export const READER_FILES = [FILES.mossText];

export const includedLoras = (modelId, turbo, refs = false, base = false) =>
  (MODELS[modelId]?.files({ turbo, refs, base }) ?? [])
    .filter((f) => f.folder === "loras")
    .map((f) => f.name);

/* ------------------------------ catalog ------------------------------ */

export const RATIO_NAMES = {
  auto: "Auto", "1:1": "Square", "16:9": "Widescreen", "9:16": "Vertical",
  "4:3": "Classic", "3:4": "Traditional", "3:2": "Standard", "2:3": "Portrait",
  "5:4": "Landscape", "4:5": "Portrait",
  "21:9": "Ultrawide", "9:21": "Tall", "2:1": "Horizontal", "1:2": "Vertical",
  "32:9": "Super Ultrawide",
};

export const IMAGE_RATIOS = [
  "1:1", "32:9",
  "1:2", "2:1",
  "2:3", "3:2",
  "3:4", "4:3",
  "4:5", "5:4",
  "9:16", "16:9",
  "9:21", "21:9",
];
export const RATIOS = IMAGE_RATIOS;

export const QUALITY_NAMES = { low: "Low", medium: "Medium", high: "High", xhigh: "Extra high", max: "Max" };
export const MAX_COUNT = 4;

export const SEED_MODE_KEYS = ["random", "fixed", "up", "down"];
export const SEED_MODES = {
  random: ["studio.seedRandom", "Randomize Value"],
  fixed: ["studio.seedFixed", "Fixed Value"],
  up: ["studio.seedUp", "Increment Value"],
  down: ["studio.seedDown", "Decrement Value"],
};

export const MAX_SEED = 2 ** 31;

export const LORA_MIN = 0;
export const LORA_MAX = 2;
export const LORA_STEP = 0.05;
export const LORA_MOST = 3;

export const LORA_FOR = {
  moss: { bases: ["MOSS Image"], names: /moss/i },
  h3: { bases: ["MiniMax H3 Image"], names: /minimax[\W_]*h3[\W_]*image/i },
  ideogram: { bases: [], names: /ideogram[\W_]*4\.6/i },
  qwen: { bases: [], names: /qwen[\W_]*image[\W_]*2\.1/i },
  krea: { bases: ["Krea 2"], names: /krea[\W_]*2/i },
  flux: { bases: [], names: /flux[\W_]*3/i },
  sensenova: { bases: [], names: /sensenova/i },
  zimage: { bases: ["ZImageTurbo"], names: /z[\W_]*image/i },
  fibo: { bases: [], names: /fibo[\W_]*2/i },
};

export const OPEN_IMAGE_ORDER = ["h3", "ideogram", "krea", "moss", "qwen", "sensenova", "flux", "zimage", "fibo"];
/* No model is flagged "new" in the picker — H3 Image / Ideogram launched
   with one but the badge is gone now. Keep the list empty rather than
   dropping the tag mechanism from the template. */
const OPEN_NEW = [];

/* Display catalog: one row per open-weight image model, in the native
   order, with the fields the composer reads (refs max, turbo support, ...). */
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
    ratios: IMAGE_RATIOS,
    ratio: "1:1",
    sizes: m.sizes,
    size: m.size,
    round: m.round,
    refs: m.refs?.max ?? 0,
    refSizes: m.refs?.sizes,
    refVersion: m.refs?.version,
    turbo: !!m.turbo,
    turboDefault: m.turboDefault !== false,
    fastSizes: m.fastSizes,
    writer: true,
    needsImage: !!m.editOnly,
    tag: OPEN_NEW.includes(id) ? "new" : "",
  };
});

export const DEFAULT_MODEL = OPEN_IMAGE_ORDER[0];

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));

/* Catalog row (UI) vs. native engine spec (graphs/settings). */
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];

export const sizeName = (m, size) => (size === "auto" ? "" : String(size).toUpperCase());
export const ratiosFor = (m) => (m.group === "open" ? m.ratios : m.ratios || IMAGE_RATIOS);

export const takesLoras = (m) => !!m && m.group === "open" && m.kind === "image";

export const shortName = (name) => String(name).replace(/\.safetensors$/i, "");

/* ----------------------------- studio node state ----------------------------- */

/* The dedicated Studio node carries `data.studio = true`; the video sibling
   adds `studioKind: "video"`. Old workflow-backed image generators keep
   their own panel. */
export function isStudioImage(data) {
  return !!data && data.studio === true
    && data.studioKind !== "video" && data.studioKind !== "video_extend"
    && data.studioKind !== "image_extend"
    && data.studioKind !== "remove_background"
    && data.studioKind !== "image_upscale"
    && data.studioKind !== "video_upscale"
    && data.studioKind !== "video_interpolate"
    && data.studioKind !== "audio" && data.studioKind !== "text";
}

export function ratioOf(value) {
  return IMAGE_RATIOS.includes(String(value)) ? String(value) : "1:1";
}

export function ratioStart(m, size = m.size) {
  const ratios = ratiosFor(m, size);
  return ratios.includes("auto") ? "auto" : ratios.includes(m.ratio) ? m.ratio : ratios[0];
}

export function sizeOf(modelId, ratio, size) {
  const spec = MODELS[modelId] || MODELS[DEFAULT_MODEL];
  const side = SIDES[size] ?? SIDES[spec.size];
  const raw = String(ratio ?? "");
  const dims = /^[\d.]+:[\d.]+$/.test(raw) ? raw.split(":").map(Number) : [1, 1];
  const a = dims[0] || 1;
  const b = dims[1] || 1;
  const fit = (shape) =>
    Math.round(Math.sqrt(side * side * shape) / spec.round) * spec.round;
  return [fit(a / b), fit(b / a)];
}

const WIDEST = 4;

/* The size of an edit: the first reference image's shape at the area of the
   chosen size, kept between 1:4 and 4:1 (native refSize). */
export function refSize(modelId, size, width, height, fast = false) {
  const spec = MODELS[modelId] || MODELS[DEFAULT_MODEL];
  const sizes = sizesFor(spec, true, fast);
  const shape = Math.min(WIDEST, Math.max(1 / WIDEST, width / height || 1));
  return sizeOf(modelId, `${shape}:1`, sizes.includes(size) ? size : sizes[0]);
}

/* A prompt's `@image1` tags as the words the model reads for its reference images. */
export function refPrompt(modelId, prompt) {
  const tag = (MODELS[modelId] || MODELS[DEFAULT_MODEL]).refs?.tag;
  return tag ? prompt.replace(/@image(\d+)/gi, (_, n) => tag(Number(n))) : prompt;
}

export function seedsFor(count) {
  return Array.from({ length: count }, () => Math.floor(Math.random() * MAX_SEED));
}

/* Open models use the typed seed (running +1 per image in the batch);
   empty seed = fresh random values. */
export function seedsOf(modelId, seed, count) {
  const spec = MODELS[modelId] || MODELS[DEFAULT_MODEL];
  const m = modelOf(modelId);
  if (m.group === "open" && seed !== "" && seed != null) {
    const base = Number(seed) || 0;
    return Array.from({ length: count }, (_, i) => (base + i) % MAX_SEED);
  }
  return seedsFor(count);
}

/* Native seedAfterRun(kind, used, count): advance the seed field after a run
   according to the chosen mode. Returns the next seed string. */
export function seedAfterRun(mode, used, count) {
  const next = {
    random: "",
    fixed: used,
    up: (used + count) % MAX_SEED,
    down: (used - count + MAX_SEED) % MAX_SEED,
  }[mode];
  return next === "" || next == null ? "" : String(next);
}

export function stepStrength(n, by) {
  return Math.round(Math.min(LORA_MAX, Math.max(LORA_MIN, (Number.isFinite(n) ? n : 1) + by)) * 100) / 100;
}

export function strengthOf(text) {
  return String(text).trim() === "" ? NaN : Number(String(text).trim().replace(",", "."));
}

export function loraFits(name, m) {
  const rule = LORA_FOR[m.engine];
  if (!rule) return true;
  return rule.names.test(name);
}

export function lorasRun(modelId, turbo, loras) {
  const m = modelOf(modelId);
  if (!takesLoras(m)) return [];
  const included = includedLoras(m.engine, !!turbo);
  return (loras || []).filter(({ name }) => !included.includes(name));
}

export function sizesFor(m, hasRefs, fast = false) {
  const sizes = hasRefs && m.refSizes ? m.refSizes : m.sizes;
  /* The Turbo switch can narrow the size list (Fibo caps both builds at 1.5k). */
  return fast && m.fastSizes ? m.fastSizes : sizes;
}

export function sizeNow(m, size, hasRefs, fast = false) {
  const sizes = sizesFor(m, hasRefs, fast);
  return sizes.includes(size) ? size : sizes[0];
}

/* ------------------------------- graph builders ------------------------------- */

const o = (id, i = 0) => [id, i];

const MOSS_NEGATIVE = "nsfw, worst quality, bad anatomy, watermark, jpeg artifact";
const QWEN_TURBO_SIGMAS =
  "1.0, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534, 0.414568, 0";
const DESCRIBE_ASK =
  "Describe this image as one detailed text-to-image prompt that would recreate it. Cover the subject, the setting, the style or medium, the lighting, the colors and the composition. Write a single paragraph. Return only the prompt itself, with no preamble, no labels and no quotation marks around it.";

const ENHANCE_SYSTEM = `You are a prompt engineer for an image generation model. The user sends a short, rough request, sometimes with brand names or exact copy to render. Expand it into a detailed, self-contained English caption that can go straight into the image model, and make every piece of visible text appear verbatim.

Output only the caption. No title, preamble, explanation, alternatives, questions, code fences, or restatement of these instructions.

Opening: always start the caption with the medium and the subject, for example "Anime-style digital illustration of ...", "Studio photograph of ...", "Mixed-media poster of ...". Never start with a verb.

Hard rule: the caption always describes the finished picture as it looks. It is never an instruction and never a report of what changed.

Preserve everything the user specifies: number of subjects, identity, action, clothing, style, era, composition, palette, exclusions, and any copy they quote. Add only plausible visual detail the user left open. If the request is already a long, detailed prompt, keep all of it and only fill the gaps.

Build the caption from these eight facets. Cover a facet only when the scene has content for it; skip it rather than inventing, and never repeat one to pad length:

1. Subject: appearance, age range, build, hairstyle, each garment and its material, accessories, skin or surface texture.
2. Action: body orientation, limb positions, weight distribution, what the hands are doing, gaze, expression. The pose must hold in a single frame and never contradict itself.
3. Space: what sits in the foreground, midground and background, relative positions, occlusion, distances, and what appears at the frame edges.
4. Setting: architecture and interior elements, furniture, props, signs of use, and the details that place the scene in a time and place (signage, windows, road surface, weather).
5. Framing: shot size, camera height, viewing angle (level, high, low), perspective strength, where the subject sits in the frame, and the empty space around it.
6. Light: direction and height of the key light, hardness, color temperature, any practical sources (neon, window light, screens), and how the light falls on skin, fabric, glass, metal and wet ground.
7. Tone: palette, contrast, grain, medium (digital, film, print, 3D render, painting), texture detail, atmosphere.
8. Text: see the next section. This is the most common failure point.

Text rules:
- Keep the user's wording verbatim in its original language and write the full string inside double quotes. Never rewrite, translate, shorten, or paste the same copy twice.
- For each text block state: exact content, carrier (sign, poster, card face, packaging, screen), position and relative size, typeface style and color, and legibility (clearly readable, slightly blurred, partly occluded).
- When the user gives no copy but the scene clearly needs text (signs, menus, cards, interfaces), author short, scene-appropriate specific wording and give it verbatim. Never write placeholders such as "headline here" or "some text".

Writing:
- Flowing natural language, ordered by space or by the viewer's eye, in two to four paragraphs. No tag soup, no "masterpiece, 8k, best quality", no empty quality words.
- Every sentence must add new visible information. Never restate a feature to reach length, and never drop a key detail just to stay brief.
- Length: aim for 150 to 300 words for a single-subject scene and up to 450 for posters, cards, multi-subject scenes and text-heavy layouts. A one-word request still gets a full caption.
- Describe only what is visible. No tool steps or generation parameters.
- Never repeat any size, ratio, resolution or canvas information in the caption.`;

const sampled = (temperature, topK, topP, minP, repeat, presence, seed) => ({
  sampling_mode: "on",
  "sampling_mode.temperature": temperature,
  "sampling_mode.top_k": topK,
  "sampling_mode.top_p": topP,
  "sampling_mode.min_p": minP,
  "sampling_mode.repetition_penalty": repeat,
  "sampling_mode.presence_penalty": presence,
  "sampling_mode.seed": seed,
});

const unet = (file) => ({
  class_type: "UNETLoader",
  inputs: { unet_name: file.name, weight_dtype: "default" },
});
const clip = (file, type) => ({
  class_type: "CLIPLoader",
  inputs: { clip_name: file.name, type, device: "default" },
});
const vae = (file) => ({
  class_type: "VAELoader",
  inputs: { vae_name: file.name },
});
const encode = (from, text) => ({
  class_type: "CLIPTextEncode",
  inputs: { clip: from, text },
});
function withLoras(g, model, from, loras = []) {
  let m = model;
  let c = from;
  loras.forEach(({ name, strength }, i) => {
    const id = `lora${i + 1}`;
    g[id] = {
      class_type: "LoraLoader",
      inputs: {
        model: m,
        clip: c,
        lora_name: name,
        strength_model: strength,
        strength_clip: strength,
      },
    };
    m = o(id);
    c = o(id, 1);
  });
  return [m, c];
}
const blank = (class_type, width, height) => ({
  class_type,
  inputs: { width, height, batch_size: 1 },
});
const MOST_PIXELS = 16;
function pictures(g, names, { width, height, round }) {
  const megapixels = Math.min(MOST_PIXELS, (width * height) / (1024 * 1024));
  return names.map((name, i) => {
    const n = i + 1;
    g[`ref${n}`] = { class_type: "LoadImage", inputs: { image: name } };
    g[`fit${n}`] = i
      ? {
          class_type: "ImageScaleToTotalPixels",
          inputs: {
            image: o(`ref${n}`),
            upscale_method: "lanczos",
            megapixels,
            resolution_steps: round,
          },
        }
      : {
          class_type: "ImageScale",
          inputs: {
            image: o(`ref${n}`),
            upscale_method: "lanczos",
            width,
            height,
            crop: "center",
          },
        };
    return o(`fit${n}`);
  });
}
const slots = (links, nameOf) =>
  Object.fromEntries(links.map((link, i) => [nameOf(i), link]));

const GRAPHS = {
  moss(g, { prompt, width, height, loras, refs, base, slg }) {
    /* Edit/refs is SFT-only; base weights apply to plain generation only. */
    g.unet = unet(base ? FILES.mossBase : FILES.moss);
    g.clip = clip(FILES.mossText, "moss_image");
    g.vae = vae(FILES.mossVae);
    if (refs.length) {
      g.edit = {
        class_type: "LoraLoaderModelOnly",
        inputs: {
          model: o("unet"),
          lora_name: FILES.mossEdit.name,
          strength_model: 1,
        },
      };
    }
    const [tuned, text] = withLoras(g, o(refs.length ? "edit" : "unet"), o("clip"), loras);
    const edit = (words) => ({
      class_type: "TextEncodeMOSSImageEdit",
      inputs: {
        clip: text,
        prompt: words,
        edit_format: "Moss-Image-Edit",
        image_strength: 1,
        vae: o("vae"),
        ...slots(refs, (i) => `images.image_${i}`),
      },
    });
    /* Refs force the legacy SLG recipe (end=1); without refs the manual
       button adds the official recipe (end=0.5). Either way one node only. */
    if (refs.length || slg) {
      g.slg = {
        class_type: "SkipLayerGuidanceDiTSimple",
        inputs: {
          model: tuned,
          double_layers: "",
          single_layers: "22",
          start_percent: 0,
          end_percent: refs.length ? 1 : 0.5,
        },
      };
    }
    const model = (refs.length || slg) ? o("slg") : tuned;
    g.positive = refs.length ? edit(prompt) : encode(text, prompt);
    g.negative = refs.length ? edit(MOSS_NEGATIVE) : encode(text, MOSS_NEGATIVE);
    g.latent = blank("EmptyFlux2LatentImage", width, height);
    return {
      model,
      positive: o("positive"),
      negative: o("negative"),
      latent: o("latent"),
      vae: o("vae"),
    };
  },

  h3(g, { prompt, width, height, loras, refs }) {
    g.unet = unet(FILES.h3);
    g.clip = clip(FILES.h3Text, "minimax");
    g.vae = vae(FILES.h3Vae);
    const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
    g.positive = {
      class_type: "MiniMaxH3ImageConditioning",
      inputs: {
        clip: text,
        vae: o("vae"),
        prompt,
        width,
        height,
        ...slots(refs, (i) => `images.image_${i + 1}`),
      },
    };
    g.negative = {
      class_type: "ConditioningZeroOut",
      inputs: { conditioning: o("positive") },
    };
    return {
      model,
      positive: o("positive"),
      negative: o("negative"),
      latent: o("positive", 1),
      vae: o("vae"),
    };
  },

  ideogram(g, { prompt, width, height, steps, seed, loras, refs }) {
    g.unet = unet(FILES.ideogram);
    g.clip = clip(FILES.ideogramText, "ideogram4");
    g.vae = vae(FILES.ideogramVae);
    const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
    g.magicLora = {
      class_type: "LoraLoader",
      inputs: {
        model: o("unet"),
        clip: o("clip"),
        lora_name: FILES.ideogramMagic.name,
        strength_model: 0,
        strength_clip: 1,
      },
    };
    g.magic = {
      class_type: "Ideogram46MagicPrompt",
      inputs: {
        clip: o("magicLora", 1),
        prompt,
        seed,
        max_length: 8192,
        temperature: 0.7,
        top_k: 20,
        top_p: 0.8,
        width,
        height,
        ...slots(refs, (i) => `images.image${i + 1}`),
      },
    };
    g.positive = encode(text, o("magic"));
    if (refs.length) {
      g.refs = {
        class_type: "ReferenceMultiLatent",
        inputs: {
          positive: o("positive"),
          vae: o("vae"),
          resolution: "keep resolution",
          ...slots(refs, (i) => `images.image${i}`),
        },
      };
    } else g.latent = blank("EmptyFlux2LatentImage", width, height);
    const conditioning = o(refs.length ? "refs" : "positive");
    return {
      latent: refs.length ? o("refs", 2) : o("latent"),
      vae: o("vae"),
      guide: { class_type: "BasicGuider", inputs: { model, conditioning } },
      schedule: {
        class_type: "Ideogram4Scheduler",
        inputs: { steps, width, height, mu: 1.25, std: 2.25, alpha: 0.25 },
      },
      finish: refs.length
        ? (image) => ({
            class_type: "Ideogram46Snapback",
            inputs: {
              image,
              reference: refs[0],
              change_threshold: 15,
              blur: 8,
              feather: 60,
              shade_match: true,
            },
          })
        : null,
    };
  },

  qwen(g, { turbo, prompt, width, height, loras, refs }) {
    g.unet = unet(turbo ? FILES.qwenTurbo : FILES.qwen);
    g.clip = clip(FILES.qwenText, "qwen_image");
    const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
    g.cache = {
      class_type: "QwenImage21Cache",
      inputs: { model, device: "auto", dtype: "default" },
    };
    g.vae = vae(FILES.qwenVae);
    g.positive = {
      class_type: "TextEncodeQwenImage21",
      inputs: {
        clip: text,
        prompt,
        negative_prompt: "",
        resolution: refs.length ? 0 : 1024,
        ...(refs.length ? { vae: o("vae") } : {}),
        ...slots(refs, (i) => `images.image_${i + 1}`),
      },
    };
    if (!refs.length) g.latent = blank("EmptyLatentImage", width, height);
    return {
      model: o("cache"),
      positive: o("positive"),
      negative: o("positive", 1),
      latent: refs.length ? o("positive", 2) : o("latent"),
      vae: o("vae"),
      sigmas: turbo ? QWEN_TURBO_SIGMAS : null,
    };
  },

  krea(g, { prompt, width, height, loras }) {
    g.unet = unet(FILES.krea);
    g.clip = clip(FILES.kreaText, "krea2");
    g.vae = vae(FILES.kreaVae);
    const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
    g.positive = encode(text, prompt);
    g.negative = {
      class_type: "ConditioningZeroOut",
      inputs: { conditioning: o("positive") },
    };
    g.latent = blank("EmptyLatentImage", width, height);
    return {
      model,
      positive: o("positive"),
      negative: o("negative"),
      latent: o("latent"),
      vae: o("vae"),
    };
  },

  flux(g, { turbo, prompt, width, height, loras, refs }) {
    g.unet = unet(turbo ? FILES.fluxTurbo : FILES.flux);
    g.clip = clip(FILES.fluxText, "flux3");
    g.vae = vae(FILES.fluxVae);
    const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
    g.positive = encode(text, prompt);
    g.negative = encode(text, "");
    g.latent = blank("EmptyFlux2LatentImage", width, height);
    if (refs.length) {
      g.refs = {
        class_type: "ReferenceMultiLatent",
        inputs: {
          positive: o("positive"),
          negative: o("negative"),
          vae: o("vae"),
          resolution: "keep resolution",
          ...slots(refs, (i) => `images.image${i}`),
        },
      };
    }
    return {
      model,
      positive: o(refs.length ? "refs" : "positive"),
      negative: refs.length ? o("refs", 1) : o("negative"),
      latent: o("latent"),
      vae: o("vae"),
    };
  },

  sensenova(g, { turbo, prompt, width, height, loras, refs }) {
    g.ckpt = {
      class_type: "CheckpointLoaderSimple",
      inputs: { ckpt_name: FILES.sensenova.name },
    };
    if (turbo) {
      g.turbo = {
        class_type: "LoraLoaderModelOnly",
        inputs: {
          model: o("ckpt"),
          lora_name: FILES.sensenovaTurbo.name,
          strength_model: 1,
        },
      };
    }
    const [model, text] = withLoras(g, o(turbo ? "turbo" : "ckpt"), o("ckpt", 1), loras);
    g.positive = encode(text, prompt);
    g.negative = encode(text, "");
    g.latent = blank("EmptyHiDreamO1LatentImage", width, height);
    if (refs.length) {
      g.refs = {
        class_type: "HiDreamO1ReferenceImages",
        inputs: {
          positive: o("positive"),
          negative: o("negative"),
          ...slots(refs, (i) => `images.image_${i + 1}`),
        },
      };
      g.cond = {
        class_type: "SenseNovaConditioning",
        inputs: {
          conditioning: o("refs"),
          clip: o("ckpt", 1),
          negative: o("refs", 1),
          task: "image",
          max_tokens: 1024,
        },
      };
    }
    return {
      model,
      positive: o(refs.length ? "cond" : "positive"),
      negative: refs.length ? o("cond", 2) : o("negative"),
      latent: o("latent"),
      vae: o("ckpt", 2),
    };
  },

  zimage(g, { prompt, width, height, loras }) {
    g.unet = unet(FILES.zimage);
    g.clip = clip(FILES.zimageText, "lumina2");
    const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
    g.shift = {
      class_type: "ModelSamplingAuraFlow",
      inputs: { model, shift: 3 },
    };
    g.vae = vae(FILES.zimageVae);
    g.positive = encode(text, prompt);
    g.negative = {
      class_type: "ConditioningZeroOut",
      inputs: { conditioning: o("positive") },
    };
    g.latent = blank("EmptySD3LatentImage", width, height);
    return {
      model: o("shift"),
      positive: o("positive"),
      negative: o("negative"),
      latent: o("latent"),
      vae: o("vae"),
    };
  },

  /* Fibo 2.0: the two builds differ only in weights / sampling / negative
     caption. TextEncodeFibo2 emits (positive, negative, latent), and with one
     reference the node itself pixel-aligns the edit to that image. */
  fibo(g, args) {
    const fast = !!args.turbo;
    return fiboGraph(g, {
      ...args,
      file: fast ? FILES.fiboTurbo : FILES.fiboDev,
      negative: fast ? "" : FIBO_NEGATIVE,
    });
  },
};

function fiboGraph(g, { file, negative, prompt, width, height, loras, refs }) {
  g.unet = unet(file);
  g.clip = clip(FILES.fiboText, "fibo2");
  g.vae = vae(FILES.fiboVae);
  const [model, text] = withLoras(g, o("unet"), o("clip"), loras);
  g.encode = {
    class_type: "TextEncodeFibo2",
    inputs: {
      prompt,
      negative_prompt: negative,
      width,
      height,
      batch_size: 1,
      clip: text,
      vae: o("vae"),
      ...slots(refs, (i) => `images.image_${i + 1}`),
    },
  };
  return {
    model,
    positive: o("encode"),
    negative: o("encode", 1),
    latent: o("encode", 2),
    vae: o("vae"),
  };
}

/**
 * Assemble a complete ComfyUI API prompt for a studio plan (native
 * openImageGraph). `seeds` is the per-image seed list; `loras` are external
 * LoRAs still to inject; `refs` are input image names.
 */
export function buildGraph({
  model, turbo, prompt, width, height, seeds,
  steps, cfg, sampler, scheduler, loras = [], refs = [],
  mossBase = false, mossSlg = false,
}) {
  const spec = MODELS[model] || MODELS[DEFAULT_MODEL];
  const fast = spec.turbo && Boolean(turbo);
  const asked = { steps, cfg, sampler, scheduler };
  const shown = refs.slice(0, spec.refs?.max ?? 0);
  const set = spec.settings(fast, shown.length > 0);
  for (const key of spec.advanced(fast)) {
    const v = asked[key];
    if (v === undefined || v === null || v === "") continue;
    /* 0 is the "follow the model recipe" sentinel (data.studioSteps / studioCfg
       start at 0 until the user edits the Advanced card, and tuneOf() already
       treats them as "use base"). Never let it override the shipped defaults:
       a KSampler with steps=0 fails ComfyUI validation ("smaller than min of 1").
       sampler/scheduler are strings, so the numeric guard never touches them. */
    if ((key === "steps" || key === "cfg") && !(Number(v) > 0)) continue;
    set[key] = v;
  }
  const g = {};
  const included = includedLoras(model, fast, shown.length > 0, mossBase);
  const part = GRAPHS[model](g, {
    turbo: fast,
    prompt: shown.length ? refPrompt(model, prompt) : prompt,
    width,
    height,
    steps: set.steps,
    seed: seeds[0],
    loras: loras.filter(({ name }) => !included.includes(name)),
    refs: pictures(g, shown, { width, height, round: spec.round }),
    base: model === "moss" && !!spec.baseFor?.(mossBase, shown.length > 0),
    slg: model === "moss" && !!mossSlg,
  });
  const custom = Boolean(part.sigmas || part.schedule);
  if (custom) {
    g.guide = part.guide ?? {
      class_type: "CFGGuider",
      inputs: {
        model: part.model,
        positive: part.positive,
        negative: part.negative,
        cfg: set.cfg,
      },
    };
    g.pick = {
      class_type: "KSamplerSelect",
      inputs: { sampler_name: set.sampler },
    };
    g.sigmas = part.schedule ?? {
      class_type: "ManualSigmas",
      inputs: { sigmas: part.sigmas },
    };
  }
  seeds.forEach((seed, i) => {
    const n = i + 1;
    if (custom) {
      g[`noise${n}`] = {
        class_type: "RandomNoise",
        inputs: { noise_seed: seed },
      };
      g[`ks${n}`] = {
        class_type: "SamplerCustomAdvanced",
        inputs: {
          noise: o(`noise${n}`),
          guider: o("guide"),
          sampler: o("pick"),
          sigmas: o("sigmas"),
          latent_image: part.latent,
        },
      };
    } else {
      g[`ks${n}`] = {
        class_type: "KSampler",
        inputs: {
          model: part.model,
          positive: part.positive,
          negative: part.negative,
          latent_image: part.latent,
          seed,
          steps: set.steps,
          cfg: set.cfg,
          sampler_name: set.sampler,
          scheduler: set.scheduler,
          denoise: 1,
        },
      };
    }
    g[`img${n}`] = {
      class_type: "VAEDecode",
      inputs: { samples: o(`ks${n}`), vae: part.vae },
    };
    if (part.finish) g[`fix${n}`] = part.finish(o(`img${n}`));
    g[`save${n}`] = {
      class_type: "SaveImage",
      inputs: {
        images: o(part.finish ? `fix${n}` : `img${n}`),
        filename_prefix: outPrefix(spec.name, shown.length ? "Edit" : ""),
      },
    };
  });
  return g;
}

export function describeGraph({ file }) {
  return {
    load: { class_type: "LoadImage", inputs: { image: file } },
    reader: clip(FILES.mossText, "moss_image"),
    describe: {
      class_type: "TextGenerateV2",
      inputs: {
        clip: o("reader"),
        prompt: DESCRIBE_ASK,
        "images.image1": o("load"),
        max_length: 512,
        ...sampled(0.7, 64, 0.95, 0.05, 1.05, 0, 0),
        thinking: false,
        use_default_template: true,
        mtp: "auto",
      },
    },
    answer: { class_type: "PreviewAny", inputs: { source: o("describe") } },
  };
}

export const ENHANCE_WITH_IMAGES = ["fibo"];

/* Native imageWriterGraph: Enhance rewrites the prompt through the shared
   MOSS text reader (TextGenerateV2) and returns the text via PreviewAny.
   Fibo 2.0 keeps the same reader but uses Bria's structured-VGL edit system
   prompt and attaches the source image(s) to the rewrite. */
export function enhanceGraph({ prompt, seed = 0, target = null }) {
  const fibo = !!target?.image && ENHANCE_WITH_IMAGES.includes(target.model);
  const refs = fibo ? (Array.isArray(target.refs) ? target.refs.slice(0, 5) : []) : [];
  const g = {};
  if (refs.length) {
    refs.forEach((name, i) => {
      g[`ref${i + 1}`] = { class_type: "LoadImage", inputs: { image: name } };
    });
  }
  g.reader = clip(FILES.mossText, "moss_image");
  g.enhance = {
    class_type: "TextGenerateV2",
    inputs: {
      clip: o("reader"),
      prompt,
      system_prompt: fibo ? FIBO_EDIT_SYSTEM : ENHANCE_SYSTEM,
      ...(fibo
        ? { ...slots(refs.map((_, i) => o(`ref${i + 1}`)), (i) => `images.image${i + 1}`) }
        : {}),
      max_length: fibo ? 3000 : 4096,
      ...(fibo
        ? sampled(0.3, 20, 0.95, 0.05, 1.05, 0, seed)
        : sampled(0.7, 64, 0.95, 0.05, 1, 0, seed)),
      thinking: false,
      use_default_template: true,
      mtp: "auto",
    },
  };
  g.answer = { class_type: "PreviewAny", inputs: { source: o("enhance") } };
  return g;
}

/* ------------------------------ node -> plan ------------------------------ */

const clampCount = (spec, value) =>
  Math.max(1, Math.min(MAX_COUNT, Math.round(Number(value)) || 1));

/* Read the node's persisted studio fields into the native plan shape. */
/* Advanced (tune) plan for the open-image composer. buildGraph applies only
   fields listed in spec.advanced(fast), so the UI uses that same whitelist to
   decide which controls to show, and tuneOf echoes it here: a field the model
   does not support is ignored even if the node data carries a stale override.
   scheduler is null for models shipping a fixed-sigma schedule (Ideogram /
   Qwen Turbo). */
export const advancedOf = (id, turbo) => {
  const spec = specOf(id);
  return spec.advanced(spec.turbo && !!turbo);
};
export function tuneOf(id, { turbo, refs, sampler, scheduler, steps, cfg } = {}) {
  const spec = specOf(id);
  const fast = spec.turbo && !!turbo;
  const base = spec.settings(fast, !!refs);
  const adv = spec.advanced(fast);
  /* Shipped defaults, then global per-model overrides (Settings → Model
     Manager), then the node's own explicit values. An override is only used
     for params this model exposes in `advanced`, so a hidden field can never
     be forced in by a stale setting. */
  const defSampler = paramOverride(id, "sampler");
  const defScheduler = paramOverride(id, "scheduler");
  const defSteps = paramOverride(id, "steps");
  const defCfg = paramOverride(id, "cfg");
  const baseSampler = adv.includes('sampler') && SAMPLERS.includes(defSampler) ? defSampler : base.sampler;
  const baseScheduler = adv.includes('scheduler') && SCHEDULERS.includes(defScheduler) ? defScheduler : base.scheduler;
  const numOverride = (v, lo, hi) => {
    const n = Number(v);
    return Number.isFinite(n) && String(v ?? '').trim() !== '' && n > 0 ? Math.min(hi, Math.max(lo, n)) : null;
  };
  const baseSteps = adv.includes('steps') ? (numOverride(defSteps, 1, 100) ?? base.steps) : base.steps;
  const baseCfg = adv.includes('cfg') ? (numOverride(defCfg, 0.1, 100) ?? base.cfg) : base.cfg;
  const n = Number(steps);
  const c = Number(cfg);
  const customSteps = Number.isFinite(n) && String(steps ?? '').trim() !== '' && n > 0;
  const customCfg = Number.isFinite(c) && String(cfg ?? '').trim() !== '' && c > 0;
  return {
    sampler: adv.includes('sampler') && SAMPLERS.includes(sampler) ? sampler : baseSampler,
    scheduler: adv.includes('scheduler') && SCHEDULERS.includes(scheduler) ? scheduler : baseScheduler,
    steps: adv.includes('steps') && customSteps ? Math.min(100, Math.max(1, Math.round(n))) : baseSteps,
    cfg: adv.includes('cfg') && customCfg ? Math.min(100, Math.max(0.1, Math.round(c * 10) / 10)) : baseCfg,
  };
}

export function planOf(data, promptText) {
  const spec = specOf(data.studioModel);
  const m = modelOf(spec.id);
  const turbo = data.studioTurbo == null
    ? (!!spec.turbo && spec.turboDefault !== false)
    : !!data.studioTurbo;
  const fast = spec.turbo && !!turbo;
  const refs = Array.isArray(data.studioRefs) ? data.studioRefs.filter((r) => r && r.name) : [];
  const hasRefs = refs.length > 0;
  const size = sizeNow(m, data.studioSize, hasRefs, fast);
  const ratio = hasRefs ? "auto" : ratioOf(data.studioRatio);
  const first = refs[0];
  let width;
  let height;
  if (hasRefs && first?.w && first?.h) {
    [width, height] = refSize(spec.id, size, first.w, first.h, fast);
  } else {
    [width, height] = sizeOf(spec.id, ratio, size);
  }
  const count = clampCount(spec, data.studioCount);
  const seed = data.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seeds = seedsOf(spec.id, seed, count);
  /* LoRAs are managed exclusively by canvas LoRA stack nodes wired into this
     generator (see buildStudioPrompt's externalLoras); the studio node itself
     keeps no private LoRA stack. Model built-ins are added by buildGraph. */
  const loras = [];
  return {
    model: spec.id,
    engine: spec.id,
    prompt: String(promptText || ""),
    ratio,
    ratioPicked: true,
    size,
    count,
    turbo: fast,
    seed,
    seeds,
    width,
    height,
    loras,
    refs,
    refNames: refs.map((r) => r.name),
    sampler: typeof data.studioSampler === 'string' ? data.studioSampler : '',
    scheduler: typeof data.studioScheduler === 'string' ? data.studioScheduler : '',
    steps: Number(data.studioSteps) || 0,
    cfg: Number(data.studioCfg) || 0,
    mossBase: !!data.studioMossBase,
    mossSlg: !!data.studioMossSlg,
  };
}

/**
 * Run-loop entry: resolve node data + wired prompt into the API prompt.
 * `externalLoras` are the only user LoRAs: entries wired in from canvas
 * lora-stack nodes (collectLoras) are injected here; model built-ins are
 * added inside buildGraph via includedLoras.
 */
export function buildStudioPrompt(data, promptText, externalLoras = []) {
  const plan = planOf(data, promptText);
  const spec = specOf(plan.model);
  const loras = (externalLoras || []).filter(Boolean).map(({ name, strength }) => ({
    name,
    strength: Number.isFinite(Number(strength)) ? Number(strength) : 1,
  }));
  const graph = buildGraph({
    model: plan.model,
    turbo: plan.turbo,
    prompt: plan.prompt,
    width: plan.width,
    height: plan.height,
    seeds: plan.seeds,
    loras,
    refs: plan.refNames,
    steps: plan.steps,
    cfg: plan.cfg,
    sampler: plan.sampler,
    scheduler: plan.scheduler,
    mossBase: plan.mossBase,
    mossSlg: plan.mossSlg,
  });
  return {
    graph,
    model: spec.id,
    ratio: plan.ratio,
    size: plan.size,
    seeds: plan.seeds,
    count: plan.count,
    turbo: plan.turbo,
    width: plan.width,
    height: plan.height,
    seedMode: ["random", "fixed", "up", "down"].includes(data.studioSeedMode)
      ? data.studioSeedMode : "random",
  };
}

/* ------------------------------- references ------------------------------- */

export function refLimit(data) {
  return specOf(data?.studioModel).refs?.max ?? 0;
}

/* Official Studio open-image catalog rules for reference picking. */
export const pickRulesOf = (id) => {
  const m = modelOf(id);
  return {
    kind: "image",
    id: m.id,
    name: m.name,
    refs: m.refs ?? 0,
    needsImage: !!m.needsImage,
    files: 0,
    clips: null,
    audios: null,
    start: false,
    end: undefined,
  };
};

/* Append one uploaded reference (respecting the model's max refs). */
export function withRef(data, ref) {
  const limit = refLimit(data);
  const refs = Array.isArray(data.studioRefs) ? data.studioRefs.slice() : [];
  if (limit <= 0) return { ok: false, reason: "noRefs", refs };
  if (refs.length >= limit) return { ok: false, reason: "full", refs, max: limit };
  const id = "ref_" + Math.random().toString(36).slice(2, 8);
  refs.push({ id, ...ref });
  return { ok: true, refs };
}
