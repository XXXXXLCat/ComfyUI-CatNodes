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
        names = [item["name"] for item in _routes._scan_translate_models()]
    except Exception:  # noqa: BLE001 - startup outside ComfyUI (schema preview)
        names = []
    return [_AUTO_MODEL] + names


class CatHunyuanTranslate(io.ComfyNode):
    """Translate text with a local HF snapshot (BF16 or FP8) in-process.

    The combo lists snapshots found under ``ComfyUI/models/Translate``; ``auto``
    picks the first one found. Translation is deterministic (sampling off),
    matching the canvas text-node translate path.
    """

    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="🐈‍⬛CatHunyuanTranslate",
            display_name="Hunyuan MT3 Translator 🐈‍⬛",
            category="🐈‍⬛CatNodes/Text",
            description=(
                "Translates text into a target language using a Hunyuan MT3 model "
                "from ComfyUI's models/Translate folder. Supports 102 languages; "
                "FP8 models need an NVIDIA GPU. Restart ComfyUI after adding a "
                "model folder."
            ),
            inputs=[
                io.String.Input(
                    "text",
                    default="",
                    multiline=True,
                    tooltip="The text to translate.",
                ),
                io.Combo.Input(
                    "model",
                    options=_model_options(),
                    default=_AUTO_MODEL,
                    tooltip=(
                        "Translation model under models/Translate; auto uses the "
                        "first model found. FP8 models need an NVIDIA GPU."
                    ),
                ),
                io.Combo.Input(
                    "target_language",
                    options=LANGUAGES,
                    default="English",
                    tooltip=(
                        "Language to translate into: all 102 languages supported "
                        "by Hy-MT3 (full names), searchable dropdown."
                    ),
                ),
                io.Combo.Input(
                    "device",
                    options=["auto", "cuda", "cpu"],
                    default="auto",
                    tooltip=(
                        "Where to run: auto uses the GPU when available and falls "
                        "back to CPU; FP8 models always use the GPU."
                    ),
                ),
                io.Boolean.Input(
                    "unload_after",
                    default=False,
                    tooltip=(
                        "Release model VRAM after each translation; turn off for "
                        "faster repeated runs."
                    ),
                ),
            ],
            outputs=[
                io.String.Output(display_name="Translated Text"),
            ],
        )

    @classmethod
    def execute(cls, text, model, target_language, device="auto", unload_after=False):
        path = _routes._pick_translate_path(str(model or ""))
        if path is None:
            raise FileNotFoundError(
                "未找到内置翻译模型：请把 Hunyuan MT3 模型（含 config.json）放到 "
                "ComfyUI/models/Translate/ 下后重启。| No built-in translation model: "
                "put an HF snapshot (with config.json) under ComfyUI/models/Translate "
                "and restart."
            )
        result = _routes._translate_with_model(
            path, str(text or ""), str(target_language or "English"), str(device))
        if unload_after:
            _routes._unload_translate_model()
        return io.NodeOutput(result)
