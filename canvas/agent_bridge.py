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

Dispatch is targeted, not first-come-first-served: each page reports its
account uid, open canvas, active state and the commands it can handle. A
command may pin a canvas name (and optionally a client id); only a matching
page picks it up. A page that cannot handle a command returns `unknown_command`
and the server re-queues it for another page instead of failing the caller.

A page that does not report its command list runs an older script and is
marked `stale`. While any modern page is polling, stale pages claim nothing —
otherwise a leftover tab could swallow `state` (returning an incomplete
snapshot) or even `save_active` (writing an outdated doc back to disk).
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
COMMAND_TTL_S = 90.0    # fallback lifetime for a command with no explicit ttl
MAX_PENDING = 32
# A page that does not report a command list is an older build: it can run the
# baseline commands but NOT the newer apply_doc / enhance. This keeps a stale
# tab from swallowing commands it cannot execute.
LEGACY_COMMANDS = frozenset({
    "ping", "state", "run", "cancel", "save_active", "open", "refresh",
})
# Commands an idle page (no canvas open / not in canvas mode) may still serve.
# `ping` is a health probe that must reach every tab; `open` is precisely the
# command that brings an idle tab into a canvas. Everything else touches the
# live doc and must not be claimed by a page with no active canvas — otherwise
# `state` answers with an empty snapshot and write commands fail with
# "no active canvas doc".
NO_CANVAS_COMMANDS = frozenset({"ping", "open"})

_clients: dict[str, dict[str, Any]] = {}
_pending: list[dict[str, Any]] = []       # queued, not yet picked
_inflight: dict[str, dict[str, Any]] = {}  # picked, outcome not yet reported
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
                   if now - float(item.get("created") or 0) <= float(item.get("ttl") or COMMAND_TTL_S)]
    for key in [key for key, item in _inflight.items()
                if now - float(item.get("picked_at") or 0) > float(item.get("ttl") or COMMAND_TTL_S)]:
        _inflight.pop(key, None)


def _is_stale(meta: dict[str, Any]) -> bool:
    """A page with no reported command list is running an older script.

    Such pages only know the LEGACY baseline. They are kept as a fallback for
    the case where nothing modern is connected, but must never compete with a
    newer page for commands.
    """
    reported = meta.get("commands")
    return not (isinstance(reported, list) and bool(reported))


def _client_status(now: float) -> list[dict[str, Any]]:
    return [{
        "client_id": cid,
        "age_ms": int(max(0.0, now - float(meta.get("last_seen") or 0)) * 1000),
        "ready": bool(meta.get("ready")),
        "active": bool(meta.get("active")),
        "canvas": str(meta.get("canvas") or ""),
        "nodes": int(meta.get("nodes") or 0),
        "user": str(meta.get("user") or ""),
        "commands": sorted(str(c) for c in (meta.get("commands") or [])),
        "stale": _is_stale(meta),
    } for cid, meta in _clients.items()]


def _commands_for(meta: dict[str, Any]) -> set[str]:
    """Commands a page can run. No reported list => legacy page baseline."""
    reported = meta.get("commands")
    if isinstance(reported, list) and reported:
        return {str(c) for c in reported}
    return set(LEGACY_COMMANDS)


def _claimable(item: dict[str, Any], cid: str, meta: dict[str, Any]) -> bool:
    """Can this page take this command? Target canvas/client + capability + live doc."""
    if cid in (item.get("rejected_by") or []):
        return False
    target_client = str(item.get("target_client_id") or "")
    if target_client and target_client != cid:
        return False
    target_canvas = str(item.get("target_canvas") or "")
    if target_canvas and target_canvas != str(meta.get("canvas") or ""):
        return False
    command = str(item.get("command") or "")
    if command not in _commands_for(meta):
        return False
    # Doc-bound commands need a page that is actually in canvas mode with a
    # canvas open. An idle tab (canvas empty) or a page that left canvas mode
    # (active false) would answer `state` with empty nodes, or fail the write
    # commands with "no active canvas doc". ping/open are exempt.
    if command not in NO_CANVAS_COMMANDS:
        if not meta.get("active") or not str(meta.get("canvas") or "").strip():
            return False
    return True


async def poll(request: web.Request) -> web.Response:
    """Page side: long-poll for the next command this page can handle."""
    payload = await _json(request)
    cid = str(payload.get("client_id") or "canvas")[:64] or "canvas"
    meta = _clients.setdefault(cid, {})
    try:
        nodes = int(payload.get("nodes") or 0)
    except (TypeError, ValueError):
        nodes = 0
    commands = payload.get("commands")
    meta.update(ready=bool(payload.get("ready")), active=bool(payload.get("active")),
                canvas=str(payload.get("canvas") or "")[:120], nodes=nodes,
                user=str(payload.get("user") or "")[:120],
                commands=commands if isinstance(commands, list) else None)
    deadline = time.monotonic() + POLL_HOLD_S
    while True:
        now = time.time()
        meta["last_seen"] = now
        _prune(now)
        # A stale page is a fallback only. While any modern page is polling it
        # claims nothing — not even `state` (its snapshot lacks the newer
        # fields) and definitely not `save_active` (it could write an outdated
        # doc back to disk).
        has_modern = any(not _is_stale(other) for other in _clients.values())
        candidates = [] if (_is_stale(meta) and has_modern) else [
            (i, item) for i, item in enumerate(_pending)
            if _claimable(item, cid, meta)
        ]
        if candidates:
            # Prefer commands pinned to this exact canvas, then an active page.
            candidates.sort(key=lambda pair: (
                0 if str(pair[1].get("target_canvas") or "") == str(meta.get("canvas") or "") else 1,
                0 if meta.get("active") else 1,
            ))
            idx, cmd = candidates[0]
            _pending.pop(idx)
            cmd["picked_at"] = now
            cmd["picked_by"] = cid
            _inflight[str(cmd["id"])] = cmd
            out = {k: v for k, v in cmd.items()
                   if k not in ("rejected_by", "ttl", "picked_at", "picked_by")}
            return web.json_response(out)
        if time.monotonic() >= deadline:
            return web.json_response({"id": None})
        await asyncio.sleep(0.12)


async def result(request: web.Request) -> web.Response:
    """Page side: deliver the outcome, or hand an unhandled command back."""
    payload = await _json(request)
    cmd_id = str(payload.get("id") or "")
    item = _inflight.pop(cmd_id, None)
    fut = _waiters.get(cmd_id)
    if payload.get("unknown_command") and item is not None:
        # The page polled a command it cannot run. Re-queue for another page
        # instead of reporting a misleading failure to the agent.
        rejects = item.setdefault("rejected_by", [])
        who = str(item.get("picked_by") or "")
        if who and who not in rejects:
            rejects.append(who)
        item.pop("picked_by", None)
        item.pop("picked_at", None)
        _pending.append(item)
        return web.json_response({"ok": True, "delivered": False, "requeued": True})
    delivered = False
    if fut is not None and not fut.done():
        fut.set_result({
            "ok": bool(payload.get("ok")),
            "result": payload.get("result"),
            "error": str(payload.get("error") or ""),
            "client_id": str((item or {}).get("picked_by") or ""),
        })
        delivered = True
    return web.json_response({"ok": True, "delivered": delivered})


async def command(request: web.Request) -> web.Response:
    """Agent side: queue one command for a matching page and wait for it."""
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
    # A canvas name may be passed explicitly or inferred from the common
    # payload fields the MCP tools already send (name / canvas). `open` is the
    # exception: its name/canvas args are the canvas TO OPEN, not the current
    # canvas of the page that should handle it. Pinning the command to that
    # name leaves it unclaimable whenever the target canvas is not already
    # showing (e.g. the page is on a blank/unsaved canvas), so `open` is never
    # canvas-pinned; use target_client_id to choose a specific page.
    if name == "open":
        target_canvas = ""
    else:
        target_canvas = str(payload.get("target_canvas")
                            or args.get("name") or args.get("canvas") or "").strip()
    target_client = str(payload.get("target_client_id") or "").strip()
    item = {
        "id": cmd_id, "command": name, "payload": args, "created": time.time(),
        # Command lives at least as long as the caller waits, plus one poll
        # hold and a small margin — no more silent 90s expiry for long jobs.
        "ttl": timeout_s + POLL_HOLD_S + 10.0,
        "target_canvas": target_canvas, "target_client_id": target_client,
        "rejected_by": [],
    }
    _pending.append(item)
    _waiters[cmd_id] = fut
    try:
        out = await asyncio.wait_for(fut, timeout=timeout_s)
    except asyncio.TimeoutError:
        connected = any(time.time() - float(m.get("last_seen") or 0) <= CLIENT_TTL_S
                        for m in _clients.values())
        detail = ("没有网页在轮询画布桥：请在浏览器打开 ComfyUI 并进入无限画布"
                  if not connected else
                  "没有匹配的画布页在 %d 秒内完成命令（页面可能已切到后台、正忙，或打开的画布不匹配）" % int(timeout_s))
        return web.json_response(
            {"ok": False, "error": "timeout", "detail": detail}, status=504)
    finally:
        _waiters.pop(cmd_id, None)
        _inflight.pop(cmd_id, None)
        try:
            _pending.remove(item)
        except ValueError:
            pass
    return web.json_response({
        "ok": bool(out.get("ok")),
        "id": cmd_id,
        "result": out.get("result"),
        "error": str(out.get("error") or ""),
        "client_id": str(out.get("client_id") or ""),
    })


async def status(request: web.Request) -> web.Response:
    """Agent side: which canvas pages are polling, and what can they run?"""
    now = time.time()
    _prune(now)
    clients = _client_status(now)
    return web.json_response({
        "ok": True,
        "bridge_connected": bool(clients),
        "clients": clients,
        "queued": len(_pending),
        "stale_clients": sum(1 for c in clients if c.get("stale")),
    })
