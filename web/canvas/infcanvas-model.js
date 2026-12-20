/* Canvas document model (batch 6): node type schema, draft/tab persistence
   and every document/tab command. Extracted from infcanvas-core.js. Host
   helpers (toast/dialogs/storage/state/flow/backend) are injected explicitly;
   all symbols are returned so core can rebind them without changing callers. */
import { DEFAULT_MODEL as STUDIO_DEFAULT_MODEL } from "./studio-image.js";
import {
  DEFAULT_MODEL as STUDIO_VIDEO_DEFAULT_MODEL,
  DEFAULT_DMAD_VARIANT_ID as STUDIO_VIDEO_DMAD_DEFAULT_VARIANT,
  dmadVariantIdOf as studioVideoDmadVariantIdOf,
  DEFAULT_REF_IMAGE_SIZE as STUDIO_VIDEO_REF_IMAGE_SIZE_DEFAULT,
  refImageSizeOf as studioVideoRefImageSizeOf,
} from "./studio-video.js";
import {
  DEFAULT_MODEL as STUDIO_VIDEO_EXTEND_DEFAULT_MODEL,
  ADD_DEFAULT as STUDIO_VIDEO_EXTEND_ADD_DEFAULT,
  clampAdd as studioVideoExtendClampAdd,
  dmadVariantIdOf as studioVideoExtendDmadVariantIdOf,
} from "./studio-video-extend.js";
import {
  DEFAULT_MODEL as STUDIO_IMAGE_EXTEND_DEFAULT_MODEL,
  DEFAULT_SHAPE as STUDIO_IMAGE_EXTEND_DEFAULT_SHAPE,
  clampCount as studioImageExtendClampCount,
  normalizePads as studioImageExtendNormalizePads,
  shapeNowOf as studioImageExtendShapeNow,
  sizeNowOf as studioImageExtendSizeNow,
} from "./studio-image-extend.js";
import { DEFAULT_MODEL as STUDIO_REMOVE_BACKGROUND_DEFAULT_MODEL } from "./studio-remove-background.js";
import {
  DEFAULT_MODEL as STUDIO_IMAGE_UPSCALE_DEFAULT_MODEL,
  DEFAULT_VARIANT as STUDIO_IMAGE_UPSCALE_DEFAULT_VARIANT,
  DEFAULT_SCALE as STUDIO_IMAGE_UPSCALE_DEFAULT_SCALE,
  DEFAULT_COLOR_METHOD as STUDIO_IMAGE_UPSCALE_DEFAULT_COLOR,
  variantIdOf as studioImageUpscaleVariantIdOf,
  scaleOf as studioImageUpscaleScaleOf,
  colorMethodOf as studioImageUpscaleColorMethodOf,
} from "./studio-image-upscale.js";
import {
  DEFAULT_MODEL as STUDIO_VIDEO_UPSCALE_DEFAULT_MODEL,
  DEFAULT_VARIANT as STUDIO_VIDEO_UPSCALE_DEFAULT_VARIANT,
  DEFAULT_SCALE as STUDIO_VIDEO_UPSCALE_DEFAULT_SCALE,
  DEFAULT_COLOR_METHOD as STUDIO_VIDEO_UPSCALE_DEFAULT_COLOR,
  variantIdForScale as studioVideoUpscaleVariantIdForScale,
  scaleOf as studioVideoUpscaleScaleOf,
  colorMethodOf as studioVideoUpscaleColorMethodOf,
} from "./studio-video-upscale.js";
import {
  DEFAULT_MODEL as STUDIO_VIDEO_INTERPOLATE_DEFAULT_MODEL,
  DEFAULT_SCALE as STUDIO_VIDEO_INTERPOLATE_DEFAULT_SCALE,
  DEFAULT_VARIANT as STUDIO_VIDEO_INTERPOLATE_DEFAULT_VARIANT,
  variantIdOf as studioVideoInterpolateVariantIdOf,
  scaleOf as studioVideoInterpolateScaleOf,
} from "./studio-video-interpolate.js";
import {
  DEFAULT_MODEL as STUDIO_AUDIO_DEFAULT_MODEL,
  DEFAULT_FORMAT as STUDIO_AUDIO_DEFAULT_FORMAT,
  clampSeconds as studioAudioClampSeconds,
  formatOf as studioAudioFormatOf,
  specOf as studioAudioSpecOf,
} from "./studio-audio.js";
import {
  DEFAULT_MODEL as STUDIO_TEXT_DEFAULT_MODEL,
  clampMaxLength as studioTextClampMaxLength,
  specOf as studioTextSpecOf,
} from "./studio-text.js";

export function createModel({ NS, tr, API, refreshViewUrl, renewDocGalleryUrls, backend, uid, readTextFile, toast, confirmDialog, promptDialog, state, TABS_KEY, DRAFT_KEY, META_KEY, storageRead, storageWrite, storageRemove, flow, activeDoc, autoSaveEnabled, autoSaveDelay }) {
const SPECS = [
  /* Studio image node: generation composer — model table + code-built API
     graph (see studio-image.js), mirroring the native Image and Video Studio
     app instead of importing a workflow JSON. `studio: true` survives
     save/load on data. */
  { type: "infcanvas/studio_image", role: "media", kind: "image", studio: true, studioKind: "image", title: "core.studioImage", desc: "core.studioImageHint", icon: "pi pi-sparkles", workflow: "", size: [480, 270] },
  /* Studio video node: the same native composer and code-built graph,
     driven by studio-video.js (open-video model list and sampling graphs). */
  { type: "infcanvas/studio_video", role: "media", kind: "video", studio: true, studioKind: "video", title: "core.studioVideo", desc: "core.studioVideoHint", icon: "pi pi-video", workflow: "", size: [480, 270] },
  /* Studio video-extend node: the official Extend Video app (local MiniMax H3
     + Pika H3 Flex), driven by studio-video-extend.js. One wired clip is
     trimmed on its timeline and continued by `studioSeconds` new seconds. */
  { type: "infcanvas/studio_video_extend", role: "media", kind: "video", studio: true, studioKind: "video_extend", extension: true, title: "core.studioVideoExtend", desc: "core.studioVideoExtendHint", icon: "pi pi-step-forward", workflow: "", size: [480, 270] },
  /* Studio image-extend node: the official Extend the Picture app (local Qwen
     Image 2.1 + MiniMax H3 Image with their outpaint LoRAs), driven by
     studio-image-extend.js. One wired picture is outpainted inside a
     `studioExtendPads` frame on a `studioExtendShape` canvas. */
  { type: "infcanvas/studio_image_extend", role: "media", kind: "image", studio: true, studioKind: "image_extend", extension: true, title: "core.studioImageExtend", desc: "core.studioImageExtendHint", icon: "pi pi-images", workflow: "", size: [480, 270] },
  /* Studio remove-background node: six official matting templates folded
     into one composer driven by studio-remove-background.js. One wired
     picture goes in, a transparent PNG comes out. */
  { type: "infcanvas/studio_remove_background", role: "media", kind: "image", studio: true, studioKind: "remove_background", extension: true, title: "core.studioRemoveBackground", desc: "core.studioRemoveBackgroundHint", icon: "pi pi-eraser", workflow: "", size: [480, 270] },
  /* Studio image-upscale node: the two official SeedVR2 single-image
     upscale templates (3B / 7B Int8) folded into one composer driven by
     studio-image-upscale.js. One wired picture goes in, a 2x / 4x PNG
     comes out; the model size is a 3B / 7B switch on the node. */
  { type: "infcanvas/studio_image_upscale", role: "media", kind: "image", studio: true, studioKind: "image_upscale", extension: true, title: "core.studioImageUpscale", desc: "core.studioImageUpscaleHint", icon: "pi pi-window-maximize", workflow: "", size: [480, 270] },
  /* Studio video-upscale node: the three official video-upscale templates
     (SeedVR2 3B video + RelayVSR x2 / x4) folded into one composer driven
     by studio-video-upscale.js. One wired clip goes in, a scaled video
     with the source fps / bit depth / audio comes out. */
  { type: "infcanvas/studio_video_upscale", role: "media", kind: "video", studio: true, studioKind: "video_upscale", extension: true, title: "core.studioVideoUpscale", desc: "core.studioVideoUpscaleHint", icon: "pi pi-window-maximize", workflow: "", size: [480, 270] },
  /* Studio video-interpolate node: the six official frame-interpolation
     templates (FILM Net + RIFE v4.25 / heavy / lite / v4.26 / heavy)
     folded into one composer driven by studio-video-interpolate.js.
     One wired clip goes in, a frame-multiplied video with its audio
     comes out. */
  { type: "infcanvas/studio_video_interpolate", role: "media", kind: "video", studio: true, studioKind: "video_interpolate", extension: true, title: "core.studioVideoInterpolate", desc: "core.studioVideoInterpolateHint", icon: "pi pi-fast-forward", workflow: "", size: [480, 270] },
  /* Studio audio node: music / SFX composer driven by studio-audio.js
     (caption + lyrics / duration / seed, optional YuE2 cover reference). */
  { type: "infcanvas/studio_audio", role: "media", kind: "audio", studio: true, studioKind: "audio", title: "core.studioAudio", desc: "core.studioAudioHint", icon: "pi pi-volume-up", workflow: "", size: [480, 270] },
  /* Studio text node: open-weight LLM composer driven by studio-text.js
     (prompt, max length, thinking, seed and wired image / video / audio
     references; code-built TextGenerateV2 graph, no workflow JSON). */
  { type: "infcanvas/studio_text", role: "media", kind: "text", studio: true, studioKind: "text", title: "core.studioText", desc: "core.studioTextHint", icon: "pi pi-align-left", workflow: "", size: [480, 270] },
  /* Material nodes (asset-only): hold a single file / text and expose ONLY
     an output port — no composer panel, no input handle. Dropped, imported
     and pasted files/text land here; wire them into a Studio generator. */
  { type: "infcanvas/material_image", role: "media", kind: "image", assetOnly: true, title: "core.imageAsset", desc: "core.imageAssetHint", icon: "pi pi-image", size: [480, 270] },
  { type: "infcanvas/material_video", role: "media", kind: "video", assetOnly: true, title: "core.videoAsset", desc: "core.videoAssetHint", icon: "pi pi-video", size: [480, 270] },
  { type: "infcanvas/material_audio", role: "media", kind: "audio", assetOnly: true, title: "core.audioAsset", desc: "core.audioAssetHint", icon: "pi pi-volume-up", size: [480, 270] },
  { type: "infcanvas/material_text", role: "text", kind: "text", assetOnly: true, title: "core.textAsset", desc: "core.textAssetHint", icon: "pi pi-align-left", size: [480, 270] },
  /* LoRA stack: a pure configuration node. It is wired INTO a generator as a
     MODEL modifier — never carries media, never produces an output file. Its
     loras ride along in data.loras and are injected into the graph at run
     time (LoraLoaderModelOnly chain on the MODEL input). */
  { type: "infcanvas/lora_stack", role: "lora", kind: "lora", extension: true, title: "core.loraStack", desc: "core.loraStackHint", icon: "pi pi-sliders-h", size: [480, 360] },
];
const TYPE_BY_KIND = {
  image: "infcanvas/material_image",
  video: "infcanvas/material_video",
  audio: "infcanvas/material_audio",
  text: "infcanvas/material_text",
  lora: "infcanvas/lora_stack",
};
const SPEC_BY_TYPE = Object.fromEntries(SPECS.map((spec) => [spec.type, spec]));
const specOf = (type) => SPEC_BY_TYPE[type] || null;
NS.SPECS = SPECS;
NS.TYPE_BY_KIND = TYPE_BY_KIND;

const SLOT_IDS = ["image", "video", "audio", "text"];

/* Persist the tab list + each doc's meta. Called after every tab operation
   (new/open/close/switch/save/rename) so a refresh can rebuild the exact set. */
function persistTabs() {
  storageWrite(TABS_KEY, {
    ids: state.docs.map((doc) => doc.id),
    activeIndex: Math.max(0, state.docs.findIndex((doc) => doc.id === state.activeId)),
  });
  for (const doc of state.docs) {
    storageWrite(META_KEY(doc.id), { id: doc.id, name: doc.name, saved: !!doc.saved, dirty: !!doc.dirty });
  }
}

/* Write a doc's current graph to its draft slot. Source of truth for unsaved
   canvases; for saved ones it is just a mirror used until the next disk save.
   ComfyUI persistActiveWorkflowDraft removes the draft of a clean persisted
   workflow instead of keeping a redundant copy. */
function writeDraft(doc) {
  if (!doc) return;
  if (doc.saved && !doc.dirty) {
    storageRemove(DRAFT_KEY(doc.id));
    return;
  }
  storageWrite(DRAFT_KEY(doc.id), {
    version: 2,
    nodes: doc.nodes || [],
    edges: doc.edges || [],
    groups: doc.groups || [],
    viewport: doc.viewport || null,
  });
}
function readDraft(id) { return storageRead(DRAFT_KEY(id)); }

/* Restore-time comparison between a saved workflow's draft and the file on
   disk: only carry the draft forward as a modified workflow when it actually
   differs from the saved baseline (native graphEqual baseline check). */
function sameCanvasGraph(a, b) {
  if (!a || !b) return false;
  const pick = (data) => JSON.stringify({
    nodes: data.nodes || [],
    edges: data.edges || [],
    groups: data.groups || [],
    viewport: normalizeViewport(data.viewport),
  });
  return pick(a) === pick(b);
}
function clearDraft(id) { storageRemove(DRAFT_KEY(id)); storageRemove(META_KEY(id)); }

/* ------------------------- document <-> nodes ------------------------- */

function newNodeId() { return "n_" + uid().slice(3); }

function nodeFromSpec(spec, position, asset = null) {
  const data = {
    role: spec.role, kind: spec.kind,
    title: spec.title,
    asset: asset || null,
    text: "", prompt: "", negative: "",
    /* Audio generator: second text area (歌词 / 朗读文本), the mode tab, the
       mapping of the two areas onto the workflow's exposed text fields, and
       every value the user set on an API-exposed widget. */
    lyrics: "", audioMode: "", audioMap: {}, apiValues: {},
    /* LoRA stack entries: [{ name, strength, enabled }]. `name` is one of the
       lora_name values from /object_info/LoraLoaderModelOnly. Only enabled
       entries with a name are injected into the generated workflow. */
    loras: [],
    seed: 0, steps: 20, width: 512, height: 512,
    workflow: spec.workflow || "",
    status: "idle", error: "", result: null,
    size: spec.size.slice(),
    ...(spec.assetOnly ? { assetOnly: true, materialSkinV2: true, ...(spec.kind === "audio" ? { audioWaveV1: true } : {}) } : {}),
  };
  if (asset) {
    data.kind = asset.kind || data.kind;
    if (asset.text) data.text = asset.text;
    /* Title stays the plain medium name ("图像"): the generator and the
       material node are the same thing, so the name must not advertise which
       state the node happens to be in. */
  }
  if (spec.studio) {
    /* Studio composer state (see studio-image.js): the native app's
       image plan fields, kept on the node so the graph is reproducible. */
    const extend = spec.studioKind === "video_extend";
    const imageExtend = spec.studioKind === "image_extend";
    const removeBackground = spec.studioKind === "remove_background";
    const imageUpscale = spec.studioKind === "image_upscale";
    const videoUpscale = spec.studioKind === "video_upscale";
    const videoInterpolate = spec.studioKind === "video_interpolate";
    /* 模型管理里按节点分组选定的默认模型（InfCanvas.Models.Default），
       未设置时退回各节点模块内置的 DEFAULT_MODEL。 */
    const defaultModel = (() => {
      const defaults = NS?.prefs?.get?.("InfCanvas.Models.Default", {}) || {};
      const picked = defaults && typeof defaults === "object"
        ? defaults[spec.studioKind || "image"] : "";
      if (typeof picked === "string" && picked) return picked;
      if (extend) return STUDIO_VIDEO_EXTEND_DEFAULT_MODEL;
      if (imageExtend) return STUDIO_IMAGE_EXTEND_DEFAULT_MODEL;
      if (removeBackground) return STUDIO_REMOVE_BACKGROUND_DEFAULT_MODEL;
      if (imageUpscale) return STUDIO_IMAGE_UPSCALE_DEFAULT_MODEL;
      if (videoUpscale) return STUDIO_VIDEO_UPSCALE_DEFAULT_MODEL;
      if (videoInterpolate) return STUDIO_VIDEO_INTERPOLATE_DEFAULT_MODEL;
      if (spec.studioKind === "video") return STUDIO_VIDEO_DEFAULT_MODEL;
      if (spec.studioKind === "audio") return STUDIO_AUDIO_DEFAULT_MODEL;
      if (spec.studioKind === "text") return STUDIO_TEXT_DEFAULT_MODEL;
      return STUDIO_DEFAULT_MODEL;
    })();
    Object.assign(data, {
      studio: true,
      studioKind: spec.studioKind || "image",
      studioModel: defaultModel,
      studioRatio: extend || spec.studioKind === "video" ? "16:9" : (imageExtend || removeBackground || imageUpscale || videoUpscale || videoInterpolate ? "" : "1:1"),
      studioSize: "",
      studioCount: 1,
      studioSeconds: extend
        ? STUDIO_VIDEO_EXTEND_ADD_DEFAULT
        : (spec.studioKind === "video"
            ? 5
            : (spec.studioKind === "audio" ? studioAudioSpecOf(STUDIO_AUDIO_DEFAULT_MODEL).defaultSeconds : 1)),
      studioLyrics: "",
      studioFormat: spec.studioKind === "audio" ? STUDIO_AUDIO_DEFAULT_FORMAT : "",
      studioSeed: "",
      studioSeedMode: "random",
      studioTurbo: null,
      studioUpscaleVariant: STUDIO_VIDEO_DMAD_DEFAULT_VARIANT,
      studioRefImageSize: STUDIO_VIDEO_REF_IMAGE_SIZE_DEFAULT,
      studioCleanup: false,
      /* MOSS Image only: base/SFT weights + manual SLG (edit is SFT-only). */
      studioMossBase: false,
      studioMossSlg: false,
      studioRefs: [],
      ...(extend
        ? {
            studioExtendOut: "join",
            studioExtendSound: true,
            studioSampler: "",
            studioScheduler: "",
            studioSteps: 0,
          }
        : {}),
      ...(imageExtend
        ? {
            studioExtendShape: STUDIO_IMAGE_EXTEND_DEFAULT_SHAPE,
            studioExtendPads: null,
            studioSampler: "",
            studioScheduler: "",
            studioSteps: 0,
          }
        : {}),
      ...(removeBackground
        ? {
            studioSampler: "",
            studioScheduler: "",
            studioSteps: 0,
            /* RMBG 3.0: subject_note, KSampler cfg and AdjustBrightness
               ("alpha_brightness") factor (0 = recipe). */
            studioRmbg3Note: "",
            studioCfg: 0,
            studioBrightness: 0,
          }
        : {}),
      ...(imageUpscale
        ? {
            studioUpscaleVariant: STUDIO_IMAGE_UPSCALE_DEFAULT_VARIANT,
            studioScale: STUDIO_IMAGE_UPSCALE_DEFAULT_SCALE,
            studioColorCorrection: STUDIO_IMAGE_UPSCALE_DEFAULT_COLOR,
          }
        : {}),
      ...(videoUpscale
        ? {
            studioUpscaleVariant: STUDIO_VIDEO_UPSCALE_DEFAULT_VARIANT,
            studioScale: STUDIO_VIDEO_UPSCALE_DEFAULT_SCALE,
            studioColorCorrection: STUDIO_VIDEO_UPSCALE_DEFAULT_COLOR,
            studioSplitLatent: false,
          }
        : {}),
      ...(videoInterpolate
        ? {
            studioUpscaleVariant: STUDIO_VIDEO_INTERPOLATE_DEFAULT_VARIANT,
            studioScale: STUDIO_VIDEO_INTERPOLATE_DEFAULT_SCALE,
            studioFpsMultiplier: true,
          }
        : {}),
      ...(spec.studioKind === "text"
        ? {
            studioMaxLength: studioTextSpecOf(STUDIO_TEXT_DEFAULT_MODEL).defaultMaxLength,
            studioThinking: false,
          }
        : {}),
    });
    /* Global per-model default overrides (Settings → Model Manager). Only
       size/ratio/seconds are written here as explicit node data; sampling
       params stay at 0/"" so tuneOf() re-applies its override on every render.
       A fresh node has no hand-set value, so the override is the new default. */
    const kind = spec.studioKind || "image";
    const override = (param) => NS?.prefs?.modelParamOverride?.(kind, defaultModel, param);
    const defSize = override("size");
    if (typeof defSize === "string" && defSize) data.studioSize = defSize;
    const defRatio = override("ratio");
    if (typeof defRatio === "string" && defRatio) data.studioRatio = defRatio;
    const defSeconds = override("seconds");
    const secs = Number(defSeconds);
    if (Number.isFinite(secs) && secs > 0) data.studioSeconds = secs;
  }
  return { id: newNodeId(), type: "ic", position: { x: position[0], y: position[1] }, data };
}

function normalizeViewport(viewport) {
  if (!viewport) return null;
  return {
    x: Number(viewport.x) || 0,
    y: Number(viewport.y) || 0,
    zoom: Number(viewport.zoom) || 1,
  };
}

function normalizeNodeData(data) {
  if (!data) return;
  /* Old canvases store preview URLs without the user segment: recompute for the current
     account on load, or a same-named file in global input/output would show instead. */
  refreshViewUrl(data.asset);
  refreshViewUrl(data.result);
  /* Recovery for nodes saved while nodeFromSpec omitted role/kind: without a
     role every node degrades to an empty material card (no input handle, no
     composer, no drag-in menu). Re-derive both from the surviving signals. */
  if (!data.role || !data.kind) {
    const knownKind = data.kind || data.asset?.kind || data.result?.kind || "";
    const inferred = data.studioKind
      ? (data.studioKind === "text" ? "infcanvas/studio_text"
          : (data.studioKind === "video_extend" ? "infcanvas/studio_video_extend"
              : (data.studioKind === "image_extend" ? "infcanvas/studio_image_extend"
                  : (data.studioKind === "remove_background" ? "infcanvas/studio_remove_background"
                      : (data.studioKind === "image_upscale" ? "infcanvas/studio_image_upscale"
                          : (data.studioKind === "video_upscale" ? "infcanvas/studio_video_upscale"
                              : (data.studioKind === "video_interpolate" ? "infcanvas/studio_video_interpolate"
                              : (data.studioKind === "video" ? "infcanvas/studio_video"
                                  : (data.studioKind === "audio" ? "infcanvas/studio_audio" : "infcanvas/studio_image")))))))))
      : (TYPE_BY_KIND[knownKind] || "infcanvas/material_image");
    const spec = SPEC_BY_TYPE[inferred];
    if (spec) {
      if (!data.role) data.role = spec.role;
      if (!data.kind) data.kind = spec.kind;
    }
  }
  if (data.role === "media" || data.role === "text") {
    /* One-time upgrade from legacy-sized material cards to the unified
       480x270 default. Later manual resizes are preserved by the marker. */
    if (data.assetOnly && !data.materialSkinV2) {
      data.size = [480, 270];
      data.materialSkinV2 = true;
    }
    /* Material audio uses the unified 480x270 default; the static
       waveform still sits above the native controls. */
    if (data.assetOnly && data.kind === "audio" && !data.audioWaveV1) {
      data.size = [480, 270];
      data.audioWaveV1 = true;
    }
    /* Studio nodes keep their own spec so reloaded canvases reopen with the
       right composer and model list. */
    const studioKind = data.studioKind === "video_extend"
      ? "video_extend"
      : (data.studioKind === "image_extend"
          ? "image_extend"
          : (data.studioKind === "remove_background"
              ? "remove_background"
              : (data.studioKind === "image_upscale"
                  ? "image_upscale"
                  : (data.studioKind === "video_upscale"
                      ? "video_upscale"
                      : (data.studioKind === "video_interpolate"
                          ? "video_interpolate"
                          : (data.studioKind === "video"
                          ? "video"
                          : (data.studioKind === "audio"
                              ? "audio" : (data.studioKind === "text" ? "text" : "image"))))))));
    const studioSpecType = studioKind === "video_extend"
      ? "infcanvas/studio_video_extend"
      : (studioKind === "image_extend"
          ? "infcanvas/studio_image_extend"
          : (studioKind === "remove_background"
              ? "infcanvas/studio_remove_background"
              : (studioKind === "image_upscale"
                  ? "infcanvas/studio_image_upscale"
                  : (studioKind === "video_upscale"
                      ? "infcanvas/studio_video_upscale"
                      : (studioKind === "video_interpolate"
                          ? "infcanvas/studio_video_interpolate"
                          : (studioKind === "video"
                          ? "infcanvas/studio_video"
                          : (studioKind === "audio"
                              ? "infcanvas/studio_audio"
                              : (studioKind === "text" ? "infcanvas/studio_text" : "infcanvas/studio_image"))))))));
    const spec = data.studio
      ? SPEC_BY_TYPE[studioSpecType]
      : SPEC_BY_TYPE[TYPE_BY_KIND[data.kind || "image"]];
    if (data.studio) {
      const extend = studioKind === "video_extend";
      const imageExtend = studioKind === "image_extend";
      const removeBackground = studioKind === "remove_background";
      const imageUpscale = studioKind === "image_upscale";
      const videoUpscale = studioKind === "video_upscale";
      const videoInterpolate = studioKind === "video_interpolate";
      const studioModel = typeof data.studioModel === "string" && data.studioModel
        ? data.studioModel
        : (extend
            ? STUDIO_VIDEO_EXTEND_DEFAULT_MODEL
            : (imageExtend
                ? STUDIO_IMAGE_EXTEND_DEFAULT_MODEL
                : (removeBackground
                    ? STUDIO_REMOVE_BACKGROUND_DEFAULT_MODEL
                    : (imageUpscale
                        ? STUDIO_IMAGE_UPSCALE_DEFAULT_MODEL
                        : (videoUpscale
                            ? STUDIO_VIDEO_UPSCALE_DEFAULT_MODEL
                            : (videoInterpolate
                                ? STUDIO_VIDEO_INTERPOLATE_DEFAULT_MODEL
                                : (studioKind === "video"
                                ? STUDIO_VIDEO_DEFAULT_MODEL
                                : (studioKind === "audio"
                                    ? STUDIO_AUDIO_DEFAULT_MODEL
                                    : (studioKind === "text" ? STUDIO_TEXT_DEFAULT_MODEL : STUDIO_DEFAULT_MODEL)))))))));
      Object.assign(data, {
        studio: true,
        studioKind,
        studioModel,
        studioRatio: typeof data.studioRatio === "string" && data.studioRatio
          ? data.studioRatio : (imageExtend || removeBackground || imageUpscale || videoUpscale || videoInterpolate ? "" : (studioKind === "video" || extend ? "16:9" : "1:1")),
        studioSize: typeof data.studioSize === "string" ? data.studioSize : "",
        studioCount: imageExtend ? studioImageExtendClampCount(data.studioCount) : 1,
        studioSeconds: extend
          ? studioVideoExtendClampAdd(studioModel, data.studioSeconds)
          : (studioKind === "audio"
              ? studioAudioClampSeconds(studioModel, data.studioSeconds)
              : (studioKind === "text" ? 1 : Math.max(1, Math.min(20, Number(data.studioSeconds) || 5)))),
        studioLyrics: typeof data.studioLyrics === "string" ? data.studioLyrics : "",
        studioFormat: studioKind === "audio" ? studioAudioFormatOf(data.studioFormat) : undefined,
        studioMaxLength: studioKind === "text"
          ? studioTextClampMaxLength(studioModel, data.studioMaxLength)
          : undefined,
        studioThinking: studioKind === "text" ? !!data.studioThinking : undefined,
        studioSeed: data.studioSeed == null ? "" : String(data.studioSeed),
        studioSeedMode: ["random", "fixed", "up", "down"].includes(data.studioSeedMode)
          ? data.studioSeedMode : "random",
        studioTurbo: data.studioTurbo == null ? null : !!data.studioTurbo,
        studioUpscaleVariant: studioKind === "video"
          ? studioVideoDmadVariantIdOf(data.studioModel, data.studioUpscaleVariant)
          : (studioKind === "video_extend"
              ? studioVideoExtendDmadVariantIdOf(data.studioModel, data.studioUpscaleVariant)
              : data.studioUpscaleVariant),
        studioRefImageSize: studioKind === "video"
          ? studioVideoRefImageSizeOf(data.studioRefImageSize) : data.studioRefImageSize,
        studioCleanup: !!data.studioCleanup,
        studioMossBase: !!data.studioMossBase,
        studioMossSlg: !!data.studioMossSlg,
        studioRefs: Array.isArray(data.studioRefs) ? data.studioRefs : [],
      });
      if (extend) {
        data.studioExtendOut = data.studioExtendOut === "new" ? "new" : "join";
        data.studioExtendSound = data.studioExtendSound !== false;
        data.studioSampler = typeof data.studioSampler === "string" ? data.studioSampler : "";
        data.studioScheduler = typeof data.studioScheduler === "string" ? data.studioScheduler : "";
        data.studioSteps = Math.max(0, Math.min(100, Math.round(Number(data.studioSteps) || 0)));
      }
      if (imageExtend) {
        data.studioSize = studioImageExtendSizeNow(studioModel, data.studioSize);
        data.studioExtendShape = studioImageExtendShapeNow(data.studioExtendShape);
        const pic = Array.isArray(data.studioRefs)
          ? data.studioRefs.find((r) => r && r.w > 0 && r.h > 0 && r.kind !== "video" && r.kind !== "audio")
          : null;
        data.studioExtendPads = pic
          ? studioImageExtendNormalizePads(Number(pic.w), Number(pic.h), data.studioExtendPads)
          : null;
        data.studioSampler = typeof data.studioSampler === "string" ? data.studioSampler : "";
        data.studioScheduler = typeof data.studioScheduler === "string" ? data.studioScheduler : "";
        data.studioSteps = Math.max(0, Math.min(100, Math.round(Number(data.studioSteps) || 0)));
      }
      if (removeBackground) {
        data.studioSize = "";
        data.studioSampler = typeof data.studioSampler === "string" ? data.studioSampler : "";
        data.studioScheduler = typeof data.studioScheduler === "string" ? data.studioScheduler : "";
        data.studioSteps = Math.max(0, Math.min(100, Math.round(Number(data.studioSteps) || 0)));
        data.studioRmbg3Note = typeof data.studioRmbg3Note === "string" ? data.studioRmbg3Note : "";
        data.studioCfg = Number.isFinite(Number(data.studioCfg)) && Number(data.studioCfg) > 0 ? Number(data.studioCfg) : 0;
        data.studioBrightness = Number.isFinite(Number(data.studioBrightness)) && Number(data.studioBrightness) > 0
          ? Math.min(2, Number(data.studioBrightness)) : 0;
      }
      if (imageUpscale) {
        data.studioSize = "";
        data.studioUpscaleVariant = studioImageUpscaleVariantIdOf(data.studioUpscaleVariant);
        data.studioScale = studioImageUpscaleScaleOf(data.studioScale);
        data.studioColorCorrection = studioImageUpscaleColorMethodOf(data.studioColorCorrection);
      }
      if (videoUpscale) {
        data.studioSize = "";
        data.studioScale = studioVideoUpscaleScaleOf(studioModel, data.studioScale);
        data.studioUpscaleVariant = studioVideoUpscaleVariantIdForScale(studioModel, data.studioScale);
        data.studioColorCorrection = studioVideoUpscaleColorMethodOf(data.studioColorCorrection);
        data.studioSplitLatent = data.studioSplitLatent === true;
      }
      if (videoInterpolate) {
        data.studioSize = "";
        data.studioUpscaleVariant = studioVideoInterpolateVariantIdOf(studioModel, data.studioUpscaleVariant);
        data.studioScale = studioVideoInterpolateScaleOf(data.studioScale);
        data.studioFpsMultiplier = data.studioFpsMultiplier !== false;
      }
      /* One-time upgrade: all three text models now ship 4096. Nodes that
         still hold an old shipped default follow the new one; hand-set values
         are left alone once the marker is written. */
      if (studioKind === "text" && !data.textMax4096V1) {
        if ([2048, 512, 256].indexOf(data.studioMaxLength) >= 0) data.studioMaxLength = 4096;
        data.textMax4096V1 = true;
      }
    }
    if (spec) {
      /* Titles are user-editable, so a saved name must survive a reload. Only
         the OLD auto-composed label ("图像 · a.png") is rewritten: a material
         node is named after its file, a generator after its medium. */
      const title = typeof data.title === "string" ? data.title.trim() : "";
      const legacyLabel = title.indexOf(spec.title + " · ") === 0;
      if (!title || legacyLabel) {
        data.title = data.asset
          ? (data.asset.name || data.asset.filename || spec.title)
          : spec.title;
      }
    }
  }
}

/* Legacy node retirement: the workflow-driven generators (omni universal_gen
   and the earlier image/video/audio/text_gen) were removed from SPECS. Old
   canvases may still carry them — drop on load, together with edges and
   group memberships that referenced a dropped node. */
function isLegacyNodeData(node) {
  const d = node && node.data;
  if (!d) return false;
  if (d.kind === "omni") return true;
  /* Generator shape: a media node that is neither a Studio composer nor a
     material card (assetOnly / dropped asset). Covers omni and every earlier
     generator kind regardless of its type string. */
  if (d.role === "media" && !d.studio && !d.assetOnly && !d.asset) return true;
  /* Legacy text generator: role "text" without the material-card flag
     (current text nodes are always assetOnly materials). */
  if (d.role === "text" && !d.assetOnly) return true;
  return false;
}

function hydrate(doc, data) {
  if (!data || !Array.isArray(data.nodes)) return;
  const nodes = data.nodes.filter((node) => !isLegacyNodeData(node));
  const ids = new Set(nodes.map((node) => node && node.id));
  doc.nodes = nodes;
  doc.edges = (Array.isArray(data.edges) ? data.edges : [])
    .filter((edge) => edge && ids.has(edge.source) && ids.has(edge.target));
  doc.groups = Array.isArray(data.groups) ? data.groups : [];
  for (const group of doc.groups) {
    if (group && Array.isArray(group.nodes)) {
      group.nodes = group.nodes.filter((id) => ids.has(id));
    }
  }
  for (const node of doc.nodes) normalizeNodeData(node?.data);
  doc.viewport = normalizeViewport(data.viewport);
  /* Revision this tab read from disk. Browser saves pass it as baseSavedAt so
     the backend can reject a write if another tab saved a newer copy first. */
  doc._savedAt = typeof data.savedAt === "string" ? data.savedAt : "";
}

/* Mirrors workflowStore.getUnconflictedPath(). */
/* New-document default name follows the active language. */
const baseName = () => tr("core.unsavedCanvasName");

function unconflictedName(base = baseName()) {
  const taken = new Set(state.docs.map((doc) => doc.name));
  let name = base;
  let counter = 2;
  while (taken.has(name)) {
    name = `${base} (${counter})`;
    counter += 1;
  }
  return name;
}

function createDoc(name = null, data = null, id = null) {
  const doc = {
    id: id || uid(), name: name || unconflictedName(), saved: !!name, dirty: false,
    nodes: [], edges: [], groups: [], viewport: null,
  };
  hydrate(doc, data);
  return doc;
}

/* ---- autosave lifecycle ------------------------------------------------
   One pending timer at a time, owned by exactly one doc (state.autosaveDocId).
   Each doc carries a generation counter: markDirty bumps it and the timer
   captures the value; any later edit, close, or explicit save invalidates that
   captured value, so a stale callback can never write an abandoned doc back. */
function cancelAutosave(docId = null) {
  if (state.autosaveTimer == null) return;
  if (docId && state.autosaveDocId !== docId) return;
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = null;
  state.autosaveDocId = null;
}

/* Arm the Auto Save timer for one persisted workflow (native
   useWorkflowAutoSave.scheduleAutoSave). The generation captured here doubles
   as the doc revision: any later edit bumps it and invalidates this timer. */
function scheduleAutoSave(target, revision = null) {
  if (!target || !target.saved || !autoSaveEnabled()) return;
  /* Re-arming for a revision that is already pending must NOT bump the
     revision, otherwise overlapping saves would invalidate each other and
     loop forever. Only markDirty creates a new revision. */
  const gen = revision ?? (target._autosaveGen || 0);
  state.autosaveDocId = target.id;
  state.autosaveTimer = setTimeout(async () => {
    state.autosaveTimer = null;
    state.autosaveDocId = null;
    /* Re-check everything that could have changed while the timer was pending:
       canvas left, doc closed, setting turned off, or a newer edit/save. */
    if (!state.active || !target.saved || !autoSaveEnabled()) return;
    if (!state.docs.includes(target) || target._autosaveGen !== gen) return;
    /* silent=true: autosave shows no toast (a manual save still does). */
    try { await saveActive(false, target, true, gen); }
    catch (error) { console.warn("[InfCanvas] autosave failed", error); }
  }, autoSaveDelay());
}

function markDirty(doc = null) {
  const target = doc || activeDoc();
  if (!target) return;
  if (!target.dirty) { target.dirty = true; NS.ui?.renderTabs(); }
  if (target.id === state.activeId) syncDocFromFlow(target);
  writeDraft(target);
  persistTabs();
  cancelAutosave();
  /* Every edit bumps the revision, even while the canvas is still temporary
     or Auto Save is off, so a save already in flight can tell that its payload
     is stale (native graphEqual(savedState, activeState) baseline check). */
  const gen = (target._autosaveGen = (target._autosaveGen || 0) + 1);
  /* ComfyUI useWorkflowAutoSave: only persisted (already saved) workflows
     auto-save, and only when Auto Save is set to "after delay". */
  scheduleAutoSave(target, gen);
}

/* Keep the in-memory doc in sync with what the user sees, so switching tabs
   never loses a drag that happened since the last save. */
function syncDocFromFlow(doc) {
  if (!doc || doc.id !== state.activeId) return;
  const snapshot = flow()?.snapshot?.();
  if (!snapshot) return;
  doc.nodes = snapshot.nodes;
  doc.edges = snapshot.edges;
  doc.groups = snapshot.groups || [];
  doc.viewport = snapshot.viewport;
}

function switchDoc(id) {
  const previous = activeDoc();
  if (previous && previous.id !== id) { syncDocFromFlow(previous); writeDraft(previous); }
  const doc = state.docs.find((entry) => entry.id === id);
  if (!doc || !flow()) return;
  state.activeId = id;
  flow().load(doc);
  persistTabs();
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
  /* Gallery asset URLs are signed with a per-process key, so assets restored
     from disk after a ComfyUI restart carry an expired signature and render
     blank. Re-mint them in the background. load() assigned state.nodes.value
     straight from doc.nodes (same object graph), and Vue's ref wraps it
     reactively, so writing asset.url in place repaints the node. This is a
     repair, not a user edit: no markDirty / autosave is triggered. */
  if (renewDocGalleryUrls) {
    renewDocGalleryUrls(doc).then((updates) => {
      if (!updates.length || !state.docs.includes(doc)) return;
      for (const { nodeId, key, url } of updates) {
        /* Live Flow node (reactive) — writing here repaints the media element. */
        const live = flow()?.findNode?.(nodeId);
        if (live?.data?.[key]) live.data[key].url = url;
        /* Doc object is the same graph load() handed to Flow, but update it
           explicitly so a later save serialises the fresh signature too. */
        const src = doc.nodes?.find((n) => String(n.id) === nodeId);
        if (src?.data?.[key]) src.data[key].url = url;
      }
    }).catch((error) => {
      console.warn("[InfCanvas] gallery URL renew failed", error);
    });
  }
}

/* A text node keeps what the user is typing in the component's local draft
   and only writes it into data.text on blur / Esc. Neither Ctrl+S nor a
   refresh moves the caret, so saving from the keyboard used to serialise an
   empty node. Everyone who is about to READ the graph (explicit save, canvas
   exit, page unload) asks the open editor to commit first. Published on NS so
   keys.js and the node component share one implementation and one event. */
function flushPendingEdits() {
  try { window.dispatchEvent(new CustomEvent("infcanvas:commit-edit")); }
  catch (error) { /* non-browser caller (offline checks): nothing to flush */ }
}
NS.flushTextEdit = flushPendingEdits;

/* Mirrors WorkflowTab.vue shouldShowUnsavedIndicator: a temporary canvas
   (never saved) always shows the dot; a modified saved canvas shows it unless
   Auto Save is on with a delay short enough (<= 3000ms) that the pending
   autosave will clear it. */
function showsUnsavedIndicator(doc) {
  if (!doc) return false;
  if (!doc.saved) return true;
  if (!doc.dirty) return false;
  if (!autoSaveEnabled()) return true;
  return autoSaveDelay() > 3000;
}

/* Mirrors workflowSaveName.ts normalizeWorkflowSaveName for the flat canvas
   store: path separators become underscores (the backend stores every canvas
   in one directory and rejects '/' and '\\'), illegal filename characters
   become '_', repeated dots collapse to one and edge dots/spaces are trimmed.
   Returns null when nothing usable is left. */
function normalizeCanvasName(input) {
  let value = String(input ?? "")
    .replace(/[/\\]/g, "_")
    .replace(/[:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/\.{2,}/g, ".");
  let start = 0;
  let end = value.length;
  const edge = (char) => char === "." || char.trim() === "";
  while (start < end && edge(value[start])) start += 1;
  while (end > start && edge(value[end - 1])) end -= 1;
  value = value.slice(start, end);
  if (!value || value.length > 120) return null;
  return value;
}

function buildSavePayload(doc, name) {
  return {
    version: 2, engine: "vueflow",
    name, savedAt: new Date().toISOString(),
    nodes: doc.nodes, edges: doc.edges, groups: doc.groups || [], viewport: doc.viewport,
  };
}

/* A browser save lost the race to another tab (backend returned 409 with the
   newer disk copy). Offer the same three ways native ComfyUI resolves an
   out-of-date workflow: overwrite with ours, discard ours and reload theirs,
   or cancel and keep editing. Silent autosave never reaches this — it toasts
   and leaves the doc dirty for the next manual save. */
async function resolveSaveConflict(doc, name, detail) {
  const diskSavedAt = String(detail?.diskSavedAt || "");
  const choice = await confirmDialog({
    key: "infcanvas-save-conflict",
    title: tr("core.saveConflictTitle"),
    message: tr("core.saveConflictMessage", { name, savedAt: diskSavedAt }),
    hint: tr("core.saveConflictHint"),
    threeWay: true,
  });
  if (choice === null) return false;                       // cancel: keep local edits
  if (choice === false) {                                  // discard ours, load theirs
    const disk = detail?.data;
    if (disk && Array.isArray(disk.nodes)) {
      hydrate(doc, disk);
      doc.dirty = false;
      doc._savedAt = String(disk.savedAt || "");
      doc._saveConflict = false;
      clearDraft(doc.id);
      NS.ui?.renderTabs();
      NS.ui?.refreshPanels();
      toast("info", tr("core.saveConflictReloaded"), name);
    } else {
      await forceReloadByName(name);
    }
    return true;
  }
  /* true: force our version through — bypass baseSavedAt deliberately. Keep
     the doc's revision chain intact by using the payload revision we already
     built for this save. */
  const payload = buildSavePayload(doc, name);
  try {
    await backend.save(name, payload);
    doc._savedAt = payload.savedAt;
    doc._saveConflict = false;
    doc.dirty = false;
    cancelAutosave(doc.id);
    clearDraft(doc.id);
    toast("info", tr("core.saveConflictOverwritten"), name);
    return true;
  } catch (error) {
    toast("error", tr("core.failedSaveCanvas"), String(error?.message || error));
    return false;
  }
}

/* Write one existing doc to disk under `name` (native ComfyWorkflow.save).
   Marks clean only when no edit happened while the async write was in flight;
   a newer edit keeps dirty=true and keeps/updates the draft, mirroring
   ComfyWorkflow.save's `isModified = !graphEqual(savedState, activeState)`. */
async function writeSavedDoc(doc, name, silent = false) {
  if (!doc || !state.docs.includes(doc)) return false;
  /* Serialise disk writes per doc so an Auto Save triggered by an edit that
     arrived mid-write cannot race the earlier write and leave stale content
     (or a stale revision) behind. */
  if (doc._saveInFlight) {
    try { await doc._saveInFlight; } catch (error) { /* reported by its own caller */ }
  }
  if (!state.docs.includes(doc)) return false;
  flushPendingEdits();
  if (doc.id === state.activeId) syncDocFromFlow(doc);
  const gen = doc._autosaveGen || 0;
  const payload = buildSavePayload(doc, name);
  const write = backend.save(name, payload, doc._savedAt || null);
  doc._saveInFlight = write;
  try {
    await write;
  } catch (error) {
    if (error?.status === 409 && error?.detail?.conflict) {
      /* Another tab saved a newer copy. Never auto-retry: that would either
         loop forever or clobber the other tab. Keep our edits dirty and let
         the user decide — reload theirs or force our version through. */
      cancelAutosave(doc.id);
      doc._saveConflict = true;
      if (silent) {
        toast("warn", tr("core.saveConflictTitle"), tr("core.saveConflictAutoHint"));
      } else {
        await resolveSaveConflict(doc, name, error.detail);
      }
      return false;
    }
    if (!silent) {
      toast("error", tr("core.failedSaveCanvas"), String(error?.message || error));
    }
    return false;
  } finally {
    if (doc._saveInFlight === write) doc._saveInFlight = null;
  }
  if (!state.docs.includes(doc)) return false;
  doc._savedAt = payload.savedAt;         // advance revision to the copy we just wrote
  doc._saveConflict = false;
  const modified = (doc._autosaveGen || 0) !== gen;
  doc.name = name;
  doc.saved = true;
  doc.dirty = modified;
  if (!modified) {
    cancelAutosave(doc.id);
    clearDraft(doc.id);
  } else {
    /* Edits arrived while the write was in flight: stay modified, keep the
       newer draft and (in Auto Save mode) arm the next save like native
       useWorkflowAutoSave's needsAutoSave. */
    writeDraft(doc);
    cancelAutosave(doc.id);
    scheduleAutoSave(doc);
  }
  persistTabs();
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
  return true;
}

/* Native workflowService.saveWorkflowAs: filename prompt + normalization,
   overwrite confirmation, and for a persisted workflow a NEW saved tab copy
   while the original tab stays untouched. */
async function saveActive(askName = false, docOverride = null, silent = false, expectedGen = null) {
  const doc = docOverride || activeDoc();
  if (!doc || !state.docs.includes(doc)) return false;
  if (!askName && doc.saved) {
    if (expectedGen !== null && doc._autosaveGen !== expectedGen) return false;
    return await writeSavedDoc(doc, doc.name, silent);
  }
  if (expectedGen !== null && doc._autosaveGen !== expectedGen) return false;
  const input = await promptDialog({
    title: tr("shortcuts.saveCanvas"), message: tr("panel.canvasName"),
    defaultValue: doc.name || baseName(),
  });
  if (input === null || !String(input).trim()) return false;
  const entered = String(input).trim();
  const target = normalizeCanvasName(entered);
  if (!target) {
    if (!silent) toast("error", tr("core.failedSaveCanvas"), tr("core.invalidCanvasName"));
    return false;
  }
  if (target !== entered && !silent) {
    toast("info", tr("core.canvasNameAdjusted", { name: target }), "", 5000);
  }
  /* Native pathInUse: another temporary workflow already owns this path. */
  if (state.docs.some((entry) => entry !== doc && !entry.saved && entry.name === target)) {
    if (!silent) toast("error", tr("core.failedSaveCanvas"), tr("core.canvasPathInUse", { name: target }));
    return false;
  }
  const selfOverwrite = doc.saved && doc.name === target;
  const otherSaved = state.docs.find((entry) => entry !== doc && entry.saved && entry.name === target) || null;
  let existsOnDisk = false;
  if (!otherSaved) {
    try {
      const response = await backend.canvas(target);
      existsOnDisk = !!response?.exists;
    } catch (error) { existsOnDisk = false; }
  }
  if (otherSaved || existsOnDisk) {
    if (silent) return false;
    const confirmed = await confirmDialog({
      title: tr("core.confirmOverwriteTitle"),
      type: "overwrite",
      message: tr("core.confirmOverwrite", { name: target }),
      itemList: [target],
    });
    if (confirmed !== true) return false;
    if (otherSaved) {
      /* Overwriting another open saved canvas replaces that workflow/tab,
         like native deleteWorkflow(existing, true) before saveWorkflowAs. */
      cancelAutosave(otherSaved.id);
      otherSaved._autosaveGen = (otherSaved._autosaveGen || 0) + 1;
      state.docs = state.docs.filter((entry) => entry !== otherSaved);
      clearDraft(otherSaved.id);
      if (state.activeId === otherSaved.id) switchDoc(doc.id);
      persistTabs();
      NS.ui?.renderTabs();
      NS.ui?.refreshPanels();
    }
  }
  /* Persisted workflow + Save As under a different name: open a new saved tab
     and leave the original exactly as it was. */
  if (doc.saved && !selfOverwrite) {
    flushPendingEdits();
    if (doc.id === state.activeId) syncDocFromFlow(doc);
    const snapshot = JSON.parse(JSON.stringify({
      version: 2,
      nodes: doc.nodes,
      edges: doc.edges,
      groups: doc.groups || [],
      viewport: doc.viewport ? { ...doc.viewport } : null,
    }));
    const copy = createDoc(null, snapshot);
    const copyPayload = buildSavePayload(copy, target);
    try {
      await backend.save(target, copyPayload);
    } catch (error) {
      if (!silent) toast("error", tr("core.failedSaveCanvas"), String(error?.message || error));
      return false;
    }
    if (!state.docs.includes(doc)) return false;
    copy.name = target;
    copy.saved = true;
    copy.dirty = false;
    state.docs.push(copy);
    switchDoc(copy.id);
    persistTabs();
    NS.ui?.renderTabs();
    NS.ui?.refreshPanels();
    return true;
  }
  return await writeSavedDoc(doc, target, silent);
}

async function closeDoc(id) {
  const doc = state.docs.find((entry) => entry.id === id);
  if (!doc) return false;
  if (doc.dirty) {
    const choice = await confirmDialog({
      title: tr("core.saveChanges"),
      message: tr("core.canvasHasUnsavedChanges", { name: doc.name || baseName() }),
      hint: tr("core.saveSaveCloseDonT"),
      threeWay: true,
    });
    if (choice === null) return false;
    if (choice === true && !(await saveActive(false, doc))) return false;
  }
  /* Revoke the pending autosave for this doc before removing it. Bumping the
     generation also invalidates a save already in flight (payload built, disk
     write pending), so a "don't save" close cannot be resurrected by a timer. */
  cancelAutosave(id);
  doc._autosaveGen = (doc._autosaveGen || 0) + 1;
  state.docs = state.docs.filter((entry) => entry.id !== id);
  clearDraft(id);
  if (state.activeId === id) {
    const next = state.docs[0];
    if (next) switchDoc(next.id);
    else {
      const fresh = createDoc();
      state.docs.push(fresh);
      switchDoc(fresh.id);
    }
  } else persistTabs();
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
  return true;
}

/* ---- ComfyUI-style keyboard commands (canvas-local) ------------------ */

/* R — refresh node definitions, exactly like ComfyUI's RefreshNodeDefinitions
   command. Clears the workflow-name list cached in flow.js and asks the host
   to re-register its node defs. */
async function refreshNodeDefinitions() {
  try { await API()?.execute?.("Comfy.RefreshNodeDefinitions"); }
  catch (error) { /* host command may be unavailable — local caches still clear */ }
  try { window.dispatchEvent(new CustomEvent("infcanvas:workflows-changed")); }
  catch (error) { /* no listeners yet */ }
  toast("success", tr("core.nodeDefinitionsRefreshed"));
}

/* Build a new canvas tab from an in-memory payload. Shared by Ctrl+O file
   import and any caller that already holds a canvas object. Returns the new doc. */
function openFromPayload(data, fallbackName = "") {
  if (!data || typeof data !== "object" || !Array.isArray(data.nodes)) {
    throw new Error(tr("core.notValidCanvasFile"));
  }
  const base = String(data.name || fallbackName || baseName())
    .replace(/\.json$/i, "").trim() || baseName();
  /* Imported files are temporary workflows: not persisted until Save asks
     for a filename (native createNewTemporary baseline = clean). */
  const doc = createDoc(unconflictedName(base), data);
  doc.saved = false;
  doc.dirty = false;
  state.docs.push(doc);
  writeDraft(doc);
  switchDoc(doc.id);
  NS.ui?.renderTabs?.();
  NS.ui?.refreshPanels?.();
  toast("success", tr("core.canvasImported"), doc.name);
  return doc;
}

/* Ctrl+O — import a canvas .json file from disk as a brand-new tab. Mirrors
   `openByName` but takes the payload from a local file instead of the backend
   store. The input/change pattern is identical to the proven `pickFiles`. */
function importCanvasFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.style.display = "none";
  input.addEventListener("change", async () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    try {
      const text = await readTextFile(file);
      openFromPayload(JSON.parse(text), file.name);
    } catch (error) {
      toast("error", tr("core.failedImportCanvas"), String(error));
    }
  });
  document.body.appendChild(input);
  input.click();
}

/* Ctrl+M (mute = DISABLED) / Ctrl+B (ignore = BYPASS/pass-through) — flip a
   status flag on every node in the current selection. The flag is plain node
   data so it persists with the canvas and needs no migration. flow.js greys
   the node; both run paths skip flagged generators; collectInputs() turns
   muted nodes into "no output" and ignored nodes into transparent relays. */
function toggleNodeFlag(flag) {
  /* A selected group is a batch selection of its member nodes: groups are
     not Vue Flow nodes (no .data, never returned by selectedNodes()), so fold
     every selected group's members into the target set. Dedupe by id so a
     member that is also directly selected is only toggled once. */
  const byId = new Map();
  for (const node of flow()?.selectedNodes?.() || []) byId.set(node.id, node);
  const nodes = flow()?.nodesOf?.() || [];
  for (const gid of NS.flow?.state?.selectedGroupIds?.value || []) {
    const group = NS.flow?.state?.groups?.value?.find((item) => item.id === gid);
    if (!group || !Array.isArray(group.nodes)) continue;
    for (const id of group.nodes) {
      if (byId.has(id)) continue;
      const member = nodes.find((entry) => entry.id === id);
      if (member) byId.set(id, member);
    }
  }
  const targets = [...byId.values()];
  if (!targets.length) { toast("info", tr("core.selectNodeFirst")); return; }
  const turningOn = !targets.every((node) => !!node.data?.[flag]);
  for (const node of targets) {
    NS.flow?.updateNodeData?.(node.id, { [flag]: turningOn });
  }
  markDirty();
  const label = flag === "muted" ? tr("core.mute") : tr("core.ignore");
  toast("success", `${turningOn ? "" : tr("api.cancel")}${label} ${targets.length} ${tr("core.nodeCountUnit")}`);
}

/* Ctrl+Enter — run the selected generator nodes (same as clicking their Run
   button). With `explicit` nodes (Ctrl+Enter typed inside a node's parameter
   box) run exactly that node, selected or not. Non-generator / already-running
   nodes are skipped. */
function runSelected(explicit) {
  const selected = explicit || flow()?.selectedNodes?.() || [];
  const targets = selected.filter((node) => {
    const d = node?.data;
    return d && (d.role === "media" || d.role === "text") && !d.asset;
  });
  if (!targets.length) {
    if (!explicit) toast("info", tr("core.selectGeneratorNodeFirst"));
    return;
  }
  let queued = 0;
  for (const node of targets) {
    if (node.data?.muted || node.data?.ignored) continue;
    if (node.data?.status === "running") continue;
    NS.generate?.run?.(node.id);
    queued += 1;
  }
  if (!queued && !explicit) toast("info", tr("core.noSelectedNodeCanRun"));
}

/* Ctrl+Alt+Enter — interrupt every selected node that is currently running. */
function interruptSelected() {
  const selected = flow()?.selectedNodes?.() || [];
  const running = selected.filter((node) => node?.data?.status === "running");
  if (!running.length) { toast("info", tr("core.noSelectedNodeRunning")); return; }
  for (const node of running) NS.generate?.cancel?.(node.id);
}

async function openByName(name) {
  /* Disk is the source of truth. Even when a tab with this name is already
     open, reload its content from disk — otherwise the stale in-memory copy
     would hide (and on next save overwrite) the persisted version. This is
     exactly the "Unsaved Canvas loses its content" bug. */
  try {
    const response = await backend.canvas(name);
    if (!response.exists) { toast("error", tr("core.failedOpenCanvas"), tr("core.canvasDoesNotExist") + name); return; }
    const existing = state.docs.find((doc) => doc.name === name && doc.saved);
    if (existing) {
      /* Same identity, fresh content. Keep the id so its draft/meta follow. */
      hydrate(existing, response.data);
      existing.dirty = false;
      clearDraft(existing.id);
      switchDoc(existing.id);
    } else {
      const doc = createDoc(name, response.data);
      state.docs.push(doc);
      switchDoc(doc.id);
    }
  } catch (error) { toast("error", tr("core.failedOpenCanvas"), String(error)); }
}

/* Force-reload a canvas from disk even when a tab with that name is already
   open. Unlike openByName's fast path, this ALWAYS re-reads and re-hydrates
   the live document — used by the agent's `refresh` command after an external
   write, where a no-op would hide the new on-disk content. Before replacing
   the live graph we commit any in-flight text edit and stash the current state
   in the draft slot, so unsaved edits are recoverable (Ctrl+Z / draft restore)
   rather than silently discarded. */
async function forceReloadByName(name) {
  try {
    const current = state.docs.find((doc) => doc.id === state.activeId);
    if (current) {
      flushPendingEdits();
      if (current.id === state.activeId) syncDocFromFlow(current);
      writeDraft(current);
    }
    const response = await backend.canvas(name);
    if (!response.exists) { toast("error", tr("core.failedOpenCanvas"), tr("core.canvasDoesNotExist") + name); return false; }
    /* Match by name only: a dirty doc is still the same tab. Requiring
       `doc.saved` here would create a second tab with the same name while the
       unsaved one stays open. Its edits are already in the draft slot. */
    const existing = state.docs.find((doc) => doc.name === name);
    if (existing) {
      hydrate(existing, response.data);
      existing.dirty = false;
      switchDoc(existing.id);
    } else {
      const doc = createDoc(name, response.data);
      state.docs.push(doc);
      switchDoc(doc.id);
    }
    return true;
  } catch (error) { toast("error", tr("core.failedOpenCanvas"), String(error)); return false; }
}

function newCanvas() {
  const doc = createDoc();
  state.docs.push(doc);
  switchDoc(doc.id);
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
}

/* Drag-reorder a tab inside the tab strip (WorkflowTab.vue's pragmatic-dnd
   drop calls workflowStore.reorderWorkflows(fromIndex, toIndex)). Splice the
   dragged doc out and re-insert it at the target's original index, then
   persist the new order so a refresh restores it. */
function reorderDoc(fromId, toId) {
  const from = state.docs.findIndex((entry) => entry.id === fromId);
  const to = state.docs.findIndex((entry) => entry.id === toId);
  if (from < 0 || to < 0 || from === to) return false;
  const [doc] = state.docs.splice(from, 1);
  state.docs.splice(to, 0, doc);
  persistTabs();
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
  return true;
}

/* Native Comfy.RenameWorkflow: only persisted workflows can be renamed, the
   file on disk is renamed in place and modified/baseline state is untouched. */
async function renameDoc(id) {
  const doc = state.docs.find((entry) => entry.id === id);
  if (!doc || !doc.saved) return;
  const value = await promptDialog({
    title: tr("panel.renameCanvas"), message: tr("panel.canvasName"),
    defaultValue: doc.name || baseName(),
  });
  if (value === null || !String(value).trim()) return;
  const entered = String(value).trim();
  if (entered === doc.name) return;
  const target = normalizeCanvasName(entered);
  if (!target) {
    toast("error", tr("panel.renameFailed"), tr("core.invalidCanvasName"));
    return;
  }
  if (target === doc.name) return;
  if (target !== entered) toast("info", tr("core.canvasNameAdjusted", { name: target }), "", 5000);
  try {
    await renameCanvas(doc.name, target);
    NS.ui?.refreshPanels();
  } catch (error) {
    toast("error", tr("panel.renameFailed"), String(error?.message || error));
  }
}

function duplicateDoc(id) {
  const doc = state.docs.find((entry) => entry.id === id);
  if (!doc) return;
  syncDocFromFlow(doc);
  const base = String(doc.name || baseName()).replace(/\s*\(\d+\)$/, "");
  const name = unconflictedName(base + (doc.saved ? " (Copy)" : ""));
  const copy = createDoc(null, {
    version: 2,
    nodes: JSON.parse(JSON.stringify(doc.nodes)),
    edges: JSON.parse(JSON.stringify(doc.edges)),
    groups: JSON.parse(JSON.stringify(doc.groups || [])),
    viewport: doc.viewport ? { ...doc.viewport } : null,
  });
  copy.name = name;
  copy.saved = false;
  copy.dirty = false;
  state.docs.push(copy);
  writeDraft(copy);
  switchDoc(copy.id);
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
}

/* Bookmarks mirror ComfyUI's useWorkflowBookmarkStore: a Set of canvas names
   kept in the per-user prefs file. The sidebar marks each row with a bookmark button. */
const BOOKMARKS_KEY = "InfCanvas.Bookmarks.v1";

function readBookmarks() {
  const value = storageRead(BOOKMARKS_KEY);
  return new Set(Array.isArray(value)
    ? value.filter((entry) => typeof entry === "string") : []);
}
function writeBookmarks(set) { storageWrite(BOOKMARKS_KEY, Array.from(set)); }
function isBookmarked(name) { return !!name && readBookmarks().has(name); }
function toggleBookmark(name) {
  const set = readBookmarks();
  const next = !set.has(name);
  if (next) set.add(name); else set.delete(name);
  writeBookmarks(set);
  return next;
}

/* Rename/duplicate a saved canvas by composing the existing GET/POST/DELETE
   canvas routes, so no Python change (and no ComfyUI restart) is required. */
async function renameCanvas(oldName, newName) {
  const target = normalizeCanvasName(newName);
  if (!target) throw new Error(tr("core.invalidCanvasName"));
  if (target === oldName) return target;
  const response = await backend.canvas(oldName);
  if (!response.exists) throw new Error(tr("core.canvasDoesNotExist") + oldName);
  /* Native renameWorkflow: a taken path is an error (pathInUse), never an
     implicit overwrite. */
  let existing = null;
  try { existing = await backend.canvas(target); } catch (error) { existing = null; }
  if (existing?.exists) throw new Error(tr("core.canvasNameInUse", { name: target }));
  const payload = {
    ...(response.data || {}), name: target, savedAt: new Date().toISOString(),
  };
  await backend.save(target, payload);
  await backend.remove(oldName);
  for (const doc of state.docs) {
    if (doc.saved && doc.name === oldName) doc.name = target;
  }
  const marks = readBookmarks();
  if (marks.delete(oldName)) { marks.add(target); writeBookmarks(marks); }
  persistTabs();
  NS.ui?.renderTabs();
  return target;
}

/* 复制 ≠ 保存. Duplicating a canvas only loads its content into a NEW
   in-memory document (saved=false, dirty=false — native duplicateWorkflow
   creates a clean temporary workflow) and opens it, exactly like duplicateDoc()
   for tabs. Nothing is written to disk until the user saves, so no
   "<name> (Copy)" file appears in the canvas list.
   `takenNames` lets the caller fold in the on-disk names it already knows. */
async function duplicateCanvas(name, newName, takenNames) {
  const response = await backend.canvas(name);
  if (!response.exists) throw new Error(tr("core.canvasDoesNotExist") + name);
  const source = response.data || {};
  const used = new Set([
    ...(Array.isArray(takenNames) ? takenNames : []),
    ...state.docs.map((doc) => doc.name),
  ]);
  const suggested = String(newName || "").trim()
    || String(name).replace(/\s*\(\d+\)$/, "") + " (Copy)";
  let target = suggested;
  if (used.has(target)) {
    const stem = suggested.replace(/\s*\(\d+\)$/, "");
    let counter = 2;
    while (used.has(`${stem} (${counter})`)) counter += 1;
    target = `${stem} (${counter})`;
  }
  const copy = createDoc(null, {
    version: 2,
    nodes: JSON.parse(JSON.stringify(source.nodes || [])),
    edges: JSON.parse(JSON.stringify(source.edges || [])),
    viewport: source.viewport ? { ...source.viewport } : null,
  });
  copy.name = target;
  copy.saved = false;
  copy.dirty = false;
  state.docs.push(copy);
  writeDraft(copy);
  persistTabs();
  switchDoc(copy.id);
  NS.ui?.renderTabs();
  NS.ui?.refreshPanels();
  return target;
}

async function closeDocsAt(id, mode) {
  const index = state.docs.findIndex((entry) => entry.id === id);
  if (index < 0) return;
  let targets;
  if (mode === "left") targets = state.docs.slice(0, index);
  else if (mode === "right") targets = state.docs.slice(index + 1);
  else targets = [...state.docs.slice(index + 1), ...state.docs.slice(0, index)];
  for (const targetId of targets.map((entry) => entry.id)) {
    if (!(await closeDoc(targetId))) break;
  }
}

  return {
    SPECS,
    TYPE_BY_KIND,
    SPEC_BY_TYPE,
    specOf,
    SLOT_IDS,
    baseName,
    BOOKMARKS_KEY,
    persistTabs,
    writeDraft,
    readDraft,
    sameCanvasGraph,
    clearDraft,
    newNodeId,
    nodeFromSpec,
    hydrate,
    unconflictedName,
    createDoc,
    markDirty,
    syncDocFromFlow,
    switchDoc,
    openFromPayload,
    importCanvasFile,
    toggleNodeFlag,
    runSelected,
    interruptSelected,
    newCanvas,
    duplicateDoc,
    reorderDoc,
    readBookmarks,
    writeBookmarks,
    isBookmarked,
    toggleBookmark,
    renameCanvas,
    duplicateCanvas,
    normalizeCanvasName,
    refreshNodeDefinitions,
    renameDoc,
    openByName,
    forceReloadByName,
    saveActive,
    showsUnsavedIndicator,
    closeDoc,
    closeDocsAt
  };
}
