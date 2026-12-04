export const SCREEN_IDS = ["menu", "profile", "porto", "tech", "arcade", "org", "dokumenter"];

export function wrapIndex(index, length) {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

export function pageCount(total, perPage) {
  if (perPage <= 0) return 0;
  return Math.ceil(total / perPage);
}

export function clampPage(page, total, perPage) {
  const last = Math.max(0, pageCount(total, perPage) - 1);
  return Math.min(Math.max(page, 0), last);
}

export function paginate(items, page, perPage) {
  const safePage = clampPage(page, items.length, perPage);
  const start = safePage * perPage;
  return items.slice(start, start + perPage);
}

export function formatCounter(index, total, pad = 2) {
  return `${String(index + 1).padStart(pad, "0")} / ${String(total).padStart(pad, "0")}`;
}

export function screenFromHash(hash) {
  let id = String(hash || "")
    .replace(/^#/, "")
    .replace(/^\//, "")
    .toLowerCase();
  // #menu-<slug>: URL menu mengingat layar terakhir, jadi buka layar itu.
  if (id.startsWith("menu-")) id = id.slice(5);
  return SCREEN_IDS.includes(id) ? id : "menu";
}

export function hashForScreen(screen) {
  return `#${screen}`;
}

export function buildManifest({ critical = [], posters = [], docs = [], sounds = [] } = {}) {
  const seen = new Set();
  const manifest = [];
  for (const path of [...critical, ...posters, ...docs, ...sounds]) {
    if (!path || seen.has(path)) continue;
    seen.add(path);
    manifest.push(path);
  }
  return manifest;
}

export function progressPercent(done, total) {
  if (total <= 0) return 100;
  return Math.min(100, Math.round((done / total) * 100));
}

export function docsPerPage(width) {
  return width >= 1024 ? 10 : 6;
}

export function projectFromFile(fileName) {
  return String(fileName || "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/\(\d+\)$/, "")
    .replace(/-/g, ".")
    .toLowerCase();
}

export function shotIndex(fileName) {
  const match = String(fileName || "").match(/\((\d+)\)\.[a-z0-9]+$/i);
  if (!match) return 0;
  return Math.max(0, Number(match[1]) - 1);
}
