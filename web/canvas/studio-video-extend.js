/* Studio video extend: the official Extend Video desktop app ported to the
   canvas as a code-built API graph. Local ComfyUI only — MiniMax H3 and
   Pika H3 Flex (no cloud / credits models). The graph, prompt wrap, frame
   math and trim defaults match the shipped page: a wired video clip is
   trimmed on a timeline, its last 39 frames (at 24 fps) anchor the new clip,
   and the result is either the joined video or only the new part.
   Nothing here touches the workflow store. */
import { outPrefix } from "./studio-output-paths.js";

function fileOf(folder, node, field, name, label, size) {
  return { folder, node, field, name, label, size };
}

const FILES = {
  h3: fileOf(
    "diffusion_models",
    "UNETLoader",
    "unet_name",
    "minimax_h3_fl2va_pruned_int8_convrot.safetensors",
    "MiniMax H3",
    20970379616
  ),
  h3Text: fileOf(
    "text_encoders",
    "CLIPLoader",
    "clip_name",
    "qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",
    "its text encoder",
    15687142551
  ),
  h3Vae: fileOf(
    "vae",
    "VAELoader",
    "vae_name",
    "minimax_h3_video_vae_int8_convrot.safetensors",
    "its video VAE",
    2811065184
  ),
  h3Audio: fileOf(
    "vae",
    "VAELoader",
    "vae_name",
    "minimax_h3_audio_vae_fp32.safetensors",
    "its sound VAE",
    605254808
  ),
  pika: fileOf(
    "loras",
    "LoraLoaderModelOnly",
    "lora_name",
    "pika_h3_flex_fl2va_v1_bf16.safetensors",
    "the Pika H3 Flex LoRA",
    1956172304
  ),
  fast: fileOf(
    "loras",
    "LoraLoaderModelOnly",
    "lora_name",
    "minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors",
    "its Turbo LoRA",
    1956193000
  ),
  dmad8: fileOf(
    "loras",
    "LoraLoaderModelOnly",
    "lora_name",
    "MiniMax-H3\\dmad_minimax_h3_8step_full_critic_comfyui.safetensors",
    "the DMAD 8-step LoRA",
    0
  ),
  dmad4: fileOf(
    "loras",
    "LoraLoaderModelOnly",
    "lora_name",
    "MiniMax-H3\\dmad_minimax_h3_4step_full_critic_comfyui.safetensors",
    "the DMAD 4-step LoRA",
    0
  )
};

/* ByteDance few-step LoRAs for MiniMax H3: the 8-step LoRA runs 10 sampling
   steps, the 4-step LoRA runs 6, both on lcm + simple with SigmaShift 12/2. */
export const DMAD_VARIANTS = [
  { id: "dmad8", label: "8 步", steps: 10, file: FILES.dmad8 },
  { id: "dmad4", label: "4 步", steps: 6, file: FILES.dmad4 }
];
const DEFAULT_DMAD_VARIANT = "dmad8";
const dmadVariant = (variant) => {
  const key = String(variant == null ? "" : variant).trim().toLowerCase();
  return DMAD_VARIANTS.find((v) => v.id === key) || DMAD_VARIANTS[0];
};

const H3_FPS = 24;
const H3_CONTEXT = 39;
const H3_CLIP = 17;
const MAX_SEED = 4294967296;
const SAME_RATE = 0.5;
const SLOWER = 0.9;

const H3_SIZES = {
  "480p": { edge: 480, most: 864 * 480 },
  "768p": { edge: 768, most: 1344 * 768 }
};
const QUALITIES = { h3: ["480p", "768p"], pika: ["480p", "768p"], dmad: ["480p", "768p"] };
const DEFAULT_QUALITY = { h3: "768p", pika: "768p", dmad: "768p" };

/* Source clip span on the timeline (local: LIMITS.min 2 .. LOCAL_MAX 10) and
   the added seconds range (ADD: 4 .. 13, default 5) from the page. */
export const CLIP_RANGE = [2, 10];
export const ADD_RANGE = [4, 13];
export const ADD_DEFAULT = 5;

export const SAMPLERS = [
  "euler", "euler_ancestral", "er_sde", "dpmpp_2m", "dpmpp_2m_sde", "dpmpp_sde",
  "res_multistep", "lcm", "uni_pc", "heun", "dpmpp_2s_ancestral", "dpmpp_3m_sde",
  "ddim", "deis", "sa_solver"
];
export const SCHEDULERS = [
  "simple", "normal", "karras", "exponential", "sgm_uniform", "beta",
  "linear_quadratic", "kl_optimal", "ddim_uniform"
];
const PIKA_STEPS = "pika";
const TUNED = {
  pika: { sampler: "lcm", scheduler: PIKA_STEPS, steps: 6 },
  h3: { sampler: "res_multistep", scheduler: "simple", steps: 20 },
  h3turbo: { sampler: "res_multistep", scheduler: "simple", steps: 8 },
  dmad8: { sampler: "lcm", scheduler: "simple", steps: 10 },
  dmad4: { sampler: "lcm", scheduler: "simple", steps: 6 }
};
const PIKA_SIGMAS = "1.0, 0.972973, 0.923077, 0.8, 0.571429, 0.333333, 0.0";
const SAVE_AUTO = { format: "auto", codec: "auto", "format.codec": "auto" };

const H3_NEXT = "The video carries on from its opening frames: the same subjects in the same place and light keep moving naturally, and the camera keeps its movement.";
const H3_SOUND = "The same ambient sound as in the opening frames continues at the same level.";

const tuneKey = (model, turbo, variant) => (
  model === "h3" && turbo
    ? "h3turbo"
    : (model === "dmad" ? dmadVariant(variant).id : model)
);
const settingsOf = (model, turbo, variant) => TUNED[tuneKey(model, turbo, variant)] ?? null;
export const schedulersOf = (model) => (model === "pika" ? [PIKA_STEPS, ...SCHEDULERS] : SCHEDULERS);

/* Official tuneOf(): an unknown sampler/scheduler falls back to the tuned
   base; a Pika-scheduler plan always runs its fixed 6-step sigma ladder. */
export function tuneOf(model, { turbo, variant, sampler, scheduler, steps } = {}) {
  const shipped = settingsOf(model, turbo, variant);
  if (!shipped) return null;
  /* Shipped defaults → global overrides → node's explicit values. */
  const override = (param) => (typeof window !== "undefined" && window.InfCanvas?.prefs?.modelParamOverride)
    ? window.InfCanvas.prefs.modelParamOverride("video_extend", model, param) : undefined;
  const defSampler = override("sampler");
  const defScheduler = override("scheduler");
  const defSteps = Number(override("steps"));
  const base = {
    sampler: SAMPLERS.includes(defSampler) ? defSampler : shipped.sampler,
    scheduler: schedulersOf(model).includes(defScheduler) ? defScheduler : shipped.scheduler,
    steps: Number.isFinite(defSteps) && defSteps > 0
      ? Math.min(100, Math.max(1, Math.round(defSteps))) : shipped.steps,
  };
  const plan = schedulersOf(model).includes(scheduler) ? scheduler : base.scheduler;
  const n = Number(steps);
  const custom = Number.isFinite(n) && String(steps ?? "").trim() !== "" && n > 0;
  return {
    turbo: model === "h3" && !!turbo,
    sampler: SAMPLERS.includes(sampler) ? sampler : base.sampler,
    scheduler: plan,
    steps: plan === PIKA_STEPS
      ? TUNED.pika.steps
      : (custom ? Math.min(100, Math.max(1, Math.round(n))) : base.steps)
  };
}

/* ---- model table ------------------------------------------------------ */

export const MODELS = {
  h3: {
    id: "h3",
    name: "MiniMax H3",
    maker: "MiniMax",
    family: "h3",
    version: "0.30.0",
    sizes: QUALITIES.h3,
    size: DEFAULT_QUALITY.h3,
    seconds: CLIP_RANGE,
    fps: H3_FPS,
    fast: true,
    local: true,
    turboDefault: true,
    files: () => [FILES.h3, FILES.h3Text, FILES.h3Vae, FILES.h3Audio, FILES.fast]
  },
  pika: {
    id: "pika",
    name: "Pika H3 Flex",
    maker: "Pika",
    family: "h3",
    version: "0.44.0",
    sizes: QUALITIES.pika,
    size: DEFAULT_QUALITY.pika,
    seconds: CLIP_RANGE,
    fps: H3_FPS,
    fast: false,
    local: true,
    turboDefault: false,
    files: () => [FILES.h3, FILES.h3Text, FILES.h3Vae, FILES.h3Audio, FILES.pika]
  },
  dmad: {
    id: "dmad",
    name: "DMAD H3",
    maker: "ByteDance",
    family: "h3",
    version: "H3",
    sizes: QUALITIES.dmad,
    size: DEFAULT_QUALITY.dmad,
    seconds: CLIP_RANGE,
    fps: H3_FPS,
    fast: false,
    local: true,
    turboDefault: false,
    dmad: true,
    variants: DMAD_VARIANTS,
    files: () => [FILES.h3, FILES.h3Text, FILES.h3Vae, FILES.h3Audio, FILES.dmad8, FILES.dmad4]
  }
};

export const OPEN_VIDEO_ORDER = ["h3", "pika", "dmad"];
export const DEFAULT_MODEL = "h3";

export const MODEL_LIST = OPEN_VIDEO_ORDER.map((id) => {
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
    sizes: m.sizes,
    size: m.size,
    seconds: m.seconds,
    fps: m.fps,
    refs: 0,
    videoRefs: 1,
    audioRefs: 0,
    start: false,
    end: "no",
    sound: "sound",
    keepsRatio: true,
    turbo: !!m.fast,
    writer: false,
    local: true,
    tag: "",
    turboDefault: m.turboDefault
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const dmadVariantsOf = (id) => (specOf(id).variants || DMAD_VARIANTS).slice();
export const dmadVariantIdOf = (id, value) => {
  const list = specOf(id).dmad ? DMAD_VARIANTS : [];
  const key = String(value == null ? "" : value).trim().toLowerCase();
  const v = list.find((x) => x.id === key) || list[0];
  return v ? v.id : "";
};
export const DEFAULT_DMAD_VARIANT_ID = DEFAULT_DMAD_VARIANT;
export const isStudioVideoExtend = (data) => !!data && data.studio === true && data.studioKind === "video_extend";

export const addRange = () => [ADD_RANGE[0], ADD_RANGE[1]];
export const clampAdd = (id, value) => {
  const [min, max] = addRange(id);
  const text = String(value ?? "").trim();
  const n = Math.round(Number(value));
  return Number.isFinite(n) && text !== "" ? Math.max(min, Math.min(max, n)) : ADD_DEFAULT;
};
export const qualityListOf = (id) => specOf(id).sizes;
export const qualityNowOf = (id, value) => {
  const spec = specOf(id);
  return spec.sizes.includes(value) ? value : spec.size;
};

/* Official h3Size(): the source clip's own aspect at the quality edge, capped
   by the pixel budget and rounded to the 32px grid. */
export function h3Size(w, h, quality = "768p") {
  const { edge, most } = H3_SIZES[quality] || H3_SIZES["768p"];
  const sw = Number(w) > 0 ? Number(w) : 1280;
  const sh = Number(h) > 0 ? Number(h) : 720;
  const k = edge / Math.min(sw, sh);
  const fit = Math.min(1, Math.sqrt(most / (sw * k * sh * k)));
  const side = (x) => Math.max(32, Math.round((x * k * fit) / 32) * 32);
  return [side(sw), side(sh)];
}

export const dimsOf = (id, w, h, quality) => h3Size(w, h, qualityNowOf(id, quality));

/* One wired video clip, 2..10 seconds selected on its timeline; the source
   audio always follows the kept part (the page has no per-clip sound toggle). */
export function pickRulesOf(id) {
  const m = specOf(id);
  return {
    kind: "video",
    id: m.id,
    name: m.name,
    refs: 0,
    files: 1,
    clips: { max: 1, each: [CLIP_RANGE[0], CLIP_RANGE[1]], total: CLIP_RANGE[1] },
    audios: null,
    start: false,
    end: "no",
    extend: true,
    needsClip: true
  };
}

/* The stored video pick as the build arguments: trimmed span plus the
   persisted file identity (filename / subfolder / type) the run needs to
   import and load it. */
export function clipOf(data) {
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs : [];
  const raw = list.find((r) => r && r.name && (r.kind === "video" || !r.kind));
  if (!raw) return null;
  const duration = Math.max(0, Number(raw.duration != null ? raw.duration : raw.length) || 0);
  const from = Math.max(0, Math.min(Number(raw.from) || 0, duration > 0 ? duration - 0.1 : Number.MAX_SAFE_INTEGER));
  const rawTo = raw.to != null ? Number(raw.to) : 0;
  const to = rawTo > from ? rawTo : (duration > from ? duration : from + CLIP_RANGE[0]);
  const length = Math.max(0.1, (duration > 0 ? Math.min(to, duration) : to) - from);
  return {
    ...raw,
    name: raw.name,
    filename: raw.filename || raw.name,
    start: Math.round(from * 10) / 10,
    length: Math.round(length * 10) / 10,
    sound: raw.sound === undefined ? true : !!raw.sound
  };
}

/* ---- graph ------------------------------------------------------------ */

const o = (id, i = 0) => [id, i];
const h3NewFrames = (add) => Math.max(1, Math.round(add * H3_FPS));
const h3Length = (add) => H3_CONTEXT + Math.ceil(h3NewFrames(add) / H3_CLIP) * H3_CLIP;

/* Official atRate(): resample the cut clip's frames to `rate` (24 fps) while
   keeping its real speed — repeat each frame when the source is slow, or
   sample uniformly when it is already fast / matches the rate. */
function atRate(g, p, frames, fromRate, rate) {
  g[`${p}_count`] = { class_type: "GetImageSize", inputs: { image: frames } };
  g[`${p}_frames`] = {
    class_type: "ComfyMathExpression",
    inputs: { expression: `max(1, round(a * ${rate} / b))`, "values.a": o(`${p}_count`, 2), "values.b": fromRate }
  };
  g[`${p}_repeat`] = {
    class_type: "ComfyMathExpression",
    inputs: { expression: `max(1, ceil(${rate} / a))`, "values.a": fromRate }
  };
  g[`${p}_slow`] = {
    class_type: "ComfyMathExpression",
    inputs: { expression: `a < ${rate * SLOWER}`, "values.a": fromRate }
  };
  g[`${p}_same`] = {
    class_type: "ComfyMathExpression",
    inputs: { expression: `(a - ${rate}) * (a - ${rate}) < ${SAME_RATE * SAME_RATE}`, "values.a": fromRate }
  };
  g[`${p}_in_fps`] = {
    class_type: "ComfyMathExpression",
    inputs: { expression: "a * b", "values.a": fromRate, "values.b": o(`${p}_repeat`, 1) }
  };
  g[`${p}_each`] = { class_type: "RebatchImages", inputs: { images: frames, batch_size: 1 } };
  g[`${p}_repeated`] = { class_type: "RepeatImageBatch", inputs: { image: o(`${p}_each`), amount: o(`${p}_repeat`, 1) } };
  g[`${p}_joined`] = { class_type: "RebatchImages", inputs: { images: o(`${p}_repeated`), batch_size: 4096 } };
  g[`${p}_frames_in`] = {
    class_type: "ComfySwitchNode",
    inputs: { switch: o(`${p}_slow`, 2), on_false: frames, on_true: o(`${p}_joined`) }
  };
  g[`${p}_timed`] = { class_type: "CreateVideo", inputs: { images: o(`${p}_frames_in`), fps: o(`${p}_in_fps`, 0) } };
  g[`${p}_rated`] = {
    class_type: "VideoFrameSample",
    inputs: { video: o(`${p}_timed`), num_frames: o(`${p}_frames`, 1), strategy: "uniform", seed: 0 }
  };
  g[`${p}_src`] = { class_type: "GetVideoComponents", inputs: { video: o(`${p}_rated`) } };
  g[`${p}_out`] = {
    class_type: "ComfySwitchNode",
    inputs: { switch: o(`${p}_same`, 2), on_false: o(`${p}_src`), on_true: frames }
  };
  return o(`${p}_out`);
}

/* Official joinNodes(): the kept part (fitted frames) followed by the new
   frames; the source audio padded to the kept span, then the new clip's own
   sound when sound is on. */
function joinNodes(g, { kept, fresh, freshSound, rate, length, sound, tag = "", name = "" }) {
  g.j_frames = { class_type: "BatchImagesNode", inputs: { "images.image0": kept, "images.image1": fresh } };
  g.a_quiet = { class_type: "EmptyAudio", inputs: { duration: length, sample_rate: 44100, channels: 2 } };
  g.a_src = { class_type: "AudioMerge", inputs: { audio1: o("a_quiet"), audio2: o("parts", 1), merge_method: "add" } };
  if (sound) g.a_all = { class_type: "AudioConcat", inputs: { audio1: o("a_src"), audio2: freshSound, direction: "after" } };
  g.out_video = {
    class_type: "CreateVideo",
    inputs: { images: o("j_frames"), audio: o(sound ? "a_all" : "a_src"), fps: rate }
  };
  g.save = {
    class_type: "SaveVideo",
    inputs: { video: o("out_video"), filename_prefix: outPrefix(name, "Extend"), ...SAVE_AUTO }
  };
}

/* Official h3Prompt(): wraps a bare idea into the H3 structured caption. An
   empty prompt falls back to the carry-on sentence; a caption already
   carrying integrated_multimodal_description / subject_definitions passes
   through untouched. */
export function h3Prompt(text) {
  const said = (text ?? "").trim().replace(/\s*\n\s*\n\s*/g, "\n");
  if (/^(integrated_multimodal_description|subject_definitions)\s*:/i.test(said)) return (text ?? "").trim();
  const shot = /^\[Shot 1\]/i.test(said) ? said : `[Shot 1] One continuous shot with no cuts. ${said || H3_NEXT}`;
  const fields = [`integrated_multimodal_description: ${shot}`, `overall_soundscape: ${H3_SOUND}`];
  const music = /\b(music|score|soundtrack)\b/i.test(
    said.replace(
      /\b(?:no|without|not any|(?:do not|don't|never) (?:add|use|play|include)(?: any)?)\s+(?:background\s+)?(?:music|score|soundtrack)\b|\b(?:music|score|soundtrack)-free\b/gi,
      ""
    )
  );
  if (!music) fields.push("non_diegetic_music: N/A");
  return fields.join("\n\n");
}

/* The Extend Video API graph for one run. `clipName` is the input-relative
   file name LoadVideo reads; `out` is "join" (kept + new, the page default)
   or "new" (only the generated part). */
export function buildGraph({
  model = DEFAULT_MODEL,
  variant = DEFAULT_DMAD_VARIANT_ID,
  clipName,
  start = 0,
  length = CLIP_RANGE[1],
  add = ADD_DEFAULT,
  w = 1280,
  h = 720,
  quality = "768p",
  sound = true,
  prompt = "",
  seed = 0,
  turbo = true,
  sampler,
  scheduler,
  steps,
  out = "join"
}) {
  const name = MODELS[model]?.name ?? MODELS[DEFAULT_MODEL].name;
  const pika = model === "pika";
  const dmad = model === "dmad";
  const set = tuneOf(dmad ? "dmad" : pika ? "pika" : "h3", { turbo, variant, sampler, scheduler, steps });
  const tuned = o(pika ? "h_pika" : dmad ? "h_sigma" : set.turbo ? "h_fast" : "h_unet");
  const size = QUALITIES[model]?.includes(quality) ? quality : DEFAULT_QUALITY[model] || DEFAULT_QUALITY.h3;
  const [W, H] = h3Size(w, h, size);
  const fresh = h3NewFrames(add);
  const lead = H3_CONTEXT / H3_FPS;
  const g = {
    clip: { class_type: "LoadVideo", inputs: { file: clipName } },
    cut: { class_type: "Video Slice", inputs: { video: o("clip"), start_time: start, duration: length, strict_duration: false } },
    parts: { class_type: "GetVideoComponents", inputs: { video: o("cut") } }
  };
  const frames = atRate(g, "p", o("parts", 0), o("parts", 2), H3_FPS);
  Object.assign(g, {
    p_fit: { class_type: "ImageScale", inputs: { image: frames, upscale_method: "lanczos", width: W, height: H, crop: "center" } },
    c_frames: { class_type: "ImageFromBatch", inputs: { image: o("p_fit"), batch_index: -H3_CONTEXT, length: H3_CONTEXT } },
    c_sound: { class_type: "TrimAudioDuration", inputs: { audio: o("parts", 1), start_index: -lead, duration: lead } },
    h_unet: { class_type: "UNETLoader", inputs: { unet_name: FILES.h3.name, weight_dtype: "default" } },
    h_clip: { class_type: "CLIPLoader", inputs: { clip_name: FILES.h3Text.name, type: "minimax", device: "default" } },
    h_vae: { class_type: "VAELoader", inputs: { vae_name: FILES.h3Vae.name } },
    h_audio_vae: { class_type: "VAELoader", inputs: { vae_name: FILES.h3Audio.name } },
    h_i2v: {
      class_type: "MiniMaxH3ImageToVideo",
      inputs: { clip: o("h_clip"), vae: o("h_vae"), prompt: h3Prompt(prompt), width: W, height: H, length: h3Length(add) }
    },
    h_context: {
      class_type: "MiniMaxH3AddGuide",
      inputs: {
        positive: o("h_i2v", 0),
        latent: o("h_i2v", 1),
        frame_idx: 0,
        vae: o("h_vae"),
        audio_vae: o("h_audio_vae"),
        image: o("c_frames"),
        audio: o("c_sound")
      }
    },
    h_noise: { class_type: "RandomNoise", inputs: { noise_seed: seed } },
    h_guide: { class_type: "BasicGuider", inputs: { model: tuned, conditioning: o("h_context") } },
    h_pick: { class_type: "KSamplerSelect", inputs: { sampler_name: set.sampler } },
    h_steps: set.scheduler === PIKA_STEPS
      ? { class_type: "ManualSigmas", inputs: { sigmas: PIKA_SIGMAS } }
      : { class_type: "BasicScheduler", inputs: { model: tuned, scheduler: set.scheduler, steps: set.steps, denoise: 1 } },
    h_sample: {
      class_type: "SamplerCustomAdvanced",
      inputs: { noise: o("h_noise"), guider: o("h_guide"), sampler: o("h_pick"), sigmas: o("h_steps"), latent_image: o("h_i2v", 1) }
    },
    h_frames: { class_type: "VAEDecode", inputs: { samples: o("h_sample"), vae: o("h_vae") } },
    n_frames: { class_type: "ImageFromBatch", inputs: { image: o("h_frames"), batch_index: H3_CONTEXT, length: fresh } }
  });
  if (dmad) {
    g.h_dmad = {
      class_type: "LoraLoaderModelOnly",
      inputs: { model: o("h_unet"), lora_name: dmadVariant(variant).file.name, strength_model: 1 }
    };
    g.h_sigma = {
      class_type: "MiniMaxH3SigmaShift",
      inputs: { model: o("h_dmad"), shift_video: 12, shift_audio: 2 }
    };
  }
  if (sound) {
    g.h_sound = { class_type: "VAEDecodeAudio", inputs: { samples: o("h_sample"), vae: o("h_audio_vae") } };
    g.n_audio = { class_type: "TrimAudioDuration", inputs: { audio: o("h_sound"), start_index: lead, duration: fresh / H3_FPS } };
  }
  if (pika) g.h_pika = { class_type: "LoraLoaderModelOnly", inputs: { model: o("h_unet"), lora_name: FILES.pika.name, strength_model: 1 } };
  else if (set.turbo) g.h_fast = { class_type: "LoraLoaderModelOnly", inputs: { model: o("h_unet"), lora_name: FILES.fast.name, strength_model: 1 } };
  if (out === "new") {
    /* Only the newly generated part: the decoded frames (plus their sound)
       become the saved video; nothing of the kept part is joined. */
    g.out_video = {
      class_type: "CreateVideo",
      inputs: { images: o("n_frames"), ...(sound ? { audio: o("n_audio") } : {}), fps: H3_FPS }
    };
    g.save = {
      class_type: "SaveVideo",
      inputs: { video: o("out_video"), filename_prefix: outPrefix(name, "Extend"), ...SAVE_AUTO }
    };
    return g;
  }
  joinNodes(g, { kept: o("p_fit"), fresh: o("n_frames"), freshSound: o("n_audio"), rate: H3_FPS, length, sound, tag: "result", name });
  return g;
}

/* Read the node's persisted composer fields into the buildGraph args. */
export function planOf(data, promptText, clipName) {
  const id = modelOf(data?.studioModel).id;
  const spec = specOf(id);
  const quality = qualityNowOf(id, data?.studioSize);
  const add = clampAdd(id, data?.studioSeconds);
  const clip = clipOf(data) || {};
  const w = Number(clip.w) > 0 ? Number(clip.w) : 1280;
  const h = Number(clip.h) > 0 ? Number(clip.h) : 720;
  const [width, height] = h3Size(w, h, quality);
  const seedText = data?.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seedNum = seedText ? Number(seedText) % MAX_SEED : Math.floor(Math.random() * MAX_SEED);
  const turbo = data?.studioTurbo == null ? spec.turboDefault !== false : !!data.studioTurbo;
  const out = data?.studioExtendOut === "new" ? "new" : "join";
  const sound = data?.studioExtendSound !== false;
  return {
    model: id,
    variant: dmadVariantIdOf(id, data?.studioUpscaleVariant),
    clipName: String(clipName || clip.name || ""),
    start: Number(clip.start) || 0,
    length: Number(clip.length) || CLIP_RANGE[0],
    add,
    w,
    h,
    quality,
    sound,
    prompt: String(promptText || ""),
    seed: seedNum,
    seedText,
    turbo,
    sampler: typeof data?.studioSampler === "string" ? data.studioSampler : "",
    scheduler: typeof data?.studioScheduler === "string" ? data.studioScheduler : "",
    steps: Number(data?.studioSteps) || 0,
    out,
    width,
    height
  };
}

/** Run-loop entry: node data + prompt text + resolved clip input name +
    wired LoRA stack -> API graph. External LoRAs graft onto the guider's
    MODEL source, like every other Studio generator. */
export function buildStudioVideoExtendPrompt(data, promptText, clipName, externalLoras = []) {
  const plan = planOf(data, promptText, clipName);
  const graph = buildGraph(plan);
  const loras = (externalLoras || []).filter((e) => e && e.name && e.enabled !== false);
  for (let i = 0; i < loras.length; i += 1) {
    const lora = loras[i];
    const targets = Object.keys(graph).filter((id) => {
      const node = graph[id];
      return node && node.class_type === "BasicGuider";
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
  return {
    graph,
    model: plan.model,
    ratio: null,
    size: plan.quality,
    seconds: plan.add,
    seeds: [String(plan.seed)],
    count: 1,
    turbo: plan.turbo,
    width: plan.width,
    height: plan.height,
    out: plan.out,
    sound: plan.sound,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode)
      ? data.studioSeedMode : "random"
  };
}
