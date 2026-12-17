# -*- coding: utf-8 -*-
"""Hunyuan MT3 Translator 🐈‍⬛ — expose the built-in translation engine as a node.

A thin wrapper over the canvas backend's in-process engine
(:mod:`catnodes.canvas.server_routes`): same ``models/Translate`` snapshot scan,
same single-slot lazy cache, same FP8-requires-CUDA guard and deterministic
greedy decoding. ``unload_after`` drops the cached weights (and empties the
CUDA cache) once the node finishes, so an FP8 translator (~2 GB VRAM) never
lingers in ComfyUI's memory between runs.
"""

from comfy_api.latest import io

try:
    from ..canvas import server_routes as _routes
except ImportError:  # pragma: no cover - direct import without the package
    from canvas import server_routes as _routes

_AUTO_MODEL = "auto (first found)"

# The 102 languages Hy-MT3 officially supports, using the exact full English
# names from the model card's "Supported languages" chapter (its translation
# instruction expects full names, e.g. "Translate the following text into
# Traditional Chinese"). Sources: 33 Hy-MT2 languages + 5 minority languages/
# dialects + 64 new in Hy-MT3 (incl. zh-TR / kk-Cyrl / mn-Cyrl variants).
LANGUAGES: list[str] = [
    "Afrikaans", "Albanian", "Amharic", "Arabic", "Arabic Kazakh",
    "Armenian", "Assamese", "Azerbaijani", "Basque", "Bashkir", "Belarusian",
    "Bengali", "Bulgarian", "Burmese", "Cantonese", "Catalan", "Cebuano",
    "Central Kurdish", "Chinese", "Croatian", "Czech", "Danish", "Dutch",
    "English", "Esperanto", "Estonian", "Filipino", "Finnish", "French",
    "Galician", "Georgian", "German", "Greek", "Gujarati",
    "Haitian Creole", "Hebrew", "Hindi", "Hungarian", "Icelandic",
    "Indonesian", "Irish", "Italian", "Javanese", "Japanese", "Kannada", "Khmer", "Korean",
    "Cyrillic Kazakh", "Kurdish", "Kyrgyz", "Lao", "Latvian", "Lithuanian",
    "Luxembourgish", "Macedonian", "Malagasy", "Malay", "Malayalam", "Maltese",
    "Marathi", "Cyrillic Mongolian", "Nepali", "Norwegian",
    "Norwegian Nynorsk", "Odia", "Pashto", "Persian", "Polish",
    "Portuguese", "Punjabi", "Romanian", "Russian", "Sanskrit",
    "Scottish Gaelic", "Serbian", "Sindhi", "Sinhala", "Slovak",
    "Slovenian", "Somali", "Spanish", "Sundanese", "Swahili", "Swedish",
    "Tajik", "Tamil", "Tatar", "Telugu", "Thai", "Tibetan",
    "Traditional Chinese", "Traditional Mongolian", "Turkish", "Turkmen",
    "Ukrainian", "Urdu", "Uyghur", "Uzbek", "Vietnamese", "Waray",
    "Welsh", "Yiddish",
]


def _model_options() -> list[str]:
    try:
        names = [item["name"] for item in _routes._scan_llm_models()]
    except Exception:  # noqa: BLE001 - startup outside ComfyUI (schema preview)
        names = []
    return [_AUTO_MODEL] + names


class CatLLMTranslate(io.ComfyNode):
    """Translate text with a local HF snapshot (BF16 or FP8) in-process.

    The combo lists snapshots found under ``ComfyUI/models/Translate``; ``auto``
    picks the first one found. Translation is deterministic (sampling off),
    matching the canvas text-node translate path.
    """

    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="🐈‍⬛CatLLMTranslate",
            display_name="Hunyuan MT3 Translator 🐈‍⬛",
            category="🐈‍⬛CatNodes/Text",
            description=(
                "Runs a local Hunyuan MT3 snapshot from ComfyUI's models/Translate folder "
                "in-process (transformers) to translate text. FP8 snapshots "
                "automatically run on CUDA. Deterministic decoding; the model "
                "loads lazily on first use and stays cached unless the unload "
                "switch is on. Restart ComfyUI after adding model folders to "
                "refresh the list."
            ),
            inputs=[
                io.String.Input(
                    "text",
                    default="",
                    multiline=True,
                    tooltip="Source text to translate.",
                ),
                io.Combo.Input(
                    "model",
                    options=_model_options(),
                    default=_AUTO_MODEL,
                    tooltip=(
                        "Model snapshot under ComfyUI/models/Translate. 'auto (first "
                        "found)' uses the first snapshot; FP8 snapshots require "
                        "a CUDA GPU."
                    ),
                ),
                io.Combo.Input(
                    "target_language",
                    options=LANGUAGES,
                    default="English",
                    tooltip=(
                        "Target language - all 102 languages Hy-MT3 supports, "
                        "searchable. Use full names (the model card requires "
                        "them in the translation instruction)."
                    ),
                ),
                io.Combo.Input(
                    "device",
                    options=["auto", "cuda", "cpu"],
                    default="auto",
                    tooltip=(
                        "auto prefers CUDA and falls back to CPU; FP8 snapshots "
                        "always force CUDA."
                    ),
                ),
                io.Boolean.Input(
                    "unload_after",
                    default=False,
                    tooltip=(
                        "Release the model and CUDA cache after this execution, "
                        "so occasional translations never occupy VRAM between "
                        "runs."
                    ),
                ),
            ],
            outputs=[
                io.String.Output(display_name="translated_text"),
            ],
        )

    @classmethod
    def execute(cls, text, model, target_language, device="auto", unload_after=False):
        path = _routes._pick_llm_path(str(model or ""))
        if path is None:
            raise FileNotFoundError(
                "未找到内置翻译模型：请把 HF 快照（含 config.json）放到 "
                "ComfyUI/models/Translate/ 下后重启。| No built-in translation model: "
                "put an HF snapshot (with config.json) under ComfyUI/models/Translate "
                "and restart."
            )
        result = _routes._translate_with_llm(
            path, str(text or ""), str(target_language or "English"), str(device))
        if unload_after:
            _routes._unload_llm()
        return io.NodeOutput(result)
