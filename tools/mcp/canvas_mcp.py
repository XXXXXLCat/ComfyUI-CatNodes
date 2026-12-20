#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CatNodes Canvas MCP server — let an external agent use the infinite canvas.

Transport : MCP over stdio (newline-delimited JSON-RPC 2.0), stdlib only.
Endpoint  : --url / CATNODES_URL / COMFYUI_URL; when omitted, auto-detects a
            live local ComfyUI port (8188, 8189, ...). No port is hard-locked.

What it covers
  * canvas documents  : list / read / create / save / delete / rename
  * canvas graph      : add / update / remove nodes, connect / disconnect,
                        group / ungroup, viewport
  * assets & media    : list / upload / import assets, video & audio tools,
                        LoRA list, text translation
  * live generation   : the Studio graph is compiled inside the browser canvas
                        page, so generation goes through the /api/infcanvas/
                        agent/* command bridge: the open canvas page polls it
                        and runs NS.generate.run / cancel / save / reload.
"""

import argparse
import itertools
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

SERVER_NAME = "catnodes-canvas"
SERVER_VERSION = "0.1.0"
PROTOCOL_VERSION = "2024-11-05"
# No hard-locked port. When --url / env vars are absent, probe common local
# ComfyUI ports in order and bind to the first one that answers.
CANDIDATE_PORTS = (8188, 8189, 8187, 8190, 8000, 8001)
PROBE_TIMEOUT_S = 0.6

_BASE = None
_BASE_ERROR = None
# Canvas docs are stored per account (user/<uid>/Cat-Nodes/canvases). Requests
# without Comfy-User fall back to the `default` account, which is wrong when the
# page is logged in as someone else. `_USER` is resolved once: explicit --user /
# env wins, otherwise it is discovered from the active canvas page via
# /api/infcanvas/agent/status (the page reports its own uid on poll).
_USER = None
_USER_EXPLICIT = False
_USER_RESOLVED = False
# Last canvas name seen on a bridge command. Commands that carry only node ids
# (run/state/cancel/enhance) inherit it so they are dispatched to the page that
# actually holds that canvas, instead of whichever tab long-polls first.
_LAST_CANVAS = None


class ToolError(Exception):
    """Validation / backend error surfaced to the agent as isError content."""


def _log(*args):
    if os.environ.get("CATNODES_MCP_LOG"):
        print("[catnodes-canvas-mcp]", *args, file=sys.stderr, flush=True)


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------
def _maybe_json(text):
    try:
        return json.loads(text)
    except Exception:
        return None


def _probe_origin(base):
    """Return True when `base` answers like a live ComfyUI server."""
    req = urllib.request.Request(base + "/system_stats", method="GET")
    try:
        with urllib.request.urlopen(req, timeout=PROBE_TIMEOUT_S) as res:
            body = res.read(65536)
    except Exception:
        return False
    parsed = _maybe_json(body.decode("utf-8", "replace"))
    return isinstance(parsed, dict) and ("system" in parsed or "devices" in parsed)


def _detect_base():
    """First listening ComfyUI among CANDIDATE_PORTS, or None if none answer."""
    for port in CANDIDATE_PORTS:
        base = "http://127.0.0.1:%d" % port
        if _probe_origin(base):
            _log("auto-detected ComfyUI at", base)
            return base
    return None


def _http(method, path, payload=None, timeout=30.0, raw=None, headers=None):
    if _BASE is None:
        raise ToolError(
            "未找到运行中的 ComfyUI：已探测端口 %s 均无响应。"
            "请启动 ComfyUI，或在 MCP 配置中设置 --url / CATNODES_URL / COMFYUI_URL。"
            % ", ".join(str(p) for p in CANDIDATE_PORTS))
    url = _BASE + path
    data = None
    hdrs = dict(headers or {})
    if _USER:
        hdrs.setdefault("Comfy-User", _USER)
    if raw is not None:
        data = raw
    elif payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, method=method, headers=hdrs)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            body = res.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        try:
            body = exc.read().decode("utf-8", "replace")
        except Exception:
            body = ""
        parsed = _maybe_json(body)
        msg = ""
        if isinstance(parsed, dict):
            msg = parsed.get("detail") or parsed.get("error") or parsed.get("message") or ""
            if not isinstance(msg, str):
                msg = json.dumps(msg, ensure_ascii=False)
            if parsed.get("error") and parsed.get("detail"):
                msg = "%s (%s)" % (parsed.get("error"), parsed.get("detail"))
        if not msg:
            msg = body[:400]
        raise ToolError("%s %s -> HTTP %s: %s" % (method, path, exc.code, msg or exc.reason))
    except urllib.error.URLError as exc:
        raise ToolError("无法连接 ComfyUI（%s）：%s" % (_BASE, exc.reason))
    out = _maybe_json(body)
    return out if out is not None else body


# --------------------------------------------------------------------------
# Canvas helpers
# --------------------------------------------------------------------------
def _canvas_name(args, key="canvas"):
    value = args.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ToolError("缺少必填参数：%s（画布名称，字符串）" % ("name" if key == "name" else key))
    return value.strip()


def _blank_doc(name):
    return {
        "version": 2, "engine": "vueflow", "name": name, "savedAt": "",
        "nodes": [], "edges": [], "groups": [],
        "viewport": {"x": 0, "y": 0, "zoom": 1},
    }


def _normalize_doc(doc, name):
    if not isinstance(doc, dict):
        raise ToolError("画布 data 必须是 JSON 对象")
    out = dict(doc)
    out.setdefault("version", 2)
    out["engine"] = "vueflow"
    out["name"] = name
    for key in ("nodes", "edges", "groups"):
        value = out.get(key)
        out[key] = value if isinstance(value, list) else []
    vp = out.get("viewport")
    if not isinstance(vp, dict):
        out["viewport"] = {"x": 0, "y": 0, "zoom": 1}
    return out


def _get_doc(name):
    q = urllib.parse.urlencode({"name": name})
    r = _http("GET", "/api/infcanvas/canvas?" + q)
    if not isinstance(r, dict) or not r.get("exists"):
        raise ToolError("画布不存在：%s（用 list_canvases 查看现有画布）" % name)
    return _normalize_doc(r.get("data"), name)


def _save_doc(name, doc, base_saved_at=None):
    """Persist a canvas document.

    `base_saved_at` is the revision the caller read (the doc's own savedAt).
    When supplied, the server refuses to overwrite a newer disk copy and
    returns 409 with that copy — this is the optimistic-concurrency guard for
    two tabs / two writers on the same canvas. Pass it for read-modify-write
    flows; leave it None for a deliberate full overwrite (create / save_canvas
    with an explicit doc).
    """
    doc = _normalize_doc(doc, name)
    if base_saved_at is None:
        base_saved_at = doc.get("savedAt") or None
    doc["savedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    body = {"name": name, "data": doc}
    if base_saved_at:
        body["baseSavedAt"] = base_saved_at
    try:
        return _http("POST", "/api/infcanvas/canvas", body, timeout=60)
    except ToolError as exc:
        # A 409 carries the newer disk copy in its JSON detail. Surface a
        # dedicated, actionable conflict so the agent can re-read / apply_doc
        # instead of blindly retrying (which would lose the other writer's data).
        if "409" in str(exc):
            raise ToolError(
                "保存冲突：磁盘上的画布版本比本次读取的更新，已拒绝覆盖以保护另一端的修改。"
                "请先 get_canvas 重新读取最新内容（或让画布页 apply_doc），基于新版本重试。"
                "原始响应：%s" % str(exc))
        raise


def _bridge_status():
    try:
        r = _http("GET", "/api/infcanvas/agent/status", timeout=5)
        return r if isinstance(r, dict) else {"ok": False, "bridge_connected": False}
    except ToolError as exc:
        return {"ok": False, "bridge_connected": False, "clients": [], "queued": 0,
                "error": str(exc)}


def _ensure_user():
    """Bind MCP requests to the account the canvas page is using.

    Canvas docs are stored per account. Without a Comfy-User header the server
    falls back to `default`, so an agent would silently edit a different
    account's canvases. Resolution order: explicit --user / env (already set in
    main) wins; otherwise read the uid reported by the actively-open canvas
    page from /api/infcanvas/agent/status. Resolved once per process — the page
    identity does not change mid-run, and this avoids a status call per request.
    """
    global _USER, _USER_RESOLVED
    if _USER or _USER_RESOLVED:
        return
    _USER_RESOLVED = True  # set before the status call so a failure can't loop
    try:
        status = _bridge_status()
        for client in (status.get("clients") or []):
            if not isinstance(client, dict) or not client.get("active"):
                continue
            if client.get("stale"):
                continue  # an old tab cannot be trusted for account scope
            uid = str(client.get("user") or "").strip()
            if uid and uid != "default":
                _USER = uid
                _log("bound canvas account from active page:", uid)
                break
    except ToolError:
        pass  # no page yet — requests proceed with ComfyUI's default account


def _bridge_cmd(command, payload=None, timeout_s=60.0,
                target_canvas=None, target_client_id=None):
    global _LAST_CANVAS
    body_payload = payload or {}
    named = str(body_payload.get("name") or body_payload.get("canvas") or "").strip()
    if named:
        _LAST_CANVAS = named
    # `open` names the canvas TO OPEN, not the page that should receive it:
    # never pin it to a canvas (the tab that runs it may be on any canvas).
    # `named` still updates _LAST_CANVAS so follow-up node-id commands land on
    # the opened canvas.
    if target_canvas is None and command != "open":
        target_canvas = named or _LAST_CANVAS
    status = _bridge_status()
    if not status.get("bridge_connected"):
        hint = ("画布页面未连接：请先在浏览器打开 ComfyUI 并进入无限画布（或调用 open_canvas），"
                "画布页会自动开始轮询桥接命令。")
        if status.get("error"):
            hint += "（桥接接口不可用，后端可能尚未重启：%s）" % status.get("error")
        raise ToolError(hint)
    body = {"command": command, "payload": body_payload, "timeout_s": timeout_s}
    if target_canvas:
        body["target_canvas"] = str(target_canvas)
    if target_client_id:
        body["target_client_id"] = str(target_client_id)
    r = _http("POST", "/api/infcanvas/agent/command", body, timeout=timeout_s + 15)
    if not isinstance(r, dict) or not r.get("ok"):
        err = ""
        if isinstance(r, dict):
            err = r.get("detail") or r.get("error") or ""
        raise ToolError("画布命令 %s 失败：%s" % (command, err or "unknown error"))
    result = r.get("result")
    out = dict(result) if isinstance(result, dict) else {}
    # Which page actually ran the command — lets the caller confirm the target.
    if r.get("client_id"):
        out.setdefault("client_id", r["client_id"])
    return out


def _flush_open_canvas(name):
    """Best effort: let the open canvas page save pending edits before we edit."""
    try:
        status = _bridge_status()
        if not status.get("bridge_connected"):
            return
        _bridge_cmd("save_active", {"name": name}, 15)
    except ToolError:
        pass


def _refresh_open_canvas(name):
    """Best effort: reload the canvas page if it is showing this canvas.

    Kept for explicit full reloads (rare). Normal edits use _apply_doc instead
    so the agent's steps appear incrementally on the live canvas.
    """
    try:
        status = _bridge_status()
        if not status.get("bridge_connected"):
            return False
        clients = [c for c in (status.get("clients") or []) if isinstance(c, dict)]
        if clients and not any(not c.get("stale") for c in clients):
            # Only old-script tabs are polling: their `refresh` handler is the
            # old openByName no-op. Sending it would silently do nothing (or
            # claim a write command with stale data), so refuse and let the
            # caller see browser_reloaded=false.
            _log("canvas refresh skipped: only stale (old-script) pages are polling")
            return False
        out = _bridge_cmd("refresh", {"name": name}, 8)
        return bool(out.get("reloaded"))
    except ToolError:
        return False


def _apply_doc(name, doc, tick=90):
    """Best effort: mirror the freshly saved doc into the open canvas page.

    The disk write already happened in _mutate; the page's apply_doc handler
    diffs the doc against the live flow and applies each change step by step,
    so the user sees nodes/edges/params/prompts appear one at a time instead of
    a full page reload. When no page is connected the disk stays authoritative
    and the next open/refresh picks up the changes.
    """
    try:
        status = _bridge_status()
        if not status.get("bridge_connected"):
            return {"applied": False, "steps": []}
        out = _bridge_cmd("apply_doc", {"name": name, "doc": doc, "tick": tick}, 30)
        return {"applied": bool(out.get("applied")), "steps": out.get("steps") or [],
                "nodes": out.get("nodes"), "edges": out.get("edges")}
    except ToolError:
        return {"applied": False, "steps": []}


def _mutate(name, fn):
    _flush_open_canvas(name)
    doc = _get_doc(name)
    extra = fn(doc)
    _save_doc(name, doc)
    applied = _apply_doc(name, doc)
    out = {"ok": True, "canvas": name, "browser_applied": applied["applied"]}
    if applied["steps"]:
        out["steps"] = applied["steps"]
    if isinstance(extra, dict):
        out.update(extra)
    return out


# --------------------------------------------------------------------------
# Node templates (mirrors nodeFromSpec / normalizeNodeData in the canvas)
# --------------------------------------------------------------------------
NODE_TYPES = {
    "studio_image": {"role": "media", "kind": "image", "title": "core.studioImage",
                     "size": [480, 270], "studio_kind": "image"},
    "studio_video": {"role": "media", "kind": "video", "title": "core.studioVideo",
                     "size": [480, 270], "studio_kind": "video"},
    "studio_audio": {"role": "media", "kind": "audio", "title": "core.studioAudio",
                     "size": [480, 270], "studio_kind": "audio"},
    "studio_text": {"role": "media", "kind": "text", "title": "core.studioText",
                    "size": [480, 270], "studio_kind": "text"},
    "studio_video_extend": {"role": "media", "kind": "video", "title": "core.studioVideoExtend",
                            "size": [480, 270], "studio_kind": "video_extend", "extension": True},
    "studio_image_extend": {"role": "media", "kind": "image", "title": "core.studioImageExtend",
                            "size": [480, 270], "studio_kind": "image_extend", "extension": True},
    "studio_remove_background": {"role": "media", "kind": "image", "title": "core.studioRemoveBackground",
                                 "size": [480, 270], "studio_kind": "remove_background", "extension": True},
    "studio_image_upscale": {"role": "media", "kind": "image", "title": "core.studioImageUpscale",
                             "size": [480, 270], "studio_kind": "image_upscale", "extension": True},
    "studio_video_upscale": {"role": "media", "kind": "video", "title": "core.studioVideoUpscale",
                             "size": [480, 270], "studio_kind": "video_upscale", "extension": True},
    "studio_video_interpolate": {"role": "media", "kind": "video", "title": "core.studioVideoInterpolate",
                                 "size": [480, 270], "studio_kind": "video_interpolate", "extension": True},
    "material_image": {"role": "media", "kind": "image", "title": "core.imageAsset",
                       "size": [480, 270], "material": True},
    "material_video": {"role": "media", "kind": "video", "title": "core.videoAsset",
                       "size": [480, 270], "material": True},
    "material_audio": {"role": "media", "kind": "audio", "title": "core.audioAsset",
                       "size": [480, 270], "material": True},
    "material_text": {"role": "text", "kind": "text", "title": "core.textAsset",
                      "size": [480, 270], "material": True},
    "lora_stack": {"role": "lora", "kind": "lora", "title": "core.loraStack",
                   "size": [480, 360]},
}
TYPE_ALIASES = {
    "image": "studio_image", "video": "studio_video",
    "audio": "studio_audio", "text": "studio_text",
    "lora": "lora_stack",
    # extension-style generators share their studioKind as a short alias
    "video_extend": "studio_video_extend", "image_extend": "studio_image_extend",
    "remove_background": "studio_remove_background", "image_upscale": "studio_image_upscale",
    "video_upscale": "studio_video_upscale", "video_interpolate": "studio_video_interpolate",
}
# Mirrors each studio module's DEFAULT_MODEL / nodeFromSpec() built-in fallback.
# A user-configured default (InfCanvas.Models.Default) overrides these — see
# _canvas_default_models().
STUDIO_DEFAULT_MODEL = {
    "image": "h3", "video": "pika", "audio": "ace_music_flash", "text": "gemma4",
    "video_extend": "h3", "image_extend": "qwen", "remove_background": "lucida",
    "image_upscale": "seedvr2", "video_upscale": "seedvr2", "video_interpolate": "filmnet",
}
STUDIO_DEFAULT_SECONDS = {
    "image": 1, "video": 5, "audio": 600, "text": 1,
    "video_extend": 5,
    "image_extend": 1, "remove_background": 1, "image_upscale": 1,
    "video_upscale": 1, "video_interpolate": 1,
}
# Mirrors nodeFromSpec() extension defaults in infcanvas-model.js so MCP-built
# nodes open with the same composer state as nodes added in the UI.
STUDIO_EXTENSION_DEFAULTS = {
    "video_extend": {"studioExtendOut": "join", "studioExtendSound": True,
                     "studioSampler": "", "studioScheduler": "", "studioSteps": 0},
    "image_extend": {"studioExtendShape": "16:9", "studioExtendPads": None,
                     "studioSampler": "", "studioScheduler": "", "studioSteps": 0},
    "remove_background": {"studioSampler": "", "studioScheduler": "", "studioSteps": 0,
                          "studioRmbg3Note": "", "studioCfg": 0, "studioBrightness": 0},
    "image_upscale": {"studioUpscaleVariant": "3b", "studioScale": 4,
                      "studioColorCorrection": "none"},
    "video_upscale": {"studioUpscaleVariant": "3b", "studioScale": 2,
                      "studioColorCorrection": "none", "studioSplitLatent": False},
    "video_interpolate": {"studioUpscaleVariant": "fp16", "studioScale": 2,
                          "studioFpsMultiplier": True},
}

def _canvas_default_models():
    """Per-group defaults chosen in the canvas UI (InfCanvas.Models.Default).

    The canvas persists prefs to user/<account>/Cat-Nodes/prefs.json and reads
    this map in nodeFromSpec() when a node is added in the UI. Read the same
    map through the existing prefs API so MCP-built nodes agree with what the
    UI would create. Never cached: settings changes apply on the next call.
    Returns {} on any failure so callers fall back to STUDIO_DEFAULT_MODEL.
    """
    try:
        result = _http("GET", "/api/infcanvas/prefs", timeout=5)
        prefs = result.get("prefs") if isinstance(result, dict) else None
        defaults = prefs.get("InfCanvas.Models.Default") if isinstance(prefs, dict) else None
        if isinstance(defaults, dict):
            return {k: v for k, v in defaults.items()
                    if isinstance(k, str) and isinstance(v, str) and v}
    except Exception:
        pass
    return {}


KIND_BY_EXT = {
    ".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image",
    ".gif": "image", ".bmp": "image", ".svg": "image", ".avif": "image",
    ".mp4": "video", ".webm": "video", ".mov": "video", ".mkv": "video",
    ".m4v": "video", ".avi": "video",
    ".mp3": "audio", ".wav": "audio", ".flac": "audio", ".ogg": "audio",
    ".m4a": "audio", ".aac": "audio", ".opus": "audio",
}


def _kind_of(filename):
    return KIND_BY_EXT.get(os.path.splitext(str(filename))[1].lower(), "text")


def _type_spec(raw):
    key = str(raw or "").strip()
    if key.startswith("infcanvas/"):
        key = key[len("infcanvas/"):]
    key = TYPE_ALIASES.get(key, key)
    spec = NODE_TYPES.get(key)
    if not spec:
        raise ToolError("未知节点类型：%r（可用：%s）" % (raw, ", ".join(NODE_TYPES)))
    return key, spec


def _resolve_asset(obj):
    if not isinstance(obj, dict):
        raise ToolError("asset 必须是对象：{filename, subfolder?, type?}")
    filename = str(obj.get("filename") or obj.get("name") or "").strip()
    if not filename:
        raise ToolError("asset 缺少 filename")
    query = {"filename": filename,
             "subfolder": str(obj.get("subfolder") or ""),
             "type": str(obj.get("type") or "input")}
    r = _http("GET", "/api/infcanvas/media/resolve?" + urllib.parse.urlencode(query))
    if not isinstance(r, dict) or not r.get("url"):
        raise ToolError("无法解析素材：%s" % filename)
    fn = str(r.get("filename") or filename)
    kind = _kind_of(fn)
    return {"name": fn, "filename": fn, "subfolder": str(r.get("subfolder") or ""),
            "type": str(r.get("type") or query["type"]), "kind": kind,
            "url": str(r.get("url"))}


def _new_node_data(key, spec, title=None, params=None, asset=None, default_models=None):
    role = spec["role"]
    kind = spec["kind"]
    data = {
        "role": role, "kind": kind, "title": title or spec["title"], "asset": None,
        "text": "", "prompt": "", "negative": "",
        "lyrics": "", "audioMode": "", "audioMap": {}, "apiValues": {}, "loras": [],
        "seed": 0, "steps": 20, "width": 512, "height": 512,
        "workflow": "", "status": "idle", "error": "", "result": None,
        "size": list(spec["size"]),
    }
    studio_kind = spec.get("studio_kind")
    if studio_kind:
        picked = (default_models or {}).get(studio_kind)
        if not isinstance(picked, str) or not picked:
            picked = STUDIO_DEFAULT_MODEL[studio_kind]
        ratio = ("16:9" if studio_kind in ("video", "video_extend")
                 else "" if studio_kind in ("image_extend", "remove_background",
                                            "image_upscale", "video_upscale", "video_interpolate")
                 else "1:1")
        data.update({
            "studio": True, "studioKind": studio_kind,
            "studioModel": picked,
            "studioRatio": ratio,
            "studioSize": "", "studioCount": 1,
            "studioSeconds": STUDIO_DEFAULT_SECONDS[studio_kind],
            "studioLyrics": "", "studioFormat": "mp3" if studio_kind == "audio" else "",
            "studioSeed": "", "studioSeedMode": "random",
            "studioTurbo": None, "studioCleanup": False, "studioRefs": [],
        })
        if studio_kind == "text":
            data.update({"studioMaxLength": 4096, "studioThinking": False})
        if spec.get("extension"):
            data.update(STUDIO_EXTENSION_DEFAULTS.get(studio_kind, {}))
    if spec.get("material"):
        data.update({"assetOnly": True, "materialSkinV2": True})
        if kind == "audio":
            data["audioWaveV1"] = True
    if asset is not None:
        # Extension nodes (upscale / extend / matting / interpolation) consume
        # an input asset just like material nodes, but keep their own kind.
        if (spec.get("material") or spec.get("extension")) and asset.get("kind") != kind:
            raise ToolError("素材类型 %s 与节点类型 %s 不匹配" % (asset.get("kind"), key))
        data["asset"] = asset
        if spec.get("material"):
            data["kind"] = asset.get("kind") or kind
            if data["kind"] == "text" and not data.get("text"):
                data["text"] = ""
    if isinstance(params, dict):
        data.update(params)
    data["role"] = role
    data["kind"] = spec["kind"] if not spec.get("material") else (data.get("kind") or kind)
    return data


def _file_ref(a):
    if not isinstance(a, dict):
        return None
    out = {}
    for key in ("kind", "name", "filename", "subfolder", "type", "url"):
        if a.get(key) not in (None, ""):
            out[key] = a[key]
    if a.get("text"):
        out["text"] = str(a.get("text"))[:2000]
    return out or None


def _node_summary(node):
    data = node.get("data") or {}
    out = {
        "id": node.get("id"), "type": node.get("type"),
        "role": data.get("role"), "kind": data.get("kind"),
        "title": data.get("title"), "position": node.get("position"),
        "size": data.get("size"), "status": data.get("status", "idle"),
    }
    for key in ("prompt", "negative", "text", "lyrics",
                "studioModel", "studioRatio", "studioSize", "studioCount",
                "studioSeconds", "studioFormat", "studioSeed", "studioSeedMode",
                "studioTurbo", "studioMaxLength", "studioThinking",
                "studioScale", "studioColorCorrection", "studioFpsMultiplier",
                "studioUpscaleVariant", "studioSplitLatent",
                "studioExtendOut", "studioExtendSound", "studioExtendShape", "studioExtendPads",
                "studioSampler", "studioScheduler", "studioSteps",
                "studioRmbg3Note", "studioCfg", "studioBrightness",
                "seed", "steps", "width", "height", "workflow", "error",
                "muted", "ignored", "assetOnly", "studio"):
        value = data.get(key)
        if value in (None, "", False):
            if key in ("seed", "steps", "muted", "ignored"):
                continue
            continue
        if key in ("prompt", "negative", "text", "lyrics") and isinstance(value, str) and len(value) > 500:
            value = value[:500] + "…"
        out[key] = value
    if data.get("loras"):
        out["loras"] = data["loras"]
    if data.get("studioRefs"):
        out["studioRefs"] = data["studioRefs"]
    if data.get("asset"):
        out["asset"] = _file_ref(data["asset"])
    if data.get("result"):
        out["result"] = _file_ref(data["result"])
    return out


def _canvas_summary(name, doc):
    nodes = doc.get("nodes") or []
    edges = doc.get("edges") or []
    groups = doc.get("groups") or []
    return {
        "ok": True, "name": name, "count": len(nodes),
        "viewport": doc.get("viewport"),
        "nodes": [_node_summary(n) for n in nodes if isinstance(n, dict)],
        "edges": [{"id": e.get("id"), "source": e.get("source"),
                   "sourceHandle": e.get("sourceHandle"),
                   "target": e.get("target"), "targetHandle": e.get("targetHandle")}
                  for e in edges if isinstance(e, dict)],
        "groups": [{"id": g.get("id"), "title": g.get("title"),
                    "x": g.get("x"), "y": g.get("y"), "w": g.get("w"), "h": g.get("h"),
                    "tag": g.get("tag"), "nodes": g.get("nodes") or []}
                   for g in groups if isinstance(g, dict)],
    }


# --- spatial layout: type buckets + fixed-gap grid, no overlap -------------
# Every generated node is placed on a regular grid: uniform column width,
# fixed horizontal/vertical gaps, and per-row height taken from the tallest
# node in that row so nothing ever overlaps. Nodes are grouped by kind first.
LAYOUT_COLS = 5
LAYOUT_NODE_W = 480
LAYOUT_GAP_X = 100
LAYOUT_GAP_Y = 100
LAYOUT_ORIGIN_X = 40
LAYOUT_ORIGIN_Y = 40
LAYOUT_SECTION_GAP = 100
LAYOUT_GROUP_PAD = 30
BUCKET_ORDER = ("image", "video", "audio", "text", "material", "report", "lora")


def _node_bucket(node):
    """Classify a node into a spatial bucket; title first, then data fields."""
    data = node.get("data") if isinstance(node, dict) else {}
    title = str(data.get("title") or "")
    role = str(data.get("role") or "")
    kind = str(data.get("kind") or "")
    studio = str(data.get("studioKind") or "")
    if role == "lora" or "lora" in title.lower() or "叠层" in title:
        return "lora"
    if "测试报告" in title or "报告" in title:
        return "report"
    if "图像" in title or "参考图" in title:
        return "image"
    if "视频" in title or "首帧" in title:
        return "video"
    if "音频" in title or "音效" in title:
        return "audio"
    if "文本" in title or "翻译" in title or "提示词素材" in title:
        return "text"
    key = studio or kind
    if key in ("image", "video", "audio", "text"):
        return key
    if role == "text":
        return "text"
    return "material"


def _spec_bucket(spec):
    key = spec.get("studio_kind") or spec.get("kind")
    return key if key in ("image", "video", "audio", "text") else "material"


def _node_size(node):
    data = node.get("data") if isinstance(node, dict) else {}
    size = data.get("size")
    w, h = float(LAYOUT_NODE_W), 270.0
    if isinstance(size, (list, tuple)) and len(size) >= 2:
        try:
            w = float(size[0]) or float(LAYOUT_NODE_W)
            h = float(size[1]) or 270.0
        except (TypeError, ValueError):
            pass
    return w, h


def _arrange_nodes(doc):
    """Repack all nodes into type buckets on a fixed-gap grid, no overlap.

    Nodes in the same group stay together as one vertical stack so the group
    frame remains tight. Group rectangles are recomputed to fit new positions.
    """
    nodes = [n for n in (doc.get("nodes") or []) if isinstance(n, dict)]
    if not nodes:
        return {"count": 0, "buckets": {}, "columns": LAYOUT_COLS}
    by_id = {n.get("id"): n for n in nodes}

    groups = [g for g in (doc.get("groups") or []) if isinstance(g, dict)]
    grouped = set()
    units = []
    for grp in groups:
        members = [by_id[i] for i in (grp.get("nodes") or []) if i in by_id]
        if not members:
            continue
        units.append((_node_bucket(members[0]), members))
        grouped.update(m.get("id") for m in members)
    for n in nodes:
        if n.get("id") not in grouped:
            units.append((_node_bucket(n), [n]))

    buckets = {}
    for bucket, members in units:
        buckets.setdefault(bucket, []).append(members)
    # Tallest units first: masonry then balances the column heights, which
    # minimizes the ragged dead space left at the bottom of each bucket.
    for bucket in buckets:
        buckets[bucket].sort(key=lambda ms: -sum(_node_size(m)[1] for m in ms))

    col_x = [LAYOUT_ORIGIN_X + c * (LAYOUT_NODE_W + LAYOUT_GAP_X)
             for c in range(LAYOUT_COLS)]
    cursor_y = float(LAYOUT_ORIGIN_Y)
    placed = 0
    col_stats = {}
    for bucket in BUCKET_ORDER:
        group_units = buckets.get(bucket)
        if not group_units:
            continue
        # Masonry packing: drop each unit into the currently shortest column.
        # A group (several nodes stacked vertically) is one unit. This leaves
        # no ragged per-row dead space while keeping fixed gaps and no overlap.
        col_h = [0.0] * LAYOUT_COLS
        for members in group_units:
            col = min(range(LAYOUT_COLS), key=lambda c: (col_h[c], c))
            x = col_x[col]
            stack_y = cursor_y + col_h[col]
            for m in members:
                _, mh = _node_size(m)
                m["position"] = {"x": int(x), "y": int(stack_y)}
                stack_y += mh + LAYOUT_GAP_Y
                placed += 1
            col_h[col] = stack_y - cursor_y
        col_stats[bucket] = [int(v) for v in col_h]
        cursor_y += max(col_h) + LAYOUT_SECTION_GAP - LAYOUT_GAP_Y

    for grp in groups:
        members = [by_id[i] for i in (grp.get("nodes") or []) if i in by_id]
        if not members:
            continue
        xs, ys, xr, yb = [], [], [], []
        for m in members:
            x = float((m.get("position") or {}).get("x") or 0)
            y = float((m.get("position") or {}).get("y") or 0)
            w, h = _node_size(m)
            xs.append(x); ys.append(y); xr.append(x + w); yb.append(y + h)
        pad = LAYOUT_GROUP_PAD
        grp["x"] = int(min(xs) - pad)
        grp["y"] = int(min(ys) - pad)
        grp["w"] = int(max(xr) - min(xs) + pad * 2)
        grp["h"] = int(max(yb) - min(ys) + pad * 2)

    return {
        "count": placed,
        "buckets": {b: len(u) for b, u in buckets.items()},
        "col_heights": col_stats,
        "columns": LAYOUT_COLS,
        "gap_x": LAYOUT_GAP_X,
        "gap_y": LAYOUT_GAP_Y,
        "group_pad": LAYOUT_GROUP_PAD,
        "bottom": int(cursor_y),
    }


def _auto_position(doc, spec):
    """Temporary seed position; add_node re-packs the whole canvas right after."""
    nodes = [n for n in (doc.get("nodes") or []) if isinstance(n, dict)]
    if not nodes:
        return {"x": LAYOUT_ORIGIN_X, "y": LAYOUT_ORIGIN_Y}
    return {"x": LAYOUT_ORIGIN_X, "y": LAYOUT_ORIGIN_Y}


# --------------------------------------------------------------------------
# Tool handlers
# --------------------------------------------------------------------------
def tool_canvas_health(args):
    health = _http("GET", "/api/infcanvas/health", timeout=5)
    media = _http("GET", "/api/infcanvas/media/health", timeout=5)
    bridge = _bridge_status()
    return {"ok": True, "url": _BASE, "infcanvas": health, "media": media, "bridge": bridge}


def tool_list_canvases(args):
    r = _http("GET", "/api/infcanvas/canvases")
    return r if isinstance(r, dict) else {"canvases": r}


def tool_get_canvas(args):
    name = _canvas_name(args)
    doc = _get_doc(name)
    if args.get("full"):
        return {"ok": True, "name": name, "data": doc}
    return _canvas_summary(name, doc)


def tool_create_canvas(args):
    name = _canvas_name(args, "name")
    exists = False
    try:
        q = urllib.parse.urlencode({"name": name})
        exists = bool((_http("GET", "/api/infcanvas/canvas?" + q) or {}).get("exists"))
    except ToolError:
        exists = False
    if exists and not args.get("overwrite"):
        raise ToolError("画布 %s 已存在；传 overwrite=true 覆盖，或换名字" % name)
    doc = _blank_doc(name)
    extra = args.get("data")
    if isinstance(extra, dict):
        for key in ("nodes", "edges", "groups", "viewport"):
            if key in extra:
                doc[key] = extra[key]
    _save_doc(name, doc)
    reloaded = _refresh_open_canvas(name)
    return {"ok": True, "canvas": name, "nodes": len(doc.get("nodes") or []),
            "browser_reloaded": reloaded}


def tool_save_canvas(args):
    name = _canvas_name(args)
    data = args.get("data")
    if not isinstance(data, dict):
        raise ToolError("data 必填，且必须是完整画布 JSON 对象")
    _save_doc(name, data)
    reloaded = _refresh_open_canvas(name)
    return {"ok": True, "canvas": name, "nodes": len(data.get("nodes") or []),
            "browser_reloaded": reloaded}


def tool_delete_canvas(args):
    name = _canvas_name(args)
    q = urllib.parse.urlencode({"name": name})
    r = _http("DELETE", "/api/infcanvas/canvas?" + q)
    out = {"ok": True, "canvas": name}
    if isinstance(r, dict):
        out.update(r)
        out["ok"] = True
    return out


def tool_rename_canvas(args):
    old = _canvas_name(args)
    new = _canvas_name(args, "new_name")
    if old == new:
        return {"ok": True, "canvas": new, "unchanged": True}
    q = urllib.parse.urlencode({"name": new})
    if (_http("GET", "/api/infcanvas/canvas?" + q) or {}).get("exists"):
        raise ToolError("目标画布已存在：%s" % new)
    doc = _get_doc(old)
    doc["name"] = new
    _save_doc(new, doc)
    _http("DELETE", "/api/infcanvas/canvas?" + urllib.parse.urlencode({"name": old}))
    return {"ok": True, "from": old, "to": new}


def tool_add_node(args):
    canvas = _canvas_name(args)
    key, spec = _type_spec(args.get("type"))
    asset = _resolve_asset(args.get("asset")) if args.get("asset") else None
    params = args.get("params") if isinstance(args.get("params"), dict) else {}
    defaults = _canvas_default_models() if spec.get("studio_kind") else None
    data = _new_node_data(key, spec, args.get("title") if isinstance(args.get("title"), str) else None,
                          params, asset, defaults)

    def fn(doc):
        nodes = doc["nodes"]
        explicit = args.get("x") is not None and args.get("y") is not None
        if explicit:
            pos = {"x": _num(args.get("x"), "x"), "y": _num(args.get("y"), "y")}
        else:
            pos = _auto_position(doc, spec)
        node = {"id": "n_" + uuid.uuid4().hex[:8], "type": "ic", "position": pos, "data": data}
        nodes.append(node)
        out = {"node_id": node["id"], "node": _node_summary(node)}
        # Unless the caller pinned an exact spot, keep the whole canvas tidy:
        # every generated node lands in its type bucket on a fixed-gap grid.
        if not explicit and args.get("arrange") is not False:
            out["layout"] = _arrange_nodes(doc)
        return out

    return _mutate(canvas, fn)


def tool_update_node(args):
    canvas = _canvas_name(args)
    node_id = str(_need(args, "node_id"))
    patch = args.get("patch") if isinstance(args.get("patch"), dict) else None
    if patch is None and args.get("x") is None and args.get("y") is None:
        raise ToolError("至少提供 patch，或 x / y 位置")

    def fn(doc):
        node = next((n for n in doc["nodes"] if n.get("id") == node_id), None)
        if node is None:
            raise ToolError("节点不存在：%s" % node_id)
        if patch is not None:
            data = node.setdefault("data", {})
            for key, value in patch.items():
                if key == "asset" and isinstance(value, dict):
                    value = _resolve_asset(value)
                if value is None:
                    data.pop(key, None)
                else:
                    data[key] = value
        if args.get("x") is not None or args.get("y") is not None:
            pos = node.setdefault("position", {})
            if args.get("x") is not None:
                pos["x"] = _num(args.get("x"), "x")
            if args.get("y") is not None:
                pos["y"] = _num(args.get("y"), "y")
        return {"node": _node_summary(node)}

    return _mutate(canvas, fn)


def tool_remove_node(args):
    canvas = _canvas_name(args)
    node_id = str(_need(args, "node_id"))

    def fn(doc):
        nodes = doc["nodes"]
        if not any(n.get("id") == node_id for n in nodes):
            raise ToolError("节点不存在：%s" % node_id)
        doc["nodes"] = [n for n in nodes if n.get("id") != node_id]
        before = len(doc["edges"])
        doc["edges"] = [e for e in doc["edges"]
                        if e.get("source") != node_id and e.get("target") != node_id]
        for group in doc["groups"]:
            if isinstance(group.get("nodes"), list):
                group["nodes"] = [nid for nid in group["nodes"] if nid != node_id]
        return {"removed_node": node_id, "removed_edges": before - len(doc["edges"])}

    return _mutate(canvas, fn)


def tool_connect_nodes(args):
    canvas = _canvas_name(args)
    source = str(_need(args, "source"))
    target = str(_need(args, "target"))
    target_handle = str(args.get("target_handle") or "in")
    source_handle = str(args.get("source_handle") or "out")
    if source == target:
        raise ToolError("不能把节点连到自己")

    def fn(doc):
        ids = {n.get("id") for n in doc["nodes"]}
        if source not in ids:
            raise ToolError("source 节点不存在：%s" % source)
        if target not in ids:
            raise ToolError("target 节点不存在：%s" % target)
        for edge in doc["edges"]:
            if (edge.get("source") == source and edge.get("target") == target
                    and str(edge.get("targetHandle") or "in") == target_handle):
                return {"edge": edge, "already_connected": True}
        edge = {"id": "e_" + uuid.uuid4().hex[:8], "source": source, "target": target,
                "sourceHandle": source_handle, "targetHandle": target_handle, "type": "ic"}
        doc["edges"].append(edge)
        return {"edge": edge}

    return _mutate(canvas, fn)


def tool_disconnect_nodes(args):
    canvas = _canvas_name(args)
    edge_id = args.get("edge_id")
    source = args.get("source")
    target = args.get("target")
    if not edge_id and not (source and target):
        raise ToolError("提供 edge_id，或同时提供 source 与 target")

    def fn(doc):
        edges = doc["edges"]
        before = len(edges)
        if edge_id:
            kept = [e for e in edges if e.get("id") != edge_id]
        else:
            kept = [e for e in edges if not (e.get("source") == source and e.get("target") == target)]
        if len(kept) == before:
            raise ToolError("未找到匹配的连线")
        doc["edges"] = kept
        return {"removed_edges": before - len(kept)}

    return _mutate(canvas, fn)


def tool_group_nodes(args):
    canvas = _canvas_name(args)
    node_ids = args.get("node_ids")
    if not isinstance(node_ids, list) or not node_ids:
        raise ToolError("node_ids 必填且为非空数组")
    ids = []
    for nid in node_ids:
        value = str(nid)
        if value not in ids:
            ids.append(value)
    title = args.get("title") if isinstance(args.get("title"), str) and args.get("title") else "core.groupGeneric"
    tag = args.get("tag") if isinstance(args.get("tag"), str) and args.get("tag") else ""

    def fn(doc):
        nodes = {n.get("id"): n for n in doc["nodes"]}
        missing = [nid for nid in ids if nid not in nodes]
        if missing:
            raise ToolError("这些节点不存在：%s" % ", ".join(missing))
        for group in doc["groups"]:
            if isinstance(group.get("nodes"), list):
                group["nodes"] = [nid for nid in group["nodes"] if nid not in ids]
        boxes = []
        for nid in ids:
            node = nodes[nid]
            pos = node.get("position") or {}
            size = (node.get("data") or {}).get("size") or [480, 270]
            try:
                w = float(size[0]) if isinstance(size, (list, tuple)) and size else 480.0
                h = float(size[1]) if isinstance(size, (list, tuple)) and len(size) > 1 else 270.0
            except (TypeError, ValueError):
                w, h = 480.0, 270.0
            x = float(pos.get("x") or 0)
            y = float(pos.get("y") or 0)
            boxes.append((x, y, x + w, y + h))
        x = args.get("x")
        y = args.get("y")
        w = args.get("w")
        h = args.get("h")
        if x is None or y is None or w is None or h is None:
            min_x = min(b[0] for b in boxes) - 40
            min_y = min(b[1] for b in boxes) - 60
            max_x = max(b[2] for b in boxes) + 40
            max_y = max(b[3] for b in boxes) + 60
            x = min_x if x is None else x
            y = min_y if y is None else y
            w = (max_x - min_x) if w is None else w
            h = (max_y - min_y) if h is None else h
        group = {"id": "grp_" + uuid.uuid4().hex[:8], "title": title,
                 "x": round(_num(x, "x")), "y": round(_num(y, "y")),
                 "w": round(_num(w, "w")), "h": round(_num(h, "h")),
                 "nodes": list(ids)}
        if tag:
            group["tag"] = tag
        doc["groups"].append(group)
        return {"group": group}

    return _mutate(canvas, fn)


def tool_remove_group(args):
    canvas = _canvas_name(args)
    group_id = str(_need(args, "group_id"))

    def fn(doc):
        before = len(doc["groups"])
        doc["groups"] = [g for g in doc["groups"] if g.get("id") != group_id]
        if len(doc["groups"]) == before:
            raise ToolError("分组不存在：%s" % group_id)
        return {"removed_group": group_id}

    return _mutate(canvas, fn)


def tool_arrange_canvas(args):
    """按类型分区 + 固定间距网格重排画布所有节点，消除重叠并重算分组框。"""
    canvas = _canvas_name(args)
    cols = args.get("cols")
    if cols is not None:
        cols = max(1, min(12, int(_num(cols, "cols"))))

    def fn(doc):
        before = len(doc.get("nodes") or [])
        layout = _arrange_nodes(doc)
        return {"layout": layout, "node_count": before}

    return _mutate(canvas, fn)


def tool_set_viewport(args):
    canvas = _canvas_name(args)
    if args.get("x") is None and args.get("y") is None and args.get("zoom") is None:
        raise ToolError("至少提供 x / y / zoom 之一")

    def fn(doc):
        vp = doc.get("viewport") if isinstance(doc.get("viewport"), dict) else {"x": 0, "y": 0, "zoom": 1}
        if args.get("x") is not None:
            vp["x"] = _num(args.get("x"), "x")
        if args.get("y") is not None:
            vp["y"] = _num(args.get("y"), "y")
        if args.get("zoom") is not None:
            vp["zoom"] = min(10.0, max(0.1, _num(args.get("zoom"), "zoom")))
        doc["viewport"] = vp
        return {"viewport": vp}

    return _mutate(canvas, fn)


def tool_list_assets(args):
    r = _http("GET", "/api/infcanvas/assets")
    items = r.get("assets") if isinstance(r, dict) else []
    items = items if isinstance(items, list) else []
    kind = args.get("kind")
    if isinstance(kind, str) and kind:
        items = [a for a in items if isinstance(a, dict) and a.get("kind") == kind]
    q = args.get("query")
    if isinstance(q, str) and q:
        low = q.lower()
        items = [a for a in items if isinstance(a, dict)
                 and low in str(a.get("filename") or a.get("name") or "").lower()]
    try:
        limit = int(args.get("limit") or 100)
    except (TypeError, ValueError):
        limit = 100
    limit = max(1, min(600, limit))
    return {"ok": True, "total": len(items), "assets": items[:limit]}


def _multipart_upload(path):
    p = Path(os.path.expanduser(str(path)))
    if not p.is_file():
        raise ToolError("本地文件不存在：%s" % path)
    boundary = "----CatNodesMCP" + uuid.uuid4().hex
    filename = p.name
    head = ("--%s\r\nContent-Disposition: form-data; name=\"file\"; filename=\"%s\"\r\n"
            "Content-Type: application/octet-stream\r\n\r\n" % (boundary, filename)).encode("utf-8")
    tail = ("\r\n--%s--\r\n" % boundary).encode("utf-8")
    body = head + p.read_bytes() + tail
    return _http("POST", "/api/infcanvas/upload", raw=body,
                 headers={"Content-Type": "multipart/form-data; boundary=%s" % boundary},
                 timeout=300)


def tool_upload_asset(args):
    path = _need(args, "path")
    r = _multipart_upload(path)
    if not isinstance(r, dict):
        raise ToolError("上传返回异常：%s" % str(r)[:200])
    return r if r.get("ok") is False else {"ok": True, **r}


def tool_import_asset(args):
    filename = str(_need(args, "filename"))
    payload = {"filename": filename,
               "subfolder": str(args.get("subfolder") or ""),
               "type": str(args.get("type") or "input")}
    r = _http("POST", "/api/infcanvas/media/import", payload, timeout=60)
    if not isinstance(r, dict):
        raise ToolError("导入返回异常：%s" % str(r)[:200])
    return {"ok": True, **r}


def _media_ref(args):
    filename = str(_need(args, "filename"))
    return {"filename": filename,
            "subfolder": str(args.get("subfolder") or ""),
            "type": str(args.get("type") or "input")}


def tool_video_process(args):
    action = str(_need(args, "action"))
    options = args.get("options") if isinstance(args.get("options"), dict) else {}
    body = dict(options)
    body["ref"] = _media_ref(args)
    body["action"] = action
    r = _http("POST", "/api/infcanvas/video/process", body, timeout=600)
    if not isinstance(r, dict):
        raise ToolError("视频处理返回异常：%s" % str(r)[:200])
    return r if "ok" in r else {"ok": True, **r}


def tool_audio_process(args):
    action = str(_need(args, "action"))
    options = args.get("options") if isinstance(args.get("options"), dict) else {}
    body = dict(options)
    body["ref"] = _media_ref(args)
    body["action"] = action
    r = _http("POST", "/api/infcanvas/audio/process", body, timeout=600)
    if not isinstance(r, dict):
        raise ToolError("音频处理返回异常：%s" % str(r)[:200])
    return r if "ok" in r else {"ok": True, **r}


def tool_list_loras(args):
    r = _http("GET", "/api/infcanvas/loras", timeout=30)
    if not isinstance(r, dict):
        items = r if isinstance(r, list) else []
        return {"ok": True, "loras": items, "items": items}
    q = args.get("query")
    if isinstance(q, str) and q:
        low = q.lower()
        # The canvas API returns `items`; older builds return `loras`.
        # Filter whichever list is actually present instead of assuming one.
        for key in ("loras", "items"):
            items = r.get(key)
            if isinstance(items, list):
                r = dict(r)
                r[key] = [x for x in items if low in str(x).lower()]
    return r


def tool_translate_text(args):
    text = str(_need(args, "text"))
    body = {"text": text, "lang": str(args.get("lang") or "English")}
    if args.get("model"):
        body["model"] = str(args.get("model"))
    if args.get("device"):
        body["device"] = str(args.get("device"))
    r = _http("POST", "/api/infcanvas/translate", body, timeout=600)
    if not isinstance(r, dict):
        raise ToolError("翻译返回异常：%s" % str(r)[:200])
    return r if "error" not in r else r


def tool_translate_models(args):
    r = _http("GET", "/api/infcanvas/translate/models", timeout=20)
    return r if isinstance(r, dict) else {"models": r}


def tool_canvas_generate(args):
    node_ids = args.get("node_ids")
    if not isinstance(node_ids, list) or not node_ids:
        raise ToolError("node_ids 必填且为非空数组：要触发生成的画布节点 id 列表")
    ids = [str(x) for x in node_ids]
    wait = args.get("wait") is not False
    try:
        timeout_s = float(args.get("timeout_s") or 300)
    except (TypeError, ValueError):
        timeout_s = 300.0
    timeout_s = max(5.0, min(1800.0, timeout_s))

    run = _bridge_cmd("run", {"nodeIds": ids}, 60)
    started = [str(x) for x in (run.get("started") or [])]
    out = {"ok": True, "requested": ids, "started": started,
           "not_started": [str(x) for x in (run.get("notStarted") or [])],
           "skipped": run.get("skipped") or []}
    if not started:
        out["message"] = ("画布没有节点开始运行：可能节点不存在/正在运行，或缺少必填内容（如提示词为空）"
                          "被画布校验拦截；请看画布提示或用 canvas_live_state 检查。")
        out["states"] = run.get("states") or []
        return out
    if not wait:
        out["waiting"] = False
        out["states"] = run.get("states") or []
        return out

    first_seen = time.time()
    deadline = first_seen + timeout_s
    seen_running = set()
    never = set(started)
    last_states = run.get("states") or []
    for n in last_states:
        if isinstance(n, dict) and n.get("id") in never:
            if n.get("status") == "running":
                seen_running.add(n["id"])
                never.discard(n["id"])
            elif n.get("genPromptId") or n.get("result") or n.get("error"):
                never.discard(n["id"])
    active_seen = bool(run.get("active"))
    done = False
    timed_out = False

    while time.time() < deadline:
        time.sleep(0.9)
        st = _bridge_cmd("state", {"nodeIds": started}, 20)
        nodes = st.get("nodes") if isinstance(st.get("nodes"), list) else []
        last_states = nodes
        by_id = {n.get("id"): n for n in nodes if isinstance(n, dict)}
        for nid in list(never):
            n = by_id.get(nid)
            if not n:
                continue
            if n.get("status") == "running":
                seen_running.add(nid)
                never.discard(nid)
                active_seen = True
            elif n.get("genPromptId") or n.get("result") or n.get("error"):
                never.discard(nid)
                active_seen = True
        if never and time.time() - first_seen >= 8.0:
            out["not_started"] = sorted(set(out["not_started"]) | never)
            never.clear()
        if not by_id:
            break
        pending = []
        for nid in started:
            if nid in never or nid in out["not_started"]:
                continue
            n = by_id.get(nid)
            if not n:
                continue
            if n.get("status") == "running":
                pending.append(nid)
            elif n.get("result") or n.get("error"):
                continue
            elif nid in seen_running:
                continue  # ran, then idle without output (cancelled / empty result)
            else:
                pending.append(nid)
        if active_seen and not pending:
            done = True
            break
    if active_seen and not done:
        timed_out = True
    out.update({"waiting": True, "done": done, "timed_out": timed_out, "states": last_states})
    return out


def tool_canvas_cancel(args):
    node_ids = args.get("node_ids")
    if not isinstance(node_ids, list) or not node_ids:
        raise ToolError("node_ids 必填且为非空数组")
    ids = [str(x) for x in node_ids]
    r = _bridge_cmd("cancel", {"nodeIds": ids}, 30)
    return {"ok": True, "cancelled": r.get("cancelled") or ids}


def tool_canvas_live_state(args):
    node_ids = args.get("node_ids")
    payload = {}
    if isinstance(node_ids, list) and node_ids:
        payload["nodeIds"] = [str(x) for x in node_ids]
    r = _bridge_cmd("state", payload, 15)
    status = _bridge_status()
    return {"ok": True, "canvas": r.get("canvas") or "",
            "saved": bool(r.get("saved")), "dirty": bool(r.get("dirty")),
            "resultHistoryCount": int(r.get("resultHistoryCount") or 0),
            "historyIndex": int(r.get("historyIndex") if r.get("historyIndex") is not None else -1),
            "stale_clients": int(status.get("stale_clients") or 0),
            "nodes": r.get("nodes") or []}


def tool_open_canvas(args):
    name = _canvas_name(args)
    _get_doc(name)  # validate existence before touching the page
    r = _bridge_cmd("open", {"name": name, "enter": args.get("enter") is not False}, 25)
    return {"ok": True, "canvas": r.get("canvas") or name,
            "nodes": r.get("nodes"), "active": bool(r.get("active")),
            "ok_page": r.get("ok", True)}


def tool_save_open_canvas(args):
    payload = {}
    if args.get("canvas"):
        payload["name"] = str(args.get("canvas")).strip()
    r = _bridge_cmd("save_active", payload, 20)
    return {"ok": True, "saved": bool(r.get("ok")), "canvas": r.get("canvas") or
            (payload.get("name") or "")}


def tool_enhance_prompt(args):
    """Run the canvas prompt enhancer on the live canvas page.

    Prefer node_id: the page reads the prompt/seed from that node and computes
    the target with the SAME builder the Enhance button uses, so no manual
    target shape is needed. A direct prompt (+ optional target) still works.
    write:false returns the text without writing it back (dry run).
    """
    node_id = str(args["node_id"]) if args.get("node_id") else ""
    prompt = str(args.get("prompt") or "")
    if not node_id and not prompt.strip():
        raise ToolError("node_id 或 prompt 至少给一个")
    payload = {}
    if prompt:
        payload["prompt"] = prompt
    if node_id:
        payload["node_id"] = node_id
    if args.get("seed") is not None:
        payload["seed"] = int(_num(args.get("seed"), "seed"))
    if args.get("target") and isinstance(args.get("target"), dict):
        payload["target"] = args["target"]
    if args.get("field"):
        payload["field"] = str(args["field"])
    if args.get("write") is not None:
        payload["write"] = bool(args.get("write"))
    r = _bridge_cmd("enhance", payload, 180)
    return {"ok": bool(r.get("ok")), "text": r.get("text") or "",
            "written": bool(r.get("written")), "target": r.get("target"),
            "targetSource": r.get("targetSource") or "", "error": r.get("error") or ""}


def _need(args, key):
    value = args.get(key)
    if value is None or (isinstance(value, str) and not value.strip()):
        raise ToolError("缺少必填参数：%s" % key)
    return value


def _num(value, key):
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ToolError("参数 %s 必须是数字" % key)
    if number != number or number in (float("inf"), float("-inf")):
        raise ToolError("参数 %s 不是有效数字" % key)
    return number


HANDLERS = {
    "canvas_health": tool_canvas_health,
    "list_canvases": tool_list_canvases,
    "get_canvas": tool_get_canvas,
    "create_canvas": tool_create_canvas,
    "save_canvas": tool_save_canvas,
    "delete_canvas": tool_delete_canvas,
    "rename_canvas": tool_rename_canvas,
    "add_node": tool_add_node,
    "update_node": tool_update_node,
    "remove_node": tool_remove_node,
    "connect_nodes": tool_connect_nodes,
    "disconnect_nodes": tool_disconnect_nodes,
    "group_nodes": tool_group_nodes,
    "remove_group": tool_remove_group,
    "set_viewport": tool_set_viewport,
    "arrange_canvas": tool_arrange_canvas,
    "list_assets": tool_list_assets,
    "upload_asset": tool_upload_asset,
    "import_asset": tool_import_asset,
    "video_process": tool_video_process,
    "audio_process": tool_audio_process,
    "list_loras": tool_list_loras,
    "translate_text": tool_translate_text,
    "translate_models": tool_translate_models,
    "canvas_generate": tool_canvas_generate,
    "canvas_cancel": tool_canvas_cancel,
    "canvas_live_state": tool_canvas_live_state,
    "open_canvas": tool_open_canvas,
    "save_open_canvas": tool_save_open_canvas,
    "enhance_prompt": tool_enhance_prompt,
}


# --------------------------------------------------------------------------
# Tool schemas
# --------------------------------------------------------------------------
def _schema(properties, required=None):
    out = {"type": "object", "properties": properties}
    if required:
        out["required"] = list(required)
    return out


S = {"type": "string"}
N = {"type": "number"}
B = {"type": "boolean"}
O = {"type": "object"}
A_STR = {"type": "array", "items": {"type": "string"}}
CANVAS_PROP = {"type": "string", "description": "画布名称（不含 .json）"}
NODE_ID_PROP = {"type": "string", "description": "节点 id（形如 n_xxxxxxxx）"}
ASSET_PROP = {
    "type": "object",
    "description": "素材引用 {filename, subfolder?, type?}（input/output）",
    "properties": {"filename": S, "subfolder": S, "type": S},
    "required": ["filename"],
}

TOOLS = [
    {
        "name": "canvas_health",
        "description": "探测运行中的 CatNodes 实例：/api/infcanvas 健康、媒体工具、以及画布页面桥接是否在线。首次使用先调用。",
        "inputSchema": _schema({}),
    },
    {
        "name": "list_canvases",
        "description": "列出磁盘上已保存的画布（名称、大小、修改时间，最新在前）。",
        "inputSchema": _schema({}),
    },
    {
        "name": "get_canvas",
        "description": "读取一个画布。默认返回摘要（节点/连线/分组/视口 + 每个节点的提示词、模型、状态与结果）；full=true 返回原始完整 JSON。",
        "inputSchema": _schema({
            "canvas": CANVAS_PROP,
            "full": {"type": "boolean", "description": "true 时返回完整原始画布数据"},
        }, ["canvas"]),
    },
    {
        "name": "create_canvas",
        "description": "新建并保存一个空画布；已存在同名画布时需传 overwrite=true。画布名为 1-120 个非路径字符（不能含 / \\ : * ? \" < > |）。",
        "inputSchema": _schema({
            "name": S,
            "overwrite": B,
            "data": {"type": "object", "description": "可选：初始 {nodes, edges, groups, viewport} 数据"},
        }, ["name"]),
    },
    {
        "name": "save_canvas",
        "description": "用完整画布 JSON 整体覆盖保存（高级；日常增删改用 add_node/update_node 等即可）。",
        "inputSchema": _schema({"canvas": CANVAS_PROP, "data": O}, ["canvas", "data"]),
    },
    {
        "name": "delete_canvas",
        "description": "删除一个已保存的画布文件。",
        "inputSchema": _schema({"canvas": CANVAS_PROP}, ["canvas"]),
    },
    {
        "name": "rename_canvas",
        "description": "重命名画布（目标名不能已存在）。",
        "inputSchema": _schema({"canvas": CANVAS_PROP, "new_name": S}, ["canvas", "new_name"]),
    },
    {
        "name": "add_node",
        "description": ("往画布添加节点。type：studio_image/studio_video/studio_audio/studio_text（生成器）、"
                        "studio_video_extend/studio_image_extend/studio_remove_background/studio_image_upscale/"
                        "studio_video_upscale/studio_video_interpolate（素材处理型生成器，需接素材）、"
                        "material_image/material_video/material_audio/material_text（素材节点）、lora_stack（LoRA 叠层）；"
                        "也接受 image/video/audio/text/image_upscale 等短别名。"
                        "params 直接合并进节点 data：生成器可设 prompt/negative/studioModel/studioRatio/studioSize/"
                        "studioCount/studioSeconds/studioFormat/studioSeed/studioSeedMode/studioTurbo/studioRefs/loras/text 等；"
                        "素材处理型还可设 studioScale/studioUpscaleVariant/studioColorCorrection/studioFpsMultiplier/"
                        "studioExtendOut/studioExtendShape 等。未指定 studioModel 时读取画布模型管理里该分组的默认模型。"
                        "asset 用于素材节点及素材处理型生成器（需与类型同介质）。坐标不传则自动放在现有节点右侧。"
                        "写入后磁盘立即更新；若页面正打开同名画布会自动热刷新。"),
        "inputSchema": _schema({
            "canvas": CANVAS_PROP,
            "type": {"type": "string", "enum": list(NODE_TYPES) + list(TYPE_ALIASES)},
            "title": S,
            "x": N, "y": N,
            "params": {"type": "object", "description": "合并进节点 data 的字段，如 {prompt: \"...\"}"},
            "asset": ASSET_PROP,
        }, ["canvas", "type"]),
    },
    {
        "name": "update_node",
        "description": ("修改节点：patch 的每个 key 直接合并进 node.data（设为 null 会移除该字段；asset 传对象会解析校验）；"
                        "也可用 x/y 移动位置。修改后自动存盘并在打开的页面上热刷新。"),
        "inputSchema": _schema({
            "canvas": CANVAS_PROP, "node_id": NODE_ID_PROP,
            "patch": {"type": "object", "description": "要合并的 data 字段，如 {prompt, studioModel, loras}"},
            "x": N, "y": N,
        }, ["canvas", "node_id"]),
    },
    {
        "name": "remove_node",
        "description": "删除节点，并清理与它相连的连线及分组归属。",
        "inputSchema": _schema({"canvas": CANVAS_PROP, "node_id": NODE_ID_PROP}, ["canvas", "node_id"]),
    },
    {
        "name": "connect_nodes",
        "description": ("把 source 的输出连到 target 的输入（素材/生成器输出 → 生成器输入或 LoRA 叠层 → 生成器）。"
                        "sourceHandle 默认 out；targetHandle 默认 in（生成器输入把手）；不会重复连相同边。"),
        "inputSchema": _schema({
            "canvas": CANVAS_PROP, "source": S, "target": S,
            "source_handle": S, "target_handle": S,
        }, ["canvas", "source", "target"]),
    },
    {
        "name": "disconnect_nodes",
        "description": "删除连线：按 edge_id，或按 source+target 删除两者之间的所有连线。",
        "inputSchema": _schema({"canvas": CANVAS_PROP, "edge_id": S, "source": S, "target": S}, ["canvas"]),
    },
    {
        "name": "group_nodes",
        "description": ("把一组节点框进分组。不传 x/y/w/h 时按节点外接框自动留边距计算；"
                        "标题默认 core.groupGeneric（自动翻译），也可传自定义文字；tag 可选分组标签。节点会从其他分组移入新组。"),
        "inputSchema": _schema({
            "canvas": CANVAS_PROP, "node_ids": A_STR, "title": S,
            "x": N, "y": N, "w": N, "h": N, "tag": S,
        }, ["canvas", "node_ids"]),
    },
    {
        "name": "remove_group",
        "description": "移除分组框（组内节点保留）。",
        "inputSchema": _schema({"canvas": CANVAS_PROP, "group_id": S}, ["canvas", "group_id"]),
    },
    {
        "name": "set_viewport",
        "description": "设置画布视口平移 x/y 与缩放 zoom（0.1-10）。",
        "inputSchema": _schema({"canvas": CANVAS_PROP, "x": N, "y": N, "zoom": N}, ["canvas"]),
    },
    {
        "name": "arrange_canvas",
        "description": ("按类型分区（图像/视频/音频/文本/素材/报告/LoRA）+ 固定间距网格重排画布全部节点，"
                        "同一行高度取最高节点，彻底消除重叠，并重算分组框。cols 可选（默认 5）。"
                        "add_node 在未指定 x/y 时已自动重排；此工具用于整理已有画布。"),
        "inputSchema": _schema({"canvas": CANVAS_PROP, "cols": {"type": "integer"}}, ["canvas"]),
    },
    {
        "name": "list_assets",
        "description": "列出实例 input/ 与 output/ 里的媒体资产（可按 kind 或文件名子串过滤，limit 默认 100，最大 600）。",
        "inputSchema": _schema({
            "kind": {"type": "string", "enum": ["image", "video", "audio", "text"]},
            "query": S, "limit": {"type": "integer"},
        }),
    },
    {
        "name": "upload_asset",
        "description": "把本机文件上传到 ComfyUI input 目录，返回素材对象（可给 add_node 的 asset 使用）。path 必须是本机可读的绝对路径。",
        "inputSchema": _schema({"path": S}, ["path"]),
    },
    {
        "name": "import_asset",
        "description": "把画布素材（可能是 output 结果）复制/引用到 input 根，返回可用作工作流输入的素材对象。",
        "inputSchema": _schema({"filename": S, "subfolder": S, "type": S}, ["filename"]),
    },
    {
        "name": "video_process",
        "description": ("调用画布视频工具（FFmpeg）。action：extractAudio/crop/speed/reverse/rotate/trim/frame/"
                        "detectScenes/splitExport。options 透传参数：crop→{x,y,w,h}；speed→{speed 0.1-4}；"
                        "rotate→{mode: flipX|flipY|90|180|270}；trim→{start,end}；frame→{frame: first|last|current, time?}；"
                        "extractAudio→{}；detectScenes→{threshold 0.05-1}；splitExport→{segments:[{start,end}]}。"
                        "返回 {files:[{filename,subfolder,type,kind,url,...}]}。"),
        "inputSchema": _schema({
            "filename": S, "subfolder": S, "type": S,
            "action": {"type": "string", "enum": ["extractAudio", "crop", "speed", "reverse", "rotate",
                                                   "trim", "frame", "detectScenes", "splitExport"]},
            "options": {"type": "object", "description": "动作参数，见描述"},
        }, ["filename", "action"]),
    },
    {
        "name": "audio_process",
        "description": ("调用画布音频工具。action=clip → options {segments:[{start,end}]}（1-64 段）；"
                        "action=speed → options {speed 0.1-4}。返回 {files:[...]}。"),
        "inputSchema": _schema({
            "filename": S, "subfolder": S, "type": S,
            "action": {"type": "string", "enum": ["clip", "speed"]},
            "options": {"type": "object"},
        }, ["filename", "action"]),
    },
    {
        "name": "list_loras",
        "description": "列出画布可用的 LoRA（可传 query 过滤）。",
        "inputSchema": _schema({"query": S}),
    },
    {
        "name": "translate_text",
        "description": "用内置翻译模型翻译文本（lang 默认 English；model/device 可选）。",
        "inputSchema": _schema({"text": S, "lang": S, "model": S, "device": S}, ["text"]),
    },
    {
        "name": "translate_models",
        "description": "列出可用的内置翻译模型与目录。",
        "inputSchema": _schema({}),
    },
    {
        "name": "canvas_generate",
        "description": ("触发生成：让打开的浏览器画布页运行指定节点（全部 10 类 studio 生成器，含放大/扩展/去背景/插帧/视频延长；素材节点须已绑定素材）。"
                        "默认阻塞等待到全部跑完或 timeout_s（默认 300 秒）。返回 started/not_started/skipped 与最终节点状态"
                        "（status/result/error）。生成成功后节点的 result 就是产物对象 {kind, filename, subfolder, type, url}，"
                        "url 可直接 HTTP GET 下载，filename/subfolder/type 可传给 import_asset 复用（详见 INSTRUCTIONS 第 6 步）。"
                        "需要浏览器打开 ComfyUI 且画布页在线（先 canvas_health 或 open_canvas）。"
                        "生成前请确保节点 prompt 等必填内容已设置（与画布校验一致）。"),
        "inputSchema": _schema({
            "node_ids": A_STR,
            "wait": {"type": "boolean", "description": "false 时入队后立即返回；默认 true 等待完成"},
            "timeout_s": {"type": "number", "description": "等待上限（秒），默认 300"},
        }, ["node_ids"]),
    },
    {
        "name": "canvas_cancel",
        "description": "取消正在生成/排队的画布节点。",
        "inputSchema": _schema({"node_ids": A_STR}, ["node_ids"]),
    },
    {
        "name": "canvas_live_state",
        "description": ("读取打开页面中画布节点的实时状态（status/error/进度/结果/资产），不传 node_ids 则返回全部节点。"
                        "返回顶层 saved/dirty 表示画布是否已落盘/是否有未保存改动；每个节点有 studio 子对象"
                        "（studioKind/studioModel/studioSize/studioRatio/studioSeconds/studioRefImageSize/promptLength/refCount），"
                        "可用来自动校验参数是否写对，无需读磁盘或抓界面；prompt 只给长度。"
                        "已完成的节点 result 字段就是产物对象 {kind, name, filename, subfolder, type, url}——"
                        "取生成内容从这里读：url 可直接 HTTP GET 下载，filename/subfolder/type 可传给 import_asset 复用。"
                        "文本类产物没有 url，内容在 text 字段（最多 2000 字）。"),
        "inputSchema": _schema({"node_ids": A_STR}),
    },
    {
        "name": "open_canvas",
        "description": ("让浏览器页打开并切换到指定画布（从磁盘重载），enter 默认 true 同时进入画布视图。"
                        "需要页面在线；返回实际激活状态与节点数。"),
        "inputSchema": _schema({"canvas": CANVAS_PROP, "enter": B}, ["canvas"]),
    },
    {
        "name": "save_open_canvas",
        "description": "让浏览器页把当前正在编辑的画布静默保存到磁盘（agent 修改前会用同一机制防止丢编辑）。",
        "inputSchema": _schema({"canvas": S}),
    },
    {
        "name": "enhance_prompt",
        "description": ("在浏览器画布页运行提示词增强（reader 图只在画布内，故走桥接）。"
                        "【推荐】只传 node_id：页面从该节点读取 prompt/seed，并用与画布『增强』按钮"
                        "完全相同的逻辑现算 target（图/视频/音频/扩展各按其模型、尺寸、参考图），"
                        "无需手工拼 target，也不会因形状不对失败。"
                        "返回增强文本，默认写回节点 prompt 字段，于是『写提示词→增强→生成』每一步实时可见；"
                        "write=false 则只返回文本、不写回（试运行）。"
                        "也可只传 prompt（+可选 target：{image:true}/{audio:true,seconds:n}/{extend:true,file:'...'}）"
                        "走直接增强。node_id 与 prompt 至少给一个；需要画布页在线。"),
        "inputSchema": _schema({
            "node_id": {**NODE_ID_PROP, "description": "要增强的画布节点 id；给定时 prompt/seed/target 自动从节点取，推荐只传此项"},
            "prompt": {"type": "string", "description": "直接增强的文本；给了 node_id 时可省略（自动读节点 prompt）"},
            "seed": {"type": "number", "description": "随机种子；给了 node_id 时可省略（自动读节点 seed）"},
            "field": {"type": "string", "description": "写回的节点字段名，默认 prompt"},
            "write": {"type": "boolean", "description": "false=只返回增强文本不写回节点，默认 true"},
            "target": {"type": "object", "description": "显式增强目标 image/audio/extend；通常不需要，给 node_id 时会自动计算"},
        }),
    },
]

INSTRUCTIONS = (
    "CatNodes 无限画布 MCP。典型流程：\n"
    "1) canvas_health 确认实例与画布页面桥接状态；list_canvases / get_canvas 查看现有画布与节点。\n"
    "2) 用 add_node / update_node / connect_nodes / group_nodes / remove_node 搭建画布；"
    "每次修改都会写盘，若浏览器正打开同名画布会逐项增量应用到实时画布（browser_applied + steps），"
    "你能看到节点、连线、参数、提示词一步步出现，而不是整页重载。没有页面在线时只写盘，下次打开生效。\n"
    "3) 提示词增强：优先只传 node_id 给 enhance_prompt —— 页面会从该节点读 prompt/seed，"
    "并用与画布『增强』按钮完全相同的逻辑现算 target（无需手工拼 target），增强文本默认写回节点，"
    "这样「写提示词→增强→生成」全程可见；write=false 只返回文本不写回。\n"
    "4) 生成：确保浏览器已打开 ComfyUI 并进入无限画布（必要时调用 open_canvas），"
    "调 canvas_generate 运行目标生成器节点；采样进度与进度条在画布节点上实时显示，"
    "返回结果里的 result 即生成的资产。\n"
    "5) 媒体处理、素材上传/导入、翻译、LoRA 列表分别用对应工具。\n"
    "6) 取生成内容：canvas_generate 的返回、以及 canvas_live_state 中已完成节点的 result 字段，"
    "是一个产物对象 {kind, name, filename, subfolder, type, url}。取文件有两种方式："
    "A) 用 url 直接 HTTP GET 下载（url 已拼好 ComfyUI 地址，可直接请求；图像/视频/音频都适用）；"
    "B) 把 filename、subfolder、type 三个字段原样传给 import_asset，导入为素材供下一次生成复用。"
    "产物在磁盘上的落点为 <ComfyUI根>/output/<subfolder>/<filename>（本画布的 subfolder 通常为 infcanvas，"
    "文件名形如 模型名_功能后缀_日期_00001_.png/mp4）；若 agent 与 MCP 同机且需要绝对路径，可据此自行拼接，"
    "否则一律用 A) 的 url 下载最稳妥。文本类结果没有 url，内容在 text 字段。\n"
    "注意：增强、生成、实时可见都依赖浏览器画布页在线，页面关闭时相关工具会提示未连接。"
)


# --------------------------------------------------------------------------
# MCP plumbing
# --------------------------------------------------------------------------
def _tool_result(data, is_error=False):
    text = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False, indent=2)
    return {"content": [{"type": "text", "text": text}], "isError": bool(is_error)}


def _call_tool(name, args):
    handler = HANDLERS.get(name)
    if handler is None:
        return None
    if not isinstance(args, dict):
        args = {}
    _ensure_user()
    try:
        out = handler(args)
    except ToolError as exc:
        return _tool_result({"ok": False, "error": str(exc)}, True)
    except Exception as exc:  # noqa: BLE001 - report unexpected errors to the agent
        _log("tool crashed:", name, repr(exc))
        return _tool_result({"ok": False, "error": "%s: %s" % (type(exc).__name__, exc)}, True)
    return _tool_result(out if out is not None else {"ok": True})


def _handle_message(msg):
    if not isinstance(msg, dict):
        return None
    mid = msg.get("id")
    method = msg.get("method")
    if method == "notifications/initialized" or (mid is None and str(method or "").startswith("notifications/")):
        return None
    if method == "initialize":
        params = msg.get("params") if isinstance(msg.get("params"), dict) else {}
        version = params.get("protocolVersion") if params.get("protocolVersion") in (
            "2024-11-05", "2025-03-26", "2025-06-18") else PROTOCOL_VERSION
        return {
            "jsonrpc": "2.0", "id": mid,
            "result": {
                "protocolVersion": version,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                "instructions": INSTRUCTIONS,
            },
        }
    if method == "ping":
        return {"jsonrpc": "2.0", "id": mid, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}
    if method == "tools/call":
        params = msg.get("params") if isinstance(msg.get("params"), dict) else {}
        name = params.get("name")
        if name not in HANDLERS:
            return {"jsonrpc": "2.0", "id": mid,
                    "error": {"code": -32602, "message": "Unknown tool: %s" % name}}
        result = _call_tool(name, params.get("arguments"))
        return {"jsonrpc": "2.0", "id": mid, "result": result}
    if mid is None:
        return None
    return {"jsonrpc": "2.0", "id": mid,
            "error": {"code": -32601, "message": "Method not found: %s" % method}}


def _send(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def main(argv=None):
    global _BASE, _USER, _USER_EXPLICIT
    parser = argparse.ArgumentParser(description="CatNodes Canvas MCP server (stdio)")
    parser.add_argument("--url", default=os.environ.get("CATNODES_URL") or os.environ.get("COMFYUI_URL"),
                        help="ComfyUI origin; omitted = auto-detect a local ComfyUI port")
    parser.add_argument("--user", default=os.environ.get("CATNODES_USER") or "",
                        help="ComfyUI account uid for canvas storage; omitted = follow the active canvas page")
    args = parser.parse_args(argv)
    # Explicit --url / env wins; otherwise probe common local ports.
    _BASE = args.url.rstrip("/") if args.url else _detect_base()
    if args.user.strip():
        _USER = args.user.strip()
        _USER_EXPLICIT = True
        _log("canvas account pinned via --user:", _USER)
    for stream in (sys.stdin, sys.stdout):
        try:
            stream.reconfigure(encoding="utf-8")
        except Exception:
            pass
    _log("serving", _BASE)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except Exception:
            _log("bad json line ignored")
            continue
        try:
            response = _handle_message(msg)
        except Exception as exc:  # noqa: BLE001 - keep the stdio loop alive
            mid = msg.get("id") if isinstance(msg, dict) else None
            response = {"jsonrpc": "2.0", "id": mid,
                        "error": {"code": -32603, "message": "Internal error: %s" % exc}}
        if response is not None:
            _send(response)


if __name__ == "__main__":
    main()
