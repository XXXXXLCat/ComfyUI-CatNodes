/* Studio video generator: native open-video engine port.
   The model table, sampling graphs, frame math, reference tags and prompt
   writer are the official Image and Video Studio (open-video) source. Only
   local ComfyUI execution is targeted; file names are matched against the
   installed model folders. Nothing here touches the workflow store. */

/* Global per-model default overrides (Settings → Model Manager), read lazily. */
const paramOverride = (id, param) =>
  (typeof window !== "undefined" && window.InfCanvas?.prefs?.modelParamOverride)
    ? window.InfCanvas.prefs.modelParamOverride("video", id, param) : undefined;

/* Official H3 director guides, kept verbatim in a sibling module (matching
   the native source layout) so Enhance produces the same structured caption
   as the shipped Image and Video Studio app. */
import { H3_BASE_GUIDE, H3_REF_GUIDE } from "./h3-guides.js";
import { outPrefix } from "./studio-output-paths.js";

const KINDS = {
  unet: ['diffusion_models', 'UNETLoader', 'unet_name'],
  text: ['text_encoders', 'CLIPLoader', 'clip_name'],
  ltxText: ['text_encoders', 'LTXAVTextEncoderLoader', 'text_encoder'],
  vae: ['vae', 'VAELoader', 'vae_name'],
  lora: ['loras', 'LoraLoaderModelOnly', 'lora_name'],
  ckpt: ['checkpoints', 'CheckpointLoaderSimple', 'ckpt_name'],
  upscaler: ['latent_upscale_models', 'LatentUpscaleModelLoader', 'model_name']
}

function fileOf(kind, name, label, size) {
  const [folder, node, field] = KINDS[kind]
  return { folder, node, field, name, label, size }
}

const FILES = {
  h3Writer: fileOf(
    'text',
    'qwen3.5_9b_w4a8_gptq.safetensors',
    'the prompt writer',
    7343591088
  ),
  h3: fileOf(
    'unet',
    'minimax_h3_fl2va_pruned_int8_convrot.safetensors',
    'MiniMax H3',
    20970379616
  ),
  h3Refs: fileOf(
    'unet',
    'minimax_h3_ref2va_pruned_int8_convrot.safetensors',
    'MiniMax H3 for references',
    20970379616
  ),
  h3Text: fileOf(
    'text',
    'qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors',
    'its text encoder',
    15687142551
  ),
  h3Vae: fileOf(
    'vae',
    'minimax_h3_video_vae_int8_convrot.safetensors',
    'its video VAE',
    2811065184
  ),
  h3Audio: fileOf(
    'vae',
    'minimax_h3_audio_vae_fp32.safetensors',
    'its sound VAE',
    605254808
  ),
  h3Fast: fileOf(
    'lora',
    'minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors',
    'the 8-step LoRA',
    1956193000
  ),
  h3RefFast: fileOf(
    'lora',
    'minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16.safetensors',
    'the 4-step Turbo LoRA for references',
    1956193000
  ),
  pika: fileOf(
    'lora',
    'pika_h3_flex_fl2va_v1_bf16.safetensors',
    'Pika H3 Flex',
    1956172304
  ),
  pikaRefs: fileOf(
    'lora',
    'pika_h3_flex_ref2va_v1_bf16.safetensors',
    'Pika H3 Flex for references',
    1956172304
  ),
  ltx23: fileOf(
    'ckpt',
    'ltx-2.3-22b-dev-fp8.safetensors',
    'LTX 2.3',
    29145431166
  ),
  ltx23Frames: fileOf(
    'ckpt',
    'ltx-2.3-22b-distilled-fp8.safetensors',
    'LTX 2.3 for a start and end image',
    29531884062
  ),
  ltx23Fast: fileOf(
    'lora',
    'ltx_2.3_22b_distilled_1.1_lora_dynamic_fro09_avg_rank_111_bf16.safetensors',
    'its distilled LoRA',
    2741024390
  ),
  ltx23Text: fileOf(
    'ltxText',
    'gemma_3_12B_it_fp4_mixed.safetensors',
    'its text encoder',
    9447702218
  ),
  ltx23Upscaler: fileOf(
    'upscaler',
    'ltx-2.3-spatial-upscaler-x2-1.1.safetensors',
    'its upscaler',
    995743560
  ),
  ltx23Writer: fileOf(
    'lora',
    'gemma-3-12b-it-abliterated_lora_rank64_bf16.safetensors',
    'the prompt writer',
    628203616
  ),
  ltx25: fileOf(
    'unet',
    'ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors',
    'LTX 2.5',
    0
  ),
  ltx25Text: fileOf(
    'text',
    'gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors',
    'its text encoder',
    0
  ),
  ltx25Vae: fileOf(
    'vae',
    'ltx-2.5-video-vae-bf16.safetensors',
    'its video VAE',
    0
  ),
  ltx25Audio: fileOf(
    'vae',
    'ltx-2.5-audio-vae-bf16.safetensors',
    'its sound VAE',
    0
  ),
  ltx25Upscaler: fileOf(
    'upscaler',
    'ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors',
    'its upscaler',
    0
  ),
  ltx25Writer: fileOf(
    'text',
    'gemma4_e2b_it_int8_convrot.safetensors',
    'the prompt writer',
    5199997904
  )
}

/* DMAD: ByteDance few-step LoRAs for MiniMax H3. The two critic checkpoints
   are loaded from the installed loras folder. */
const DMAD_8 = {
  folder: 'loras', node: 'LoraLoaderModelOnly', field: 'lora_name',
  name: 'MiniMax-H3\\dmad_minimax_h3_8step_full_critic_comfyui.safetensors',
  label: 'the DMAD 8-step LoRA', size: 0,
};
const DMAD_4 = {
  folder: 'loras', node: 'LoraLoaderModelOnly', field: 'lora_name',
  name: 'MiniMax-H3\\dmad_minimax_h3_4step_full_critic_comfyui.safetensors',
  label: 'the DMAD 4-step LoRA', size: 0,
};
/* Mirrors the official DMAD API graphs: the 8-step LoRA runs 10 sampling
   steps (podcast), the 4-step LoRA runs 6 steps. Both use lcm + simple. */
const DMAD_VARIANTS = [
  { id: 'dmad8', label: '8 步', steps: 10, file: DMAD_8 },
  { id: 'dmad4', label: '4 步', steps: 6, file: DMAD_4 },
];
const DEFAULT_DMAD_VARIANT = 'dmad8';
const dmadVariant = (value) => {
  const key = String(value == null ? '' : value).trim().toLowerCase();
  return DMAD_VARIANTS.find((v) => v.id === key) || DMAD_VARIANTS[0];
};

const H3_CLOUD_VAE = 'minimax_h3_video_vae_fp16.safetensors'
const H3_FPS = 24
const MAX_SEED = 2 ** 31
const H3_SIZES = {
  '480p': { edge: 480, most: 864 * 480 },
  '768p': { edge: 768, most: 1344 * 768 }
}
const LTX_EDGES = { '480p': 512, '720p': 704, '1080p': 1088 }
const H3_REFS = {
  image: 9,
  video: 3,
  audio: 3,
  files: 12,
  clip: [2, 15],
  total: 15
}
/* Reference-to-video scales every wired reference into the output frame.
   `match` fits each reference to the output frame; `max` keeps the whole
   reference, letterboxing where its aspect ratio differs. */
export const REF_IMAGE_SIZES = ['match', 'max']
export const DEFAULT_REF_IMAGE_SIZE = 'match'
export const refImageSizeOf = (value) =>
  REF_IMAGE_SIZES.includes(value) ? value : DEFAULT_REF_IMAGE_SIZE

export const TUNED = 'default'

/* Advanced (tune) options. The sampler list is the KSamplerSelect set shared
   by every local model. A model whose shipped recipe uses the fixed-sigma
   plan (TUNED) may also switch to any named scheduler; a model shipped on a
   named scheduler cannot fall back to TUNED (it has no sigma ladder) — this
   mirrors the guard inside buildGraph. */
export const SAMPLERS = [
  'euler', 'euler_ancestral', 'er_sde', 'dpmpp_2m', 'dpmpp_2m_sde', 'dpmpp_sde',
  'res_multistep', 'lcm', 'uni_pc', 'heun', 'dpmpp_2s_ancestral', 'dpmpp_3m_sde',
  'ddim', 'deis', 'sa_solver'
]
export const SCHEDULERS = [
  'simple', 'normal', 'karras', 'exponential', 'sgm_uniform', 'beta',
  'linear_quadratic', 'kl_optimal', 'ddim_uniform'
]
export const schedulersOf = (id) => (specOf(id).settings({}).scheduler === TUNED
  ? [TUNED, ...SCHEDULERS]
  : [...SCHEDULERS])

const setOf = (steps, sampler, scheduler = TUNED) => ({
  steps,
  sampler,
  scheduler
})

export const RATIOS = [
  ['1:1', 'Square'],
  ['21:9', 'Ultrawide'],
  ['3:4', 'Traditional'],
  ['4:3', 'Classic'],
  ['9:16', 'Vertical'],
  ['16:9', 'Widescreen']
]

const h3Files = ({ refs, fast } = {}) => [
  refs ? FILES.h3Refs : FILES.h3,
  ...(fast ? [refs ? FILES.h3RefFast : FILES.h3Fast] : []),
  FILES.h3Text,
  FILES.h3Vae,
  FILES.h3Audio
]

export const MODELS = {
  pika: {
    id: 'pika',
    name: 'Pika H3 Flex',
    maker: 'Pika',
    family: 'h3',
    version: '0.44.0',
    enhanceVersion: '0.44.0',
    sizes: ['480p', '768p'],
    size: '480p',
    seconds: [5, 15],
    fps: H3_FPS,
    end: 'alone',
    refs: H3_REFS,
    fast: false,
    settings: () => setOf(6, 'lcm'),
    local: true,
    files: ({ refs } = {}) => [
      refs ? FILES.h3Refs : FILES.h3,
      refs ? FILES.pikaRefs : FILES.pika,
      FILES.h3Text,
      FILES.h3Vae,
      FILES.h3Audio
    ],
    writerFiles: () => [FILES.h3Writer]
  },
  h3: {
    id: 'h3',
    name: 'MiniMax H3',
    maker: 'MiniMax',
    family: 'h3',
    version: '0.30.0',
    enhanceVersion: '0.44.0',
    sizes: ['480p', '768p'],
    size: '480p',
    seconds: [5, 15],
    fps: H3_FPS,
    end: 'alone',
    refs: H3_REFS,
    fast: true,
    /* Turbo picks the matching shipped LoRA: fl2v 8-step for text/first-last
       frame runs, ref2v 4-step for reference runs. Steps must match that LoRA. */
    settings: ({ fast, refs } = {}) =>
      setOf(fast ? (refs ? 4 : 8) : 20, 'res_multistep', 'simple'),
    local: true,
    files: h3Files,
    writerFiles: () => [FILES.h3Writer]
  },
  dmad: {
    id: 'dmad',
    name: 'DMAD H3',
    maker: 'ByteDance',
    family: 'h3',
    version: 'H3',
    sizes: ['480p', '768p'],
    size: '480p',
    seconds: [5, 15],
    fps: H3_FPS,
    end: 'alone',
    refs: H3_REFS,
    fast: false,
    dmad: true,
    variants: DMAD_VARIANTS,
    settings: ({ variant } = {}) => setOf(dmadVariant(variant).steps, 'lcm', 'simple'),
    local: true,
    /* Both LoRA files are listed so the model manager shows what the node may
       need, regardless of the currently picked variant. References use H3's
       ref UNet, like every other H3-family reference run. */
    files: ({ refs } = {}) => [
      refs ? FILES.h3Refs : FILES.h3,
      DMAD_8,
      DMAD_4,
      FILES.h3Text,
      FILES.h3Vae,
      FILES.h3Audio
    ],
    writerFiles: () => [FILES.h3Writer]
  },
  ltx25: {
    id: 'ltx25',
    name: 'LTX 2.5',
    maker: 'Lightricks',
    family: 'ltx',
    version: '0.32.0',
    sizes: ['480p', '720p', '1080p'],
    size: '480p',
    seconds: [5, 20],
    fps: 24,
    end: 'with-start',
    refs: null,
    fast: false,
    settings: ({ both } = {}) =>
      setOf(8, both ? 'euler' : 'euler_ancestral'),
    local: false,
    files: () => [
      FILES.ltx25,
      FILES.ltx25Text,
      FILES.ltx25Vae,
      FILES.ltx25Audio,
      FILES.ltx25Upscaler
    ],
    writerFiles: () => [FILES.ltx25Writer]
  },
  ltx23: {
    id: 'ltx23',
    name: 'LTX 2.3',
    maker: 'Lightricks',
    family: 'ltx',
    version: '0.21.0',
    sizes: ['480p', '720p', '1080p'],
    size: '480p',
    seconds: [5, 10],
    fps: 25,
    end: 'with-start',
    refs: null,
    fast: false,
    settings: () => setOf(8, 'euler'),
    local: true,
    files: ({ both } = {}) => [
      ...(both
        ? [FILES.ltx23Frames]
        : [FILES.ltx23, FILES.ltx23Fast, FILES.ltx23Upscaler]),
      FILES.ltx23Text
    ],
    writerFiles: ({ both } = {}) => [
      both ? FILES.ltx23Frames : FILES.ltx23,
      FILES.ltx23Text,
      FILES.ltx23Writer
    ]
  }
}

function h3Size(shape, { edge, most }) {
  const w = shape >= 1 ? edge * shape : edge
  const h = shape >= 1 ? edge : edge / shape
  const fit = Math.min(1, Math.sqrt(most / (w * h)))
  const side = (x) => Math.max(32, Math.round((x * fit) / 32) * 32)
  return [side(w), side(h)]
}

function ltxSize(shape, edge) {
  const long = Math.max(64, Math.round((edge * Math.max(shape, 1 / shape)) / 64) * 64)
  return shape >= 1 ? [long, edge] : [edge, long]
}

export function sizeOf(modelId, ratio, size) {
  const spec = MODELS[modelId]
  const [a, b] = ratio.split(':').map(Number)
  const quality = spec.sizes.includes(size) ? size : spec.size
  return spec.family === 'h3'
    ? h3Size(a / b, H3_SIZES[quality])
    : ltxSize(a / b, LTX_EDGES[quality])
}

export function framesOf(modelId, seconds) {
  const spec = MODELS[modelId]
  if (spec.family === 'h3') {
    const n = Math.max(5, Math.round(seconds * H3_FPS))
    return n + ((((5 - (n % 17)) % 17) + 17) % 17)
  }
  return Math.round((seconds * spec.fps) / 8) * 8 + 1
}

const PIKA_SIGMAS = '1.0, 0.972973, 0.923077, 0.8, 0.571429, 0.333333, 0.0'
const LTX_FIRST_SIGMAS =
  '1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0'
const LTX_SECOND_SIGMAS = '0.85, 0.7250, 0.4219, 0.0'
const LTX_NEGATIVE =
  'pc game, console game, video game, cartoon, childish, ugly'
const LTX_FRAMES_NEGATIVE =
  'blurry, out of focus, overexposed, underexposed, low contrast, washed out colors, excessive noise, grainy texture, poor lighting, flickering, motion blur, distorted proportions, unnatural skin tones, deformed facial features, asymmetrical face, missing facial features, extra limbs, disfigured hands, wrong hand count, artifacts around text, unreadable text on shirt or hat, incorrect lettering on cap (“PNTR”), incorrect t-shirt slogan (“JUST DO IT”), missing microphone, misplaced microphone, inconsistent perspective, camera shake, incorrect depth of field, background too sharp, background clutter, distracting reflections, harsh shadows, inconsistent lighting direction, color banding, cartoonish rendering, 3D CGI look, unrealistic materials, uncanny valley effect, incorrect ethnicity, wrong gender, exaggerated expressions, smiling, laughing, exaggerated sadness, wrong gaze direction, eyes looking at camera, mismatched lip sync, silent or muted audio, distorted voice, robotic voice, echo, background noise, off-sync audio, missing sniff sounds, incorrect dialogue, added dialogue, repetitive speech, jittery movement, awkward pauses, incorrect timing, unnatural transitions, inconsistent framing, tilted camera, missing door or shelves, missing shallow depth of field, flat lighting, inconsistent tone, cinematic oversaturation, stylized filters, or AI artifacts.'
const SAVE_AUTO = { format: 'auto', codec: 'auto', 'format.codec': 'auto' }

const o = (id, i = 0) => [id, i]
const picture = (name) => ({ class_type: 'LoadImage', inputs: { image: name } })
const fitted = (from, width, height, method) => ({
  class_type: 'ResizeImageMaskNode',
  inputs: {
    input: from,
    resize_type: 'scale dimensions',
    'resize_type.width': width,
    'resize_type.height': height,
    'resize_type.crop': 'center',
    scale_method: method
  }
})
const sigmas = (list) => ({
  class_type: 'ManualSigmas',
  inputs: { sigmas: list }
})
const scheduled = (model, set, tuned) =>
  set.scheduler === TUNED
    ? sigmas(tuned)
    : {
        class_type: 'BasicScheduler',
        inputs: {
          model,
          scheduler: set.scheduler,
          steps: set.steps,
          denoise: 1
        }
      }
const noise = (seed) => ({
  class_type: 'RandomNoise',
  inputs: { noise_seed: seed }
})
const sampler = (name) => ({
  class_type: 'KSamplerSelect',
  inputs: { sampler_name: name }
})
const sampling = (noiseId, guideId, pickId, sigmasId, latent) => ({
  class_type: 'SamplerCustomAdvanced',
  inputs: {
    noise: o(noiseId),
    guider: o(guideId),
    sampler: o(pickId),
    sigmas: o(sigmasId),
    latent_image: latent
  }
})
const saved = (g, fps, name) => {
  g.video = {
    class_type: 'CreateVideo',
    inputs: { images: o('frames'), audio: o('sound'), fps }
  }
  g.save = {
    class_type: 'SaveVideo',
    inputs: { video: o('video'), filename_prefix: outPrefix(name), ...SAVE_AUTO }
  }
}

const math = (expression, a, b) => ({
  class_type: 'ComfyMathExpression',
  inputs: {
    expression,
    'values.a': a,
    ...(b ? { 'values.b': b } : {})
  }
})

/** A prompt's `@image1`, `@video1` and `@audio1` tags as the `<Picture 1>`, `<Video 1>` and `<Audio 1>` tags MiniMax H3 reads, naming every reference the prompt leaves out. A video's own sound takes an audio number first, so the audio clips are counted after those. */
export function referencePrompt(prompt, refs) {
  const tracks = refs.filter((r) => r.kind === 'video' && r.sound).length
  const tagOf = {
    image: (n) => `<Picture ${n}>`,
    video: (n) => `<Video ${n}>`,
    audio: (n) => `<Audio ${n + tracks}>`
  }
  const tagged = prompt.replace(/@(image|video|audio)(\d+)/gi, (_, kind, n) =>
    tagOf[kind.toLowerCase()](Number(n))
  )
  const unnamed = Object.keys(tagOf)
    .flatMap((kind) =>
      refs.filter((r) => r.kind === kind).map((_, i) => tagOf[kind](i + 1))
    )
    .filter((tag) => !tagged.includes(tag))
  return unnamed.length
    ? `${tagged}\nUse ${unnamed.join(' and ')} as ${unnamed.length > 1 ? 'references' : 'a reference'}.`
    : tagged
}

export function taggedPrompt(text, refs) {
  const tracks = refs.filter((r) => r.kind === 'video' && r.sound).length
  return text.replace(/<(Picture|Video|Audio) (\d+)>/g, (label, kind, n) => {
    const at = Number(n)
    if (kind === 'Picture') return `@image${at}`
    if (kind === 'Video') return `@video${at}`
    return at > tracks ? `@audio${at - tracks}` : label
  })
}

function clipAt24(g, id, ref) {
  const part = (name) => `${id}_${name}`
  const parts = part('parts')
  g[id] = { class_type: 'LoadVideo', inputs: { file: ref.name } }
  g[part('cut')] = {
    class_type: 'Video Slice',
    inputs: {
      video: o(id),
      start_time: ref.start,
      duration: ref.length,
      strict_duration: false
    }
  }
  g[parts] = {
    class_type: 'GetVideoComponents',
    inputs: { video: o(part('cut')) }
  }
  g[part('count')] = {
    class_type: 'GetImageSize',
    inputs: { image: o(parts) }
  }
  g[part('frames')] = math(
    'max(1, round(a * 24 / b))',
    o(part('count'), 2),
    o(parts, 2)
  )
  g[part('repeat')] = math('max(1, ceil(24 / a))', o(parts, 2))
  g[part('slow')] = math('a < 24', o(parts, 2))
  g[part('fps')] = math('a * b', o(parts, 2), o(part('repeat'), 1))
  g[part('each')] = {
    class_type: 'RebatchImages',
    inputs: { images: o(parts), batch_size: 1 }
  }
  g[part('repeated')] = {
    class_type: 'RepeatImageBatch',
    inputs: { image: o(part('each')), amount: o(part('repeat'), 1) }
  }
  g[part('joined')] = {
    class_type: 'RebatchImages',
    inputs: { images: o(part('repeated')), batch_size: 4096 }
  }
  g[part('in')] = {
    class_type: 'ComfySwitchNode',
    inputs: {
      switch: o(part('slow'), 2),
      on_false: o(parts),
      on_true: o(part('joined'))
    }
  }
  g[part('timed')] = {
    class_type: 'CreateVideo',
    inputs: { images: o(part('in')), fps: o(part('fps'), 0) }
  }
  g[part('sampled')] = {
    class_type: 'VideoFrameSample',
    inputs: {
      video: o(part('timed')),
      num_frames: o(part('frames'), 1),
      strategy: 'uniform',
      seed: 0
    }
  }
  g[part('24')] = {
    class_type: 'GetVideoComponents',
    inputs: { video: o(part('sampled')) }
  }
}

function h3References(g, refs) {
  const seen = { image: 0, video: 0, audio: 0 }
  for (const ref of refs) {
    const at = seen[ref.kind]++
    const id = `${ref.kind === 'image' ? 'ref' : ref.kind === 'video' ? 'clip' : 'audio'}${at + 1}`
    if (ref.kind === 'image') {
      g[id] = picture(ref.name)
      g.cond.inputs[`ref_images.ref_image_${at}`] = o(id)
    } else if (ref.kind === 'video') {
      clipAt24(g, id, ref)
      g.cond.inputs[`ref_videos.ref_video_${at}`] = o(`${id}_24`)
      if (ref.sound)
        g.cond.inputs[`ref_video_audios.ref_video_audio_${at}`] = o(
          `${id}_parts`,
          1
        )
    } else {
      g[id] = { class_type: 'LoadAudio', inputs: { audio: ref.name } }
      g[`${id}_cut`] = {
        class_type: 'TrimAudioDuration',
        inputs: { audio: o(id), start_index: ref.start, duration: ref.length }
      }
      g.cond.inputs[`ref_audios.ref_audio_${at}`] = o(`${id}_cut`)
    }
  }
}

const detailWords = (seconds) =>
  Math.min(500, Math.max(250, Math.round(seconds * 45)))

const refLine = {
  image: (n) =>
    `<Picture ${n}>: attached image ${n}, a reference for how a subject looks, not a frame of the video`,
  video: (n, ref, track) =>
    `<Video ${n}>: video clip, ${ref.length} seconds, not attached, so follow the request's words about it; a reference for its subjects and motion, not a source to edit or continue${track ? `; its sound is <Audio ${track}>` : ''}`,
  audio: (n, ref) =>
    `<Audio ${n}>: audio clip, ${ref.length} seconds, not attached, so follow the request's words about it; a reference for sound`
}

function referenceLines(refs) {
  const tracks = refs.filter((r) => r.kind === 'video' && r.sound).length
  const heard = tracks > 0 || refs.some((r) => r.kind === 'audio')
  const seen = { image: 0, video: 0, audio: 0 }
  let track = 0
  const lines = [
    `Task type: [reference generation${heard ? ' + audio reference' : ''}]`,
    'References:'
  ]
  for (const ref of refs) {
    const n = ++seen[ref.kind]
    if (ref.kind === 'image') lines.push(refLine.image(n))
    else if (ref.kind === 'video')
      lines.push(refLine.video(n, ref, ref.sound ? ++track : 0))
    else lines.push(refLine.audio(n + tracks, ref))
  }
  return lines
}

function alignmentOf(seconds, start, end) {
  const length = Number(seconds).toFixed(2)
  if (start && end)
    return `How the reference pictures align with the target video — Picture 1 (from Shot 1) aligns with the 0.00-second mark of the target video; Picture 2 (from Shot 1) aligns with the ${length}-second mark of the target video.`
  if (start)
    return 'For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.'
  if (end)
    return `How the reference pictures align with the target video — <Picture 1> (from [Shot 1]) aligns with the ${length}-second mark of the target video.`
  return ''
}

const ALIGNMENT = /^\s*(For the target video, at [\d.]+ seconds|How the reference pictures align with the target video)[^\n]*\n*/i

export const withoutAlignment = (text) => text.replace(ALIGNMENT, '').trim()

function aligned(prompt, { seconds, start, end }) {
  const line = alignmentOf(seconds, start, end)
  return line && /integrated_multimodal_description:/.test(prompt)
    ? `${line}\n\n${withoutAlignment(prompt)}`
    : prompt
}

function frameLines(start, end) {
  if (start && end)
    return [
      'Frames: first frame is Picture 1 (attached image 1), last frame is Picture 2 (attached image 2)'
    ]
  if (start) return ['Frames: first frame is <Picture 1> (attached image 1)']
  if (end) return ['Frames: last frame is <Picture 1> (attached image 1)']
  return ['Frames: none, text only']
}

function h3Request({ prompt, seconds, refs, start, end }) {
  const field = refs.length
    ? 'detailed_description'
    : 'integrated_multimodal_description'
  return [
    `Video length: ${seconds} seconds`,
    `Detail: about ${detailWords(seconds)} words in ${field}`,
    ...(refs.length ? referenceLines(refs) : frameLines(start, end)),
    `Request: ${prompt}`
  ].join('\n')
}

function h3Writer(g, { prompt, seconds, refs, start, end, seed }) {
  const images = refs.length
    ? Object.keys(g).filter((id) => /^ref\d+$/.test(id))
    : [start && 'start', end && 'end'].filter(Boolean)
  g.writer = {
    class_type: 'CLIPLoader',
    inputs: {
      clip_name: FILES.h3Writer.name,
      type: 'moss_image',
      device: 'default'
    }
  }
  g.write = {
    class_type: 'TextGenerateV2',
    inputs: {
      clip: o('writer'),
      prompt: h3Request({ prompt, seconds, refs, start, end }),
      system_prompt: refs.length ? H3_REF_GUIDE : H3_BASE_GUIDE,
      ...Object.fromEntries(
        images.map((id, i) => [`images.image${i + 1}`, o(id)])
      ),
      ...written(1, 2048),
      'sampling_mode.seed': seed,
      mtp: 'off'
    }
  }
}

function h3Graph(
  g,
  {
    spec,
    where,
    fast,
    set,
    prompt,
    width,
    height,
    frames,
    seconds,
    seed,
    start,
    end,
    refs,
    variant,
    refImageSize
  }
) {
  const byRefs = refs.length > 0
  const pika = spec.id === 'pika'
  const dmad = spec.id === 'dmad'
  g.unet = {
    class_type: 'UNETLoader',
    inputs: {
      unet_name: (byRefs ? FILES.h3Refs : FILES.h3).name,
      weight_dtype: 'default'
    }
  }
  const lora = dmad
    ? dmadVariant(variant).file
    : pika
      ? byRefs
        ? FILES.pikaRefs
        : FILES.pika
      : fast
        ? byRefs ? FILES.h3RefFast : FILES.h3Fast
        : null
  if (lora)
    g.lora = {
      class_type: 'LoraLoaderModelOnly',
      inputs: { model: o('unet'), lora_name: lora.name, strength_model: 1 }
    }
  let model = o(lora ? 'lora' : 'unet')
  /* The DMAD graphs run a MiniMaxH3SigmaShift after the LoRA and draw its
     conditioning/sigmas from the shifted model (shift_video 12, audio 2). */
  if (dmad) {
    g.sigma = {
      class_type: 'MiniMaxH3SigmaShift',
      inputs: { model, shift_video: 12, shift_audio: 2 }
    }
    model = o('sigma')
  }
  g.clip = {
    class_type: 'CLIPLoader',
    inputs: { clip_name: FILES.h3Text.name, type: 'minimax', device: 'default' }
  }
  g.vae = {
    class_type: 'VAELoader',
    inputs: { vae_name: where === 'cloud' ? H3_CLOUD_VAE : FILES.h3Vae.name }
  }
  g.audio_vae = {
    class_type: 'VAELoader',
    inputs: { vae_name: FILES.h3Audio.name }
  }
  if (byRefs) {
    g.cond = {
      class_type: 'MiniMaxH3ReferenceToVideo',
      inputs: {
        clip: o('clip'),
        prompt: referencePrompt(prompt, refs),
        width,
        height,
        length: frames,
        ref_image_size: refImageSizeOf(refImageSize),
        vae: o('vae'),
        audio_vae: o('audio_vae')
      }
    }
    h3References(g, refs)
  } else {
    g.cond = {
      class_type: 'MiniMaxH3ImageToVideo',
      inputs: {
        clip: o('clip'),
        vae: o('vae'),
        prompt: aligned(prompt, { seconds, start, end }),
        width,
        height,
        length: frames
      }
    }
    if (start) {
      g.start = picture(start)
      g.start_fit = fitted(o('start'), width, height, 'lanczos')
      g.cond.inputs.first_frame = o('start_fit')
    }
    if (end) {
      g.end = picture(end)
      g.end_fit = fitted(o('end'), width, height, 'lanczos')
      g.cond.inputs.last_frame = o('end_fit')
    }
  }
  g.noise = noise(seed)
  g.guide = {
    class_type: 'BasicGuider',
    inputs: { model, conditioning: o('cond') }
  }
  g.pick = sampler(set.sampler)
  g.sigmas = scheduled(model, set, PIKA_SIGMAS)
  g.sample = sampling('noise', 'guide', 'pick', 'sigmas', o('cond', 1))
  g.frames = {
    class_type: 'VAEDecode',
    inputs: { samples: o('sample'), vae: o('vae') }
  }
  g.sound = {
    class_type: 'VAEDecodeAudio',
    inputs: { samples: o('sample'), vae: o('audio_vae') }
  }
  saved(g, H3_FPS, spec.name)
}

const written = (repeat, length) => ({
  max_length: length,
  sampling_mode: 'on',
  'sampling_mode.temperature': 0.7,
  'sampling_mode.top_k': 64,
  'sampling_mode.top_p': 0.95,
  'sampling_mode.min_p': 0.05,
  'sampling_mode.repetition_penalty': repeat,
  'sampling_mode.seed': 0,
  'sampling_mode.presence_penalty': 0,
  thinking: false,
  use_default_template: true
})

function ltxLoaders(g, { spec, both }) {
  if (spec.id === 'ltx25') {
    g.unet = {
      class_type: 'UNETLoader',
      inputs: { unet_name: FILES.ltx25.name, weight_dtype: 'default' }
    }
    g.clip = {
      class_type: 'CLIPLoader',
      inputs: { clip_name: FILES.ltx25Text.name, type: 'ltxv', device: 'default' }
    }
    g.vae = {
      class_type: 'VAELoader',
      inputs: { vae_name: FILES.ltx25Vae.name }
    }
    g.audio_vae = {
      class_type: 'VAELoader',
      inputs: { vae_name: FILES.ltx25Audio.name }
    }
    return { model: o('unet'), vae: o('vae') }
  }
  const ckpt = (both ? FILES.ltx23Frames : FILES.ltx23).name
  g.ckpt = {
    class_type: 'CheckpointLoaderSimple',
    inputs: { ckpt_name: ckpt }
  }
  if (!both)
    g.lora = {
      class_type: 'LoraLoaderModelOnly',
      inputs: {
        model: o('ckpt'),
        lora_name: FILES.ltx23Fast.name,
        strength_model: 0.5
      }
    }
  g.clip = {
    class_type: 'LTXAVTextEncoderLoader',
    inputs: {
      text_encoder: FILES.ltx23Text.name,
      ckpt_name: ckpt,
      device: 'default'
    }
  }
  g.audio_vae = {
    class_type: 'LTXVAudioVAELoader',
    inputs: { ckpt_name: ckpt }
  }
  return { model: o(both ? 'ckpt' : 'lora'), vae: o('ckpt', 2) }
}

function ltxPrompt(g, { spec, prompt, negative }) {
  g.positive = {
    class_type: 'CLIPTextEncode',
    inputs: { clip: o('clip'), text: prompt }
  }
  g.negative = {
    class_type: 'CLIPTextEncode',
    inputs: { clip: o('clip'), text: negative }
  }
  g.cond = {
    class_type: 'LTXVConditioning',
    inputs: {
      positive: o('positive'),
      negative: o('negative'),
      frame_rate: spec.fps
    }
  }
}

const ltxGuide = (spec, model, from) =>
  spec.id === 'ltx25'
    ? {
        class_type: 'LTXVDualCFGGuider',
        inputs: {
          model,
          positive: o(from, 0),
          negative: o(from, 1),
          video_cfg: 1,
          audio_cfg: 1
        }
      }
    : {
        class_type: 'CFGGuider',
        inputs: { model, positive: o(from, 0), negative: o(from, 1), cfg: 1 }
      }

function ltxDecoded(g, { spec, vae, video, audio }) {
  const tiles =
    spec.id === 'ltx25'
      ? { tile_size: 512, overlap: 64, temporal_size: 64, temporal_overlap: 16 }
      : { tile_size: 768, overlap: 64, temporal_size: 4096, temporal_overlap: 4 }
  g.frames = {
    class_type: 'VAEDecodeTiled',
    inputs: { samples: video, vae, ...tiles }
  }
  g.sound = {
    class_type: 'LTXVAudioVAEDecode',
    inputs: { samples: audio, audio_vae: o('audio_vae') }
  }
  saved(g, spec.fps, spec.name)
}

function ltxFramesGraph(g, args) {
  const { spec, set, width, height, frames, seed, start, end } = args
  const { model, vae } = ltxLoaders(g, { spec, both: true })
  const compression = spec.id === 'ltx25' ? 18 : 25
  for (const [key, name] of [
    ['start', start],
    ['end', end]
  ]) {
    g[key] = picture(name)
    g[`${key}_fit`] = fitted(o(key), width, height, 'nearest-exact')
    g[`${key}_prep`] = {
      class_type: 'LTXVPreprocess',
      inputs: { image: o(`${key}_fit`), img_compression: compression }
    }
  }
  ltxPrompt(g, { ...args, negative: LTX_FRAMES_NEGATIVE })
  g.empty = {
    class_type: 'EmptyLTXVLatentVideo',
    inputs: { width, height, length: frames, batch_size: 1 }
  }
  g.start_guide = {
    class_type: 'LTXVAddGuide',
    inputs: {
      positive: o('cond', 0),
      negative: o('cond', 1),
      vae,
      latent: o('empty'),
      image: o('start_prep'),
      frame_idx: 0,
      strength: 0.7
    }
  }
  g.end_guide = {
    class_type: 'LTXVAddGuide',
    inputs: {
      positive: o('start_guide', 0),
      negative: o('start_guide', 1),
      vae,
      latent: o('start_guide', 2),
      image: o('end_prep'),
      frame_idx: -1,
      strength: 0.7
    }
  }
  g.empty_sound = {
    class_type: 'LTXVEmptyLatentAudio',
    inputs: {
      frames_number: frames,
      frame_rate: spec.fps,
      batch_size: 1,
      audio_vae: o('audio_vae')
    }
  }
  g.both = {
    class_type: 'LTXVConcatAVLatent',
    inputs: { video_latent: o('end_guide', 2), audio_latent: o('empty_sound') }
  }
  g.noise = noise(seed)
  g.guide = ltxGuide(spec, model, 'end_guide')
  g.pick =
    set.sampler === 'euler'
      ? { class_type: 'SamplerEulerAncestral', inputs: { eta: 0, s_noise: 1 } }
      : sampler(set.sampler)
  g.sigmas = scheduled(model, set, LTX_FIRST_SIGMAS)
  g.sample = sampling('noise', 'guide', 'pick', 'sigmas', o('both'))
  g.split = {
    class_type: 'LTXVSeparateAVLatent',
    inputs: { av_latent: o('sample', 1) }
  }
  g.cropped = {
    class_type: 'LTXVCropGuides',
    inputs: {
      positive: o('end_guide', 0),
      negative: o('end_guide', 1),
      latent: o('split', 0)
    }
  }
  ltxDecoded(g, { spec, vae, video: o('cropped', 2), audio: o('split', 1) })
}

function ltxGraph(g, args) {
  const { spec, set, width, height, frames, seed, start, end } = args
  if (start && end) return ltxFramesGraph(g, args)
  const { model, vae } = ltxLoaders(g, { spec, both: false })
  const upscaler = spec.id === 'ltx25' ? FILES.ltx25Upscaler : FILES.ltx23Upscaler
  if (start) {
    g.start = picture(start)
    g.start_fit = fitted(o('start'), width, height, 'lanczos')
    g.start_small = {
      class_type: 'ResizeImageMaskNode',
      inputs: {
        input: o('start_fit'),
        resize_type: 'scale longer dimension',
        'resize_type.longer_size': 1536,
        scale_method: spec.id === 'ltx25' ? 'lanczos' : 'area'
      }
    }
    g.start_prep = {
      class_type: 'LTXVPreprocess',
      inputs: { image: o('start_small'), img_compression: 18 }
    }
  }
  ltxPrompt(g, { ...args, negative: LTX_NEGATIVE })
  g.upscaler = {
    class_type: 'LatentUpscaleModelLoader',
    inputs: { model_name: upscaler.name }
  }
  g.empty = {
    class_type: 'EmptyLTXVLatentVideo',
    inputs: {
      width: width / 2,
      height: height / 2,
      length: frames,
      batch_size: 1
    }
  }
  if (start)
    g.first_frame = {
      class_type: 'LTXVImgToVideoInplace',
      inputs: {
        vae,
        image: o('start_prep'),
        latent: o('empty'),
        strength: 0.7,
        bypass: false
      }
    }
  g.empty_sound = {
    class_type: 'LTXVEmptyLatentAudio',
    inputs: {
      frames_number: frames,
      frame_rate: spec.fps,
      batch_size: 1,
      audio_vae: o('audio_vae')
    }
  }
  g.both1 = {
    class_type: 'LTXVConcatAVLatent',
    inputs: {
      video_latent: o(start ? 'first_frame' : 'empty'),
      audio_latent: o('empty_sound')
    }
  }
  g.noise1 = noise(seed)
  g.guide1 = ltxGuide(spec, model, 'cond')
  g.pick1 = sampler(set.sampler)
  g.sigmas1 = scheduled(model, set, LTX_FIRST_SIGMAS)
  g.pass1 = sampling('noise1', 'guide1', 'pick1', 'sigmas1', o('both1'))
  g.split1 = {
    class_type: 'LTXVSeparateAVLatent',
    inputs: { av_latent: o('pass1') }
  }
  g.upscaled = {
    class_type: 'LTXVLatentUpsampler',
    inputs: { samples: o('split1', 0), upscale_model: o('upscaler'), vae }
  }
  if (start)
    g.first_frame2 = {
      class_type: 'LTXVImgToVideoInplace',
      inputs: {
        vae,
        image: o('start_prep'),
        latent: o('upscaled'),
        strength: 1,
        bypass: false
      }
    }
  g.both2 = {
    class_type: 'LTXVConcatAVLatent',
    inputs: {
      video_latent: o(start ? 'first_frame2' : 'upscaled'),
      audio_latent: o('split1', 1)
    }
  }
  let second = 'cond'
  if (spec.id === 'ltx23') {
    g.cropped = {
      class_type: 'LTXVCropGuides',
      inputs: {
        positive: o('cond', 0),
        negative: o('cond', 1),
        latent: o('split1', 0)
      }
    }
    second = 'cropped'
  }
  g.noise2 = noise(42)
  g.guide2 = ltxGuide(spec, model, second)
  g.pick2 = sampler(set.sampler)
  g.sigmas2 = sigmas(LTX_SECOND_SIGMAS)
  g.sample = sampling('noise2', 'guide2', 'pick2', 'sigmas2', o('both2'))
  g.split2 = {
    class_type: 'LTXVSeparateAVLatent',
    inputs: { av_latent: o('sample') }
  }
  ltxDecoded(g, { spec, vae, video: o('split2', 0), audio: o('split2', 1) })
}

/** Whether a run takes the model's fewer-steps LoRA. MiniMax H3 ships both a
    fl2v 8-step and a ref2v 4-step Turbo LoRA, so references keep turbo available;
    the graph picks the matching LoRA by branch (FILES.h3RefFast vs FILES.h3Fast). */
export const fastFor = (model, fast) =>
  MODELS[model].fast && Boolean(fast)

/** The ComfyUI workflow for one video: text only, from a first and last frame, or from references (`{ kind, name }`, and `start`, `length` in seconds and `sound` for a video or audio clip), by what the run carries. */
export function buildGraph({
  model,
  where,
  fast,
  steps,
  sampler: samplerName,
  scheduler,
  variant,
  prompt,
  width,
  height,
  seconds,
  seed,
  start = null,
  end = null,
  refs = [],
  refImageSize
}) {
  const spec = MODELS[model]
  const given = spec.refs ? refs : []
  const quick = fastFor(model, fast)
  const set = spec.settings({ fast: quick, refs: given.length > 0, both: Boolean(start && end), variant })
  const tuned = set.scheduler === TUNED
  if (samplerName) set.sampler = samplerName
  if (scheduler && (tuned || scheduler !== TUNED)) set.scheduler = scheduler
  if (steps && set.scheduler !== TUNED) set.steps = steps
  const g = {}
  const args = {
    spec,
    where,
    fast: quick,
    set,
    variant,
    prompt,
    width,
    height,
    frames: framesOf(model, seconds),
    seconds,
    seed,
    start,
    end,
    refs: given,
    refImageSize
  }
  if (spec.family === 'h3') h3Graph(g, args)
  else ltxGraph(g, args)
  return g
}

/** The sampling steps of a run's workflow, in order, for its progress. */
export const passesOf = (graph) =>
  ['pass1', 'sample'].filter((id) => graph?.[id])

const ENHANCED = 'enhanced'

function ltxWriter(g, { spec, prompt, width, height, start, both, seed }) {
  if (spec.id === 'ltx25') {
    g.writer = {
      class_type: 'CLIPLoader',
      inputs: {
        clip_name: FILES.ltx25Writer.name,
        type: 'ltxv',
        device: 'default'
      }
    }
  } else {
    const ckpt = (both ? FILES.ltx23Frames : FILES.ltx23).name
    g.ckpt = {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: ckpt }
    }
    g.clip = {
      class_type: 'LTXAVTextEncoderLoader',
      inputs: {
        text_encoder: FILES.ltx23Text.name,
        ckpt_name: ckpt,
        device: 'default'
      }
    }
    g.writer = {
      class_type: 'LoraLoader',
      inputs: {
        model: o('ckpt'),
        clip: o('clip'),
        lora_name: FILES.ltx23Writer.name,
        strength_model: 1,
        strength_clip: 1
      }
    }
  }
  const ltx25 = spec.id === 'ltx25'
  g.write = {
    class_type: 'TextGenerateLTX2Prompt',
    inputs: {
      clip: o('writer', ltx25 ? 0 : 1),
      prompt,
      ...written(ltx25 ? 1.15 : 1.05, ltx25 ? 600 : 2048),
      'sampling_mode.seed': seed
    }
  }
  if (start) {
    g.start = picture(start)
    g.start_fit = fitted(o('start'), width, height, 'lanczos')
    g.write.inputs.image = o('start_fit')
  }
}

export function enhanceGraph({
  model,
  prompt,
  width,
  height,
  seconds,
  seed,
  start = null,
  end = null,
  both = false,
  refs = []
}) {
  const spec = MODELS[model]
  const given = spec.refs ? refs : []
  const g = {}
  if (spec.family === 'h3') {
    given
      .filter((ref) => ref.kind === 'image')
      .forEach((ref, i) => {
        g[`ref${i + 1}`] = picture(ref.name)
      })
    const frames = given.length ? {} : { start, end }
    if (frames.start) g.start = picture(start)
    if (frames.end) g.end = picture(end)
    h3Writer(g, {
      prompt: given.length ? referencePrompt(prompt, given) : prompt,
      seconds,
      refs: given,
      start: frames.start,
      end: frames.end,
      seed
    })
  } else ltxWriter(g, { spec, prompt, width, height, start, both, seed })
  g[ENHANCED] = { class_type: 'PreviewAny', inputs: { source: o('write') } }
  return g
}


/* ---- canvas catalog ------------------------------------------------------
   Display order follows the native Studio model picker. `sizes`, `seconds`,
   `refs` and `turbo` are the fields the composer reads; the engine spec is
   returned by specOf() and drives buildGraph(). */
export const OPEN_VIDEO_ORDER = Object.keys(MODELS);
export const VIDEO_RATIOS = RATIOS.map(([value]) => value);
export const RATIO_NAMES = Object.fromEntries(RATIOS);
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
    ratios: VIDEO_RATIOS,
    ratio: "16:9",
    sizes: m.sizes,
    size: m.size,
    seconds: m.seconds,
    fps: m.fps,
    refs: m.refs?.image ?? (m.family === "ltx" ? 2 : 0),
    videoRefs: m.refs?.video ?? 0,
    audioRefs: m.refs?.audio ?? 0,
    start: m.end !== undefined,
    end: m.end,
    sound: m.sound || "",
    keepsRatio: !!m.keepsRatio,
    turbo: !!m.fast,
    writer: true,
    local: !!m.local,
    tag: "",
  };
});
export const DEFAULT_MODEL = OPEN_VIDEO_ORDER[0];
const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const dmadVariantsOf = (id) => (specOf(id).variants || DMAD_VARIANTS).slice();
export const dmadVariantIdOf = (id, value) => {
  const list = specOf(id).dmad ? DMAD_VARIANTS : [];
  const key = String(value == null ? '' : value).trim().toLowerCase();
  const v = list.find((x) => x.id === key) || list[0];
  return v ? v.id : '';
};
export const DEFAULT_DMAD_VARIANT_ID = DEFAULT_DMAD_VARIANT;
export const shortName = (name) => String(name || "").replace(/\.safetensors$/i, "");
export const isStudioVideo = (data) => !!data && data.studio === true && data.studioKind === "video";
export const refLimitOf = (id) => {
  const spec = specOf(id);
  return spec.refs?.image ?? (spec.family === "ltx" ? 2 : 0);
};
/* Per-workflow reference capacity. H3 accepts pictures, clips and audio with
   its own per-kind maxima; LTX only has a first/last picture pair. */
export const refCapsOf = (id) => {
  const spec = specOf(id);
  if (spec.refs) return {
    image: spec.refs.image || 0,
    video: spec.refs.video || 0,
    audio: spec.refs.audio || 0,
    total: spec.refs.files || spec.refs.image || 0,
  };
  if (spec.family === "ltx") return { image: 2, video: 0, audio: 0, total: 2 };
  return { image: 0, video: 0, audio: 0, total: 0 };
};
export const secondsRange = (id) => specOf(id).seconds;
export const clampSeconds = (id, value) => {
  const [min, max] = secondsRange(id);
  return Math.max(min, Math.min(max, Math.round(Number(value) || min)));
};
export const sizeListOf = (id) => specOf(id).sizes;
export const sizeNowOf = (id, size) => {
  const spec = specOf(id);
  return spec.sizes.includes(size) ? size : spec.size;
};
export const ratioOf = (value) => (VIDEO_RATIOS.includes(value) ? value : "16:9");
export const ratioStartOf = () => "16:9";
export const dimsOf = (id, ratio, size) => sizeOf(id, ratioOf(ratio), sizeNowOf(id, size));
export const frameCountOf = (id, seconds) => framesOf(id, seconds);

/* Official Studio open-video catalog rules for reference picking: image refs,
   video clips, audio clips, total reference files and frame roles. */
export const pickRulesOf = (id) => {
  const m = MODELS[id] || MODELS[DEFAULT_MODEL];
  const r = m.refs;
  return {
    kind: "video",
    id: m.id,
    name: m.name,
    refs: r?.image ?? 0,
    files: r?.files ?? 0,
    clips: r?.video ? { max: r.video, each: r.clip, total: r.total } : null,
    audios: r?.audio ? { max: r.audio, each: r.clip, total: r.total, alone: false } : null,
    start: true,
    end: m.end,
  };
};

/* Reference picks -> the buildGraph arguments. Role ref picks become
   references (H3); start/end picks become first/last frames (LTX and the H3
   frame mode); frame roles only apply when no reference pick is present. */
export function refsFor(data) {
  const id = modelOf(data?.studioModel).id;
  const spec = specOf(id);
  const seconds = clampSeconds(id, data?.studioSeconds || spec.seconds[0]);
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs.filter((r) => r && r.name) : [];
  const roleOf = (r, i) => {
    if (["ref", "start", "end"].includes(r.role)) return r.role;
    if (spec.refs) return "ref";
    return i === 0 ? "start" : i === 1 ? "end" : "ref";
  };
  const seen = list.map((r, i) => ({ r, role: roleOf(r, i) }));
  const namesOf = (role) => seen.filter((x) => x.role === role).map((x) => x.r.name);
  if (spec.refs) {
    const byRefs = seen.some((x) => x.role === "ref");
    const given = !byRefs ? [] : seen.filter((x) => x.role === "ref").map(({ r }) => {
      const kind = ["image", "video", "audio"].includes(r.kind) ? r.kind : "image";
      const from = Math.max(0, Number(r.from != null ? r.from : r.start) || 0);
      const span = r.to != null ? Number(r.to) - from : NaN;
      /* A local clip stores its trimmed span (from/to); a legacy wire pick
         carries only `length` (or nothing, meaning the whole run length). */
      const length = Number.isFinite(span) && span > 0
        ? Math.max(0.1, span)
        : Math.max(0.1, Number(r.length) || seconds);
      return {
        kind,
        name: r.name,
        start: from,
        length,
        sound: kind === "video" ? (r.sound === undefined ? true : !!r.sound) : undefined,
      };
    });
    return {
      refs: given,
      start: namesOf("start")[0] || null,
      end: byRefs ? null : (namesOf("end")[0] || null),
    };
  }
  return { refs: [], start: namesOf("start")[0] || null, end: namesOf("end")[0] || null };
}

/* Read the node's persisted composer fields into the native buildGraph args. */
/* Advanced (tune) plan: same override rules as buildGraph — sampler is always
   accepted, scheduler only inside the model's allowed set, steps only while a
   named scheduler (not the fixed-sigma TUNED plan) is active. */
export function tuneOf(id, { fast, refs, sampler, scheduler, steps, variant } = {}) {
  const shipped = specOf(id).settings({ fast: !!fast, refs: !!refs, variant });
  /* Shipped defaults → global overrides → node's explicit values. */
  const defSampler = paramOverride(id, "sampler");
  const defScheduler = paramOverride(id, "scheduler");
  const defSteps = Number(paramOverride(id, "steps"));
  const base = {
    sampler: SAMPLERS.includes(defSampler) ? defSampler : shipped.sampler,
    scheduler: schedulersOf(id).includes(defScheduler) ? defScheduler : shipped.scheduler,
    steps: Number.isFinite(defSteps) && defSteps > 0
      ? Math.min(100, Math.max(1, Math.round(defSteps))) : shipped.steps,
  };
  const plan = schedulersOf(id).includes(scheduler) ? scheduler : base.scheduler;
  const n = Number(steps);
  const custom = Number.isFinite(n) && String(steps ?? '').trim() !== '' && n > 0;
  return {
    sampler: SAMPLERS.includes(sampler) ? sampler : base.sampler,
    scheduler: plan,
    steps: plan === TUNED
      ? base.steps
      : (custom ? Math.min(100, Math.max(1, Math.round(n))) : base.steps)
  };
}

export function planOf(data, promptText) {
  const id = modelOf(data.studioModel).id;
  const spec = specOf(id);
  const size = sizeNowOf(id, data.studioSize);
  const ratio = ratioOf(data.studioRatio);
  const [width, height] = dimsOf(id, ratio, size);
  const seconds = clampSeconds(id, data.studioSeconds || spec.seconds[0]);
  const { refs: given, start, end } = refsFor(data);
  const seed = data.studioSeed == null ? "" : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seedNum = seed ? Number(seed) : Math.floor(Math.random() * MAX_SEED);
  const turbo = data.studioTurbo == null ? !!spec.fast : !!data.studioTurbo;
  const variant = spec.dmad
    ? (DMAD_VARIANTS.find((v) => v.id === data.studioUpscaleVariant) || DMAD_VARIANTS[0]).id
    : '';
  return {
    model: id,
    engine: id,
    variant,
    prompt: String(promptText || ""),
    ratio,
    size,
    seconds,
    width,
    height,
    seed,
    seedNum,
    turbo,
    refs: given,
    start,
    end,
    refImageSize: refImageSizeOf(data.studioRefImageSize),
    sampler: typeof data.studioSampler === 'string' ? data.studioSampler : '',
    scheduler: typeof data.studioScheduler === 'string' ? data.studioScheduler : '',
    steps: Number(data.studioSteps) || 0,
  };
}

/** Run-loop entry: node data + wired prompt + wired LoRA stack -> API graph.
    Engine LoRAs (H3 turbo / Pika Flex) are added by buildGraph(); entries
    wired in from a canvas LoRA stack are grafted onto every MODEL source. */
export function buildStudioVideoPrompt(data, promptText, externalLoras = []) {
  const plan = planOf(data, promptText);
  const graph = buildGraph({
    model: plan.model,
    where: "local",
    fast: plan.turbo,
    prompt: plan.prompt,
    width: plan.width,
    height: plan.height,
    seconds: plan.seconds,
    seed: plan.seedNum,
    start: plan.start,
    end: plan.end,
    refs: plan.refs,
    refImageSize: plan.refImageSize,
    steps: plan.steps,
    sampler: plan.sampler,
    scheduler: plan.scheduler,
    variant: plan.variant,
  });
  const loras = (externalLoras || []).filter((e) => e && e.name && e.enabled !== false);
  for (let i = 0; i < loras.length; i += 1) {
    const lora = loras[i];
    const targets = Object.keys(graph).filter((id) => {
      const node = graph[id];
      return node && ["BasicGuider", "CFGGuider", "LTXVDualCFGGuider"].includes(node.class_type);
    });
    for (const id of targets) {
      const from = graph[id].inputs.model;
      const lid = "user_lora_" + i + "_" + id;
      graph[lid] = {
        class_type: "LoraLoaderModelOnly",
        inputs: { model: from, lora_name: lora.name, strength_model: Number(lora.strength) || 1 },
      };
      graph[id].inputs.model = [lid, 0];
    }
  }
  return {
    graph,
    model: plan.model,
    ratio: plan.ratio,
    size: plan.size,
    seconds: plan.seconds,
    seeds: [String(plan.seedNum)],
    count: 1,
    turbo: plan.turbo,
    width: plan.width,
    height: plan.height,
    seedMode: ["random", "fixed", "up", "down"].includes(data.studioSeedMode)
      ? data.studioSeedMode : "random",
  };
}

/** Native prompt writer graph for a Studio video run. */
export function videoEnhanceGraph({ model, prompt, width, height, seconds, seed, start = null, end = null, refs = [] }) {
  return enhanceGraph({
    model, prompt, width, height, seconds, seed, start, end,
    both: !!(start && end), refs,
  });
}


/* Append one reference picture to a Studio video stack. H3 treats them as
   references; LTX uses the first two as the start / end frame. */
export function withVideoRef(data, ref) {
  const limit = refLimitOf(data?.studioModel);
  const refs = Array.isArray(data?.studioRefs) ? data.studioRefs.slice() : [];
  if (limit <= 0) return { ok: false, reason: "noRefs", refs };
  if (refs.length >= limit) return { ok: false, reason: "full", refs, max: limit };
  refs.push({ id: "ref_" + Math.random().toString(36).slice(2, 8), ...ref });
  return { ok: true, refs };
}
