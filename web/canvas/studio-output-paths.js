/* Studio generated-file save prefixes.
   Every Studio output is saved directly under infcanvas/ in ComfyUI's output
   root: infcanvas/<model display name with spaces as underscores>[_<feature>]_<YYYYMMDDHHMMSS>.
   ComfyUI appends its own counter and trailing underscore, so a run ends up as
   e.g. output/infcanvas/FLUX_3_Klein_20261220035754_00001_.png.
   Kept in one dependency-free module so all builders agree on the rule. */

/* Wall-clock stamp: year month day hour minute second, zero-padded, no dashes.
   Generated at graph-build time so every save node in one run shares it. */
const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

/* Model display name (+ optional feature tag) -> save prefix.
   Spaces become underscores; characters unsafe in a filename are dropped,
   while letters, digits, underscore, dash and dot are kept (model names such
   as Qwen Image 2.1 rely on the dot). The feature tag goes after the name
   with a single underscore, then the timestamp. */
export const outPrefix = (name, feature = "") => {
  const safe = String(name ?? "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_.-]/gu, "");
  const tag = String(feature ?? "").trim().replace(/^_+/, "");
  const base = `${safe || "model"}${tag ? "_" + tag : ""}`;
  return `infcanvas/${base}_${stamp()}`;
};
