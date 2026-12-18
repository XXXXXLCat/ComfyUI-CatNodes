# -*- coding: utf-8 -*-
"""Node Control 🐈‍⬛ — pass-through shell for the node switching panel.

Shares the panel engine with Group Control but targets individual canvas nodes.
Notes, reroutes, primitives and the control node itself are excluded in the
front end. All panel settings (keyword / colour filter / sort / mode / close
flavour) live in the node's advanced inputs behind the ⋮ show-advanced toggle.
Backend execution only relays the optional signal.
"""

from comfy_api.latest import io

SORTS = ["name", "position", "state", "color"]
MODES = ["free", "always_one", "at_most_one", "at_least_one"]
# The canvas colour menu (LGraphCanvas.node_colors) presets; the front end maps
# each name to the colour/background/group hexes that preset paints. "any" is
# the no-filter choice; it stays a plain Combo so every front end draws it as a
# normal dropdown.
COLORS = ["any", "red", "brown", "green", "blue", "pale_blue", "cyan", "purple", "yellow", "black"]


class CatNodeControl(io.ComfyNode):
    """One panel to open or close individual canvas nodes at once."""

    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="🐈‍⬛CatNodeControl",
            display_name="Node Control 🐈‍⬛",
            category="🐈‍⬛CatNodes/node",
            description=(
                "Open or close individual canvas nodes from one panel. Filter by colour "
                "(uncoloured nodes inherit their group's colour) and by name/type "
                "keywords; order by name or position; choose how toggles interact. "
                "Closing a node bypasses or mutes it. All settings live in the advanced "
                "inputs (the node's ⋮ show-advanced toggle). The signal input is a "
                "pass-through; all switching happens in the front end."
            ),
            inputs=[
                io.AnyType.Input(
                    "signal",
                    optional=True,
                    display_name="signal",
                    tooltip="Optional pass-through value; not involved in node switching.",
                ),
                io.String.Input(
                    "keyword",
                    default="",
                    placeholder="KSampler; sampling; LORA",
                    advanced=True,
                    tooltip="Name / type keywords, semicolon separated, any match shows the node. Empty hides every row.",
                ),
                io.Combo.Input(
                    "colors",
                    options=COLORS,
                    default="any",
                    advanced=True,
                    tooltip="Colour filter: one of the canvas colour-menu presets (red/brown/green/blue/pale_blue/cyan/purple/yellow/black), or any to show every colour. Uncoloured nodes inherit their group colour.",
                ),
                io.Combo.Input(
                    "sort",
                    options=SORTS,
                    default="name",
                    advanced=True,
                    tooltip="Row order: by name, canvas position, open state, or colour.",
                ),
                io.Boolean.Input(
                    "sort_reverse",
                    default=False,
                    advanced=True,
                    tooltip="Reverse the chosen order.",
                ),
                io.Combo.Input(
                    "mode",
                    options=MODES,
                    default="free",
                    advanced=True,
                    tooltip="How toggles interact: free, always exactly one on, at most one on, or at least one on.",
                ),
                io.Combo.Input(
                    "close",
                    options=["bypass", "mute"],
                    default="bypass",
                    advanced=True,
                    tooltip="What closing a node does: bypass or mute.",
                ),
            ],
            outputs=[io.AnyType.Output(display_name="signal")],
        )

    @classmethod
    def execute(cls, signal=None, **kwargs):
        return io.NodeOutput(signal)
