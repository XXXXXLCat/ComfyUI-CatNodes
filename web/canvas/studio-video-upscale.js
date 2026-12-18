/* Studio video upscale: three official video-upscale templates folded into
   one composer — SeedVR2 3B Int8 (multiplier resize, colour correction and
   optional latent temporal split, same chain as the single-image upscaler
   but running over video frames) and RelayVSR x2 / x4 (one-step Wan keyframe
   conditioning + VSR decode, multiplier picks the matching checkpoint + VAE
   pair). One wired video clip goes in and the full clip's frames come back
   scaled with its audio, frame rate and bit depth preserved. Local ComfyUI
   only — nothing here touches the workflow store. */

function fileOf(folder, node, field, name, label, size) {
  return { folder, node, field, name, label, size };
}

const FILES = {
  seedvr3b: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "seedvr2_3b_int8_convrot.safetensors", "SeedVR2 3B", 3458259704),
  seedvrVae: fileOf("vae", "VAELoader", "vae_name",
    "seedvr2_ema_vae_fp16.safetensors", "its VAE", 501324814),
  relayx4: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "relayvsr_x4_int8_convrot.safetensors", "RelayVSR x4", 5164179952),
  relayx4Vae: fileOf("vae", "VAELoader", "vae_name",
    "relayvsr_flash_vae_x4_fp32.safetensors", "its x4 VAE", 127759784),
  relayx2: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "relayvsr_x2_lightx2v_int8_convrot.safetensors", "RelayVSR x2", 5163295248),
  relayx2Vae: fileOf("vae", "VAELoader", "vae_name",
    "relayvsr_flash_vae_x2_fp32.safetensors", "its x2 VAE", 127759464)
};

/* Each engine exposes the same 2x / 4x multiplier buttons:
   - SeedVR2 has one size (3B) and multiplies the resized input before
     SeedVR2Preprocess.
   - RelayVSR's 2x / 4x are distinct checkpoint + Flash VAE pairs; the
     multiplier picks the matching pair (mixing pairs fails). */
export const MODELS = {
  seedvr2: {
    id: "seedvr2", name: "SeedVR2", maker: "ByteDance", version: "3B",
    variants: [
      { id: "3b", label: "3B", file: FILES.seedvr3b, vae: FILES.seedvrVae }
    ],
    scales: [2, 4], scale: 2,
    files: () => [FILES.seedvr3b, FILES.seedvrVae]
  },
  relayvsr: {
    id: "relayvsr", name: "RelayVSR", maker: "USTC", version: "x2 / x4",
    variants: [
      { id: "x2", label: "x2", file: FILES.relayx2, vae: FILES.relayx2Vae },
      { id: "x4", label: "x4", file: FILES.relayx4, vae: FILES.relayx4Vae }
    ],
    scales: [2, 4], scale: 2,
    files: () => [
      FILES.relayx2, FILES.relayx2Vae, FILES.relayx4, FILES.relayx4Vae
    ]
  }
};

export const OPEN_ORDER = ["seedvr2", "relayvsr"];
export const DEFAULT_MODEL = "seedvr2";
export const DEFAULT_VARIANT = "3b";
export const SCALES = [2, 4];
export const DEFAULT_SCALE = 2;

/* SeedVR2PostProcessing colour transfer shared with the image upscaler. */
export const COLOR_METHODS = ["none", "lab", "wavelet", "adain"];
export const DEFAULT_COLOR_METHOD = "none";
export const colorMethodOf = (value) => {
  const key = String(value == null ? "" : value).trim().toLowerCase();
  return COLOR_METHODS.includes(key) ? key : DEFAULT_COLOR_METHOD;
};

export const MODEL_LIST = OPEN_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "video",
    group: "open",
    engine: id,
    name: m.name,
    maker: m.maker,
    version: m.version,
    ratios: [],
    ratio: "",
    sizes: [],
    size: "",
    scales: (m.scales || []).slice(),
    scale: m.scale || 0,
    refs: 0,
    videoRefs: 1,
    audioRefs: 0,
    files: 1,
    start: false,
    end: "no",
    turbo: false,
    writer: false,
    needsClip: true,
    local: true,
    sampled: true,
    tag: ""
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const isStudioVideoUpscale = (data) =>
  !!data && data.studio === true && data.studioKind === "video_upscale";

export const variantsOf = (id) => (specOf(id).variants || []).slice();
export const variantOf = (id, value) => {
  const list = specOf(id).variants || [];
  const key = String(value == null ? "" : value).trim().toLowerCase();
  return list.find((v) => v.id === key) || list[0] || null;
};
export const variantIdOf = (id, value) => {
  const v = variantOf(id, value);
  return v ? v.id : "";
};
export const scalesOf = (id) => (specOf(id).scales || []).slice();
export const scaleOf = (id, value) => {
  const list = scalesOf(id);
  if (!list.length) return 0;
  const n = Number(value);
  return list.includes(n) ? n : (specOf(id).scale || DEFAULT_SCALE);
};
/* RelayVSR's stored variant id follows its unified 2x / 4x multiplier;
   SeedVR2 keeps its single 3B variant. */
export const variantIdForScale = (id, value) => (id === "relayvsr"
  ? variantOf(id, `x${scaleOf(id, value)}`).id
  : variantIdOf(id, ""));

/* One whole wired video clip; upscaling covers the whole clip (the trim
   bar still lets the user cut a span first). */
const CLIP_LIMIT = 3600;
export function pickRulesOf(id) {
  const m = modelOf(id);
  return {
    kind: "video",
    id: m.id,
    name: m.name,
    refs: 0,
    files: 1,
    clips: { max: 1, each: [0, CLIP_LIMIT], total: CLIP_LIMIT },
    audios: null,
    start: false,
    end: "no",
    needsClip: true,
    clipNeedKey: "studio.videoUpscaleNeedClip"
  };
}

/* The stored video pick as the build arguments (full clip or trimmed span). */
export function clipOf(data) {
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs : [];
  const raw = list.find((r) => r && r.name && (r.kind === "video" || !r.kind));
  if (!raw) return null;
  const duration = Math.max(0, Number(raw.duration != null ? raw.duration : raw.length) || 0);
  const from = Math.max(0, Math.min(Number(raw.from) || 0, duration > 0 ? duration - 0.1 : Number.MAX_SAFE_INTEGER));
  const rawTo = raw.to != null ? Number(raw.to) : 0;
  const to = rawTo > from ? rawTo : (duration > from ? duration : from);
  const length = Math.max(0, (duration > 0 ? Math.min(to, duration) : to) - from);
  const start = Math.round(from * 10) / 10;
  const span = Math.round(length * 10) / 10;
  return {
    ...raw,
    name: raw.name,
    filename: raw.filename || raw.name,
    start,
    length: span,
    duration,
    trimmed: start > 0 || (duration > 0 && span < duration - 0.05),
    sound: raw.sound === undefined ? true : !!raw.sound
  };
}

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const PREFIX = "apps/video-upscale/video";
const MAX_SEED = 2 ** 31;
const SAVE_AUTO = { format: "auto", codec: "auto", "format.codec": "auto" };

function head(clipName, { start = 0, length = 0, trimmed = false } = {}) {
  const g = {
    clip: { class_type: "LoadVideo", inputs: { file: String(clipName || "") } }
  };
  if (trimmed) {
    g.slice = {
      class_type: "Video Slice",
      inputs: {
        start_time: Math.max(0, Number(start) || 0),
        duration: Math.max(0, Number(length) || 0),
        strict_duration: false,
        video: o("clip")
      }
    };
  }
  g.parts = {
    class_type: "GetVideoComponents",
    inputs: { video: trimmed ? o("slice") : o("clip") }
  };
  return g;
}

/* SeedVR2 video: pre-resize by the chosen multiplier, pre-process, encode,
   SeedVR2 conditioning, one-step KSampler (optionally splitting the latent
   into temporal chunks and merging them back for long clips), decode,
   SeedVR2 post-process and rebuild the clip with the source fps / bit depth
   / audio. */
function buildSeedVR2Graph({
  variant,
  clipName,
  seed,
  scale,
  colorCorrection,
  splitLatent,
  start,
  length,
  trimmed,
  sound
}) {
  const picked = variant || variantOf("seedvr2", "");
  const method = colorMethodOf(colorCorrection);
  const g = head(clipName, { start, length, trimmed });
  Object.assign(g, {
    resize: {
      class_type: "ResizeImageMaskNode",
      inputs: {
        resize_type: "scale by multiplier",
        "resize_type.multiplier": scale,
        scale_method: "lanczos",
        input: o("parts", 0)
      }
    },
    pre: { class_type: "SeedVR2Preprocess", inputs: { resized_images: o("resize") } },
    unet: {
      class_type: "UNETLoader",
      inputs: { unet_name: picked.file.name, weight_dtype: "default" }
    },
    vae: { class_type: "VAELoader", inputs: { vae_name: picked.vae.name } },
    encode: { class_type: "VAEEncode", inputs: { pixels: o("pre"), vae: o("vae") } }
  });
  if (splitLatent) {
    g.chunk = {
      class_type: "SeedVR2TemporalChunk",
      inputs: { latent: o("encode"), temporal_overlap: 0, chunking_mode: "auto" }
    };
  }
  const latentIn = splitLatent ? o("chunk", 0) : o("encode");
  Object.assign(g, {
    cond: {
      class_type: "SeedVR2Conditioning",
      inputs: { model: o("unet"), vae_conditioning: latentIn }
    },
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
        latent_image: latentIn
      }
    }
  });
  if (splitLatent) {
    g.merge = {
      class_type: "SeedVR2TemporalMerge",
      inputs: { latents: o("sample"), temporal_overlap: o("chunk", 1) }
    };
  }
  Object.assign(g, {
    decode: {
      class_type: "VAEDecode",
      inputs: { samples: splitLatent ? o("merge") : o("sample"), vae: o("vae") }
    },
    post: {
      class_type: "SeedVR2PostProcessing",
      inputs: {
        color_correction_method: method,
        images: o("decode"),
        original_resized_images: o("resize")
      }
    },
    composite: {
      class_type: "CreateVideo",
      inputs: {
        fps: o("parts", 2),
        bit_depth: o("parts", 3),
        color_space: "sRGB",
        chroma_subsampling: "auto",
        codec: "none",
        images: o("post"),
        ...(sound ? { audio: o("parts", 1) } : {})
      }
    },
    save: {
      class_type: "SaveVideo",
      inputs: { video: o("composite"), filename_prefix: PREFIX, ...SAVE_AUTO }
    }
  });
  return g;
}

/* RelayVSR video: keyframe conditioning + one-step KSampler over that
   latent, VSRDecode fills the frames between keyframes using the same
   source frames and the matching Flash VAE pair picked by the multiplier. */
function buildRelayGraph({ variant, clipName, seed, start, length, trimmed, sound }) {
  const picked = variant || variantOf("relayvsr", "");
  const g = head(clipName, { start, length, trimmed });
  Object.assign(g, {
    unet: {
      class_type: "UNETLoader",
      inputs: { unet_name: picked.file.name, weight_dtype: "default" }
    },
    vae: { class_type: "VAELoader", inputs: { vae_name: picked.vae.name } },
    cond: {
      class_type: "RelayVSRConditioning",
      inputs: { model: o("unet"), images: o("parts", 0) }
    },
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
        negative: o("cond", 0),
        latent_image: o("cond", 1)
      }
    },
    decode: {
      class_type: "VSRDecode",
      inputs: {
        detail: 1,
        vae: o("vae"),
        samples: o("sample"),
        images: o("parts", 0)
      }
    },
    composite: {
      class_type: "CreateVideo",
      inputs: {
        fps: o("parts", 2),
        bit_depth: "auto",
        color_space: "sRGB",
        chroma_subsampling: "auto",
        codec: "none",
        images: o("decode"),
        ...(sound ? { audio: o("parts", 1) } : {})
      }
    },
    save: {
      class_type: "SaveVideo",
      inputs: { video: o("composite"), filename_prefix: PREFIX, ...SAVE_AUTO }
    }
  });
  return g;
}

export function buildGraph({
  engine = DEFAULT_MODEL,
  variant,
  file,
  seed = 0,
  scale,
  colorCorrection = DEFAULT_COLOR_METHOD,
  splitLatent = false,
  start = 0,
  length = 0,
  trimmed = false,
  sound = true
} = {}) {
  const id = modelOf(engine).id;
  const factor = scaleOf(id, scale);
  if (id === "relayvsr") {
    return buildRelayGraph({
      variant: variantOf(id, `x${factor}`),
      clipName: file,
      seed,
      start,
      length,
      trimmed,
      sound
    });
  }
  const picked = typeof variant === "string"
    ? variantOf(id, variant)
    : (variant || variantOf(id, ""));
  return buildSeedVR2Graph({
    variant: picked,
    clipName: file,
    seed,
    scale: factor,
    colorCorrection,
    splitLatent,
    start,
    length,
    trimmed,
    sound
  });
}

/* Read the node's persisted composer fields into the buildGraph args. */
export function planOf(data, clipName) {
  const id = modelOf(data?.studioModel).id;
  const scale = scaleOf(id, data?.studioScale);
  const variant = id === "relayvsr"
    ? variantOf(id, `x${scale}`)
    : (variantOf(id, data?.studioUpscaleVariant) || { id: "" });
  const clip = clipOf(data) || {};
  const seedText = data?.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seed = seedText !== "" ? Number(seedText) % MAX_SEED : Math.floor(Math.random() * MAX_SEED);
  return {
    engine: id,
    variant: variant.id,
    variantSpec: variant,
    scale,
    colorCorrection: colorMethodOf(data?.studioColorCorrection),
    splitLatent: data?.studioSplitLatent === true,
    clipName: String(clipName || clip.name || ""),
    start: Number(clip.start) || 0,
    length: Number(clip.length) || 0,
    trimmed: !!clip.trimmed,
    sound: clip.sound !== false,
    seed,
    seedText,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode) ? data.studioSeedMode : "random"
  };
}

/** Run-loop entry: node data + resolved video file name -> API graph. */
export function buildStudioVideoUpscalePrompt(data, clipName) {
  const plan = planOf(data, clipName);
  const graph = buildGraph({
    engine: plan.engine,
    variant: plan.variantSpec,
    file: plan.clipName,
    seed: plan.seed,
    scale: plan.scale,
    colorCorrection: plan.colorCorrection,
    splitLatent: plan.splitLatent,
    start: plan.start,
    length: plan.length,
    trimmed: plan.trimmed,
    sound: plan.sound
  });
  return {
    graph,
    model: plan.engine,
    variant: plan.variant,
    scale: plan.scale,
    colorCorrection: plan.colorCorrection,
    splitLatent: plan.splitLatent,
    ratio: null,
    size: "",
    seconds: null,
    seeds: [String(plan.seed)],
    count: 1,
    seedMode: plan.seedMode
  };
}
