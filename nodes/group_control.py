# -*- coding: utf-8 -*-
"""Group Control 🐈‍⬛ — pass-through shell for the group switching panel.

The companion front-end script lists canvas groups and toggles their members
between run / bypass / mute. All panel settings (keyword / colour filter /
sort / mode / close flavour) live in the node's advanced inputs — the widgets
behind the "show advanced" (⋮) toggle — so they travel with the workflow and
are edited in place instead of a dialog. Backend execution only relays the
optional signal so the node can sit inside a data chain without changing it.
"""

from comfy_api.latest import io

SORTS = ["name", "position", "state", "color"]
MODES = ["free", "always_one", "at_most_one", "at_least_one"]
# The canvas colour menu (LGraphCanvas.node_colors) presets; the front end maps
# each name to the colour/background/group hexes that preset paints. "any" is
# the no-filter choice; it stays a plain Combo so every front end draws it as a
# normal dropdown.
COLORS = ["any", "red", "brown", "green", "blue", "pale_blue", "cyan", "purple", "yellow", "black"]


class CatGroupControl(io.ComfyNode):
    """One panel to open or close whole canvas groups at once."""

    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="🐈‍⬛CatGroupControl",
            display_name="Group Control 🐈‍⬛",
            category="🐈‍⬛CatNodes/group",
            description=(
                "Open or close canvas groups from one panel. Each group becomes a row "
                "with a toggle; filter by colour and name, order by name or position, "
                "and choose free / always-one / at-most-one / at-least-one interaction. "
                "Closing a group bypasses or mutes its members. All settings live in "
                "the advanced inputs (the node's ⋮ show-advanced toggle). The signal "
                "input is a pass-through; all switching happens in the front end."
            ),
            inputs=[
                io.AnyType.Input(
                    "signal",
                    optional=True,
                    display_name="signal",
                    tooltip="Optional pass-through value; not involved in group switching.",
                ),
                io.String.Input(
                    "keyword",
                    default="",
                    placeholder="character; background; LORA",
                    advanced=True,
                    tooltip="Group-name keywords, semicolon separated, any match shows the group. Empty hides every row.",
                ),
                io.Combo.Input(
                    "colors",
                    options=COLORS,
                    default="any",
                    advanced=True,
                    tooltip="Colour filter: one of the canvas colour-menu presets (red/brown/green/blue/pale_blue/cyan/purple/yellow/black), or any to show every colour.",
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
                    tooltip="What closing a group does to its members: bypass or mute.",
                ),
            ],
            outputs=[io.AnyType.Output(display_name="signal")],
        )

    @classmethod
    def execute(cls, signal=None, **kwargs):
        return io.NodeOutput(signal)
