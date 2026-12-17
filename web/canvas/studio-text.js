/* Studio text generator: open-weight LLM model table and the code-built
   TextGenerateV2 graph (no workflow JSON lookup).

   Three models share one composer (prompt / max length / thinking / seed):
     - Gemma 4 12B   -> gemma4_12b_int8_convrot.safetensors  (image + video + audio refs)
     - Qwen 3.8 27B  -> qwen3.8_27b_wxa8_gptq.safetensors    (image + video refs, no audio)
     - Qwen 3.5 9B   -> qwen3.5_9b_w4a8_gptq.safetensors     (image + video refs, no audio)

   Builds the same API shape as the official text-gen workflows: CLIPLoader
   (stable_diffusion) -> TextGenerateV2 (sampling_mode on, seed, thinking) ->
   PreviewAny. Wired image / video / audio references become LoadImage /
   LoadVideo + GetVideoComponents / LoadAudio (with TrimAudioDuration when a
   kept span differs) feeding images.imageN / videos.videoN / audios.audioN. */

export const TEXT_ORDER = ["gemma4", "qwen38", "qwen35"];

/* TextGenerateV2's max_length input range. */
export const MAX_LENGTH_RANGE = [1, 32768];

const REF_VIDEO_LIMITS = { each: [0, 86400], total: 86400 * 3 };
const REF_AUDIO_LIMITS = { each: [0.1, 3600], total: 3600 * 3 };

/* Engine specs: weight file, default max length and reference capacities.
   `audio: 0` means the model cannot take an audio reference at all. */
export const MODELS = {
  gemma4: {
    id: "gemma4",
    name: "Gemma 4 12B",
    maker: "Google",
    file: "gemma4_12b_int8_convrot.safetensors",
    boxes: 1,
    defaultMaxLength: 4096,
    thinking: true,
    refs: { image: 9, video: 3, audio: 3 },
  },
  qwen38: {
    id: "qwen38",
    name: "Qwen 3.8 27B",
    maker: "Qwen",
    file: "qwen3.8_27b_wxa8_gptq.safetensors",
    boxes: 1,
    defaultMaxLength: 4096,
    thinking: true,
    refs: { image: 9, video: 3, audio: 0 },
  },
  qwen35: {
    id: "qwen35",
    name: "Qwen 3.5 9B",
    maker: "Qwen",
    file: "qwen3.5_9b_w4a8_gptq.safetensors",
    boxes: 1,
    defaultMaxLength: 4096,
    thinking: true,
    refs: { image: 9, video: 3, audio: 0 },
  },
};

export const MODEL_LIST = TEXT_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "text",
    group: "open",
    engine: id,
    name: m.name,
    maker: m.maker,
    version: "",
    ratios: [],
    ratio: "1:1",
    sizes: [],
    size: "",
    maxLength: m.defaultMaxLength,
    refs: m.refs.image || 0,
    videoRefs: m.refs.video || 0,
    audioRefs: m.refs.audio || 0,
    thinking: !!m.thinking,
    writer: false,
    tag: "",
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const DEFAULT_MODEL = TEXT_ORDER[0];
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const isStudioText = (data) =>
  !!data && data.studio === true && data.studioKind === "text";

export const maxLengthRange = () => MAX_LENGTH_RANGE.slice();
export const clampMaxLength = (id, value) => {
  const spec = specOf(id);
  const n = Number(value);
  const safe = Number.isFinite(n) && n > 0 ? n : spec.defaultMaxLength;
  return Math.max(MAX_LENGTH_RANGE[0], Math.min(MAX_LENGTH_RANGE[1], Math.round(safe)));
};

/* Reference capacity rules for the shared pick pipeline (studio-refs.js).
   Qwen models have `audios: null`, so a wired audio clip is rejected with
   studio.noSoundModel (wire kept, Generate disabled) while Gemma takes up
   to three audio references alongside images and videos. */
export const pickRulesOf = (id) => {
  const m = specOf(id);
  const r = m.refs || {};
  const video = r.video || 0;
  const audio = r.audio || 0;
  return {
    kind: "text",
    id: m.id,
    name: m.name,
    refs: r.image || 0,
    files: 0,
    clips: video
      ? { max: video, each: REF_VIDEO_LIMITS.each.slice(), total: REF_VIDEO_LIMITS.total }
      : null,
    audios: audio
      ? { max: audio, each: REF_AUDIO_LIMITS.each.slice(), total: REF_AUDIO_LIMITS.total, alone: false }
      : null,
    start: false,
    end: undefined,
  };
};

export const hasAudioRef = (data) =>
  (Array.isArray(data?.studioRefs) ? data.studioRefs : [])
    .some((r) => r && r.kind === "audio" && r.name);

const tenth = (n) => Math.round(Number(n) * 10) / 10;
const MAX_SEED = 2 ** 31;

/* Picks that may enter the graph: only the kinds/counts this model accepts,
   in the store's original order. Extra or unsupported picks are ignored. */
function refsOf(data, spec) {
  const list = Array.isArray(data?.studioRefs)
    ? data.studioRefs.filter((r) => r && r.name)
    : [];
  const left = {
    image: spec.refs?.image || 0,
    video: spec.refs?.video || 0,
    audio: spec.refs?.audio || 0,
  };
  const out = [];
  for (const r of list) {
    const kind = ["image", "video", "audio"].includes(r.kind) ? r.kind : "image";
    if (left[kind] <= 0) continue;
    left[kind] -= 1;
    if (kind === "image") {
      out.push({
        id: String(r.id || ""),
        kind,
        name: String(r.name || ""),
        filename: String(r.filename || r.name || ""),
        subfolder: String(r.subfolder || ""),
        type: String(r.type || "input"),
        duration: 0,
        from: 0,
        to: 0,
      });
      continue;
    }
    const duration = Math.max(0, Number(r.duration) || 0);
    const from = Math.max(0, Number(r.from) || 0);
    let to = r.to != null ? Number(r.to) : duration;
    if (!(to > from)) to = duration > from ? duration : from;
    out.push({
      id: String(r.id || ""),
      kind,
      name: String(r.name || ""),
      filename: String(r.filename || r.name || ""),
      subfolder: String(r.subfolder || ""),
      type: String(r.type || "input"),
      duration,
      from,
      to,
    });
  }
  return out;
}

/* Node data + prompt -> run plan. */
export function planOf(data, promptText) {
  const id = modelOf(data?.studioModel).id;
  const spec = MODELS[id];
  const seedText = data?.studioSeed == null
    ? ""
    : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seedNum = seedText
    ? Math.min(Number.MAX_SAFE_INTEGER, Number(seedText))
    : Math.floor(Math.random() * MAX_SEED);
  return {
    model: id,
    prompt: String(promptText ?? ""),
    refs: refsOf(data, spec),
    maxLength: clampMaxLength(id, data?.studioMaxLength),
    thinking: !!data?.studioThinking,
    seedText,
    seedNum,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode)
      ? data.studioSeedMode
      : "random",
    count: 1,
  };
}

const nextIndex = (inputs, prefix) => {
  let i = 1;
  while (inputs[prefix + i] !== undefined) i += 1;
  return i;
};

/* Base graph: the official TextGenerateV2 shape with the active model's
   weight, sampling defaults kept from the bundled templates, seed/thinking
   taken from the plan. */
export function textGraph(plan) {
  const spec = specOf(plan.model);
  return {
    clip: {
      class_type: "CLIPLoader",
      inputs: {
        clip_name: spec.file,
        type: "stable_diffusion",
        device: "default",
      },
    },
    generate: {
      class_type: "TextGenerateV2",
      inputs: {
        clip: ["clip", 0],
        prompt: plan.prompt,
        max_length: plan.maxLength,
        sampling_mode: "on",
        "sampling_mode.temperature": 0.7,
        "sampling_mode.top_k": 64,
        "sampling_mode.top_p": 0.95,
        "sampling_mode.min_p": 0.05,
        "sampling_mode.repetition_penalty": 1.05,
        "sampling_mode.presence_penalty": 0,
        "sampling_mode.seed": plan.seedNum,
        thinking: plan.thinking,
        use_default_template: true,
        mtp: "auto",
      },
    },
    answer: { class_type: "PreviewAny", inputs: { source: ["generate", 0] } },
  };
}

/* Attach one reference pick. `name` is the file path relative to ComfyUI's
   input folder (resolved by ensureRef before this runs). */
export function addTextRef(graph, pick, name) {
  const inputs = graph.generate.inputs;
  if (pick.kind === "image") {
    const n = nextIndex(inputs, "images.image");
    graph[`image${n}`] = { class_type: "LoadImage", inputs: { image: name } };
    inputs[`images.image${n}`] = [`image${n}`, 0];
    return graph;
  }
  if (pick.kind === "video") {
    const n = nextIndex(inputs, "videos.video");
    graph[`video_load${n}`] = { class_type: "LoadVideo", inputs: { file: name } };
    graph[`video${n}`] = {
      class_type: "GetVideoComponents",
      inputs: { video: [`video_load${n}`, 0] },
    };
    inputs[`videos.video${n}`] = [`video${n}`, 0];
    return graph;
  }
  if (pick.kind === "audio") {
    const n = nextIndex(inputs, "audios.audio");
    graph[`audio_load${n}`] = { class_type: "LoadAudio", inputs: { audio: name } };
    const from = tenth(pick.from);
    const duration = tenth(pick.duration);
    const to = pick.to > 0 ? tenth(pick.to) : duration;
    const trimmed = from > 0 || (duration > 0 && to < duration - 0.05);
    if (trimmed) {
      graph[`audio_trim${n}`] = {
        class_type: "TrimAudioDuration",
        inputs: {
          audio: [`audio_load${n}`, 0],
          start_index: from,
          duration: Math.max(0.1, tenth(to - from)),
        },
      };
      inputs[`audios.audio${n}`] = [`audio_trim${n}`, 0];
    } else {
      inputs[`audios.audio${n}`] = [`audio_load${n}`, 0];
    }
  }
  return graph;
}

/* Run-loop entry: node data + prompt -> API prompt. `ensureRef(pick)` turns
   an output/ reference into an input/ path (the node view and progress run
   pass the /infcanvas/media/import helper). */
export async function buildStudioTextPrompt(data, promptText, options = {}) {
  const plan = planOf(data, promptText);
  const graph = textGraph(plan);
  for (const pick of plan.refs) {
    const fallback = (pick.subfolder ? pick.subfolder + "/" : "") + (pick.filename || pick.name);
    const file = options.ensureRef ? await options.ensureRef(pick, plan) : fallback;
    addTextRef(graph, pick, file);
  }
  return {
    graph,
    model: plan.model,
    workflow: "studio_text",
    maxLength: plan.maxLength,
    thinking: plan.thinking,
    seeds: [plan.seedNum],
    count: plan.count,
    seedMode: plan.seedMode,
  };
}
