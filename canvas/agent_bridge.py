# -*- coding: utf-8 -*-
"""Canvas command bridge: let an external MCP agent drive the open canvas page.

Studio graphs, prompt compilation and queueing only exist inside the browser
canvas page, so the Python side cannot run a canvas node on its own. This
module keeps a tiny in-memory command queue on the ComfyUI server:

    MCP  --POST /api/infcanvas/agent/command-->  queue + wait for the result
    page --POST /api/infcanvas/agent/poll----->  long-poll, take next command
    page --POST /api/infcanvas/agent/result--->  resolve the waiting request

Nothing is persisted: when no canvas page is polling, a command times out with
an explanatory error instead of queueing work for later.
"""

from __future__ import annotations

import asyncio
import itertools
import time
import uuid
from typing import Any

from aiohttp import web

POLL_HOLD_S = 25.0      # long-poll hold while the queue stays empty
CLIENT_TTL_S = 15.0     # a page counts as connected while seen within this gap
COMMAND_TTL_S = 90.0    # unclaimed commands expire after this long
MAX_PENDING = 32

_clients: dict[str, dict[str, Any]] = {}
_pending: list[dict[str, Any]] = []
_waiters: dict[str, asyncio.Future] = {}
_ids = itertools.count(1)


async def _json(request: web.Request) -> dict:
    try:
        payload = await request.json()
    except Exception:
        return {}
    return payload if isinstance(payload, dict) else {}


def _prune(now: float | None = None) -> None:
    now = time.time() if now is None else now
    for cid in [cid for cid, meta in _clients.items()
                if now - float(meta.get("last_seen") or 0) > CLIENT_TTL_S]:
        _clients.pop(cid, None)
    _pending[:] = [item for item in _pending
                   if now - float(item.get("created") or 0) <= COMMAND_TTL_S]


def _client_status(now: float) -> list[dict[str, Any]]:
    return [{
        "client_id": cid,
        "age_ms": int(max(0.0, now - float(meta.get("last_seen") or 0)) * 1000),
        "ready": bool(meta.get("ready")),
        "active": bool(meta.get("active")),
        "canvas": str(meta.get("canvas") or ""),
        "nodes": int(meta.get("nodes") or 0),
    } for cid, meta in _clients.items()]


async def poll(request: web.Request) -> web.Response:
    """Page side: long-poll for the next queued command."""
    payload = await _json(request)
    cid = str(payload.get("client_id") or "canvas")[:64] or "canvas"
    meta = _clients.setdefault(cid, {})
    try:
        nodes = int(payload.get("nodes") or 0)
    except (TypeError, ValueError):
        nodes = 0
    meta.update(ready=bool(payload.get("ready")), active=bool(payload.get("active")),
                canvas=str(payload.get("canvas") or "")[:120], nodes=nodes)
    deadline = time.monotonic() + POLL_HOLD_S
    while True:
        now = time.time()
        meta["last_seen"] = now
        _prune(now)
        if _pending:
            cmd = _pending.pop(0)
            cmd["picked_at"] = now
            return web.json_response(cmd)
        if time.monotonic() >= deadline:
            return web.json_response({"id": None})
        await asyncio.sleep(0.12)


async def result(request: web.Request) -> web.Response:
    """Page side: deliver the outcome for a picked command."""
    payload = await _json(request)
    cmd_id = str(payload.get("id") or "")
    fut = _waiters.get(cmd_id)
    delivered = False
    if fut is not None and not fut.done():
        fut.set_result({
            "ok": bool(payload.get("ok")),
            "result": payload.get("result"),
            "error": str(payload.get("error") or ""),
        })
        delivered = True
    return web.json_response({"ok": True, "delivered": delivered})


async def command(request: web.Request) -> web.Response:
    """Agent side: queue one command and wait for the canvas page to run it."""
    payload = await _json(request)
    name = str(payload.get("command") or "").strip()
    if not name:
        return web.json_response({"ok": False, "error": "command is required"}, status=400)
    args = payload.get("payload") if isinstance(payload.get("payload"), dict) else {}
    try:
        timeout_s = float(payload.get("timeout_s") or 120)
    except (TypeError, ValueError):
        timeout_s = 120.0
    timeout_s = max(1.0, min(600.0, timeout_s))
    _prune()
    if len(_pending) >= MAX_PENDING:
        return web.json_response(
            {"ok": False, "error": "too many queued commands"}, status=429)
    cmd_id = "cmd_%d_%s" % (next(_ids), uuid.uuid4().hex[:8])
    loop = asyncio.get_running_loop()
    fut: asyncio.Future = loop.create_future()
    item = {"id": cmd_id, "command": name, "payload": args, "created": time.time()}
    _pending.append(item)
    _waiters[cmd_id] = fut
    try:
        out = await asyncio.wait_for(fut, timeout=timeout_s)
    except asyncio.TimeoutError:
        connected = any(time.time() - float(m.get("last_seen") or 0) <= CLIENT_TTL_S
                        for m in _clients.values())
        detail = ("没有网页在轮询画布桥：请在浏览器打开 ComfyUI 并进入无限画布"
                  if not connected else
                  "画布页没有在 %d 秒内完成命令（页面可能已切到后台或正忙）" % int(timeout_s))
        return web.json_response(
            {"ok": False, "error": "timeout", "detail": detail}, status=504)
    finally:
        _waiters.pop(cmd_id, None)
        try:
            _pending.remove(item)
        except ValueError:
            pass
    return web.json_response({
        "ok": bool(out.get("ok")),
        "id": cmd_id,
        "result": out.get("result"),
        "error": str(out.get("error") or ""),
    })


async def status(request: web.Request) -> web.Response:
    """Agent side: is a canvas page currently polling?"""
    now = time.time()
    _prune(now)
    clients = _client_status(now)
    return web.json_response({
        "ok": True,
        "bridge_connected": bool(clients),
        "clients": clients,
        "queued": len(_pending),
    })
