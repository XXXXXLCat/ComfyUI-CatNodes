/* Studio video interpolation: the six official frame-interpolation templates
   folded into one composer — FILM Net fp16 and RIFE (v4.25 / v4.25 lite /
   v4.25 heavy / v4.26 / v4.26 heavy, picked from a variant button). Every
   template is the same chain (load video, get components, load a
   frame-interpolation model, interpolate the frames by a multiplier, rebuild
   the video at the source or multiplied fps, save) and differs only in the
   model file. One wired video clip goes in and the whole clip comes back with
   its frame rate multiplied and its audio preserved. The `enableFpsMultiplier`
   switch mirrors the official template's "Apply multiplier to FPS?" boolean:
   on, the output fps is multiplied so the clip keeps its duration; off, the
   source fps is kept. Local ComfyUI only — nothing here touches the workflow
   store. */
import { outPrefix } from "./studio-output-paths.js";

function fileOf(folder, node, field, name, label, size) {
  return { folder, node, field, name, label, size };
}

const FOLDER = "frame_interpolation";
const LOADER = "FrameInterpolationModelLoader";
const FIELD = "model_name";
const FILES = {
  filmnet: fileOf(FOLDER, LOADER, FIELD,
    "film_net_fp16.safetensors", "FILM Net fp16", 0),
  rife425: fileOf(FOLDER, LOADER, FIELD,
    "rife_v4.25.safetensors", "RIFE v4.25", 0),
  rife425heavy: fileOf(FOLDER, LOADER, FIELD,
    "rife_v4.25_heavy.safetensors", "RIFE v4.25 heavy", 0),
  rife425lite: fileOf(FOLDER, LOADER, FIELD,
    "rife_v4.25_lite.safetensors", "RIFE v4.25 lite", 0),
  rife426: fileOf(FOLDER, LOADER, FIELD,
    "rife_v4.26.safetensors", "RIFE v4.26", 0),
  rife426heavy: fileOf(FOLDER, LOADER, FIELD,
    "rife_v4.26_heavy.safetensors", "RIFE v4.26 heavy", 0)
};

/* Two model entries: FILM Net has a single fp16 checkpoint; the five RIFE
   checkpoints are folded into one model whose variant button picks the file.
   The multiplier (studioScale) and FPS switch (studioFpsMultiplier) work for
   both models and every RIFE variant. */
export const MODELS = {
  filmnet: {
    id: "filmnet", name: "FILM Net", maker: "Google", version: "fp16",
    variants: [
      { id: "fp16", label: "fp16", file: FILES.filmnet }
    ],
    files: () => [FILES.filmnet]
  },
  rife: {
    id: "rife", name: "RIFE", maker: "Megvii", version: "v4.25 / v4.26",
    variants: [
      { id: "v425", label: "v4.25", file: FILES.rife425 },
      { id: "v425lite", label: "v4.25 lite", file: FILES.rife425lite },
      { id: "v425heavy", label: "v4.25 heavy", file: FILES.rife425heavy },
      { id: "v426", label: "v4.26", file: FILES.rife426 },
      { id: "v426heavy", label: "v4.26 heavy", file: FILES.rife426heavy }
    ],
    files: () => [
      FILES.rife425, FILES.rife425lite, FILES.rife425heavy,
      FILES.rife426, FILES.rife426heavy
    ]
  }
};

export const OPEN_ORDER = ["filmnet", "rife"];
export const DEFAULT_MODEL = "filmnet";
export const DEFAULT_VARIANT = "fp16";

/* Frame multipliers offered by the scale dropdown (official templates ship 2x). */
export const SCALES = [2, 4, 8];
export const DEFAULT_SCALE = 2;
export const scaleOf = (value) => {
  const n = Number(value);
  return SCALES.includes(n) ? n : DEFAULT_SCALE;
};

export const MODEL_LIST = OPEN_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "video_interpolate",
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
    refs: 0,
    videoRefs: 1,
    audioRefs: 0,
    files: 1,
    start: false,
    end: "no",
    needsClip: true,
    local: true,
    sampled: true,
    tag: ""
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const isStudioVideoInterpolate = (data) =>
  !!data && data.studio === true && data.studioKind === "video_interpolate";

/* Variant helpers mirror the upscale composers: the variant button lists the
   checkpoints of the selected model and stores the picked variant id. */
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
export const scalesOf = (id) => (modelOf(id).scales || SCALES).slice();

/* One wired video clip; interpolation always covers the full clip. */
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
    clipNeedKey: "studio.videoInterpolateNeedClip"
  };
}

/* The stored video pick as the build argument (always the whole clip). */
export function clipOf(data) {
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs : [];
  const raw = list.find((r) => r && r.name && (r.kind === "video" || !r.kind));
  if (!raw) return null;
  return {
    ...raw,
    name: raw.name,
    filename: raw.filename || raw.name,
    sound: raw.sound === undefined ? true : !!raw.sound
  };
}

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const SAVE_AUTO = { format: "auto", codec: "auto", "format.codec": "auto" };

/* The official frame-interpolation chain. ComfySwitchNode picks the source
   fps (parts output 2) or the multiplied fps (source fps * multiplier) from
   a PrimitiveBoolean, and ComfyMathExpression caps the factor at 16. */
export function buildGraph({
  model = DEFAULT_MODEL,
  variant,
  clipName,
  scale = DEFAULT_SCALE,
  enableFpsMultiplier = true,
  sound = true
} = {}) {
  const id = modelOf(model).id;
  const picked = variantOf(id, variant);
  const mult = scaleOf(scale);
  const g = {
    clip: { class_type: "LoadVideo", inputs: { file: String(clipName || "") } },
    parts: { class_type: "GetVideoComponents", inputs: { video: o("clip") } },
    interpModel: {
      class_type: "FrameInterpolationModelLoader",
      inputs: { model_name: picked.file.name }
    },
    multiplier: { class_type: "PrimitiveInt", inputs: { value: mult } },
    interp: {
      class_type: "FrameInterpolate",
      inputs: {
        multiplier: o("multiplier"),
        interp_model: o("interpModel"),
        images: o("parts", 0)
      }
    },
    fpsExpr: {
      class_type: "ComfyMathExpression",
      inputs: {
        expression: "min(abs(b), 16) * a",
        "values.a": o("parts", 2),
        "values.b": o("multiplier")
      }
    },
    fpsFlag: {
      class_type: "PrimitiveBoolean",
      inputs: { value: enableFpsMultiplier !== false }
    },
    fpsSelect: {
      class_type: "ComfySwitchNode",
      inputs: {
        switch: o("fpsFlag"),
        on_false: o("parts", 2),
        on_true: o("fpsExpr")
      }
    },
    composite: {
      class_type: "CreateVideo",
      inputs: {
        fps: o("fpsSelect"),
        bit_depth: "auto",
        color_space: "sRGB",
        chroma_subsampling: "auto",
        codec: "none",
        images: o("interp"),
        ...(sound ? { audio: o("parts", 1) } : {})
      }
    },
    save: {
      class_type: "SaveVideo",
      inputs: { video: o("composite"), filename_prefix: outPrefix(modelOf(model).name, "Interpolate"), ...SAVE_AUTO }
    }
  };
  return g;
}

/* Read the node's persisted composer fields into the buildGraph args. */
export function planOf(data, clipName) {
  const id = modelOf(data?.studioModel).id;
  const variant = variantIdOf(id, data?.studioUpscaleVariant);
  const clip = clipOf(data) || {};
  return {
    model: id,
    variant,
    scale: scaleOf(data?.studioScale),
    enableFpsMultiplier: data?.studioFpsMultiplier !== false,
    clipName: String(clipName || clip.name || ""),
    sound: clip.sound !== false
  };
}

/** Run-loop entry: node data + resolved video file name -> API graph. */
export function buildStudioVideoInterpolatePrompt(data, clipName) {
  const plan = planOf(data, clipName);
  const graph = buildGraph({
    model: plan.model,
    variant: plan.variant,
    scale: plan.scale,
    enableFpsMultiplier: plan.enableFpsMultiplier,
    clipName: plan.clipName,
    sound: plan.sound
  });
  return {
    graph,
    model: plan.model,
    variant: plan.variant,
    scale: plan.scale,
    enableFpsMultiplier: plan.enableFpsMultiplier,
    ratio: null,
    size: "",
    seconds: null,
    seeds: [],
    count: 1,
    seedMode: "random"
  };
}
