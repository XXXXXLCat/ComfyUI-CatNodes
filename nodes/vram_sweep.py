# -*- coding: utf-8 -*-
"""Sweep VRAM 🐈‍⬛ — one switch for the full ComfyUI-core release sequence."""

import gc
import time

import comfy.model_management
import torch
from comfy_api.latest import io

try:
    from server import PromptServer
except Exception:  # pragma: no cover - only when imported outside ComfyUI
    PromptServer = None


class CatVRAMSweep(io.ComfyNode):
    """Release VRAM through ComfyUI's own core path.

    The single switch runs the full sequence: unload every loaded model,
    collect garbage, soft-empty the cache, and flag the prompt queue to free
    memory after the current prompt. Turning it off makes the node a plain
    pass-through. The node re-runs on every queue submission.
    """

    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="🐈‍⬛CatVRAMSweep",
            display_name="Clear VRAM 🐈‍⬛",
            category="🐈‍⬛CatNodes/Memory",
            description=(
                "Extreme VRAM release: unload all loaded models, run garbage "
                "collection, soft-empty the cache, and set ComfyUI's free-memory "
                "queue flag. The single switch is on by default. The node re-runs "
                "on every queue so release is never skipped by caching. An optional "
                "input is passed through unchanged; release details are written to "
                "the ComfyUI log."
            ),
            is_output_node=True,
            not_idempotent=True,
            inputs=[
                io.Boolean.Input(
                    "extreme_release",
                    default=True,
                    optional=True,
                    display_name="Extreme VRAM release",
                    tooltip=(
                        "On (default): unload models, collect garbage, soft-empty "
                        "the cache and flag the queue to free memory. Off: no "
                        "release; the optional input is passed through unchanged."
                    ),
                ),
                io.AnyType.Input(
                    "anything",
                    optional=True,
                    tooltip=(
                        "Optional pass-through. Any value wired here is returned "
                        "unchanged, so the node can sit inside an execution chain."
                    ),
                ),
            ],
            outputs=[
                io.AnyType.Output(display_name="anything"),
            ],
        )

    @classmethod
    def fingerprint_inputs(cls, **kwargs):
        # Releasing VRAM is a side effect; a unique fingerprint forces the node
        # to run on every queue submission, even for an identical prompt.
        return time.monotonic()

    @classmethod
    def execute(cls, extreme_release=True, anything=None, **kwargs):
        if not extreme_release:
            print("[CatNodes] VRAM release off — pass-through only")
            return io.NodeOutput(anything)
        try:
            before = torch.cuda.memory_allocated() if torch.cuda.is_available() else None
            comfy.model_management.unload_all_models()
            gc.collect()
            comfy.model_management.soft_empty_cache()
            server = getattr(PromptServer, "instance", None) if PromptServer else None
            if server is not None:
                server.prompt_queue.set_flag("free_memory", True)
            after = torch.cuda.memory_allocated() if torch.cuda.is_available() else None
            if before is not None and after is not None:
                freed = (before - after) / (1024 ** 3)
                print(f"[CatNodes] VRAM extreme release: ~{freed:.1f} GB")
            else:
                print("[CatNodes] VRAM extreme release finished via ComfyUI core")
        except Exception as exc:
            print(f"[CatNodes] VRAM release failed: {exc}")
        return io.NodeOutput(anything)
