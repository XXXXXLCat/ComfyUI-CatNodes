/* Canvas document model (batch 6): node type schema, draft/tab persistence
   and every document/tab command. Extracted from infcanvas-core.js. Host
   helpers (toast/dialogs/storage/state/flow/backend) are injected explicitly;
   all symbols are returned so core can rebind them without changing callers. */
import { DEFAULT_MODEL as STUDIO_DEFAULT_MODEL } from "./studio-image.js";
import { DEFAULT_MODEL as STUDIO_VIDEO_DEFAULT_MODEL } from "./studio-video.js";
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
  { type: "infcanvas/studio_image", role: "media", kind: "image", studio: true, studioKind: "image", title: "core.studioImage", desc: "core.studioImageHint", icon: "pi pi-sparkles", workflow: "", size: [560, 300] },
  /* Studio video node: the same native composer and code-built graph,
     driven by studio-video.js (open-video model list and sampling graphs). */
  { type: "infcanvas/studio_video", role: "media", kind: "video", studio: true, studioKind: "video", title: "core.studioVideo", desc: "core.studioVideoHint", icon: "pi pi-video", workflow: "", size: [560, 300] },
  /* Studio audio node: music / SFX composer driven by studio-audio.js
     (caption + lyrics / duration / seed, optional YuE2 cover reference). */
  { type: "infcanvas/studio_audio", role: "media", kind: "audio", studio: true, studioKind: "audio", title: "core.studioAudio", desc: "core.studioAudioHint", icon: "pi pi-volume-up", workflow: "", size: [560, 300] },
  /* Studio text node: open-weight LLM composer driven by studio-text.js
     (prompt, max length, thinking, seed and wired image / video / audio
     references; code-built TextGenerateV2 graph, no workflow JSON). */
  { type: "infcanvas/studio_text", role: "media", kind: "text", studio: true, studioKind: "text", title: "core.studioText", desc: "core.studioTextHint", icon: "pi pi-align-left", workflow: "", size: [560, 300] },
  /* Material nodes (asset-only): hold a single file / text and expose ONLY
     an output port — no composer panel, no input handle. Dropped, imported
     and pasted files/text land here; wire them into a Studio generator. */
  { type: "infcanvas/material_image", role: "media", kind: "image", assetOnly: true, title: "core.imageAsset", desc: "core.imageAssetHint", icon: "pi pi-image", size: [560, 300] },
  { type: "infcanvas/material_video", role: "media", kind: "video", assetOnly: true, title: "core.videoAsset", desc: "core.videoAssetHint", icon: "pi pi-video", size: [560, 300] },
  { type: "infcanvas/material_audio", role: "media", kind: "audio", assetOnly: true, title: "core.audioAsset", desc: "core.audioAssetHint", icon: "pi pi-volume-up", size: [560, 68] },
  { type: "infcanvas/material_text", role: "text", kind: "text", assetOnly: true, title: "core.textAsset", desc: "core.textAssetHint", icon: "pi pi-align-left", size: [560, 300] },
  /* Universal generator: accepts a wire from ANY node and can run ANY
     workflow. Unlike the medium-specific generators it has no fixed input
     vocabulary and no mode tabs, so the workflow picker is deliberately left
     unfiltered (activeCategory === ""). role "media" keeps it a generator
     (input handle + run panel); kind "omni" keeps it out of the per-kind
     gates. Self-links are rejected by the global guard. */
  { type: "infcanvas/universal_gen", role: "media", kind: "omni", title: "core.universal", desc: "core.acceptsAnyNodeRunsAny", icon: "pi pi-sparkles", workflow: "", size: [480, 270] },
  /* LoRA stack: a pure configuration node. It is wired INTO a generator as a
     MODEL modifier — never carries media, never produces an output file. Its
     loras ride along in data.loras and are injected into the workflow by
     buildPrompt() at run time (LoraLoaderModelOnly chain on the MODEL input). */
  { type: "infcanvas/lora_stack", role: "lora", kind: "lora", title: "core.loraStack", desc: "core.loraStackHint", icon: "pi pi-sliders-h", size: [480, 360] },
];
const TYPE_BY_KIND = {
  image: "infcanvas/material_image",
  video: "infcanvas/material_video",
  audio: "infcanvas/material_audio",
  text: "infcanvas/material_text",
  omni: "infcanvas/universal_gen",
  lora: "infcanvas/lora_stack",
};
const SPEC_BY_TYPE = Object.fromEntries(SPECS.map((spec) => [spec.type, spec]));
/* The four legacy generator types (image / text / video / audio) are retired:
   saved canvases that still name them open as material nodes instead. */
const LEGACY_TYPE = {
  "infcanvas/media_image": "infcanvas/material_image",
  "infcanvas/media_video": "infcanvas/material_video",
  "infcanvas/media_audio": "infcanvas/material_audio",
  "infcanvas/asset_text": "infcanvas/material_text",
  "infcanvas/asset_image": "infcanvas/material_image",
  "infcanvas/asset_video": "infcanvas/material_video",
  "infcanvas/asset_audio": "infcanvas/material_audio",
  "infcanvas/gen_image": "infcanvas/material_image",
  "infcanvas/gen_video": "infcanvas/material_video",
  "infcanvas/gen_audio": "infcanvas/material_audio",
};
const TYPE_BY_LEGACY = Object.fromEntries(
  Object.entries(LEGACY_TYPE).map(([old, current]) => [old, SPEC_BY_TYPE[current]]));
/* Old type names keep working for saved graphs and for any script that still
   asks for "infcanvas/gen_image" — the material node is what comes back. */
const specOf = (type) => SPEC_BY_TYPE[type] || TYPE_BY_LEGACY[type] || null;
NS.SPECS = SPECS;
NS.TYPE_BY_KIND = TYPE_BY_KIND;

const TITLE_H = 30;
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
    role: spec.role, kind: spec.kind, legacyType: spec.type,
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
    ...(spec.assetOnly ? { assetOnly: true, materialSkinV2: true, ...(spec.kind === "audio" ? { audioCompactV1: true } : {}) } : {}),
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
    Object.assign(data, {
      studio: true,
      studioKind: spec.studioKind || "image",
      studioModel: spec.studioKind === "video"
        ? STUDIO_VIDEO_DEFAULT_MODEL
        : (spec.studioKind === "audio"
            ? STUDIO_AUDIO_DEFAULT_MODEL
            : (spec.studioKind === "text" ? STUDIO_TEXT_DEFAULT_MODEL : STUDIO_DEFAULT_MODEL)),
      studioRatio: spec.studioKind === "video" ? "16:9" : "1:1",
      studioSize: "",
      studioCount: 1,
      studioSeconds: spec.studioKind === "video"
        ? 5
        : (spec.studioKind === "audio" ? studioAudioSpecOf(STUDIO_AUDIO_DEFAULT_MODEL).defaultSeconds : 1),
      studioLyrics: "",
      studioFormat: spec.studioKind === "audio" ? STUDIO_AUDIO_DEFAULT_FORMAT : "",
      studioSeed: "",
      studioSeedMode: "random",
      studioTurbo: null,
      studioCleanup: false,
      studioRefs: [],
      ...(spec.studioKind === "text"
        ? {
            studioMaxLength: studioTextSpecOf(STUDIO_TEXT_DEFAULT_MODEL).defaultMaxLength,
            studioThinking: false,
          }
        : {}),
    });
  }
  return { id: newNodeId(), type: "ic", position: { x: position[0], y: position[1] }, data };
}

/* LiteGraph stored node.pos at the *body* top-left and drew the title 30px
   above it; Vue Flow's node.position is the whole node's top-left, so the
   conversion is a straight -30 on Y. Links become edges with the slot index
   mapped back to a handle id (generate nodes have four typed inputs). */
function migrateLegacyGraph(doc, data) {
  const graph = data.graph || {};
  const savedProps = graph.infcanvas_node_props || {};
  const legacyNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const legacyLinks = Array.isArray(graph.links) ? graph.links : [];
  const idMap = new Map();

  for (const node of legacyNodes) {
    const props = savedProps[String(node.id)] || node.properties || {};
    const spec = TYPE_BY_LEGACY[node.type]
      || SPEC_BY_TYPE[TYPE_BY_KIND[props.kind || "image"]]
      || SPEC_BY_TYPE[TYPE_BY_KIND.image];
    if (!spec) continue;
    const pos = Array.isArray(node.pos) ? node.pos : [node.pos?.[0] || 0, node.pos?.[1] || 0];
    const size = Array.isArray(node.size) ? node.size : (spec.size || [480, 270]);
    const created = {
      id: String(node.id),
      type: "ic",
      position: { x: pos[0], y: pos[1] - TITLE_H },
      data: {
        role: spec.role, kind: props.kind || spec.kind, legacyType: node.type,
        title: props.title || node.title || spec.title,
        asset: props.asset || null,
        text: props.text || "",
        prompt: props.prompt || "",
        negative: props.negative || "",
        seed: Number(props.seed) || 0,
        steps: Number(props.steps) || 20,
        width: Number(props.width) || 512,
        height: Number(props.height) || 512,
        workflow: props.workflow || spec.workflow || "",
        status: props.status || "idle",
        error: props.error || "",
        result: props.result || null,
        size: spec.assetOnly ? spec.size.slice() : [Number(size[0]) || 480, Number(size[1]) || 270],
        assetOnly: !!spec.assetOnly,
        materialSkinV2: !!spec.assetOnly,
        audioCompactV1: !!spec.assetOnly && spec.kind === "audio",
      },
    };
    /* Old labels were auto-composed ("图像 · a.png"). Keep a real user name,
       otherwise name the node after its material file / its medium. */
    const savedTitle = String(created.data.title || "").trim();
    if (!savedTitle || savedTitle.indexOf(spec.title + " · ") === 0) {
      created.data.title = created.data.asset
        ? (created.data.asset.name || created.data.asset.filename || spec.title)
        : spec.title;
    }
    idMap.set(String(node.id), created);
    doc.nodes.push(created);
  }

  for (const link of legacyLinks) {
    const parts = Array.isArray(link)
      ? { id: link[0], origin_id: link[1], target_id: link[3], target_slot: link[4] }
      : link;
    const target = idMap.get(String(parts.target_id));
    if (!target) continue;
    // Only a generator (a media node with no material) accepts input; legacy
    // links into material nodes (old "in" handle) are dropped to match it.
    if (target.data.role !== "media" || target.data.asset || target.data.assetOnly) continue;
    doc.edges.push({
      id: "e_" + (parts.id ?? Math.random().toString(36).slice(2, 8)),
      source: String(parts.origin_id),
      sourceHandle: "out",
      target: String(parts.target_id),
      targetHandle: "in",
      type: "ic",
    });
  }
  doc.viewport = normalizeViewport(data.viewport);
}

function normalizeViewport(viewport) {
  if (!viewport) return null;
  // v1 stored LiteGraph's offset (translation in screen px) and scale.
  if (Array.isArray(viewport.offset) || viewport.scale !== undefined) {
    const offset = Array.isArray(viewport.offset) ? viewport.offset : [0, 0];
    return { x: Number(offset[0]) || 0, y: Number(offset[1]) || 0, zoom: Number(viewport.scale) || 1 };
  }
  return {
    x: Number(viewport.x) || 0,
    y: Number(viewport.y) || 0,
    zoom: Number(viewport.zoom) || 1,
  };
}

/* Old canvases stored two roles (`asset` / `gen`) and two type names per
   medium. The unified node keeps `data.asset` as the state, so all that has
   to change is the role label; the title is rewritten too because material
   nodes used to append the file name to it. */
/* Categories were renamed globally on 2026-11-17 (twice that day); old canvases store
   imageMode/videoMode/audioMode/textMode under the earliest names or the first-rename
   intermediate names. On load, map everything to the final name or activeCategory
   cannot filter workflows for the new categories. Keep in sync with server_routes.
   CATEGORY_RENAMES. */
const LEGACY_MODE_NAMES = {
  "图片生成": "cat.textToImage", "图片编辑": "cat.imageEdit", "图片放大": "cat.imageUpscale",
  "移除背景": "cat.removeBackground", "全能参考": "cat.refToVideo", "参考视频": "cat.refToVideo",
  "首帧": "cat.imageToVideo", "首尾帧": "cat.firstLastFrame", "音乐设计": "cat.textToMusic",
  "音乐翻唱": "cat.musicCover", "语音设计": "cat.textToSpeech", "TTS": "cat.textToSpeech",
  "语音克隆": "cat.voiceClone", "LLM": "cat.llmChat", "LLM对话": "cat.llmChat",
};
const migrateMode = (value) => (value ? (LEGACY_MODE_NAMES[value] || value) : value);

function normalizeNodeData(data) {
  if (!data) return;
  if (data.role === "asset" || data.role === "gen") {
    data.role = data.kind === "text" ? "text" : "media";
  }
  for (const key of ["imageMode", "videoMode", "audioMode", "textMode"]) {
    if (typeof data[key] === "string") data[key] = migrateMode(data[key]);
  }
  /* Old canvases store preview URLs without the user segment: recompute for the current
     account on load, or a same-named file in global input/output would show instead. */
  refreshViewUrl(data.asset);
  refreshViewUrl(data.result);
  if (data.role === "media" || data.role === "text") {
    /* The legacy generator types are retired: any non-Studio media/text node
       opens as a material node (output-only, no composer panel). The universal
       generator (kind omni) keeps its input handle and workflow panel. */
    if (!data.studio && data.kind !== "omni") data.assetOnly = true;
    /* One-time upgrade from the old 480x270 asset card to the Studio-sized
       material card. Later manual resizes are preserved by the marker. */
    if (data.assetOnly && !data.materialSkinV2) {
      data.size = [560, 300];
      data.materialSkinV2 = true;
    }
    /* Material audio wraps a native <audio controls> (~54px): keep the
       card tight around it instead of a 300px body with a blank band.
       Marker preserves a user-resized height on later reloads. */
    if (data.assetOnly && data.kind === "audio" && !data.audioCompactV1) {
      data.size = [560, 68];
      data.audioCompactV1 = true;
    }
    /* Studio nodes keep their own spec: legacyType resolves image vs video
       so saved canvases reopen with the right composer and model list. */
    const studioKind = data.studioKind === "video"
      ? "video"
      : (data.studioKind === "audio"
          ? "audio" : (data.studioKind === "text" ? "text" : "image"));
    const studioSpecType = studioKind === "video"
      ? "infcanvas/studio_video"
      : (studioKind === "audio"
          ? "infcanvas/studio_audio"
          : (studioKind === "text" ? "infcanvas/studio_text" : "infcanvas/studio_image"));
    const spec = data.studio
      ? SPEC_BY_TYPE[studioSpecType]
      : SPEC_BY_TYPE[TYPE_BY_KIND[data.kind || "image"]];
    if (data.studio) {
      const studioModel = typeof data.studioModel === "string" && data.studioModel
        ? data.studioModel
        : (studioKind === "video"
            ? STUDIO_VIDEO_DEFAULT_MODEL
            : (studioKind === "audio"
                ? STUDIO_AUDIO_DEFAULT_MODEL
                : (studioKind === "text" ? STUDIO_TEXT_DEFAULT_MODEL : STUDIO_DEFAULT_MODEL)));
      Object.assign(data, {
        studio: true,
        studioKind,
        studioModel,
        studioRatio: typeof data.studioRatio === "string" && data.studioRatio
          ? data.studioRatio : (studioKind === "video" ? "16:9" : "1:1"),
        studioSize: typeof data.studioSize === "string" ? data.studioSize : "",
        studioCount: 1,
        studioSeconds: studioKind === "audio"
          ? studioAudioClampSeconds(studioModel, data.studioSeconds)
          : (studioKind === "text" ? 1 : Math.max(1, Math.min(20, Number(data.studioSeconds) || 5))),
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
        studioCleanup: !!data.studioCleanup,
        studioRefs: Array.isArray(data.studioRefs) ? data.studioRefs : [],
      });
    }
    if (spec) {
      data.legacyType = spec.type;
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

/* Older versions left a result node beside the generator showing the same image. Fold
   it away on load: the image stays in the generator, so old canvases look like new
   output (material → generator). */
function foldResultNodes(doc) {
  const nodes = doc.nodes || [];
  const byId = new Map(nodes.map((entry) => [String(entry.id), entry]));
  const drop = new Map();
  for (const entry of nodes) {
    const ownerId = entry?.data?.resultOf;
    if (!ownerId) continue;
    const owner = byId.get(String(ownerId));
    /* Leave a generator with no result to show untouched: the image is only in the result node. */
    if (!owner?.data?.result) continue;
    drop.set(String(entry.id), String(owner.id));
  }
  if (!drop.size) return;
  doc.nodes = nodes.filter((entry) => !drop.has(String(entry.id)));
  doc.edges = (doc.edges || []).filter((edge) =>
    !drop.has(String(edge.source)) && !drop.has(String(edge.target)));
  for (const ownerId of new Set(drop.values())) {
    const owner = byId.get(ownerId);
    if (owner?.data) owner.data.resultNodes = [];
  }
}

/* Helper pills (cleanup VRAM/RAM/both and text collage) were retired from the
   node library. Old saved canvases may still contain them; drop those nodes and
   every edge touching them on load so no ghost pill survives the upgrade. */
const RETIRED_TYPES = new Set([
  "infcanvas/cleanup_vram", "infcanvas/cleanup_ram",
  "infcanvas/cleanup_both", "infcanvas/text_merge",
]);
function dropRetiredNodes(doc) {
  const nodes = doc.nodes || [];
  const role = (entry) => entry?.data?.role;
  const retired = new Set(nodes
    .filter((entry) => role(entry) === "cleanup" || role(entry) === "text_merge"
      || RETIRED_TYPES.has(entry?.type))
    .map((entry) => String(entry.id)));
  if (!retired.size) return;
  doc.nodes = nodes.filter((entry) => !retired.has(String(entry.id)));
  doc.edges = (doc.edges || []).filter((edge) =>
    !retired.has(String(edge?.source)) && !retired.has(String(edge?.target)));
}

/* The very first Vue-Flow canvas format (before LiteGraph's graph:{} wrapper)
   saved nodes at the top level with type "demo" and media stored as
   `data.media` / `data.inputMedia` arrays of { name, kind, ref }. Map it onto
   the current single-node schema so old files open as real, editable nodes
   instead of silently loading as an empty canvas. */
function migrateDemoNodes(doc, data) {
  const idMap = new Map();
  for (const node of (Array.isArray(data.nodes) ? data.nodes : [])) {
    const raw = node?.data || {};
    const kind = raw.kind || "image";
    const spec = SPEC_BY_TYPE[TYPE_BY_KIND[kind] || "image"] || SPEC_BY_TYPE[TYPE_BY_KIND.image];
    const toAsset = (entry) => {
      if (!entry || typeof entry !== "object") return null;
      const ref = entry.ref || {};
      const asset = {
        name: entry.name || ref.filename || "",
        filename: ref.filename || "",
        subfolder: ref.subfolder || "",
        type: ref.type || "input",
        kind: entry.kind || kind,
      };
      refreshViewUrl(asset);
      return asset.filename ? asset : null;
    };
    const input = (Array.isArray(raw.inputMedia) ? raw.inputMedia.map(toAsset) : []).find(Boolean) || null;
    const result = (Array.isArray(raw.media) ? raw.media.map(toAsset) : []).find(Boolean) || null;
    const created = {
      id: String(node.id),
      type: "ic",
      position: {
        x: Number(node.position?.x) || 0,
        y: Number(node.position?.y) || 0,
      },
      data: {
        role: "media", kind, legacyType: node.type || "demo",
        title: String(raw.label || "").trim() || spec.title,
        asset: input || null,
        result: result || null,
        text: "", prompt: "", negative: "",
        seed: 0, steps: 20, width: 512, height: 512,
        workflow: raw.workflow || spec.workflow || "",
        status: "idle", error: "",
        size: spec.size.slice(),
        assetOnly: !!spec.assetOnly,
        materialSkinV2: !!spec.assetOnly,
        audioCompactV1: !!spec.assetOnly && spec.kind === "audio",
      },
    };
    idMap.set(String(node.id), created);
    doc.nodes.push(created);
  }
  for (const edge of (Array.isArray(data.edges) ? data.edges : [])) {
    if (!idMap.has(String(edge?.source)) || !idMap.has(String(edge?.target))) continue;
    /* Material nodes are output-only: an old wire that targeted one pointed at
       the retired generator input, so there is no handle to land on now. */
    if (idMap.get(String(edge.target))?.data?.assetOnly) continue;
    doc.edges.push({
      id: String(edge.id || ("e_" + Math.random().toString(36).slice(2, 8))),
      source: String(edge.source), sourceHandle: "out",
      target: String(edge.target), targetHandle: "in",
      type: "ic",
    });
  }
  doc.viewport = normalizeViewport(data.viewport);
}

function hydrate(doc, data) {
  if (!data) return;
  if (Number(data.version) >= 2 && Array.isArray(data.nodes)) {
    doc.nodes = data.nodes;
    doc.edges = Array.isArray(data.edges) ? data.edges : [];
    doc.groups = Array.isArray(data.groups) ? data.groups : [];
    for (const node of doc.nodes) normalizeNodeData(node?.data);
    foldResultNodes(doc);
    /* Material nodes expose an output port only: drop any incoming wire left
       by a converted legacy generator so no edge targets a missing handle. */
    const materialIds = new Set(doc.nodes
      .filter((n) => n?.data?.assetOnly)
      .map((n) => String(n.id)));
    if (materialIds.size) {
      doc.edges = doc.edges.filter((edge) => !materialIds.has(String(edge.target)));
    }
    /* The unified node exposes a single input handle ("in"), and only in its
       generator state. Normalize legacy edges that targeted the old four
       typed handles so their lines survive. */
    const genIds = new Set(doc.nodes
      .filter((n) => n?.data?.role === "media" && !n.data.asset && !n.data.assetOnly)
      .map((n) => String(n.id)));
    for (const edge of doc.edges) {
      if (genIds.has(String(edge.target))) edge.targetHandle = "in";
    }
    doc.viewport = normalizeViewport(data.viewport);
    dropRetiredNodes(doc);
    return;
  }
  /* v1 came in two shapes: LiteGraph's graph:{nodes,links} (handled below) and
     the earlier top-level nodes:[] with type "demo" (handled above). Pick by
     shape, not by version number alone. */
  if (Array.isArray(data.nodes) && !data.graph) {
    migrateDemoNodes(doc, data);
    dropRetiredNodes(doc);
    return;
  }
  try { migrateLegacyGraph(doc, data); }
  catch (error) {
    console.error("[InfCanvas] migrate failed", error);
    toast("error", tr("core.canvasMigrationFailed"), String(error));
  }
  dropRetiredNodes(doc);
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
  const write = backend.save(name, payload);
  doc._saveInFlight = write;
  try {
    await write;
  } catch (error) {
    if (!silent) {
      toast("error", tr("core.failedSaveCanvas"), String(error?.message || error));
    }
    return false;
  } finally {
    if (doc._saveInFlight === write) doc._saveInFlight = null;
  }
  if (!state.docs.includes(doc)) return false;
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
   command. Two layers hold stale data: our api-config object_info promise and
   the workflow-name list cached in flow.js. Clear both and ask the host to
   re-register its node defs. */
async function refreshNodeDefinitions() {
  try { await API()?.execute?.("Comfy.RefreshNodeDefinitions"); }
  catch (error) { /* host command may be unavailable — local caches still clear */ }
  try { NS.apiConfig?.refreshDefs?.(); } catch (error) { /* optional module */ }
  try { window.dispatchEvent(new CustomEvent("infcanvas:workflows-changed")); }
  catch (error) { /* no listeners yet */ }
  toast("success", tr("core.nodeDefinitionsRefreshed"));
}

/* Build a new canvas tab from an in-memory payload. Shared by Ctrl+O file
   import and any caller that already holds a canvas object; `hydrate` accepts
   both v2 and legacy v1 payloads. Returns the new doc (or null). */
function openFromPayload(data, fallbackName = "") {
  /* Accept every format hydrate() knows how to migrate: current v2 (top-level
     nodes), the early demo canvas (top-level nodes, version 1), and LiteGraph
     exports (graph:{ nodes, links }). Rejecting the latter two here used to
     make valid old canvases unimportable before hydrate() ever saw them. */
  const hasNodes = Array.isArray(data?.nodes);
  const hasLegacyGraph = Array.isArray(data?.graph?.nodes);
  if (!data || typeof data !== "object" || (!hasNodes && !hasLegacyGraph)) {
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
    LEGACY_TYPE,
    TYPE_BY_LEGACY,
    specOf,
    TITLE_H,
    SLOT_IDS,
    baseName,
    BOOKMARKS_KEY,
    LEGACY_MODE_NAMES,
    persistTabs,
    writeDraft,
    readDraft,
    sameCanvasGraph,
    clearDraft,
    newNodeId,
    nodeFromSpec,
    migrateLegacyGraph,
    normalizeViewport,
    migrateMode,
    normalizeNodeData,
    foldResultNodes,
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
    saveActive,
    showsUnsavedIndicator,
    closeDoc,
    closeDocsAt
  };
}
