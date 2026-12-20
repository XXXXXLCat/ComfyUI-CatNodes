# ComfyUI-CatNodes

<p align="center"><a href="README_CN.md">中文</a> · <strong>English</strong></p>

ComfyUI-CatNodes is a ComfyUI extension that adds eight workflow nodes and four interface features: a live system status bar in the menu bar, an infinite canvas you can open inside ComfyUI, a Media Assets browser for files on disk, and optional per-user file isolation.

The interface follows ComfyUI's language (Chinese or English). The only Python dependency is `compressed-tensors` (used by FP8 translation models, see **Installation**); everything the canvas needs is included.

## Getting started

### Installation

1. Copy the `ComfyUI-CatNodes` folder into `ComfyUI/custom_nodes/`.
2. Install dependencies: `pip install -r ComfyUI/custom_nodes/ComfyUI-CatNodes/requirements.txt` (ComfyUI Manager does this automatically).
3. Restart ComfyUI.

The status bar and canvas become available as soon as ComfyUI starts. You do not need to add any node to a workflow to use them. To open the canvas, press `Ctrl+Shift+I`, choose **View → Toggle Infinite Canvas**, or click the canvas button in the menu-bar status area.

### Requirements

- A ComfyUI version that includes `comfy_api` (the nodes use the V3 node interface).
- The CPU and RAM readings and the file-cache / working-set parts of RAM reclamation need Windows; on other systems those two readings are unavailable and RAM reclamation only runs the Linux heap trim. GPU, VRAM and temperature readings come from `nvidia-smi` and show `N/A` without an NVIDIA card.
- Requires `compressed-tensors>=0.15.0` (listed in `requirements.txt` and installed automatically by ComfyUI Manager) for FP8 translation models; nothing else needs extra Python packages.

### Uninstall

Delete the `custom_nodes/ComfyUI-CatNodes/` folder and restart ComfyUI.

## Interface features

### System status bar

Once ComfyUI starts, a status area appears in the menu bar showing five readings, refreshed every 0.5 seconds. Hover over any reading to see the details.

| Reading | In the bar | On hover |
| --- | --- | --- |
| CPU | load percentage | percentage |
| RAM | load percentage | percentage, used / total |
| GPU | load percentage | percentage, graphics card name |
| VRAM | used VRAM (GB) | percentage, used / total, peak usage this session |
| Temperature | current temperature (°C) | temperature, graphics card name |

Without an NVIDIA card, GPU, VRAM and temperature show `N/A`; CPU and RAM are unaffected. Every reading's fill colour moves from cool tones to red as usage or temperature rises (temperature maps across 40–85 °C).

From left to right, the status area holds the canvas button, the cleanup button and the five readings.

- Canvas button: enter or leave the infinite canvas.
- Cleanup button (brush icon): queues **Clear VRAM** and then **Reclaim RAM** in a single prompt, so you do not need to add either node yourself. Hover for the full description.

### Infinite canvas

The canvas is a mode alongside your workflows. Enter or leave it at any time with `Ctrl+Shift+I`, from **View → Toggle Infinite Canvas**, or via the canvas button in the menu-bar status area. Canvas content is stored per user and is restored when you come back. Nodes and media live on the canvas itself, so your workflows are left untouched. Images, videos and audio play directly on the canvas.

The canvas follows the language selected in ComfyUI; there is no separate language switch.

The canvas sidebar offers Job History, Assets, Node, LoRA, Canvas, Prompt and Favorites panels; settings are at the bottom of the rail.

The **Canvas Mode** button at the bottom-right switches between Select and Pan. In Select mode nodes can be selected, moved and edited; in Pan mode nodes, wires and node buttons ignore clicks, so dragging only pans the canvas, while the mouse wheel still zooms. Switching to Pan mode clears the current selection.

### Media Assets

Media Assets is available **inside the infinite canvas** — there is no separate tab in ComfyUI's main interface. Enter the canvas, then open **Assets** from the canvas rail (the panel is titled Media Assets); it opens in the canvas drawer. It reads the files actually on disk in your account's `output/` and `input/` folders, not just files from the current session. In a single-user setup it reads the global `input/` and `output/` folders.

| Area | Content |
| --- | --- |
| Tabs | Generated (output), Imported (input) |
| Type filter | All, Image, Video, Audio, Other (text and other types fall under Other) |
| Toolbar | Filename search, refresh, view switch (list, small grid, large grid) |
| Card details | Filename, format (dimensions for images, size for video/audio), modified time |

- Click to select, Ctrl-click to add, Shift-click to select a range, or drag across empty space to select a rectangle.
- When files are selected, a floating bar at the bottom shows the count and offers Deselect all, Download and Delete buttons (they act on every selected file).
- Right-click a card for **Inspect asset**, **Insert as node**, **Download** or **Delete**; with several files selected the menu offers **Insert all as nodes**, **Download all** and **Delete all**. Double-clicking an image or video card (or any non-Other row in list view) also opens the preview. In the preview, video and audio play, text files show their beginning, and you can open the original file or download it.
- **Delete** moves files to the system Recycle Bin, so they can be restored from File Explorer (Windows only). If the Recycle Bin is unavailable or deletion fails, the files stay in place and a delete-failed notice appears.

### Multi-user file isolation

This applies only when ComfyUI is started with `--multi-user`; a normal single-user launch is unaffected.

- `input/` and `output/` are split per account into `input/<user>/` and `output/<user>/`, so uploads and generated files are invisible to other accounts.
- History, queue and job lists are isolated per account.
- Signing in uses ComfyUI's own user selection; there is no separate password.
- Files already in the global `input/` and `output/` folders are not shown to any account.

## Driving the canvas from an Agent (MCP)

The project ships a stdio MCP server at `tools/mcp/canvas_mcp.py`, letting an MCP-capable Agent read and write canvases, build node graphs, trigger generation and collect results. It uses only the Python standard library — no extra packages to install.

Add it to your Agent client's MCP configuration (adjust the path to your installation; on Windows use `python3` or a virtual-environment interpreter if plain `python` is unavailable):

```json
{
  "mcpServers": {
    "catnodes-canvas": {
      "command": "python",
      "args": ["<ComfyUI dir>/custom_nodes/ComfyUI-CatNodes/tools/mcp/canvas_mcp.py"]
    }
  }
}
```

- The server auto-detects a local ComfyUI port by default (probes 8188, 8189, 8187, 8190, 8000, 8001 in order, first one online wins); no fixed port is hard-locked. To target a specific instance, append `"--url", "http://127.0.0.1:8188"` or set the `CATNODES_URL` / `COMFYUI_URL` environment variable; an explicit value takes precedence over auto-detection.
- Call `canvas_health` first to confirm ComfyUI and the in-page bridge are online. Generation runs inside the browser page, so ComfyUI must be open with the infinite canvas entered (`open_canvas` can do this for you).
- Typical flow: `list_canvases` / `get_canvas` to inspect → `add_node` / `update_node` / `connect_nodes` to build → `canvas_generate` to run → `canvas_live_state` to read results.
- Tools cover canvas documents, node/group editing, viewport, media assets, video/audio processing, LoRA listing, translation, generation and cancellation. `add_node` supports all ten canvas generators and picks up the per-group default model configured in the canvas model manager.

## Nodes

### Clear VRAM 🐈‍⬛

Its single **Extreme VRAM release** switch (on by default) unloads all loaded models, runs garbage collection, soft-empties the cache and sets ComfyUI's free-memory queue flag. Turning it off makes the node a plain pass-through. It runs again on every queue submission, so it keeps working without being re-added. An optional `anything` input is passed through unchanged. Details are written to the ComfyUI log; there is no text output.

### Reclaim RAM 🐈‍⬛

Its single **Extreme RAM cleanup** switch (on by default) runs the full cleanup: system file-cache reset, trimming of accessible process working sets, shrinking ComfyUI's own working set, and three passes with a one-second gap. Turning it off disables cleanup and only passes the optional `anything` input through. The node runs again on every queue submission.

Process trimming affects the whole system and can briefly slow other applications; some processes are skipped when privileges are insufficient. On Linux only the libc heap trim applies. Details are written to the ComfyUI log.

### Any Switch 🐈‍⬛

A switch that forwards exactly one of several inputs. Connect multiple branch outputs at once; the first connection fixes the type of all ports and of the output. Ports grow as you connect, up to nine. At run time the node forwards the one input that carries data, and reports an error if none or more than one is populated. Switching happens upstream, so the downstream side never needs rewiring.

### Group Control 🐈‍⬛

Switches canvas content on and off by group. The panel sits inside the node; each non-empty group gets a row with its name and a toggle. Groups completely inside another group are listed too; empty groups are not. Turning a row off bypasses or mutes every node in the group. `signal` is a pass-through input and does not take part in switching.

### Node Control 🐈‍⬛

The same panel at node granularity. Notes, reroutes, primitive nodes and the control node itself are excluded. Turning a row off bypasses or mutes that node. Name keywords match both the node title and its type. `signal` is a pass-through input.

#### Panel settings (Group Control and Node Control)

These settings are the node's advanced inputs: turn on **Show Advanced** in the node menu, or expand **Advanced Inputs** in the right-side panel, to reveal and edit them.

| Setting | Options | Description |
| --- | --- | --- |
| Close method | `bypass` Bypass (default), `mute` Mute | What happens to a node when its row is turned off |
| Mode | `free` Free (default), `always_one` Always one on, `at_most_one` At most one on, `at_least_one` At least one on | How the toggles interact |
| Sort | `name` By name (default), `position` By position, `state` By state, `color` By color | Row ordering |
| Reverse order | Off (default), On | Reverse the ordering |
| Name keywords | empty | Semicolon-separated; a row is listed when any word matches. Empty lists no rows and shows only a hint |
| Color filter | `any` Any (default), or `red`, `brown`, `green`, `blue`, `pale_blue`, `cyan`, `purple`, `yellow`, `black` | Shows only objects of the chosen color, picked from the nine preset canvas colors; an uncolored node counts as its group's color |

The panel refreshes automatically when the canvas changes (nodes added, removed, renamed or recolored). You can drag the node wider; the width is saved in the node properties and travels with the workflow.

### Fit Image to Size 🐈‍⬛

Computes a target size from an aspect ratio and a megapixel target, then scales the image onto that canvas with a single uniform factor — the image is never stretched. With the **Auto** ratio the target follows the input image. If the target is within 2% of the image's ratio the image is centre-cropped; if it is further away, the image is padded with black.

| Field | Default | Notes |
| --- | --- | --- |
| Image | — | Image to fit |
| Aspect Ratio | Auto (from image) | Auto plus eight fixed ratios: 1:1, 2:3, 3:2, 3:4, 4:3, 9:16, 16:9, 21:9 |
| Megapixels | 1.0 | Target total pixels (1.0 means 1024×1024), range 0.01–16, step 0.01 |
| Multiple (advanced input) | 32 | Round the computed size to this multiple, range 1–256; 1 keeps the raw result |

A live resolution preview is built into the node and follows the options. Outputs are the fitted image, the actual width and height produced, and `resolution` — the side length of a square with the same pixel count, which is 1024 for a 1 MP square.

### Infinite Canvas Asset

Found as **Infinite Canvas Asset** in the `infinite_canvas` category. Brings a canvas asset into a workflow.

### Hunyuan MT3 Translator 🐈‍⬛

Translates text into a target language, in the `🐈‍⬛CatNodes/Text` category. It supports 102 languages, and the translate button on canvas text nodes uses the same models.

| Input | Default | Notes |
| --- | --- | --- |
| Text | empty | Text to translate |
| Model | `Hy-MT3-1.8B-FP8` | Choices: `Hy-MT3-1.8B` (BF16), `Hy-MT3-1.8B-FP8`, `Hy-MT3-7B` (BF16), `Hy-MT3-7B-FP8`. The chosen model must be downloaded under `ComfyUI/models/Translate/` |
| Target Language | English | Language to translate into, 102 choices, searchable |
| Device | auto | auto uses the GPU when available and falls back to CPU; FP8 models always need a GPU |
| Translation Task | default | One of the seven official Hy-MT3 instruction templates: default, terminology, style, personalization, delimiters, structured, background. Choosing a task that needs extra input shows the matching field on the node (Terminology, Translation Style, Requirements, Data Format, Background); other tasks show no extra input |
| Unload After | off | Frees VRAM after each translation; turn it off for faster repeated translations |
| Download if Missing | off | When on, if the selected model is not present it is downloaded from Hugging Face into `ComfyUI/models/Translate/` before translating. Needs internet access |

The **Translated Text** output holds the translation. Prompts follow the English column of the official Hy-MT3 translation task instruction examples (full English language names); generation uses the model card's recommended values (1.8B / 7B: temperature 0.7, top_p 0.6, top_k 20, repetition_penalty 1.05, up to 4096 tokens).

#### Downloading translation models

Download any model below from Hugging Face and put it in a folder under `ComfyUI/models/Translate/` (for example `ComfyUI/models/Translate/Hy-MT3-7B-FP8/`); `config.json` should sit directly in that folder. **Translation → Translation model** in canvas settings lists only the models already present in that folder, and is empty when the folder has none.

| Model | Format | Size | Notes |
| --- | --- | --- | --- |
| [Hy-MT3-1.8B-FP8](https://huggingface.co/tencent/Hy-MT3-1.8B-FP8) | FP8 | 2.05 GB | Smallest and fastest, weights about 2 GB |
| [Hy-MT3-1.8B](https://huggingface.co/tencent/Hy-MT3-1.8B) | BF16 | 3.59 GB | No special requirements, also runs on CPU |
| [Hy-MT3-7B-FP8](https://huggingface.co/tencent/Hy-MT3-7B-FP8) | FP8 | 8.05 GB | Better translations, weights about 8 GB, recommended |
| [Hy-MT3-7B](https://huggingface.co/tencent/Hy-MT3-7B) | BF16 | 15.03 GB | Better translations, also runs on CPU (slower) |

- FP8 models need an NVIDIA GPU; `compressed-tensors>=0.15.0` is already installed with `requirements.txt`.
- You can also download straight into the model folder from the command line:

  ```bash
  hf download tencent/Hy-MT3-7B-FP8 --local-dir ComfyUI/models/Translate/Hy-MT3-7B-FP8
  ```

- Restart ComfyUI after adding the folder, then pick the model in the node or in canvas settings.
- Or skip manual downloads: turn on **Download if Missing** on the node and the model is downloaded into that folder automatically when the node runs.

## License

ComfyUI-CatNodes is licensed under the **GNU General Public License v3.0 only** (`GPL-3.0-only`). See `LICENSE` for the full text.

This is a strong copyleft license: if you distribute a modified or derivative version, you must release it under the same license.

Vendored third-party code keeps its own license and is not re-licensed:

- `web/canvas/vendor/vueflow.bundle.mjs` — bundled Vue and Vue Flow runtime, MIT License (license notices are kept at the top of the file).

Version 1.0.0 and earlier were distributed under the MIT License; that grant remains valid for those releases. The GPL-3.0-only terms apply from the version in which `LICENSE` was replaced.
