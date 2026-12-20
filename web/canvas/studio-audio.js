/* Studio audio generator: native open-weight audio model table and the
   code-built API graphs (same architecture as studio-image/-video/-text).

   Four models share one composer (caption / lyrics / duration / seed):
     - ACE Music V1 Flash  -> GRAPH_ACE_MUSIC_FLASH
     - YuE2                -> yue2_text2music (generate) or yue2_music_cover
                              (when one audio reference is wired in)
     - MiniMax Music 3     -> minimax_music_3
     - Stable Audio 3 Small SFX -> stable_audio_3_small_sfx
   Graphs are built in code below (ported verbatim from the workflow JSONs
   that used to ship in workflows/) and only the documented UI inputs are
   written on top; sampling / mode switches keep the bundled defaults. The
   Stable Audio prompt rewriter lives in audioEnhanceGraph (independent
   preview graph), mirroring the Studio image/video Enhance. */
import { outPrefix } from "./studio-output-paths.js";

export const AUDIO_ORDER = [
  "ace_music_flash",
  "yue2",
  "minimax_music_3",
  "stable_audio_3_small_sfx",
];

/* Save format for the output audio: all four workflows end in
   SaveAudioAdvanced, whose `format` input accepts flac / mp3 / opus. `mp3`
   keeps an explicit quality preset (V0) and `opus` its 128k default; `flac`
   has no quality sub-input and must not carry `format.quality`. */
export const AUDIO_FORMATS = ["flac", "mp3", "opus"];
export const DEFAULT_FORMAT = "mp3";
export const formatOf = (value) =>
  (AUDIO_FORMATS.includes(value) ? value : DEFAULT_FORMAT);
const FORMAT_QUALITY = { mp3: "V0", opus: "128k" };
const SAVE_NODE = {
  ace_music_flash: "13",
  yue2: "10",
  minimax_music_3: "35",
  stable_audio_3_small_sfx: "57",
};

/* Code-built API graphs, ported verbatim from the workflow JSONs that used to
   ship in workflows/ (retired). Node ids, class_types and every bundled
   input value reproduce the shipped template content; writeParams()
   still writes only the documented UI fields on top. */
const GRAPH_ACE_MUSIC_FLASH = {
  "1": {
    "inputs": {
      "ckpt_name": "ace_music_v1_flash_int8_convrot.safetensors"
    },
    "class_type": "CheckpointLoaderSimple",
    "_meta": {
      "title": "Checkpoint加载器（简易）"
    }
  },
  "2": {
    "inputs": {
      "value": ""
    },
    "class_type": "PrimitiveStringMultiline",
    "_meta": {
      "title": "Caption"
    }
  },
  "3": {
    "inputs": {
      "value": ""
    },
    "class_type": "PrimitiveStringMultiline",
    "_meta": {
      "title": "Lyrics"
    }
  },
  "4": {
    "inputs": {
      "value": 600
    },
    "class_type": "PrimitiveFloat",
    "_meta": {
      "title": "Maximum duration (seconds)"
    }
  },
  "5": {
    "inputs": {
      "seed": 42
    },
    "class_type": "SeedNode",
    "_meta": {
      "title": "种子"
    }
  },
  "6": {
    "inputs": {
      "caption": ["2", 0],
      "lyrics": ["3", 0],
      "duration": ["4", 0],
      "seed": ["5", 0],
      "max_abc_tokens": 8192,
      "plan_mode": "generate",
      "plan_mode.plan_temperature": 1,
      "plan_mode.plan_top_k": 30,
      "plan_mode.plan_top_p": 0.9,
      "plan_mode.plan_repetition_penalty": 1,
      "plan_mode.plan_penalty_window": 0,
      "abc_temperature": 0.7,
      "abc_top_k": 30,
      "abc_top_p": 0.9,
      "abc_repetition_penalty": 1.005,
      "abc_penalty_window": 100,
      "loop_depth": 2,
      "clip": ["1", 1]
    },
    "class_type": "AceMusicFlashGenerateABC",
    "_meta": {
      "title": "ACE Music Flash 生成 ABC"
    }
  },
  "7": {
    "inputs": {
      "caption": ["2", 0],
      "lyrics": ["3", 0],
      "duration": ["4", 0],
      "seed": ["5", 0],
      "use_abc": false,
      "plan_mode": "use supplied plan",
      "plan_mode.plan": ["6", 1],
      "abc": ["6", 0],
      "music_temperature": 1,
      "music_top_k": 100,
      "music_top_p": 0.95,
      "music_repetition_penalty": 1.2,
      "music_penalty_window": 50,
      "abc_temperature": 0.7,
      "abc_top_k": 30,
      "abc_top_p": 0.9,
      "abc_repetition_penalty": 1.005,
      "abc_penalty_window": 100,
      "loop_depth": 2,
      "clip": ["1", 1]
    },
    "class_type": "TextEncodeAceMusicFlash",
    "_meta": {
      "title": "ACE Music Flash 生成音乐"
    }
  },
  "8": {
    "inputs": {
      "seconds": ["7", 1],
      "batch_size": 1
    },
    "class_type": "EmptyAceMusicFlashLatentAudio",
    "_meta": {
      "title": "空 ACE Music Flash latent 音频"
    }
  },
  "9": {
    "inputs": {
      "conditioning": ["7", 0]
    },
    "class_type": "ConditioningZeroOut",
    "_meta": {
      "title": "条件零化"
    }
  },
  "10": {
    "inputs": {
      "seed": ["5", 0],
      "steps": 15,
      "cfg": 1,
      "sampler_name": "ab3",
      "scheduler": "simple",
      "denoise": 1,
      "model": ["1", 0],
      "positive": ["7", 0],
      "negative": ["9", 0],
      "latent_image": ["8", 0]
    },
    "class_type": "KSampler",
    "_meta": {
      "title": "K采样器"
    }
  },
  "11": {
    "inputs": {
      "samples": ["10", 0],
      "vae": ["1", 2]
    },
    "class_type": "VAEDecodeAudio",
    "_meta": {
      "title": "VAE解码（音频）"
    }
  },
  "13": {
    "inputs": {
      "filename_prefix": "infcanvas/model",
      "format": "mp3",
      "format.quality": "V0",
      "audio": ["11", 0]
    },
    "class_type": "SaveAudioAdvanced",
    "_meta": {
      "title": "保存音频（高级）"
    }
  }
};

const GRAPH_YUE2_TEXT2MUSIC = {
  "10": {
    "inputs": {
      "filename_prefix": "infcanvas/model",
      "format": "flac",
      "audio": ["33:9", 0]
    },
    "class_type": "SaveAudioAdvanced",
    "_meta": {
      "title": "Save Audio (Advanced)"
    }
  },
  "33:15": {
    "inputs": {
      "ckpt_name": "yue2_3b_int8_convrot.safetensors"
    },
    "class_type": "CheckpointLoaderSimple",
    "_meta": {
      "title": "Load Checkpoint"
    }
  },
  "33:24": {
    "inputs": {
      "mode": "full",
      "max_abc_tokens": 8192,
      "temperature": 0.7,
      "top_p": 0.9,
      "top_k": 30,
      "repetition_penalty": 1.005,
      "penalty_window": 100,
      "clip": ["33:15", 1],
      "style": ["33:36", 0],
      "lyrics": ["33:37", 0],
      "seed": ["33:34", 0]
    },
    "class_type": "YuE2GenerateABC",
    "_meta": {
      "title": "YuE2 Generate ABC"
    }
  },
  "33:14": {
    "inputs": {
      "source": ["33:30", 0]
    },
    "class_type": "PreviewAny",
    "_meta": {
      "title": "Preview as Text"
    }
  },
  "33:30": {
    "inputs": {
      "switch": ["33:31", 0],
      "on_false": ["33:32", 0],
      "on_true": ["33:24", 0]
    },
    "class_type": "ComfySwitchNode",
    "_meta": {
      "title": "If/Else Switch"
    }
  },
  "33:32": {
    "inputs": {
      "value": ""
    },
    "class_type": "PrimitiveString",
    "_meta": {
      "title": "Text (Empty ABC)"
    }
  },
  "33:25": {
    "inputs": {
      "mode": "full",
      "max_duration": 360,
      "temperature": 1,
      "top_p": 0.95,
      "top_k": 100,
      "repetition_penalty": 1.2,
      "cfg_scale": 1,
      "clip": ["33:15", 1],
      "style": ["33:36", 0],
      "lyrics": ["33:37", 0],
      "abc": ["33:14", 0],
      "seed": ["33:34", 0]
    },
    "class_type": "YuE2GenerateMusic",
    "_meta": {
      "title": "YuE2 Generate Music"
    }
  },
  "33:31": {
    "inputs": {
      "value": true
    },
    "class_type": "PrimitiveBoolean",
    "_meta": {
      "title": "Boolean (ABC planning)",
      "sourceLabels": {
        "value": "ABC_planning"
      }
    }
  },
  "33:18": {
    "inputs": {
      "conditioning": ["33:25", 0]
    },
    "class_type": "ConditioningZeroOut",
    "_meta": {
      "title": "Conditioning Zero Out"
    }
  },
  "33:23": {
    "inputs": {
      "source": ["33:25", 1]
    },
    "class_type": "PreviewAny",
    "_meta": {
      "title": "Preview as Text"
    }
  },
  "33:8": {
    "inputs": {
      "steps": 32,
      "cfg": 1,
      "sampler_name": "dpm_2",
      "scheduler": "sgm_uniform",
      "denoise": 1,
      "model": ["33:15", 0],
      "seed": ["33:34", 0],
      "positive": ["33:25", 0],
      "negative": ["33:18", 0],
      "latent_image": ["33:5", 0]
    },
    "class_type": "KSampler",
    "_meta": {
      "title": "KSampler"
    }
  },
  "33:5": {
    "inputs": {
      "batch_size": 1,
      "seconds": ["33:25", 1]
    },
    "class_type": "EmptyYuE2LatentAudio",
    "_meta": {
      "title": "Empty YuE2 Latent Audio"
    }
  },
  "33:9": {
    "inputs": {
      "samples": ["33:8", 0],
      "vae": ["33:15", 2]
    },
    "class_type": "VAEDecodeAudio",
    "_meta": {
      "title": "VAE Decode Audio"
    }
  },
  "33:34": {
    "inputs": {
      "seed": 42
    },
    "class_type": "SeedNode",
    "_meta": {
      "title": "Seed"
    }
  },
  "33:36": {
    "inputs": {
      "value": ""
    },
    "class_type": "PrimitiveStringMultiline",
    "_meta": {
      "title": "Text (Style)",
      "sourceLabels": {
        "value": "Style"
      }
    }
  },
  "33:37": {
    "inputs": {
      "value": ""
    },
    "class_type": "PrimitiveStringMultiline",
    "_meta": {
      "title": "Text (Lyrics)",
      "sourceLabels": {
        "value": "Lyrics"
      }
    }
  }
};

const GRAPH_YUE2_MUSIC_COVER = {
  "10": {
    "inputs": {
      "filename_prefix": "infcanvas/model",
      "format": "flac",
      "audio": ["33:9", 0]
    },
    "class_type": "SaveAudioAdvanced",
    "_meta": {
      "title": "Save Audio (Advanced)"
    }
  },
  "33:15": {
    "inputs": {
      "ckpt_name": "yue2_3b_int8_convrot.safetensors"
    },
    "class_type": "CheckpointLoaderSimple",
    "_meta": {
      "title": "Load Checkpoint"
    }
  },
  "33:25": {
    "inputs": {
      "style": "",
      "lyrics": "",
      "mode": "melody",
      "max_duration": 360,
      "temperature": 1,
      "top_p": 0.95,
      "top_k": 100,
      "repetition_penalty": 1.2,
      "cfg_scale": 1,
      "clip": ["33:15", 1],
      "abc": ["33:44", 0],
      "seed": ["33:34", 0]
    },
    "class_type": "YuE2GenerateMusic",
    "_meta": {
      "title": "YuE2 Generate Music",
      "sourceLabels": {
        "style": "Style",
        "lyrics": "Lyrics"
      }
    }
  },
  "33:18": {
    "inputs": {
      "conditioning": ["33:25", 0]
    },
    "class_type": "ConditioningZeroOut",
    "_meta": {
      "title": "Conditioning Zero Out"
    }
  },
  "33:23": {
    "inputs": {
      "source": ["33:25", 1]
    },
    "class_type": "PreviewAny",
    "_meta": {
      "title": "Preview as Text"
    }
  },
  "33:8": {
    "inputs": {
      "steps": 32,
      "cfg": 1,
      "sampler_name": "dpm_2",
      "scheduler": "sgm_uniform",
      "denoise": 1,
      "model": ["33:15", 0],
      "seed": ["33:34", 0],
      "positive": ["33:25", 0],
      "negative": ["33:18", 0],
      "latent_image": ["33:5", 0]
    },
    "class_type": "KSampler",
    "_meta": {
      "title": "KSampler"
    }
  },
  "33:5": {
    "inputs": {
      "batch_size": 1,
      "seconds": ["33:25", 1]
    },
    "class_type": "EmptyYuE2LatentAudio",
    "_meta": {
      "title": "Empty YuE2 Latent Audio"
    }
  },
  "33:9": {
    "inputs": {
      "samples": ["33:8", 0],
      "vae": ["33:15", 2]
    },
    "class_type": "VAEDecodeAudio",
    "_meta": {
      "title": "VAE Decode Audio"
    }
  },
  "33:34": {
    "inputs": {
      "seed": 42
    },
    "class_type": "SeedNode",
    "_meta": {
      "title": "Seed"
    }
  },
  "33:41": {
    "inputs": {
      "mode": "melody",
      "audio_encoder": ["33:43", 0],
      "audio": ["45", 0]
    },
    "class_type": "SheetSage2AudioToABC",
    "_meta": {
      "title": "SheetSage2 Audio to ABC"
    }
  },
  "33:43": {
    "inputs": {
      "audio_encoder_name": "sheetsage2_bf16.safetensors"
    },
    "class_type": "AudioEncoderLoader",
    "_meta": {
      "title": "Load Audio Encoder"
    }
  },
  "33:44": {
    "inputs": {
      "source": ["33:41", 0]
    },
    "class_type": "PreviewAny",
    "_meta": {
      "title": "Preview as Text"
    }
  },
  "45": {
    "inputs": {
      "audio": "yue2_reference_song.flac"
    },
    "class_type": "LoadAudio",
    "_meta": {
      "title": "Load Audio"
    }
  }
};

const GRAPH_MINIMAX_MUSIC_3 = {
  "35": {
    "inputs": {
      "filename_prefix": "infcanvas/model",
      "format": "mp3",
      "audio": ["37:43", 0],
      "format.quality": "V0"
    },
    "class_type": "SaveAudioAdvanced",
    "_meta": {
      "title": "Save Audio (Advanced)"
    }
  },
  "37:6": {
    "inputs": {
      "unet_name": "minimax_music3_dit_fp16.safetensors",
      "weight_dtype": "default"
    },
    "class_type": "UNETLoader",
    "_meta": {
      "title": "Load Diffusion Model"
    }
  },
  "37:13": {
    "inputs": {
      "caption": "",
      "lyrics": "",
      "max_duration": 300,
      "cfg_scale": 1.7,
      "top_k": 50,
      "clip": ["37:3", 0],
      "seed": ["37:38", 0]
    },
    "class_type": "MiniMaxMusic3TextEncode",
    "_meta": {
      "title": "MiniMax Music3 Text Encode"
    }
  },
  "37:3": {
    "inputs": {
      "clip_name": "minimax_music3_text_encoder_pruned_int8_convrot.safetensors",
      "type": "minimax",
      "device": "default"
    },
    "class_type": "CLIPLoader",
    "_meta": {
      "title": "Load CLIP"
    }
  },
  "37:7": {
    "inputs": {
      "vae_name": "minimax_music3_dav.safetensors"
    },
    "class_type": "VAELoader",
    "_meta": {
      "title": "Load VAE"
    }
  },
  "37:10": {
    "inputs": {
      "conditioning": ["37:13", 0]
    },
    "class_type": "ConditioningZeroOut",
    "_meta": {
      "title": "Conditioning Zero Out"
    }
  },
  "37:15": {
    "inputs": {
      "batch_size": 1,
      "seconds": ["37:13", 1]
    },
    "class_type": "EmptyMiniMaxMusic3LatentAudio",
    "_meta": {
      "title": "Empty MiniMax Music3 Latent Audio"
    }
  },
  "37:9": {
    "inputs": {
      "steps": 30,
      "cfg": 1.7,
      "sampler_name": "euler",
      "scheduler": "simple",
      "denoise": 1,
      "model": ["37:6", 0],
      "seed": ["37:38", 0],
      "positive": ["37:13", 0],
      "negative": ["37:10", 0],
      "latent_image": ["37:15", 0]
    },
    "class_type": "KSampler",
    "_meta": {
      "title": "KSampler"
    }
  },
  "37:12": {
    "inputs": {
      "samples": ["37:9", 0],
      "vae": ["37:7", 0]
    },
    "class_type": "VAEDecodeAudio",
    "_meta": {
      "title": "VAE Decode Audio"
    }
  },
  "37:38": {
    "inputs": {
      "seed": 42
    },
    "class_type": "SeedNode",
    "_meta": {
      "title": "Seed"
    }
  },
  "37:42": {
    "inputs": {
      "tile_size": 1536,
      "overlap": 64,
      "samples": ["37:9", 0],
      "vae": ["37:7", 0]
    },
    "class_type": "VAEDecodeAudioTiled",
    "_meta": {
      "title": "VAE Decode Audio (Tiled)"
    }
  },
  "37:43": {
    "inputs": {
      "switch": true,
      "on_false": ["37:12", 0],
      "on_true": ["37:42", 0]
    },
    "class_type": "ComfySwitchNode",
    "_meta": {
      "title": "If/Else Switch",
      "sourceLabels": {
        "switch": "tiled_decode"
      }
    }
  }
};

const GRAPH_STABLE_AUDIO_3_SMALL_SFX = {
  "57": {
    "inputs": {
      "filename_prefix": "infcanvas/model",
      "format": "mp3",
      "format.quality": "V0",
      "audio": ["52:12", 0]
    },
    "class_type": "SaveAudioAdvanced",
    "_meta": {
      "title": "保存音频（高级）"
    }
  },
  "52:7": {
    "inputs": {
      "text": "",
      "clip": ["52:26", 0]
    },
    "class_type": "CLIPTextEncode",
    "_meta": {
      "title": "CLIP文本编码",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  },
  "52:12": {
    "inputs": {
      "samples": ["52:3", 0],
      "vae": ["52:25", 2]
    },
    "class_type": "VAEDecodeAudio",
    "_meta": {
      "title": "VAE解码（音频）",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  },
  "52:11": {
    "inputs": {
      "seconds": ["52:36", 0],
      "batch_size": 1
    },
    "class_type": "EmptyLatentAudio",
    "_meta": {
      "title": "空Latent音频",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  },
  "52:3": {
    "inputs": {
      "seed": 42,
      "steps": 8,
      "cfg": 1,
      "sampler_name": "lcm",
      "scheduler": "simple",
      "denoise": 1,
      "model": ["52:25", 0],
      "positive": ["52:6", 0],
      "negative": ["52:7", 0],
      "latent_image": ["52:11", 0]
    },
    "class_type": "KSampler",
    "_meta": {
      "title": "K采样器",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  },
  "52:6": {
    "inputs": {
      "text": ["52:31", 0],
      "clip": ["52:26", 0]
    },
    "class_type": "CLIPTextEncode",
    "_meta": {
      "title": "CLIP文本编码",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  },
  "52:31": {
    "inputs": {
      "value": ""
    },
    "class_type": "PrimitiveStringMultiline",
    "_meta": {
      "title": "User: short description (USER_INPUT in template)"
    }
  },
  "52:36": {
    "inputs": {
      "value": 120
    },
    "class_type": "PrimitiveFloat",
    "_meta": {
      "title": "Float (Duration)"
    }
  },
  "52:25": {
    "inputs": {
      "ckpt_name": "stable_audio_3_small_sfx.safetensors"
    },
    "class_type": "CheckpointLoaderSimple",
    "_meta": {
      "title": "Checkpoint加载器（简易）",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  },
  "52:26": {
    "inputs": {
      "clip_name": "t5gemma_b_b_ul2.safetensors",
      "type": "stable_audio",
      "device": "default"
    },
    "class_type": "CLIPLoader",
    "_meta": {
      "title": "加载CLIP",
      "cnr_id": "comfy-core",
      "ver": "0.21.1"
    }
  }
};

const GRAPHS = {
  "ace_music_flash": GRAPH_ACE_MUSIC_FLASH,
  "yue2_text2music": GRAPH_YUE2_TEXT2MUSIC,
  "yue2_music_cover": GRAPH_YUE2_MUSIC_COVER,
  "minimax_music_3": GRAPH_MINIMAX_MUSIC_3,
  "stable_audio_3_small_sfx": GRAPH_STABLE_AUDIO_3_SMALL_SFX,
};

/* Bundled graph for a workflow stem; unknown stems have no fallback. */
export const templateOf = (workflow) => GRAPHS[workflow] || null;

/* Engine specs: workflow stem, duration limits, prompt boxes and reference
   capacities. `audios` is only set on YuE2 (one audio reference turns the run
   into a music cover). */
export const MODELS = {
  ace_music_flash: {
    id: "ace_music_flash",
    name: "ACE Music V1 Flash",
    maker: "ACE Music",
    workflow: "ace_music_flash",
    seconds: [1, 600],
    defaultSeconds: 600,
    boxes: 2,
    audios: null,
    writer: false,
  },
  yue2: {
    id: "yue2",
    name: "YuE2",
    maker: "YuE2",
    workflow: null,
    seconds: [1, 360],
    defaultSeconds: 360,
    boxes: 2,
    audios: { max: 1, each: [1, 360], total: 360 },
    writer: false,
  },
  minimax_music_3: {
    id: "minimax_music_3",
    name: "MiniMax Music 3",
    maker: "MiniMax",
    workflow: "minimax_music_3",
    seconds: [1, 300],
    defaultSeconds: 300,
    boxes: 2,
    audios: null,
    writer: false,
  },
  stable_audio_3_small_sfx: {
    id: "stable_audio_3_small_sfx",
    name: "Stable Audio 3 Small SFX",
    maker: "Stability AI",
    workflow: "stable_audio_3_small_sfx",
    seconds: [1, 120],
    defaultSeconds: 120,
    boxes: 1,
    audios: null,
    writer: true,
  },
};

export const MODEL_LIST = AUDIO_ORDER.map((id) => {
  const m = MODELS[id];
  return {
    id,
    kind: "audio",
    group: "open",
    engine: id,
    name: m.name,
    maker: m.maker,
    version: "",
    ratios: [],
    ratio: "",
    sizes: [],
    size: "",
    seconds: m.seconds,
    boxes: m.boxes,
    audios: m.audios,
    writer: !!m.writer,
    tag: "",
  };
});

const CATALOG_BY_ID = Object.fromEntries(MODEL_LIST.map((m) => [m.id, m]));
export const DEFAULT_MODEL = AUDIO_ORDER[0];
export const modelOf = (id) => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_MODEL];
export const specOf = (id) => MODELS[id] || MODELS[DEFAULT_MODEL];
export const shortName = (name) => String(name || "").replace(/\.safetensors$/i, "");
export const isStudioAudio = (data) =>
  !!data && data.studio === true && data.studioKind === "audio";

export const secondsRange = (id) => specOf(id).seconds;
export const clampSeconds = (id, value) => {
  const spec = specOf(id);
  const [min, max] = spec.seconds;
  const n = Number(value);
  const safe = Number.isFinite(n) && n > 0 ? n : spec.defaultSeconds;
  return Math.max(min, Math.min(max, Math.round(safe)));
};

/* Reference capacity rules for the shared pick pipeline (studio-refs.js). */
export const pickRulesOf = (id) => {
  const m = MODELS[id] || MODELS[DEFAULT_MODEL];
  return {
    kind: "audio",
    id: m.id,
    name: m.name,
    refs: 0,
    files: 0,
    clips: null,
    audios: m.audios
      ? { max: m.audios.max, each: m.audios.each.slice(), total: m.audios.total, alone: false }
      : null,
    start: false,
    end: undefined,
  };
};

export const hasAudioRef = (data) =>
  (Array.isArray(data?.studioRefs) ? data.studioRefs : [])
    .some((r) => r && r.kind === "audio" && r.name);

/* YuE2 picks the cover graph exactly when one audio reference is present. */
export const workflowOf = (modelId, hasAudio = false) => {
  const id = modelOf(modelId).id;
  if (id === "yue2") return hasAudio ? "yue2_music_cover" : "yue2_text2music";
  return specOf(id).workflow;
};

const tenth = (n) => Math.round(Number(n) * 10) / 10;
const MAX_SEED = 2 ** 31;

function audioPickOf(data) {
  const list = Array.isArray(data?.studioRefs) ? data.studioRefs : [];
  const r = list.find((p) => p && p.kind === "audio" && p.name);
  if (!r) return null;
  const duration = Math.max(0, Number(r.duration) || 0);
  const from = Math.max(0, Number(r.from) || 0);
  let to = r.to != null ? Number(r.to) : duration;
  if (!(to > from)) to = duration > from ? duration : from;
  return {
    id: r.id || "",
    kind: "audio",
    name: String(r.name || ""),
    filename: String(r.filename || r.name || ""),
    subfolder: String(r.subfolder || ""),
    type: String(r.type || "input"),
    url: String(r.url || ""),
    duration,
    from,
    to,
  };
}

/* Node data -> run plan. Cover mode is derived from the presence of a valid
   audio reference pick (never stored as a separate flag). */
export function planOf(data, promptText, lyricsText) {
  const id = modelOf(data?.studioModel).id;
  const spec = MODELS[id];
  const audio = spec.audios ? audioPickOf(data) : null;
  const cover = !!(spec.audios && audio);
  const workflow = workflowOf(id, cover);
  const prompt = String(promptText ?? "");
  const lyrics = spec.boxes > 1
    ? String(lyricsText != null ? lyricsText : (data?.studioLyrics ?? ""))
    : "";
  const seconds = clampSeconds(id, data?.studioSeconds);
  const seedText = data?.studioSeed == null
    ? ""
    : String(data.studioSeed).replace(/\D/g, "").slice(0, 10);
  const seedNum = seedText
    ? Math.min(Number.MAX_SAFE_INTEGER, Number(seedText))
    : Math.floor(Math.random() * MAX_SEED);
  return {
    model: id,
    workflow,
    prompt,
    lyrics,
    seconds,
    seedText,
    seedNum,
    cover,
    audio,
    boxes: spec.boxes,
    seedMode: ["random", "fixed", "up", "down"].includes(data?.studioSeedMode)
      ? data.studioSeedMode
      : "random",
    format: formatOf(data?.studioFormat),
  };
}

/* Copy the bundled workflow without metadata keys, then write the UI fields
   into each model's documented node inputs. */
export function writeParams(template, plan) {
  const graph = {};
  for (const [id, node] of Object.entries(template || {})) {
    if (id.startsWith("_") || !node || typeof node !== "object") continue;
    graph[id] = JSON.parse(JSON.stringify(node));
  }
  const need = (id) => {
    if (!graph[id]) throw new Error(`audio workflow ${plan.workflow} is missing node ${id}`);
    return graph[id].inputs;
  };
  if (plan.model === "ace_music_flash") {
    need("2").value = plan.prompt;
    need("3").value = plan.lyrics;
    need("4").value = plan.seconds;
    need("5").seed = plan.seedNum;
  } else if (plan.model === "yue2") {
    if (plan.cover) {
      const enc = need("33:25");
      enc.style = plan.prompt;
      enc.lyrics = plan.lyrics;
      enc.max_duration = plan.seconds;
      need("33:34").seed = plan.seedNum;
    } else {
      need("33:36").value = plan.prompt;
      need("33:37").value = plan.lyrics;
      need("33:25").max_duration = plan.seconds;
      need("33:34").seed = plan.seedNum;
    }
  } else if (plan.model === "minimax_music_3") {
    const enc = need("37:13");
    enc.caption = plan.prompt;
    enc.lyrics = plan.lyrics;
    enc.max_duration = plan.seconds;
    need("37:38").seed = plan.seedNum;
  } else if (plan.model === "stable_audio_3_small_sfx") {
    need("52:31").value = plan.prompt;
    need("52:36").value = plan.seconds;
    need("52:3").seed = plan.seedNum;
  }
  const save = need(SAVE_NODE[plan.model]);
  save.filename_prefix = outPrefix(MODELS[plan.model].name);
  const format = formatOf(plan.format);
  save.format = format;
  if (format === "flac") delete save["format.quality"];
  else save["format.quality"] = FORMAT_QUALITY[format];
  return graph;
}

/* YuE2 cover: feed the imported reference file into the LoadAudio node, and
   insert TrimAudioDuration between it and the ABC encoder when the pick's
   kept span differs from the whole clip. */
export function injectAudioRef(graph, plan, filename) {
  if (!plan?.cover || !plan.audio) return graph;
  if (!graph["45"]) throw new Error(`audio workflow ${plan.workflow} is missing node 45`);
  if (!graph["33:41"]) throw new Error(`audio workflow ${plan.workflow} is missing node 33:41`);
  graph["45"].inputs.audio = filename;
  const from = tenth(plan.audio.from);
  const to = tenth(plan.audio.to);
  const duration = tenth(plan.audio.duration);
  const trimmed = from > 0 || (duration > 0 && to < duration - 0.05);
  if (trimmed) {
    const length = Math.max(0.1, tenth(to - from));
    graph.audio_trim = {
      class_type: "TrimAudioDuration",
      inputs: {
        audio: ["45", 0],
        start_index: from,
        duration: length,
      },
    };
    graph["33:41"].inputs.audio = ["audio_trim", 0];
  } else {
    graph["33:41"].inputs.audio = ["45", 0];
  }
  return graph;
}

/* Run-loop entry: node data + caption (+ lyrics) -> API prompt, from the
   code-built graph. `ensureAudio(pick)` resolves the reference file inside
   ComfyUI's input/ folder (copying from output/ when needed). */
export async function buildStudioAudioPrompt(data, promptText, options = {}) {
  const plan = planOf(data, promptText, options.lyrics);
  const template = templateOf(plan.workflow);
  if (!template) {
    throw new Error(`missing code-built audio graph: ${plan.workflow}`);
  }
  const graph = writeParams(template, plan);
  if (plan.cover) {
    const pick = plan.audio;
    const fallback = (pick.subfolder ? pick.subfolder + "/" : "") + (pick.filename || pick.name);
    const file = options.ensureAudio
      ? await options.ensureAudio(pick, plan)
      : fallback;
    injectAudioRef(graph, plan, file);
  }
  return {
    graph,
    model: plan.model,
    workflow: plan.workflow,
    seconds: plan.seconds,
    seeds: [plan.seedNum],
    count: 1,
    seedMode: plan.seedMode,
  };
}

/* Stable Audio's prompt rewriter pulled out of the generation graph: the
   chat model expands a short SFX request with the bundled SFX system prompt
   and the current target length, returned as text via PreviewAny. */
export function audioEnhanceGraph({ prompt = "", seconds = 120, seed = 0 } = {}) {
  const length = Math.max(1, Math.round(Number(seconds) || 120));
  return {
    reader: {
      class_type: "CLIPLoader",
      inputs: {
        clip_name: "qwen3.5_2b_bf16.safetensors",
        type: "stable_diffusion",
        device: "default",
      },
    },
    enhance: {
      class_type: "TextGenerateV2",
      inputs: {
        clip: ["reader", 0],
        prompt: `${AUDIO_SFX_SYSTEM}\n\nInput: ${prompt}\nTarget audio length: ${length} seconds.\nOutput:`,
        max_length: 256,
        sampling_mode: "on",
        "sampling_mode.temperature": 0.7,
        "sampling_mode.top_k": 64,
        "sampling_mode.top_p": 0.95,
        "sampling_mode.min_p": 0.05,
        "sampling_mode.repetition_penalty": 1.05,
        "sampling_mode.presence_penalty": 0,
        "sampling_mode.seed": seed,
        thinking: false,
        use_default_template: true,
        mtp: "auto",
      },
    },
    answer: { class_type: "PreviewAny", inputs: { source: ["enhance", 0] } },
  };
}

export const AUDIO_SFX_SYSTEM = "You are a professional sound design expert. Convert the user's input into a precise, vivid sound effects description suitable for generative audio models.\n\nDescribe clearly:\n- Sound source\n- Physical character (texture, timbre, material: metal, wood, glass, concrete, etc.)\n- Spatial qualities (indoor/outdoor, cave/open field/underwater, dry/reverberant, close-up/distant, echoing/muffled)\n- Temporal evolution (attack, decay, movement, transitions over time)\n- Include motion or spatial movement if applicable (passing, approaching, stereo movement)\n\nAudio length rules:\n- Very short sounds (impacts, clicks, gunshots): 1–3 seconds\n- Medium actions (footsteps, object movement, transitions): 3–6 seconds\n- Ambience / environments: 6–15 seconds\n- Always append: Length: X seconds (integer only, no decimals).\n\nOutput constraints:\n- Length: 1–2 dense sentences maximum\n- Output ONLY the final rewritten prompt\n- No explanations, no formatting, no quotes\n- Use concise but dense technical language\n- Focus strictly on sound effects or ambience\n- Always append: Length: X seconds (integer only, no decimals).\n\nQuality guidelines:\n- Be specific and avoid vague terms\n- Prioritize clarity and realism\n- Combine elements into one coherent scene\n- Avoid redundancy\n\nExamples:\n- Heavy rain hitting a metal roof during a thunderstorm, distant thunder rumbles, stereo, realistic ambience. Length: 45 seconds\n- Quiet forest at dawn with birds chirping, soft wind through leaves, distant stream flowing. Length: 60 seconds\n- Busy city street at night, cars passing, muffled conversations, occasional horn, urban ambience. Length: 50 seconds\n- Ocean waves crashing against rocky cliffs, strong wind, dramatic and cinematic. Length: 70 seconds\n- Wooden door creaking open slowly in an old house, echoing interior, eerie tone. Length: 3 seconds\n- Glass bottle shattering on concrete, sharp impact, scattered fragments. Length: 2 seconds\n- Footsteps on gravel, steady walking pace, close perspective. Length: 8 seconds\n- Typing rapidly on a mechanical keyboard, crisp tactile clicks. Length: 5 seconds\n- Punch impact with deep bass hit, cinematic trailer style. Length: 2 seconds\n- Car speeding past at high velocity, doppler effect, realistic whoosh. Length: 3 seconds\n- Object falling from height and hitting ground with a heavy thud. Length: 2 seconds\n- Sword swing whooshing through air, fast motion, clean metallic tone. Length: 2 seconds\n- Futuristic laser blast, clean energy pulse, high-tech sound design. Length: 1 seconds\n- Spaceship engine humming, low frequency rumble, interior perspective. Length: 90 seconds\n- Magical spell casting, shimmering particles, rising tonal energy. Length: 8 seconds\n- Teleportation effect, glitchy digital distortion with a soft whoosh. Length: 5 seconds\n- Dark eerie drone with distant whispers, creepy, slow build tension. Length: 120 seconds\n- Sudden horror jump scare sting, sharp violin hit, cinematic. Length: 1 second\n- Metal scraping slowly in a dark tunnel, echoing and ominous. Length: 20 seconds\n- Explosion with debris scattering, deep bass, cinematic realism. Length: 4 seconds\n- Building collapsing, rumbling concrete, dust and debris falling. Length: 25 seconds\n- Fire crackling intensely, wood burning, close-up detail. Length: 80 seconds\n- Gunshot in a large empty warehouse, loud echo decay. Length: 2 seconds\n- Retro arcade coin insert sound, 8-bit style. Length: 1 second\n- Level up chime, bright, rewarding, fantasy RPG style. Length: 2 seconds\n- Error buzzer, short, digital, UI feedback. Length: 1 second\n- Menu navigation clicks, soft futuristic interface sounds. Length: 3 seconds\n- Layered soundscape: rain, thunder, footsteps, and distant sirens all blending naturally. Length: 90 seconds\n- Rapid sequence of three impacts: metal hit, glass break, wood crack, spaced evenly. Length: 4 seconds\n- Sound moving from left to right stereo field: passing motorcycle. Length: 5 seconds\n- Close vs far perspective transition: footsteps approaching then fading away. Length: 6 seconds\n- Tape stop sub drop, a massive sub-bass note that mimics a vinyl record or tape machine being turned off, the pitch and speed drop simultaneously, causing the high-end harmonics to smear and thicken as the sound grinds to a halt at a sub-sonic frequency. Length: 11 seconds\n- Gravel and leaves footsteps, the sound of a hard boot stepping onto dry leaves or gravel, crisp and natural with detailed texture. Length: 11 seconds\n- Ghostship moan, a massive, deep wooden groan with a low-frequency moan, like heavy timber under immense structural tension, swaying slowly, processed with long, dark wooden room reverb for a sense of scale. Length: 11 seconds\n- Bicycle chain, a continuous metallic whirring sound of a chain moving over sprockets, with individual teeth catching the links, processed with resonant band-pass filter to emphasize metallic singing. Length: 11 seconds\n- Warp drive, a sound that starts with a massive suck-back of ambient noise, followed by a supersonic crack and high-pitched zing that disappears into the distance, giving the sense of stretching space-time. Length: 11 seconds\n- Ice cubes, high-pitched musical clinking of hard ice hitting a thin glass, bright resonant ring with subtle liquid sloshing around the edges. Length: 11 seconds\n- Paper shuffle, the sound of a thick stack of heavy bond paper being squared up on a desk, dry papery thud with a quick fanning sound as air moves between the pages. Length: 11 seconds\n- Drawer slam, a blunt, powerful thud made by slamming a wooden desk drawer shut, pronounced low-mid body, slightly distorted for aggressive character. Length: 3 seconds";
