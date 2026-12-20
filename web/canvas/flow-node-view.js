/* IcNode: the single Vue component used by every infinite-canvas node
   (asset/generator/text/LoRA/cleanup/merge). Extracted from infcanvas-flow.js
   (batch 5). Canvas state, the workflow list and the lazy i18n/tip helpers are
   injected; all NS.flow.* calls intentionally stay on the façade. */
import { Vue as VueNS, VueFlow as FlowNS } from "./vendor/vueflow.bundle.mjs";
import { IcIcon } from "./flow-icons.js";
import { useAudioWave } from "./flow-media.js";
import {
  KIND_CN,
  MODE_ASSET_SLOTS,
  IMAGE_MODE_ASSET_SLOTS,
  AUDIO_MODE_ASSET_SLOTS,
  TEXT_MODE_ASSET_SLOTS,
  AUDIO_INPUT_RULES,
  AUDIO_MODES,
  IMAGE_MODES,
  VIDEO_MODES,
  IMAGE_INPUT_RULES,
  TEXT_INPUT_RULES,
  TEXT_MODES,
  MODE_TOP_GROUPS,
  TOP_GROUP_MODES,
  TOP_OF_MODE,
  NODE_TAGS,
  TAG_BY_NAME,
  isMusicMode,
  assetKindOf,
  modeReasonFor,
  wiredTextSources,
} from "./flow-rules.js";
import { TagMenu, MediaSlots, videoThumbs } from "./flow-components.js";
import { icNodeTemplate } from "./flow-node-template.js";
import { usePromptMention } from "./flow-mention-editor.js";
import { useLoraStack } from "./flow-lora-stack.js";
import { useFieldControls } from "./flow-field-controls.js";
import {
  MODELS as STUDIO_MODELS,
  MODEL_LIST as STUDIO_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_DEFAULT_MODEL,
  IMAGE_RATIOS as STUDIO_RATIOS,
  SEED_MODE_KEYS as STUDIO_SEED_MODE_KEYS,
  SEED_MODES as STUDIO_SEED_MODES,
  isStudioImage,
  modelOf as studioModelOf,
  specOf as studioSpecOf,
  ratioStart as studioRatioStart,
  sizeOf as studioSizeOf,
  refSize as studioRefSize,
  sizesFor as studioSizesFor,
  sizeNow as studioSizeNow,
  refLimit as studioRefLimit,
  pickRulesOf as studioImagePickRules,
  ENHANCE_WITH_IMAGES as STUDIO_IMAGE_ENHANCE_WITH_REFS,
  SAMPLERS as STUDIO_IMAGE_SAMPLERS,
  SCHEDULERS as STUDIO_IMAGE_SCHEDULERS,
  advancedOf as studioImageAdvancedOf,
  tuneOf as studioImageTuneOf,
} from "./studio-image.js";
import {
  MODELS as STUDIO_VIDEO_MODELS,
  MODEL_LIST as STUDIO_VIDEO_MODEL_LIST,
  VIDEO_RATIOS as STUDIO_VIDEO_RATIOS,
  isStudioVideo,
  modelOf as studioVideoModelOf,
  specOf as studioVideoSpecOf,
  refLimitOf as studioVideoRefLimit,
  refCapsOf as studioVideoRefCaps,
  clampSeconds as studioVideoClampSeconds,
  secondsRange as studioVideoSecondsRange,
  sizeNowOf as studioVideoSizeNow,
  dimsOf as studioVideoDims,
  pickRulesOf as studioVideoPickRules,
  refsFor as studioVideoRefsFor,
  SAMPLERS as STUDIO_VIDEO_SAMPLERS,
  tuneOf as studioVideoTuneOf,
  schedulersOf as studioVideoSchedulersOf,
  dmadVariantIdOf as studioVideoDmadVariantIdOf,
  dmadVariantsOf as studioVideoDmadVariantsOf,
  REF_IMAGE_SIZES as STUDIO_VIDEO_REF_IMAGE_SIZES,
  refImageSizeOf as studioVideoRefImageSizeOf,
} from "./studio-video.js";
import {
  MODELS as STUDIO_EXTEND_MODELS,
  MODEL_LIST as STUDIO_EXTEND_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_EXTEND_DEFAULT_MODEL,
  SAMPLERS as STUDIO_EXTEND_SAMPLERS,
  isStudioVideoExtend,
  modelOf as studioExtendModelOf,
  specOf as studioExtendSpecOf,
  clampAdd as studioExtendClampAdd,
  addRange as studioExtendAddRange,
  qualityNowOf as studioExtendQualityNow,
  dimsOf as studioExtendDims,
  pickRulesOf as studioExtendPickRules,
  tuneOf as studioExtendTuneOf,
  schedulersOf as studioExtendSchedulersOf,
  dmadVariantIdOf as studioExtendDmadVariantIdOf,
  dmadVariantsOf as studioExtendDmadVariantsOf,
} from "./studio-video-extend.js";
import {
  MODELS as STUDIO_IMAGE_EXTEND_MODELS,
  MODEL_LIST as STUDIO_IMAGE_EXTEND_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_IMAGE_EXTEND_DEFAULT_MODEL,
  SHAPE_KEYS as STUDIO_IMAGE_EXTEND_SHAPE_KEYS,
  SCALES as STUDIO_IMAGE_EXTEND_SCALES,
  isStudioImageExtend,
  modelOf as studioImageExtendModelOf,
  specOf as studioImageExtendSpecOf,
  sizeNowOf as studioImageExtendSizeNow,
  shapeNowOf as studioImageExtendShapeNow,
  zoomedAt as studioImageExtendZoomedAt,
  frameOf as studioImageExtendFrameOf,
  scaleOf as studioImageExtendScaleOf,
  listed as studioImageExtendListed,
  scaleText as studioImageExtendScaleText,
  reaches as studioImageExtendReaches,
  shapedPads as studioImageExtendShapedPads,
  applyChipPads as studioImageExtendApplyChipPads,
  normalizePads as studioImageExtendNormalizePads,
  resultSizeOf as studioImageExtendResultSize,
  verdictOf as studioImageExtendVerdict,
  pickRulesOf as studioImageExtendPickRules,
  tuneOf as studioImageExtendTuneOf,
} from "./studio-image-extend.js";
import {
  MODELS as STUDIO_REMOVE_BACKGROUND_MODELS,
  MODEL_LIST as STUDIO_REMOVE_BACKGROUND_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_REMOVE_BACKGROUND_DEFAULT_MODEL,
  isStudioRemoveBackground,
  modelOf as studioRemoveBackgroundModelOf,
  specOf as studioRemoveBackgroundSpecOf,
  pickRulesOf as studioRemoveBackgroundPickRules,
  tuneOf as studioRemoveBackgroundTuneOf,
  advancedOf as studioRemoveBackgroundAdvancedOf,
} from "./studio-remove-background.js";
import {
  MODELS as STUDIO_IMAGE_UPSCALE_MODELS,
  MODEL_LIST as STUDIO_IMAGE_UPSCALE_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_IMAGE_UPSCALE_DEFAULT_MODEL,
  VARIANTS as STUDIO_IMAGE_UPSCALE_VARIANTS,
  VARIANT_ORDER as STUDIO_IMAGE_UPSCALE_VARIANT_ORDER,
  SCALES as STUDIO_IMAGE_UPSCALE_SCALES,
  COLOR_METHODS as STUDIO_IMAGE_UPSCALE_COLOR_METHODS,
  DEFAULT_COLOR_METHOD as STUDIO_IMAGE_UPSCALE_DEFAULT_COLOR,
  isStudioImageUpscale,
  variantIdOf as studioImageUpscaleVariantIdOf,
  scaleOf as studioImageUpscaleScaleOf,
  colorMethodOf as studioImageUpscaleColorMethodOf,
  modelOf as studioImageUpscaleModelOf,
  specOf as studioImageUpscaleSpecOf,
  pickRulesOf as studioImageUpscalePickRules,
} from "./studio-image-upscale.js";
import {
  MODELS as STUDIO_VIDEO_UPSCALE_MODELS,
  MODEL_LIST as STUDIO_VIDEO_UPSCALE_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_VIDEO_UPSCALE_DEFAULT_MODEL,
  COLOR_METHODS as STUDIO_VIDEO_UPSCALE_COLOR_METHODS,
  isStudioVideoUpscale,
  variantsOf as studioVideoUpscaleVariantsOf,
  variantIdOf as studioVideoUpscaleVariantIdOf,
  variantIdForScale as studioVideoUpscaleVariantIdForScale,
  scalesOf as studioVideoUpscaleScalesOf,
  scaleOf as studioVideoUpscaleScaleOf,
  colorMethodOf as studioVideoUpscaleColorMethodOf,
  modelOf as studioVideoUpscaleModelOf,
  specOf as studioVideoUpscaleSpecOf,
  pickRulesOf as studioVideoUpscalePickRules,
} from "./studio-video-upscale.js";
import {
  MODELS as STUDIO_VIDEO_INTERPOLATE_MODELS,
  MODEL_LIST as STUDIO_VIDEO_INTERPOLATE_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_VIDEO_INTERPOLATE_DEFAULT_MODEL,
  SCALES as STUDIO_VIDEO_INTERPOLATE_SCALES,
  isStudioVideoInterpolate,
  scalesOf as studioVideoInterpolateScalesOf,
  scaleOf as studioVideoInterpolateScaleOf,
  modelOf as studioVideoInterpolateModelOf,
  specOf as studioVideoInterpolateSpecOf,
  pickRulesOf as studioVideoInterpolatePickRules,
  variantsOf as studioVideoInterpolateVariantsOf,
  variantIdOf as studioVideoInterpolateVariantIdOf,
} from "./studio-video-interpolate.js";
import {
  MODELS as STUDIO_AUDIO_MODELS,
  MODEL_LIST as STUDIO_AUDIO_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_AUDIO_DEFAULT_MODEL,
  isStudioAudio,
  hasAudioRef,
  modelOf as studioAudioModelOf,
  specOf as studioAudioSpecOf,
  pickRulesOf as studioAudioPickRules,
  clampSeconds as studioAudioClampSeconds,
  secondsRange as studioAudioSecondsRange,
  AUDIO_FORMATS as STUDIO_AUDIO_FORMATS,
  formatOf as studioAudioFormatOf,
} from "./studio-audio.js";
import {
  MODELS as STUDIO_TEXT_MODELS,
  MODEL_LIST as STUDIO_TEXT_MODEL_LIST,
  DEFAULT_MODEL as STUDIO_TEXT_DEFAULT_MODEL,
  isStudioText,
  modelOf as studioTextModelOf,
  specOf as studioTextSpecOf,
  pickRulesOf as studioTextPickRules,
  clampMaxLength as studioTextClampMaxLength,
  maxLengthRange as studioTextMaxLengthRange,
} from "./studio-text.js";
import {
  tenth,
  clockText,
  isClip,
  isSound,
  isTimed,
  topOf,
  lengthOf,
  rolesFor,
  takesPictures,
  clipsOf,
  soundsOf,
  clipsUsed,
  soundsUsed,
  roomFor,
  fitSpan,
  trimMoveEdge,
  trimMoveSpan,
  clipUnfit,
  fitPicks,
  nextRoleFor,
  refsFull,
  filesFull,
  soundAlone,
  picturesIssue,
  normalizePick,
  cleanPick,
  clipMeta,
  soundIn,
  drawStrip,
} from "./studio-refs.js";
const { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } = VueNS;
const { Handle } = FlowNS;
/* Company marks for the Studio model picker/header (official logo assets
   shipped with ComfyUI's workflow templates). Unknown makers fall back to
   the design-system ai-model glyph instead of a first-letter tile. */
const STUDIO_LOGO_FILES = {
  Pika: "pika.svg",
  MiniMax: "minimax.svg",
  Lightricks: "ltxv.svg",
  "Stability AI": "stability.svg",
  "ACE Music": "ace.svg",
  YuE2: "yue-mark.svg",
  Ideogram: "ideogram.svg",
  Krea: "krea.svg",
  "Black Forest Labs": "bfl.svg",
  MOSS: "moss.svg",
  Qwen: "qwen.svg",
  Google: "gemini.svg",
  SenseTime: "sensenova.svg",
  "Tongyi-MAI": "qwen.svg",
  BRIA: "bria.svg",
  ByteDance: "bytedance.svg",
  Megvii: "megvii.svg",
};
const STUDIO_LOGOS = Object.fromEntries(
  Object.entries(STUDIO_LOGO_FILES).map(([maker, file]) => [maker, new URL("./logos/" + file, import.meta.url).href])
);
const studioMakerLogo = (maker) => STUDIO_LOGOS[maker] || "";
/* ---- generator-popover viewport flip (2026-11-22) ------------------------
   Every dropdown used to open downward unconditionally, so a node near the
   bottom of the window pushed its menu off-screen. These pure helpers decide
   the side from SCREEN rects (getBoundingClientRect / window.innerHeight) and
   convert the result back into the node's LOCAL units for the inline styles.
   Works for inverse-scaled popovers (field list / value chooser: rect height
   is already screen px) and ordinary ones (LoRA picker: rect height = layout
   height * zoom) alike. The workflow picker is a third case: it lives inside
   .icn__genpanel, which inverse-scales as a whole, so its rect height is
   screen px AND its inline top must be panel CSS px (1:1 with screen). */
const MENU_GAP = 8, MENU_MARGIN = 8;
/* `prefer` is the popover's natural side; it is kept whenever it fits, and
   flipped only when it would cross the window and the other side has room
   (or is simply larger). Defaults to "down" — every dropdown except the
   settings card, which was designed to grow upward. */
const pickMenuSide = (anchorRect, menuRect, prefer = "down") => {
  const need = menuRect.height + MENU_GAP + MENU_MARGIN;
  const below = window.innerHeight - anchorRect.bottom;
  const above = anchorRect.top;
  const fitsDown = below >= need, fitsUp = above >= need;
  if (prefer === "down") {
    if (fitsDown) return "down";
    if (fitsUp || above > below) return "up";
    return "down";
  }
  if (fitsUp) return "up";
  if (fitsDown || below > above) return "down";
  return "up";
};
/* Local `top` (node units) for a popover anchored to `anchorRect` inside the
   zoomed `.icn` root. `gap` is in local units (existing call sites use 4/6);
   `menuH` is the menu's SCREEN height from getBoundingClientRect(). */
const menuTopLocal = (side, rootRect, anchorRect, scale, gap, menuH) => {
  const local = (screenY) => (screenY - rootRect.top) / scale;
  return Math.round(side === "up"
    ? local(anchorRect.top) - gap - menuH / scale
    : local(anchorRect.bottom) + gap);
};
export function createIcNode({ NS, state, t, clamp, bindTip, SHARED_WF_LIST, bringToFront, SLOT_STEP, ASSET_MIN_W, ASSET_DEF_W, HEAD_H, ensureVideoThumb }) {
/* ------------------------------ node view ------------------------------ */
const IcNode = {
  name: "IcNode",
  components: { Handle, IcIcon, MediaSlots, TagMenu },
  props: { id: { type: String, required: true }, data: { type: Object, required: true }, selected: Boolean },
  setup(props) {
    /* Vue Flow reuses this component instance when the same node id is loaded
       again (in-place document reload / undo restore) but hands it a new
       props.data object. Capturing props.data once would leave the template
       and every computed reading a dead object, so updateNodeData writes
       (status / sampling progress / ring) would never render. Forward every
       access to the CURRENT props.data instead. */
    const data = new Proxy({}, {
      get: (_, key) => (props.data ? props.data[key] : undefined),
      set: (_, key, value) => { if (props.data) props.data[key] = value; return true; },
      has: (_, key) => !!props.data && key in props.data,
      ownKeys: () => (props.data ? Reflect.ownKeys(props.data) : []),
      getOwnPropertyDescriptor: (_, key) => {
        const desc = props.data ? Reflect.getOwnPropertyDescriptor(props.data, key) : undefined;
        return desc ? { ...desc, configurable: true } : undefined;
      },
      deleteProperty: (_, key) => { if (props.data) delete props.data[key]; return true; },
    });
    /* Workflow scope by node type. The four medium-specific generators
       (image / video / audio / text) may only use shipped/built-in workflows.
       Declared before the category tabs so tab visibility reacts to the live
       list, including bundled defaults. SHARED_WF_LIST itself stays untouched
       (other nodes read the raw list). */
    const kind = computed(() => data.kind || "image");
    const wfList = computed(() => (SHARED_WF_LIST.value || []).filter((w) => w.builtin === true));
    /* Result display follows the node's own kind; a generator's produced
       medium is always the one it was created for. */
    const displayKind = computed(() => kind.value);
    /* ONE node type per medium. `isGen` means "this media node is still a
       generator": no material of its own yet, so it owns the input handle and
       the parameter panel. Dropping a file on it sets data.asset and it turns
       into a material node — a final state, hence computed: the flip has to
       re-render this very node in place. */
    const isMedia = data.role === "media";
    const isGen = computed(() => isMedia && !data.asset && !data.assetOnly);
    /* Generation frame states (mutually exclusive, all outrank the white
       selection ring): queued = yellow, running/sampling = azure, error =
       red. queued is the window between submit and execution_start, so it is
       status=running paired with genPhase=queued. */
    const isWaiting = computed(() => isProgressing.value && data.status === "running" && data.genPhase === "queued");
    const isError = computed(() => isProgressing.value && data.status === "error");
    const isRunningFrame = computed(() => isProgressing.value && data.status === "running" && !isWaiting.value);
    /* Text nodes are their own role (neither media nor generator): they keep
       the asset-style frameless look but also accept an input handle. */
    const isText = data.role === "text";
    /* LoRA stack node: a pure config card wired into a generator. Kept as a
       plain data.role flag (not a Vue nodeType) so it shares the frame, resize
       grips, selection ring and out-handle with every other node. */
    const isLora = data.role === "lora";
    /* Studio image + LoRA stack follow ComfyUI's badge row: the title is a
       compact badge above the card's top-right corner, not a header band. */
    const studioNode = computed(() => isStudioImage(data) || isStudioVideo(data) || isStudioVideoExtend(data) || isStudioImageExtend(data) || isStudioRemoveBackground(data) || isStudioImageUpscale(data) || isStudioVideoUpscale(data) || isStudioVideoInterpolate(data) || isStudioAudio(data) || isStudioText(data));
    /* Material nodes share the Studio card skin (badge title + dark surface),
       but stay output-only: no composer panel and no target handle. */
    const materialNode = computed(() => !!data.assetOnly);
    const badgeTitle = computed(() => isLora || studioNode.value || materialNode.value);
    const frameHead = computed(() => (badgeTitle.value ? 0 : HEAD_H));
    /* A material node shows its material; a generator shows its last result.
       Material wins: once a node flips to material it never flips back, so a
       stale result can never shadow the file the user dropped on it. */
    /* Generation history: each successful run appends an immutable snapshot
       (asset + prompt + params + seed) to data.resultHistory. The toolbar
       history button opens a popover listing every snapshot; clicking a row
       previews that frame in the body without losing the newest result —
       data.result always stays the latest. */
    /* -1 = show the live/latest result. Seed from node.data so the visible
       thumbnail and the agent's state snapshot agree after a reload. */
    const historyIndex = ref(typeof data.historyIndex === "number" ? data.historyIndex : -1);
    /* A fresh generation (attachResults) resets data.historyIndex to -1
       through the flow layer; follow it so the body snaps back to the newest
       result instead of staying pinned to a previously previewed row. */
    watch(() => data.historyIndex, (v) => {
      const next = typeof v === "number" ? v : -1;
      if (historyIndex.value !== next) historyIndex.value = next;
    });
    const resultHistory = computed(() => Array.isArray(data.resultHistory) ? data.resultHistory : []);
    const historyOpen = ref(false);
    /* Newest first for the popover; each item keeps its ORIGINAL index so
       pickHistory / rerunHistory address the unchanged resultHistory slot. */
    const historyList = computed(() => resultHistory.value
      .map((entry, index) => {
        const asset = entry && entry.asset;
        const image = !!(asset && (asset.kind === "image" || (asset.url && !asset.kind)));
        return { entry, index, image };
      })
      .reverse());
    const toggleHistory = () => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      historyOpen.value = !historyOpen.value;
    };
    const historyTime = (at) => (at ? String(at).slice(5, 16).replace("T", " ") : "");
    const historyPrompt = (entry) => {
      const text = String(entry?.prompt ?? entry?.params?.prompt ?? "").replace(/\s+/g, " ").trim();
      if (text) return text;
      return String(entry?.params?.studioModel || entry?.params?.workflow || entry?.asset?.filename || "");
    };
    const assetOf = computed(() => {
      if (data.asset) return data.asset; // material always wins
      const i = historyIndex.value;
      if (i >= 0 && resultHistory.value[i]) return resultHistory.value[i].asset || null;
      return data.result || null;
    });
    const url = computed(() => {
      const asset = assetOf.value;
      if (!asset) return "";
      return asset.url || NS.api?.viewUrl?.(asset) || "";
    });
    const pickHistory = (i) => {
      const n = resultHistory.value.length;
      if (!n) return;
      historyIndex.value = (i < 0 || i >= n) ? -1 : i;
      /* Persist the selection on node.data so the agent bridge can report
         which history frame is currently shown (the ref is component-local). */
      data.historyIndex = historyIndex.value;
      NS.flow?.updateNodeData?.(props.id, { historyIndex: historyIndex.value });
    };
    /* Re-run with the exact parameters captured in a history frame. Restore
       the snapshot fields into the node, then hand off to the normal generator
       so progress/result/history all follow the same code path as a manual run.
       `prompt` and `seed` are restored explicitly because they may be stored
       under dynamic field names on non-studio workflows. */
    const rerunHistory = (i) => {
      const entry = resultHistory.value[i];
      if (!entry || NS.api?.isActive?.() === false) return;
      const params = entry.params && typeof entry.params === "object" ? entry.params : {};
      const patch = { ...params };
      if (entry.prompt !== undefined) patch.prompt = entry.prompt;
      if (entry.seed !== undefined) patch.studioSeed = entry.seed;
      delete patch.status; delete patch.error; delete patch.genPromptId;
      delete patch.genPhase; delete patch.genProgress; delete patch.result;
      delete patch.resultNodes; delete patch.resultHistory;
      NS.flow?.updateNodeData?.(props.id, patch);
      historyIndex.value = -1;
      data.historyIndex = -1;
      historyOpen.value = false;
      setStudioStatus("");
      NS.generate?.run?.(props.id);
    };
    /* Does a text node hold anything at all? Drives both its empty-state
       glyph and whether its upload slot is still available. */
    const hasText = computed(() =>
      !!(data.text || data.asset?.text || data.asset?.name || "").trim());
    /* Is anything wired into this node's input? Live, so the upload action
       appears/disappears the moment a wire is connected or cut. */
    const hasIncoming = computed(() => {
      const edges = NS.flow?.edgesOf?.() || [];
      return edges.some((edge) => edge.target === props.id);
    });
    /* An EMPTY text node is a generator: it shows the same bottom panel as
       the media generators, with two modes (LLM / 语音转录). Incoming WIRES
       do NOT turn it into material — the point of an LLM node is to read the
       picture / video wired into it, and 语音转录 reads the wired clip. Only
       content of its own (typed text, an uploaded file, a result) makes it a
       material node and retires the panel, the same one-way rule the media
       nodes follow. */
    /* The generated result is echoed on the node itself (data.result), so with a
       result it stays a generator: the panel remains to re-run, the body shows its text. */
    const isGenText = computed(() => isText && !data.asset && !hasText.value && !data.assetOnly);
    /* Which nodes show LIVE generation progress (header bar, progress card,
       running frame). Media generators AND text generators both run through
       NS.generate.run() / genProgress and carry genPhase/genProgress on their
       data — text nodes are role="text", so they were excluded by isGen and
       never got a progress UI even though the backend kept writing progress.
       Deliberately separate from isGen: that flag also drives media-only panel
       and input-handle branches, which must stay as they are for text nodes. */
    const isProgressing = computed(() => isGen.value || isGenText.value);
    const textModes = TEXT_MODES;
    const textMode = computed(() => (TEXT_MODES.indexOf(data.textMode) >= 0
      ? data.textMode : TEXT_MODES[0]));
    /* The guard mirrors setVideoMode: wires decide modes, so a mode the wired
       media cannot satisfy is refused with its reason instead of silently
       being selected. */
    const setTextMode = (mode) => {
      if (TEXT_MODES.indexOf(mode) < 0 || mode === textMode.value) return;
      const reason = textModeReason(mode);
      if (reason) {
        NS.api?.toast?.("warning", t("wire.modeUnavailable"), reason);
        return;
      }
      patch({ textMode: mode });
    };
    /* Every generator popover now lives inside .icn__genpanel / .icn__gpa-pop
       and inherits the panel's whole-panel inverse scale, so none of them
       needs a zoom re-anchor hook. */
    /* A generate node's bottom strip is reserved for its parameter bar;
       playback of a generated video/audio lives in the node's own body, which
       shows the result it keeps in data.result. */
    const hasMedia = computed(() => !!assetOf.value && (displayKind.value === "image" || displayKind.value === "video" || displayKind.value === "audio"));
    /* Static waveform for audio nodes: peaks are decoded and drawn for both
       material audio and Studio-generated audio results (data.result carries
       a playable url). Playback/seek stays with the native <audio> below it. */
    const wave = useAudioWave(() => url.value, () => null,
      () => hasMedia.value && displayKind.value === "audio",
      () => state.viewport.value.zoom, true);
    /* Every node shares the same card: data.size IS the whole frame, the
       header strip eats the top HEAD_H and the body gets the rest.
       /* Live sample preview (ComfyUI b_preview stream) is written to data.genPreviewUrl
       by core.js/genProgress. Its natural aspect drives the running node height;
       measured on img load, cleared implicitly when genPreviewUrl resets. */
    const genPreviewH = ref(0);
    const size = computed(() => Array.isArray(data.size) ? data.size : [480, 270]);
    /* While a generator is running, the HEADER band doubles as the progress bar
       and the body shows the live sample preview with one text row floating at
       its top. The instant generation starts there is no sample yet: keep the
       node at its normal stored content height (don't collapse to the thin text
       strip). Once a sample arrives, size to the image's aspect ratio. Restore
       the stored size on completion. Ports stay centred via handleTop. */
    const GEN_RUN_BODY_H = 40; // absolute floor: one 16px text row + breathing room
    const bodyH = computed(() => {
      if (isGen.value && data.status === "running") {
        return data.genPreviewUrl && genPreviewH.value > 0
          ? Math.max(GEN_RUN_BODY_H, genPreviewH.value)
          : Math.max(GEN_RUN_BODY_H, size.value[1] - frameHead.value);
      }
      /* Audio (material or generated result) shows a static waveform above
         native controls; both need the taller floor to fit it. */
      const floor = displayKind.value === "audio" && hasMedia.value ? 180 : 80;
      return isLora
        ? Math.max(floor, size.value[1] - frameHead.value, loraFitBody.value)
        : Math.max(floor, size.value[1] - frameHead.value);
    });
    const rootStyle = computed(() => ({
      width: size.value[0] + "px",
      height: (bodyH.value + frameHead.value) + "px",
    }));
    /* Ports sit on the body, not on the card: keep them centred on the content
       area so a wire never lands on the header edge. */
    const handleTop = (index, count = 1) =>
      `calc(50% + ${frameHead.value / 2 + (index - (count - 1) / 2) * SLOT_STEP}px)`;
    /* ---- resize (four corners) ---- */
    /* `corner` is a compass label: "nw" | "ne" | "sw" | "se". Each handle
       keeps the OPPOSITE edges fixed and only moves its own two edges, so
       resizing from any corner behaves like ComfyUI's corner grips. */
    const resizing = ref("");
    const onResizeDown = (event, corner = "se") => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      event.preventDefault();
      event.stopPropagation();
      /* The node's CSS width/height live in canvas/logical pixels, but the
         viewport applies a `zoom` transform. Mouse movement is in screen
         pixels, so divide by the live zoom — otherwise, at any zoom other
         than 100%, the handle drifts away from the cursor while resizing. */
      const zoom = NS.flow?.getViewport?.().zoom || 1;
      const startX = event.clientX;
      const startY = event.clientY;
      const live = NS.flow?.findNode?.(props.id);
      const x0 = live?.position?.x ?? 0;
      const y0 = live?.position?.y ?? 0;
      const [w0, h0] = size.value;
      const west = corner.indexOf("w") >= 0;     // left edge moves
      const north = corner.indexOf("n") >= 0;   // top edge moves
      const snapped = () => !!NS.flow?.snap?.enabled?.();
      const snap10 = (v) => Math.round(v / 10) * 10;
      /* Asset media, generated media and text nodes all use the frameless
         320px-minimum card; only the legacy unknown kinds keep 160. */
      const isMediaLike = kind.value === "image" || kind.value === "video" || kind.value === "audio" || kind.value === "text";
      /* LoRA stacks share the 320px media floor like every frameless card. */
      const MINW = (isMediaLike || isLora) ? ASSET_MIN_W : 160;
      const MINH = badgeTitle.value ? (isLora ? loraFitBody.value : 80)
        : isLora ? HEAD_H + loraFitBody.value : HEAD_H + 80;
      resizing.value = corner;
      const move = (ev) => {
        const dx = (ev.clientX - startX) / zoom;
        const dy = (ev.clientY - startY) / zoom;
        let w = w0 + (west ? -dx : dx);
        let h = h0 + (north ? -dy : dy);
        let x = x0 + (west ? dx : 0);   // fixed right edge when dragging left
        let y = y0 + (north ? dy : 0);  // fixed bottom edge when dragging top
        /* Min size: clamp, then re-pin the fixed edge so the opposite side
           never creeps while the dragged side hits the limit. */
        if (w < MINW) { w = MINW; if (west) x = x0 + w0 - MINW; }
        if (h < MINH) { h = MINH; if (north) y = y0 + h0 - MINH; }
        /* Grid snap: align the MOVING edge to the nearest 10px cell, keeping
           the opposite edge pinned. Same step as node-move snapping. */
        if (snapped()) {
          if (west) { x = snap10(x); w = (x0 + w0) - x; }
          else { w = snap10(x0 + w) - x0; }
          if (north) { y = snap10(y); h = (y0 + h0) - y; }
          else { h = snap10(y0 + h) - y0; }
          if (w < MINW) { w = MINW; if (west) x = x0 + w0 - MINW; }
          if (h < MINH) { h = MINH; if (north) y = y0 + h0 - MINH; }
        }
        w = Math.round(w); h = Math.round(h);
        x = Math.round(x); y = Math.round(y);
        patch({ size: [w, h] });
        NS.flow?.setNodePosition?.(props.id, { x, y });
      };
      const up = () => {
        resizing.value = "";
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", up, true);
      };
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", up, true);
    };
    /* Vue Flow's parseNode() copies each node into its own store. The node
       component edits that copy, while the document (and therefore `save`)
       holds the source array. Every mutation must touch both. */
    const patch = (fields, options) => {
      for (const [key, value] of Object.entries(fields)) data[key] = value;
      NS.flow?.updateNodeData?.(props.id, fields);
      /* `silent` = derived/normalised write, not a user edit: keep it out of
         the undo stack (see historyAbsorb). */
      if (options?.silent) NS.flow?.history?.absorb?.();
      NS.flow?.markDirty?.();
    };
    /* ---- LoRA stack (see flow-lora-stack.js) ----
       The node card stays a plain card; its body borrows the Studio
       bottom-sheet CSS for the stack editor (rows / name picker / trigger
       words) and resizes itself to fit the row count. */
    const {
      loras, shortLora, loraQuery, loraLoading, loraSelIndex, loraSelStyle, loraSelName,
      filteredLoraOptions, loraMenuNote, setLoraSearchEl, toggleLoraSel, pickLoraSel, closeLoraSel,
      readLoras, addLora, removeLora, setLoraStrength, stepLora, toggleLora, loraStrengthText,
      enabledTriggers, setLoraMainEl, loraFitBody,
      loraDragOver, onLoraDragOver, onLoraDragLeave, onLoraDrop,
    } = useLoraStack({ data, patch, NS, t, isLora, HEAD_H, ASSET_MIN_W, pickMenuSide, menuTopLocal });
    /* Typing in the prompt box (rich editor or plain textarea) marks the
       value as the user's own, so a later API-default fetch never overwrites
       it. Other fields keep the plain write. */
    const setField = (key, value) => patch(
      key === "prompt" ? { prompt: value, promptEdited: true } : { [key]: value }
    );
    const run = () => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      /* A mode whose category has no workflow must not be runnable even if
         the click is triggered from elsewhere than the disabled button. */
      if (noWorkflow.value) return;
      NS.generate?.run?.(props.id);
    };
    const cancelGen = () => NS.generate?.cancel?.(props.id);
    /* Generate-node control bar: compact selects mirroring the reference
       video-generator toolbar, wired to this node's real parameters. */
    /* Image generator has two categories mirroring the API workflow
       categories; its API selector is filtered to the active one below. */
    const imageModes = IMAGE_MODES;
    /* Text result body: a text material or a studio-text node that already
       produced output. */
    const showTextBody = computed(() =>
      (kind.value === "text" && !isGen.value) ||
      (isStudioText(data) && !!assetOf.value));
    const hasDisplayText = computed(() =>
      hasText.value || !!(data.result?.text && String(data.result.text).trim()));
    const isGenImage = computed(() => isGen.value && kind.value === "image");
    const imageMode = computed(() => (imageModes.indexOf(data.imageMode) >= 0
      ? data.imageMode : imageModes[0]));
    /* Dedicated Studio node (data.studio, spec infcanvas/studio_image): the
       composer mirrors the official Image and Video Studio app — model table,
       ratio/size/count/seed/LoRA/Turbo/Enhance buttons with their popovers,
       a code-built API graph and no workflow picker. Workflow-backed image
       generators keep their mode tabs and workflow panel untouched. */
    const studioVideo = computed(() => isStudioVideo(data));
    const studioExtend = computed(() => isStudioVideoExtend(data));
    const studioImage = computed(() => isStudioImage(data));
    const studioImageExtend = computed(() => isStudioImageExtend(data));
    const studioRemoveBackground = computed(() => isStudioRemoveBackground(data));
    const studioImageUpscale = computed(() => isStudioImageUpscale(data));
    const studioVideoUpscale = computed(() => isStudioVideoUpscale(data));
    const studioVideoInterpolate = computed(() => isStudioVideoInterpolate(data));
    const studioAudio = computed(() => isStudioAudio(data));
    const studioText = computed(() => isStudioText(data));
    const studioMode = computed(() => ((isGen.value || studioText.value)
      && (isStudioImage(data) || studioVideo.value || studioExtend.value || studioImageExtend.value || studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value || studioAudio.value || studioText.value)));
    const studioModels = computed(() => (studioRemoveBackground.value
      ? STUDIO_REMOVE_BACKGROUND_MODEL_LIST
      : studioImageUpscale.value
        ? STUDIO_IMAGE_UPSCALE_MODEL_LIST
        : studioVideoUpscale.value
          ? STUDIO_VIDEO_UPSCALE_MODEL_LIST
          : studioVideoInterpolate.value
            ? STUDIO_VIDEO_INTERPOLATE_MODEL_LIST
            : studioImageExtend.value
            ? STUDIO_IMAGE_EXTEND_MODEL_LIST
            : studioExtend.value
              ? STUDIO_EXTEND_MODEL_LIST
              : studioVideo.value
                ? STUDIO_VIDEO_MODEL_LIST
                : studioText.value
                  ? STUDIO_TEXT_MODEL_LIST
                  : studioAudio.value ? STUDIO_AUDIO_MODEL_LIST : STUDIO_MODEL_LIST));
    const studioRatios = computed(() => (studioVideo.value
      ? STUDIO_VIDEO_RATIOS
      : (studioExtend.value || studioImageExtend.value || studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value || studioAudio.value || studioText.value ? [] : STUDIO_RATIOS)));
    const studioSeedModes = STUDIO_SEED_MODE_KEYS.map((value) => ({
      value,
      key: STUDIO_SEED_MODES[value][0],
      fallback: STUDIO_SEED_MODES[value][1],
    }));
    const studioModel = computed(() => {
      const map = studioRemoveBackground.value
        ? STUDIO_REMOVE_BACKGROUND_MODELS
        : studioImageUpscale.value
          ? STUDIO_IMAGE_UPSCALE_MODELS
          : studioVideoUpscale.value
            ? STUDIO_VIDEO_UPSCALE_MODELS
            : studioVideoInterpolate.value
              ? STUDIO_VIDEO_INTERPOLATE_MODELS
              : studioImageExtend.value
              ? STUDIO_IMAGE_EXTEND_MODELS
              : studioExtend.value
                ? STUDIO_EXTEND_MODELS
                : studioVideo.value
                  ? STUDIO_VIDEO_MODELS
                  : studioText.value
                    ? STUDIO_TEXT_MODELS
                    : studioAudio.value ? STUDIO_AUDIO_MODELS : STUDIO_MODELS;
      const fallback = studioRemoveBackground.value
        ? STUDIO_REMOVE_BACKGROUND_DEFAULT_MODEL
        : studioImageUpscale.value
          ? STUDIO_IMAGE_UPSCALE_DEFAULT_MODEL
          : studioVideoUpscale.value
            ? STUDIO_VIDEO_UPSCALE_DEFAULT_MODEL
            : studioVideoInterpolate.value
              ? STUDIO_VIDEO_INTERPOLATE_DEFAULT_MODEL
              : studioImageExtend.value
              ? STUDIO_IMAGE_EXTEND_DEFAULT_MODEL
              : studioExtend.value
                ? STUDIO_EXTEND_DEFAULT_MODEL
                : studioVideo.value
                  ? STUDIO_VIDEO_MODEL_LIST[0].id
                  : studioText.value
                    ? STUDIO_TEXT_DEFAULT_MODEL
                    : studioAudio.value ? STUDIO_AUDIO_DEFAULT_MODEL : STUDIO_DEFAULT_MODEL;
      return map[data.studioModel] ? data.studioModel : fallback;
    });
    const studioInfo = computed(() => (studioRemoveBackground.value
      ? studioRemoveBackgroundModelOf(studioModel.value)
      : studioImageUpscale.value
        ? studioImageUpscaleModelOf(studioModel.value)
        : studioVideoUpscale.value
          ? studioVideoUpscaleModelOf(studioModel.value)
          : studioVideoInterpolate.value
            ? studioVideoInterpolateModelOf(studioModel.value)
            : studioImageExtend.value
            ? studioImageExtendModelOf(studioModel.value)
            : studioExtend.value
              ? studioExtendModelOf(studioModel.value)
              : studioVideo.value
                ? studioVideoModelOf(studioModel.value)
                : studioAudio.value
                  ? studioAudioModelOf(studioModel.value)
                  : studioText.value ? studioTextModelOf(studioModel.value) : studioModelOf(studioModel.value)));
    const studioSpec = computed(() => (studioRemoveBackground.value
      ? studioRemoveBackgroundSpecOf(studioModel.value)
      : studioImageUpscale.value
        ? studioImageUpscaleSpecOf(studioModel.value)
        : studioVideoUpscale.value
          ? studioVideoUpscaleSpecOf(studioModel.value)
          : studioVideoInterpolate.value
            ? studioVideoInterpolateSpecOf(studioModel.value)
            : studioImageExtend.value
            ? studioImageExtendSpecOf(studioModel.value)
            : studioExtend.value
              ? studioExtendSpecOf(studioModel.value)
              : studioVideo.value
                ? studioVideoSpecOf(studioModel.value)
                : studioAudio.value
                  ? studioAudioSpecOf(studioModel.value)
                  : studioText.value ? studioTextSpecOf(studioModel.value) : studioSpecOf(studioModel.value)));
    /* ---- Studio reference picks (official Image and Video Studio area) ----
       Picks live in data.studioRefs: reference images, video clips and audio
       clips with a role (ref / start / end) and a trim span (from/to, in
       seconds). Wired sources still feed the stack through the merge watcher
       below; local files come from the plus button and drag-and-drop. */
    const studioPickRules = computed(() => (studioRemoveBackground.value
      ? studioRemoveBackgroundPickRules(studioModel.value)
      : studioImageUpscale.value
        ? studioImageUpscalePickRules(studioModel.value)
        : studioVideoUpscale.value
          ? studioVideoUpscalePickRules(studioModel.value)
          : studioVideoInterpolate.value
            ? studioVideoInterpolatePickRules(studioModel.value)
            : studioImageExtend.value
            ? studioImageExtendPickRules(studioModel.value)
            : studioExtend.value
              ? studioExtendPickRules(studioModel.value)
              : studioVideo.value
                ? studioVideoPickRules(studioModel.value)
                : studioAudio.value
                  ? studioAudioPickRules(studioModel.value)
                  : studioText.value
                    ? studioTextPickRules(studioModel.value)
                    : studioImagePickRules(studioModel.value)));
    const studioRoles = computed(() => rolesFor(studioPickRules.value));
    const studioRoleLabel = (role) => ({
      ref: t("studio.roleRef"),
      start: t("studio.roleStart"),
      end: t("studio.roleEnd"),
    }[role] || String(role || ""));
    const studioRoleTag = (role) => ({
      start: t("studio.roleTagStart"),
      end: t("studio.roleTagEnd"),
    }[role] || studioRoleLabel(role));
    const studioRefs = computed(() => (Array.isArray(data.studioRefs) ? data.studioRefs : [])
      .filter((r) => r && r.name)
      .map((r, i) => normalizePick(r, i, studioPickRules.value)));
    /* Decorated strip rows: the official drawPicks() numbering (reference 1..,
       reference video 1.., reference audio 1..) and the per-thumb badge text. */
    const studioPickViews = computed(() => {
      let n = 0;
      let v = 0;
      let a = 0;
      return studioRefs.value.map((p) => {
        const seconds = Math.round(lengthOf(p));
        if (isSound(p)) {
          a += 1;
          const label = `${t("studio.referenceAudio")} ${a}`;
          return { ...p, label, no: a, seconds, tag: "", title: label };
        }
        if (isClip(p)) {
          v += 1;
          const label = `${t("studio.referenceVideo")} ${v}`;
          return { ...p, label, no: v, seconds, tag: "", title: label };
        }
        const size = p.w && p.h ? ` · ${p.w} × ${p.h}` : "";
        if (p.role === "ref") {
          n += 1;
          const label = `${t("studio.roleRef")} ${n}`;
          return { ...p, label, no: n, seconds, tag: "", title: label + size };
        }
        const label = studioRoleLabel(p.role);
        return { ...p, label, no: 0, seconds, tag: studioRoleTag(p.role), title: label + size };
      });
    });
    const studioHasRefs = computed(() => studioRefs.value.length > 0);
    const studioRefMax = computed(() => studioPickRules.value.refs ?? 0);
    /* The active model decides how many references of each kind may be held. */
    const studioRefCaps = computed(() => {
      const m = studioPickRules.value;
      if (m.kind === "audio") {
        const audio = m.audios?.max ?? 0;
        return { image: 0, video: 0, audio, total: audio };
      }
      if (m.kind === "text") {
        const image = m.refs ?? 0;
        const video = m.clips?.max ?? 0;
        const audio = m.audios?.max ?? 0;
        return { image, video, audio, total: image + video + audio };
      }
      if (m.kind !== "video") return { image: m.refs ?? 0, video: 0, audio: 0, total: m.refs ?? 0 };
      const image = (m.refs ?? 0) > 0 ? m.refs : (m.start ? 2 : 0);
      const video = m.clips?.max ?? 0;
      const audio = m.audios?.max ?? 0;
      const total = m.files > 0 ? m.files : image + video + audio;
      return { image, video, audio, total };
    });
    const studioSizes = computed(() => (studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value
      ? []
      : (studioImageExtend.value
          ? studioSpec.value.sizes
          : (studioExtend.value
              ? studioSpec.value.sizes
              : (studioVideo.value
                  ? studioSpec.value.sizes
                  : (studioAudio.value || studioText.value
                      ? [] : studioSizesFor(studioInfo.value, studioHasRefs.value, studioTurbo.value)))))));
    const studioSize = computed(() => (studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value
      ? ""
      : (studioImageExtend.value
          ? studioImageExtendSizeNow(studioModel.value, data.studioSize)
          : (studioExtend.value
              ? studioExtendQualityNow(studioModel.value, data.studioSize)
              : (studioVideo.value
                  ? studioVideoSizeNow(studioModel.value, data.studioSize)
                  : (studioAudio.value || studioText.value
                      ? ""
                      : studioSizeNow(studioInfo.value, data.studioSize, studioHasRefs.value, studioTurbo.value)))))));
    const studioSizeWord = computed(() => String(studioSize.value).toUpperCase());
    const studioRatio = computed(() => {
      if (studioExtend.value || studioImageExtend.value || studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value) return "";
      if (studioAudio.value || studioText.value) return "1:1";
      const value = String(data.studioRatio || "");
      if (studioRatios.value.includes(value)) return value;
      const start = studioVideo.value ? "16:9" : studioRatioStart(studioInfo.value, studioSize.value);
      return studioRatios.value.includes(start) ? start : studioRatios.value[0];
    });
    const studioSecondsRange = computed(() => (studioExtend.value
      ? studioExtendAddRange()
      : (studioVideo.value
          ? studioVideoSecondsRange(studioModel.value)
          : (studioAudio.value ? studioAudioSecondsRange(studioModel.value) : [1, 1]))));
    const studioSeconds = computed(() => (studioExtend.value
      ? studioExtendClampAdd(studioModel.value, data.studioSeconds)
      : (studioVideo.value
          ? studioVideoClampSeconds(studioModel.value, data.studioSeconds)
          : (studioAudio.value ? studioAudioClampSeconds(studioModel.value, data.studioSeconds) : 1))));
    const studioMinSeconds = computed(() => studioSecondsRange.value[0]);
    const studioMaxSeconds = computed(() => studioSecondsRange.value[1]);
    /* Native ratioShape(): a 14px-max outline inside the 18px icon box. */
    const studioRatioRectOf = (value) => {
      const [a, b] = String(value || "1:1").split(":").map(Number);
      const scale = 14 / Math.max(a || 1, b || 1);
      const w = Math.max(5, (a || 1) * scale);
      const h = Math.max(5, (b || 1) * scale);
      return {
        x: ((18 - w) / 2).toFixed(2),
        y: ((18 - h) / 2).toFixed(2),
        w: w.toFixed(2),
        h: h.toFixed(2),
      };
    };
    const studioRatioRect = computed(() => studioRatioRectOf(studioRatio.value));
    const studioRatioOptions = computed(() => studioRatios.value.map((value) => ({ value, rect: studioRatioRectOf(value) })));
    const studioCount = 1;
    const studioSeed = computed(() => (data.studioSeed == null ? "" : String(data.studioSeed)));
    const studioSeedMode = computed(() => (STUDIO_SEED_MODE_KEYS.includes(data.studioSeedMode)
      ? data.studioSeedMode : "random"));
    /* Upscale nodes: the image composer switches SeedVR2 3B / 7B and a
       2x / 4x multiplier; the video composer switches SeedVR2 or RelayVSR
       and one unified 2x / 4x multiplier (RelayVSR swaps its checkpoint +
       VAE pair for the factor). */
    const studioUpscaleVariants = computed(() => (studioImageUpscale.value
      ? STUDIO_IMAGE_UPSCALE_VARIANT_ORDER.map((id) => STUDIO_IMAGE_UPSCALE_VARIANTS[id])
      : studioVideoUpscale.value
        ? studioVideoUpscaleVariantsOf(studioModel.value)
        : studioVideoInterpolate.value
          ? studioVideoInterpolateVariantsOf(studioModel.value)
          : studioExtend.value && studioModel.value === "dmad"
            ? studioExtendDmadVariantsOf(studioModel.value)
            : (studioVideo.value && studioModel.value === "dmad")
              ? studioVideoDmadVariantsOf(studioModel.value) : []));
    const studioUpscaleVariant = computed(() => (studioImageUpscale.value
      ? studioImageUpscaleVariantIdOf(data.studioUpscaleVariant)
      : studioVideoUpscale.value
        ? studioVideoUpscaleVariantIdOf(studioModel.value, data.studioUpscaleVariant)
        : studioVideoInterpolate.value
          ? studioVideoInterpolateVariantIdOf(studioModel.value, data.studioUpscaleVariant)
          : studioExtend.value && studioModel.value === "dmad"
            ? studioExtendDmadVariantIdOf(studioModel.value, data.studioUpscaleVariant)
            : (studioVideo.value && studioModel.value === "dmad")
              ? studioVideoDmadVariantIdOf(studioModel.value, data.studioUpscaleVariant)
              : ""));
    const studioUpscaleVariantWord = computed(() => {
      const found = studioUpscaleVariants.value.find((v) => v.id === studioUpscaleVariant.value);
      return found ? found.label : "";
    });
    const pickStudioUpscaleVariant = (id) => {
      if (studioImageUpscale.value) {
        const next = studioImageUpscaleVariantIdOf(id);
        if (next !== studioUpscaleVariant.value) patch({ studioUpscaleVariant: next });
      } else if (studioVideoUpscale.value) {
        const next = studioVideoUpscaleVariantIdOf(studioModel.value, id);
        if (next !== studioUpscaleVariant.value) patch({ studioUpscaleVariant: next });
      } else if (studioVideoInterpolate.value) {
        const next = studioVideoInterpolateVariantIdOf(studioModel.value, id);
        if (next !== studioUpscaleVariant.value) patch({ studioUpscaleVariant: next });
      } else if (studioExtend.value && studioModel.value === "dmad") {
        const next = studioExtendDmadVariantIdOf(studioModel.value, id);
        if (next !== studioUpscaleVariant.value) patch({ studioUpscaleVariant: next });
      } else if (studioVideo.value && studioModel.value === "dmad") {
        const next = studioVideoDmadVariantIdOf(studioModel.value, id);
        if (next !== studioUpscaleVariant.value) patch({ studioUpscaleVariant: next });
      }
      closeStPop();
    };
    const studioScales = computed(() => (studioImageUpscale.value
      ? STUDIO_IMAGE_UPSCALE_SCALES
      : studioVideoUpscale.value
        ? studioVideoUpscaleScalesOf(studioModel.value)
        : studioVideoInterpolate.value ? studioVideoInterpolateScalesOf(studioModel.value) : []));
    const studioScale = computed(() => (studioImageUpscale.value
      ? studioImageUpscaleScaleOf(data.studioScale)
      : studioVideoUpscale.value
        ? studioVideoUpscaleScaleOf(studioModel.value, data.studioScale)
        : studioVideoInterpolate.value ? studioVideoInterpolateScaleOf(data.studioScale) : 0));
    const studioScaleWord = computed(() => (studioScale.value ? `${studioScale.value}x` : ""));
    const pickStudioScale = (value) => {
      const n = Number(value);
      if (!studioScales.value.includes(n)) return;
      if (studioVideoUpscale.value) {
        const next = studioVideoUpscaleScaleOf(studioModel.value, n);
        patch({
          studioScale: next,
          studioUpscaleVariant: studioVideoUpscaleVariantIdForScale(studioModel.value, next)
        });
      } else if (studioVideoInterpolate.value) {
        patch({ studioScale: studioVideoInterpolateScaleOf(n) });
      } else {
        patch({ studioScale: studioImageUpscaleScaleOf(n) });
      }
      closeStPop();
    };
    /* Upscale post-processing buttons: SeedVR2 always picks the colour
       correction method; the video chain also offers the SeedVR2 latent
       temporal split (TemporalChunk / TemporalMerge) for long clips. */
    const studioColorMethods = computed(() => (studioImageUpscale.value
      ? STUDIO_IMAGE_UPSCALE_COLOR_METHODS
      : studioVideoUpscale.value && studioModel.value === "seedvr2"
        ? STUDIO_VIDEO_UPSCALE_COLOR_METHODS
        : []));
    const studioColorMethod = computed(() => (studioImageUpscale.value
      ? studioImageUpscaleColorMethodOf(data.studioColorCorrection)
      : studioVideoUpscale.value
        ? studioVideoUpscaleColorMethodOf(data.studioColorCorrection)
        : STUDIO_IMAGE_UPSCALE_DEFAULT_COLOR));
    const studioColorMethodLabel = (value) => {
      const keys = {
        none: "studio.upscaleColorNone",
        lab: "studio.upscaleColorLab",
        wavelet: "studio.upscaleColorWavelet",
        adain: "studio.upscaleColorAdain",
      };
      return t(keys[value] || keys.none);
    };
    const pickStudioColorMethod = (value) => {
      const next = studioImageUpscale.value
        ? studioImageUpscaleColorMethodOf(value)
        : studioVideoUpscale.value
          ? studioVideoUpscaleColorMethodOf(value)
          : STUDIO_IMAGE_UPSCALE_DEFAULT_COLOR;
      if (!studioColorMethods.value.includes(next)) return;
      if (next !== studioColorMethod.value) patch({ studioColorCorrection: next });
      closeStPop();
    };
    const studioSplitLatentAvailable = computed(() => studioVideoUpscale.value && studioModel.value === "seedvr2");
    const studioSplitLatent = computed(() => data.studioSplitLatent === true);
    /* Frame-interpolation FPS switch: mirrors the template boolean that
       multiplies the output fps by the interpolation factor (keeping the
       clip duration) instead of retaining the source fps. */
    const studioFpsMultiplierAvailable = computed(() => studioVideoInterpolate.value);
    const studioVideoInterpolateVariantAvailable = computed(() => studioVideoInterpolate.value && studioModel.value === "rife");
    const studioVideoDmadVariantAvailable = computed(() =>
      (studioVideo.value || studioExtend.value) && studioModel.value === "dmad");
    /* Reference-to-video (H3 family only) scales wired references into the
       output frame; `match` fits, `max` keeps the whole reference. Only the
       MiniMaxH3ReferenceToVideo branch consumes ref_image_size — a role=ref
       pick must actually be present. Text-to-video and first/last-frame
       image-to-video go through MiniMaxH3ImageToVideo, which has no such
       input, so match / max must stay hidden there. */
    const studioRefImageSizeAvailable = computed(() =>
      studioVideo.value
      && !!studioVideoSpecOf(studioModel.value).refs
      && studioVideoRefsFor(data).refs.length > 0);
    const studioRefImageSize = computed(() => studioVideoRefImageSizeOf(data.studioRefImageSize));
    const pickStudioRefImageSize = (value) => {
      const next = studioVideoRefImageSizeOf(value);
      if (!STUDIO_VIDEO_REF_IMAGE_SIZES.includes(next) || next === studioRefImageSize.value) return;
      patch({ studioRefImageSize: next });
      closeStPop();
    };
    const studioFpsMultiplier = computed(() => data.studioFpsMultiplier !== false);
    const toggleStudioFpsMultiplier = () => {
      if (!studioFpsMultiplierAvailable.value) return;
      patch({ studioFpsMultiplier: !studioFpsMultiplier.value });
    };
    const toggleStudioSplitLatent = () => {
      if (!studioSplitLatentAvailable.value) return;
      patch({ studioSplitLatent: !studioSplitLatent.value });
    };
    const studioFormat = computed(() => studioAudioFormatOf(data.studioFormat));
    const pickStudioFormat = (value) => {
      if (!STUDIO_AUDIO_FORMATS.includes(value)) return;
      patch({ studioFormat: value });
      closeStPop();
    };
    /* Studio text controls: max length (clamped to TextGenerateV2's range,
       untouched values follow the active model's shipped default) and the
       thinking switch. */
    const studioMaxLengthRange = computed(() => studioTextMaxLengthRange());
    const studioMaxLengthMin = computed(() => studioMaxLengthRange.value[0]);
    const studioMaxLengthMax = computed(() => studioMaxLengthRange.value[1]);
    const studioMaxLength = computed(() => studioTextClampMaxLength(studioModel.value, data.studioMaxLength));
    const setStudioMaxLength = (value) => {
      const next = studioTextClampMaxLength(studioModel.value, value);
      if (next !== studioMaxLength.value) patch({ studioMaxLength: next });
      return next;
    };
    const studioThinking = computed(() => !!data.studioThinking);
    const studioThinkingAvailable = computed(() => studioText.value && !!studioSpec.value.thinking);
    const toggleStudioThinking = () => {
      if (!studioThinkingAvailable.value) return;
      patch({ studioThinking: !studioThinking.value });
    };
    const studioTurboAvailable = computed(() => (studioImageExtend.value
      ? false
      : (studioVideo.value || studioExtend.value
          ? !!studioSpec.value.fast : (studioAudio.value || studioText.value || studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value ? false : !!studioSpec.value.turbo))));
    const studioTurbo = computed(() => {
      if (!studioTurboAvailable.value) return false;
      return data.studioTurbo == null
        ? (studioInfo.value.turboDefault !== false && !!studioTurboAvailable.value)
        : !!data.studioTurbo;
    });
    /* ---- Extend the Picture frame editor (studio-image-extend.js) ----
       Mirrors the official page's pads/chip pair: pads live in the node's
       `studioExtendPads` (source pixels, null = follow the chip), the shape
       chip in `studioExtendShape` ("custom" once an edge was dragged). The
       source picture is the wired image pick in studioRefs; measured size is
       written back to the pick so the run's graph sees the same pixels. */
    const studioImageExtendPick = computed(() => studioRefs.value.find((p) => !isTimed(p)) || null);
    const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
    const stPicMeta = ref(null);
    const stPicId = computed(() => {
      const r = studioImageExtendPick.value;
      return r ? String(r.id || r.url || r.name || "") : "";
    });
    const stPicKey = computed(() => {
      const r = studioImageExtendPick.value;
      return r ? `${stPicId.value}|${r.url || ""}|${r.w || 0}x${r.h || 0}` : "";
    });
    const stPic = computed(() => {
      const r = studioImageExtendPick.value;
      const meta = stPicMeta.value && stPicMeta.value.key === stPicKey.value ? stPicMeta.value : null;
      const w = Number(meta?.w || r?.w) > 0 ? Number(meta?.w || r?.w) : 1024;
      const h = Number(meta?.h || r?.h) > 0 ? Number(meta?.h || r?.h) : 1024;
      return { w, h, url: r?.url || "", name: r?.name || "", ready: !!r };
    });
    /* Natural size of the wired picture: fills in w/h the pick did not carry
       yet so the frame math and the run graph agree on the source pixels. */
    const onStPicLoad = (event) => {
      const el = event?.target;
      const w = Number(el?.naturalWidth) || 0;
      const h = Number(el?.naturalHeight) || 0;
      if (!(w > 0) || !(h > 0)) return;
      const r = studioImageExtendPick.value;
      if (!r) return;
      const key = stPicKey.value;
      if (!stPicMeta.value || stPicMeta.value.key !== key || stPicMeta.value.w !== w || stPicMeta.value.h !== h) {
        stPicMeta.value = { key, w, h };
      }
      if (r.w !== w || r.h !== h) {
        const list = studioRefs.value.map((p) => (p.id === r.id ? { ...p, w, h } : p));
        patch({ studioRefs: list.map(cleanPick) });
      }
    };
    const stShape = computed(() => studioImageExtendShapeNow(data.studioExtendShape));
    const stFrameLive = ref(null);
    const stFrameDragging = ref("");
    const stFrameDragStyle = ref(null);
    const stFramePast = ref([]);
    const stFrameFuture = ref([]);
    const stFrEl = ref(null);
    const stBasePads = computed(() => studioImageExtendNormalizePads(stPic.value.w, stPic.value.h, data.studioExtendPads)
      || studioImageExtendShapedPads(stPic.value.w, stPic.value.h, stShape.value, 0.5, 0.5, 1));
    const stPads = computed(() => stFrameLive.value || stBasePads.value);
    const stFrame = computed(() => studioImageExtendFrameOf(stPic.value.w, stPic.value.h, stPads.value));
    const stScale = computed(() => studioImageExtendScaleOf(stPic.value.w, stPic.value.h, stPads.value));
    const stScaleOptions = computed(() => {
      const listed = studioImageExtendListed(stScale.value);
      const opts = STUDIO_IMAGE_EXTEND_SCALES.map((value) => ({
        value: String(value),
        text: `${value}x`,
        off: !studioImageExtendReaches(stPic.value.w, stPic.value.h, stPads.value, value),
        on: listed != null && Math.abs(listed - value) < 0.01,
      }));
      if (listed == null) {
        opts.push({ value: "custom", text: studioImageExtendScaleText(stScale.value), off: false, on: true });
      }
      return opts;
    });
    const stResult = computed(() => studioImageExtendResultSize(stPic.value, stPads.value, studioModel.value, studioSize.value));
    const stVerdict = computed(() => (stPic.value.ready
      ? studioImageExtendVerdict(stPic.value, stPads.value, studioModel.value, studioSize.value)
      : null));
    const stVerdictText = computed(() => {
      const v = stVerdict.value;
      return v ? t(v.key, v.params || {}) : "";
    });
    const stPct = (a, b) => `${((a / (b || 1)) * 100).toFixed(4)}%`;
    const stFrameFit = computed(() => {
      const pic = stPic.value;
      const p = stPads.value;
      const fw = pic.w + p.l + p.r;
      const fh = pic.h + p.t + p.b;
      const out = stResult.value;
      return {
        ar: fw / fh,
        pic: {
          left: stPct(p.l, fw), top: stPct(p.t, fh),
          width: stPct(pic.w, fw), height: stPct(pic.h, fh),
        },
        labels: ["l", "t", "r", "b"].map((side) => {
          const wide = side === "l" || side === "r";
          return {
            side,
            show: p[side] > 0,
            text: `+${out.pads[side]} px`,
            style: wide ? { width: stPct(p[side], fw) } : { height: stPct(p[side], fh) },
          };
        }),
      };
    });
    const stFrameCan = computed(() => {
      const p = stPads.value;
      return {
        center: Math.abs(p.l - p.r) >= 2 || Math.abs(p.t - p.b) >= 2,
        undo: stFramePast.value.length > 0,
        redo: stFrameFuture.value.length > 0,
        reset: p.l + p.r + p.t + p.b > 0,
      };
    });
    const stFrameShapeWord = computed(() => {
      const s = stShape.value;
      if (s === "original") return t("studio.imageExtendOriginal");
      if (s === "custom") return t("studio.imageExtendOwnFrame");
      return s;
    });
    const stFrameShapeOptions = computed(() => STUDIO_IMAGE_EXTEND_SHAPE_KEYS.map((value) => ({
      value,
      label: value === "original" ? t("studio.imageExtendOriginal") : value,
      rect: studioRatioRectOf(value === "original" || value === "custom" ? "1:1" : value),
    })));
    const stFrameSnap = () => ({ pads: { ...stPads.value }, shape: stShape.value });
    const stFrameSame = (a, b) => a.shape === b.shape
      && ["l", "t", "r", "b"].every((s) => a.pads[s] === b.pads[s]);
    const stFrameCommit = (before, after) => {
      if (stFrameSame(before, after)) return;
      stFramePast.value = [...stFramePast.value.slice(-49), before];
      stFrameFuture.value = [];
    };
    const stFrameWrite = (pads, shape) => {
      stFrameLive.value = null;
      patch({ studioExtendPads: { ...pads }, studioExtendShape: shape });
    };
    const stFrameApply = (pads, shape) => {
      const before = stFrameSnap();
      const after = { pads: { ...pads }, shape };
      if (stFrameSame(before, after)) return;
      stFrameWrite(pads, shape);
      stFrameCommit(before, after);
    };
    const stApplyShape = (chip) => {
      if (!STUDIO_IMAGE_EXTEND_SHAPE_KEYS.includes(chip)) return;
      const pic = stPic.value;
      const wantScale = studioImageExtendListed(stScale.value) ?? 1;
      const pads = studioImageExtendApplyChipPads(pic.w, pic.h, stPads.value, chip, wantScale);
      stFrameApply(pads, chip);
    };
    const stShapeMenu = ref(false);
    const stScaleMenu = ref(false);
    const toggleStShapeMenu = () => {
      const open = !stShapeMenu.value;
      stScaleMenu.value = false;
      stShapeMenu.value = open;
    };
    const pickStShape = (value) => {
      stShapeMenu.value = false;
      stApplyShape(value);
    };
    /* A different source picture invalidates the pixel pads and the undo
       stack: go back to the chip's default frame, like the official page's
       setPicture() (a dragged "custom" frame falls back to 16:9).
       Only the pick identity triggers this — measured w/h updates keep pads. */
    watch(stPicId, (id, prev) => {
      if (!prev || id === prev) return;
      stFramePast.value = [];
      stFrameFuture.value = [];
      stFrameLive.value = null;
      stShapeMenu.value = false;
      stScaleMenu.value = false;
      if (!id) return;
      const shape = stShape.value === "custom" ? "16:9" : stShape.value;
      patch({ studioExtendPads: null, studioExtendShape: shape });
    });
    const stPickScale = (value) => {
      if (String(value) === "custom") return;
      const want = Number(value);
      if (!STUDIO_IMAGE_EXTEND_SCALES.includes(want)) return;
      const pic = stPic.value;
      const cur = studioImageExtendScaleOf(pic.w, pic.h, stPads.value);
      if (!(cur > 0)) return;
      stFrameApply(studioImageExtendZoomedAt(pic.w, pic.h, stPads.value, want / cur), stShape.value);
    };
    const toggleStScaleMenu = () => {
      const open = !stScaleMenu.value;
      stShapeMenu.value = false;
      stScaleMenu.value = open;
    };
    const pickStScale = (value) => {
      stScaleMenu.value = false;
      stPickScale(value);
    };
    const stFrameCenter = () => {
      const p = stPads.value;
      const sx = p.l + p.r, sy = p.t + p.b;
      stFrameApply({
        l: Math.round(sx / 2), t: Math.round(sy / 2),
        r: sx - Math.round(sx / 2), b: sy - Math.round(sy / 2),
      }, stShape.value);
    };
    const stFrameReset = () => stFrameApply({ l: 0, t: 0, r: 0, b: 0 }, "custom");
    const stFrameStep = (from, to) => {
      const s = from.value[from.value.length - 1];
      if (!s) return;
      const now = stFrameSnap();
      from.value = from.value.slice(0, -1);
      to.value = [...to.value, now];
      stFrameWrite(s.pads, s.shape);
    };
    const stFrameUndo = () => stFrameStep(stFramePast, stFrameFuture);
    const stFrameRedo = () => stFrameStep(stFrameFuture, stFramePast);
    let stFrameGrabState = null;
    const stFrameGrab = (event, kind) => {
      const pic = stPic.value;
      if (!pic.ready || (event.button != null && event.button !== 0)) return;
      const pads0 = stPads.value;
      if (kind === "move" && pads0.l + pads0.r + pads0.t + pads0.b === 0) return;
      event.preventDefault?.();
      const handle = event.currentTarget;
      try { handle?.setPointerCapture?.(event.pointerId); } catch (error) { /* optional */ }
      const fr = stFrEl.value;
      const img = fr?.querySelector?.(".icn__st-fr-pic");
      const box = fr?.getBoundingClientRect?.();
      const r = img?.getBoundingClientRect?.();
      if (!fr || !box || !r) return;
      stFrameGrabState = {
        kind, id: event.pointerId, x: event.clientX, y: event.clientY,
        from: { pads: { ...pads0 }, shape: stShape.value },
        k: box.width / (pic.w + pads0.l + pads0.r),
        px: r.left, py: r.top, box, live: { ...pads0 },
      };
      stFrameDragging.value = kind === "move" ? "moving" : "frame";
      stFrameLive.value = { ...pads0 };
    };
    const stFramePull = (event) => {
      const d = stFrameGrabState;
      if (!d || (event.pointerId != null && event.pointerId !== d.id)) return;
      const pic = stPic.value;
      const dx = (event.clientX - d.x) / d.k, dy = (event.clientY - d.y) / d.k;
      const p = d.from.pads;
      let pads;
      if (d.kind === "move") {
        const sx = p.l + p.r, sy = p.t + p.b;
        const snap = (v, span) => Math.round(span * ([0, 0.5, 1].find((s) => Math.abs(v / span - s) < 0.04) ?? v / span));
        const l = sx ? snap(clamp(p.l + dx, 0, sx), sx) : 0;
        const t = sy ? snap(clamp(p.t + dy, 0, sy), sy) : 0;
        pads = { l, t, r: sx - l, b: sy - t };
      } else if (d.kind.length === 2) {
        const ux = (d.kind[1] === "e" ? 1 : -1) * d.box.width / 2;
        const uy = (d.kind[0] === "s" ? 1 : -1) * d.box.height / 2;
        pads = studioImageExtendZoomedAt(pic.w, pic.h, p,
          1 + ((event.clientX - d.x) * ux + (event.clientY - d.y) * uy) / (ux * ux + uy * uy));
      } else {
        const capX = pic.w * 2, capY = pic.h * 2;
        pads = {
          l: d.kind === "l" ? clamp(Math.round(p.l - dx), 0, capX) : p.l,
          t: d.kind === "t" ? clamp(Math.round(p.t - dy), 0, capY) : p.t,
          r: d.kind === "r" ? clamp(Math.round(p.r + dx), 0, capX) : p.r,
          b: d.kind === "b" ? clamp(Math.round(p.b + dy), 0, capY) : p.b,
        };
      }
      d.live = pads;
      stFrameLive.value = pads;
      if (d.kind.length === 2) {
        const fw = pic.w + pads.l + pads.r, fh = pic.h + pads.t + pads.b;
        stFrameDragStyle.value = { ...stFrameFit.value.pic, width: `${fw * d.k}px`, height: `${fh * d.k}px`, transform: "" };
        nextTick(() => {
          const fr = stFrEl.value;
          const img = fr?.querySelector?.(".icn__st-fr-pic");
          if (!fr || !img || !stFrameDragStyle.value) return;
          const r = img.getBoundingClientRect();
          stFrameDragStyle.value = { ...stFrameDragStyle.value, transform: `translate(${d.px - r.left}px, ${d.py - r.top}px)` };
        });
      }
    };
    const stFrameRelease = (event) => {
      const d = stFrameGrabState;
      if (!d || (event.pointerId != null && event.pointerId !== d.id)) return;
      stFrameGrabState = null;
      try { event.currentTarget?.releasePointerCapture?.(d.id); } catch (error) { /* optional */ }
      stFrameDragging.value = "";
      stFrameDragStyle.value = null;
      const pic = stPic.value;
      let pads = { ...d.live };
      let shape = d.from.shape;
      if (d.kind === "move") {
        shape = d.from.shape;
      } else if (d.kind.length === 2) {
        for (const s of ["l", "t", "r", "b"]) {
          const size = s === "l" || s === "r" ? pic.w : pic.h;
          if (pads[s] < size * 0.015) pads = { ...pads, [s]: 0 };
        }
      } else {
        shape = "custom";
        const size = d.kind === "l" || d.kind === "r" ? pic.w : pic.h;
        if (pads[d.kind] < size * 0.015) pads = { ...pads, [d.kind]: 0 };
      }
      const before = d.from;
      const after = { pads: { ...pads }, shape };
      stFrameLive.value = null;
      if (stFrameSame(before, after)) return;
      stFrameWrite(pads, shape);
      stFrameCommit(before, after);
    };
    const stFrameKey = (event, kind) => {
      const pic = stPic.value;
      if (!pic.ready || kind === "move") return;
      const key = event.key;
      const p = stPads.value;
      let pads = null;
      let shape = stShape.value;
      if (kind.length === 2) {
        const out = key === "ArrowUp" || key === "ArrowRight";
        const back = key === "ArrowDown" || key === "ArrowLeft";
        if (!out && !back) return;
        event.preventDefault?.();
        const by = event.shiftKey ? 0.1 : 0.03;
        pads = studioImageExtendZoomedAt(pic.w, pic.h, p, out ? 1 + by : 1 / (1 + by));
      } else {
        const outKey = { l: "ArrowLeft", t: "ArrowUp", r: "ArrowRight", b: "ArrowDown" }[kind];
        const backKey = { l: "ArrowRight", t: "ArrowDown", r: "ArrowLeft", b: "ArrowUp" }[kind];
        if (key !== outKey && key !== backKey) return;
        event.preventDefault?.();
        const size = kind === "l" || kind === "r" ? pic.w : pic.h;
        const by = Math.max(1, Math.round(size * (event.shiftKey ? 0.1 : 0.02)));
        pads = { ...p, [kind]: clamp(p[kind] + (key === outKey ? by : -by), 0, size * 2) };
        shape = "custom";
      }
      stFrameApply(pads, shape);
    };
    const studioExtendFrame = computed(() => ({
      shape: stShape.value,
      word: stFrameShapeWord.value,
      shapeRect: studioRatioRectOf(stShape.value === "original" || stShape.value === "custom" ? "1:1" : stShape.value),
      pic: stPic.value,
      pads: stPads.value,
      frame: stFrame.value,
      fit: stFrameFit.value,
      out: stResult.value,
      verdict: stVerdict.value,
      verdictText: stVerdictText.value,
      can: stFrameCan.value,
      shapes: stFrameShapeOptions.value,
      shapeMenu: stShapeMenu.value,
      scales: stScaleOptions.value,
      scaleMenu: stScaleMenu.value,
      scale: (stScaleOptions.value.find((o) => o.on) || {}).value || "1",
      scaleText: (stScaleOptions.value.find((o) => o.on) || {}).text || "1x",
      dragging: stFrameDragging.value,
      dragStyle: stFrameDragStyle.value,
      movable: stPads.value.l + stPads.value.r + stPads.value.t + stPads.value.b > 0,
    }));
    const studioDims = computed(() => {
      if (studioAudio.value || studioText.value || studioRemoveBackground.value || studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value) return [0, 0];
      if (studioImageExtend.value) return [stResult.value.w, stResult.value.h];
      if (studioExtend.value) {
        const clip = studioRefs.value.find((r) => r.kind === "video");
        return studioExtendDims(studioModel.value, clip?.w || 1280, clip?.h || 720, studioSize.value);
      }
      if (studioVideo.value) {
        return studioVideoDims(studioModel.value, studioRatio.value, studioSize.value);
      }
      const first = studioRefs.value[0];
      if (studioHasRefs.value && first?.w && first?.h) {
        return studioRefSize(studioModel.value, studioSize.value, first.w, first.h, studioTurbo.value);
      }
      return studioSizeOf(studioModel.value, studioRatio.value, studioSize.value);
    });
    const studioSizeLabel = computed(() => studioDims.value.join("×"));
    /* ---- Studio popovers: native model / ratio / size / seed / LoRA cards.
       One at a time per node, teleported to #infcanvas-root (untransformed)
       and placed in viewport px from the trigger's rect, like the native app's
       fixed popovers. ---- */
    const stPop = ref("");
    const stPopStyle = ref(null);
    const stPopEl = ref(null);
    /* The popover is a real child of the Studio button row (.icn__st-rowbox).
       The generator panel inverse-scales as a whole, so panel CSS px are 1:1
       with screen px: a viewport point becomes rowbox-local px by subtracting
       the rowbox viewport rect. */
    const stPopHostEl = ref(null);
    const stPopLocal = (screenLeft, screenTop) => {
      const box = stPopHostEl.value?.getBoundingClientRect?.();
      return {
        left: (screenLeft - (box?.left || 0)) + "px",
        top: (screenTop - (box?.top || 0)) + "px",
      };
    };
    const stModelQuery = ref("");
    const stSearchEl = ref(null);
        const stRowEl = ref(null);
    const stRowLeftHidden = ref(true);
    const stRowRightHidden = ref(true);
    const stPromptH = ref(0);
    /* ---- Studio reference picks: role menu and trim clip dialog ---- */
    const stRoleId = ref("");
    const stClipId = ref("");
    const trimPlayerEl = ref(null);
    const trimFilmEl = ref(null);
    const trimTime = ref(0);
    const trimFrom = ref(0);
    const trimTo = ref(0);
    let trimDrag = null;
    let trimFilmRO = null;
    let trimFollow = 0;
    let trimFollowing = false;
    let studioSoundEl = null;
    let studioSoundPick = null;
    const stStatus = ref("");
    const stStatusBad = ref(false);
    /* Rejected wired references (model mismatch / capacity): kept reactive so
       the status line warns continuously and Generate stays disabled while
       the wire remains connected. */
    const stWireIssues = ref([]);
    const stUndo = ref(null);
    const stPendingEnhanced = ref("");
    const stEnhancing = ref(false);
    const studioPromptValue = computed(() => (boxWiredAt(0) ? wiredTextAt(0) : String(data.prompt || "")));
    const studioPromptWired = computed(() => !!boxWiredAt(0));
    const studioHasSecondBox = computed(() => (studioAudio.value
      ? (studioSpec.value.boxes || 1) > 1
      : false));
    const studioLyricsValue = computed(() => (boxWiredAt(1)
      ? wiredTextAt(1)
      : String(data.studioLyrics || "")));
    const studioLyricsWired = computed(() => !!boxWiredAt(1));
    const stLyricsH = ref(0);
    const setStudioLyrics = (value) => {
      patch({ studioLyrics: value });
    };
    const setStudioPrompt = (value) => {
      stUndo.value = null;
      stPendingEnhanced.value = "";
      stStatus.value = "";
      stStatusBad.value = false;
      setField("prompt", value);
    };
    const setStudioStatus = (text, bad = false) => {
      stStatus.value = text || "";
      stStatusBad.value = !!bad;
      if (text) { stUndo.value = null; stPendingEnhanced.value = ""; }
    };
    /* Model popover rows: search + facts (top size, refs count). Rows are
       filtered by the settings Model Manager hidden set (prefs key
       InfCanvas.Models.Hidden, pushed via infcanvas:models-changed). */
    const modelsHidden = ref(NS.prefs?.get("InfCanvas.Models.Hidden", {}) || {});
    const onModelsHidden = () => {
      modelsHidden.value = NS.prefs?.get("InfCanvas.Models.Hidden", {}) || {};
    };
    onMounted(() => window.addEventListener("infcanvas:models-changed", onModelsHidden));
    onBeforeUnmount(() => window.removeEventListener("infcanvas:models-changed", onModelsHidden));
    const studioFilteredModels = computed(() => {
      const q = stModelQuery.value.trim().toLowerCase();
      /* Every studio picker lists models by display name (A-Z), not by
         registration order, so the same model reads the same everywhere. */
      return studioModels.value
        .filter((m) => !modelsHidden.value?.[`${m.kind}:${m.id}`])
        .filter((m) => !q || `${m.name} ${m.maker}`.toLowerCase().includes(q))
        .sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base", numeric: true })
          || String(a.id).localeCompare(String(b.id)));
    });
    const studioModelFacts = (m) => {
      const facts = [];
      /* Text models list accepted reference kinds only: no max-length or
         per-kind count numbers in the model menu. */
      if (m.kind === "text") {
        if (m.refs) facts.push({ icon: "st-image", text: "" });
        if (m.videoRefs) facts.push({ icon: "film", text: "" });
        if (m.audioRefs) facts.push({ icon: "wave", text: "" });
        return facts;
      }
      if (m.kind === "audio") {
        const max = Number(m.seconds?.[1]) || 0;
        if (max > 0) facts.push({ icon: "clock", text: `${max}s` });
        if (m.audios) facts.push({ icon: "wave", text: String(m.audios.max) });
        return facts;
      }
      if (m.maxLength) facts.push({ icon: "ruler", text: String(m.maxLength) });
      const top = m.sizes[m.sizes.length - 1];
      if (top) facts.push({ icon: "st-gem", text: top.toUpperCase() });
      if (m.refs) facts.push({ icon: "st-image", text: String(m.refs) });
      if (m.videoRefs) facts.push({ icon: "film", text: String(m.videoRefs) });
      if (m.audioRefs) facts.push({ icon: "wave", text: String(m.audioRefs) });
      return facts;
    };
    const studioRatioWord = (value) => (value === "auto" ? t("studio.ratioAuto") : String(value));
    const studioSeedModeLabel = (mode) => {
      const entry = studioSeedModes.find((m) => m.value === mode) || studioSeedModes[0];
      const label = t(entry.key);
      return label === entry.key ? entry.fallback : label;
    };
    /* Single-line option lists size themselves from their content (CSS
       width:max-content); JS only needs a width to clamp the left edge, and
       reads the rendered rect for that. Keeps every choice list the same
       rhythm instead of six hand-tuned pixel widths. */
    const AUTO_WIDTH_POPS = new Set([
      "seed", "role", "format", "out", "upscaleVariant", "upscaleScale",
      "colorMethod", "refImageSize", "size", "ratio",
    ]);
    const stPopSize = (id) => {
      if (AUTO_WIDTH_POPS.has(id)) return null;
      if (id === "model") return Math.min(380, Math.max(240, window.innerWidth - 16));
      if (id === "duration") return 260;
      if (id === "frame") return Math.min(620, Math.max(300, window.innerWidth - 16));
      if (id === "tune") return 250;
      if (id === "maxLength") return 200;
      if (id === "trim") return Math.min(380, Math.max(300, window.innerWidth - 16));
      if (id === "clip") return Math.min(380, Math.max(300, window.innerWidth - 16));
      return 200;
    };
    /* The Advanced (tune) card stacks three sections — sampler, scheduler
       and steps — so it gets a viewport-safe height limit; the card's own
       overflow-y scrolls it. The frame editor is taller still (preview +
       controls + dock), so it gets the same viewport-safe cap. */
    const stPopExtent = (id) => {
      if (id === "frame") return { maxHeight: Math.max(240, Math.min(780, window.innerHeight - 24)) + "px" };
      if (id === "tune") return { maxHeight: Math.max(180, Math.min(460, window.innerHeight - 24)) + "px" };
      return {};
    };
    const closeStPop = () => {
      if (stPop.value === "clip") endStudioClipState();
      stShapeMenu.value = false;
      stScaleMenu.value = false;
      stPop.value = "";
      stPopStyle.value = null;
    };
    const placeStPop = (id, at) => {
      nextTick(() => {
        const el = stPopEl.value;
        if (!el || stPop.value !== id || !at) return;
        const rect = el.getBoundingClientRect();
        const auto = AUTO_WIDTH_POPS.has(id);
        // Auto-width lists read their rendered width; fixed panels use the
        // hand-tuned size. Never write width for auto lists (CSS owns it).
        const width = auto ? (rect.width || 200) : stPopSize(id);
        const styleWidth = auto ? {} : { width: width + "px" };
        const left = Math.max(8, Math.min(at.left, window.innerWidth - width - 8));
        if (id === "ratio" || id === "size") {
          stPopStyle.value = {
            ...stPopLocal(left, Math.max(8, at.top - rect.height - 6)),
            ...styleWidth,
            maxHeight: Math.max(160, at.top - 20) + "px",
          };
        } else if (id === "frame") {
          /* Frame editor opens upward above its trigger button, like the
             other Studio popovers. Keep the card inside the viewport. */
          const above = at.top - 12;
          const maxH = Math.max(200, Math.min(780, above, window.innerHeight - 24));
          stPopStyle.value = {
            ...stPopLocal(left, Math.max(8, at.top - Math.min(rect.height, maxH) - 6)),
            ...styleWidth,
            maxHeight: maxH + "px",
          };
        } else {
          stPopStyle.value = {
            ...stPopLocal(left, Math.max(8, at.top - rect.height - 6)),
            ...styleWidth,
            ...stPopExtent(id),
          };
        }
        /* Focus only after the card is visible: a visibility:hidden element
           refuses focus, so the previous open-time focus call was a no-op. */
        if (id === "model") nextTick(() => stSearchEl.value?.focus?.());
      });
    };
    const openStPop = (id, event) => {
      if (stPop.value === id) { closeStPop(); return; }
      const at = event?.currentTarget?.getBoundingClientRect?.();
      if (!at) return;
      if (stPop.value === "clip") { stopStudioSound(); endStudioClipState(); }
      stShapeMenu.value = false;
      stScaleMenu.value = false;
      stPop.value = id;
      const sizing = stPopSize(id);
      stPopStyle.value = {
        ...stPopLocal(Math.max(8, at.left), Math.max(8, at.top - 8)),
        ...(sizing ? { width: sizing + "px" } : {}),
        ...stPopExtent(id),
        visibility: "hidden",
      };
      if (id === "model") {
        stModelQuery.value = "";
      }
      placeStPop(id, at);
    };
    const stOnDocDown = (event) => {
      if (!stPop.value) return;
      const target = event.target;
      /* Only the Studio popover's own element counts: the shared
         .icn__st-pop skin class also sits on history/tag/API/lora menus, and
         a click there must still dismiss this popover. */
      const popEl = stPopEl.value;
      if (popEl && (target === popEl || popEl.contains(target))) return;
      if (target?.closest?.("[data-st-pop]")) {
        const nodeEl = target.closest(".vue-flow__node");
        if (nodeEl && nodeEl.getAttribute("data-id") === props.id) return;
      }
      closeStPop();
    };
    const stOnDocKey = (event) => {
      if (event.key === "Escape" && stPop.value) closeStPop();
    };
    /* Native row-box arrows: the control row scrolls horizontally (scrollbar
       hidden) and each edge arrow shows only while more chips are hidden past
       that edge, exactly like rowLeft / rowRight in the composer. */
    let stRowRO = null;
    let stRowQueued = false;
    const syncStRowArrows = () => {
      if (stRowQueued) return;
      stRowQueued = true;
      nextTick(() => {
        stRowQueued = false;
        const row = stRowEl.value;
        if (!row) return;
        stRowLeftHidden.value = row.scrollLeft <= 2;
        stRowRightHidden.value = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
      });
    };
    const scrollStRow = (by) => {
      stRowEl.value?.scrollBy?.({ left: by, behavior: "smooth" });
    };
    /* Prompt textarea resize grip (bottom-end corner of the prompt): drag
       between the 52px minimum and the native 332px ceiling; double-click
       clears the fixed height so the textarea auto-grows with its content. */
    let stGripDrag = null;
    const onStudioGripDown = (event) => {
      if (event.button != null && event.button !== 0) return;
      const grip = event.currentTarget;
      const ta = grip?.parentElement?.querySelector?.(".icn__st-textarea");
      if (!grip || !ta) return;
      const startH = Math.round(ta.getBoundingClientRect().height) || 52;
      const maxH = Math.max(52, Math.min(332, window.innerHeight - 340));
      stGripDrag = { id: event.pointerId, grip, startY: event.clientY, startH, maxH,
        which: grip.dataset?.grip === "lyrics" ? "lyrics" : "prompt" };
      try { grip.setPointerCapture?.(event.pointerId); } catch (error) { /* optional */ }
    };
    const onStudioGripMove = (event) => {
      const drag = stGripDrag;
      if (!drag || event.pointerId !== drag.id) return;
      const h = drag.startH + (event.clientY - drag.startY);
      const target = drag.which === "lyrics" ? stLyricsH : stPromptH;
      target.value = Math.max(52, Math.min(drag.maxH, Math.round(h)));
    };
    const onStudioGripUp = (event) => {
      const drag = stGripDrag;
      if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return;
      try { drag.grip.releasePointerCapture?.(drag.id); } catch (error) { /* optional */ }
      stGripDrag = null;
    };
    const resetStudioPromptH = (which = "prompt") => {
      stGripDrag = null;
      if (which === "lyrics") stLyricsH.value = 0;
      else stPromptH.value = 0;
    };
    onMounted(() => {
      document.addEventListener("pointerdown", stOnDocDown, true);
      document.addEventListener("keydown", stOnDocKey, true);
      window.addEventListener("resize", syncStRowArrows);
      nextTick(() => {
        syncStRowArrows();
        try {
          stRowRO = new ResizeObserver(syncStRowArrows);
          if (stRowEl.value) stRowRO.observe(stRowEl.value);
        } catch (error) { /* ResizeObserver optional */ }
      });
    });
    onBeforeUnmount(() => {
      document.removeEventListener("pointerdown", stOnDocDown, true);
      document.removeEventListener("keydown", stOnDocKey, true);
      window.removeEventListener("resize", syncStRowArrows);
      endStudioClipState();
      stopStudioSound();
      try { stRowRO?.disconnect?.(); } catch (error) { /* ignore */ }
    });
    watch(
      [studioModel, () => studioTurboAvailable.value, () => studioSizes.value.length,
        () => studioRefMax.value, () => studioInfo.value.writer],
      () => { syncStRowArrows(); },
    );
    const pickStudioModel = (id) => {
      const map = studioRemoveBackground.value
        ? STUDIO_REMOVE_BACKGROUND_MODELS
        : studioImageUpscale.value
          ? STUDIO_IMAGE_UPSCALE_MODELS
          : studioVideoUpscale.value
            ? STUDIO_VIDEO_UPSCALE_MODELS
            : studioVideoInterpolate.value
              ? STUDIO_VIDEO_INTERPOLATE_MODELS
              : studioImageExtend.value
              ? STUDIO_IMAGE_EXTEND_MODELS
              : studioExtend.value
                ? STUDIO_EXTEND_MODELS
                : studioVideo.value
                  ? STUDIO_VIDEO_MODELS
                  : studioAudio.value
                    ? STUDIO_AUDIO_MODELS
                    : studioText.value ? STUDIO_TEXT_MODELS : STUDIO_MODELS;
      if (!map[id]) return;
      const next = studioRemoveBackground.value
        ? studioRemoveBackgroundModelOf(id)
        : studioImageUpscale.value
          ? studioImageUpscaleModelOf(id)
          : studioVideoUpscale.value
            ? studioVideoUpscaleModelOf(id)
            : studioVideoInterpolate.value
              ? studioVideoInterpolateModelOf(id)
              : studioImageExtend.value
              ? studioImageExtendModelOf(id)
              : studioExtend.value
                ? studioExtendModelOf(id)
                : studioVideo.value
                  ? studioVideoModelOf(id)
                  : studioAudio.value
                    ? studioAudioModelOf(id)
                    : studioText.value ? studioTextModelOf(id) : studioModelOf(id);
      const fields = {
        studioModel: id,
        studioSize: next.sizes.includes(data.studioSize) ? data.studioSize : next.size,
        studioTurbo: null,
      };
      if (studioRemoveBackground.value) {
        fields.studioSize = "";
        /* Switching engines resets the tuned sampler plan (and RMBG 3.0's
           cfg override) to the new engine's recipe. */
        fields.studioSampler = "";
        fields.studioScheduler = "";
        fields.studioSteps = 0;
        fields.studioCfg = 0;
        fields.studioBrightness = 0;
      } else if (studioImageUpscale.value) {
        fields.studioSize = "";
        fields.studioUpscaleVariant = studioImageUpscaleVariantIdOf(data.studioUpscaleVariant);
        fields.studioScale = studioImageUpscaleScaleOf(data.studioScale);
      } else if (studioVideoUpscale.value) {
        fields.studioSize = "";
        const nextScale = studioVideoUpscaleScaleOf(id, data.studioScale);
        fields.studioScale = nextScale;
        fields.studioUpscaleVariant = studioVideoUpscaleVariantIdForScale(id, nextScale);
      } else if (studioVideoInterpolate.value) {
        fields.studioSize = "";
        fields.studioScale = studioVideoInterpolateScaleOf(data.studioScale);
        fields.studioUpscaleVariant = studioVideoInterpolateVariantIdOf(id, "");
      } else if (studioImageExtend.value) {
        fields.studioSize = studioImageExtendSizeNow(id, data.studioSize);
      } else if (studioExtend.value) {
        fields.studioSeconds = studioExtendClampAdd(id, data.studioSeconds);
        if (studioExtendSpecOf(id).dmad)
          fields.studioUpscaleVariant = studioExtendDmadVariantIdOf(id, "");
        /* Official drawTune(): a model switch resets the tuned sampler plan
           to the newly picked model's shipped recipe. */
        fields.studioSampler = "";
        fields.studioScheduler = "";
        fields.studioSteps = 0;
      } else if (studioVideo.value) {
        fields.studioSeconds = studioVideoClampSeconds(id, data.studioSeconds);
        if (studioVideoSpecOf(id).dmad)
          fields.studioUpscaleVariant = studioVideoDmadVariantIdOf(id, "");
        /* Like Extend, the open-video composer resets its tuned sampler plan
           when switching models so the new model's shipped recipe is used. */
        fields.studioSampler = "";
        fields.studioScheduler = "";
        fields.studioSteps = 0;
      } else if (studioAudio.value) {
        fields.studioSeconds = studioAudioClampSeconds(id, data.studioSeconds);
      } else if (studioImage.value) {
        /* Open-image composer: reset the tuned plan to the new model's
           shipped recipe (its advanced() field set may differ). */
        fields.studioSampler = "";
        fields.studioScheduler = "";
        fields.studioSteps = 0;
        fields.studioCfg = 0;
      } else if (studioText.value) {
        /* Keep a hand-set max length; an untouched (model default) value
           follows the newly picked model's shipped default. */
        const prevDefault = Number(studioSpec.value.defaultMaxLength) || 0;
        const current = studioTextClampMaxLength(studioModel.value, data.studioMaxLength);
        fields.studioMaxLength = current === prevDefault
          ? studioTextClampMaxLength(id, studioTextSpecOf(id).defaultMaxLength)
          : studioTextClampMaxLength(id, current);
      }
      /* Official fitPicks(): drop picks that no longer fit the model and
         re-role the rest (e.g. H3 references become LTX start/end frames). */
      const rules = studioRemoveBackground.value
        ? studioRemoveBackgroundPickRules(id)
        : studioImageUpscale.value
          ? studioImageUpscalePickRules(id)
          : studioVideoUpscale.value
            ? studioVideoUpscalePickRules(id)
            : studioVideoInterpolate.value
              ? studioVideoInterpolatePickRules(id)
              : studioImageExtend.value
              ? studioImageExtendPickRules(id)
              : studioExtend.value
                ? studioExtendPickRules(id)
                : studioVideo.value
                  ? studioVideoPickRules(id)
                  : studioAudio.value
                    ? studioAudioPickRules(id)
                    : studioText.value ? studioTextPickRules(id) : studioImagePickRules(id);
      const before = studioRefs.value.map((p) => ({ ...p }));
      const kept = fitPicks(before, rules).map(cleanPick);
      if (JSON.stringify(kept) !== JSON.stringify(studioRefs.value.map(cleanPick))) {
        fields.studioRefs = kept;
      }
      /* Global per-model default overrides (Settings → Model Manager).
         Switching model resets the tuned plan to the new model's recipe, so
         apply that model's config overrides here too. Sampling params stay
         reset (0/"") and tuneOf() re-applies its own override. */
      const kind = data.studioKind || "image";
      window.InfCanvas?.prefs?.applyModelParamOverrides?.(kind, id, fields, data);
      patch(fields);
      closeStPop();
      setStudioStatus("");
    };
    const pickStudioRatio = (value) => {
      if (!studioRatios.value.includes(value)) return;
      patch({ studioRatio: value });
      closeStPop();
    };
    const pickStudioSize = (value) => {
      if (studioSizes.value.includes(value)) patch({ studioSize: value });
      closeStPop();
    };
    const setStudioSeconds = (value) => {
      const n = studioExtend.value
        ? studioExtendClampAdd(studioModel.value, value)
        : (studioAudio.value
            ? studioAudioClampSeconds(studioModel.value, value)
            : studioVideoClampSeconds(studioModel.value, value));
      if (n !== studioSeconds.value) patch({ studioSeconds: n });
    };
    /* Native seed input handler: digits only, 10 max; typing a value moves
       the mode to Fixed, clearing it moves back to Randomize. */
    const onStudioSeedInput = (event) => {
      const el = event && event.target ? event.target : null;
      const raw = el ? el.value : event;
      const seed = String(raw ?? "").replace(/\D/g, "").slice(0, 10);
      const mode = studioSeedMode.value;
      const fields = { studioSeed: seed };
      if (seed !== "" && mode === "random") fields.studioSeedMode = "fixed";
      if (seed === "" && mode !== "random") fields.studioSeedMode = "random";
      patch(fields);
      /* Keep the DOM in sync even when the sanitized value is unchanged
         (typing a letter into an empty seed leaves data.studioSeed at ""). */
      if (el && el.value !== seed) el.value = seed;
    };
    const pickStudioSeedMode = (mode) => {
      if (!STUDIO_SEED_MODE_KEYS.includes(mode)) return;
      patch({ studioSeedMode: mode, ...(mode === "random" ? { studioSeed: "" } : {}) });
    };
    const toggleStudioTurbo = () => {
      if (!studioTurboAvailable.value) return;
      patch({ studioTurbo: !studioTurbo.value,
        /* Extend/Video: Turbo switches between two shipped sampling recipes —
           the tuned overrides reset to the new recipe's defaults. */
        ...((studioExtend.value || studioVideo.value || studioImage.value)
          ? { studioSampler: "", studioScheduler: "", studioSteps: 0, studioCfg: 0 } : {}) });
    };
    /* ---- Extend Video options: whole-video / new-clip output, sound
       switch and the Advanced sampler plan (sampler / scheduler / steps),
       matching the official Extend page's controls and its tuneOf() rules. */
    const studioExtendOut = computed(() => (data.studioExtendOut === "new" ? "new" : "join"));
    const pickStudioExtendOut = (value) => {
      patch({ studioExtendOut: value === "new" ? "new" : "join" });
      closeStPop();
    };
    const studioExtendSound = computed(() => data.studioExtendSound !== false);
    const toggleStudioExtendSound = () => patch({ studioExtendSound: !studioExtendSound.value });
    /* Advanced (tune) plan is shared by Extend Video and the open-video
       composer, but each engine has its own sampler recipe and scheduler
       vocabulary: Extend pins its fixed sigma to "pika", open-video to
       "default" (its TUNED sentinel). Dispatch data sources by node kind. */
    /* Advanced (tune) is shared by Extend Video, the open-video composer and
       the open-image composer. Each engine owns its sampler recipe, scheduler
       vocabulary and supported-field whitelist: Extend pins fixed sigma to
       "pika", open-video to "default" (TUNED); open-image uses spec.advanced()
       to hide fields the picked model cannot apply. Dispatch by node kind. */
    const studioTune = computed(() => {
      const fallback = { sampler: "", scheduler: "", steps: 0, cfg: 0, brightness: 0 };
      if (studioVideo.value) {
        return studioVideoTuneOf(studioModel.value, {
          fast: studioTurbo.value,
          refs: studioHasRefs.value,
          variant: studioUpscaleVariant.value,
          sampler: data.studioSampler,
          scheduler: data.studioScheduler,
          steps: data.studioSteps,
        }) || fallback;
      }
      if (studioImage.value) {
        return studioImageTuneOf(studioModel.value, {
          turbo: studioTurbo.value,
          refs: studioHasRefs.value,
          sampler: data.studioSampler,
          scheduler: data.studioScheduler,
          steps: data.studioSteps,
          cfg: data.studioCfg,
        }) || fallback;
      }
      if (studioImageExtend.value) {
        return studioImageExtendTuneOf(studioModel.value, {
          sampler: data.studioSampler,
          scheduler: data.studioScheduler,
          steps: data.studioSteps,
        }) || fallback;
      }
      if (studioRemoveBackground.value) {
        return studioRemoveBackgroundTuneOf(studioModel.value, {
          sampler: data.studioSampler,
          scheduler: data.studioScheduler,
          steps: data.studioSteps,
          cfg: data.studioCfg,
          brightness: data.studioBrightness,
        }) || fallback;
      }
      if (studioImageUpscale.value || studioVideoUpscale.value || studioVideoInterpolate.value) return fallback;
      return studioExtendTuneOf(studioModel.value, {
        turbo: studioTurbo.value,
        variant: studioUpscaleVariant.value,
        sampler: data.studioSampler,
        scheduler: data.studioScheduler,
        steps: data.studioSteps,
      }) || fallback;
    });
    /* Which fields the Advanced card shows. Video/Extend/Image-extend always
       show sampler/scheduler/steps; image follows the model whitelist and
       adds CFG where supported. */
    const studioAdvanced = computed(() => (studioRemoveBackground.value
      ? studioRemoveBackgroundAdvancedOf(studioModel.value)
      : (studioImage.value
          ? studioImageAdvancedOf(studioModel.value, studioTurbo.value)
          : ["sampler", "scheduler", "steps"])));
    const studioTuneAvailable = computed(() => studioImage.value || studioVideo.value || studioExtend.value
      || studioImageExtend.value || (studioRemoveBackground.value && !!studioSpec.value.sampled));
    const studioSamplerOptions = computed(() => studioVideo.value
      ? STUDIO_VIDEO_SAMPLERS
      : (studioImage.value || studioImageExtend.value || studioRemoveBackground.value) ? STUDIO_IMAGE_SAMPLERS
        : STUDIO_EXTEND_SAMPLERS);
    const studioSchedulerOptions = computed(() => studioVideo.value
      ? studioVideoSchedulersOf(studioModel.value)
      : (studioImage.value || studioImageExtend.value || studioRemoveBackground.value) ? STUDIO_IMAGE_SCHEDULERS
        : studioExtendSchedulersOf(studioModel.value));
    const studioSchedulerLabel = (name) => ((name === "pika" || name === "default")
      ? t("studio.extendSchedulerDefault") : name);
    const pickStudioSampler = (name) => {
      if (!studioSamplerOptions.value.includes(name)) return;
      patch({ studioSampler: name });
    };
    const pickStudioScheduler = (name) => {
      if (!studioSchedulerOptions.value.includes(name)) return;
      /* Official setScheduler(): a fixed-sigma scheduler pins its shipped
         step count (Extend's "pika" = 6, open-video's "default" = the model
         recipe); switching away leaves steps free. Images have no pinned
         scheduler, so this branch never fires for them. */
      const fixed = studioVideo.value ? "default" : "pika";
      patch({ studioScheduler: name, ...(name === fixed ? { studioSteps: 0 } : {}) });
    };
    const onStudioStepsInput = (event) => {
      const el = event && event.target ? event.target : null;
      const digits = String(el ? el.value : event).replace(/\D/g, "").slice(0, 3);
      let base;
      if (studioVideo.value) base = studioVideoTuneOf(studioModel.value, {
        fast: studioTurbo.value, refs: studioHasRefs.value, variant: studioUpscaleVariant.value,
      });
      else if (studioImage.value) base = studioImageTuneOf(studioModel.value, {
        turbo: studioTurbo.value, refs: studioHasRefs.value,
      });
      else if (studioImageExtend.value) base = studioImageExtendTuneOf(studioModel.value);
      else if (studioRemoveBackground.value) base = studioRemoveBackgroundTuneOf(studioModel.value);
      else base = studioExtendTuneOf(studioModel.value, { turbo: studioTurbo.value, variant: studioUpscaleVariant.value });
      base = base || { sampler: "", scheduler: "", steps: 0 };
      const wanted = digits === "" ? base.steps : Math.min(100, Math.max(1, Number(digits)));
      const fields = { studioSteps: digits === "" ? 0 : wanted };
      const fixed = studioVideo.value ? "default" : "pika";
      /* Typing a non-recipe step count while a fixed-sigma scheduler is
         active falls back to the first regular scheduler. */
      if (studioTune.value.scheduler === fixed && wanted !== base.steps) fields.studioScheduler = "simple";
      patch(fields);
      if (el && el.value !== digits) el.value = digits;
    };
    const onStudioCfgInput = (event) => {
      const el = event && event.target ? event.target : null;
      const raw = String(el ? el.value : event).replace(/[^\d.]/g, "").slice(0, 5);
      const parts = raw.split(".");
      const digits = parts.length > 1 ? parts[0] + "." + parts.slice(1).join("") : raw;
      const base = (studioRemoveBackground.value
        ? studioRemoveBackgroundTuneOf(studioModel.value)
        : studioImageTuneOf(studioModel.value, { turbo: studioTurbo.value, refs: studioHasRefs.value })) || { cfg: 0 };
      const n = Number(digits);
      const valid = digits !== "" && digits !== "." && Number.isFinite(n);
      const wanted = valid ? Math.min(100, Math.max(0.1, Math.round(n * 10) / 10)) : base.cfg;
      patch({ studioCfg: valid ? wanted : 0 });
      if (el && el.value !== digits) el.value = digits;
    };
    /* ---- RMBG 3.0 matte prompt (official guide) ----
       The subject_note box is always visible; the vision-model writer
       reads it (may stay empty: the model decides what is solid and what
       is see-through from the picture alone). The eye button overwrites
       the box with a MOSS 9B reverse-prompt draft. */
    const studioRmbg3 = computed(() => studioRemoveBackground.value && studioModel.value === "rmbg3");
    const studioRmbg3Note = computed(() => String(data.studioRmbg3Note || ""));
    const setStudioRmbg3Note = (value) => patch({ studioRmbg3Note: String(value ?? "") });
    /* ---- Enhance (native enhancePressed / putEnhanced / sayUndo) ---- */    /* ---- Enhance (native enhancePressed / putEnhanced / sayUndo) ---- */
    const studioCleanup = computed(() => !!data.studioCleanup);
    const toggleStudioCleanup = () => patch({ studioCleanup: !studioCleanup.value });
    /* ---- MOSS Image (plain generation only) extra controls. The icon switch
       is ON for SFT (default) and OFF for Base; both switches are hidden in
       edit mode and the graph forces SFT there. SLG is a manual switch; with
       refs it is forced on (legacy recipe). */
    const studioMossPlain = computed(() => studioImage.value
      && studioModel.value === "moss" && !studioHasRefs.value);
    const studioMossBase = computed(() => !!data.studioMossBase);
    const studioMossSft = computed(() => !studioMossBase.value);
    const toggleStudioMossBase = () => {
      if (!studioMossPlain.value) return;
      patch({ studioMossBase: !studioMossBase.value });
    };
    const studioMossSlgAvailable = computed(() => studioImage.value
      && studioModel.value === "moss" && !studioHasRefs.value);
    const studioMossSlg = computed(() => !!data.studioMossSlg || studioHasRefs.value);
    const toggleStudioMossSlg = () => {
      if (!studioMossSlgAvailable.value || studioHasRefs.value) return;
      patch({ studioMossSlg: !data.studioMossSlg });
    };
    const studioRunning = computed(() => data.status === "running");
    /* Connection / reference validity for the active model: a rejected wire
       (kept connected, never cut) or a pick violating the model rules blocks
       Generate and shows the same warning text as the pick pipeline. */
    const studioRunIssue = computed(() => {
      const wire = stWireIssues.value.find((it) => it && it.key);
      if (wire) return { key: wire.key, params: wire.params || {} };
      const rules = studioPickRules.value;
      if (!rules) return null;
      const list = studioRefs.value.map((p, i) => normalizePick(p, i, rules));
      return picturesIssue(rules, list, studioSeconds.value);
    });
    const studioRunStatus = computed(() => {
      if (data.status === "running") return data.genPhaseText || t("studio.generating");
      const issue = studioRunIssue.value;
      if (issue) return t(issue.key, issue.params || {});
      if (stStatus.value) return stStatus.value;
      if (data.status === "error" && data.error) return String(data.error);
      return "";
    });
    const applyPendingEnhanced = () => {
      if (!stPendingEnhanced.value) return;
      stUndo.value = studioPromptValue.value;
      setField("prompt", stPendingEnhanced.value);
      stPendingEnhanced.value = "";
      stStatus.value = "";
      stStatusBad.value = false;
    };
    const undoStudioEnhance = () => {
      if (stUndo.value == null) return;
      setField("prompt", stUndo.value);
      stUndo.value = null;
      stStatus.value = "";
      stStatusBad.value = false;
    };
    /* Extend the Picture readers (Enhance / Describe) run a small text graph
       that loads the picture through LoadImage, which only reads input/:
       generated outputs are copied in first, like the run's ensureStudioRef. */
    const studioImageExtendInput = async (pick) => {
      const subfolder = pick.subfolder || "";
      const filename = pick.filename || pick.name;
      const type = pick.type || "input";
      if (type === "input") return (subfolder ? subfolder + "/" : "") + filename;
      const api = window.comfyAPI?.api?.api;
      if (!api?.fetchApi) throw new Error(t("studio.refUnreadable"));
      const res = await api.fetchApi("/infcanvas/media/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename, subfolder, type }),
      });
      if (res?.ok) {
        const payload = await res.json();
        const next = payload?.asset;
        if (next?.filename) return (next.subfolder ? next.subfolder + "/" : "") + next.filename;
      }
      throw new Error(t("studio.refUnreadable"));
    };
    const stDescribing = ref(false);
    const studioDescribe = async () => {
      if (stDescribing.value || stEnhancing.value) return;
      const pick = studioImageExtendPick.value;
      if (!pick) { setStudioStatus(t("studio.imageExtendNeedPicture"), true); return; }
      const wrong = studioRunIssue.value;
      if (wrong) { setStudioStatus(t(wrong.key, wrong.params || {}), true); return; }
      stDescribing.value = true;
      stStatus.value = t("studio.imageExtendDescribing");
      stStatusBad.value = false;
      try {
        const file = await studioImageExtendInput(pick);
        const text = await NS.studio?.describe?.(file);
        if (!text) throw new Error(t("studio.noEnhanced"));
        stUndo.value = "";
        stPendingEnhanced.value = "";
        setField("prompt", text);
        stStatus.value = "";
        stStatusBad.value = false;
      } catch (error) {
        setStudioStatus(t("studio.enhanceFailed") + "：" + String(error?.message || error), true);
      } finally {
        stDescribing.value = false;
      }
    };
    /* RMBG 3.0 subject note reverse-prompt: the MOSS 9B reader looks at the
       wired picture and overwrites the note box with one sentence about
       materials and see-through parts; the draft stays editable. */
    const stRmbg3Describing = ref(false);
    const studioRmbg3Describe = async () => {
      if (stRmbg3Describing.value || stEnhancing.value) return;
      if (!studioRmbg3.value) return;
      const pick = studioRefs.value.find((p) => p.kind === "image" || !p.kind) || null;
      if (!pick) { setStudioStatus(t("studio.needsImage", { model: studioInfo.value.name }), true); return; }
      const wrong = studioRunIssue.value;
      if (wrong) { setStudioStatus(t(wrong.key, wrong.params || {}), true); return; }
      stRmbg3Describing.value = true;
      stStatus.value = t("studio.rmbg3Describing");
      stStatusBad.value = false;
      try {
        const file = await studioImageExtendInput(pick);
        const text = await NS.studio?.removeBackgroundNote?.(file);
        if (!text) throw new Error(t("studio.noEnhanced"));
        setStudioRmbg3Note(String(text).trim());
        stUndo.value = "";
        stPendingEnhanced.value = "";
        stStatus.value = "";
        stStatusBad.value = false;
      } catch (error) {
        setStudioStatus(t("studio.rmbg3DescribeFailed") + "：" + String(error?.message || error), true);
      } finally {
        stRmbg3Describing.value = false;
      }
    };
    /* Build the enhance target from this node's live state. Registered on
       NS.studio so the agent's enhance command computes the exact same target
       as the Enhance button (shared source of truth, no duplicate mapping).
       Returns { target } on success or { error } when a required pick is absent. */
    const buildEnhanceTarget = async () => {
      const given = studioVideo.value ? studioVideoRefsFor(data) : null;
      if (studioImageExtend.value) {
        const pick = studioImageExtendPick.value;
        if (!pick) return { error: "studio.imageExtendNeedPicture" };
        return { target: { extend: true, file: await studioImageExtendInput(pick) } };
      }
      const target = studioAudio.value
        ? { audio: true, model: studioModel.value, seconds: studioSeconds.value }
        : (studioExtend.value ? null : (studioVideo.value ? {
            model: studioModel.value,
            width: studioDims.value[0],
            height: studioDims.value[1],
            seconds: studioSeconds.value,
            start: given.start,
            end: given.end,
            refs: given.refs,
          } : (STUDIO_IMAGE_ENHANCE_WITH_REFS.includes(studioModel.value)
            ? {
                image: true,
                model: studioModel.value,
                refs: studioRefs.value.map((r) => r.name).filter(Boolean),
              }
            : null)));
      return { target };
    };
    onMounted(() => NS.studio?.registerTargetBuilder?.(props.id, buildEnhanceTarget));
    onBeforeUnmount(() => NS.studio?.unregisterTargetBuilder?.(props.id));

    const studioEnhance = async () => {
      if (stEnhancing.value || stDescribing.value) return;
      const prompt = String(studioPromptValue.value || "").trim();
      if (!prompt) { setStudioStatus(t("studio.writeFirst"), true); return; }
      const wrong = studioRunIssue.value;
      if (wrong) { setStudioStatus(t(wrong.key, wrong.params || {}), true); return; }
      const typed = studioPromptValue.value;
      stEnhancing.value = true;
      stStatus.value = "";
      stStatusBad.value = false;
      try {
        const built = await buildEnhanceTarget();
        if (built.error) { setStudioStatus(t(built.error), true); return; }
        const target = built.target;
        const text = await NS.studio?.enhance?.(prompt, 0, target);
        if (!text) throw new Error(t("studio.noEnhanced"));
        if (studioPromptValue.value !== typed) {
          stPendingEnhanced.value = text;
          stStatus.value = t("studio.enhanceEdited");
          stStatusBad.value = false;
          return;
        }
        stUndo.value = studioPromptValue.value;
        setField("prompt", text);
        stStatus.value = "";
        stStatusBad.value = false;
      } catch (error) {
        setStudioStatus(t("studio.enhanceFailed") + "：" + String(error?.message || error), true);
      } finally {
        stEnhancing.value = false;
      }
    };
    const studioRun = () => {
      closeStPop();
      if (studioRunning.value) return;
      const cover = studioAudio.value && hasAudioRef(data);
      /* Extend Video: an empty prompt means "carry on as is" (h3Prompt
         supplies the default sentence), exactly like the official page.
         Extend the Picture describes the picture automatically instead. */
      if (!cover && !studioExtend.value && !studioImageExtend.value && !studioRemoveBackground.value && !studioImageUpscale.value && !studioVideoUpscale.value && !studioVideoInterpolate.value && !String(studioPromptValue.value || "").trim()) {
        setStudioStatus(t("studio.writeFirst"), true);
        return;
      }
      const wrong = studioRunIssue.value;
      if (wrong) { setStudioStatus(t(wrong.key, wrong.params || {}), true); return; }
      stStatus.value = "";
      stStatusBad.value = false;
      run();
    };
    const studioCancel = () => cancelGen();
    /* ---- Studio reference area (official Image and Video Studio port):
       pic-strip rows + role menu + openClip() trim dialog + hover audio
       preview. References arrive from wired media only; removing a pick
       disconnects the matching edge. ---- */
    const studioSayIssue = (key, params) => setStudioStatus(t(key, params), true);
    /* Official sayPicks(): picturesProblem() wins over the optional note. */
    const commitStudioPicks = (list, message = "") => {
      patch({ studioRefs: list.map(cleanPick) });
      const rules = studioPickRules.value;
      const wrong = picturesIssue(rules, list.map((p, i) => normalizePick(p, i, rules)), studioSeconds.value);
      setStudioStatus(wrong ? t(wrong.key, wrong.params) : message, !!wrong);
    };
    /* Official roomFor()/fitSpan() subtract every pick but the edited one;
       computed rows are fresh copies, so exclude by id instead of identity. */
    const otherStudioRefs = (id) => studioRefs.value.filter((r) => r.id !== id);
    /* Official useAs()/detach(): a role swap exchanges the pick that held the
       target role; removing keeps the rest as they are (problems reported).
       Removing a wired pick also disconnects its source edge, so the source
       stops feeding this node and the mirror does not bring the pick back. */
    const dropStudioWires = (ids) => {
      const sources = new Set();
      for (const id of ids || []) {
        const value = String(id || "");
        if (value.startsWith("wire_")) sources.add(value.slice(5));
      }
      if (!sources.size) return;
      const edges = NS.flow?.edgesOf?.() || [];
      const cut = edges
        .filter((edge) => edge && edge.target === props.id && sources.has(edge.source))
        .map((edge) => edge.id);
      if (cut.length) NS.flow?.removeEdges?.(cut);
    };
    const removeStudioPick = (id) => {
      if (studioSoundPick?.id === id) stopStudioSound();
      dropStudioWires([id]);
      commitStudioPicks(studioRefs.value.filter((p) => p.id !== id), "");
    };
    const clearStudioRefs = () => {
      stopStudioSound();
      closeStPop();
      dropStudioWires(studioRefs.value.map((p) => p.id));
      commitStudioPicks([], "");
    };
    const useAsStudioRef = (id, role) => {
      const m = studioPickRules.value;
      const list = studioRefs.value.map((p) => ({ ...p }));
      const pick = list.find((p) => p.id === id);
      if (!pick || pick.role === role || !rolesFor(m).includes(role)) return;
      if (role === "ref" && refsFull(list, m)) { studioSayIssue("studio.refsFull", { max: m.refs }); return; }
      const other = role === "ref" ? null : list.find((p) => p.role === role);
      if (other) other.role = pick.role;
      pick.role = role;
      commitStudioPicks(list, "");
    };
    const studioRolePick = computed(() => studioRefs.value.find((p) => p.id === stRoleId.value) || null);
    const studioUseLabel = computed(() => t("studio.useAs"));
    const openStudioRole = (pick, event) => {
      if (stPop.value === "role" && stRoleId.value === pick.id) { closeStPop(); return; }
      if (stPop.value === "clip") endStudioClipState();
      stopStudioSound();
      const at = event?.currentTarget?.closest?.(".pic-thumb")?.getBoundingClientRect?.();
      if (!at) return;
      stRoleId.value = pick.id;
      stPop.value = "role";
      stPopStyle.value = {
        ...stPopLocal(Math.max(8, at.left), 0),
        visibility: "hidden",
      };
      placeStPop("role", at);
    };
    const pickStudioRole = (role) => {
      const id = stRoleId.value;
      closeStPop();
      useAsStudioRef(id, role);
    };
    /* Hover audio preview (official soundPlayer / playSound / stopSound). */
    const onStudioSoundTime = () => {
      const el = studioSoundEl;
      if (!studioSoundPick || !el) return;
      if (el.currentTime >= Number(studioSoundPick.to || 0)) stopStudioSound();
    };
    const stopStudioSound = () => {
      studioSoundPick = null;
      const el = studioSoundEl;
      if (!el) return;
      el.removeEventListener("timeupdate", onStudioSoundTime);
      try { el.pause(); } catch (error) { /* optional */ }
    };
    const playStudioSound = (pick) => {
      if (!pick || !pick.url || stPop.value === "clip") return;
      if (studioSoundPick === pick && studioSoundEl && !studioSoundEl.paused) return;
      stopStudioSound();
      if (!studioSoundEl) studioSoundEl = new Audio();
      studioSoundEl.src = pick.url;
      studioSoundPick = pick;
      try { studioSoundEl.currentTime = Number(pick.from) || 0; } catch (error) { /* optional */ }
      studioSoundEl.addEventListener("timeupdate", onStudioSoundTime);
      const played = studioSoundEl.play?.();
      if (played && typeof played.catch === "function") played.catch(() => {});
    };
    /* ---- Metadata repair for clips that arrive without size/duration ----
       Wired sources (and generated results) only carry a URL: probe the
       media element once so the thumbnail badge shows seconds and the trim
       dialog has w x h + duration, exactly like a locally added clip. The
       "Use this video's sound" check is probed lazily when the clip dialog
       opens (it fetches the file). ---- */
    const studioMetaCache = new Map();
    const probeStudioClipMeta = (url, kind) => {
      const key = kind + "|" + url;
      if (!studioMetaCache.has(key)) {
        studioMetaCache.set(key, clipMeta(url, kind === "audio" ? "audio" : "video"));
      }
      return studioMetaCache.get(key);
    };
    const rawStudioRefs = () => (Array.isArray(data.studioRefs) ? data.studioRefs : []);
    const studioPickNeeds = (pick, raw) => ({
      meta: pick.kind === "audio"
        ? !(Number(pick.duration) > 0)
        : pick.kind === "video" && (!(Number(pick.w) > 0 && Number(pick.h) > 0) || !(Number(pick.duration) > 0)),
      heard: pick.kind === "video" && (!raw || raw.heard === undefined),
    });
    const writeStudioPickMeta = (id, fields) => {
      const raw = rawStudioRefs();
      const at = raw.findIndex((r) => r && r.id === id);
      const view = studioRefs.value.find((r) => r.id === id);
      if (at < 0 || !view) return;
      const next = raw.slice();
      next[at] = cleanPick({ ...view, ...fields });
      patch({ studioRefs: next }, { silent: true });
    };
    const refineStudioPick = async (id, withSound = false) => {
      const pick = studioRefs.value.find((r) => r.id === id);
      if (!pick || pick.kind === "image" || !pick.url) return;
      const raw = rawStudioRefs().find((r) => r && r.id === id);
      const need = studioPickNeeds(pick, raw);
      if (!need.meta && !(withSound && need.heard)) return;
      const fields = {};
      if (need.meta) {
        const meta = await probeStudioClipMeta(pick.url, pick.kind);
        if (!meta) return;
        if (pick.kind === "audio") {
          if (!(meta.duration > 0)) return;
          fields.duration = meta.duration;
          if (!(pick.to > 0)) { fields.from = 0; fields.to = meta.duration; }
        } else {
          if (meta.w > 0 && meta.h > 0) { fields.w = meta.w; fields.h = meta.h; }
          if (meta.duration > 0) {
            fields.duration = meta.duration;
            if (!(pick.to > 0)) { fields.from = 0; fields.to = meta.duration; }
          }
          if (!Object.keys(fields).length) return;
        }
      }
      if (withSound && need.heard) {
        const heard = await soundIn(pick.url);
        fields.heard = !!heard;
        if (heard && raw && raw.sound === undefined) fields.sound = true;
      }
      if (!Object.keys(fields).length) return;
      if (!studioRefs.value.some((r) => r.id === id)) return;
      writeStudioPickMeta(id, fields);
    };
    let studioRefineRunning = false;
    const studioRefineQueue = [];
    const studioRefineTried = new Set();
    const pumpStudioRefine = async () => {
      if (studioRefineRunning) return;
      studioRefineRunning = true;
      while (studioRefineQueue.length) {
        const id = studioRefineQueue.shift();
        try { await refineStudioPick(id, true); } catch (error) { /* optional */ }
      }
      studioRefineRunning = false;
    };
    const queueStudioRefine = () => {
      const raw = rawStudioRefs();
      for (const pick of studioRefs.value) {
        if (pick.kind === "image" || !pick.url) continue;
        const needs = studioPickNeeds(pick, raw.find((r) => r && r.id === pick.id));
        if (!needs.meta) continue;
        const key = pick.id + "|" + pick.url;
        if (studioRefineTried.has(key)) continue;
        studioRefineTried.add(key);
        studioRefineQueue.push(pick.id);
      }
      pumpStudioRefine();
    };
    const ensureStudioClipMeta = async (pick) => {
      if (!pick) return pick;
      try { await refineStudioPick(pick.id, false); } catch (error) { /* optional */ }
      const current = studioRefs.value.find((r) => r.id === pick.id) || pick;
      /* Sound-track probe fetches the file: never block the dialog on it,
         let the checkbox appear as soon as the probe answers. */
      if (current.kind === "video") refineStudioPick(current.id, true).catch(() => {});
      return current;
    };
    watch(studioRefs, () => queueStudioRefine(), { immediate: true });
    /* Official trimBar(): styles derive from trimFrom/trimTo refs, the stored
       span is written back on drag end / keyboard change (commitStudioTrim). */
    const studioClipPick = computed(() => {
      if (!stClipId.value) return null;
      const found = studioRefs.value.find((r) => r.id === stClipId.value);
      if (!found) return null;
      return { ...found, from: trimFrom.value, to: trimTo.value };
    });
    const studioClipRules = computed(() => {
      const p = studioClipPick.value;
      if (!p) return null;
      return isSound(p) ? (studioPickRules.value.audios || null) : (studioPickRules.value.clips || null);
    });
    const studioTrimPct = (n) => {
      const p = studioClipPick.value;
      const total = Number(p?.duration) || 0;
      if (!(total > 0)) return "0%";
      return `${(Number(n) / total) * 100}%`;
    };
    const studioTrimKeepStyle = computed(() => {
      const p = studioClipPick.value;
      return p ? { left: studioTrimPct(p.from), width: studioTrimPct(p.to - p.from) } : {};
    });
    const studioTrimOffStyle = (side) => {
      const p = studioClipPick.value;
      if (!p) return {};
      return side === "start"
        ? { left: "0%", width: studioTrimPct(p.from) }
        : { left: studioTrimPct(p.to) };
    };
    const studioTrimGripStyle = (edge) => {
      const p = studioClipPick.value;
      if (!p) return {};
      return { left: studioTrimPct(edge === "start" ? p.from : p.to) };
    };
    const studioTrimPlayStyle = computed(() => {
      const p = studioClipPick.value;
      return p ? { left: studioTrimPct(trimTime.value) } : {};
    });
    const studioTrimNote = computed(() => {
      const p = studioClipPick.value;
      return p
        ? { length: lengthOf(p).toFixed(1), range: `${clockText(p.from)} – ${clockText(p.to)}` }
        : { length: "0.0", range: "" };
    });
    const studioTrimTitle = computed(() => {
      const c = studioClipRules.value;
      return c ? t("studio.trimRange", { min: c.each[0], max: c.each[1], total: c.total }) : "";
    });
    const studioClipLabel = computed(() => (studioPickViews.value.find((v) => v.id === stClipId.value) || {}).label || "");
    const studioClipPlayerHeight = computed(() => {
      const p = studioClipPick.value;
      if (!p) return undefined;
      const h = Number(p.w) > 0 && Number(p.h) > 0 ? Math.min(240, (360 * Number(p.h)) / Number(p.w)) : null;
      return h == null ? "240px" : `${Math.round(h)}px`;
    });
    const studioTrimAria = computed(() => {
      const p = studioClipPick.value;
      const c = studioClipRules.value;
      if (!p || !c) return { start: {}, end: {} };
      const min = c.each[0];
      const top = topOf(p);
      const most = Math.min(top, roomFor(otherStudioRefs(p.id), p, c));
      const span = (lo, hi, now) => ({
        "aria-valuemin": tenth(lo).toFixed(1),
        "aria-valuemax": tenth(hi).toFixed(1),
        "aria-valuenow": now.toFixed(1),
        "aria-valuetext": clockText(now),
      });
      return {
        start: span(Math.max(0, p.to - most), p.to - min, p.from),
        end: span(p.from + min, Math.min(top, p.from + most), p.to),
      };
    });
    const commitStudioTrim = () => {
      const p = studioClipPick.value;
      if (!p) return;
      const id = p.id;
      const from = tenth(p.from);
      const to = tenth(p.to);
      const next = studioRefs.value.map((r) => (r.id === id ? cleanPick({ ...r, from, to }) : cleanPick(r)));
      patch({ studioRefs: next });
    };
    const studioTrimSeek = (t) => {
      const at = Math.max(0, Number(t) || 0);
      trimTime.value = at;
      const pl = trimPlayerEl.value;
      if (!pl) return;
      try {
        const max = Number.isFinite(pl.duration) && pl.duration > 0 ? Math.max(0, pl.duration - 0.01) : at;
        pl.currentTime = Math.min(at, max);
      } catch (error) { /* optional */ }
    };
    const studioTrimMoveEdge = (edge, t) => {
      const p = studioClipPick.value;
      const c = studioClipRules.value;
      if (!p || !c) return;
      const moved = trimMoveEdge(p, otherStudioRefs(p.id), c, edge, t);
      if (moved.from != null) trimFrom.value = moved.from;
      if (moved.to != null) trimTo.value = moved.to;
    };
    const studioTrimMoveSpan = (start) => {
      const p = studioClipPick.value;
      if (!p) return;
      const moved = trimMoveSpan(p, start);
      trimFrom.value = moved.from;
      trimTo.value = moved.to;
    };
    /* Official changed(edge): preview the edge being moved (end previews the
       last second so the frame is visible). */
    const studioTrimChanged = (edge) => {
      const p = studioClipPick.value;
      if (!p) return;
      studioTrimSeek(edge === "end" ? Math.max(p.from, p.to - 1) : p.from);
    };
    const studioTrimTimeAt = (event, bar) => {
      const p = studioClipPick.value;
      const rail = bar?.querySelector?.(".trim-rail") || bar;
      const box = rail?.getBoundingClientRect?.();
      if (!p || !box || !box.width) return 0;
      return Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * (Number(p.duration) || 0);
    };
    const onStudioTrimDown = (event) => {
      if (event.button !== 0) return;
      const p = studioClipPick.value;
      const c = studioClipRules.value;
      const bar = event.currentTarget;
      if (!p || !c || !bar) return;
      const player = trimPlayerEl.value;
      const t = studioTrimTimeAt(event, bar);
      const grip = event.target?.closest?.(".trim-grip")?.dataset?.edge;
      if (grip) {
        trimDrag = { edge: grip, from: t - (grip === "start" ? p.from : p.to), played: !!player && !player.paused };
      } else if (t >= p.from && t <= p.to) {
        trimDrag = { span: true, from: t - p.from, played: !!player && !player.paused };
      } else {
        trimDrag = { edge: Math.abs(t - p.from) <= Math.abs(t - p.to) ? "start" : "end", from: 0, played: !!player && !player.paused };
        studioTrimMoveEdge(trimDrag.edge, t);
      }
      try { bar.setPointerCapture?.(event.pointerId); } catch (error) { /* optional */ }
      try { player?.pause?.(); } catch (error) { /* optional */ }
      studioTrimChanged(trimDrag.edge);
    };
    const onStudioTrimMove = (event) => {
      if (!trimDrag) return;
      const p = studioClipPick.value;
      const bar = event.currentTarget;
      if (!p || !bar) return;
      const t = studioTrimTimeAt(event, bar) - trimDrag.from;
      if (trimDrag.span) studioTrimMoveSpan(t);
      else studioTrimMoveEdge(trimDrag.edge, t);
      studioTrimChanged(trimDrag.edge);
    };
    const endStudioTrimDrag = () => {
      if (!trimDrag) return;
      const played = trimDrag.played;
      const p = studioClipPick.value;
      trimDrag = null;
      if (!p) return;
      /* Official endDrag(): back to the kept start; resume if it was playing. */
      studioTrimSeek(p.from);
      commitStudioTrim();
      if (played) {
        const resumed = trimPlayerEl.value?.play?.();
        if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
      }
    };
    const onStudioTrimUp = () => endStudioTrimDrag();
    const onStudioTrimCancel = () => endStudioTrimDrag();
    const onStudioTrimKey = (event) => {
      const edge = event.target?.dataset?.edge;
      if (!edge) return;
      const p = studioClipPick.value;
      if (!p) return;
      const now = edge === "start" ? p.from : p.to;
      const step = event.shiftKey ? 1 : 0.1;
      const next = {
        ArrowLeft: now - step,
        ArrowDown: now - step,
        ArrowRight: now + step,
        ArrowUp: now + step,
        PageDown: now - 1,
        PageUp: now + 1,
        Home: 0,
        End: p.duration,
      }[event.key];
      if (next == null) return;
      event.preventDefault();
      studioTrimMoveEdge(edge, next);
      studioTrimChanged(edge);
      commitStudioTrim();
    };
    /* Official follow() loop: keep the preview inside the kept span while it
       plays and move the playhead line with the player clock. */
    const onStudioPlayerPlay = () => {
      if (trimFollowing) return;
      trimFollowing = true;
      const tick = () => {
        const p = studioClipPick.value;
        const pl = trimPlayerEl.value;
        if (!p || !pl || !trimFollowing) { trimFollowing = false; trimFollow = 0; return; }
        if (!trimDrag) {
          if (pl.currentTime >= p.to || pl.currentTime < p.from - 0.3) studioTrimSeek(p.from);
          else trimTime.value = pl.currentTime;
        }
        if (!pl.paused && pl.isConnected) trimFollow = requestAnimationFrame(tick);
        else { trimFollowing = false; trimFollow = 0; }
      };
      trimFollow = requestAnimationFrame(tick);
    };
    const onStudioPlayerTime = () => {
      if (trimDrag) return;
      const pl = trimPlayerEl.value;
      if (pl) trimTime.value = pl.currentTime;
    };
    const onStudioPlayerSeek = () => {
      const pl = trimPlayerEl.value;
      if (pl) trimTime.value = pl.currentTime;
    };
    const setStudioClipSound = (value) => {
      const p = studioClipPick.value;
      if (!p) return;
      const next = studioRefs.value.map((r) => (r.id === p.id ? cleanPick({ ...r, sound: !!value }) : cleanPick(r)));
      patch({ studioRefs: next });
    };
    const endStudioClipState = () => {
      trimFollowing = false;
      if (trimFollow) { cancelAnimationFrame(trimFollow); trimFollow = 0; }
      trimDrag = null;
      try { trimFilmRO?.disconnect?.(); } catch (error) { /* optional */ }
      trimFilmRO = null;
      stClipId.value = "";
      trimTime.value = 0;
    };
    /* Official openClip(): clamp the span with fitSpan, open the dialog above
       the thumbnail, paint the film strip + waveform, focus the start grip. */
    const openStudioClip = async (pick, event) => {
      if (!pick) return;
      if (stPop.value === "clip" && stClipId.value === pick.id) { closeStPop(); return; }
      const at = event?.currentTarget?.closest?.(".pic-thumb")?.getBoundingClientRect?.();
      if (!at) return;
      if (stPop.value === "clip") endStudioClipState();
      stopStudioSound();
      const current = await ensureStudioClipMeta(pick);
      const rules = isSound(current) ? studioPickRules.value.audios : studioPickRules.value.clips;
      if (!rules) return;
      if (stPop.value === "clip" && stClipId.value === current.id) return;
      if (stPop.value === "clip") endStudioClipState();
      stopStudioSound();
      const width = stPopSize("clip");
      const draft = { ...current };
      fitSpan(draft, otherStudioRefs(current.id), rules);
      trimFrom.value = draft.from;
      trimTo.value = draft.to;
      trimTime.value = draft.from;
      stClipId.value = current.id;
      stPop.value = "clip";
      stPopStyle.value = {
        ...stPopLocal(Math.max(8, Math.min(at.left, window.innerWidth - width - 8)), 0),
        width: width + "px",
        visibility: "hidden",
      };
      nextTick(() => {
        const el = stPopEl.value;
        if (!el || stPop.value !== "clip") return;
        const rect = el.getBoundingClientRect();
        stPopStyle.value = {
          ...stPopLocal(
            Math.max(8, Math.min(at.left, window.innerWidth - (rect.width || width) - 8)),
            Math.max(8, at.top - rect.height - 6),
          ),
          width: width + "px",
        };
        const film = trimFilmEl.value;
        if (film) {
          const current = studioClipPick.value;
          if (current) drawStrip(film, current, current.url).catch(() => {});
          try {
            trimFilmRO?.disconnect?.();
            trimFilmRO = new ResizeObserver(() => {
              const d = studioClipPick.value;
              const f = trimFilmEl.value;
              if (!d || !f || !f.isConnected) {
                try { trimFilmRO?.disconnect?.(); } catch (error) { /* optional */ }
                trimFilmRO = null;
                return;
              }
              drawStrip(f, d, d.url).catch(() => {});
            });
            trimFilmRO.observe(film);
          } catch (error) { trimFilmRO = null; }
        }
        el.querySelector?.(".trim-grip.from")?.focus?.();
      });
      if (tenth(draft.from) !== tenth(current.from) || tenth(draft.to) !== tenth(current.to)) commitStudioTrim();
    };
    watch(studioRefs, (list) => {
      if (studioSoundPick && !list.some((p) => p.id === studioSoundPick.id)) stopStudioSound();
      if (stPop.value === "clip" && stClipId.value && !list.some((p) => p.id === stClipId.value)) closeStPop();
    });
    const sizePresets = [
      { value: "512x512", label: "512×512" },
      { value: "512x768", label: "512×768" },
      { value: "768x512", label: "768×512" },
      { value: "768x768", label: "768×768" },
      { value: "1024x1024", label: "1024×1024" },
      { value: "1024x576", label: "1024×576" },
      { value: "1280x720", label: "1280×720" },
      { value: "1920x1080", label: "1920×1080" },
    ];
    const sizeValue = computed(() => (data.width || 512) + "x" + (data.height || 512));
    const setSize = (value) => {
      const [w, h] = String(value).split("x").map(Number);
      if (w > 0 && h > 0) patch({ width: w, height: h });
    };
    /* ---- video-generator panel data (reference video node layout) ----
       Only the VIDEO generator uses the four-mode / wired-assets panel;
       image & audio generators keep the original compact panel. */
    const isGenVideo = computed(() => isGen.value && kind.value === "video");
    const videoModes = VIDEO_MODES;
    const videoMode = computed(() => data.videoMode || "cat.textToVideo");
    /* Switching mode NEVER touches wires. Availability is decided by the
       assets already wired in (modeAvailable), and the tab UI disables the
       modes that don't fit. This guard only back-stops programmatic calls. */
    const setVideoMode = (mode) => {
      if (!modeAvailable(mode)) {
        NS.api?.toast?.("warning", t("wire.modeUnavailable"), modeReason(mode));
        return;
      }
      patch({ videoMode: mode });
    };
    /* Assets wired into ANY generator: follow incoming edges live so the
       thumbnail row updates when the user connects/disconnects a source.
       Shared by the video, image and audio panels — the text generator takes
       no media at all, and a wired text node is a PROMPT, never an asset. */
    const incomingAssets = computed(() => {
      if (!isGen.value && !isGenText.value) return [];
      const nodes = NS.flow?.nodesOf?.() || [];
      const edges = NS.flow?.edgesOf?.() || [];
      const out = [];
      /* Per-kind running counters so each slot gets a label like 图片1 /
         视频1 / 音频1 — the same kind increments independently in wire order. */
      const counters = {};
      for (const edge of edges) {
        if (edge.target !== props.id) continue;
        const src = nodes.find((n) => n.id === edge.source);
        if (!src) continue;
        /* Text nodes supply the PROMPT, not a media asset — never show them
           in the wired-assets row nor count them as an asset. LoRA stacks are
           MODEL modifiers, not assets either: they never take a slot. */
        const assetKind = assetKindOf(src);
        if (assetKind === "text" || assetKind === "lora") continue;
        /* The generator echoes its result on itself (data.result); there is no separate
           result node. That echoed image can also feed a downstream generator — read both. */
        const asset = src.data?.asset || src.data?.result;
        const url = asset ? (asset.url || NS.api?.viewUrl?.(asset) || "") : "";
        const kind = src.data?.kind || asset?.kind || "image";
        counters[kind] = (counters[kind] || 0) + 1;
        const cn = KIND_CN[kind] || { label: "wire.asset" };
        out.push({
          id: src.id,
          kind,
          name: asset?.name || asset?.filename || src.data?.title || "wire.asset",
          filename: asset?.filename || asset?.name || "",
          title: src.data?.title || asset?.title || "",
          w: Number(asset?.w ?? asset?.width ?? src.data?.w ?? 0) || 0,
          h: Number(asset?.h ?? asset?.height ?? src.data?.h ?? 0) || 0,
          length: Number(asset?.length ?? asset?.duration ?? src.data?.length ?? src.data?.duration ?? 0) || 0,
          subfolder: asset?.subfolder || "",
          type: asset?.type || "input",
          /* The @ reference label is stored in the prompt as plain text, so it
             follows the UI language at insert time: 图片1 / 视频1 in Chinese,
             Image1 / Video1 in English. The parser accepts both spellings. */
          label: t(cn.label) + counters[kind],   // 图片1 / 视频1 / Image1 / Video1
          url,
        });
      }
      return out;
    });
    /* Studio reference stack is a live mirror of media wires landing on this
       node. Wired sources go through the exact same pipeline as locally
       imported files (referClip / referSound / attachPick): metadata is
       probed first (duration / w x h / audio track), the active model's
       limits are validated with the same status messages, and only then the
       pick is stored with the same fields. Edits (role / trim / sound) made
       on an existing wire pick survive whenever the wires recompute. */
    const studioWiredRefs = computed(() => {
      if (!studioMode.value) return [];
      const out = [];
      const seen = new Set();
      for (const a of incomingAssets.value) {
        const id = "wire_" + a.id;
        if (seen.has(id)) continue;
        const kind = ["image", "video", "audio"].includes(a.kind) ? a.kind : "image";
        if (!(a.url || a.filename)) continue;
        seen.add(id);
        out.push({
          id,
          kind,
          name: a.filename || a.name,
          filename: a.filename || a.name,
          url: a.url,
          w: a.w || 0,
          h: a.h || 0,
          length: a.length || 0,
          title: a.title || a.name,
          subfolder: a.subfolder || "",
          type: a.type || "input",
        });
      }
      return out;
    });
    const mergeStudioWire = (r, prev) => {
      const keep = {};
      for (const key of ["role", "from", "to", "sound", "heard", "duration"]) {
        if (prev[key] !== undefined) keep[key] = prev[key];
      }
      if (!r.w && prev.w) keep.w = prev.w;
      if (!r.h && prev.h) keep.h = prev.h;
      return { ...r, ...keep };
    };
    const rawStudioRefsNow = () => (Array.isArray(data.studioRefs) ? data.studioRefs : []);
    const wireRuleSig = (m) => JSON.stringify({
      id: m.id,
      kind: m.kind,
      refs: m.refs,
      files: m.files,
      clips: m.clips,
      audios: m.audios,
      start: m.start,
      end: m.end,
    });
    const wireRejected = new Map();
    const wireIssue = (key, params) => ({ __issue: key, params });
    const validateStudioWire = async (r, m, list) => {
      if (r.kind === "image") {
        if (!takesPictures(m)) return wireIssue("studio.noPictures", { model: m.name });
        const role = nextRoleFor(list, m);
        if (!role) return wireIssue("studio.framesFull", { model: m.name });
        if (role === "ref" && refsFull(list, m)) return wireIssue("studio.refsFull", { max: m.refs });
        if (role === "ref" && filesFull(list, m)) return wireIssue("studio.filesFull", { model: m.name, max: m.files });
        return cleanPick({
          id: r.id,
          kind: "image",
          role,
          name: r.name,
          filename: r.filename || r.name,
          subfolder: r.subfolder || "",
          type: r.type || "input",
          url: r.url,
          title: r.title || r.name,
          w: r.w || 0,
          h: r.h || 0,
          duration: 0,
          from: 0,
          to: 0,
        });
      }
      if (r.kind === "audio") {
        if (!m.audios) return wireIssue("studio.noSoundModel");
        const meta = await probeStudioClipMeta(r.url, "audio");
        if (!meta || !(meta.duration > 0)) return wireIssue("studio.soundUnreadable");
        const item = { duration: meta.duration, name: r.name };
        if (soundsOf(list).length >= m.audios.max) return wireIssue("studio.soundFull", { model: m.name, max: m.audios.max });
        if (topOf(item) < m.audios.each[0]) return wireIssue("studio.soundShort", { min: m.audios.each[0] });
        if (tenth(m.audios.total - soundsUsed(list)) < m.audios.each[0]) return wireIssue("studio.soundRoom", { total: m.audios.total });
        if (filesFull(list, m)) return wireIssue("studio.filesFull", { model: m.name, max: m.files });
        const pick = {
          id: r.id,
          kind: "audio",
          role: "ref",
          name: r.name,
          filename: r.filename || r.name,
          subfolder: r.subfolder || "",
          type: r.type || "input",
          url: r.url,
          title: r.title || r.name,
          w: 0,
          h: 0,
          duration: item.duration,
          from: 0,
          to: item.duration,
        };
        fitSpan(pick, list, m.audios);
        return cleanPick(pick);
      }
      if (!m.clips) return wireIssue("studio.noClipModel");
      const meta = await probeStudioClipMeta(r.url, "video");
      if (!meta || !(meta.duration > 0)) return wireIssue("studio.clipUnreadable");
      const item = { ...meta, name: r.name };
      if (clipsOf(list).length >= m.clips.max) return wireIssue("studio.clipFull", { model: m.name, max: m.clips.max });
      if (filesFull(list, m)) return wireIssue("studio.filesFull", { model: m.name, max: m.files });
      if (topOf(item) < m.clips.each[0]) return wireIssue("studio.clipShort", { min: m.clips.each[0] });
      const unfit = clipUnfit(m, item);
      if (unfit) {
        return wireIssue(unfit.kind === "small" ? "studio.clipSmall" : "studio.clipLarge",
          { model: m.name, w: unfit.w, h: unfit.h });
      }
      if (tenth(m.clips.total - clipsUsed(list)) < m.clips.each[0]) return wireIssue("studio.clipRoom", { total: m.clips.total });
      const heard = await soundIn(r.url);
      const pick = {
        id: r.id,
        kind: "video",
        role: "ref",
        name: r.name,
        filename: r.filename || r.name,
        subfolder: r.subfolder || "",
        type: r.type || "input",
        url: r.url,
        title: r.title || r.name,
        w: meta.w || 0,
        h: meta.h || 0,
        duration: meta.duration,
        from: 0,
        to: meta.duration,
        heard: !!heard,
        sound: !!heard,
      };
      fitSpan(pick, list, m.clips);
      /* Extend Video defaults to the tail of the clip (official
         moveSpan(clipEnd())): continuation starts at the latest frames. */
      if (m.needsClip) {
        const len = lengthOf(pick);
        const top = topOf(pick);
        pick.from = tenth(Math.max(0, top - len));
        pick.to = tenth(pick.from + len);
      }
      return cleanPick(pick);
    };
    let wireSyncRunning = false;
    let wireSyncAgain = false;
    const syncStudioWired = async () => {
      if (wireSyncRunning) { wireSyncAgain = true; return; }
      wireSyncRunning = true;
      try {
        do {
          wireSyncAgain = false;
          const refs = studioWiredRefs.value;
          const m = studioPickRules.value;
          const sig = wireRuleSig(m);
          const built = new Map();
          const wireIssues = [];
          const rawStart = rawStudioRefsNow();
          const storedIds = new Set(rawStart.map((p) => p && p.id));
          const planned = rawStart.map((p, i) => normalizePick(p, i, m));
          for (const [id, info] of [...wireRejected]) {
            if (!refs.some((r) => r.id === id && r.url === info.url)) wireRejected.delete(id);
          }
          for (const r of refs) {
            if (storedIds.has(r.id) || built.has(r.id)) continue;
            const rej = wireRejected.get(r.id);
            if (rej && rej.url === r.url && rej.sig === sig) {
              wireIssues.push(rej.issue);
              continue;
            }
            const out = await validateStudioWire(r, m, planned.slice());
            if (out && out.__issue) {
              const issue = { key: out.__issue, params: out.params || {} };
              wireRejected.set(r.id, { url: r.url, sig, issue });
              wireIssues.push(issue);
              continue;
            }
            if (out) {
              built.set(r.id, out);
              planned.push(normalizePick(out, planned.length, m));
              wireRejected.delete(r.id);
            }
          }
          const current = rawStudioRefsNow();
          const storedWire = new Map(current
            .filter((r) => r && String(r.id || "").startsWith("wire_"))
            .map((r) => [r.id, r]));
          const local = current.filter((r) => r && !String(r.id || "").startsWith("wire_"));
          const mergedWire = [];
          for (const r of refs) {
            const prev = storedWire.get(r.id);
            if (prev) mergedWire.push(mergeStudioWire(r, prev));
            else if (built.has(r.id)) mergedWire.push(built.get(r.id));
          }
          const next = [...mergedWire, ...local];
          if (JSON.stringify(next) !== JSON.stringify(current)) patch({ studioRefs: next });
          stWireIssues.value = wireIssues;
          if (built.size && !wireIssues.length) {
            const view = next.map((p, i) => normalizePick(p, i, m));
            const wrong = picturesIssue(m, view, studioSeconds.value);
            setStudioStatus(wrong ? t(wrong.key, wrong.params) : "", !!wrong);
          }
        } while (wireSyncAgain);
      } finally {
        wireSyncRunning = false;
      }
    };
    const studioWireInput = computed(() => ({
      sig: wireRuleSig(studioPickRules.value),
      refs: studioWiredRefs.value,
    }));
    watch(studioWireInput, () => { syncStudioWired().catch(() => {}); }, { immediate: true });
    /* ---- mode availability: WIRED ASSETS are the cause, SELECTABLE MODES
       the effect (never the reverse). A mode is selectable only when it can
       accommodate every asset currently feeding this node. Returns "" when
       selectable, otherwise a human-readable reason for the disabled tab. */
    const modeReason = (mode) => {
      const counts = {};
      for (const a of incomingAssets.value) counts[a.kind] = (counts[a.kind] || 0) + 1;
      return modeReasonFor(mode, counts);
    };
    const modeAvailable = (mode) => !modeReason(mode);
    /* Same contract for the image generator: 图像编辑 / 图像放大 / 背景移除 all
       consume an input picture (so they are locked until one is wired), and
       the two single-image modes go dark once a SECOND picture arrives. */
    const imageModeReason = (mode) => {
      const counts = {};
      for (const a of incomingAssets.value) counts[a.kind] = (counts[a.kind] || 0) + 1;
      return modeReasonFor(mode, counts, IMAGE_INPUT_RULES,
        (badKind, target) => t("wire.doesNotAccept", { target: t(target), bad: t(KIND_CN[badKind]?.label || "wire.mediaAsset") }));
    };
    /* Text generator: LLM reads pictures + ONE video, 语音转录 exactly one
       audio clip. The two families never coexist, so the deny text names the
       wire that has to be cut first. */
    const textModeReason = (mode) => {
      const counts = {};
      for (const a of incomingAssets.value) counts[a.kind] = (counts[a.kind] || 0) + 1;
      return modeReasonFor(mode, counts, TEXT_INPUT_RULES, (badKind, target) => (target === "cat.speechToText"
        ? "wire.speechTextHandlesAudioOnly"
        : t("wire.doesNotAccept", { target: t("cat.llmChat"), bad: t(KIND_CN[badKind]?.label || badKind) })));
    };
    const textModeAvailable = (mode) => !textModeReason(mode);
    /* Wired-assets row is mode-driven, for EVERY generator that can take
       media. Which table applies follows the node kind:
         - a null entry follows the actual wires (视频 参考生视频 / 图像编辑 /
           LLM);
         - an empty entry means the mode takes no media at all (文生视频 /
           文生图 / 文生音乐 / 语音合成), so the whole row disappears;
         - the rest pin fixed slots, filled from wired assets IN ORDER.
       Each slot: { key, kind, asset|null }. */
    const assetSlots = computed(() => {
      if (!isGen.value && !isGenText.value) return [];
      const mode = isGenImage.value ? imageMode.value
        : isGenAudio.value ? audioMode.value
          : isGenVideo.value ? videoMode.value
            : isGenText.value ? textMode.value : "";
      const table = isGenImage.value ? IMAGE_MODE_ASSET_SLOTS
        : isGenAudio.value ? AUDIO_MODE_ASSET_SLOTS
          : isGenVideo.value ? MODE_ASSET_SLOTS
            : isGenText.value ? TEXT_MODE_ASSET_SLOTS : null;
      if (!table || !(mode in table)) return [];
      const incoming = incomingAssets.value.slice();
      const template = table[mode];
      const slots = [];
      if (template === null) {
        /* Follow the wires: every wired MEDIA asset (image/video/audio)
           becomes one slot, in wire order. */
        incoming.forEach((a) => slots.push({ key: a.id, kind: a.kind, asset: a }));
      } else {
        /* Fixed image slots (图生视频 1 / 首尾帧视频 2 / 文生视频 0) filled from
           wired images in order. Text is a prompt, never a slot. */
        const used = new Set();
        template.forEach((slot, i) => {
          const idx = incoming.findIndex((a) => a.kind === slot.kind && !used.has(a.id));
          if (idx >= 0) {
            used.add(incoming[idx].id);
            slots.push({ key: incoming[idx].id, kind: slot.kind, asset: incoming[idx] });
          } else {
            slots.push({ key: "slot" + i, kind: slot.kind, asset: null });
          }
        });
      }
      return slots;
    });
    /* Slot titles / hover preview now live in the shared MediaSlots component
       (one instance per panel), so an empty slot and a filled one look and
       behave identically on the video, image and audio generators. */
    /* Kick off offscreen thumbnail extraction for any newly wired video. */
    watch(incomingAssets, (assets) => {
      for (const a of assets) if (a.kind === "video" && a.url) ensureVideoThumb(a.url);
    }, { immediate: true });
    /* ---- AUDIO generator panel: 4 modes / TWO prompt areas / API bar ----
       The audio generator has a different shape from image & video:
          文生音乐 / 音乐翻唱  → 提示词 + 歌词
          语音合成 / 语音克隆  → 语气   + 朗读文本
       The bottom bar is [API ▾] on the LEFT and, on the RIGHT, widgets built
       from the workflow's EXPOSED FIELDS — the very list the API 配置 dialog
       edits (<name>.fields.json), read through
       GET /infcanvas/workflows/{name}/fields.
       Each text area is bound to the matching exposed TEXT field (keyword
       match first, remaining fields in wire order) and the pair is stored in
       `audioMap`, so js/infcanvas-core.js can write both values — plus every
       right-hand widget — into the workflow's REAL node inputs at run time.
       Templates that carry no {{placeholders}} (MiniMax music, voice design)
       therefore still receive what the user typed. */
    /* AUDIO_MODES / AUDIO_INPUT_RULES live at module level: the same table
       gates the tabs here and the wires in onConnect. */
    const audioModes = AUDIO_MODES;
    const isGenAudio = computed(() => isGen.value && kind.value === "audio");
    const audioMode = computed(() => (AUDIO_MODES.indexOf(data.audioMode) >= 0
      ? data.audioMode : AUDIO_MODES[0]));
    const audioFamily = computed(() => (isMusicMode(audioMode.value) ? "music" : "voice"));
    /* Wired inputs of the audio generator: audio clips (max 1) and text nodes
       (prompts). Read straight from the edge store so the tabs react the
       moment a wire is added or removed. */
    const audioWired = computed(() => {
      const out = { audio: [], text: [] };
      if (!isGenAudio.value) return out;
      const nodes = NS.flow?.nodesOf?.() || [];
      const edges = NS.flow?.edgesOf?.() || [];
      const seen = new Set();
      for (const edge of edges) {
        if (edge.target !== props.id || seen.has(edge.source)) continue;
        seen.add(edge.source);
        const src = nodes.find((n) => n.id === edge.source);
        const srcKind = assetKindOf(src);
        if (srcKind === "audio") out.audio.push(src);
        else if (srcKind === "text") out.text.push(src);
      }
      return out;
    });
    const wiredAudio = computed(() => audioWired.value.audio);
    const wiredTextNodes = computed(() => audioWired.value.text);
    /* One box <=> one wire: the FIRST area (提示词 / 语气) shows the text of
       its own wire only — wire #0 fills box #0. Extra wires (other text
       boxes) no longer pile into this one, so the placeholder must not join
       them any more. Generation uses the same per-box mapping. */
    const wiredText = computed(() => {
      const first = wiredTextNodes.value[0];
      return first ? String(first.data?.text || "").trim() : "";
    });
    const audioCounts = computed(() => (wiredAudio.value.length ? { audio: wiredAudio.value.length } : {}));
    const audioModeReason = (mode) => modeReasonFor(mode, audioCounts.value, AUDIO_INPUT_RULES,
      (badKind, target) => (badKind === "audio"
        ? t("core.doesNotAcceptAudioSwitch", { target })
        : t("wire.doesNotAccept", { target: t(target), bad: t(KIND_CN[badKind]?.label || "wire.mediaAsset") })));
    const audioModeAvailable = (mode) => !audioModeReason(mode);
    const setAudioMode = (mode) => {
      if (AUDIO_MODES.indexOf(mode) < 0 || mode === audioMode.value) return;
      const reason = audioModeReason(mode);
      if (reason) {
        NS.api?.toast?.("warning", t("wire.modeUnavailable"), reason);
        return;
      }
      patch({ audioMode: mode });
    };
    const audioSlots = computed(() => (audioFamily.value === "music"
      ? {
        a: { label: "field.prompt", ph: "prompt.describeMusic" },
        b: { label: "prompt.lyrics", ph: "prompt.writeLyricsLineLineUse" },
      }
      : {
        a: { label: "prompt.toneVoice", ph: "prompt.describeTone" },
        b: { label: "prompt.textRead", ph: "prompt.enterTextReadAloud" },
      }));
    /* ---- top-level group tabs (2026-11-22) ----
       Each generator shows only its own groups: image=图像/图像工具, video=视频/视频工具,
       audio=音乐/音频, text=LLM (one group, row not rendered). A group or mode with
       NO workflow in the live backend list is hidden outright (not greyed): an
       empty category cannot lead to a runnable prompt. Wire-based availability
       still greys out tabs/modes that DO have a workflow but do not fit the
       current assets. Clicking a top group sets mode to that group's first
       workflow-backed mode, avoiding "show group A, run workflow B". */
    /* 2026-11-24: mode tabs are keyed by the FINE subCategory (cat.*), while
       `category` is the 7-group top level. */
    const workflowCategories = computed(() => new Set(
      wfList.value.map((item) => item && item.subCategory).filter(Boolean)
    ));
    const hasWorkflowCategory = (cat) => !!cat && workflowCategories.value.has(cat);
    const topGroups = computed(() => MODE_TOP_GROUPS[kind.value] || []);
    const modesWithWorkflow = (group) =>
      (TOP_GROUP_MODES[group] || []).filter(hasWorkflowCategory);
    const visibleTopGroups = computed(() => topGroups.value.filter(
      (group) => modesWithWorkflow(group).length > 0
    ));
    const activeMode = computed(() => kind.value === "video" ? videoMode.value
      : kind.value === "audio" ? audioMode.value
        : kind.value === "text" ? textMode.value : imageMode.value);
    /* Distinct name: `modeField` below is the field-card mode chooser ref. */
    const topModeField = computed(() => kind.value === "video" ? "videoMode"
      : kind.value === "audio" ? "audioMode"
        : kind.value === "text" ? "textMode" : "imageMode");
    const topTab = ref(visibleTopGroups.value[0] || topGroups.value[0] || "");
    watch(activeMode, (m) => {
      const g = TOP_OF_MODE[m];
      if (g && visibleTopGroups.value.indexOf(g) >= 0 && g !== topTab.value) topTab.value = g;
    }, { immediate: true });
    /* Top-level tab row is hidden (2026-11-24): the mode row now shows ALL
       fine modes backed by a workflow for this node kind, across its groups. */
    const topModes = computed(() => {
      const out = [];
      for (const group of topGroups.value) {
        for (const mode of modesWithWorkflow(group)) if (!out.includes(mode)) out.push(mode);
      }
      return out;
    });
    /* Workflows arrive asynchronously. Once the list lands (or changes), move
       off a hidden group/mode silently so the visible tabs always own the run. */
    watch(visibleTopGroups, (groups) => {
      if (groups.length && groups.indexOf(topTab.value) < 0) topTab.value = groups[0];
    }, { immediate: true });
    watch(topModes, (modes) => {
      if (modes.length && modes.indexOf(activeMode.value) < 0) {
        patch({ [topModeField.value]: modes[0] }, { silent: true });
      }
    }, { immediate: true });
    /* A top group is available if any second-level mode in it is available — never by
       the group name alone. Typical: a video node with 1 video + 1 image wired; 参考生视频
       still accepts both, but 视频工具's 插帧/编辑/放大 each take exactly 1 video and no
       image. With no usable mode the entire group must grey out, or the user only sees a
       row of disabled modes. Distinguish this from an available group whose "first" mode
       is not (empty node + 视频组 → 参考生视频 lacks material): that still allows entry,
       with is-on + is-disabled hinting what is missing. */
    const modeReasonOf = (mode) => kind.value === "video" ? modeReason(mode)
      : kind.value === "image" ? imageModeReason(mode)
        : kind.value === "audio" ? audioModeReason(mode)
          : textModeReason(mode);
    const topGroupReason = (group) => {
      const modes = modesWithWorkflow(group);
      if (!modes.length) return t("wire.currentAssetsDoNotFit");
      const reasons = modes.map(modeReasonOf).filter(Boolean);
      if (reasons.length < modes.length) return "";
      return reasons[0] || t("wire.currentAssetsDoNotFit");
    };
    const topGroupAvailable = (group) => !topGroupReason(group);
    const setTopTab = (group) => {
      if (visibleTopGroups.value.indexOf(group) < 0 || group === topTab.value) return;
      const blocked = topGroupReason(group);
      if (blocked) {
        NS.api?.toast?.("warning", t("wire.groupUnavailable"), blocked);
        return;
      }
      topTab.value = group;
      const target = modesWithWorkflow(group)[0];
      if (!target || target === activeMode.value) return;
      patch({ [topModeField.value]: target });
    };
    /* ---- exposed API fields (the workflow's own parameters) ---- */
    const BAR_FIELD_TYPES = { number: 1, slider: 1, random: 1, select: 1, switch: 1, text: 1, textarea: 1 };
    const apiFields = ref([]);
    const fieldId = (field) => String(field?.nodeId || "") + ":" + String(field?.key || "");
    const apiValues = computed(() => data.apiValues || {});
    /* Literal {{prompt}} / {{text}} templates do not expose a prompt row in
       fields.json. The backend reports them once with the field list; keep
       that bit on the node (inside fieldSnapshot) so a finished node freezes
       both halves of the prompt entry, not just the exposed rows. */
    const promptSlot = ref(false);
    /* While there is no workflow category, block loadApiFields from writing fields back.
       A category switch makes adoptDefaultWorkflow patch data.workflow, retriggering the watch
       and loadApiFields; clearing once in noWorkflow watch lets the refill restore old fields. */
    const fieldsSuppressed = ref(false);
    const fieldValue = (field) => {
      const stored = apiValues.value[fieldId(field)];
      return stored === undefined || stored === null ? (field?.default ?? "") : stored;
    };
    const setFieldValue = (field, value) => {
      if (!field) return;
      patch({ apiValues: { ...apiValues.value, [fieldId(field)]: value } });
    };
    /* Every exposed multiline-text field gets its OWN area on the node, in
       the exact order the workflow exposes them — no name lock, so a field
       called 风格描述 / 歌词 / anything else still renders with its own name
       above the box. The FIRST area stays the node's rich `prompt` slot (wired
       text nodes, @mention chips, core's promptMap); the SECOND one on audio
       stays `lyrics` (core's audioMap.b); every other area reads/writes
       apiValues keyed by field id, which core already writes into the real
       workflow input at run time. */
    /* Only multiline fields are connectable text boxes. Single-line `text`
       fields are ordinary parameters and stay in the bottom parameter bar. */
    const isTextField = (field) => field?.type === "textarea";
    const promptTextFields = computed(() => apiFields.value.filter(isTextField));
    const promptField = computed(() => promptTextFields.value[0] || null);
    const audioFieldSlots = computed(() => ({
      a: promptTextFields.value[0] || null,
      b: promptTextFields.value[1] || null,
    }));
    /* First two slots keep the node's own values so wired text and core's
       applyNodeInputs keep working unchanged; the rest live in apiValues. */
    const textAreaValue = (field, i) => {
      if (i === 0) return data.prompt ?? "";
      if (i === 1 && isGenAudio.value) return data.lyrics ?? "";
      return fieldValue(field);
    };
    const setTextArea = (field, i, value) => {
      if (i === 0) return setField("prompt", value);
      if (i === 1 && isGenAudio.value) return setField("lyrics", value);
      return setFieldValue(field, value);
    };
    /* The field's own label wins (a renamed field must keep working); only
       an unlabelled field falls back to the built-in slot name. */
    const textAreaLabel = (field, i) => {
      /* Node-surface labels may be i18n keys (field.*); translate them so a
         bare key never leaks onto the canvas. Literal/user-authored labels
         pass through. Inlined here because fieldLabelText is injected later
         (useFieldControls below) and would hit a TDZ at definition time. */
      const raw = String(field?.label || "").trim();
      const label = raw.startsWith("field.") ? t(raw) : raw;
      return label || (i === 1 && isGenAudio.value ? t(audioSlots.value.b.label)
        : i === 0 ? t(audioSlots.value.a.label) : "");
    };
    /* One source of truth for the on-screen text areas. A workflow takes
       prompts either through an exposed text field bound to an area or
       through a literal placeholder in the template. With neither, drawing
       a box would promise an input the workflow cannot receive. */
    const hasPromptArea = computed(() => promptTextFields.value.length > 0 || promptSlot.value);
    /* ---- one box <=> one wire: per-box occupancy & disabled state --------
       The wire #i (in connection order) owns text box #i — EXACTLY the mapping
       effectiveTextData uses at run time (wired[i] -> fields[i]). A wired box
       is disabled (its content comes from the wire, not from typing). A box is
       ALSO disabled when it is only a placeholder: no workflow in this
       category, or the picked workflow exposes no multiline text input.
       `wiredTextSources` dedupes by resolved source, mirroring the connect
       gate and the compiler, so the UI and generation never disagree. */
    const textWires = computed(() => {
      if (!isGen.value) return [];
      const nodes = NS.flow?.nodesOf?.() || [];
      const edges = NS.flow?.edgesOf?.() || [];
      return wiredTextSources(props.id, edges, nodes);
    });
    /* Number of real boxes. A legacy {{prompt}} template exposes no field but
       still has one implicit box, so never render fewer than one. */
    const boxCount = computed(() => (studioAudio.value
      ? Math.max(1, studioSpec.value.boxes || 1)
      : Math.max(1, promptTextFields.value.length)));
    const noTextWorkflow = computed(() => (studioMode.value ? false : (noWorkflow.value || (!promptTextFields.value.length && !promptSlot.value))));
    /* Box #i (0-based, top to bottom): the wired source that owns it, if any. */
    const boxWiredAt = (i) => textWires.value[i] || null;
    const boxDisabledAt = (i) => !!boxWiredAt(i) || noTextWorkflow.value;
    const wiredTextAt = (i) => {
      const src = boxWiredAt(i);
      if (!src) return "";
      const d = src.data || {};
      /* Mirrors collectInputs: text may live on data.text, the result payload,
         or (for asset-style text nodes) on data.asset.text / .name. */
      return String(d.text || d.result?.text || d.asset?.text || d.asset?.name || "").trim();
    };
    /* All exposed text fields live on the node surface as their own boxes;
       none of them belongs in the settings popover. */
    const apiBarFields = computed(() => {
      const skip = new Set(promptTextFields.value.map(fieldId));
      return apiFields.value.filter((field) => !skip.has(fieldId(field)) && BAR_FIELD_TYPES[field.type]);
    });
    /* Advanced vs basic: ComfyUI folds everything a node does not need for a
       first run behind its footer toggle (nodeFooter's showAdvanced). The
       split is decided where the parameter is EXPOSED — the「高级」checkbox in
       API 配置 (fields.json `advanced`) — and only falls back to this label
       table for files written before that flag existed. 提示词 is in the list
       even though its row lives in the node's own text area: the label keeps a
       manually re-exposed prompt out of the advanced bucket. */
    const BASIC_LABELS = [
      "field.promptEnhancement", "field.prompt", "field.aspectRatio", "field.megapixels", "field.upscaleFactor", "field.seed",
      "Prompt", "Style", "Lyrics", "Caption",
      "Aspect Ratio", "Megapixels", "Multiple", "Width", "Height", "Seed",
    ];
    const isAdvancedField = (field) => (typeof field?.advanced === "boolean"
      ? field.advanced
      : !BASIC_LABELS.includes(String(field?.label || "").trim()));
    const advancedCount = computed(() => apiBarFields.value.filter(isAdvancedField).length);
    const visibleBarFields = computed(() => (data.showAdvanced
      ? apiBarFields.value
      : apiBarFields.value.filter((field) => !isAdvancedField(field))));
    /* Per node, like ComfyUI's node.showAdvanced: collapsed by default. */
    const toggleAdvanced = () => patch({ showAdvanced: !data.showAdvanced });
    /* ---- settings popover: the exposed API parameters -------------------
       Rendering every parameter inline turned the 30px bar into a wrapping
       mess on a workflow with 6+ params (and squeezed the API selector), so
       they now sit behind a gear button. Each row is a port of ComfyUI's
       Nodes 2.0 widget line, which is what the user pointed at:
         WidgetLayoutField  label left (muted, truncated), control right;
         ScrubableNumberInput  − value [control badge] + inside one bg-input
                            pill; a bg-primary/15 fill behind them when the
                            range is small enough to draw one;
         Switch             36×20 track + 16px thumb, bg-primary when on. */
    /* A value edit re-renders the node, which can recreate this component's
       subtree -- the open flag therefore lives outside the instance, keyed by
       node id, so the card does not slam shut under the pointer. */
    const cardUi = (NS.icCardUi = NS.icCardUi || new Map());
    const setOpen = ref(!!(cardUi.get(props.id) || {}).open);
    watch(setOpen, (open) => {
      cardUi.set(props.id, { ...(cardUi.get(props.id) || {}), open });
    });
    /* The card is 348px wide and hangs off the gear, which now sits to the
       right of the API picker: aligning the card's left edge to the gear would
       push it past the node. Anchor it to the gear, then slide it back inside
       the node (8px inset) whenever it would overflow. */
    const popStyle = ref({});
    const placePop = (event) => {
      const gear = event?.currentTarget;
      const wrap = gear?.parentElement;
      /* Measure against the generator panel (460/520px), not the node card:
         the panel hangs below the node and is wider than it. */
      const box = wrap?.closest?.(".icn__genpanel") || wrap?.closest?.(".icn");
      if (!wrap || !box) return;
      const rr = box.getBoundingClientRect();
      const wr = wrap.getBoundingClientRect();
      const scale = box.offsetWidth ? rr.width / box.offsetWidth : 1;
      const boxW = box.offsetWidth;
      const CARD_W = 348;
      const gearLeft = (wr.left - rr.left) / scale;
      let left = gearLeft;
      if (left + CARD_W > boxW - 8) left = boxW - 8 - CARD_W;
      if (left < 8) left = 8;
      popStyle.value = { left: Math.round(left - gearLeft) + "px" };
      /* Vertical: the card is CSS-anchored bottom:calc(100%+8px) (opens upward
         by default). Judge from the VIEWPORT like every other popover: flip it
         below the gear when the upward card would cross the window top and
         there is more room below. Because the card is NOT inverse-scaled, its
         rect height is screen px; convert back to node-local for `top`. */
      nextTick(() => {
        const el = box.querySelector(".icn__gpa-pop");
        if (!el) return;
        const ar = gear.getBoundingClientRect();
        const side = pickMenuSide(ar, el.getBoundingClientRect(), "up");
        const prev = popStyle.value;
        popStyle.value = side === "down"
          ? { ...prev, top: Math.round((ar.bottom - wr.top) / scale + MENU_GAP) + "px", bottom: "auto" }
          : { ...prev, top: "", bottom: "" }; /* empty = fall back to CSS bottom */
      });
    };
    const toggleSet = (event) => {
      if (noWorkflow.value) return;
      setOpen.value = !setOpen.value;
      if (setOpen.value) {
        selOpen.value = null;
        placePop(event);
      }
      closeModes();
    };
    /* A field has the value-control badge because it IS a 随机数 -- the API
       config dialog exposes 种子 with type "random" (随机数). Nothing here
       keys off a widget name; a plain number stays a plain number. */
    const isRandomField = (field) => field?.type === "random";
    /* ---- value control: ValueControlButton + ValueControlPopover ---------
       The badge is NOT a "randomize now" button. It picks what happens to the
       value each time the workflow runs, exactly like the host. Modes and
       wording are copied from packages/design-system/button.variants.ts +
       locales/zh/main.json:
         固定值  数值不变                    fixed
         递增值  数值+1或切换到下一个选项     increment
         递减值  数值-1或切换到上一个选项     decrement
         随机值  每次运行后随机化该值        randomize */
    const CONTROL_MODES = [
      { mode: "fixed", icon: "pencil-off", title: t("prompt.fixed"), desc: t("prompt.valueUnchanged") },
      { mode: "increment", text: "+1", title: t("prompt.increment"), desc: t("prompt.value1MoveNextOption") },
      { mode: "decrement", text: "-1", title: t("prompt.decrement"), desc: t("prompt.value1MovePreviousOption") },
      { mode: "randomize", icon: "shuffle", title: t("prompt.randomize"), desc: t("prompt.randomizeValueAfterEachRun") },
    ];
    /* Host default: addValueControlWidget(..., 'randomize'). */
    /* A mode picked on the node wins; otherwise fall back to the mode configured
       on the field in the API dialog, then to the host default. This is what
       makes a configured 固定值/递增/递减 actually show on a fresh node. */
    const fieldMode = (field) => (data.fieldModes || {})[fieldId(field)]
      || field?.controlMode || "randomize";
    const modeTitle = (field) => {
      const mode = fieldMode(field);
      const entry = CONTROL_MODES.find((item) => item.mode === mode);
      return entry ? entry.title + t("prompt.clickChangeMode") : t("prompt.clickChangeControlMode");
    };
    const setFieldMode = (field, mode) => patch({
      fieldModes: { ...(data.fieldModes || {}), [fieldId(field)]: mode },
    });
    const modeOpen = ref("");
    const modeField = ref(null);
    const modeStyle = ref({});
    const closeModes = () => { modeOpen.value = ""; modeField.value = null; };
    /* The chooser is a child of .icn__gpa-pop now, like the field list: the
       panel inverse-scales as a whole, so all offsets here are card CSS px
       (1:1 with screen px) and no zoom re-anchoring is needed. */
    const openModes = (field, event) => {
      const badge = event?.currentTarget;
      const card = badge?.closest(".icn__gpa-pop");
      if (!badge || !card) return;
      if (modeOpen.value === fieldId(field)) { closeModes(); return; }
      selOpen.value = null;
      modeField.value = field;
      modeOpen.value = fieldId(field);
      nextTick(() => {
        const el = card.querySelector(".icn__gpa-modes");
        if (!el) return; /* closed or not mounted yet */
        /* Re-measure on every open: the panel's .14s reveal can still run. */
        const cr = card.getBoundingClientRect();
        const br = badge.getBoundingClientRect();
        const mr = el.getBoundingClientRect();
        const k = cr.height ? card.offsetHeight / cr.height : 1;
        /* Inline right/top are relative to the card's PADDING box. */
        const bx = card.clientLeft || 0, by = card.clientTop || 0;
        const badgeTop = (br.top - cr.top) * k - by;
        const h = mr.height * k;
        /* Flip above the badge if opening down would cross the window. */
        const side = pickMenuSide(br, mr);
        let top = side === "up" ? badgeTop - 6 - h : badgeTop;
        if (side === "down") {
          const maxTop = card.clientHeight - 6 - h;
          if (top > maxTop) top = maxTop;
          if (top < 0) top = -6 - h;
        }
        /* Final window clamp, converted screen px -> card CSS px. */
        const menuScreenTop = cr.top + (by + top) / k;
        if (menuScreenTop < 8) top += (8 - menuScreenTop) * k;
        const over = menuScreenTop + mr.height - (window.innerHeight - 8);
        if (over > 0) top -= over * k;
        /* Stretch to the card's BORDER box. Do NOT read offsetWidth here:
           on the opening tick the card is still 348px before popStyle widens
           it to 600px. left+right+width:auto tracks the final layout instead. */
        modeStyle.value = {
          left: -bx + "px",
          right: -bx + "px",
          top: Math.round(top) + "px",
          width: "auto",
        };
      });
    };
    const pickMode = (mode) => {
      if (modeField.value) setFieldMode(modeField.value, mode);
      closeModes();
    };
    const syncAudioMap = () => {
      if (!isGenAudio.value) return;
      const slots = audioFieldSlots.value;
      const next = {};
      if (slots.a) next.a = fieldId(slots.a);
      if (slots.b) next.b = fieldId(slots.b);
      const prev = data.audioMap || {};
      if (prev.a === next.a && prev.b === next.b) return;
      /* Derived wiring, not a user edit — keep it out of the undo stack. */
      patch({ audioMap: next }, { silent: true });
    };
    /* Bind the panel's text area to the exposed prompt field (image / video /
       text generators). Stored on the node so core can write the typed text —
       and any wired text node — into the workflow's REAL input: these
       templates carry no {{placeholders}}, so nothing else would deliver it. */
    const syncPromptMap = () => {
      const next = promptField.value ? fieldId(promptField.value) : "";
      if ((data.promptMap || "") !== next) patch({ promptMap: next }, { silent: true });
      /* Text an older build let the user type into the gear row is migrated
         into the prompt area once, so hiding that row drops nothing. */
      const stored = next ? (data.apiValues || {})[next] : undefined;
      if (typeof stored === "string" && stored.trim() && !String(data.prompt || "").trim()) {
        patch({ prompt: stored, promptEdited: true }, { silent: true });
      }
    };
    /* Show the API workflow config's default prompt in the prompt box. The field list
       follows the template live, and so do already-produced nodes: a template default
       change is written in on the next fetch. Never overwrite text the user typed —
       promptEdited is set by setField("prompt"); {{prompt}} templates expose no field. */
    const seedPromptDefault = () => {
      if (data.promptEdited) return;
      const field = isGenAudio.value ? audioFieldSlots.value.a : promptField.value;
      if (!field || field.default === undefined || field.default === null) return;
      const def = String(field.default);
      if (def && def !== String(data.prompt || "")) patch({ prompt: def }, { silent: true });
    };
    /* ---- parameter snapshot (live mirror, not frozen) -------------------
       The API config edits the template; nodes follow live: saving it (workflows-changed)
       makes loadApiFields refetch, syncing row changes, default changes and advanced
       grouping to every referencing node, produced or not. data.fieldSnapshot is only the
       latest fetched mirror, used at runtime (core cannot read fields.json) for required
       checks / defaults / stale-mapping relocation — no longer a frozen parameter set.
       Renaming a workflow leaves fields intact; renameWorkflowRefs repoints the mirror's
       workflow/name. Deleting is separate (see frozenWf — that only keeps the current
       selection visible in the dropdown, unrelated to parameter freezing). */
    /* Value-control ranges travel with the node because the run loop (core)
       has no access to fields.json. Kept as a separate write so both the
       fresh fetch and the frozen snapshot path feed it identically. */
    const syncFieldSpecs = (list) => {
      const specs = {};
      for (const field of list) {
        if (isRandomField(field)) {
          specs[fieldId(field)] = {
            min: field.min, max: field.max, step: field.step, default: field.default,
            /* The API-config dialog persists the chosen seed mode on the field
               (fields.json). Carry it onto the node so the run loop -- which has
               no access to fields.json -- can honour a configured fixed /
               increment / decrement mode, not just an ad-hoc fieldModes pick. */
            controlMode: field.controlMode || "randomize",
          };
        }
      }
      const prevSpecs = data.fieldSpecs || {};
      if (JSON.stringify(specs) !== JSON.stringify(prevSpecs)) {
        patch({ fieldSpecs: specs }, { silent: true });
      }
    };
    let fieldsToken = 0;
    const loadApiFields = async () => {
      if (studioMode.value) { apiFields.value = []; promptSlot.value = false; return; }
      if (fieldsSuppressed.value) { apiFields.value = []; promptSlot.value = false; return; }
      if (!isGen.value && !isGenText.value) { apiFields.value = []; return; }
      const name = data.workflow || kind.value;
      /* The field list follows the template live, no longer frozen: every render refetches
         the current fields regardless of whether the node produced a result. Saving the
         API config dispatches infcanvas:workflows-changed; the node re-runs on it, so a
         template edit updates all referencing nodes. data.fieldSnapshot degrades to a
         "latest fetched mirror" for runtime required checks / defaults / stale-mapping
         relocation — no longer a frozen snapshot of the parameter set. */
      const token = ++fieldsToken;
      let list = [];
      let slot = false;
      try {
        const res = await NS.backend?.call?.("/workflows/" + encodeURIComponent(name) + "/fields");
        list = Array.isArray(res?.fields) ? res.fields.filter((f) => f && f.nodeId && f.key) : [];
        slot = Boolean(res?.prompt_placeholder);
      } catch (error) {
        /* Route missing (un-restarted ComfyUI) or no fields file: the node's
           own inputs keep working through the {{prompt}} placeholders. */
        list = [];
      }
      if (token !== fieldsToken || fieldsSuppressed.value) return;
      apiFields.value = list;
      promptSlot.value = slot;
      syncFieldSpecs(list);
      /* Freeze what this node was configured with. Written on EVERY fetch so
         the last look at the template before the first result is the one that
         sticks — and so a never-run node keeps overwriting it with the newest
         config until it actually produces something. */
      const snapName = (() => {
        const hit = SHARED_WF_LIST.value.find((w) => w.id === name);
        return hit ? (hit.name || hit.id) : name;
      })();
      const prevSnap = data.fieldSnapshot;
      if (!prevSnap || prevSnap.workflow !== name
        || JSON.stringify(prevSnap.list) !== JSON.stringify(list)
        || prevSnap.name !== snapName || Boolean(prevSnap.promptSlot) !== slot) {
        patch({ fieldSnapshot: { workflow: name, name: snapName, promptSlot: slot, list } }, { silent: true });
      }
      syncAudioMap();
      syncPromptMap();
      seedPromptDefault();
    };
    watch([() => data.workflow, isGenText, studioMode], () => { loadApiFields(); }, { immediate: true });
    watch(audioFamily, () => { syncAudioMap(); });
    const onWorkflowsChanged = () => { if (!noWorkflow.value) loadApiFields(); };
    onMounted(() => window.addEventListener("infcanvas:workflows-changed", onWorkflowsChanged));
    onBeforeUnmount(() => window.removeEventListener("infcanvas:workflows-changed", onWorkflowsChanged));
    /* ---- "@" quick reference (see flow-mention-editor.js) ----
       The whole editor (chips, caret, IME, hover preview) is now a composable;
       this node supplies its runtime inputs and re-exports the bindings the
       template uses. Deselect clean-up stays here because it also owns state
       that does not belong to the editor (workflow/settings/mode popovers). */
    const {
      promptEl, mention, mentionItems, closeMention, onPromptInput, hoverMention, pickMention, onPromptKeydown,
      refPreview, refMetaDuration, onRefMeta, onComposeStart, onComposeEnd, onPromptPaste, onRefOver, onRefOut,
    } = usePromptMention({
      data,
      incomingAssets,
      isRich: computed(() => isGenVideo.value || isGenImage.value),
      setPrompt: (text) => setField("prompt", text),
      bindTip,
    });
    /* Deselecting hides the panel without firing mouseout on the chip. */
    watch(() => props.selected, (on) => {
      if (on) return;
      closeMention();
      refPreview.value = null;
      selOpen.value = null;
      setOpen.value = false;
      closeModes();
      closeStPop();
      stStatus.value = "";
      stStatusBad.value = false;
    });
    /* ---- Nodes 2.0 select (ComfyUI src/components/ui/select) -----------
       A native <select> popup is painted by the OS and cannot be themed, so
       the trigger is a plain button and the list is our own popover:
         trigger  SelectTrigger size="md" — bg-secondary surface, rounded-lg,
                  bg-accent on hover/open, chevron-down in muted-foreground;
         content  SelectContent — bg-background #171718, rounded-lg, p-2,
                  8px below the trigger, border + shadow;
         item     SelectItem — rounded-sm, accent on hover, muted + check
                  when it is the current value.
       Only one list may be open; Escape / an outside press closes it. */
    const selOpen = ref(null);                       // "wf" | "size" | "gsize" | "f:nodeId:key"
    /* The exposed-parameter listbox is a child of .icn__gpa-pop: that card has
       no height cap and no overflow, and the whole generator panel is inverse-
       scaled, so the list is placed in card CSS px (1:1 with screen px). */
    const selStyle = ref({});
    /* Workflow picker menu: CSS puts it below the trigger (top:calc(100%+8px))
       with no inline style. When the node sits near the window bottom we set an
       inline local `top` that places it ABOVE instead (same screen-space flip
       as the other popovers). Cleared on every close so the CSS default comes
       back when there is room below again. */
    const wfMenuStyle = ref({});
    /* Shared search term for the two host select listboxes (workflow picker
       and API field dropdown). Only one is open at a time (selOpen is a single
       value), so one query + one search ref covers both — mirrors the LoRA
       picker below. */
    const selQuery = ref("");
    const selSearchEl = ref(null);
    const setSelSearchEl = (el) => { selSearchEl.value = el; };
    const toggleSel = (key, event) => {
      if (key === "wf" && noWorkflow.value) return;
      const wasOpen = selOpen.value === key;
      selOpen.value = wasOpen ? null : key;
      selQuery.value = "";
      wfMenuStyle.value = {};
      if (wasOpen) return;
      if (key === "wf") {
        /* The picker lives INSIDE .icn__genpanel, which already inverse-scales
           itself by 1/zoom. So CSS px inside .icn__selwrap map 1:1 to screen
           px — dividing by zoom (correct for node-root popovers) made the
           offset drift with the canvas zoom and with the panel's .14s open
           transition. Re-measure on EVERY call and derive the screen->local
           factor from the wrap itself, which also absorbs the transition. */
        const btn = event?.currentTarget;
        const wrap = btn?.parentElement;
        if (btn && wrap) {
          const place = () => {
            const menu = wrap.querySelector(".icn__selmenu");
            if (!menu) return; /* not mounted yet on the synchronous call */
            const wr = wrap.getBoundingClientRect();
            const ar = btn.getBoundingClientRect();
            const mr = menu.getBoundingClientRect();
            const k = wr.height ? wrap.offsetHeight / wr.height : 1;
            const side = pickMenuSide(ar, mr);
            wfMenuStyle.value = side === "up"
              ? { top: Math.round((ar.top - wr.top) * k - MENU_GAP - mr.height * k) + "px", bottom: "auto" }
              : { top: Math.round((ar.bottom - wr.top) * k + MENU_GAP) + "px", bottom: "auto" };
          };
          place();
          nextTick(place);
        }
      }
      if (String(key).indexOf("f:") === 0) {
        const rowEl = event?.currentTarget?.closest?.("[data-widget-name]");
        /* Anchor is the whole combobox (label + arrow) so either button lands
           the list at the same place. The list is now a child of the settings
           card, so all inline offsets are CARD CSS px, not node-local px. */
        const anchor = rowEl?.querySelector('[role="combobox"]')?.parentElement;
        const card = anchor?.closest(".icn__gpa-pop");
        if (!anchor || !card) return;
        const place = () => {
          const menu = card.querySelector(".icn__gpa-fsel");
          if (!menu) return; /* closed or not mounted yet: nothing to place */
          /* Re-measure every call (open + nextTick). The panel inverse-scales
             as a whole, so card CSS px are 1:1 with screen px; k absorbs the
             panel's .14s open transition when a press lands mid-animation. */
          const cr = card.getBoundingClientRect();
          const ar = anchor.getBoundingClientRect();
          const mr = menu.getBoundingClientRect();
          const k = cr.height ? card.offsetHeight / cr.height : 1;
          /* 2026-11-22 rule: API field dropdowns in the parameter panel always open
             Inline offsets are relative to the card's PADDING box, so subtract
             its 1px border or the list lands 1px low/right of the anchor. */
          const bx = card.clientLeft || 0, by = card.clientTop || 0;
          selStyle.value = {
            left: Math.round((ar.left - cr.left) * k - bx) + "px",
            top: Math.round((ar.top - cr.top) * k - by - 4 - mr.height * k) + "px",
            width: Math.round(ar.width * k) + "px",
          };
        };
        place();
        nextTick(place);
      }
      nextTick(() => selSearchEl.value?.focus?.());
    };
    const selField = computed(() => {
      const key = selOpen.value;
      if (!key || String(key).indexOf("f:") !== 0) return null;
      return apiFields.value.find((field) => "f:" + fieldId(field) === key) || null;
    });
    const filteredSelOptions = computed(() => {
      const opts = selField.value?.options || [];
      const q = String(selQuery.value || "").trim().toLowerCase();
      return q ? opts.filter((o) => String(o).toLowerCase().includes(q)) : opts;
    });
    const pickSel = (key, value) => {
      if (key === "wf") setField("workflow", value);
      else if (key === "size" || key === "gsize") setSize(value);
      else if (String(key).indexOf("f:") === 0) {
        /* API-exposed select: the key carries the field identity. */
        const target = apiFields.value.find((field) => "f:" + fieldId(field) === key);
        if (target) setFieldValue(target, value);
      }
      selOpen.value = null;
    };
    /* Workflows are tagged with a category in the API dialog. Each generator
       shows only the workflows matching its active mode: image -> 文生图/
       图像编辑/图像放大/背景移除, video -> the 4 video modes, audio -> the 4
       audio modes. */
    const activeCategory = computed(() => {
      if (isGenImage.value) return imageMode.value;
      if (isGenVideo.value) return videoMode.value;
      if (isGenAudio.value) return audioMode.value;
      if (isGenText.value) return textMode.value;
      return "";
    });
    const filteredWfList = computed(() => {
      const cat = activeCategory.value;
      if (!cat) return wfList.value;
      const field = "subCategory";
      return wfList.value.filter((w) => w[field] === cat);
    });
    /* A node that already produced something keeps pointing at its template
       even after that template is deleted: the API list is live and no longer
       contains it, so the option is put back from the node's own snapshot and
       pinned to the top of the menu. Never-run nodes just lose the option. */
    const frozenWf = computed(() => {
      const id = data.workflow || "";
      if (!id || !data.result) return null;
      if (wfList.value.some((w) => w.id === id)) return null;
      const snap = data.fieldSnapshot;
      const name = (snap && snap.workflow === id && snap.name) || id;
      return { id, name, category: activeCategory.value, is_default: false, missing: true };
    });
    const wfOptions = computed(() => {
      const frozen = frozenWf.value;
      const list = filteredWfList.value.filter((w) => !frozen || w.id !== frozen.id);
      return frozen ? [frozen, ...list] : list;
    });
    const filteredWfOptions = computed(() => {
      const list = wfOptions.value;
      const q = String(selQuery.value || "").trim().toLowerCase();
      return q ? list.filter((w) => String(w.name || w.id).toLowerCase().includes(q)) : list;
    });
    /* Empty category = the mode has no API at all. The picker itself becomes
       a static label (not an openable dropdown) and the settings gear is
       disabled: showing the previous mode's workflow here would be a lie, and
       its parameters have nothing to write into. A finished node keeps its
       own deleted-template option, so that case is not "no workflow". */
    const noWorkflow = computed(() => (studioMode.value ? false : (!!activeCategory.value && !wfOptions.value.length)));
    watch(noWorkflow, (empty) => {
      if (empty) {
        setOpen.value = false; selOpen.value = null;
        /* By the same token, with no workflow every display derived from apiFields /
           promptSlot must disappear together — not just the gear summary, but the prompt
           box, extra multiline boxes and settings-popover fields. Set the suppression flag,
           clear the list and abort in-flight requests, to block the loadApiFields refill. */
        fieldsSuppressed.value = true;
        fieldsToken++;
        apiFields.value = []; promptSlot.value = false;
      } else {
        /* Switching back to a category with a workflow: lift suppression, then refetch. */
        fieldsSuppressed.value = false;
        loadApiFields();
      }
    }, { immediate: true });
    /* Default template follows the node's medium, so a fresh text generator
    /* ---- exposed-parameter controls (numeric widget + bar summary) ----
       Injected only; isRandomField stays with the data layer (syncFieldSpecs).
       Placed after noWorkflow is defined to avoid a TDZ on that injected ref. */
    const { fieldStep, fieldMin, fieldMax, fieldNum, decimalsOf, fieldText, plainParams, fieldLabelText, paramLabel,
      paramText, openSetFromBar, fieldFill, clampField, bumpField, commitFieldNum, stepField, canFieldDec,
      canFieldInc, editingField, scrubStart, scrubMove, scrubCancel, scrubEnd } = useFieldControls({ fieldValue, setFieldValue, fieldId, apiBarFields, isAdvancedField, noWorkflow, t });
    /* Default template follows the node's medium, so a fresh text generator
       offers 生成文本 rather than a leftover video workflow. */
    const WF_DEFAULT = { image: "image", video: "video", audio: "audio", text: "text" };
    /* ---- category default workflow --------------------------------
       The API dialog pins one workflow per category (the list endpoint marks
       it `is_default`, falling back to the category's first entry). ONLY a
       node that has no usable workflow of its own adopts it -- a fresh node
       still carrying the legacy "image"/"video" stem, or one whose template
       was deleted/renamed. Nodes already on the canvas keep their pick when
       the pin changes; adopting happens once, never as a live follow. */
    const wfPool = computed(() => {
      const cat = activeCategory.value;
      const pool = cat ? wfList.value.filter((w) => w.subCategory === cat) : wfList.value;
      return pool.length ? pool : wfList.value;
    });
    const defaultWfId = computed(() => {
      const hit = wfPool.value.find((w) => w.is_default);
      return hit ? hit.id : (wfPool.value[0] ? wfPool.value[0].id : "");
    });
    const adoptDefaultWorkflow = () => {
      if (NS.flow?.isRenamingWorkflows?.()) return;
      if (!wfList.value.length) return;
      const cur = data.workflow || "";
      /* Only a pick from the ACTIVE category is usable: the API selector is
         filtered by the mode's category, so a 文生图 graph left behind when
         the user switches to 图像放大 would be invisible in the dropdown and
         would fail at run time. wfPool falls back to the whole list when the
         category is empty, which keeps modes without templates unaffected. */
      if (cur && wfPool.value.some((w) => w.id === cur)) return;
      /* A node that already produced content keeps its reference even if the template was
         deleted — keeping the original (dropdown still shows it) beats silently switching
         workflows. Nodes with no output get no exemption: a deleted template falls back. */
      if (cur && data.result && !wfList.value.some((w) => w.id === cur)) return;
      const target = defaultWfId.value;
      if (target && target !== cur) patch({ workflow: target }, { silent: true });
    };
    /* Keyed on the category pool, not the whole list: a mode switch must move
       the node onto that mode's template, while a DEFAULT-pin change inside
       the same category must not (already-created nodes keep their pick). */
    watch([wfPool, () => data.workflow], adoptDefaultWorkflow, { immediate: true });
    const wfValue = computed(() => data.workflow || defaultWfId.value
      || WF_DEFAULT[kind.value] || "video");
    const wfLabel = computed(() => {
      const hit = wfList.value.find((w) => w.id === wfValue.value);
      if (hit) return hit.name || hit.id;
      if (frozenWf.value && frozenWf.value.id === wfValue.value) return frozenWf.value.name;
      return wfValue.value;
    });
    const sizeLabel = computed(() => {
      const hit = sizePresets.find((s) => s.value === sizeValue.value);
      return hit ? hit.label : (data.width || 512) + "×" + (data.height || 512);
    });
    const onSelOutside = (event) => {
      /* Header tag palette: trigger + menu share [data-node-tag]; a press
         elsewhere closes it. */
      if (tagOpen.value && !event.target?.closest?.("[data-node-tag]")) tagOpen.value = false;
      /* History popover: the toolbar button and the panel are separate DOM
         siblings, so both count as "inside" for the outside-press test. */
      if (historyOpen.value && !event.target?.closest?.(".icn__histpop, [data-action='history']")) historyOpen.value = false;
      /* The settings popover is its own layer: a press outside the gear
         wrapper closes it. Both popovers are children of that wrapper now. */
      if (setOpen.value && !event.target?.closest?.(".icn__gpa-setwrap")) setOpen.value = false;
      /* The chooser hangs off the node root, not off the badge, so it needs
         its own outside test. A press on the badge itself is handled by its
         click handler (which toggles), hence the badge exemption. */
      if (modeOpen.value && !event.target?.closest?.(".icn__gpa-modes")
        && !event.target?.closest?.("[data-vc-badge]")) closeModes();
      if (!selOpen.value) return;
      if (event.target?.closest?.(".icn__selwrap")) return;
      /* The list lives inside the card now, but a press on its search row
         must still not count as an outside press for the list itself. */
      if (event.target?.closest?.(".icn__gpa-fsel")) return;
      if (event.target?.closest?.("[data-widget-name]")) return;
      selOpen.value = null;
    };
    const onSelKey = (event) => {
      if (!selOpen.value && !setOpen.value && !modeOpen.value && !tagOpen.value && !historyOpen.value) return;
      if (event.key !== "Escape" && event.key !== "Esc") return;
      /* Swallow it: Vue Flow uses Escape for its own selection handling, which
         would deselect the node and hide the panel just because a list closed. */
      event.stopPropagation();
      event.preventDefault();
      tagOpen.value = false;
      historyOpen.value = false;
      selOpen.value = null;
      setOpen.value = false;
      closeModes();
    };
    onMounted(() => {
      document.addEventListener("pointerdown", onSelOutside, true);
      document.addEventListener("keydown", onSelKey, true);
    });
    onBeforeUnmount(() => {
      document.removeEventListener("pointerdown", onSelOutside, true);
      document.removeEventListener("keydown", onSelKey, true);
    });
    const openResult = () => {
      const result = data.result;
      if (result?.url) window.open(result.url, "_blank");
      else NS.api?.toast?.("info", t("core.noResultsYet"));
    };
    /* Per-kind hover actions (image / video / audio / text / gen / empty).
       The tool set itself lives in js/infcanvas-tools.js and the video/audio
       handlers in js/infcanvas-media-tools.js. */
    /* A generator with a FREE input can be fed straight from the disk. Once a
       wire is connected the material comes from upstream instead, so there is
       deliberately no upload button — a node holding both its own file and a
       live input would have two contradictory identities. A text node takes a
       .txt/.md/.json/.csv the same way, as long as it is still empty: whatever
       is already there (typed text, an uploaded file, a generated result) is
       the node's content, and its upload slot is spent. */
    /* Only an EMPTY material node takes a local file. Generators never upload:
       their references arrive over wires, so the toolbar has no upload action
       and no hidden file input either. */
    const canUpload = computed(() => {
      if (!materialNode.value || hasIncoming.value || data.result || data.asset) return false;
      if (isText) return !hasText.value;
      return true;
    });
    /* Big centred glyph for a generator that has produced nothing yet. */
    const EMPTY_ICONS = { image: "image", video: "film", audio: "audio-lines", text: "message-square-text" };
    const emptyIcon = computed(() => EMPTY_ICONS[kind.value] || "image");
    /* Scales with the frame (a resized node keeps its proportions) but never
       smaller than a legible glyph nor larger than a tasteful watermark. */
    /* Studio image keeps the same centred glyph but scales it up: the
       card borrows the LoRA node's surface and reads as an empty canvas. */
    const emptyIconSize = computed(() => (studioNode.value || materialNode.value)
      ? Math.max(96, Math.min(160, Math.round(bodyH.value * 0.42)))
      : Math.max(32, Math.min(72, Math.round(bodyH.value * 0.3))));
    const actions = computed(() => NS.tools?.actionsFor?.(data, {
      canUpload: canUpload.value,
    }) || []);
    /* `button` is the hover-row element: the frame tool opens its three-way
       menu anchored to it, exactly like the reference xcat-ve-menu. */
    const onAction = (key, event) => NS.tools?.run?.(key, {
      id: props.id,
      data,
      url: url.value,
      button: event?.currentTarget || null,
      pickFile,
    });
    /* Text nodes render Markdown but enter a source editor on double click,
       exactly like the reference xcat-text-edit.js / xcat-markdown.js pair. */
    const editing = ref(false);
    const draft = ref("");
    const editor = ref(null);
    const setEditor = (element) => { editor.value = element; };
    /* Source text is the single origin (never mutated). Translation keeps a
       separate `translated` overlay, so toggling zh<->en never writes the
       node's real content: generation/editing always read the original. */
    const sourceText = computed(() =>
      String(data.text || data.asset?.text || data.result?.text || data.asset?.name || ""));
    const translated = ref("");
    const translating = ref(false);
    /* What the node SHOWS: the translated overlay while active, else the source.
       Both the rendered HTML and the copy button read this, so "copy what you
       see" holds in either state (translated text copied while translated,
       original text copied while not). */
    const displayText = computed(() => translated.value || sourceText.value);
    /* Tooltip follows the RAW ComfyUI locale (same source the translator uses),
       so a Japanese UI says "Translate to Japanese" instead of the old hard-coded
       English/中文. Recomputes when the host locale changes mid-session. */
    const targetLangName = computed(() => {
      const raw = NS.i18n?.rawLocale?.() || NS.i18n?.current?.() || "en";
      return NS.translate?.langName?.(raw) || "English";
    });
    const textHtml = computed(() => NS.tools?.renderText?.(displayText.value) || "");
    const textPlain = displayText;
    const copyText = async () => {
      const value = textPlain.value;
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        NS.api?.toast?.("success", t("media.copiedClipboard"));
      } catch (error) {
        NS.api?.toast?.("error", t("media.couldNotCopyText"), String(error?.message || error));
      }
    };
    /* Toggle translation in the language ComfyUI is currently using. First
       click translates the source, next click restores the original, and so
       on. An in-flight request is a no-op (no duplicate queue jobs). Changing
       the source text invalidates the overlay so a stale translation is never
       shown against new content. */
    const toggleTranslate = async () => {
      if (translating.value) return;
      if (translated.value) { translated.value = ""; return; }
      const source = sourceText.value;
      if (!source.trim()) return;
      translating.value = true;
      try {
        /* Follow the RAW ComfyUI locale (ja / ko / zh-TW / pt-BR …), not our
           zh/en UI bucket — Qwen can translate into all of them. */
        const lang = NS.i18n?.rawLocale?.() || NS.i18n?.current?.() || "en";
        const result = await NS.translate?.text?.(source, lang);
        if (!result) throw new Error(t("trans.translateEmpty"));
        translated.value = result;
      } catch (error) {
        NS.api?.toast?.("error", t("trans.failed"), String(error?.message || error));
      } finally {
        translating.value = false;
      }
    };
    watch(sourceText, () => { translated.value = ""; });
    /* Reference xcat-text-edit.js: double click anywhere on the node enters
       the inline textarea, caret goes to the end (not select-all); Esc /
       clicking outside / losing focus exits editing and keeps the text. */
    const startEdit = () => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      /* Generate nodes keep the asset-node body; their parameters live in the
         panel that appears on selection, so double-click needs no extra edit. */
      if (isGen.value) return;
      if (kind.value !== "text" || editing.value) return;
      /* A text node with a wired input is a locked consumer: it reads the
         incoming text/media and must NOT be edited by hand (mirrors the
         upload rule — canUpload also refuses while hasIncoming). Only a free
         text node may be double-clicked into the editor. */
      if (hasIncoming.value) return;
      draft.value = data.text || data.asset?.text || data.asset?.name || "";
      editing.value = true;
      nextTick(() => {
        const area = editor.value;
        if (!area) return;
        area.focus({ preventScroll: true });
        const end = (area.value || "").length;
        try { area.setSelectionRange(end, end); } catch (error) { /* optional */ }
      });
    };
    const commitEdit = () => {
      if (!editing.value) return;
      editing.value = false;
      patch({ text: draft.value });
    };
    /* The draft used to reach data.text ONLY on blur / Esc. Neither Ctrl+S
       nor a page refresh takes the caret out of the textarea, so both wrote
       an empty node while the typed text was still in `draft`. Flush on the
       three boundaries where the value is about to be read: an explicit save
       or a canvas exit (dispatched by the model / keys) and the page
       unloading (refresh, tab close). */
    const flushTextEdit = () => {
      try { commitEdit(); } catch (error) { /* node already unmounting */ }
    };
    onMounted(() => {
      window.addEventListener("infcanvas:commit-edit", flushTextEdit);
      window.addEventListener("pagehide", flushTextEdit);
    });
    onBeforeUnmount(() => {
      flushTextEdit();
      window.removeEventListener("infcanvas:commit-edit", flushTextEdit);
      window.removeEventListener("pagehide", flushTextEdit);
    });
    const onEditKey = (event) => {
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault();
        commitEdit();
      }
      event.stopPropagation();
    };
    /* If a wire lands while the editor is open, leave edit mode at once: a
       wired text node is a locked consumer, no manual textarea. Discard the
       draft (do NOT commit) — the incoming asset is now the text source. */
    watch(hasIncoming, (wired) => { if (wired && editing.value) editing.value = false; });
    /* ---- node name (double click the capsule) ----
       The name is the only free-form label a node has: it defaults to the
       medium ("core.image"), becomes the file name when material is dropped in, and
       can be renamed here. contenteditable rather than <input>: the capsule is
       inline-block and must grow with the text instead of being pinned to a
       guessed width. */
    const DEFAULT_TITLE = {
      image: "core.image", video: "field.video", audio: "field.audio", text: "field.text", lora: "core.loraStack",
      studio_image: "core.studioImage", studio_video: "core.studioVideo",
      studio_video_extend: "core.studioVideoExtend",
      studio_image_extend: "core.studioImageExtend",
      studio_remove_background: "core.studioRemoveBackground",
      studio_image_upscale: "core.studioImageUpscale",
      studio_video_upscale: "core.studioVideoUpscale",
      studio_video_interpolate: "core.studioVideoInterpolate",
      studio_audio: "core.studioAudio", studio_text: "core.studioText",
      asset_image: "core.imageAsset", asset_video: "core.videoAsset",
      asset_audio: "core.audioAsset", asset_text: "core.textAsset",
    };
    /* Titles are persisted as the Chinese medium name (an internal key, same
       as the category keys), but the capsule must read Text / Image / Video /
       Audio / LoRA Stack in English. Both spellings map back to the key on
       rename so a language switch never turns a default title into a
       "custom" one. */
    const TITLE_KEYS = {
      "core.image": "image", "Image": "image", "field.video": "video", "Video": "video",
      "field.audio": "audio", "Audio": "audio", "field.text": "text", "Text": "text",
      "core.loraStack": "lora", "LoRA 栈": "lora", "LoRA Stack": "lora",
      "core.studioImage": "studio_image", "Studio Image": "studio_image", "Studio 图像": "studio_image",
      "core.studioVideo": "studio_video", "Studio Video": "studio_video", "Studio 视频": "studio_video",
      "core.studioVideoExtend": "studio_video_extend", "Extend Video": "studio_video_extend", "视频延长": "studio_video_extend",
      "core.studioImageExtend": "studio_image_extend", "Extend the Picture": "studio_image_extend", "图像扩展": "studio_image_extend",
      "core.studioRemoveBackground": "studio_remove_background", "Remove Background": "studio_remove_background", "移除背景": "studio_remove_background",
      "core.studioImageUpscale": "studio_image_upscale", "Image Upscale": "studio_image_upscale", "图像放大": "studio_image_upscale",
      "core.studioVideoUpscale": "studio_video_upscale", "Video Upscale": "studio_video_upscale", "视频放大": "studio_video_upscale",
      "core.studioVideoInterpolate": "studio_video_interpolate", "Video Interpolation": "studio_video_interpolate", "视频补帧": "studio_video_interpolate",
      "core.studioAudio": "studio_audio", "Studio Audio": "studio_audio", "Studio 音频": "studio_audio",
      "core.studioText": "studio_text", "Studio Text": "studio_text", "Studio 文本": "studio_text",
      "core.imageAsset": "asset_image", "Image asset": "asset_image", "图像素材": "asset_image",
      "core.videoAsset": "asset_video", "Video asset": "asset_video", "视频素材": "asset_video",
      "core.audioAsset": "asset_audio", "Audio asset": "asset_audio", "音频素材": "asset_audio",
      "core.textAsset": "asset_text", "Text asset": "asset_text", "文本素材": "asset_text",
      "shortcuts.group.node": "node", "Node": "node",
    };
    const canonicalTitle = (name) => {
      const key = TITLE_KEYS[name];
      return key ? (DEFAULT_TITLE[key] || "shortcuts.group.node") : name;
    };
    const displayTitle = computed(() => {
      const raw = data.title || "shortcuts.group.node";
      const key = TITLE_KEYS[raw];
      return key ? t(DEFAULT_TITLE[key] || "shortcuts.group.node") : raw;
    });
    const renaming = ref(false);
    const nameBox = ref(null);
    const setNameBox = (element) => { nameBox.value = element; };
    const startRename = () => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      if (renaming.value) return;
      renaming.value = true;
      nextTick(() => {
        const box = nameBox.value;
        if (!box) return;
        box.textContent = displayTitle.value;
        box.focus({ preventScroll: true });
        /* Select the whole name so typing replaces it, like a file rename. */
        try {
          const range = document.createRange();
          range.selectNodeContents(box);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        } catch (error) { /* optional */ }
      });
    };
    const commitRename = () => {
      if (!renaming.value) return;
      renaming.value = false;
      /* textContent, never innerHTML: a paste can carry markup that would
         otherwise end up rendered inside the capsule. */
      const next = String(nameBox.value?.textContent || "").replace(/\s+/g, " ").trim();
      const title = canonicalTitle(next) || DEFAULT_TITLE[kind.value] || "shortcuts.group.node";
      if (title !== data.title) patch({ title });
    };
    const cancelRename = () => { renaming.value = false; };
    const onNameKey = (event) => {
      if (event.key === "Enter") { event.preventDefault(); commitRename(); }
      else if (event.key === "Escape" || event.key === "Esc") { event.preventDefault(); cancelRename(); }
      event.stopPropagation();
    };
    const onNamePaste = (event) => {
      event.preventDefault();
      const text = String(event.clipboardData?.getData("text/plain") || "").replace(/\s+/g, " ");
      try { document.execCommand("insertText", false, text); } catch (error) { /* optional */ }
    };
    /* ---- header tag (one colour capsule per node) ----
       Clicking the tag icon in the header opens a palette of NODE_TAGS. Picking
       one stores its name in data.tag (persisted, like title); the palette
       closes and the icon is replaced by a coloured capsule showing the same
       name. Clicking the capsule reopens the palette to change/clear it. */
    const tagOpen = ref(false);
    const tagInfo = computed(() => TAG_BY_NAME[data.tag] || null);
    const toggleTag = () => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      tagOpen.value = !tagOpen.value;
    };
    const pickTag = (name) => {
      tagOpen.value = false;
      const next = name || null;
      if (next !== data.tag) patch({ tag: next });
    };
    /* Right-click a node: Copy / Delete / Add tag. A right-click on a node
       that is already in a multi-selection keeps that selection; otherwise
       the menu acts on the node under the pointer alone. */
    const openNodeMenu = (event) => {
      if (NS.flow?.state?.mode?.value === "drag") return;
      if (event.target?.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable='']")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!state.selectedIds.value.includes(props.id)) NS.flow?.selectNodes?.([props.id]);
      else bringToFront(state.nodes, [props.id]);   /* re-clicking a selected node raises it */
      const anchor = { getBoundingClientRect: () => ({ left: event.clientX, bottom: event.clientY }) };
      NS.tools?.openMenu?.(anchor, [
        { label: t("panel.copyCanvas"), icon: "pi pi-copy", onPick: () => NS.api?.copySelection?.() },
        { label: t("panel.delete"), icon: "pi pi-trash", onPick: () => {
          const ids = state.selectedIds.value;
          const targets = ids.includes(props.id) && ids.length > 1 ? ids.slice() : [props.id];
          NS.flow?.removeNodes?.(targets);
          NS.api?.markDirty?.();
          NS.flow?.history?.schedule?.();
        } },
        { label: t("core.addTag"), icon: "pi pi-tag", onPick: () => { tagOpen.value = true; } },
      ]);
    };
    /* Kept for extensions written against the earlier two-button build. */
    const download = () => onAction("download");
    const remove = () => onAction("delete");
    /* Empty asset nodes are one big upload hit area, like the reference
       .node-upload. Uploading turns this very node into the matching media
       node instead of creating a second one. */
    const fileInput = ref(null);
    /* A top-level ref is auto-unwrapped in templates, so bind it through a
       function ref. */
    const setFileInput = (element) => { fileInput.value = element; };
    const pickFile = () => fileInput.value?.click();
    /* Each asset node has a FIXED kind from the spec that created it. An
       image node only ever accepts images, a video node only videos, etc.
       The old code re-derived the kind from the file name here, which let an
       image node silently morph into a video/audio node — reject mismatches. */
    const ACCEPT_BY_KIND = {
      image: "image/*",
      video: "video/*",
      audio: "audio/*",
      text: ".txt,.md,.json,.csv",
    };
    const KIND_LABELS = { image: "wire.image", video: "field.video", audio: "field.audio", text: "field.text" };
    const acceptAttr = computed(() => ACCEPT_BY_KIND[kind.value] || "image/*");
    /* Already translated here: the template binds :title directly, and the
       mismatch toast below reports the same wording the button shows. */
    const emptyHint = computed(() => t("image.clickUpload", { kind: t(KIND_LABELS[kind.value] || "wire.asset") }));
    const onPicked = async (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      const fileKind = NS.api?.kindFromFile?.(file.name);
      if (!fileKind) { NS.api?.toast?.("warning", t("panel.unsupportedFileType"), file.name); return; }
      if (fileKind !== kind.value) {
        NS.api?.toast?.("warning", t("core.fileTypeMismatch"),
          t("core.nodeOnlyAcceptsFiles", { title: emptyHint.value, kind: t(KIND_LABELS[kind.value] || kind.value), file: file.name }));
        return;
      }
      const nextKind = kind.value;
      try {
        const asset = await NS.backend.upload(file);
        asset.kind = nextKind;
        asset.name = asset.name || file.name;
        asset.url = asset.url || NS.api?.viewUrl?.(asset) || "";
        if (nextKind === "text") {
          try { asset.text = (await (NS.api?.readTextFile || ((f) => f.text()))(file)).slice(0, 4000); } catch (error) { /* binary */ }
        }
        patch({
          kind: nextKind,
          asset,
          text: asset.text || "",
          /* Material in = named after the file the user picked, matching the
             drop path (not the timestamped store name). */
          title: file.name,
        });
        NS.api?.toast?.("success", t("panel.assetAdded"), file.name);
      } catch (error) {
        NS.api?.toast?.("error", t("panel.uploadFailed"), file.name + " · " + String(error));
      }
    };
    /* Asset media nodes fit their frame to the source aspect ratio on load:
       width is pinned to 320 and height follows the source. `fitKey` remembers
       which asset we already auto-fitted, so re-entering the canvas (which
       re-fires img/video load) never clobbers a size the user resized by hand.
       Only a genuinely new asset (different filename/url) re-triggers the fit. */
    const fitToAsset = (naturalW, naturalH) => {
      if (!(naturalW > 0) || !(naturalH > 0) || !hasMedia.value) return;
      const asset = assetOf.value;
      const key = asset?.filename || asset?.url || url.value;
      if (!key) return;
      const bodyTarget = Math.max(80, Math.round(ASSET_DEF_W * naturalH / naturalW));
      if (data.fitKey === key) {
        /* Repair Studio cards saved by the old fit, which reserved HEAD_H even
           though badge-title cards draw no header band. Only the exact old
           auto-fit box is touched, so a hand-resized card is left alone. */
        const staleH = bodyTarget + HEAD_H;
        if (frameHead.value === 0 && size.value[0] === ASSET_DEF_W && size.value[1] === staleH) {
          patch({ size: [ASSET_DEF_W, bodyTarget] }, { silent: true });
        }
        return;
      }
      /* Auto-fit is the node's own normalisation, not an edit the user made.
         Only nodes that actually draw the header band reserve HEAD_H for it;
         Studio cards use the badge-title layout (frameHead = 0), so adding the
         header here made the body taller than the media and object-fit:contain
         letterboxed the picture top and bottom. */
      patch({ fitKey: key, size: [ASSET_DEF_W, bodyTarget + frameHead.value] }, { silent: true });
    };
    const onImageLoad = (event) => {
      const img = event?.target;
      fitToAsset(img?.naturalWidth, img?.naturalHeight);
    };
    const onVideoMeta = (event) => {
      const video = event?.target;
      fitToAsset(video?.videoWidth, video?.videoHeight);
    };
    /* Native <video controls> is a shadow-DOM UI: every mousedown lands on the
       <video> element itself, so the previous blanket @mousedown.stop made the
       whole node body un-draggable (only the title still worked). Let the
       picture area bubble to Vue Flow's d3-drag again, but keep the bottom
       control strip isolated so play / seek / volume stay with the player.
       44 CSS px is the native control-strip height at the node width; the
       screen-space threshold is scaled with the live zoom. */
    const NATIVE_VIDEO_CTRL_H = 44;
    const onVideoControlDown = (event) => {
      const el = event?.currentTarget;
      const rect = el?.getBoundingClientRect?.();
      if (!rect || !(rect.height > 0)) return;
      const scale = rect.height / (el.clientHeight || rect.height);
      if (rect.bottom - event.clientY <= NATIVE_VIDEO_CTRL_H * scale) {
        event.stopPropagation();
      }
    };
    /* Live sample preview: size the running body to the streamed image's own
       aspect ratio (width pinned to the node's stored width). Never touches
       data.size so the final result keeps the frame the user configured. */
    const onGenPreviewLoad = (event) => {
      const el = event?.target;
      /* <img> exposes naturalWidth/Height; <video> exposes videoWidth/Height
         once loadedmetadata fires. Both feed the same aspect sizing. */
      const w = el?.naturalWidth || el?.videoWidth;
      const h = el?.naturalHeight || el?.videoHeight;
      if (!(w > 0) || !(h > 0)) return;
      genPreviewH.value = Math.max(GEN_RUN_BODY_H, Math.round(size.value[0] * h / w));
    };
    /* Live preview MIME can be video/mp4 (KJNodes) or image/* (native b_preview,
       animated WebP). The template picks <video> vs <img> off this field. */
    const isVideoMime = (mime) => typeof mime === "string" && mime.startsWith("video/");
    return {
      data, isGen, isProgressing, isWaiting, isError, isRunningFrame, isText, isLora, studioNode, materialNode, badgeTitle, kind, displayKind, url, hasMedia, wave, size, bodyH, rootStyle, handleTop,
      loras, shortLora, loraQuery, loraLoading, loraSelIndex, loraSelStyle, loraSelName,
      filteredLoraOptions, loraMenuNote, setLoraSearchEl, toggleLoraSel, pickLoraSel, closeLoraSel,
      readLoras, addLora, removeLora, setLoraStrength, stepLora, toggleLora, loraStrengthText,
      enabledTriggers, setLoraMainEl, loraFitBody,
      loraDragOver, onLoraDragOver, onLoraDragLeave, onLoraDrop,
      onResizeDown, resizing, setField, run, cancelGen, openResult, download, remove, onVideoControlDown,
      imageModes, imageMode, isGenImage, imageModeReason,
      studioMode, studioModels, studioRatios, studioSeedModes, studioModel, studioInfo, studioSpec, studioMakerLogo,
      studioImage, studioExtend, studioAudio, studioText, studioRemoveBackground, studioImageUpscale, studioVideoUpscale, studioVideoInterpolate, studioRmbg3,
      studioRmbg3Note, setStudioRmbg3Note, stRmbg3Describing, studioRmbg3Describe, studioHasSecondBox,
      studioExtendOut, pickStudioExtendOut, studioExtendSound, toggleStudioExtendSound,
      studioTune, studioAdvanced, studioTuneAvailable, studioSamplerOptions, studioSchedulerOptions, studioSchedulerLabel,
      pickStudioSampler, pickStudioScheduler, onStudioStepsInput, onStudioCfgInput,
      studioMaxLength, studioMaxLengthMin, studioMaxLengthMax, setStudioMaxLength,
      studioThinking, studioThinkingAvailable, toggleStudioThinking,
      studioRefs, studioHasRefs, studioRefMax, studioRefCaps, studioSizes, studioSize, studioSizeWord, studioRatio,
      studioImageExtend, studioExtendFrame, stPic, stFrEl, onStPicLoad,
      stApplyShape, stPickScale, toggleStScaleMenu, pickStScale, stFrameCenter, stFrameUndo, stFrameRedo, stFrameReset,
      stFrameGrab, stFramePull, stFrameRelease, stFrameKey, studioDescribe, stDescribing,
      toggleStShapeMenu, pickStShape,
      videoThumbs,
      studioRatioRect, studioRatioRectOf, studioRatioOptions, studioSeed, studioSeedMode, studioTurbo,
      studioFormat, studioAudioFormats: STUDIO_AUDIO_FORMATS, pickStudioFormat,
      studioVideo, studioSeconds, studioMinSeconds, studioMaxSeconds, setStudioSeconds, studioTurboAvailable, studioCleanup, toggleStudioCleanup,
      studioMossVariant: studioMossPlain, studioMossBase, studioMossSft, toggleStudioMossBase,
      studioMossSlgAvailable, studioMossSlg, toggleStudioMossSlg,
      studioDims,
      studioSizeLabel, studioFilteredModels, studioModelFacts, studioRatioWord, studioSeedModeLabel,
      studioUpscaleVariant, studioUpscaleVariantWord, studioUpscaleVariants, pickStudioUpscaleVariant,
      studioScale, studioScaleWord, studioScales, pickStudioScale,
      studioColorMethods, studioColorMethod, studioColorMethodLabel, pickStudioColorMethod,
      studioSplitLatent, studioSplitLatentAvailable, toggleStudioSplitLatent,
      studioFpsMultiplier, studioFpsMultiplierAvailable, toggleStudioFpsMultiplier,
      studioVideoInterpolateVariantAvailable, studioVideoDmadVariantAvailable,
      studioRefImageSizeAvailable, studioRefImageSize, studioRefImageSizeOptions: STUDIO_VIDEO_REF_IMAGE_SIZES, pickStudioRefImageSize,
      stPop, stPopStyle, stPopEl, stPopHostEl, stModelQuery, stSearchEl,
      stRowEl, stRowLeftHidden, stRowRightHidden, syncStRowArrows, scrollStRow,
      stPromptH, stLyricsH, onStudioGripDown, onStudioGripMove, onStudioGripUp, resetStudioPromptH,
      stStatus, stStatusBad, stUndo,
      stPendingEnhanced, stEnhancing, studioPromptValue, studioPromptWired, setStudioPrompt,
      studioLyricsValue, studioLyricsWired, setStudioLyrics,
      setStudioStatus, openStPop, closeStPop, pickStudioModel, pickStudioRatio, pickStudioSize,
      onStudioSeedInput, pickStudioSeedMode, toggleStudioTurbo,
       studioRunning, studioRunStatus, studioRunIssue, applyPendingEnhanced, undoStudioEnhance,
      studioEnhance, studioRun, studioCancel,
      studioPickViews, studioRoles, studioRoleLabel, studioRoleTag, studioRolePick, studioUseLabel,
      clockText,
      openStudioRole, pickStudioRole, removeStudioPick, clearStudioRefs,
      playStudioSound, stopStudioSound, openStudioClip, setStudioClipSound,
      studioClipPick, studioClipRules, studioClipLabel, studioClipPlayerHeight,
      studioTrimTitle, studioTrimNote, studioTrimKeepStyle,
      studioTrimOffStyle, studioTrimGripStyle, studioTrimPlayStyle, studioTrimAria,
      trimTime, trimFrom, trimTo, trimPlayerEl, trimFilmEl,
      onStudioTrimDown, onStudioTrimMove, onStudioTrimUp, onStudioTrimCancel, onStudioTrimKey,
      onStudioPlayerPlay, onStudioPlayerTime, onStudioPlayerSeek,
      sizePresets, sizeValue, setSize,
      isGenVideo, videoModes, videoMode, setVideoMode, modeAvailable, modeReason, incomingAssets, assetSlots,
      isGenAudio, audioModes, audioMode, setAudioMode, audioSlots, audioFamily,
      isGenText, textModes, textMode, setTextMode, textModeReason, textModeAvailable,
      visibleTopGroups, topTab, topModes, setTopTab, topGroupReason, topGroupAvailable,
      audioModeReason, audioModeAvailable, wiredAudio, wiredTextNodes, wiredText,
      textWires, boxCount, noTextWorkflow, boxWiredAt, boxDisabledAt, wiredTextAt,
      apiFields, promptTextFields, hasPromptArea, textAreaValue, setTextArea, textAreaLabel,
      apiBarFields, visibleBarFields, advancedCount, toggleAdvanced,
      plainParams, fieldLabelText, paramLabel, paramText, openSetFromBar,
      fieldId, fieldValue, setFieldValue,
      setOpen, toggleSet, popStyle, fieldText, fieldFill, bumpField, commitFieldNum,
      stepField, canFieldDec, canFieldInc, editingField,
      scrubStart, scrubMove, scrubEnd, scrubCancel,
      isRandomField, CONTROL_MODES, fieldMode, modeTitle, openModes, modeOpen,
      modeField, modeStyle, pickMode, closeModes, selField, selStyle, wfMenuStyle,
      selQuery, setSelSearchEl, filteredSelOptions,
      refPreview, refMetaDuration, onRefMeta, onComposeStart, onComposeEnd, onPromptPaste, onRefOver, onRefOut,
      wfList, filteredWfList, wfOptions, filteredWfOptions, noWorkflow,
      selOpen, toggleSel, pickSel, wfValue, wfLabel, sizeLabel,
      promptEl, mention, mentionItems, closeMention, onPromptInput, hoverMention, pickMention, onPromptKeydown,
      refPreview, refMetaDuration, onRefMeta, onComposeStart, onComposeEnd, onPromptPaste, onRefOver, onRefOut,
      setFileInput, pickFile, onPicked, acceptAttr, emptyHint, onImageLoad, onVideoMeta, onGenPreviewLoad, isVideoMime,
      emptyIcon, emptyIconSize, canUpload, hasIncoming,
      actions, onAction, editing, draft, setEditor, textHtml, textPlain, copyText, startEdit, commitEdit, onEditKey,
      translated, translating, toggleTranslate, targetLangName,
      renaming, setNameBox, startRename, commitRename, cancelRename, onNameKey, onNamePaste, displayTitle,
      hasText, hasDisplayText, showTextBody,
      NODE_TAGS, tagOpen, tagInfo, toggleTag, pickTag, openNodeMenu,
      historyIndex, resultHistory, historyOpen, historyList, toggleHistory,
      historyTime, historyPrompt, pickHistory, rerunHistory,
    };
  },
  template: icNodeTemplate,
};
  return IcNode;
}
