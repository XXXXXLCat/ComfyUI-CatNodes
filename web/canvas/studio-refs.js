/* Studio reference picks: the official Image and Video Studio reference
   area logic (reference images / videos / audio clips), ported for the canvas
   Studio node. Pure picture/clip math (caps, span fitting, role picking),
   media metadata probes, waveform peaks and the trim film-strip reader.
   No Vue dependency; the node view owns reactive state and i18n. */

export const PICTURE_TYPES = "image/png,image/jpeg,image/webp";
export const PICK_ACCEPT = "image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/flac,audio/ogg";
export const MAX_PICTURE_BYTES = 20_000_000;
export const MAX_CLIP_BYTES = 200_000_000;
export const MAX_SOUND_BYTES = 50_000_000;
export const SOUND_EXTS = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/flac": "flac",
  "audio/x-flac": "flac",
  "audio/ogg": "ogg",
};

const EXT_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  flac: "audio/flac",
  ogg: "audio/ogg",
};

/* Some pickers/drops hand over an empty MIME type; fall back to the suffix. */
export function fileTypeOf(file) {
  const type = String(file?.type || "").toLowerCase();
  if (type) return type;
  const ext = String(file?.name || "").toLowerCase().split(".").pop();
  return EXT_TYPES[ext] || "";
}

/* "" when the file may be used as a reference picture; otherwise the reason
   key the node view translates: "unreadable" (wrong type) or "big" (>20 MB). */
export function pictureRefusal(file) {
  if (!PICTURE_TYPES.split(",").includes(fileTypeOf(file))) return "unreadable";
  if (Number(file?.size) > MAX_PICTURE_BYTES) return "big";
  return "";
}

export const newPickId = () =>
  "pick_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);

export const tenth = (n) => Math.round(Number(n) * 10) / 10;

export const clockText = (n) => {
  const value = tenth(n);
  return `${Math.floor(value / 60)}:${(value % 60).toFixed(1).padStart(4, "0")}`;
};

export const isClip = (p) => p?.kind === "video";
export const isSound = (p) => p?.kind === "audio";
export const isTimed = (p) => isClip(p) || isSound(p);

export const topOf = (p) => Math.floor((Number(p?.duration) || 0) * 10) / 10;
export const lengthOf = (p) =>
  tenth(Math.max(0, (Number(p?.to) || 0) - (Number(p?.from) || 0)));

/* Roles a model can hold, in menu order. Images only ever take a reference;
   video models add start / end frames when they accept a first (and last) one. */
export const rolesFor = (m) =>
  m.kind === "image"
    ? m.refs ? ["ref"] : []
    : [
        ...(m.refs ? ["ref"] : []),
        ...(m.start ? ["start"] : []),
        ...(m.start && m.end !== "no" ? ["end"] : []),
      ];

export const takesPictures = (m) => (m.refs ?? 0) > 0 || !!m.start;

export const clipsOf = (list) => list.filter(isClip);
export const soundsOf = (list) => list.filter(isSound);
export const clipsUsed = (list, but) =>
  tenth(clipsOf(list).filter((p) => p !== but).reduce((n, p) => n + lengthOf(p), 0));
export const soundsUsed = (list, but) =>
  tenth(soundsOf(list).filter((p) => p !== but).reduce((n, p) => n + lengthOf(p), 0));

export const roomFor = (list, p, c) =>
  Math.min(c.each[1], tenth(c.total - (isSound(p) ? soundsUsed(list, p) : clipsUsed(list, p))));

/* Clamp a pick's [from, to] into its duration and the model's per-clip and
   total limits (official fitSpan). Mutates `p` and returns it. */
export function fitSpan(p, list, c) {
  const top = topOf(p);
  const len = tenth(Math.min(
    roomFor(list, p, c),
    top,
    Math.max(c.each[0], (Number(p.to) || 0) - (Number(p.from) || 0)),
  ));
  p.from = tenth(Math.max(0, Math.min(Number(p.from) || 0, top - len)));
  p.to = tenth(p.from + len);
  return p;
}

/* Drag/keyboard results for the trim bar: only the edited edge changes. */
export function trimMoveEdge(p, list, c, edge, t) {
  const min = c.each[0];
  const top = topOf(p);
  const max = Math.min(top, roomFor(list, p, c));
  if (edge === "start") {
    return { from: tenth(Math.min(p.to - min, Math.max(p.to - max, 0, t))) };
  }
  return { to: tenth(Math.max(p.from + min, Math.min(p.from + max, top, t))) };
}

export function trimMoveSpan(p, start) {
  const len = lengthOf(p);
  const from = tenth(Math.max(0, Math.min(topOf(p) - len, start)));
  return { from, to: tenth(from + len) };
}

/* null when the video fits the model's clip quality rule ({ side, pixels }). */
export function clipUnfit(m, p) {
  if (!m.clips) return null;
  const [least, most] = m.clips.side ?? [0, Infinity];
  const w = Number(p.w) || 0;
  const h = Number(p.h) || 0;
  if (!w || !h) return null;
  if (Math.min(w, h) < least || w * h < (m.clips.pixels ?? 0)) return { kind: "small", w, h };
  if (Math.max(w, h) > most) return { kind: "large", w, h };
  return null;
}

const freeRole = (roles, kept, role, m) =>
  roles.includes(role) &&
  (role === "ref"
    ? kept.filter((k) => k.role === "ref" && !isTimed(k)).length < m.refs
    : !kept.some((k) => k.role === role));

/* Official fitPicks(): drop or re-role picks that no longer fit the model
   (model switch, or validating an attach), then shorten clips/audio to the
   remaining room and keep the original order. Returns the kept array; items
   that survive may be mutated by fitSpan. */
export function fitPicks(list, m) {
  const roles = rolesFor(m);
  const before = list;
  let kept = [];
  const ordered = [...before.filter((x) => x.role !== "ref"), ...before.filter((x) => x.role === "ref")];
  for (const p of ordered) {
    const free = (role) => freeRole(roles, kept, role, m);
    if (isSound(p)) {
      if (m.audios && kept.filter(isSound).length < m.audios.max) {
        p.role = "ref";
        kept.push(p);
      }
      continue;
    }
    if (isClip(p)) {
      if (m.clips && kept.filter(isClip).length < m.clips.max && !clipUnfit(m, p)) {
        p.role = "ref";
        kept.push(p);
      }
      continue;
    }
    const spare = p.role === "ref"
      ? (roles.includes("ref") ? [] : ["start"])
      : p.role === "end" && kept.some((k) => k.role === "start")
        ? []
        : p.role === "end"
          ? ["ref", "start"]
          : ["ref"];
    const role = [p.role, ...spare].find(free);
    if (role) kept.push({ ...p, role });
  }
  kept.sort((a, b) =>
    before.findIndex((p) => p.id === a.id) - before.findIndex((p) => p.id === b.id));
  if (m.files) {
    let n = 0;
    kept = kept.filter((p) => p.role !== "ref" || ++n <= m.files);
  }
  if (m.audios) {
    for (const p of soundsOf(kept)) {
      const rest = soundsOf(kept).filter((x) => x !== p).reduce((n, x) => n + lengthOf(x), 0);
      if (tenth(m.audios.total - rest) < m.audios.each[0] || (p.duration > 0 && topOf(p) < m.audios.each[0])) {
        kept = kept.filter((x) => x !== p);
      } else {
        fitSpan(p, kept, m.audios);
      }
    }
  }
  if (m.clips) {
    for (const p of clipsOf(kept)) {
      const rest = clipsOf(kept).filter((x) => x !== p).reduce((n, x) => n + lengthOf(x), 0);
      if (tenth(m.clips.total - rest) < m.clips.each[0] || (p.duration > 0 && topOf(p) < m.clips.each[0])) {
        kept = kept.filter((x) => x !== p);
      } else {
        fitSpan(p, kept, m.clips);
      }
    }
  }
  return kept;
}

export function nextRoleFor(list, m) {
  const roles = rolesFor(m);
  const held = (role) => list.some((p) => p.role === role);
  if (roles.includes("ref") && (held("ref") || !(held("start") || held("end")))) return "ref";
  return roles.find((role) => role !== "ref" && !held(role)) ?? null;
}

export const refsFull = (list, m) =>
  list.filter((p) => p.role === "ref" && !isTimed(p)).length >= m.refs;
export const filesFull = (list, m) => !!m.files && list.length >= m.files;
export const soundsFull = (list, m) =>
  !m.audios ||
  soundsOf(list).length >= m.audios.max ||
  tenth(m.audios.total - soundsUsed(list)) < m.audios.each[0];
export const clipsFull = (list, m) =>
  !m.clips ||
  clipsOf(list).length >= m.clips.max ||
  tenth(m.clips.total - clipsUsed(list)) < m.clips.each[0];

export const soundAlone = (m, list) =>
  list.some(isSound) && m.audios?.alone === false && list.every(isSound);

/* Official picturesProblem() as a translatable { key, params } issue, or
   null when the picks satisfy the model. */
export function picturesIssue(m, list, seconds = 0) {
  const has = (role) => list.some((p) => p.role === role);
  const films = list.filter(isClip);
  /* A wired asset the active model cannot hold at all still demands a
     warning (and a disabled Generate) instead of silently being ignored. */
  if (soundsOf(list).length && !m.audios) {
    return { key: "studio.noSoundModel", params: {} };
  }
  if (films.length && !m.clips) {
    return { key: "studio.noClipModel", params: {} };
  }
  /* Models that work from one wired clip (video extend) require it before
     Generate: nothing can be continued from an empty timeline. */
  if (m.needsClip && !films.length) {
    return { key: m.clipNeedKey || "studio.extendNoClip", params: {} };
  }
  if (list.some((p) => !isTimed(p)) && !takesPictures(m)) {
    return { key: "studio.noPictures", params: { model: m.name } };
  }
  if (
    m.clips?.withOutput &&
    films.length &&
    tenth(films.reduce((n, p) => n + lengthOf(p), 0) + (Number(seconds) || 0)) > m.clips.withOutput
  ) {
    return { key: "studio.clipsWithOutput", params: { model: m.name, max: m.clips.withOutput } };
  }
  if (m.needsImage && !list.length) {
    return { key: "studio.needsImage", params: { model: m.name } };
  }
  if (m.kind !== "video") return null;
  if (has("ref") && (has("start") || has("end"))) {
    return { key: "studio.framesOrRefs", params: { model: m.name } };
  }
  if (has("end") && !has("start") && m.end !== "alone") {
    return { key: "studio.needsStart", params: { model: m.name } };
  }
  if (soundAlone(m, list)) {
    return { key: "studio.soundAlone", params: { model: m.name } };
  }
  if (m.files && list.filter((p) => p.role === "ref").length > m.files) {
    return { key: "studio.filesFull", params: { model: m.name, max: m.files } };
  }
  return null;
}

/* Normalize a persisted ref (new pick shape or a legacy wire mirror) into the
   complete pick object the reference strip and trim bar expect. */
export function normalizePick(r, index, m) {
  const kind = ["image", "video", "audio"].includes(r.kind) ? r.kind : "image";
  const roles = rolesFor(m);
  let role = roles.includes(r.role) ? r.role : "";
  if (!role) {
    if (kind !== "image") role = roles.includes("ref") ? "ref" : (roles[0] || "ref");
    else if (m.kind === "image") role = "ref";
    else if ((m.refs ?? 0) > 0) role = "ref";
    else role = roles[index] || roles[0] || "ref";
  }
  let duration = kind === "image"
    ? 0
    : Math.max(0, Number(r.duration != null ? r.duration : r.length) || 0);
  let from = kind === "image"
    ? 0
    : Math.max(0, Number(r.from != null ? r.from : r.start) || 0);
  let to;
  if (kind === "image") to = 0;
  else if (r.to != null) to = Math.max(from, Number(r.to) || 0);
  else if (duration > 0) to = duration;
  else to = from + Math.max(0, Number(r.length) || 0);
  if (duration <= 0 && kind !== "image") duration = to;
  if (duration > 0) {
    from = Math.min(from, duration);
    to = Math.min(Math.max(to, from), duration);
  }
  const name = String(r.name || r.filename || "");
  const pick = {
    ...r,
    kind,
    role,
    name,
    filename: String(r.filename || r.name || ""),
    subfolder: String(r.subfolder || ""),
    type: String(r.type || "input"),
    url: String(r.url || ""),
    w: Number(r.w) || 0,
    h: Number(r.h) || 0,
    duration,
    from,
    to,
    title: String(r.title || r.name || ""),
  };
  if (kind === "video") {
    pick.heard = !!r.heard;
    pick.sound = r.sound === undefined ? true : !!r.sound;
  } else {
    delete pick.heard;
    delete pick.sound;
  }
  return pick;
}

const PICK_FIELDS = [
  "id", "kind", "name", "filename", "subfolder", "type", "url", "w", "h",
  "duration", "from", "to", "role", "sound", "heard", "title",
];

/* Only the persisted pick fields; computed view fields never enter storage. */
export function cleanPick(p) {
  const out = {};
  for (const key of PICK_FIELDS) {
    if (p[key] !== undefined) out[key] = p[key];
  }
  return out;
}

/* createImageBitmap width/height for a chosen picture; null when unreadable. */
export async function measureBlob(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const size = [bmp.width, bmp.height];
    bmp.close?.();
    return size;
  } catch (error) {
    return null;
  }
}

/* Read a video/audio file's duration and (video) pixel size via metadata. */
export function clipMeta(url, kind = "video") {
  return new Promise((resolve) => {
    const player = document.createElement(kind);
    const done = (meta) => {
      clearTimeout(timer);
      try {
        player.removeAttribute("src");
        player.load?.();
      } catch (error) { /* optional */ }
      resolve(meta);
    };
    const timer = setTimeout(() => done(null), 8000);
    player.preload = "metadata";
    player.muted = true;
    player.addEventListener("loadedmetadata", () => done(
      Number.isFinite(player.duration) && player.duration > 0 &&
        (kind === "audio" || player.videoWidth)
        ? { duration: player.duration, w: player.videoWidth || 0, h: player.videoHeight || 0 }
        : null
    ), { once: true });
    player.addEventListener("error", () => done(null), { once: true });
    try { player.src = url; } catch (error) { done(null); }
  });
}

const soundCache = new Map();

/* ISO-BMFF (MP4/MOV): walk top-level boxes with Blob slices (large clips are
   never read whole) and look for a `soun` handler inside `moov`. */
async function mp4HasAudio(blob) {
  const total = Number(blob.size) || 0;
  let off = 0;
  for (let guard = 0; guard < 4096 && off + 8 <= total; guard += 1) {
    let head;
    try {
      head = new DataView(await blob.slice(off, Math.min(total, off + 16)).arrayBuffer());
    } catch (error) {
      return false;
    }
    if (head.byteLength < 8) return false;
    let size = head.getUint32(0);
    const type = String.fromCharCode(
      head.getUint8(4), head.getUint8(5), head.getUint8(6), head.getUint8(7));
    let headLen = 8;
    if (size === 1) {
      if (head.byteLength < 16) return false;
      const big = head.getBigUint64(8);
      if (big > BigInt(Number.MAX_SAFE_INTEGER)) return false;
      size = Number(big);
      headLen = 16;
    } else if (size === 0) {
      size = total - off;
    }
    if (size < headLen) return false;
    if (type === "moov") {
      const cap = Math.min(size, 48 * 1024 * 1024);
      let buf;
      try {
        buf = new Uint8Array(await blob.slice(off + headLen, off + headLen + cap).arrayBuffer());
      } catch (error) {
        return false;
      }
      for (let i = 0; i + 16 <= buf.length; i += 1) {
        if (buf[i] === 0x68 && buf[i + 1] === 0x64 && buf[i + 2] === 0x6c && buf[i + 3] === 0x72 &&
            buf[i + 12] === 0x73 && buf[i + 13] === 0x6f && buf[i + 14] === 0x75 && buf[i + 15] === 0x6e) {
          return true;
        }
      }
      return false;
    }
    off += size;
  }
  return false;
}

const ebmlLen = (first) => {
  if (first & 0x80) return 1;
  if (first & 0x40) return 2;
  if (first & 0x20) return 3;
  if (first & 0x10) return 4;
  return 0;
};
const ebmlSizeAt = (bytes, pos) => {
  const first = bytes[pos];
  const len = ebmlLen(first);
  if (!len || pos + len > bytes.length) return null;
  let value = first & (0xff >> len);
  let allOnes = value === (0xff >> len);
  for (let i = 1; i < len; i += 1) {
    value = value * 256 + bytes[pos + i];
    if (bytes[pos + i] !== 0xff) allOnes = false;
  }
  return { len, value, unknown: allOnes };
};
/* EBML (WebM/Matroska): find the Tracks element in the file head and report
   whether any TrackEntry has TrackType 2 (audio). */
async function webmHasAudio(blob) {
  let bytes;
  try {
    bytes = new Uint8Array(await blob.slice(0, Math.min(Number(blob.size) || 0, 4 * 1024 * 1024)).arrayBuffer());
  } catch (error) {
    return false;
  }
  for (let at = 0; at + 4 <= bytes.length; at += 1) {
    if (bytes[at] !== 0x16 || bytes[at + 1] !== 0x54 || bytes[at + 2] !== 0xae || bytes[at + 3] !== 0x6b) continue;
    const size = ebmlSizeAt(bytes, at + 4);
    if (!size) continue;
    let pos = at + 4 + size.len;
    const end = size.unknown ? bytes.length : Math.min(bytes.length, pos + size.value);
    for (let guard = 0; guard < 4096 && pos < end; guard += 1) {
      const idLen = ebmlLen(bytes[pos]);
      if (!idLen || pos + idLen > end) break;
      let id = 0;
      for (let i = 0; i < idLen; i += 1) id = id * 256 + bytes[pos + i];
      const csize = ebmlSizeAt(bytes, pos + idLen);
      if (!csize) break;
      const body = pos + idLen + csize.len;
      const bodyEnd = csize.unknown ? end : Math.min(end, body + csize.value);
      if (id === 0xae) {
        let p = body;
        for (let g = 0; g < 256 && p < bodyEnd; g += 1) {
          const tl = ebmlLen(bytes[p]);
          if (!tl || p + tl >= bodyEnd) break;
          let tid = 0;
          for (let i = 0; i < tl; i += 1) tid = tid * 256 + bytes[p + i];
          const ts = ebmlSizeAt(bytes, p + tl);
          if (!ts) break;
          const tbody = p + tl + ts.len;
          const tend = ts.unknown ? bodyEnd : Math.min(bodyEnd, tbody + ts.value);
          if (tid === 0x83) {
            let val = 0;
            for (let i = tbody; i < Math.min(tend, tbody + 4); i += 1) val = val * 256 + bytes[i];
            if (val === 2) return true;
          }
          p = tend;
        }
      }
      pos = bodyEnd;
    }
  }
  return false;
}

async function decodeAudioIn(blob) {
  if (Number(blob?.size) > 80 * 1024 * 1024) return false;
  const Sound = window.AudioContext || window.webkitAudioContext;
  if (!Sound) return false;
  let sound = null;
  try {
    sound = new Sound();
    const buffer = await sound.decodeAudioData(await blob.arrayBuffer());
    return !!(buffer && buffer.numberOfChannels > 0 && buffer.duration > 0);
  } catch (error) {
    return false;
  } finally {
    try { sound?.close?.(); } catch (error) { /* optional */ }
  }
}

/* Best-effort check that a video carries an audio track (drives the
   "Use this video's sound" checkbox). Container headers are inspected first
   (MP4/MOV `hdlr soun`, WebM TrackType 2), so common clips need no full
   decode; unknown containers fall back to WebAudio. Accepts a File / Blob or
   a URL (fetched once and cached per URL). */
export async function soundIn(source) {
  if (!source) return false;
  if (typeof source === "string") {
    if (soundCache.has(source)) return soundCache.get(source);
    const probe = (async () => {
      try {
        const response = await fetch(source);
        if (!response.ok) return false;
        return soundIn(await response.blob());
      } catch (error) {
        return false;
      }
    })();
    soundCache.set(source, probe);
    return probe;
  }
  const blob = source;
  if (/^audio\//i.test(String(blob.type || ""))) return true;
  let head;
  try {
    head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  } catch (error) {
    return false;
  }
  if (head.length >= 12) {
    const four = (at) => String.fromCharCode(head[at], head[at + 1], head[at + 2], head[at + 3]);
    if (["ftyp", "moov", "mdat", "free", "skip", "wide"].includes(four(4))) return mp4HasAudio(blob);
    if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return webmHasAudio(blob);
  }
  return decodeAudioIn(blob);
}

const waveCache = new Map();

/* Audio waveform peaks (0..1), cached per URL like the desktop WeakMap. */
export async function peaksOf(url) {
  if (!url) return [];
  if (waveCache.has(url)) return waveCache.get(url);
  let peaks = [];
  let sound = null;
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const Sound = window.AudioContext || window.webkitAudioContext;
    if (Sound) {
      sound = new Sound();
      const data = (await sound.decodeAudioData(await blob.arrayBuffer())).getChannelData(0);
      const step = Math.max(1, Math.floor(data.length / 240));
      peaks = Array.from({ length: Math.ceil(data.length / step) }, (_, i) => {
        let top = 0;
        for (let at = i * step; at < Math.min(data.length, (i + 1) * step); at += Math.max(1, step >> 6)) {
          top = Math.max(top, Math.abs(data[at]));
        }
        return top;
      });
    }
  } catch (error) {
    peaks = [];
  } finally {
    try { sound?.close?.(); } catch (error) { /* optional */ }
  }
  waveCache.set(url, peaks);
  return peaks;
}

const stripTurns = new WeakMap();

/* Paint the trim film strip: a waveform for audio, sampled video frames
   across the clip's duration for video (official drawStrip). */
export async function drawStrip(canvas, p, url) {
  const turn = (stripTurns.get(canvas) ?? 0) + 1;
  stripTurns.set(canvas, turn);
  const current = () => stripTurns.get(canvas) === turn;
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  const g = canvas.getContext("2d");
  if (!g) return;
  if (isSound(p)) {
    const peaks = await peaksOf(url);
    if (!current() || !peaks.length) return;
    const most = Math.max(...peaks, 0.01);
    const wide = canvas.width / peaks.length;
    g.fillStyle = getComputedStyle(canvas).color;
    peaks.forEach((peak, i) => {
      const tall = Math.max(scale, (peak / most) * canvas.height);
      g.fillRect(i * wide, (canvas.height - tall) / 2, Math.max(scale, wide * 0.6), tall);
    });
    return;
  }
  const ratio = p.w && p.h ? p.w / p.h : 16 / 9;
  const tile = Math.max(8, canvas.height * ratio);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const settled = (event) => new Promise((resolve) => {
    v.addEventListener(event, resolve, { once: true });
    v.addEventListener("error", resolve, { once: true });
    setTimeout(resolve, 3000);
  });
  try {
    v.src = url;
    await settled("loadeddata");
    for (let x = 0; x < canvas.width && current(); x += tile) {
      v.currentTime = Math.min(
        Math.max(0, (p.duration || 0) - 0.05),
        ((x + tile / 2) / canvas.width) * (p.duration || 0),
      );
      await settled("seeked");
      if (current() && v.readyState >= 2) g.drawImage(v, x, 0, tile, canvas.height);
    }
  } finally {
    v.removeAttribute("src");
    v.load?.();
  }
}
