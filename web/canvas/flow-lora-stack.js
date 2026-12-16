/* LoRA stack node: the per-node model list (add / remove / weight / enable),
   trigger-word read-back (trainedWords from each LoRA's sidecar json), and
   the searched name list rendered inside the node card itself, styled with
   the same dark bottom-sheet CSS as the Studio composer. Extracted
   from flow-node-view.js (core-module split, 2026-11-22). */
import { Vue as VueNS } from "./vendor/vueflow.bundle.mjs";
import { ensureLoraMeta, combinedTriggers } from "./lora-meta.js";
import { shortName as loraShortName } from "./studio-image.js";

const { computed, ref, watch, onMounted } = VueNS;

export function useLoraStack({ data, patch, NS, t, isLora }) {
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
  const loraSummary = computed(() => {
    const active = loras.value.filter((item) => item && item.enabled !== false && item.name);
    if (active.length) return active.map((item) => shortLora(item.name)).join(", ");
    return loras.value.length ? t("core.loraNoneEnabled") : t("core.noLoraAddedYet");
  });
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
  if (isLora) onMounted(() => { readLoras(false); });
  const addLora = (name) => {
    const clean = String(name || "");
    if (!clean || loras.value.some((item) => item.name === clean)) return;
    const next = loras.value.map((item) => ({ ...item }));
    next.push({ name: clean, strength: 1, enabled: true });
    patch({ loras: next });
    loraQuery.value = "";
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
  /* ---- searched add-list shown under the stack inside the node ---- */
  const loraFree = computed(() => {
    const used = new Set(loras.value.map((item) => item?.name).filter(Boolean));
    return loraOptions.value.filter((name) => !used.has(name));
  });
  const loraChoices = computed(() => {
    const q = String(loraQuery.value || "").trim().toLowerCase();
    return loraFree.value.filter((name) => !q || String(name).toLowerCase().includes(q));
  });
  const loraNote = computed(() => {
    if (loraLoading.value) return "";
    if (loraStatus.value) return loraStatus.value;
    if (!loraListed.value) return "";
    if (!loraOptions.value.length) return t("studio.loraLocalNone");
    if (!loraFree.value.length) return t("studio.loraAllUsed");
    if (loraQuery.value.trim() && !loraChoices.value.length) return t("core.noMatchingLora");
    return "";
  });
  return { loras, loraSummary, shortLora, loraOptions, loraQuery, loraLoading, loraListed, loraStatus,
    loraFree, loraChoices, loraNote, readLoras, addLora, removeLora, setLoraStrength, stepLora,
    toggleLora, loraStrengthText, enabledTriggers };
}
