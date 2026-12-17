"use strict";

// Resolve the page and film palette together, before the stylesheet paints.
(() => {
  const root = document.documentElement;
  const valid = value => ["auto", "light", "dark"].includes(value);
  const incoming = new URLSearchParams(location.search).get("theme");
  let preference = valid(incoming) ? incoming : "auto";
  try {
    if (valid(incoming)) localStorage.setItem("edhampy-theme", incoming);
    const saved = localStorage.getItem("edhampy-theme");
    if (valid(saved)) preference = saved;
  } catch { /* A local file can still use a theme for this visit. */ }
  root.dataset.preference = preference;
  root.dataset.theme = preference === "auto"
    ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : preference;
})();
