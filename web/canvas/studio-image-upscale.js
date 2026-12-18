/* Studio image upscale: the two official SeedVR2 single-image upscale
   templates (3B Int8 / 7B Int8) folded into one code-built API graph.
   Both run the same chain — join alpha, Lanczos 4x resize, SeedVR2 pre-process,
   VAE encode, SeedVR2 conditioning, 1-step KSampler, decode, SeedVR2
   post-process (no colour transfer, alpha re-applied) and SaveImage. One
   wired picture goes in, a 4x PNG comes out. Local ComfyUI only — nothing
   here touches the workflow store. */

import { SAMPLERS, SCHEDULERS } from "./studio-image.js";

function fileOf(folder, node, field, name, label, size) {
  return { folder, node, field, name, label, size };
}

const FILES = {
  seedvr3b: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "seedvr2_3b_int8_convrot.safetensors", "SeedVR2 3B", 3458259704),
  seedvr7b: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "seedvr2_7b_int8_convrot.safetensors", "SeedVR2 7B", 8334897976),
  seedvrVae: fileOf("vae", "VAELoader", "vae_name",
    "seedvr2_ema_vae_fp16.safetensors", "its VAE", 501324814)
};

/* Official templates sample with one Euler step, CFG 1.0 and denoise 1.0. */
const RECIPE = {
  seedvr2_3b: { steps: 1 },
  seedvr2_7b: { steps: 1 }
};

export const MODELS = {
  seedvr2_3b: {
    id: "seedvr2_3b", name: "SeedVR2 3B", maker: "ByteDance", version: "3B",
    sampled: true,
    files: () => [FILES.seedvr3b, FILES.seedvrVae]
  },
  seedvr2_7b: {
    id: "seedvr2_7b", name: "SeedVR2 7B", maker: "ByteDance", version: "7B",
    sampled: true,
    files: () => [FILES.seedvr7b, FILES.seedvrVae]
  }
};

export const OPEN_ORDER = ["seedvr2_3b", "seedvr2_7b"];
export const DEFAULT_MODEL = "seedvr2_3b";

export const MODEL_LIST = OPEN_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "image_upscale",
    group: "open",
    engine: id,
    name: m.name,
    maker: m.maker,
    version: m.version,
    ratios: [],
    ratio: "",
    sizes: [],
    size: "",
    refs: 1,
    files: 1,
    turbo: false,
    writer: false,
    needsImage: true,
    local: true,
    sampled: !!m.sampled,
    tag: ""
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const isStudioImageUpscale = (data) =>
  !!data && data.studio === true && data.studioKind === "image_upscale";

/* ---- sampler plan (both SeedVR2 sizes) -------------------------------- */

export function tuneOf(engine, { sampler, scheduler, steps } = {}) {
  const base = RECIPE[specOf(engine).id];
  if (!base) return null;
  const n = Number(steps);
  const custom = Number.isFinite(n) && String(steps ?? "").trim() !== "" && n > 0;
  return {
    sampler: SAMPLERS.includes(sampler) ? sampler : "euler",
    scheduler: SCHEDULERS.includes(scheduler) ? scheduler : "simple",
    steps: custom ? Math.min(100, Math.max(1, Math.round(n))) : base.steps
  };
}

/* Tune fields the picked engine's parameter card exposes. */
export function advancedOf(engine) {
  return RECIPE[specOf(engine).id] ? ["sampler", "scheduler", "steps"] : [];
}

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const PREFIX = "apps/image-upscale/image";
const MAX_SEED = 2 ** 31;
/* Official templates resize by a 4x multiplier with Lanczos. */
const SCALE = 4;

export function buildGraph({
  engine = DEFAULT_MODEL,
  file,
  seed = 0,
  sampler = "",
  scheduler = "",
  steps = 0,
  scale = SCALE
} = {}) {
  const spec = specOf(engine);
  const id = spec.id;
  const tune = tuneOf(id, { sampler, scheduler, steps }) || {
    sampler: "euler", scheduler: "simple", steps: RECIPE[id].steps
  };
  const mult = Number(scale) > 0 ? Math.min(8, Math.max(0.01, Number(scale))) : SCALE;
  const fileOfId = id === "seedvr2_7b" ? FILES.seedvr7b : FILES.seedvr3b;
  return {
    load: { class_type: "LoadImage", inputs: { image: file } },
    /* Official template keeps the source alpha through the 4x resize and
       re-applies it in SeedVR2PostProcessing from the resized reference. */
    join: {
      class_type: "JoinImageWithAlpha",
      inputs: { image: o("load", 0), alpha: o("load", 1) }
    },
    resize: {
      class_type: "ResizeImageMaskNode",
      inputs: {
        resize_type: "scale by multiplier",
        "resize_type.multiplier": mult,
        scale_method: "lanczos",
        input: o("join")
      }
    },
    pre: { class_type: "SeedVR2Preprocess", inputs: { resized_images: o("resize") } },
    unet: {
      class_type: "UNETLoader",
      inputs: { unet_name: fileOfId.name, weight_dtype: "default" }
    },
    vae: { class_type: "VAELoader", inputs: { vae_name: FILES.seedvrVae.name } },
    encode: {
      class_type: "VAEEncode",
      inputs: { pixels: o("pre"), vae: o("vae") }
    },
    cond: {
      class_type: "SeedVR2Conditioning",
      inputs: { model: o("unet"), vae_conditioning: o("encode") }
    },
    sample: {
      class_type: "KSampler",
      inputs: {
        seed,
        steps: tune.steps,
        cfg: 1,
        sampler_name: tune.sampler,
        scheduler: tune.scheduler,
        denoise: 1,
        model: o("unet"),
        positive: o("cond", 0),
        negative: o("cond", 1),
        latent_image: o("encode")
      }
    },
    decode: { class_type: "VAEDecode", inputs: { samples: o("sample"), vae: o("vae") } },
    post: {
      class_type: "SeedVR2PostProcessing",
      inputs: {
        color_correction_method: "none",
        images: o("decode"),
        original_resized_images: o("resize")
      }
    },
    save: {
      class_type: "SaveImage",
      inputs: { filename_prefix: PREFIX, images: o("post") }
    }
  };
}

/* The stored image pick as the build argument (first wired image). */
export function imageOf(data) {
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs : [];
  const raw = list.find((r) => r && r.name && (r.kind === "image" || !r.kind));
  if (!raw) return null;
  return {
    ...raw,
    name: raw.name,
    filename: raw.filename || raw.name
  };
}

/* One wired picture; Image Upscale needs it before Generate. */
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
    needsImage: true
  };
}

export function planOf(data) {
  const spec = modelOf(data?.studioModel);
  const engine = spec.id;
  const seedText = data?.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seed = seedText !== "" ? Number(seedText) % MAX_SEED : Math.floor(Math.random() * MAX_SEED);
  return {
    engine,
    sampled: !!specOf(engine).sampled,
    seed,
    seedText,
    sampler: typeof data?.studioSampler === "string" ? data.studioSampler : "",
    scheduler: typeof data?.studioScheduler === "string" ? data.studioScheduler : "",
    steps: Number(data?.studioSteps) || 0,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode) ? data.studioSeedMode : "random"
  };
}

/** Run-loop entry: node data + resolved input file name -> API graph. */
export function buildStudioImageUpscalePrompt(data, fileName) {
  const plan = planOf(data);
  const graph = buildGraph({
    engine: plan.engine,
    file: String(fileName || ""),
    seed: plan.seed,
    sampler: plan.sampler,
    scheduler: plan.scheduler,
    steps: plan.steps
  });
  return {
    graph,
    model: plan.engine,
    ratio: null,
    size: "",
    seconds: null,
    seeds: [String(plan.seed)],
    count: 1,
    seedMode: plan.seedMode
  };
}
