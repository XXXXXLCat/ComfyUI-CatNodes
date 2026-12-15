# -*- coding: utf-8 -*-
"""Reclaim RAM 🐈‍⬛ — single switch for the full physical-RAM cleanup pass."""

import time

from comfy_api.latest import io

from ..resources import reclaim_ram


class CatRAMReclaim(io.ComfyNode):
    """Run the complete RAM reclamation sequence when the switch is on.

    One boolean controls everything: file-cache reset, accessible process
    working-set trimming, ComfyUI's own working-set shrink, and three passes
    with a one-second gap. No granular controls are exposed in the UI. The
    node re-runs on every queue so the cleanup is never skipped by caching.
    """

    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="🐈‍⬛CatRAMReclaim",
            display_name="Reclaim RAM 🐈‍⬛",
            category="🐈‍⬛CatNodes/Memory",
            description=(
                "Extreme RAM cleanup: reset the system file cache, trim accessible "
                "process working sets, shrink ComfyUI's own working set, and repeat "
                "for three passes. The single switch is on by default. Trimming "
                "other processes can briefly slow the whole system and needs "
                "elevated privileges for some processes. The node re-runs on every "
                "queue so cleanup is never skipped by caching. An optional input is "
                "passed through unchanged; details are written to the ComfyUI log."
            ),
            is_output_node=True,
            not_idempotent=True,
            inputs=[
                io.Boolean.Input(
                    "extreme_cleanup",
                    default=True,
                    optional=True,
                    display_name="Extreme RAM cleanup",
                    tooltip=(
                        "On (default): full cleanup, three passes. Off: no cleanup; "
                        "the optional input is passed through unchanged."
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
        # Cleanup is a side effect and must never be skipped by caching.
        return time.monotonic()

    @classmethod
    def execute(cls, extreme_cleanup=True, anything=None, **kwargs):
        if not extreme_cleanup:
            print("[CatNodes] RAM cleanup off — pass-through only")
            return io.NodeOutput(anything)
        try:
            before, after, skipped = reclaim_ram()
            if before and after:
                freed = round(before["used_gb"] - after["used_gb"], 1)
                print(
                    f"[CatNodes] RAM extreme cleanup — "
                    f"[{before['percent']}% -> {after['percent']}%, "
                    f"~{freed:.1f} GB freed, {skipped} process(es) skipped]"
                )
            else:
                print(f"[CatNodes] RAM extreme cleanup finished — {skipped} skipped")
        except Exception as exc:
            print(f"[CatNodes] RAM cleanup failed: {exc}")
        return io.NodeOutput(anything)
