"""HTTP endpoints backing the embedded infinite canvas frontend.

Routes are registered under ``/api/infcanvas/*`` because ``app.api.fetchApi``
prefixes bare routes with ``/api``.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.parse
import uuid
from typing import Any

import folder_paths
from aiohttp import web
from server import PromptServer

try:
    from . import agent_bridge as _agent_bridge
except ImportError:  # pragma: no cover - direct module import fallback
    import agent_bridge as _agent_bridge

PACK_ROOT = os.path.dirname(os.path.realpath(__file__))
PLUGIN_ROOT = os.path.dirname(PACK_ROOT)

# Namespace folder for this plugin's data inside ``user/<user>/``. Canvas
# documents (in canvases/) live under it.
PLUGIN_DATA_DIR = "Cat-Nodes"

# Canvas names come from unconflictedName()/duplicateDoc() as e.g.
# "Unsaved Canvas (3)" and "Foo (Copy)", and users may type Chinese names.
# Reject only characters that are illegal in a file name (plus the ".."
# traversal check in _safe_name).
NAME_RE = re.compile(r"^[^/\\:*?\"<>|]{1,120}$")
STEM_RE = re.compile(r"[^A-Za-z0-9_\- ]")
MAX_UPLOAD_BYTES = 200 * 1024 * 1024
MAX_ASSETS = 600

KIND_BY_EXT = {
    ".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image",
    ".gif": "image", ".bmp": "image", ".avif": "image", ".svg": "image",
    ".mp4": "video", ".webm": "video", ".mov": "video", ".mkv": "video",
    ".avi": "video", ".gifv": "video",
    ".mp3": "audio", ".wav": "audio", ".flac": "audio", ".ogg": "audio",
    ".m4a": "audio", ".aac": "audio",
    ".txt": "text", ".md": "text", ".json": "text", ".csv": "text",
}

_registered = False


def _current_user() -> str:
    """当前用户 id；未开启多用户或无用户上下文时返回 ``default``。

    画布数据与 prefs 都按这个身份分目录：多用户下每个账号独立，单用户
    下统一落到 ``default``。与 input/output 的素材隔离共用同一个 contextvar。
    """
    try:
        from .multi_user_assets import current_user_id
    except Exception:
        try:
            from canvas.multi_user_assets import current_user_id
        except Exception:
            current_user_id = None
    if callable(current_user_id):
        try:
            uid = current_user_id()
            if uid:
                return str(uid)
        except Exception:
            pass
    return "default"


def _user_root() -> str:
    """用户私有根：``user/<用户>``（多用户）或 ``user/default``（单用户）。

    优先用 ComfyUI 原生的 ``get_public_user_directory(uid)``，它的拼接规则与
    宿主一致（含 SYSTEM_USER_PREFIX 等边界）；拿不到时退回手工拼接。
    """
    uid = _current_user()
    getter = getattr(folder_paths, "get_public_user_directory", None)
    if callable(getter):
        try:
            path = getter(uid)
            if path:
                return path
        except Exception:
            pass
    base = folder_paths.get_user_directory()
    return os.path.join(base, uid)


def _canvas_dir() -> str:
    path = os.path.join(_user_root(), PLUGIN_DATA_DIR, "canvases")
    os.makedirs(path, exist_ok=True)
    return path




def _upload_dir() -> str:
    """上传/导入素材直接落在 input 的用户根，不再多套一层 infcanvas。

    多用户下 ``get_input_directory()`` 已被隔离补丁解析为 ``input/<用户>``，
    单用户下就是全局 ``input`` —— 正好对应「按用户分类、单用户放 input 下」。
    """
    path = folder_paths.get_input_directory()
    os.makedirs(path, exist_ok=True)
    return path


def _safe_name(name: Any) -> str:
    if not isinstance(name, str):
        raise web.HTTPBadRequest(reason="Invalid name")
    value = name.strip()
    if (
        not NAME_RE.fullmatch(value)
        or value in (".", "..")
        or ".." in value
        or any(ord(ch) < 32 for ch in value)
    ):
        raise web.HTTPBadRequest(reason="Invalid name")
    return value


def _canvas_path(name: str) -> str:
    return os.path.join(_canvas_dir(), _safe_name(name) + ".json")


def _kind_of(filename: str) -> str | None:
    return KIND_BY_EXT.get(os.path.splitext(filename)[1].lower())


def _user_segment() -> str:
    """多用户素材隔离下，input/output 的"当前根"其实在 <全局根>/<user>。

    浏览器 <img> 无法带 comfy-user 头，只给 filename 的话宿主 /view 会按全局
    目录解析，正好命中全局池里的同名旧文件（生成结果因此显示成别人的图）。
    把用户段塞进 subfolder，URL 自己就带上了身份——这也是宿主 assets API 的
    形状。单用户模式两处根相同，返回空串，行为不变。"""
    try:
        import folder_paths
        root = os.path.abspath(folder_paths.input_directory)
        current = os.path.abspath(folder_paths.get_input_directory())
        if current != root:
            return os.path.basename(current)
    except Exception:
        pass
    return ""


def _view_url(filename: str, subfolder: str, folder_type: str) -> str:
    user = _user_segment()
    sub = str(subfolder or "")
    if user and sub != user and not sub.startswith(user + "/"):
        sub = "%s/%s" % (user, sub) if sub else user
    query = urllib.parse.urlencode(
        {"filename": filename, "subfolder": sub, "type": folder_type}
    )
    return "/view?" + query


def _scan_assets(root: str, folder_type: str, prefix: str = "") -> list[dict]:
    items: list[dict] = []
    if not os.path.isdir(root):
        return items
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
        rel_dir = os.path.relpath(dirpath, root)
        if rel_dir == ".":
            rel_dir = ""
        elif rel_dir.count(os.sep) >= 2:
            dirnames[:] = []
            continue
        else:
            rel_dir = rel_dir.replace("\\", "/")
        subfolder = "/".join(part for part in (prefix, rel_dir) if part)
        for filename in filenames:
            kind = _kind_of(filename)
            if kind is None:
                continue
            full = os.path.join(dirpath, filename)
            try:
                stat = os.stat(full)
            except OSError:
                continue
            items.append({
                "name": filename,
                "filename": filename,
                "subfolder": subfolder,
                "type": folder_type,
                "kind": kind,
                "size": stat.st_size,
                "mtime": int(stat.st_mtime),
                "url": _view_url(filename, subfolder, folder_type),
                "path": (subfolder + "/" if subfolder else "") + filename,
            })
            if len(items) >= MAX_ASSETS:
                return items
    return items


async def health(request: web.Request) -> web.Response:
    return web.json_response({"ok": True, "pack": "ComfyUI_InfiniteCanvas", "version": "0.1.0"})


async def list_canvases(request: web.Request) -> web.Response:
    canvases = []
    for filename in os.listdir(_canvas_dir()):
        if not filename.endswith(".json"):
            continue
        path = os.path.join(_canvas_dir(), filename)
        try:
            stat = os.stat(path)
        except OSError:
            continue
        canvases.append({
            "name": filename[:-5],
            "size": stat.st_size,
            "mtime": int(stat.st_mtime),
        })
    canvases.sort(key=lambda item: item["mtime"], reverse=True)
    return web.json_response({"canvases": canvases})


async def get_canvas(request: web.Request) -> web.Response:
    name = _safe_name(request.query.get("name", ""))
    path = _canvas_path(name)
    if not os.path.isfile(path):
        return web.json_response({"exists": False, "name": name})
    with open(path, "r", encoding="utf-8") as handle:
        data = json.load(handle)
    return web.json_response({"exists": True, "name": name, "data": data})


async def save_canvas(request: web.Request) -> web.Response:
    body = await request.json()
    name = _safe_name(body.get("name", ""))
    data = body.get("data")
    if not isinstance(data, (dict, list)):
        raise web.HTTPBadRequest(reason="Invalid canvas data")
    path = _canvas_path(name)
    # Optimistic concurrency: when the caller supplies the revision it read
    # (baseSavedAt), refuse to overwrite a newer on-disk copy. The browser's
    # own autosave never sends baseSavedAt, so it is unaffected: only external
    # writers (the MCP agent) opt into conflict detection.
    base = body.get("baseSavedAt")
    if base and os.path.isfile(path):
        try:
            with open(path, "r", encoding="utf-8") as handle:
                disk = json.load(handle)
            disk_saved = disk.get("savedAt") if isinstance(disk, dict) else None
        except (OSError, ValueError):
            disk_saved = None
        if disk_saved and str(disk_saved) != str(base):
            return web.json_response({
                "ok": False, "conflict": True,
                "detail": "磁盘版本较新（disk=%s, base=%s）" % (disk_saved, base),
                "diskSavedAt": disk_saved, "data": disk,
            }, status=409)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)
    return web.json_response({"ok": True, "name": name, "savedAt": data.get("savedAt") if isinstance(data, dict) else None})


async def delete_canvas(request: web.Request) -> web.Response:
    name = _safe_name(request.query.get("name", ""))
    path = _canvas_path(name)
    if os.path.isfile(path):
        os.remove(path)
    return web.json_response({"ok": True, "name": name})


async def upload_asset(request: web.Request) -> web.Response:
    if request.content_length and request.content_length > MAX_UPLOAD_BYTES:
        raise web.HTTPRequestEntityTooLarge(
            max_size=MAX_UPLOAD_BYTES, actual_size=request.content_length
        )
    reader = await request.multipart()
    field = await reader.next()
    if field is None or not field.filename:
        raise web.HTTPBadRequest(reason="Missing file field")
    filename = os.path.basename(field.filename.replace("\\", "/"))
    extension = os.path.splitext(filename)[1].lower()
    if extension not in KIND_BY_EXT:
        raise web.HTTPBadRequest(reason="Unsupported media type")
    payload = await field.read()
    if len(payload) > MAX_UPLOAD_BYTES:
        raise web.HTTPRequestEntityTooLarge(
            max_size=MAX_UPLOAD_BYTES, actual_size=len(payload)
        )
    stem = STEM_RE.sub("_", os.path.splitext(filename)[0])[:80].strip() or "asset"
    final = f"{stem}_{time.strftime('%Y%m%d%H%M%S')}_{os.getpid() % 1000}{extension}"
    path = os.path.join(_upload_dir(), final)
    with open(path, "wb") as handle:
        handle.write(payload)
    asset = {
        "name": final,
        "filename": final,
        "subfolder": "",
        "type": "input",
        "kind": KIND_BY_EXT[extension],
        "size": len(payload),
        "mtime": int(time.time()),
        "url": _view_url(final, "", "input"),
        "path": final,
    }
    return web.json_response({"ok": True, "asset": asset})


async def list_assets(request: web.Request) -> web.Response:
    items = _scan_assets(_upload_dir(), "input")
    items += _scan_assets(folder_paths.get_output_directory(), "output")
    items.sort(key=lambda item: item["mtime"], reverse=True)
    return web.json_response({"assets": items[:MAX_ASSETS]})


# ------------------------------------------------------- per-user prefs -----

# All canvas UI parameters (tabs, drafts, view flags, sidebar width, language,
# gallery view mode, ...) live in one per-user JSON file. Saved canvas documents
# stay as separate files in canvases/; this file is the single home for the
# small preferences that used to live in the browser's localStorage.
PREFS_FILE = "prefs.json"


def _prefs_path() -> str:
    """user/<用户>/Cat-Nodes/prefs.json — 多用户按账号隔离，单用户落 default。"""
    return os.path.join(_user_root(), PLUGIN_DATA_DIR, PREFS_FILE)


def _load_prefs() -> dict:
    try:
        with open(_prefs_path(), "r", encoding="utf-8") as handle:
            data = json.load(handle)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}



def _lang() -> str:
    """Active UI language for the current user, read from the shared prefs file.

    The canvas writes InfCanvas.Lang through the same prefs service, so the
    backend can localise error responses without the frontend sending headers.
    """
    try:
        return "en" if _load_prefs().get("InfCanvas.Lang") == "en" else "zh"
    except Exception:
        return "zh"


def _err(zh: str, en: str) -> str:
    """Return the error message in the active language."""
    return en if _lang() == "en" else zh


def _save_prefs(patch: dict) -> dict:
    """Shallow-merge a patch; ``None`` deletes a key. Atomic write prevents a
    half-written JSON file when several tabs save preferences concurrently."""
    if not isinstance(patch, dict):
        raise web.HTTPBadRequest(reason="prefs patch must be an object")
    path = _prefs_path()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    prefs = _load_prefs()
    for key, value in patch.items():
        if value is None:
            prefs.pop(str(key), None)
        else:
            prefs[str(key)] = value
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as handle:
        json.dump(prefs, handle, ensure_ascii=False, indent=2)
    os.replace(tmp, path)
    return prefs


async def get_prefs(request: web.Request) -> web.Response:
    return web.json_response({"prefs": _load_prefs()})


async def patch_prefs(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(reason="Invalid JSON")
    patch = payload.get("prefs") if isinstance(payload, dict) and "prefs" in payload else payload
    if not isinstance(patch, dict):
        raise web.HTTPBadRequest(reason="prefs patch must be an object")
    return web.json_response({"prefs": _save_prefs(patch)})
























































# ---------------------------------------------------------------- FFmpeg -----
# Video/audio node tools. The command lines, validation and output contracts are
# ported from the reference project (the original infinite-canvas reference project
# __init__.py: process_audio / process_video):
#   m4a = aac 192k / ipod / +faststart
#   mp4 = libx264 preset fast crf 18 / pad to even edges / yuv420p / +faststart
#   png = image2 -update 1 (one frame)
#   audio clip = atrim + concat; audio speed = chained atempo (0.5..2 per stage)
# Outputs are UUID-named files in the input user root, so the existing asset
# scanner, /view URL shape and node creation path all work unchanged.

_FFMPEG_CACHE: dict[str, str | None] = {}
_AUDIO_PROCESS_TIMEOUT = 300
_VIDEO_PROCESS_TIMEOUT = 600

_AUDIO_OUT_ARGS = [
    "-map", "0:a:0", "-vn", "-c:a", "aac", "-b:a", "192k",
    "-f", "ipod", "-movflags", "+faststart",
]
_VIDEO_OUT_ARGS = [
    "-map", "0:V:0", "-c:v", "libx264", "-preset", "fast", "-crf", "18",
    "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-pix_fmt", "yuv420p",
    "-f", "mp4", "-movflags", "+faststart",
]
_FRAME_LABELS = {"current": "当前帧", "first": "首帧", "last": "尾帧"}
_ROLE_KIND = {"asset-audio": "audio", "asset-video": "video", "asset-image": "image"}


def _ffmpeg_bin(kind: str = "ffmpeg") -> str | None:
    if kind in _FFMPEG_CACHE:
        return _FFMPEG_CACHE[kind]
    exe = shutil.which(kind)
    if not exe:
        try:
            import imageio_ffmpeg
            bundled = imageio_ffmpeg.get_ffmpeg_exe()
            if kind == "ffmpeg":
                exe = bundled
            else:
                candidate = os.path.join(os.path.dirname(bundled), kind + ".exe")
                exe = candidate if os.path.isfile(candidate) else None
        except Exception:
            exe = None
    _FFMPEG_CACHE[kind] = exe
    return exe


def _subprocess_flags() -> dict[str, int]:
    """Do not let FFmpeg pop a console window on Windows."""
    if os.name != "nt":
        return {}
    return {"creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0)}


async def _run_media_cmd(cmd: list[str], timeout: int, want_stderr: bool = False) -> str:
    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        **_subprocess_flags(),
    )
    try:
        out, err = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.communicate()
        raise RuntimeError(_err("媒体处理超时，请缩短片段或降低变速倍数", "Media processing timed out; shorten the clip or lower the speed"))
    if proc.returncode != 0:
        detail = (err or b"").decode("utf-8", "replace").strip().splitlines()
        raise RuntimeError(detail[-1] if detail else _err(f"FFmpeg 退出码 {proc.returncode}", f"FFmpeg exit code {proc.returncode}"))
    # showinfo/metadata filters report frame timestamps on stderr; the default
    # (stdout) is preserved for every other media command.
    stream = err if want_stderr else out
    return (stream or b"").decode("utf-8", "replace").strip()


async def _probe_duration(path: str) -> float | None:
    probe = _ffmpeg_bin("ffprobe")
    if not probe:
        return None
    try:
        text = await _run_media_cmd([
            probe, "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", path,
        ], 30)
        value = float(text.splitlines()[0])
        return value if value > 0 else None
    except Exception:
        return None


async def _probe_video(path: str) -> dict | None:
    """ffprobe: duration / resolution / audio+video presence."""
    probe = _ffmpeg_bin("ffprobe")
    if not probe:
        return None
    try:
        text = await _run_media_cmd([
            probe, "-v", "error", "-show_entries",
            "format=duration:stream=index,codec_type,width,height",
            "-of", "json", path,
        ], 30)
        info = json.loads(text)
        try:
            duration = float((info.get("format") or {}).get("duration") or 0)
        except (TypeError, ValueError):
            duration = 0.0
        streams = info.get("streams") or []
        video = next(
            (s for s in streams
             if s.get("codec_type") == "video"
             and not (s.get("disposition") or {}).get("attached_pic")),
            None,
        )
        try:
            vw = int((video or {}).get("width") or 0)
            vh = int((video or {}).get("height") or 0)
        except (TypeError, ValueError):
            vw = vh = 0
        return {
            "duration": duration if duration > 0 else None,
            "width": vw or None,
            "height": vh or None,
            "has_audio": any(s.get("codec_type") == "audio" for s in streams),
            "has_video": video is not None,
        }
    except Exception:
        return None


def _dir_for_type(source_type: str) -> str:
    if source_type == "output":
        return folder_paths.get_output_directory()
    if source_type == "temp":
        getter = getattr(folder_paths, "get_temp_directory", None)
        return getter() if callable(getter) else folder_paths.get_input_directory()
    return folder_paths.get_input_directory()


class MediaError(ValueError):
    """Resolution failure that carries the attempted ref + paths for debugging."""

    def __init__(self, message: str, detail: dict | None = None):
        super().__init__(message)
        self.detail = detail or {}


def _search_basename(base: str, base_name: str, limit: int = 4000) -> str | None:
    """Bounded recursive search for a filename under `base` (depth <= 4)."""
    base = os.path.realpath(base)
    scanned = 0
    for dirpath, dirnames, filenames in os.walk(base):
        depth = dirpath[len(base):].count(os.sep)
        if depth >= 4:
            dirnames[:] = []
        if base_name in filenames:
            return os.path.join(dirpath, base_name)
        scanned += len(filenames)
        if scanned > limit:
            return None
    return None


def _resolve_media_path(filename: str, subfolder: str = "", source_type: str = "input") -> str:
    """Resolve a canvas media ref to a local file, confined to its media dir.

    Tolerant of the messy refs real canvases carry: the filename may itself
    embed a subfolder, the subfolder may be wrong, or the type may be flipped
    between input/output. We try an exact join, a bare-basename join, the
    canonical ComfyUI resolver, and finally a bounded search by basename under
    the declared dir and the other media dir.
    """
    filename = str(filename or "").replace("\\", "/")
    if not filename or ".." in filename.split("/"):
        raise MediaError(_err("文件名非法", "Invalid file name"), {"filename": filename, "subfolder": subfolder, "type": source_type})
    if any(ord(ch) < 32 for ch in filename):
        raise MediaError(_err("文件名非法", "Invalid file name"), {"filename": filename, "subfolder": subfolder, "type": source_type})

    parts = [p for p in filename.split("/") if p and p != "."]
    sub_parts = [p for p in parts[:-1] if p != ".."]
    base_name = parts[-1]
    folder = str(subfolder or "").replace("\\", "/")
    if folder.startswith("/") or ".." in folder.split("/") or any(ord(ch) < 32 for ch in folder):
        raise MediaError(_err("子目录非法", "Invalid subfolder"), {"filename": filename, "subfolder": subfolder, "type": source_type})

    ref = {"filename": base_name, "subfolder": folder, "type": source_type}
    tried: list[str] = []
    bases = [os.path.realpath(_dir_for_type(source_type))]
    other = "output" if source_type != "output" else "input"
    bases.append(os.path.realpath(_dir_for_type(other)))

    for base in bases:
        candidates: list[str] = [
            os.path.join(base, folder, base_name),
            os.path.join(base, base_name),
        ]
        try:
            gp = folder_paths.get_full_path(
                base_name if not folder else folder + "/" + base_name, source_type)
        except Exception:
            gp = None
        if gp:
            candidates.append(gp)
        found = _search_basename(base, base_name)
        if found:
            candidates.append(found)
        for raw in candidates:
            path = os.path.realpath(raw)
            if path in tried or not os.path.isfile(path):
                tried.append(path)
                continue
            # Containment check that survives Windows case/drive quirks
            # (commonpath raises on case mismatch, which would mis-report
            # "not inside"). normcase folds case so E:/ vs e:/ compare equal.
            if os.path.normcase(path).startswith(os.path.normcase(base) + os.sep):
                return path
            tried.append(path)

    raise MediaError(_err("媒体文件不存在或路径非法", "Media file missing or path invalid"), {"ref": ref, "tried": tried})


def _atempo_chain(speed: float) -> str:
    """Each stage must stay in 0.5..2; chained stages multiply to `speed`."""
    tempo = speed
    parts = []
    while tempo < 0.5:
        parts.append("atempo=0.5")
        tempo /= 0.5
    while tempo > 2:
        parts.append("atempo=2")
        tempo /= 2
    parts.append("atempo=%.6f" % tempo)
    return ",".join(parts)


def _clip_filter(segments: list[tuple[float, float]]) -> str:
    parts = [
        "[0:a:0]atrim=start=%.6f:end=%.6f,asetpts=PTS-STARTPTS[p%d]" % (s, e, i)
        for i, (s, e) in enumerate(segments)
    ]
    parts.append("%sconcat=n=%d:v=0:a=1[out]" % (
        "".join("[p%d]" % i for i in range(len(segments))), len(segments)))
    return ";".join(parts)


def _output_name(ext: str) -> str:
    return f"infcanvas_{uuid.uuid4().hex}.{ext}"


def _output_asset(filename: str, name: str, role: str, duration: float | None) -> dict:
    """Build the same asset shape upload_asset()/list_assets() return."""
    path = os.path.join(_upload_dir(), filename)
    return {
        "name": name,
        "filename": filename,
        "subfolder": "",
        "type": "input",
        "kind": _kind_of(filename),
        "role": role,
        "size": os.path.getsize(path) if os.path.isfile(path) else 0,
        "mtime": int(time.time()),
        "url": _view_url(filename, "", "input"),
        "path": filename,
        "duration": round(duration, 3) if duration else None,
    }


def _cleanup_outputs(paths: list[str]) -> None:
    for path in paths:
        try:
            if os.path.isfile(path):
                os.remove(path)
        except OSError:
            pass


async def media_health(request: web.Request) -> web.Response:
    """GET probe: a restarted server has the FFmpeg routes; an old one 404s."""
    return web.json_response({
        "ok": True,
        "ffmpeg": bool(_ffmpeg_bin("ffmpeg")),
        "ffprobe": bool(_ffmpeg_bin("ffprobe")),
        "audio": "/api/infcanvas/audio/process",
        "video": "/api/infcanvas/video/process",
    })


async def media_resolve(request: web.Request) -> web.Response:
    """GET /api/infcanvas/media/resolve?filename=&subfolder=&type=

    Resolves a possibly-mislabelled media ref to a real /view URL. The frontend
    uses this so previews (and the ref sent to FFmpeg) survive wrong subfolder
    or flipped input/output labels on a node's asset descriptor.
    """
    filename = str(request.query.get("filename", "") or "")
    subfolder = str(request.query.get("subfolder", "") or "")
    source_type = str(request.query.get("type", "input") or "input")
    try:
        path = _resolve_media_path(filename, subfolder, source_type)
    except MediaError:
        return web.json_response({"error": "not found"}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    norm_path = os.path.realpath(path)
    base_input = os.path.realpath(_dir_for_type("input"))
    base_output = os.path.realpath(_dir_for_type("output"))
    if norm_path.startswith(base_input + os.sep):
        correct_type, correct_base = "input", base_input
    elif norm_path.startswith(base_output + os.sep):
        correct_type, correct_base = "output", base_output
    else:
        correct_type, correct_base = source_type, os.path.realpath(_dir_for_type(source_type))
    rel = os.path.relpath(os.path.dirname(norm_path), correct_base).replace("\\", "/")
    if rel in (".", ""):
        rel = ""
    return web.json_response({
        "url": _view_url(os.path.basename(norm_path), rel, correct_type),
        "filename": os.path.basename(norm_path),
        "subfolder": rel,
        "type": correct_type,
    })


def _import_target(source: str, filename: str) -> tuple[str, bool]:
    """Name inside the input user root for a copy of `source`, and whether to copy.

    Same name + same byte size means this exact file was imported before, so it
    is reused — upscaling the same result twice must not pile up
    `..._1.png` / `..._2.png`. A DIFFERENT file that happens to share the name
    gets a `_N` suffix instead of clobbering the older copy.
    """
    base = os.path.basename(filename) or "asset.bin"
    stem, ext = os.path.splitext(base)
    try:
        size = os.path.getsize(source)
    except OSError:
        size = -1
    for index in range(0, 500):
        candidate = base if index == 0 else "%s_%d%s" % (stem, index, ext)
        path = os.path.join(_upload_dir(), candidate)
        if not os.path.exists(path):
            return candidate, True
        if size >= 0 and os.path.getsize(path) == size:
            return candidate, False
    return "%s_%s%s" % (stem, uuid.uuid4().hex[:6], ext), True


async def media_import(request: web.Request) -> web.Response:
    """POST /api/infcanvas/media/import  body: {filename, subfolder, type}

    Copy a canvas asset into the input user root and return it as an input ref.

    LoadImage / LoadVideo / LoadAudio only read the input directory, while every
    generated result lands in output — so chaining 「生成 → 放大 / 编辑 / 再生成」
    used to fail with 「图像素材需来自 input 目录」and the user had to re-drop the
    same picture onto the canvas just to upload it again. Now the run loop calls
    this first and feeds the copy to the template.

    Idempotent: a ref already inside input is returned untouched; a copy that
    already exists under the same name is reused instead of duplicated.
    """
    payload = await _read_payload(request)
    filename = str(payload.get("filename") or "")
    try:
        source = _resolve_media_path(
            filename, payload.get("subfolder", ""), payload.get("type", "input"))
    except MediaError as exc:
        return web.json_response({"error": str(exc), "detail": exc.detail}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)

    real = os.path.realpath(source)
    base_input = os.path.realpath(_dir_for_type("input"))
    if real.startswith(base_input + os.sep):
        rel = os.path.relpath(os.path.dirname(real), base_input).replace("\\", "/")
        return web.json_response({
            "asset": {
                "filename": os.path.basename(real),
                "subfolder": "" if rel == "." else rel,
                "type": "input",
                "copied": False,
                "url": _view_url(os.path.basename(real), "" if rel == "." else rel, "input"),
            }
        })

    name, needs_copy = _import_target(real, filename)
    target = os.path.join(_upload_dir(), name)
    if needs_copy:
        try:
            shutil.copyfile(real, target)
        except OSError as exc:
            return web.json_response({"error": _err("复制失败：%s", "Copy failed: %s") % exc}, status=500)
    return web.json_response({
        "asset": {
            "filename": name,
            "subfolder": "",
            "type": "input",
            "copied": needs_copy,
            "url": _view_url(name, "", "input"),
        }
    })


async def _read_payload(request: web.Request) -> dict:
    try:
        return await request.json()
    except Exception:
        raise web.HTTPBadRequest(reason="Invalid JSON body")


async def process_audio(request: web.Request) -> web.Response:
    """POST /api/infcanvas/audio/process
    body: {ref: {filename, subfolder, type}, action: "clip"|"speed",
           segments?: [{start,end}], speed?: number}
    """
    payload = await _read_payload(request)
    ref = payload.get("ref") or {}
    filename = str(ref.get("filename") or payload.get("filename") or "")
    try:
        src = _resolve_media_path(filename, ref.get("subfolder", ""), ref.get("type", "input"))
    except MediaError as exc:
        return web.json_response(
            {"error": str(exc), "detail": exc.detail}, status=400)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    action = payload.get("action")
    if action not in ("clip", "speed"):
        return web.json_response({"error": _err("未知操作，须为 clip 或 speed", "Unknown operation; expected clip or speed")}, status=400)

    duration = await _probe_duration(src)
    if duration is not None and duration <= 0:
        return web.json_response({"error": _err("源音频没有有效音轨", "Source audio has no valid track")}, status=400)

    cmd = [
        _ffmpeg_bin("ffmpeg") or "ffmpeg",
        "-hide_banner", "-loglevel", "error", "-y", "-i", src,
        "-vn", "-c:a", "aac", "-b:a", "192k", "-f", "ipod",
        "-movflags", "+faststart",
    ]
    if action == "clip":
        raw = payload.get("segments")
        if not isinstance(raw, list) or not (1 <= len(raw) <= 64):
            return web.json_response({"error": _err("片段数量须在 1 至 64 之间", "Clip count must be between 1 and 64")}, status=400)
        segments = []
        for item in raw:
            try:
                start = float(item["start"])
                end = float(item["end"])
            except (TypeError, ValueError, KeyError):
                return web.json_response({"error": _err("片段时间格式错误", "Invalid clip time format")}, status=400)
            if not (0 <= start < end) or not all(v == v and abs(v) != float("inf") for v in (start, end)):
                return web.json_response({"error": _err("片段须满足 0 ≤ 开始 < 结束", "Clips must satisfy 0 <= start < end")}, status=400)
            if duration is not None and end > duration + 0.05:
                return web.json_response({"error": _err("片段结束时间超出音频时长", "Clip end exceeds audio duration")}, status=400)
            segments.append((start, end))
        cmd += ["-filter_complex", _clip_filter(segments), "-map", "[out]"]
        label = "截取"
        out_duration = sum(e - s for s, e in segments)
    else:
        try:
            speed = float(payload.get("speed"))
        except (TypeError, ValueError):
            return web.json_response({"error": _err("变速倍数格式错误", "Invalid speed factor format")}, status=400)
        if not (0.1 <= speed <= 4) or speed != speed or speed == float("inf"):
            return web.json_response({"error": _err("变速倍数须在 0.1 至 4 之间", "Speed factor must be between 0.1 and 4")}, status=400)
        cmd += ["-filter:a", _atempo_chain(speed), "-map", "0:a:0"]
        label = "%.2f×" % speed
        out_duration = (duration / speed) if duration else None

    out_name = _output_name("m4a")
    out_path = os.path.join(_upload_dir(), out_name)
    cmd.append(out_path)
    try:
        await _run_media_cmd(cmd, _AUDIO_PROCESS_TIMEOUT)
        if not os.path.isfile(out_path) or os.path.getsize(out_path) < 1024:
            raise RuntimeError(_err("生成的音频文件为空", "Generated audio file is empty"))
    except Exception as exc:
        _cleanup_outputs([out_path])
        return web.json_response({"error": _err(f"音频处理失败: {exc}", f"Audio processing failed: {exc}")}, status=500)

    name = f"{os.path.splitext(filename)[0]} · {label}.m4a"
    return web.json_response({
        "ok": True,
        "action": action,
        "files": [_output_asset(out_name, name, "asset-audio", out_duration)],
    })


async def _detect_video_scenes(src: str, ffmpeg: str, duration: float | None,
                               threshold: float) -> tuple[list[dict], float]:
    """Locate scene cuts with FFmpeg's scene-score filter.

    `select='gt(scene,T)'` keeps only frames whose change from the previous
    frame exceeds T; `showinfo` then prints each retained frame's `pts_time`
    on stderr. Those timestamps are the boundaries between shots. Two-phase
    UI: this returns boundaries only (no files, no nodes); the client renders
    thumbnails by seeking the source video and calls `splitExport` for the
    segments the user ticks.
    """
    cmd = [
        ffmpeg, "-hide_banner", "-nostdin",
        "-i", src,
        "-vf", "select='gt(scene,%.3f)',showinfo" % threshold,
        "-an", "-f", "null", "-",
    ]
    text = await _run_media_cmd(cmd, _VIDEO_PROCESS_TIMEOUT, want_stderr=True)
    cuts: list[float] = []
    for raw in re.findall(r"pts_time:([0-9]*\.?[0-9]+)", text):
        try:
            point = float(raw)
        except ValueError:
            continue
        if not (point == point and abs(point) != float("inf")):
            continue
        if duration and not (0 < point < duration - 0.05):
            continue
        # A single hard cut often fires on two consecutive frames; collapse
        # near-duplicate detections so we don't produce sub-second shots.
        if cuts and point - cuts[-1] < 0.4:
            continue
        cuts.append(point)
        if len(cuts) >= 63:
            break
    bounds = [0.0] + cuts + ([duration] if duration else [])
    scenes: list[dict] = []
    for i in range(len(bounds) - 1):
        start, end = bounds[i], bounds[i + 1]
        if end - start < 0.2:
            continue
        scenes.append({
            "index": len(scenes),
            "start": round(start, 3),
            "end": round(end, 3),
        })
    if not scenes and duration:
        scenes = [{"index": 0, "start": 0.0, "end": round(duration, 3)}]
    return scenes, threshold


async def process_video(request: web.Request) -> web.Response:
    """POST /api/infcanvas/video/process
    body: {ref, action: "extractAudio"|"crop"|"speed"|"reverse"|"rotate"|"trim"|"frame"|
                          "detectScenes"|"splitExport",
           start?, end?, frame?: "current"|"first"|"last", time?,
           x?, y?, w?, h?, speed?, angle?, mode?, threshold?, segments?}
    rotate: mode = "flipX"|"flipY"|"90"|"180"|"270" (angle is the legacy alias).
    detectScenes: threshold? (0.05..1, default 0.35) -> {scenes:[{index,start,end}]}.
    splitExport: segments?: [{start,end}] (1..64) -> one mp4 node per segment.
    """
    payload = await _read_payload(request)
    ref = payload.get("ref") or {}
    filename = str(ref.get("filename") or payload.get("filename") or "")
    try:
        src = _resolve_media_path(filename, ref.get("subfolder", ""), ref.get("type", "input"))
    except MediaError as exc:
        return web.json_response(
            {"error": str(exc), "detail": exc.detail}, status=400)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)

    action = payload.get("action")
    if action not in ("extractAudio", "crop", "speed", "reverse", "rotate", "trim", "frame",
                      "detectScenes", "splitExport"):
        return web.json_response({"error": _err("未知操作", "Unknown operation")}, status=400)

    info = await _probe_video(src)
    if info is not None and not info["has_video"]:
        return web.json_response({"error": _err("文件不包含视频画面", "File contains no video frames")}, status=400)
    duration = (info or {}).get("duration")

    ffmpeg = _ffmpeg_bin("ffmpeg") or "ffmpeg"

    # Scene detection is a read-only probe: return boundaries, spawn no nodes.
    if action == "detectScenes":
        try:
            threshold = float(payload.get("threshold", 0.35))
        except (TypeError, ValueError):
            return web.json_response({"error": _err("检测灵敏度格式错误", "Invalid sensitivity")}, status=400)
        if not (0.05 <= threshold <= 1.0) or threshold != threshold:
            return web.json_response({"error": _err("检测灵敏度须在 0.05 至 1 之间", "Sensitivity must be between 0.05 and 1")}, status=400)
        try:
            scenes, threshold = await _detect_video_scenes(src, ffmpeg, duration, threshold)
        except Exception as exc:
            return web.json_response({"error": _err(f"分镜检测失败: {exc}", f"Scene detection failed: {exc}")}, status=500)
        return web.json_response({
            "ok": True, "action": "detectScenes",
            "scenes": scenes, "threshold": threshold, "duration": duration,
        })

    base = [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-y"]
    stem = os.path.splitext(filename)[0]
    made: list[dict] = []

    def add_out(ext: str, role: str, label: str, out_duration: float | None = None) -> str:
        name = _output_name(ext)
        item = {
            "path": os.path.join(_upload_dir(), name),
            "name": name, "ext": ext, "role": role,
            "label": label, "duration": out_duration,
        }
        made.append(item)
        return item["path"]

    # Split export is one FFmpeg command per selected segment, each becoming
    # its own video node. Self-contained because the shared tail below runs a
    # single command; kept here so all validation/cleanup semantics stay local.
    if action == "splitExport":
        raw = payload.get("segments")
        if not isinstance(raw, list) or not (1 <= len(raw) <= 64):
            return web.json_response({"error": _err("分镜数量须在 1 至 64 之间", "Segment count must be between 1 and 64")}, status=400)
        segments: list[tuple[float, float]] = []
        for item in raw:
            try:
                s, e = float(item["start"]), float(item["end"])
            except (TypeError, ValueError, KeyError):
                return web.json_response({"error": _err("分镜时间格式错误", "Invalid segment time format")}, status=400)
            if not all(v == v and abs(v) != float("inf") for v in (s, e)):
                return web.json_response({"error": _err("分镜时间格式错误", "Invalid segment time format")}, status=400)
            if not (0 <= s < e):
                return web.json_response({"error": _err("分镜须满足 0 ≤ 开始 < 结束", "Segments must satisfy 0 <= start < end")}, status=400)
            if duration and e > duration + 0.05:
                return web.json_response({"error": _err("分镜结束时间超出视频时长", "Segment end exceeds video duration")}, status=400)
            segments.append((s, e))
        has_audio = bool((info or {}).get("has_audio"))
        cmds: list[tuple[str, list[str]]] = []
        for i, (s, e) in enumerate(segments):
            label = f"分镜 {i + 1} · {s:.2f}–{e:.2f} 秒"
            segment_path = add_out("mp4", "asset-video", label, e - s)
            one = base + [
                "-ss", "%.6f" % s, "-i", src, "-t", "%.6f" % (e - s),
                "-map", "0:V:0",
            ]
            if has_audio:
                one += ["-map", "0:a:0?"]
            one += [
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k",
                "-f", "mp4", "-movflags", "+faststart", segment_path,
            ]
            cmds.append((segment_path, one))
        try:
            for segment_path, one in cmds:
                await _run_media_cmd(one, _VIDEO_PROCESS_TIMEOUT)
                if not os.path.isfile(segment_path) or os.path.getsize(segment_path) < 128:
                    raise RuntimeError(_err("生成的分镜文件为空", "Generated segment is empty"))
        except Exception as exc:
            _cleanup_outputs([item["path"] for item in made])
            return web.json_response({"error": _err(f"分镜导出失败: {exc}", f"Split export failed: {exc}")}, status=500)
        files = [
            _output_asset(
                item["name"],
                f"{stem} · {item['label']}.{item['ext']}",
                item["role"], item["duration"],
            )
            for item in made
        ]
        return web.json_response({"ok": True, "action": "splitExport", "files": files})

    if action == "extractAudio":
        if info is not None and not info["has_audio"]:
            return web.json_response({"error": _err("该视频没有音轨", "Video has no audio track")}, status=400)
        audio_path = add_out("m4a", "asset-audio", "音轨", duration)
        cmd = base + ["-i", src] + _AUDIO_OUT_ARGS + [audio_path]
    elif action in ("crop", "speed", "reverse", "rotate"):
        # All four keep the video (and its audio when present) in one mp4 and
        # share the same libx264/faststart output; only the filter chain and
        # the expected duration differ. Audio presence comes from the probe:
        # areverse/atempo must be skipped for silent videos or ffmpeg fails.
        vf_parts: list[str] = []
        af_parts: list[str] = []
        out_duration = duration
        label = {"crop": "裁剪", "speed": "倍数", "reverse": "倒放", "rotate": "旋转"}[action]
        has_audio = bool((info or {}).get("has_audio"))

        if action == "crop":
            try:
                x, y, w, h = (int(payload.get(k)) for k in ("x", "y", "w", "h"))
            except (TypeError, ValueError):
                return web.json_response({"error": _err("裁剪参数错误", "Invalid crop parameters")}, status=400)
            if min(x, y) < 0 or w < 2 or h < 2:
                return web.json_response({"error": _err("裁剪区域无效", "Invalid crop region")}, status=400)
            iw, ih = (info or {}).get("width"), (info or {}).get("height")
            if iw and ih and (x + w > iw + 1 or y + h > ih + 1):
                return web.json_response({"error": _err("裁剪区域超出画面", "Crop region exceeds the frame")}, status=400)
            vf_parts.append(f"crop={w}:{h}:{x}:{y}")
            label = f"裁剪 {w}×{h}"
        elif action == "speed":
            try:
                speed = float(payload.get("speed"))
            except (TypeError, ValueError):
                return web.json_response({"error": _err("倍数参数错误", "Invalid speed parameters")}, status=400)
            if not (speed == speed and abs(speed) != float("inf")) or not (0.1 <= speed <= 4):
                return web.json_response({"error": _err("倍数须在 0.1–4 之间", "Speed factor must be between 0.1 and 4")}, status=400)
            vf_parts.append(f"setpts=PTS/{speed:.6f}")
            # atempo accepts 0.5–2 per filter; chain for the full 0.1–4 range.
            remaining, tempo = speed, []
            while remaining < 0.5 - 1e-9:
                tempo.append("0.5"); remaining /= 0.5
            while remaining > 2 + 1e-9:
                tempo.append("2"); remaining /= 2
            if abs(remaining - 1.0) > 1e-9:
                tempo.append(f"{remaining:.6f}")
            if has_audio and tempo:
                af_parts.append(",".join("atempo=" + v for v in tempo))
            out_duration = (duration / speed) if duration else None
            label = f"{speed:g}× 倍数"
        elif action == "reverse":
            vf_parts.append("reverse")
            if has_audio:
                af_parts.append("areverse")
        else:  # rotate — mirrors + turns, same five transforms as the image tool.
            # mode is the primary key; angle is the legacy numeric alias.
            mode = payload.get("mode")
            if mode is None and payload.get("angle") is not None:
                mode = str(payload.get("angle"))
            rotations = {
                "flipX": (["hflip"], "左右翻转"),
                "flipY": (["vflip"], "上下翻转"),
                "90": (["transpose=1"], "顺时针 90°"),
                "270": (["transpose=2"], "逆时针 90°"),
                "180": (["hflip", "vflip"], "旋转 180°"),
                "rotate90": (["transpose=1"], "顺时针 90°"),
                "rotate270": (["transpose=2"], "逆时针 90°"),
                "rotate180": (["hflip", "vflip"], "旋转 180°"),
            }
            key = str(mode) if mode is not None else ""
            if key not in rotations:
                return web.json_response({"error": _err("旋转方式错误", "Invalid rotation mode")}, status=400)
            filters, label = rotations[key]
            vf_parts.extend(filters)

        # Normalise even dimensions for yuv420p after crop/transpose.
        vf_parts.append("pad=ceil(iw/2)*2:ceil(ih/2)*2")
        video_path = add_out("mp4", "asset-video", label, out_duration)
        cmd = base + ["-i", src, "-map", "0:V:0"]
        if has_audio:
            cmd += ["-map", "0:a:0?"]
        cmd += ["-vf", ",".join(vf_parts)]
        if af_parts:
            cmd += ["-af", ",".join(af_parts)]
        cmd += [
            "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k",
            "-f", "mp4", "-movflags", "+faststart", video_path,
        ]
    elif action == "trim":
        try:
            start = float(payload.get("start"))
            end = float(payload.get("end"))
        except (TypeError, ValueError):
            return web.json_response({"error": _err("起止时间格式错误", "Invalid start/end time format")}, status=400)
        if not all(v == v and abs(v) != float("inf") for v in (start, end)):
            return web.json_response({"error": _err("起止时间格式错误", "Invalid start/end time format")}, status=400)
        if not (0 <= start < end):
            return web.json_response({"error": _err("片段须满足 0 ≤ 开始 < 结束", "Clips must satisfy 0 <= start < end")}, status=400)
        if duration and end > duration + 0.05:
            return web.json_response({"error": _err("片段结束时间超出视频时长", "Clip end exceeds video duration")}, status=400)
        label = f"{start:.2f}–{end:.2f} 秒"
        video_path = add_out("mp4", "asset-video", label, end - start)
        # 0:a:0? makes the audio stream optional for silent videos.
        cmd = base + [
            "-ss", "%.6f" % start, "-i", src, "-t", "%.6f" % (end - start),
            "-map", "0:V:0", "-map", "0:a:0?",
            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
            "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k",
            "-f", "mp4", "-movflags", "+faststart", video_path,
        ]
    else:  # frame
        which = str(payload.get("frame") or "current")
        if which not in _FRAME_LABELS:
            return web.json_response({"error": _err("未知的截帧位置", "Unknown frame-capture position")}, status=400)
        try:
            t = float(payload.get("time") or 0)
        except (TypeError, ValueError):
            return web.json_response({"error": _err("截帧时间格式错误", "Invalid frame-capture time format")}, status=400)
        is_last = which == "last"
        if which == "first":
            t = 0.0
        if not (t == t and abs(t) != float("inf")) or t < 0:
            return web.json_response({"error": _err("截帧时间格式错误", "Invalid frame-capture time format")}, status=400)
        if duration and not is_last:
            t = min(t, max(0.0, duration - 0.001))
        png_path = add_out("png", "asset-image", _FRAME_LABELS[which])
        if is_last:
            cmd = base + [
                "-sseof", "-1", "-i", src,
                "-map", "0:V:0", "-c:v", "png",
                "-f", "image2", "-update", "1", png_path,
            ]
        else:
            cmd = base + [
                "-ss", "%.6f" % t, "-i", src,
                "-map", "0:V:0", "-frames:v", "1", "-c:v", "png",
                "-f", "image2", "-update", "1", png_path,
            ]

    try:
        await _run_media_cmd(cmd, _VIDEO_PROCESS_TIMEOUT)
        for item in made:
            if not os.path.isfile(item["path"]) or os.path.getsize(item["path"]) < 128:
                raise RuntimeError(_err("生成的媒体文件为空", "Generated media file is empty"))
    except Exception as exc:
        _cleanup_outputs([item["path"] for item in made])
        return web.json_response({"error": _err(f"视频处理失败: {exc}", f"Video processing failed: {exc}")}, status=500)

    files = [
        _output_asset(
            item["name"],
            f"{stem} · {item['label']}.{item['ext']}",
            item["role"],
            item["duration"],
        )
        for item in made
    ]
    return web.json_response({"ok": True, "action": action, "files": files})


# --- LORA library (canvas sidebar browser) -----------------------------------
# The lora list itself comes from ComfyUI's own folder_paths (this honours
# extra_model_paths.yaml, e.g. a shared E:\Comfy-Org\Models\loras). Each entry
# is a path relative to a lora root, e.g. "Krea2\35mmKrea2.safetensors", so the
# subfolder prefix IS the on-disk category. Previews are the sibling files with
# the same basename (Civitai puts <name>.jpeg/.webp/.png next to the weights).
LORA_MODEL_EXTS = (".safetensors", ".ckpt", ".pt", ".bin", ".gguf")
LORA_PREVIEW_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".mp4", ".webm")
_lora_cache: dict[str, Any] = {"stamp": 0.0, "items": []}


def _lora_roots() -> list[str]:
    """All configured lora roots (defaults + extra_model_paths)."""
    try:
        paths = folder_paths.get_folder_paths("loras")
    except Exception:
        paths = []
    roots = []
    for p in paths or []:
        try:
            roots.append(os.path.abspath(p))
        except Exception:
            continue
    return roots


def _lora_preview_abs(rel: str) -> str | None:
    """Return the absolute path of a lora-relative sibling preview if it exists.

    ``rel`` is the lora path with a non-model extension, e.g.
    "Krea2\\35mmKrea2.jpeg". Check every configured root (the shared library may
    be mounted via extra_model_paths) and reject traversal.
    """
    rel_norm = str(rel or "").replace("/", os.sep)
    if not rel_norm or os.path.isabs(rel_norm) or ".." in rel_norm.split(os.sep):
        return None
    for root in _lora_roots():
        candidate = os.path.abspath(os.path.join(root, rel_norm))
        try:
            if os.path.commonpath((candidate, root)) != root:
                continue
        except ValueError:
            continue
        if os.path.isfile(candidate):
            return candidate
    return None


LORA_META_SUFFIX = ".metadata.json"


def _lora_meta_abs(rel: str) -> str | None:
    """Absolute path of a lora's sidecar metadata json, when one exists.

    ``rel`` is the lora name exactly as ComfyUI reports it (e.g.
    "Krea2\\35mmKrea2.safetensors"). The model manager writes its sidecar as
    ``<stem>.metadata.json`` next to the weights, so the name's extension is
    swapped rather than appended. Root/traversal validation mirrors
    ``_lora_preview_abs``: the shared library may be mounted through
    extra_model_paths, so every configured root is tried.
    """
    rel_norm = str(rel or "").replace("/", os.sep)
    if not rel_norm or os.path.isabs(rel_norm) or ".." in rel_norm.split(os.sep):
        return None
    stem = os.path.splitext(rel_norm)[0]
    if not stem:
        return None
    candidate_rel = stem + LORA_META_SUFFIX
    for root in _lora_roots():
        candidate = os.path.abspath(os.path.join(root, candidate_rel))
        try:
            if os.path.commonpath((candidate, root)) != root:
                continue
        except ValueError:
            continue
        if os.path.isfile(candidate):
            return candidate
    return None


def _lora_base_model(rel: str) -> str:
    """Base model (底模) label from a lora's sidecar json, or "".

    Lightweight read used by the library list so every card can show the same
    muted meta line as the asset cards. Accepts both shapes the model manager
    writes: top-level ``base_model`` and ``civitai.baseModel``. Unreadable or
    missing sidecars yield "" so listing never fails on one bad json.
    """
    path = _lora_meta_abs(rel)
    if not path:
        return ""
    try:
        with open(path, "r", encoding="utf-8") as fh:
            raw = json.load(fh)
    except Exception:
        return ""
    if not isinstance(raw, dict):
        return ""
    civitai = raw.get("civitai") if isinstance(raw.get("civitai"), dict) else {}
    return str(raw.get("base_model") or civitai.get("baseModel") or "").strip()


def _lora_triggers(path: str) -> list[str]:
    """``trainedWords`` from a sidecar json, order kept, blanks/dupes dropped.

    Both shapes this library produces are accepted: the list at the top level
    and the one nested under ``civitai``. Anything unreadable yields [] so a
    malformed sidecar never breaks the LoRA stack — it just shows no words.
    """
    try:
        with open(path, "r", encoding="utf-8") as fh:
            raw = json.load(fh)
    except Exception:
        return []
    words: list[Any] = []
    if isinstance(raw, dict):
        civitai = raw.get("civitai")
        for source in (raw.get("trainedWords"), (civitai or {}).get("trainedWords") if isinstance(civitai, dict) else None):
            if isinstance(source, list):
                words.extend(source)
    out: list[str] = []
    seen: set[str] = set()
    for word in words:
        text = str(word or "").strip()
        if not text or text in seen:
            continue
        seen.add(text)
        out.append(text)
    return out


def _lora_strip_html(value: Any) -> str:
    """Turn a Civitai HTML description into a short plain-text summary.

    Sidecar descriptions are model-card HTML (``<p>``/``<br>``/entities). The
    canvas info strip renders plain text, so strip tags here and cap length.
    """
    if not isinstance(value, str) or not value.strip():
        return ""
    text = re.sub(r"<br\s*/?>", " ", value, flags=re.I)
    text = re.sub(r"</p\s*>", " ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    try:
        import html as _html
        text = _html.unescape(text)
    except Exception:
        pass
    text = re.sub(r"\s+", " ", text).strip()
    return text[:600]


def _lora_info(path: str | None) -> dict:
    """Rich sidecar summary for the LoRA lightbox info column.

    Reads the ``<stem>.metadata.json`` once and returns the fields a user wants
    to inspect in the lightbox, normalised so missing/unreadable data yields
    empty values rather than errors. ``triggers`` is always present (same
    de-dup rules as _lora_triggers) so existing consumers keep working.
    """
    info: dict[str, Any] = {
        "triggers": [], "modelName": "", "versionName": "", "baseModel": "",
        "creator": "", "size": 0, "modified": 0, "sha256": "", "quantization": "",
        "tags": [], "description": "", "downloads": 0, "thumbsUp": 0,
        "nsfwLevel": 0, "air": "", "modelType": "", "fromCivitai": False,
    }
    if not path:
        return info
    try:
        with open(path, "r", encoding="utf-8") as fh:
            raw = json.load(fh)
    except Exception:
        return info
    if not isinstance(raw, dict):
        return info

    civitai = raw.get("civitai") if isinstance(raw.get("civitai"), dict) else {}
    words: list[Any] = []
    for source in (raw.get("trainedWords"), civitai.get("trainedWords")):
        if isinstance(source, list):
            words.extend(source)
    seen: set[str] = set()
    triggers: list[str] = []
    for word in words:
        text = str(word or "").strip()
        if text and text not in seen:
            seen.add(text)
            triggers.append(text)

    model = civitai.get("model") if isinstance(civitai.get("model"), dict) else {}
    creator = civitai.get("creator") if isinstance(civitai.get("creator"), dict) else {}
    stats = civitai.get("stats") if isinstance(civitai.get("stats"), dict) else {}
    tags = raw.get("tags")
    if not isinstance(tags, list):
        tags = model.get("tags")
    clean_tags = [str(x).strip() for x in (tags or []) if str(x or "").strip()][:24]

    info.update({
        "triggers": triggers,
        "modelName": str(raw.get("model_name") or model.get("name") or "").strip(),
        "versionName": str(civitai.get("name") or "").strip(),
        "baseModel": str(raw.get("base_model") or civitai.get("baseModel") or "").strip(),
        "creator": str(creator.get("username") or "").strip(),
        "size": int(raw.get("size") or 0),
        "modified": float(raw.get("modified") or 0),
        "sha256": str(raw.get("sha256") or "").strip(),
        "quantization": str(raw.get("quantization") or "").strip(),
        "tags": clean_tags,
        "description": _lora_strip_html(civitai.get("description") or raw.get("modelDescription")),
        "downloads": int(stats.get("downloadCount") or 0),
        "thumbsUp": int(stats.get("thumbsUpCount") or 0),
        "nsfwLevel": int(civitai.get("nsfwLevel") or raw.get("preview_nsfw_level") or 0),
        "air": str(civitai.get("air") or "").strip(),
        "modelType": str(model.get("type") or "").strip(),
        "fromCivitai": bool(raw.get("from_civitai")),
    })
    return info


async def lora_meta(request) -> web.Response:
    """Return each requested LoRA's metadata.

    ``?name=<lora name>`` may be repeated (the stack asks for every name it is
    currently using in one round trip). Each item carries ``triggers`` (the
    activation words, as before) plus ``info``: a rich summary of the sidecar
    json for the canvas lightbox. A LoRA without a sidecar comes back with
    empty values, never an error.
    """
    names = request.query.getall("name", [])
    if not names:
        return web.json_response({"items": {}})
    items: dict[str, dict] = {}
    for name in names[:200]:
        key = str(name)
        path = _lora_meta_abs(key)
        info = _lora_info(path)
        items[key] = {"triggers": info["triggers"], "info": info}
    return web.json_response({"items": items})


async def list_loras(request) -> web.Response:
    """Return the lora library grouped by its on-disk subfolder.

    Response: ``{"items":[{name, file, stem, subfolder, category, preview,
    baseModel}], ...}`` where ``name`` is the exact lora_name to feed the
    workflow, ``preview`` is a same-basename sibling image/video path
    (lora-relative) or null, and ``baseModel`` is the sidecar's base model
    label ("" when the lora has no sidecar).

    ``?refresh=1`` (the sidebar refresh button) bypasses both caches and forces
    a fresh filesystem scan — deleting a lora inside a subfolder only bumps that
    subfolder's mtime, which a root-only stamp never sees.
    """
    force = request.query.get("refresh") == "1"
    if force:
        # Drop ComfyUI's cached filename list too: it memoises get_filename_list
        # per type and only self-invalidates when a folder it recorded changes.
        # A hard refresh must re-read the disk unconditionally.
        try:
            folder_paths.filename_list_cache.pop("loras", None)
        except Exception:
            pass
    try:
        names = folder_paths.get_filename_list("loras") or []
    except Exception:
        names = []

    # Cache key: newest mtime across ALL directories that hold loras, not just
    # the roots. A delete/add inside "Krea2\\" bumps Krea2's mtime while the root
    # stays unchanged — including every lora-bearing subfolder makes both the
    # auto path and the refresh path see such changes.
    stamp = 0.0
    seen_dirs = set()
    for root in _lora_roots():
        candidates = [root]
        try:
            for dirpath, _dirnames, _files in os.walk(root):
                candidates.append(dirpath)
        except Exception:
            pass
        for directory in candidates:
            key = os.path.normcase(os.path.abspath(directory))
            if key in seen_dirs:
                continue
            seen_dirs.add(key)
            try:
                stamp = max(stamp, os.path.getmtime(directory))
            except Exception:
                pass
    if not force and _lora_cache["stamp"] == stamp and _lora_cache["items"]:
        return web.json_response({"items": _lora_cache["items"]})

    items: list[dict] = []
    for raw in names:
        name = str(raw)
        if os.path.splitext(name)[1].lower() not in LORA_MODEL_EXTS:
            continue
        norm = name.replace("/", "\\")
        directory, base = os.path.split(norm)
        stem, _ext = os.path.splitext(base)
        category = directory or "根目录"
        preview: str | None = None
        for ext in LORA_PREVIEW_EXTS:
            candidate = (directory + "\\" if directory else "") + stem + ext
            if _lora_preview_abs(candidate):
                preview = candidate.replace("\\", "/")
                break
        items.append({
            "name": name,
            "file": base,
            "stem": stem,
            "subfolder": directory.replace("\\", "/"),
            "category": category,
            "preview": preview,
            "baseModel": _lora_base_model(name),
        })
    items.sort(key=lambda x: (x["category"], x["stem"].lower()))
    _lora_cache["stamp"] = stamp
    _lora_cache["items"] = items
    return web.json_response({"items": items})


async def lora_preview(request) -> web.Response:
    """Serve a lora's same-basename preview file via a path-validated proxy.

    ComfyUI's /view cannot serve type=loras (get_directory_by_type has no loras
    branch), so this is the minimal controlled equivalent. Only paths that
    resolve under a configured lora root and carry an image/video extension
    are served.
    """
    rel = request.rel_url.query.get("file", "")
    ext = os.path.splitext(rel)[1].lower()
    if ext not in LORA_PREVIEW_EXTS:
        return web.Response(status=400)
    path = _lora_preview_abs(rel)
    if not path:
        return web.Response(status=404)
    return web.FileResponse(path)


# ---- Built-in Hunyuan MT3 translation engine --------------------------------
# Canvas text-node translation and the Hunyuan MT3 Translator node both call
# the routes below, which run a Hunyuan MT3 model in THIS process:
# models/Translate/<name> is a model folder (config.json + *.safetensors +
# tokenizer). No third-party servers, no separate runtimes - transformers/torch
# come from the ComfyUI environment. The default device is CPU so a small
# translator never competes with ComfyUI's VRAM manager; pass device=cuda in
# the request to pin it to the GPU.
TRANSLATE_MODELS_DIR = "Translate"
# Official model card (tencent/Hunyuan/Hy-MT3) lists seven instruction templates;
# these are the English-prompt variants, matching the full English language
# names in the node's target_language list.
TRANSLATE_TASKS = (
    "default", "terminology", "style", "personalization",
    "delimiters", "structured", "background",
)
TRANSLATE_DEFAULT_REPO = "tencent/Hy-MT3-1.8B-FP8"
# Weights + tokenizer/config only: skip README, sample images and repo metadata.
_TRANSLATE_SNAPSHOT_PATTERNS = ("*.json", "*.safetensors", "*.txt", "*.model", "*.jinja")

_translate_lock = threading.Lock()
_loaded_translate: dict = {"key": None, "tokenizer": None, "model": None}


def _translate_root() -> str:
    path = os.path.join(folder_paths.models_dir, TRANSLATE_MODELS_DIR)
    try:
        os.makedirs(path, exist_ok=True)
    except OSError:
        pass
    return path


def _scan_translate_models() -> list[dict]:
    """Model folders under models/Translate: any directory holding config.json."""
    root = _translate_root()
    found: list[dict] = []
    try:
        for name in sorted(os.listdir(root)):
            model_dir = os.path.join(root, name)
            if name.startswith(".") or not os.path.isdir(model_dir):
                continue
            if not os.path.isfile(os.path.join(model_dir, "config.json")):
                continue
            found.append({"name": name, "path": model_dir})
    except OSError:
        pass
    return found


def _find_translate_path(name: str) -> str | None:
    """Exact lookup only; returns None when that model folder is absent."""
    for item in _scan_translate_models():
        if item["name"] == name:
            return item["path"]
    return None


def _pick_translate_path(requested: str) -> str | None:
    models = _scan_translate_models()
    if not models:
        return None
    for item in models:
        if item["name"] == requested:
            return item["path"]
    return models[0]["path"]  # fall back to the first snapshot


def _download_translate_model(repo_id: str = TRANSLATE_DEFAULT_REPO) -> str:
    """Download a Hy-MT3 snapshot from Hugging Face into models/Translate/<name>.

    Used by the node's ``download_if_missing`` switch. ``HF_ENDPOINT`` (mirror)
    is honoured by huggingface_hub. Returns the local model folder path.
    """
    repo_id = str(repo_id or TRANSLATE_DEFAULT_REPO).strip().strip("/")
    if "/" not in repo_id:
        repo_id = "tencent/" + repo_id
    try:
        from huggingface_hub import snapshot_download  # noqa: PLC0415 - only when downloading
    except Exception as exc:  # noqa: BLE001 - optional runtime dependency
        raise RuntimeError(_err(
            "自动下载需要 huggingface_hub，请确认 ComfyUI 环境里已安装该包",
            "Automatic download needs huggingface_hub; make sure it is installed in the ComfyUI environment",
        )) from exc
    dest = os.path.join(_translate_root(), repo_id.rsplit("/", 1)[-1])
    os.makedirs(dest, exist_ok=True)
    logging.info("[CatNodes] Downloading translation model %s -> %s", repo_id, dest)
    try:
        snapshot_download(
            repo_id=repo_id, local_dir=dest,
            allow_patterns=list(_TRANSLATE_SNAPSHOT_PATTERNS),
        )
    except Exception as exc:  # noqa: BLE001 - network/auth/disk errors surface to the node
        raise RuntimeError(_err(
            "自动下载翻译模型失败（" + repo_id + "）：" + str(exc),
            "Could not download translation model " + repo_id + ": " + str(exc),
        )) from exc
    if not os.path.isfile(os.path.join(dest, "config.json")):
        raise RuntimeError(_err(
            "自动下载的模型目录里没有 config.json：" + dest,
            "The downloaded model folder has no config.json: " + dest,
        ))
    return dest


def _translate_prefers_cuda(path: str) -> bool:
    """FP8 (compressed-tensors) checkpoints keep weights in float8; CPU has no
    float8 matmul, so these snapshots must run on the GPU."""
    try:
        with open(os.path.join(path, "config.json"), encoding="utf-8") as fp:
            cfg = json.load(fp)
    except Exception:  # noqa: BLE001 - missing/invalid config falls back to CPU
        return False
    quant = cfg.get("quantization_config") or {}
    return "compressed-tensors" in str(quant.get("quant_method", "")).lower() or (
        "fp8" in json.dumps(quant).lower())


def _load_translate_model(path: str, device_pref: str = "cpu") -> dict:
    """Lazy single-slot cache: loading another model frees the previous one."""
    key = os.path.realpath(path) + "@" + device_pref
    if _loaded_translate["key"] == key:
        return _loaded_translate
    import torch  # noqa: PLC0415 - heavy import, only paid when engine is used
    from transformers import AutoModelForCausalLM, AutoTokenizer  # noqa: PLC0415

    device_pref = str(device_pref)
    if device_pref == "auto":
        device_pref = "cuda" if torch.cuda.is_available() else "cpu"
    device = "cuda" if device_pref == "cuda" else "cpu"
    if device == "cpu" and _translate_prefers_cuda(path):
        if not torch.cuda.is_available():
            raise RuntimeError(_err(
                "该模型是 FP8 量化版，只能跑在 CUDA 显卡上",
                "This model is FP8-quantized and requires a CUDA GPU"))
        device = "cuda"
    old = _loaded_translate
    if old["model"] is not None:
        try:
            old["model"].to("meta")  # drop the previous snapshot's weights
        except Exception:  # noqa: BLE001 - GC is best-effort
            pass
    tokenizer = AutoTokenizer.from_pretrained(key.split("@")[0], trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(
        key.split("@")[0], dtype="auto", trust_remote_code=True,
    ).to(device)
    model.eval()
    _loaded_translate.update(key=key, tokenizer=tokenizer, model=model)
    return _loaded_translate


def _unload_translate_model() -> None:
    """Drop the cached model slot and release CUDA memory (node unload switch)."""
    import gc  # noqa: PLC0415

    model = _loaded_translate["model"]
    _loaded_translate.update(key=None, tokenizer=None, model=None)
    if model is not None:
        try:
            model.to("meta")  # drop the weights like the slot-swap path does
        except Exception:  # noqa: BLE001 - quantized models may refuse .to()
            pass
        del model
    gc.collect()  # break any lingering quantizer/tokenizer references
    try:
        import torch  # noqa: PLC0415

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except Exception:  # noqa: BLE001 - CPU-only environments
        pass


def _build_translate_instruction(
    text: str, lang: str, task: str = "default", *,
    terminology: str = "", style: str = "", preferences: str = "",
    format_type: str = "JSON", background: str = "",
) -> str:
    """Build the user prompt following the official Hy-MT3 instruction table.

    Templates (English column of the model card's "Translation task instruction
    examples"): default, terminology, style, personalization, delimiters,
    structured data and background-aware. ``lang`` must be the language's full
    name (the card requires full names for source_lang / target_lang).
    """
    task = str(task or "default").strip().lower()
    lang = str(lang or "English").strip()
    text = str(text or "")

    def _required(value: str, what: str) -> str:
        value = str(value or "").strip()
        if not value:
            raise ValueError(_err(
                "翻译任务 " + task + " 需要填写 " + what,
                "Task '" + task + "' needs " + what + " in the advanced inputs",
            ))
        return value

    if task == "terminology":
        pairs: list[str] = []
        for line in str(terminology or "").splitlines():
            line = line.strip()
            if not line:
                continue
            sep = "->" if "->" in line and "=" not in line else "="
            if sep not in line:
                continue
            src, tgt = (part.strip() for part in line.split(sep, 1))
            if src and tgt:
                pairs.append("`" + src + "` translates to `" + tgt + "`")
        if not pairs:
            raise ValueError(_err(
                "术语参考任务需要在「术语表」里填写术语，每行一条：原文=译文",
                "Task 'terminology' needs the terminology list: one 'source=target' pair per line",
            ))
        return (
            "*Reference the following translations:*\n" + "\n".join(pairs) +
            "\n\nTranslate the following text into `" + lang + "`. Note that you must "
            "**ONLY output the translated result without any additional explanation**:\n\n`"
            + text + "`"
        )
    if task == "style":
        target_style = _required(style, "翻译风格 / translation style")
        return (
            "Please translate the following text into `" + lang + "`. Note that the "
            "translation style must strictly conform to [**`" + target_style + "`**]:\n\n`"
            + text + "`"
        )
    if task == "personalization":
        prefs = [line.strip() for line in str(preferences or "").splitlines() if line.strip()]
        if not prefs:
            raise ValueError(_err(
                "个性化翻译任务需要在「个性化要求」里填写要求，每行一条",
                "Task 'personalization' needs at least one preference, one per line",
            ))
        numbered = "\n".join(f"{idx}. **`{pref}`**" for idx, pref in enumerate(prefs, 1))
        return (
            "*[Source Text]*\n`" + text + "`\n\n*[Translation Tasks]*\n" + numbered +
            "\n" + str(len(prefs) + 1) + ". Translate the [Source Text] into `" + lang + "`."
        )
    if task == "delimiters":
        return (
            "Please accurately translate the following text into `" + lang + "`. You must "
            "**retain the exact same number of delimiters in the translation. Strictly do "
            "not omit, escape, or translate these symbols, and pay close attention to their "
            "placement**.\n\n`" + text + "`"
        )
    if task == "structured":
        fmt = str(format_type or "JSON").strip() or "JSON"
        return (
            "*### Task*\nTranslate the user-facing text within the following `" + fmt +
            "` data into `" + lang + "`.\n\n*### Strict Rules*\n"
            "1. **Structure Preservation:** You MUST preserve the original `" + fmt +
            "` data structure, nesting, hierarchy, and indentation exactly as they are.\n"
            "2. **Selective Translation:** Translate ONLY the visible, user-facing text "
            "content/values.\n"
            "3. **Strict Non-Translation:** NEVER translate or alter code tags, keys, "
            "properties, object names, or variable placeholders. Leave them exactly in "
            "their original English/code form.\n\n*### Source Data*\n`" + text + "`"
        )
    if task == "background":
        clue = _required(background, "背景信息 / background information")
        return (
            "*[Background Information]*\n`" + clue + "`\n\nPlease translate the following "
            "text into `" + lang + "`, taking the provided background information into "
            "consideration.\n\n*[Source Text]*\n`" + text + "`"
        )
    # Default translation (also the canvas text-node translate button path).
    return (
        "Translate the following text into `" + lang + "`. Note that you should **only "
        "output the translated result without any additional explanation**:\n\n`" + text + "`"
    )


def _translate_generation_params(path: str) -> dict:
    """Sampling parameters recommended by the official Hy-MT3 model card.

    1.8B / 7B: temperature 0.7, top_p 0.6, top_k 20, repetition_penalty 1.05.
    30B-A3B:   temperature 0.7, top_p 1.0, top_k -1 (disabled), penalty 1.0.
    max_tokens is 4096 for both tiers. The tier is read from the folder name;
    top_k -1 is passed to transformers as 0 (warper off).
    """
    name = os.path.basename(os.path.normpath(path)).lower()
    if "30b" in name:
        return {"temperature": 0.7, "top_p": 1.0, "top_k": 0,
                "repetition_penalty": 1.0, "max_new_tokens": 4096}
    return {"temperature": 0.7, "top_p": 0.6, "top_k": 20,
            "repetition_penalty": 1.05, "max_new_tokens": 4096}


def _translate_with_model(
    path: str, text: str, lang: str, device_pref: str,
    task: str = "default", options: dict | None = None,
) -> str:
    instruction = _build_translate_instruction(text, lang, task, **(options or {}))
    params = _translate_generation_params(path)
    with _translate_lock:
        state = _load_translate_model(path, device_pref)
        tokenizer, model = state["tokenizer"], state["model"]
        import torch  # noqa: PLC0415

        messages = [{"role": "user", "content": instruction}]
        prompt = tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True)
        inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
        with torch.inference_mode():
            output = model.generate(
                **inputs, do_sample=True,
                temperature=params["temperature"], top_p=params["top_p"],
                top_k=params["top_k"],
                repetition_penalty=params["repetition_penalty"],
                max_new_tokens=params["max_new_tokens"],
            )
        new_tokens = output[0][inputs["input_ids"].shape[1]:]
        translated = tokenizer.decode(new_tokens, skip_special_tokens=True).strip()
        # The official template wraps the source in backticks; the model often
        # mirrors that wrapper around the translation. Drop it.
        if len(translated) >= 2 and translated.startswith("`") and translated.endswith("`"):
            translated = translated[1:-1].strip()
        return translated


async def translate_models(request: web.Request) -> web.Response:
    return web.json_response({"models": _scan_translate_models(), "translateDir": _translate_root()})


async def translate_text(request: web.Request) -> web.Response:
    try:
        payload = await _read_payload(request)
    except Exception:  # noqa: BLE001 - invalid body
        payload = {}
    text = str(payload.get("text") or "")
    lang = str(payload.get("lang") or "English")
    device_pref = str(payload.get("device") or "cpu")
    if not text.strip():
        return web.json_response(
            {"error": _err("翻译文本为空", "Nothing to translate")}, status=400)
    path = _pick_translate_path(str(payload.get("model") or ""))
    if path is None:
        return web.json_response({"error": _err(
            "未找到内置翻译模型：请把 Hunyuan MT3 模型（含 config.json）放到 " + _translate_root(),
            "No built-in translation model: put a Hunyuan MT3 model (with config.json) under " + _translate_root(),
        )}, status=404)
    try:
        loop = asyncio.get_running_loop()
        result = await loop.run_in_executor(
            None, _translate_with_model, path, text, lang, device_pref)
    except Exception as exc:  # noqa: BLE001 - surface the load/generate error
        return web.json_response({"error": _err(
            "内置翻译失败: " + str(exc), "Built-in translation failed: " + str(exc),
        )}, status=500)
    return web.json_response({"text": result, "model": os.path.basename(path)})


def register_routes() -> None:
    """Idempotently attach routes to the running PromptServer application."""
    global _registered
    if _registered:
        return
    server = getattr(PromptServer, "instance", None)
    app = getattr(server, "app", None)
    if app is None:
        logging.warning("[InfCanvas] PromptServer is not ready; HTTP routes were not registered")
        return
    router = app.router
    routes = (
        ("GET", "/api/infcanvas/health", health),
        ("GET", "/api/infcanvas/prefs", get_prefs),
        ("PUT", "/api/infcanvas/prefs", patch_prefs),
        ("GET", "/api/infcanvas/canvases", list_canvases),
        ("GET", "/api/infcanvas/canvas", get_canvas),
        ("POST", "/api/infcanvas/canvas", save_canvas),
        ("DELETE", "/api/infcanvas/canvas", delete_canvas),
        ("POST", "/api/infcanvas/upload", upload_asset),
        ("GET", "/api/infcanvas/media/health", media_health),
        ("GET", "/api/infcanvas/media/resolve", media_resolve),
        ("POST", "/api/infcanvas/media/import", media_import),
        ("POST", "/api/infcanvas/audio/process", process_audio),
        ("POST", "/api/infcanvas/video/process", process_video),
        ("GET", "/api/infcanvas/assets", list_assets),
        ("GET", "/api/infcanvas/loras", list_loras),
        ("GET", "/api/infcanvas/lora/preview", lora_preview),
        ("GET", "/api/infcanvas/lora/meta", lora_meta),
        ("GET", "/api/infcanvas/translate/models", translate_models),
        ("POST", "/api/infcanvas/translate", translate_text),
        # Agent bridge: external MCP drives the open canvas page (in-memory queue).
        ("POST", "/api/infcanvas/agent/poll", _agent_bridge.poll),
        ("POST", "/api/infcanvas/agent/result", _agent_bridge.result),
        ("POST", "/api/infcanvas/agent/command", _agent_bridge.command),
        ("GET", "/api/infcanvas/agent/status", _agent_bridge.status),
        # Workflow template reads (studio audio fetches its graph templates here).
    )
    try:
        for method, path, handler in routes:
            getattr(router, "add_" + method.lower())(path, handler)
    except Exception as exc:  # aiohttp freezes the router once the app is running
        logging.warning("[InfCanvas] Could not register HTTP routes: %s", exc)
        return
    _registered = True
    logging.info("[InfCanvas] %d HTTP routes registered", len(routes))
