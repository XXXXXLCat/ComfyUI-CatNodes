/* Extension entry point. Registers menu commands/keybindings and boots the UI. */
import { app } from "../../../scripts/app.js";

// Share the exact same namespace object with the other modules, regardless
// of the order in which ComfyUI loads the files in WEB_DIRECTORY.
const NS = (window.InfCanvas = window.InfCanvas || {});
/* Lazy i18n reference: extension labels are resolved once at registration.
   Internal canvas UI switches live via NS.i18n; host menu text is fixed at
   startup (ComfyUI does not re-render command labels on demand). */
const t = (key, params) => (NS.i18n ? NS.i18n.t(key, params) : key);

const toggleCanvas = () => (NS.api?.isActive?.() ? NS.api.exit() : NS.api?.enter());


app.registerExtension({
  name: "InfCanvas.EmbeddedCanvas",

  commands: [
    {
      id: "InfCanvas.Open",
      /* Function-form getter: the host re-evaluates `command.label` on each
         read (shortcuts panel, selection toolbox), so it follows live i18n.
         The View menu snapshots menubarLabel once at registration, which is a
         host limitation shared by all commands — see the menu patch in setup. */
      label: () => t("shortcuts.toggleCanvas"),
      /* Function-form tooltip: ComfyCommandImpl re-evaluates `tooltip` on each
         read, so the View-menu bubble follows live i18n. Missing in the original
         registration, which left all View-menu canvas items without a tooltip. */
      tooltip: () => t("menu.tooltip.openCanvas"),
      icon: "pi pi-th-large",
      function: toggleCanvas,
    },
    {
      id: "InfCanvas.Save",
      label: () => t("sidebar.saveCurrentCanvas"),
      tooltip: () => t("menu.tooltip.saveCanvas"),
      icon: "pi pi-save",
      function: () => NS.api?.saveActive(false),
    },
    {
      id: "InfCanvas.CloseTab",
      label: () => t("sidebar.closeCurrentCanvasTab"),
      tooltip: () => t("menu.tooltip.closeCanvasTab"),
      icon: "pi pi-times",
      function: () => {
        const id = NS.api?.activeId?.();
        if (id) NS.api.closeDoc(id);
      },
    },
  ],

  menuCommands: [
    { path: ["View"], commands: ["InfCanvas.Open", "InfCanvas.Save", "InfCanvas.CloseTab"] },
  ],

  keybindings: [
    { commandId: "InfCanvas.Open", combo: { key: "i", ctrl: true, shift: true } },
  ],

  /* Canvas save/autosave uses ComfyUI's own workflow save settings
     (Settings → Workflow → Auto Save / Auto Save Delay); the canvas settings
     panel only keeps canvas-specific options such as preview text and LoRA. */
  settings: [],

  async setup() {
    /* The host snapshots menubar labels AND tooltips to plain strings at
       registration and never re-renders them on locale change (true of its own
       commands too). Repatch our View-menu items to function-form label/tooltip
       so each menu render re-reads live i18n via toValue(). Internal pinia
       shape — guarded. Both fields need the same patch: a function-form command
       tooltip is already flattened to a string by commandIdToMenuItem(). */
    try {
      const vueApp = document.querySelector("#vue-app")?.__vue_app__;
      const pinia = vueApp?.config?.globalProperties?.$pinia;
      const items = pinia?._s?.get("menuItem")?.menuItems;
      if (Array.isArray(items)) {
        const keyOf = {
          "InfCanvas.Open": "shortcuts.toggleCanvas",
          "InfCanvas.Save": "sidebar.saveCurrentCanvas",
          "InfCanvas.CloseTab": "sidebar.closeCurrentCanvasTab",
        };
        const tipKeyOf = {
          "InfCanvas.Open": "menu.tooltip.openCanvas",
          "InfCanvas.Save": "menu.tooltip.saveCanvas",
          "InfCanvas.CloseTab": "menu.tooltip.closeCanvasTab",
        };
        const walk = (arr) => {
          for (const it of arr || []) {
            if (it && keyOf[it.commandId]) {
              const key = keyOf[it.commandId];
              it.label = () => t(key);
            }
            if (it && tipKeyOf[it.commandId]) {
              const key = tipKeyOf[it.commandId];
              it.tooltip = () => t(key);
            }
            if (it && Array.isArray(it.items)) walk(it.items);
          }
        };
        walk(items);
      }
    } catch (_) { /* internal store unavailable — keep the host snapshot */ }

    // ComfyUI imports all extension JS files in parallel / with a late-loading
    // deadline, so core/ui/style may arrive after this module. Keep the app
    // reference around; core.js calls init() itself once everything is ready.
    NS.pendingApp = app;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (NS.ready) return;
      if (NS.api?.init && NS.ui?.injectStyles && NS.css) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!NS.api?.init || !NS.ui?.injectStyles || !NS.css) {
      console.warn("[InfCanvas] core modules not ready yet; waiting for their on-load init");
      return;
    }
    NS.api.init(app);
  },
});
