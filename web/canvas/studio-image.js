/* Studio-style image generator: model registry + code-built API workflows.

   Replaces the "import a workflow JSON and expose fields" route for the image
   generator's text-to-image mode with the approach used by the official
   Image and Video Studio app: a small model table drives the UI and a
   buildGraph() function assembles the ComfyUI API prompt on the fly from the
   user's plan (model, prompt, ratio/size, count, seed, LoRA stacks).

   Only local ComfyUI execution is targeted; model file names match the files
   installed under ComfyUI's shared models folders. Nothing here touches the
   backend workflow store. */

const SIDES = { "1k": 1024, "1.5k": 1536, "2k": 2048, "4k": 4096 };

export const RATIOS = ["1:1", "4:3", "3:4", "3:2", "2:3", "16:9", "9:16"];

const setOf = (steps, cfg, sampler = "euler", scheduler = "simple") => ({
  steps, cfg, sampler, scheduler,
});

/* MODELS keyed by id. Each entry describes its own sizes/rounding/default
   sampling settings and the local model files it loads. */
export const MODELS = {
  krea: {
    id: "krea",
    name: "Krea 2 Turbo",
    maker: "Krea",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 8,
    settings: () => setOf(8, 1),
    maxCount: 4,
    files: {
      unet: "krea2_turbo_int8_convrot.safetensors",
      clip: "qwen3vl_4b_int8_convrot.safetensors",
      clipType: "krea2",
      vae: "qwen_image_vae.safetensors",
    },
  },
  qwen: {
    id: "qwen",
    name: "Qwen Image 2.1",
    maker: "Qwen",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 32,
    settings: () => setOf(25, 1),
    maxCount: 4,
    files: {
      unet: "qwen_image_2.1_int8_convrot.safetensors",
      clip: "qwen3vl_8b_int8_convrot.safetensors",
      clipType: "qwen_image",
      vae: "qwen_image_2.1_vae_bf16.safetensors",
    },
  },
  moss: {
    id: "moss",
    name: "MOSS Image",
    maker: "MOSS",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 16,
    settings: () => setOf(25, 2.5, "er_sde"),
    maxCount: 4,
    files: {
      unet: "moss_image_sft_int8_convrot.safetensors",
      clip: "qwen3.5_9b_w4a8_gptq.safetensors",
      clipType: "moss_image",
      vae: "flux2-vae_small.safetensors",
    },
  },
  zimage: {
    id: "zimage",
    name: "Z-Image Turbo",
    maker: "Tongyi-MAI",
    sizes: ["1k", "1.5k", "2k"],
    size: "1k",
    round: 16,
    settings: () => setOf(8, 1, "res_multistep"),
    maxCount: 4,
    files: {
      unet: "z_image_turbo_bf16.safetensors",
      clip: "qwen_3_4b.safetensors",
      clipType: "lumina2",
      vae: "ae.safetensors",
    },
  },
};

export const MODEL_LIST = Object.values(MODELS);
export const DEFAULT_MODEL = "krea";

const MOSS_NEGATIVE =
  "nsfw, worst quality, bad anatomy, watermark, jpeg artifact";

export function isStudioImage(data) {
  if (!data || data.kind !== "image" || data.role === "lora") return false;
  return (data.imageMode || "cat.textToImage") === "cat.textToImage";
}

export function modelOf(id) {
  return MODELS[id] ? MODELS[id] : MODELS[DEFAULT_MODEL];
}

export function ratioOf(value) {
  return RATIOS.includes(String(value)) ? String(value) : "1:1";
}

export function sizeOf(modelId, ratio, size) {
  const spec = modelOf(modelId);
  const side = SIDES[size] || SIDES[spec.size];
  const [a, b] = ratioOf(ratio).split(":").map(Number);
  const fit = (shape) =>
    Math.round(Math.sqrt(side * side * shape) / spec.round) * spec.round;
  return [fit(a / b), fit(b / a)];
}

const o = (id, i = 0) => [id, i];

function blank(classType, width, height, count = 1) {
  return {
    class_type: classType,
    inputs: { width, height, batch_size: count },
  };
}

function withLoras(g, model, clip, loras) {
  let m = model;
  let c = clip;
  loras.forEach(({ name, strength }, i) => {
    const id = "lora" + (i + 1);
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

/* Each graph builder returns the wiring the shared tail needs:
   { model, positive, negative, latent, vae, latentCount? } */
function buildHead(g, spec, plan) {
  const { prompt, width, height, count } = plan;
  const files = spec.files;
  if (spec.id === "qwen") {
    g.unet = { class_type: "UNETLoader", inputs: { unet_name: files.unet, weight_dtype: "default" } };
    g.clip = { class_type: "CLIPLoader", inputs: { clip_name: files.clip, type: files.clipType, device: "default" } };
    g.vae = { class_type: "VAELoader", inputs: { vae_name: files.vae } };
    const [model, text] = withLoras(g, o("unet"), o("clip"), plan.loras);
    g.cache = { class_type: "QwenImage21Cache", inputs: { model, device: "auto", dtype: "default" } };
    g.positive = {
      class_type: "TextEncodeQwenImage21",
      inputs: { clip: text, prompt, negative_prompt: "", resolution: 1024 },
    };
    g.latent = blank("EmptyLatentImage", width, height, count);
    return { model: o("cache"), positive: o("positive"), negative: o("positive", 1), latent: o("latent"), vae: o("vae") };
  }
  g.unet = { class_type: "UNETLoader", inputs: { unet_name: files.unet, weight_dtype: "default" } };
  g.clip = { class_type: "CLIPLoader", inputs: { clip_name: files.clip, type: files.clipType, device: "default" } };
  g.vae = { class_type: "VAELoader", inputs: { vae_name: files.vae } };
  let [model, text] = withLoras(g, o("unet"), o("clip"), plan.loras);
  if (spec.id === "zimage") {
    g.shift = { class_type: "ModelSamplingAuraFlow", inputs: { model, shift: 3 } };
    model = o("shift");
  }
  if (spec.id === "moss") {
    g.positive = { class_type: "CLIPTextEncode", inputs: { clip: text, text: prompt } };
    g.negative = { class_type: "CLIPTextEncode", inputs: { clip: text, text: MOSS_NEGATIVE } };
    g.latent = blank("EmptyFlux2LatentImage", width, height, count);
  } else {
    g.positive = { class_type: "CLIPTextEncode", inputs: { clip: text, text: prompt } };
    g.negative = { class_type: "ConditioningZeroOut", inputs: { conditioning: o("positive") } };
    g.latent = blank(spec.id === "zimage" ? "EmptySD3LatentImage" : "EmptyLatentImage", width, height, count);
  }
  return { model, positive: o("positive"), negative: o("negative"), latent: o("latent"), vae: o("vae") };
}

/**
 * Assemble a complete ComfyUI API prompt for the given plan.
 * plan: { model, prompt, ratio, size, count, seed (number|null), loras }
 * Returns the prompt object keyed by node id.
 */
export function buildGraph(plan) {
  const spec = modelOf(plan.model);
  const [width, height] = sizeOf(spec.id, plan.ratio, plan.size);
  const settings = spec.settings();
  const count = Math.max(1, Math.min(spec.maxCount, Number(plan.count) || 1));
  const seeds = [];
  if (plan.seed !== undefined && plan.seed !== null && String(plan.seed) !== "") {
    const base = Number(plan.seed);
    for (let i = 0; i < count; i++) seeds.push(((Number.isFinite(base) ? base : 0) + i) % 2147483647);
  } else {
    for (let i = 0; i < count; i++) seeds.push(Math.floor(Math.random() * 2147483647));
  }
  const g = {};
  const head = buildHead(g, spec, {
    prompt: String(plan.prompt || ""),
    width, height, count,
    loras: Array.isArray(plan.loras) ? plan.loras : [],
  });
  const prefix = "infcanvas/" + spec.id;
  seeds.forEach((seed, i) => {
    const n = i + 1;
    const ks = "ks" + n;
    g[ks] = {
      class_type: "KSampler",
      inputs: {
        model: head.model,
        positive: head.positive,
        negative: head.negative,
        latent_image: head.latent,
        seed,
        steps: settings.steps,
        cfg: settings.cfg,
        sampler_name: settings.sampler,
        scheduler: settings.scheduler,
        denoise: 1,
      },
    };
    g["img" + n] = { class_type: "VAEDecode", inputs: { samples: o(ks), vae: head.vae } };
    g["save" + n] = {
      class_type: "SaveImage",
      inputs: { images: o("img" + n), filename_prefix: prefix },
    };
  });
  return g;
}

/* Convenience for the run loop: resolve node data + wired prompt into a
   builder plan and return the API prompt. */
export function buildStudioPrompt(data, promptText, loras = []) {
  const spec = modelOf(data.studioModel);
  return {
    graph: buildGraph({
      model: spec.id,
      prompt: String(promptText || ""),
      ratio: data.studioRatio,
      size: data.studioSize,
      count: data.studioCount,
      seed: data.studioSeed,
      loras,
    }),
    model: spec.id,
    ratio: ratioOf(data.studioRatio),
    size: spec.sizes.includes(data.studioSize) ? data.studioSize : spec.size,
  };
}
