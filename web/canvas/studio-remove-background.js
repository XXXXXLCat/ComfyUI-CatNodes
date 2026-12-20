/* Studio remove background: six official background-removal templates folded
   into one code-built API graph. LUCIDA, RMBG 2.0, BiRefNet and BiRefNet v2
   run the native LoadBackgroundRemovalModel -> RemoveBackground matte chain;
   RMBG 3.0 runs Bria's Fibo 2.0 text-rewrite pipeline; Qwen Image 2.1 runs
   the Qwen edit chain. Every model takes one wired image and saves a
   transparent PNG. Local ComfyUI only — nothing here touches the workflow
   store. */

import { SAMPLERS, SCHEDULERS } from "./studio-image.js";
import { outPrefix } from "./studio-output-paths.js";

function fileOf(folder, node, field, name, label, size) {
  return { folder, node, field, name, label, size };
}

const FILES = {
  lucida: fileOf("background_removal", "LoadBackgroundRemovalModel", "bg_removal_name",
    "lucida.safetensors", "LUCIDA", 884878856),
  /* No verified public file ships under this exact name; size left 0. */
  rmbg2: fileOf("background_removal", "LoadBackgroundRemovalModel", "bg_removal_name",
    "rmbg2.0.safetensors", "RMBG 2.0", 0),
  birefnet: fileOf("background_removal", "LoadBackgroundRemovalModel", "bg_removal_name",
    "birefnet.safetensors", "BiRefNet", 444473596),
  birefnetV2: fileOf("background_removal", "LoadBackgroundRemovalModel", "bg_removal_name",
    "birefnet_v2_dis5k_bf16.safetensors", "BiRefNet v2", 624812706),
  rmbg3: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "rmbg3_int8_convrot.safetensors", "RMBG 3.0", 8408562474),
  rmbg3Text: fileOf("text_encoders", "CLIPLoader", "clip_name",
    "qwen3vl_4b_int8_convrot.safetensors", "its text encoder", 4858559240),
  rmbg3Vae: fileOf("vae", "VAELoader", "vae_name",
    "flux2-vae.safetensors", "its VAE", 336211292),
  qwen: fileOf("diffusion_models", "UNETLoader", "unet_name",
    "qwen_image_2.1_int8_convrot.safetensors", "Qwen Image 2.1", 7256783064),
  qwenText: fileOf("text_encoders", "CLIPLoader", "clip_name",
    "qwen3vl_8b_int8_convrot.safetensors", "its text encoder", 9350798360),
  qwenVae: fileOf("vae", "VAELoader", "vae_name",
    "qwen_image_2.1_vae_bf16.safetensors", "its VAE", 675509688),
  mossNote: fileOf("text_encoders", "CLIPLoader", "clip_name",
    "qwen3.5_9b_w4a8_gptq.safetensors", "subject-note reader (MOSS 9B)", 7343591088)
};

const NATIVE_FILES = {
  lucida: FILES.lucida,
  rmbg2: FILES.rmbg2,
  birefnet: FILES.birefnet,
  birefnet_v2: FILES.birefnetV2
};

/* Sampler recipes for the two diffusion-backed engines (KSampler steps).
   RMBG 3.0 also ships cfg 1.0 and an AdjustBrightness factor 1.0
   ("alpha_brightness" in Bria's guide: lower it when coloured glass reads
   as white); Qwen has neither knob. */
const RECIPE = {
  rmbg3: { steps: 4, cfg: 1, brightness: 1 },
  qwen: { steps: 25 }
};

export const MODELS = {
  lucida: {
    id: "lucida", name: "LUCIDA", maker: "Ege Orçun", version: "1.0",
    files: () => [FILES.lucida]
  },
  rmbg2: {
    id: "rmbg2", name: "RMBG 2.0", maker: "BRIA", version: "2.0",
    files: () => [FILES.rmbg2]
  },
  birefnet: {
    id: "birefnet", name: "BiRefNet", maker: "Peng Zheng", version: "1.0",
    files: () => [FILES.birefnet]
  },
  birefnet_v2: {
    id: "birefnet_v2", name: "BiRefNet v2", maker: "Peng Zheng", version: "2.0",
    files: () => [FILES.birefnetV2]
  },
  rmbg3: {
    id: "rmbg3", name: "RMBG 3.0", maker: "BRIA", version: "3.0", sampled: true,
    files: () => [FILES.rmbg3, FILES.rmbg3Text, FILES.rmbg3Vae, FILES.mossNote]
  },
  qwen: {
    id: "qwen", name: "Qwen Image 2.1", maker: "Qwen", version: "2.1", sampled: true,
    files: () => [FILES.qwen, FILES.qwenText, FILES.qwenVae]
  }
};

export const OPEN_ORDER = ["lucida", "rmbg2", "birefnet", "birefnet_v2", "rmbg3", "qwen"];
export const DEFAULT_MODEL = "lucida";

export const MODEL_LIST = OPEN_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "remove_background",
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
export const isStudioRemoveBackground = (data) =>
  !!data && data.studio === true && data.studioKind === "remove_background";

/* ---- sampler plan (RMBG 3.0 + Qwen Image 2.1 only) -------------------- */

export function tuneOf(engine, { sampler, scheduler, steps, cfg, brightness } = {}) {
  const base = RECIPE[specOf(engine).id];
  if (!base) return null;
  /* Shipped defaults → global overrides → node's explicit values. */
  const override = (param) => (typeof window !== "undefined" && window.InfCanvas?.prefs?.modelParamOverride)
    ? window.InfCanvas.prefs.modelParamOverride("remove_background", engine, param) : undefined;
  const defSampler = override("sampler");
  const defScheduler = override("scheduler");
  const defSteps = Number(override("steps"));
  const defaultSampler = SAMPLERS.includes(defSampler) ? defSampler : "euler";
  const defaultScheduler = SCHEDULERS.includes(defScheduler) ? defScheduler : "simple";
  const defaultSteps = Number.isFinite(defSteps) && defSteps > 0
    ? Math.min(100, Math.max(1, Math.round(defSteps))) : base.steps;
  const n = Number(steps);
  const custom = Number.isFinite(n) && String(steps ?? "").trim() !== "" && n > 0;
  const c = Number(cfg);
  const customCfg = Number.isFinite(c) && String(cfg ?? "").trim() !== "" && c > 0;
  const b = Number(brightness);
  const customBright = Number.isFinite(b) && String(brightness ?? "").trim() !== "" && b > 0;
  const out = {
    sampler: SAMPLERS.includes(sampler) ? sampler : defaultSampler,
    scheduler: SCHEDULERS.includes(scheduler) ? scheduler : defaultScheduler,
    steps: custom ? Math.min(100, Math.max(1, Math.round(n))) : defaultSteps
  };
  if ("cfg" in base) {
    const defCfg = Number(override("cfg"));
    const defaultCfg = Number.isFinite(defCfg) && defCfg > 0 ? defCfg : base.cfg;
    out.cfg = customCfg ? Math.min(100, Math.max(0.1, Math.round(c * 10) / 10)) : defaultCfg;
  }
  if ("brightness" in base) {
    /* AdjustBrightness factor is bounded to 0.0-2.0 by the node itself;
       0.1 is the lowest useful setting and the unset sentinel is 0. */
    const defBright = Number(override("brightness"));
    const defaultBright = Number.isFinite(defBright) && defBright > 0 ? defBright : base.brightness;
    out.brightness = customBright ? Math.min(2, Math.max(0.1, Math.round(b * 100) / 100)) : defaultBright;
  }
  return out;
}

/* Tune fields the picked engine's parameter card exposes. */
export function advancedOf(engine) {
  const base = RECIPE[specOf(engine).id];
  if (!base) return [];
  return [
    "sampler", "scheduler", "steps",
    ...("cfg" in base ? ["cfg"] : [])
  ];
}

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const MAX_SEED = 2 ** 31;
const QWEN_PROMPT = "Remove the background, and output a PNG image";
const SAVE_PNG = {
  format: "png",
  "format.bit_depth": "8-bit",
  "format.input_color_space": "sRGB",
  "format.channels": "auto"
};

/* RMBG 3.0 prompt writer (official template): the writer branch is kept but
   its ComfySwitchNode stays false, so the preset instruction is used. */
const RMBG3_SYSTEM = "You are the prompt writer for an image matting model (RMBG 3.0). You receive a photo and, optionally, a short note from the user about what the subject is or what material it is made of.\n\nAlways answer with ONE paragraph (max 90 words) that instructs the image model to render a grayscale transparency map of the main subject:\n- pure black background;\n- near-white for every opaque part of the subject, naming them as they appear in this image;\n- middle gray for see-through parts (glass, tulle, sheer fabric, liquid, smoke, mesh), dark gray only for the thinnest of them;\n- the entire subject must stay present and opaque parts must not be turned transparent;\n- keep continuous gray gradients inside the shape, and exclude the backdrop and any reflection or shadow on the ground.\n\nRules that override any other reading:\n- A part the note calls transparent, translucent or glass maps to middle gray (dark gray where it is thinnest) - NEVER to near-white.\n- Colour never implies opacity: coloured glass, coloured liquid and coloured mesh are still see-through and get gray, never white.\n- Only parts that are solid in the note and in the photo (skin, fabric, petals, stems, metal, wood) get near-white.\n\nIf the note is empty, decide the opaque / see-through split from the image alone. If the note names a material or what the thing is, treat it as authoritative and let it override what you would otherwise guess.\n\nReply with the instruction only.";
const RMBG3_PRESET = "{\"edit_instruction\": \"Generate a detailed grayscale alpha matte. Map the opaque foreground to white and the background to black. Produce soft, anti-aliased grayscale gradients at the edges of the subject to represent fine details and transparency.\"}";
const RMBG3_ASK = "Write the matte instruction for this image.\n\nUser note about the subject (authoritative when present, may be empty): {a}";

export function buildGraph({
  engine = DEFAULT_MODEL,
  file,
  seed = 0,
  sampler = "",
  scheduler = "",
  steps = 0,
  cfg = 0,
  brightness = 0,
  auto = true,
  note = ""
} = {}) {
  const spec = specOf(engine);
  const id = spec.id;
  const g = {
    load: { class_type: "LoadImage", inputs: { image: file } }
  };
  const save = (from) => {
    g.save = {
      class_type: "SaveImageAdvanced",
      inputs: { ...SAVE_PNG, filename_prefix: outPrefix(spec.name, "Remove"), images: o(from) }
    };
  };

  if (id === "rmbg3") {
    const tune = tuneOf(id, { sampler, scheduler, steps, cfg, brightness }) || {
      sampler: "euler", scheduler: "simple", steps: RECIPE.rmbg3.steps,
      cfg: RECIPE.rmbg3.cfg, brightness: RECIPE.rmbg3.brightness
    };
    g.unet = { class_type: "UNETLoader", inputs: { unet_name: FILES.rmbg3.name, weight_dtype: "default" } };
    g.clip = { class_type: "CLIPLoader", inputs: { clip_name: FILES.rmbg3Text.name, type: "fibo2", device: "default" } };
    g.vae = { class_type: "VAELoader", inputs: { vae_name: FILES.rmbg3Vae.name } };
    g.writerClip = { class_type: "CLIPLoader", inputs: { clip_name: FILES.rmbg3Text.name, type: "stable_diffusion", device: "default" } };
    g.sysPrompt = { class_type: "PrimitiveStringMultiline", inputs: { value: RMBG3_SYSTEM } };
    g.preset = { class_type: "PrimitiveStringMultiline", inputs: { value: RMBG3_PRESET } };
    /* subject_note (official guide): only read by the writer branch. */
    g.note = { class_type: "PrimitiveStringMultiline", inputs: { value: typeof note === "string" ? note : "" } };
    g.format = { class_type: "StringFormat", inputs: { f_string: RMBG3_ASK, "values.a": o("note") } };
    g.writer = {
      class_type: "TextGenerateV2",
      inputs: {
        clip: o("writerClip"),
        prompt: o("format"),
        "images.image1": o("load"),
        system_prompt: o("sysPrompt"),
        max_length: 512,
        sampling_mode: "on",
        "sampling_mode.temperature": 0.7,
        "sampling_mode.top_k": 64,
        "sampling_mode.top_p": 0.95,
        "sampling_mode.min_p": 0.05,
        "sampling_mode.repetition_penalty": 1.05,
        "sampling_mode.presence_penalty": 0,
        "sampling_mode.seed": 0,
        thinking: true,
        use_default_template: true,
        mtp: "auto"
      }
    };
    /* The writer is always on (the old auto_prompt switch is gone):
       pickPrompt routes the vision-model writer, which reads the note
       box and decides from the image alone when the note is empty. */
    g.pickPrompt = {
      class_type: "ComfySwitchNode",
      inputs: { switch: !!auto, on_false: o("preset"), on_true: o("writer") }
    };
    g.preview = { class_type: "PreviewAny", inputs: { source: o("pickPrompt") } };
    g.encode = {
      class_type: "TextEncodeFibo2",
      inputs: {
        prompt: o("preview"),
        negative_prompt: "",
        width: 0,
        height: 0,
        batch_size: 1,
        clip: o("clip"),
        "images.image_1": o("load"),
        vae: o("vae")
      }
    };
    g.sample = {
      class_type: "KSampler",
      inputs: {
        seed,
        steps: tune.steps,
        cfg: tune.cfg,
        sampler_name: tune.sampler,
        scheduler: tune.scheduler,
        denoise: 1,
        model: o("unet"),
        positive: o("encode", 0),
        negative: o("encode", 1),
        latent_image: o("encode", 2)
      }
    };
    g.decode = { class_type: "VAEDecode", inputs: { samples: o("sample"), vae: o("vae") } };
    g.bright = { class_type: "AdjustBrightness", inputs: { factor: tune.brightness, images: o("decode") } };
    g.contrast = { class_type: "AdjustContrast", inputs: { factor: 1, images: o("bright") } };
    g.matte = { class_type: "ImageToMask", inputs: { channel: "red", image: o("contrast") } };
    g.thresh = { class_type: "ThresholdMask", inputs: { value: 0.85, mask: o("matte") } };
    g.pickMask = {
      class_type: "ComfySwitchNode",
      inputs: { switch: false, on_false: o("matte"), on_true: o("thresh") }
    };
    g.grow = { class_type: "GrowMask", inputs: { expand: 0, tapered_corners: true, mask: o("pickMask") } };
    g.invert = { class_type: "InvertMask", inputs: { mask: o("grow") } };
    g.join = { class_type: "JoinImageWithAlpha", inputs: { image: o("load"), alpha: o("invert") } };
    save("join");
    return g;
  }

  if (id === "qwen") {
    const tune = tuneOf(id, { sampler, scheduler, steps }) || {
      sampler: "euler", scheduler: "simple", steps: RECIPE.qwen.steps
    };
    g.unet = { class_type: "UNETLoader", inputs: { unet_name: FILES.qwen.name, weight_dtype: "default" } };
    g.clip = { class_type: "CLIPLoader", inputs: { clip_name: FILES.qwenText.name, type: "qwen_image", device: "default" } };
    g.vae = { class_type: "VAELoader", inputs: { vae_name: FILES.qwenVae.name } };
    g.empty = { class_type: "EmptyLatentImage", inputs: { width: 1024, height: 1024, batch_size: 1 } };
    g.cache = { class_type: "QwenImage21Cache", inputs: { device: "auto", dtype: "default", model: o("unet") } };
    g.encode = {
      class_type: "TextEncodeQwenImage21",
      inputs: {
        prompt: QWEN_PROMPT,
        negative_prompt: "",
        resolution: 0,
        clip: o("clip"),
        "images.image_1": o("load"),
        vae: o("vae")
      }
    };
    g.pickLatent = {
      class_type: "ComfySwitchNode",
      inputs: { switch: false, on_false: o("encode", 2), on_true: o("empty") }
    };
    g.sample = {
      class_type: "KSampler",
      inputs: {
        seed,
        steps: tune.steps,
        cfg: 1,
        sampler_name: tune.sampler,
        scheduler: tune.scheduler,
        denoise: 1,
        model: o("cache"),
        positive: o("encode", 0),
        negative: o("encode", 1),
        latent_image: o("pickLatent")
      }
    };
    g.decode = { class_type: "VAEDecode", inputs: { samples: o("sample"), vae: o("vae") } };
    save("decode");
    return g;
  }

  /* Native matte chain shared by LUCIDA, RMBG 2.0, BiRefNet and BiRefNet v2.
     BiRefNet v2 adds one GrowMask (expand 0) before the mask inversion. */
  g.bgmodel = {
    class_type: "LoadBackgroundRemovalModel",
    inputs: { bg_removal_name: NATIVE_FILES[id].name }
  };
  g.remove = {
    class_type: "RemoveBackground",
    inputs: { resolution: 1024, bg_removal_model: o("bgmodel"), image: o("load") }
  };
  let mask = "remove";
  if (id === "birefnet_v2") {
    g.grow = {
      class_type: "GrowMask",
      inputs: { expand: 0, tapered_corners: true, mask: o("remove") }
    };
    mask = "grow";
  }
  g.invert = { class_type: "InvertMask", inputs: { mask: o(mask) } };
  g.join = { class_type: "JoinImageWithAlpha", inputs: { image: o("load"), alpha: o("invert") } };
  save("join");
  return g;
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

/* One wired picture; Remove Background needs it before Generate. */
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
    cfg: Number(data?.studioCfg) || 0,
    brightness: Number(data?.studioBrightness) || 0,
    /* RMBG 3.0 subject_note (other engines ignore it). */
    note: typeof data?.studioRmbg3Note === "string" ? data.studioRmbg3Note : "",
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode) ? data.studioSeedMode : "random"
  };
}

/** Run-loop entry: node data + resolved input file name -> API graph. */
export function buildStudioRemoveBackgroundPrompt(data, fileName) {
  const plan = planOf(data);
  const graph = buildGraph({
    engine: plan.engine,
    file: String(fileName || ""),
    seed: plan.seed,
    sampler: plan.sampler,
    scheduler: plan.scheduler,
    steps: plan.steps,
    cfg: plan.cfg,
    brightness: plan.brightness,
    note: plan.note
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

export const RMBG3_NOTE_SYSTEM = `You write the optional subject note for RMBG 3.0, an image-matting model.
The note tells the matte writer which parts of the main subject must stay solid and which parts are see-through. Look only at the main subject(s) in the picture; ignore the background, lighting, colour mood, pose and camera.

Reply with ONE plain English sentence of at most 30 words, naming the subject and its visible parts and material. State what is opaque and what is see-through:
- opaque: paper, metal, skin, wood, stone, fabric, petals, fur, plastic, ceramic, food;
- see-through: clear or coloured glass, liquid, frosted glass, sheer fabric, tulle, veil, mesh, smoke, steam, thin film.
Say whether a transparent part is clear, frosted, tinted or coloured; coloured glass is still see-through, never call it opaque. If the subject is entirely solid, say "entirely opaque".
Never describe the scene, background, style, lighting, pose, camera, or what the object is used for. Never write instructions ("remove the background", "keep the subject"). No lists, quotes, markdown or explanations.

Examples:
Clear glass bottle with a paper label and a metal cap: the glass and liquid are see-through, the label and cap are opaque.
Frosted serum bottle: the glass body is semi-transparent, the dropper cap is opaque and the inner tube is visible.
Bride wearing a tulle veil: the gown and skin are opaque, the veil is see-through.
Solid leather handbag with brass hardware: entirely opaque.`;
export const RMBG3_NOTE_ASK = "Describe the main subject's materials and see-through parts for the note.";

/* Subject-note reverse-prompt graph (eye button): the shared MOSS 9B
   vision reader writes one plain sentence about materials and see-through
   parts into the note box. Same reader model as Extend the Picture's
   Describe, no extra weights beyond the reader. */
export function buildStudioRemoveBackgroundNoteGraph(file) {
  return {
    load: { class_type: "LoadImage", inputs: { image: String(file || "") } },
    reader: {
      class_type: "CLIPLoader",
      inputs: { clip_name: FILES.mossNote.name, type: "moss_image", device: "default" }
    },
    note: {
      class_type: "TextGenerateV2",
      inputs: {
        clip: o("reader"),
        prompt: RMBG3_NOTE_ASK,
        "images.image1": o("load"),
        system_prompt: RMBG3_NOTE_SYSTEM,
        max_length: 300,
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
      }
    },
    answer: { class_type: "PreviewAny", inputs: { source: o("note") } }
  };
}
