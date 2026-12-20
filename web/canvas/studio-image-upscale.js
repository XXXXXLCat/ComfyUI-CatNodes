/* Studio image upscale: the two official SeedVR2 single-image upscale
   templates (3B Int8 / 7B Int8) folded into one code-built API graph.
   Both run the same chain — join alpha, Lanczos resize by the chosen factor,
   SeedVR2 pre-process, VAE encode, SeedVR2 conditioning, 1-step KSampler,
   decode, SeedVR2 post-process (chosen colour-correction method, alpha
   re-applied) and SaveImage. One wired picture goes in, a scaled PNG comes
   out. Local
   ComfyUI only — nothing here touches the workflow store. */
import { outPrefix } from "./studio-output-paths.js";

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

/* SeedVR2 ships in two sizes; the size is a switch on the node (3B / 7B),
   not a separate model entry. Both share the VAE. */
export const VARIANTS = {
  "3b": { id: "3b", label: "3B", file: FILES.seedvr3b },
  "7b": { id: "7b", label: "7B", file: FILES.seedvr7b }
};
export const VARIANT_ORDER = ["3b", "7b"];
export const DEFAULT_VARIANT = "3b";
export const variantOf = (value) => {
  const key = String(value == null ? "" : value).trim().toLowerCase();
  return VARIANTS[key] || VARIANTS[DEFAULT_VARIANT];
};
export const variantIdOf = (value) => variantOf(value).id;

/* Upscale factors offered by the scale dropdown. */
export const SCALES = [2, 4];
export const DEFAULT_SCALE = 4;
export const scaleOf = (value) => {
  const n = Number(value);
  return SCALES.includes(n) ? n : DEFAULT_SCALE;
};

/* SeedVR2PostProcessing colour transfer: none keeps the model's own colour
   (the official templates wire none); lab / wavelet / adain match the
   source picture. */
export const COLOR_METHODS = ["none", "lab", "wavelet", "adain"];
export const DEFAULT_COLOR_METHOD = "none";
export const colorMethodOf = (value) => {
  const key = String(value == null ? "" : value).trim().toLowerCase();
  return COLOR_METHODS.includes(key) ? key : DEFAULT_COLOR_METHOD;
};

export const MODELS = {
  seedvr2: {
    id: "seedvr2", name: "SeedVR2", maker: "ByteDance", version: "3B / 7B",
    files: () => [FILES.seedvr3b, FILES.seedvr7b, FILES.seedvrVae]
  }
};

export const OPEN_ORDER = ["seedvr2"];
export const DEFAULT_MODEL = "seedvr2";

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
    scales: SCALES.slice(),
    scale: DEFAULT_SCALE,
    refs: 1,
    files: 1,
    turbo: false,
    writer: false,
    needsImage: true,
    local: true,
    sampled: true,
    tag: ""
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const isStudioImageUpscale = (data) =>
  !!data && data.studio === true && data.studioKind === "image_upscale";

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const MAX_SEED = 2 ** 31;

export function buildGraph({
  variant = DEFAULT_VARIANT,
  file,
  seed = 0,
  scale = DEFAULT_SCALE,
  colorCorrection = DEFAULT_COLOR_METHOD
} = {}) {
  const picked = variantOf(variant);
  const mult = scaleOf(scale);
  const colorMethod = colorMethodOf(colorCorrection);
  return {
    load: { class_type: "LoadImage", inputs: { image: file } },
    /* Official template keeps the source alpha through the resize and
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
      inputs: { unet_name: picked.file.name, weight_dtype: "default" }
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
    /* Official templates sample with one Euler step, CFG 1.0, denoise 1.0. */
    sample: {
      class_type: "KSampler",
      inputs: {
        seed,
        steps: 1,
        cfg: 1,
        sampler_name: "euler",
        scheduler: "simple",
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
        color_correction_method: colorMethod,
        images: o("decode"),
        original_resized_images: o("resize")
      }
    },
    save: {
      class_type: "SaveImage",
      inputs: { filename_prefix: outPrefix(specOf(DEFAULT_MODEL).name, "ImageUpscale"), images: o("post") }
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
  const variant = variantOf(data?.studioUpscaleVariant);
  const seedText = data?.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seed = seedText !== "" ? Number(seedText) % MAX_SEED : Math.floor(Math.random() * MAX_SEED);
  return {
    engine: spec.id,
    variant: variant.id,
    scale: scaleOf(data?.studioScale),
    colorCorrection: colorMethodOf(data?.studioColorCorrection),
    seed,
    seedText,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode) ? data.studioSeedMode : "random"
  };
}

/** Run-loop entry: node data + resolved input file name -> API graph. */
export function buildStudioImageUpscalePrompt(data, fileName) {
  const plan = planOf(data);
  const graph = buildGraph({
    variant: plan.variant,
    file: String(fileName || ""),
    seed: plan.seed,
    scale: plan.scale,
    colorCorrection: plan.colorCorrection
  });
  return {
    graph,
    model: plan.engine,
    variant: plan.variant,
    scale: plan.scale,
    colorCorrection: plan.colorCorrection,
    ratio: null,
    size: "",
    seconds: null,
    seeds: [String(plan.seed)],
    count: 1,
    seedMode: plan.seedMode
  };
}
