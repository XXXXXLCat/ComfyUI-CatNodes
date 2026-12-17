# -*- coding: utf-8 -*-
"""Hunyuan MT3 Translator 🐈‍⬛ — expose the built-in translation engine as a node.

A thin wrapper over the canvas backend's in-process engine
(:mod:`catnodes.canvas.server_routes`): same ``models/Translate`` snapshot scan,
same single-slot lazy cache, same FP8-requires-CUDA guard and the official
Hy-MT3 instruction templates plus the card's recommended sampling parameters.
``unload_after`` drops the cached weights (and empties the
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
    picks the first one found. Prompts follow the official Hy-MT3 instruction
    templates and generation uses the model card's recommended sampling values
    (1.8B/7B: temperature 0.7, top_p 0.6, top_k 20, repetition_penalty 1.05).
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
                    placeholder="输入要翻译的文本，或从左侧连线传入",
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
                io.DynamicCombo.Input(
                    "task",
                    options=[
                        io.DynamicCombo.Option("default", []),
                        io.DynamicCombo.Option("terminology", [
                            io.String.Input(
                                "terminology",
                                default="",
                                multiline=True,
                                placeholder="每行一条，例如：\nAPI=接口\nLoRA=低秩适配",
                                tooltip=(
                                    "Terminology list for the terminology task: "
                                    "one 'source=target' pair per line."
                                ),
                            ),
                        ]),
                        io.DynamicCombo.Option("style", [
                            io.String.Input(
                                "style",
                                default="",
                                placeholder="例如：正式 / 口语 / 古风",
                                tooltip=(
                                    "Target style for the style task, e.g. formal, "
                                    "casual, poetic."
                                ),
                            ),
                        ]),
                        io.DynamicCombo.Option("personalization", [
                            io.String.Input(
                                "preferences",
                                default="",
                                multiline=True,
                                placeholder="每行一条，例如：\n不要翻译人名\n使用敬语",
                                tooltip=(
                                    "For the personalization task: one requirement "
                                    "per line."
                                ),
                            ),
                        ]),
                        io.DynamicCombo.Option("delimiters", []),
                        io.DynamicCombo.Option("structured", [
                            io.String.Input(
                                "format_type",
                                default="JSON",
                                placeholder="例如：JSON、XML、YAML、HTML",
                                tooltip=(
                                    "Data format of the source for the structured "
                                    "task, e.g. JSON, XML, YAML, HTML."
                                ),
                            ),
                        ]),
                        io.DynamicCombo.Option("background", [
                            io.String.Input(
                                "background",
                                default="",
                                multiline=True,
                                placeholder="例如：这是一款仙侠游戏的台词，面向年轻玩家",
                                tooltip=(
                                    "Background information for the background task. "
                                    "Only shown when task is 'background'."
                                ),
                            ),
                        ]),
                    ],
                    tooltip=(
                        "Translation task from the official Hy-MT3 instruction "
                        "examples. Choosing a task shows only the input it needs: "
                        "terminology (terminology list), style (target style), "
                        "personalization (requirements), structured (data format), "
                        "background (background information); default and delimiters "
                        "need nothing extra."
                    ),
                ),
                io.Boolean.Input(
                    "download_if_missing",
                    default=False,
                    tooltip=(
                        "When the chosen model is not installed, download it from "
                        "Hugging Face into models/Translate before translating. With "
                        "model on auto the default is Hy-MT3-1.8B-FP8 (~2 GB)."
                    ),
                ),
            ],
            outputs=[
                io.String.Output(display_name="Translated Text"),
            ],
        )

    @classmethod
    def execute(
        cls, text, model, target_language, device="auto", unload_after=False,
        task=None, download_if_missing=False,
    ):
        # DynamicCombo arrives as {"task": <selected>, <sub-input>: <value>, ...}.
        # Accept a plain string too, for direct callers and older prompts.
        if isinstance(task, dict):
            selected_task = str(task.get("task") or "default")
            options = {
                key: task.get(key) or ""
                for key in ("terminology", "style", "preferences", "background")
            }
            options["format_type"] = task.get("format_type") or "JSON"
        else:
            selected_task = str(task or "default")
            options = {"terminology": "", "style": "", "preferences": "",
                       "format_type": "JSON", "background": ""}

        requested = str(model or "").strip()
        is_auto = not requested or requested == _AUTO_MODEL
        path = None if is_auto else _routes._find_translate_path(requested)
        if path is None and download_if_missing:
            if is_auto:
                if not _routes._scan_translate_models():
                    path = _routes._download_translate_model()
            else:
                path = _routes._download_translate_model("tencent/" + requested)
        if path is None:
            path = _routes._pick_translate_path(requested)
        if path is None:
            raise FileNotFoundError(
                "未找到翻译模型：请把 Hunyuan MT3 模型（含 config.json）放到 "
                "ComfyUI/models/Translate/ 下，或在节点上开启「缺失时自动下载」。| "
                "No translation model found: put a Hunyuan MT3 model (with "
                "config.json) under ComfyUI/models/Translate, or turn on "
                "'download_if_missing' on the node."
            )
        result = _routes._translate_with_model(
            path, str(text or ""), str(target_language or "English"), str(device),
            selected_task, options,
        )
        if unload_after:
            _routes._unload_translate_model()
        return io.NodeOutput(result)
