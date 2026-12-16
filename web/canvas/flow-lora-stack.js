/* LoRA stack node: the per-node model list (add / remove / select / weight /
   enable), the searchable LoRA picker dropdown, the content-driven height fit
   (more rows -> taller card, fewer rows -> shorter card), and the trigger-word
   read-back (trainedWords from each LoRA's sidecar json). The node card keeps
   its ordinary frame; its body uses the Studio bottom-sheet CSS instead of the
   old tiny ComfyUI widgets. */
import { Vue as VueNS } from "./vendor/vueflow.bundle.mjs";
import { ensureLoraMeta, combinedTriggers } from "./lora-meta.js";
import { shortName as loraShortName } from "./studio-image.js";

const { computed, ref, watch, onMounted, onBeforeUnmount, nextTick } = VueNS;

export function useLoraStack({ data, patch, NS, t, isLora, HEAD_H, ASSET_MIN_W, pickMenuSide, menuTopLocal }) {
  /* ---- LoRA stack: list / add / remove / weight / enable ----
     All writes go through patch() so the Vue Flow copy AND the document
     array stay in sync (see the comment above). Entries are always rebuilt
     as a NEW array and re-read from data by index — a closure that holds an
     old entry object becomes an orphan after updateNodeData swaps `data`. */
  const loras = computed(() => (Array.isArray(data.loras) ? data.loras : []));
  /* ---- trigger words (trainedWords) ----
     Only ENABLED entries contribute, in stack order, de-duplicated: the
     panel shows exactly what an enabled stack would inject. Fetch and
     caching live in lora-meta.js so the prompt compiler can await the same
     request before building a workflow. */
  watch(
    () => loras.value.map((item) => String(item?.name || "")).join("\n"),
    () => { if (isLora) ensureLoraMeta(loras.value, NS.backend); },
    { immediate: true }
  );
  const enabledTriggers = computed(() => combinedTriggers(
    loras.value.filter((item) => item && item.enabled !== false)
  ).join(", "));
  const shortLora = (name) => loraShortName(String(name || ""));

  /* ---- content-driven node height ----
     The body borrows the Studio bottom-sheet padding (10px top/bottom); the
     main column is a natural-height block (flex:none), so its offsetHeight is
     the exact content height. A ResizeObserver folds every change (row added
     or removed, trigger words loaded/wrapped, width change rewrapping text)
     back into data.size, so the card grows AND shrinks to fit its rows. */
  const LORA_PAD = 20;
  const LORA_MIN_W = ASSET_MIN_W || 320;
  const loraMainH = ref(0);
  const loraFitBody = computed(() => Math.max(80, loraMainH.value + LORA_PAD));
  let loraMainEl = null;
  let loraMainRO = null;
  const fitLoraSize = () => {
    if (!isLora || !loraMainH.value) return;
    /* The title is a badge above the card, so the whole frame height is
       body height (no header strip to reserve). */
    const cur = Array.isArray(data.size) ? data.size : [LORA_MIN_W, loraFitBody.value];
    const width = Math.max(LORA_MIN_W, Math.round(Number(cur[0]) || LORA_MIN_W));
    const height = Math.round(loraFitBody.value);
    if (Math.round(cur[0]) !== width || Math.round(cur[1]) !== height) {
      patch({ size: [width, height] }, { silent: true });
    }
  };
  const setLoraMainEl = (el) => {
    if (el === loraMainEl) return;
    loraMainEl = el || null;
    if (loraMainRO) {
      try { loraMainRO.disconnect(); } catch (error) { /* ignore */ }
      loraMainRO = null;
    }
    if (!el) { loraMainH.value = 0; return; }
    const measure = () => {
      const h = Math.ceil(el.offsetHeight || 0);
      if (h > 0 && h !== loraMainH.value) loraMainH.value = h;
      fitLoraSize();
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      loraMainRO = new ResizeObserver(measure);
      loraMainRO.observe(el);
    }
  };

  /* ---- local LoRA list (same source the native Studio picker reads) ---- */
  const loraOptions = ref([]);
  const loraLoading = ref(false);
  const loraListed = ref(false);
  const loraStatus = ref("");
  const loraQuery = ref("");
  let loraTurn = 0;
  const readLoras = async (force = true) => {
    const turn = ++loraTurn;
    loraLoading.value = true;
    loraStatus.value = "";
    if (force) { loraListed.value = false; loraOptions.value = []; }
    try {
      const names = await (NS.api?.loraNames?.(force) ?? []);
      if (turn !== loraTurn) return;
      loraOptions.value = Array.isArray(names) ? names.slice() : [];
      loraListed.value = true;
    } catch (error) {
      if (turn !== loraTurn) return;
      loraStatus.value = t("studio.loraListFailed");
    } finally {
      if (turn === loraTurn) loraLoading.value = false;
    }
  };

  const setLoraName = (index, name) => {
    const next = loras.value.map((item) => ({ ...item }));
    if (index < 0 || index >= next.length) return;
    next[index].name = String(name || "");
    patch({ loras: next });
  };
  const removeLora = (index) => {
    const next = loras.value.map((item) => ({ ...item }));
    if (index < 0 || index >= next.length) return;
    next.splice(index, 1);
    patch({ loras: next });
  };
  const setLoraStrength = (index, value) => {
    const next = loras.value.map((item) => ({ ...item }));
    if (index < 0 || index >= next.length) return;
    const num = Number(value);
    next[index].strength = Number.isFinite(num)
      ? Math.max(-100, Math.min(100, Math.round(num * 100) / 100)) : 0;
    patch({ loras: next });
  };
  const stepLora = (index, delta) => {
    const current = Number(loras.value[index]?.strength) || 0;
    setLoraStrength(index, Math.round((current + delta) * 100) / 100);
  };
  const toggleLora = (index) => {
    const next = loras.value.map((item) => ({ ...item }));
    if (index < 0 || index >= next.length) return;
    next[index].enabled = next[index].enabled === false;
    patch({ loras: next });
  };
  const loraStrengthText = (value) => {
    const num = Number(value) || 0;
    return num.toFixed(2);
  };

  /* ---- name picker dropdown (one open at a time) ----
     Each row's select opens a searchable dropdown attached to that row; the
     bottom Add LoRA button appends a row and opens the same dropdown on it.
     The menu is mounted at the node root (inside .icn), so it scales with the
     canvas and moves with the node, and flips upward near the window bottom. */
  const loraSelIndex = ref(null);      // open row index, or null
  const loraSelStyle = ref({});
  const loraSearchEl = ref(null);
  const loraSelName = (index) => loras.value[index]?.name || "";
  const filteredLoraOptions = computed(() => {
    const q = String(loraQuery.value || "").trim().toLowerCase();
    if (!q) return loraOptions.value;
    return loraOptions.value.filter((name) => String(name).toLowerCase().includes(q));
  });
  const loraMenuNote = computed(() => {
    if (loraLoading.value) return t("studio.loraReading");
    if (loraStatus.value) return loraStatus.value;
    if (!loraListed.value) return "";
    if (!loraOptions.value.length) return t("studio.loraLocalNone");
    if (loraQuery.value.trim() && !filteredLoraOptions.value.length) return t("core.noMatchingLora");
    return "";
  });
  const setLoraSearchEl = (el) => { loraSearchEl.value = el; };
  const closeLoraSel = () => {
    loraSelIndex.value = null;
    loraQuery.value = "";
  };
  const openLoraPick = (index, anchor) => {
    if (!anchor) return;
    const root = anchor.closest?.(".icn");
    if (!root) return;
    loraSelIndex.value = index;
    loraQuery.value = "";
    if (!loraListed.value && !loraLoading.value) readLoras(false);
    const rr = root.getBoundingClientRect();
    const scale = root.offsetWidth ? rr.width / root.offsetWidth : 1;
    const ar = anchor.getBoundingClientRect();
    const width = Math.round(Math.max(ar.width / scale, 180));
    const left = Math.round((ar.left - rr.left) / scale);
    loraSelStyle.value = {
      left: left + "px",
      top: menuTopLocal("down", rr, ar, scale, 6, 0) + "px",
      width: width + "px",
    };
    const place = () => {
      const menu = root.querySelector("[data-lora-menu]");
      if (!menu) return;
      const mr = menu.getBoundingClientRect();
      const side = pickMenuSide(ar, mr);
      loraSelStyle.value = {
        left: left + "px",
        top: menuTopLocal(side, rr, ar, scale, 6, mr.height) + "px",
        width: width + "px",
      };
    };
    nextTick(place);
    nextTick(() => loraSearchEl.value?.focus?.());
  };
  const toggleLoraSel = (index, event) => {
    if (loraSelIndex.value === index) { closeLoraSel(); return; }
    const anchor = event?.currentTarget?.closest?.("[data-lora-sel]") || event?.currentTarget;
    const prev = loraSelIndex.value;
    let target = index;
    if (prev != null && prev >= 0 && prev !== index && !String(loras.value[prev]?.name || "")) {
      removeLora(prev);
      if (prev < target) target -= 1;
    }
    loraSelIndex.value = null;
    loraQuery.value = "";
    openLoraPick(target, anchor);
  };
  const pickLoraSel = (name) => {
    const index = loraSelIndex.value;
    if (index == null) return;
    setLoraName(index, name);
    loraSelIndex.value = null;
    loraQuery.value = "";
  };
  const addLora = (event) => {
    loraSelIndex.value = null;
    loraQuery.value = "";
    /* Drop any empty placeholder rows first: clicking Add again while a blank
       row's picker is open must not stack up empty rows. */
    const next = loras.value
      .filter((item) => item && String(item.name || ""))
      .map((item) => ({ ...item }));
    next.push({ name: "", strength: 1, enabled: true });
    const index = next.length - 1;
    const root = event?.currentTarget?.closest?.(".icn") || null;
    const addBtn = event?.currentTarget || null;
    patch({ loras: next });
    nextTick(() => {
      const rows = root ? root.querySelectorAll(".lora-stack li") : [];
      const anchor = rows[index]?.querySelector?.("[data-lora-sel]") || addBtn;
      openLoraPick(index, anchor);
    });
  };

  /* ---- sidebar LoRA card dropped straight onto this stack ----
     The document capture handler normally claims these drops. This
     target-side fallback covers hosts that swallow the capture event
     before it reaches the canvas (and keeps the stack itself the target). */
  const loraDragOver = ref(false);
  const isLoraTransfer = (event) => Array.from(event?.dataTransfer?.types || [])
    .includes("application/x-infcanvas-lora");
  const onLoraDragOver = (event) => {
    if (!isLoraTransfer(event)) return;
    event.preventDefault();
    loraDragOver.value = true;
  };
  const onLoraDragLeave = (event) => {
    if (event.currentTarget?.contains?.(event.relatedTarget)) return;
    loraDragOver.value = false;
  };
  const onLoraDrop = (event) => {
    loraDragOver.value = false;
    if (!isLoraTransfer(event)) return;
    let payload = null;
    try { payload = JSON.parse(String(event.dataTransfer?.getData("application/x-infcanvas-lora") || "")); }
    catch (error) { /* ignore a foreign payload */ }
    if (!payload || typeof payload.name !== "string" || !payload.name) return;
    const next = loras.value.map((item) => ({ ...item }));
    next.push({ name: payload.name, strength: 1, enabled: true });
    patch({ loras: next });
  };

  const loraOnDocDown = (event) => {
    if (loraSelIndex.value == null) return;
    const target = event.target;
    if (target?.closest?.("[data-lora-menu]")) return;
    if (target?.closest?.("[data-lora-sel]")) return;
    closeLoraSel();
  };
  const loraOnDocKey = (event) => {
    if (event.key === "Escape" && loraSelIndex.value != null) closeLoraSel();
  };
  onMounted(() => {
    if (!isLora) return;
    readLoras(false);
    document.addEventListener("pointerdown", loraOnDocDown, true);
    document.addEventListener("keydown", loraOnDocKey, true);
  });
  onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", loraOnDocDown, true);
    document.removeEventListener("keydown", loraOnDocKey, true);
    if (loraMainRO) {
      try { loraMainRO.disconnect(); } catch (error) { /* ignore */ }
      loraMainRO = null;
    }
  });

  return { loras, loraOptions, shortLora, readLoras, loraLoading, loraListed, loraStatus,
    loraQuery, loraSelIndex, loraSelStyle, loraSearchEl, loraSelName, filteredLoraOptions,
    loraMenuNote, setLoraSearchEl, toggleLoraSel, pickLoraSel, closeLoraSel, addLora,
    removeLora, setLoraName, setLoraStrength, stepLora, toggleLora, loraStrengthText,
    enabledTriggers, setLoraMainEl, loraFitBody,
    loraDragOver, onLoraDragOver, onLoraDragLeave, onLoraDrop };
}
