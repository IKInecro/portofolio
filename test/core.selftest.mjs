import test from "node:test";
import assert from "node:assert/strict";

import {
  buildManifest,
  clampPage,
  docsPerPage,
  formatCounter,
  hashForScreen,
  pageCount,
  paginate,
  progressPercent,
  projectFromFile,
  screenFromHash,
  shotIndex,
  wrapIndex,
} from "../js/core.js";

test("pageCount membulatkan ke atas", () => {
  assert.equal(pageCount(158, 10), 16);
  assert.equal(pageCount(158, 6), 27);
  assert.equal(pageCount(10, 10), 1);
  assert.equal(pageCount(11, 10), 2);
});

test("clampPage menjaga halaman dalam rentang", () => {
  assert.equal(clampPage(99, 158, 10), 15);
  assert.equal(clampPage(-3, 158, 10), 0);
  assert.equal(clampPage(3, 158, 10), 3);
  assert.equal(clampPage(0, 0, 10), 0);
});

test("paginate mengembalikan potongan halaman", () => {
  const items = Array.from({ length: 158 }, (_, i) => i + 1);
  const page = paginate(items, 15, 10);
  assert.equal(page.length, 8);
  assert.equal(page[0], 151);
  assert.equal(paginate(items, 0, 10).length, 10);
  assert.equal(paginate(items, 999, 10).length, 8);
});

test("wrapIndex berputar dua arah", () => {
  assert.equal(wrapIndex(-1, 16), 15);
  assert.equal(wrapIndex(16, 16), 0);
  assert.equal(wrapIndex(0, 16), 0);
  assert.equal(wrapIndex(-17, 16), 15);
  assert.equal(wrapIndex(3, 0), 0);
});

test("formatCounter memberi padding", () => {
  assert.equal(formatCounter(2, 16), "03 / 16");
  assert.equal(formatCounter(0, 2), "01 / 02");
  assert.equal(formatCounter(0, 158, 3), "001 / 158");
});

test("screenFromHash menerima berbagai bentuk", () => {
  assert.equal(screenFromHash("#profile"), "profile");
  assert.equal(screenFromHash("#/org"), "org");
  assert.equal(screenFromHash("#/dokumenter"), "dokumenter");
  assert.equal(screenFromHash("tech"), "tech");
  assert.equal(screenFromHash("#nope"), "menu");
  assert.equal(screenFromHash(""), "menu");
});

test("hashForScreen selalu memakai prefix pagar", () => {
  assert.equal(hashForScreen("menu"), "#menu");
  assert.equal(hashForScreen("org"), "#org");
  assert.equal(hashForScreen("dokumenter"), "#dokumenter");
  assert.equal(hashForScreen("org"), "#org");
  assert.equal(hashForScreen("dokumenter"), "#dokumenter");
});

test("buildManifest membuang duplikat dan urutan dipertahankan", () => {
  const manifest = buildManifest({
    critical: ["a.webp"],
    posters: ["a.webp", "b.webp"],
    docs: ["b.webp", "c.webp"],
    sounds: ["d.wav"],
  });
  assert.deepEqual(manifest, ["a.webp", "b.webp", "c.webp", "d.wav"]);
  assert.deepEqual(buildManifest({}), []);
});

test("progressPercent aman saat total nol", () => {
  assert.equal(progressPercent(0, 0), 100);
  assert.equal(progressPercent(50, 200), 25);
  assert.equal(progressPercent(158, 158), 100);
  assert.equal(progressPercent(0, 158), 0);
});

test("docsPerPage mengikuti breakpoint 1024", () => {
  assert.equal(docsPerPage(1440), 10);
  assert.equal(docsPerPage(1024), 10);
  assert.equal(docsPerPage(1023), 6);
  assert.equal(docsPerPage(390), 6);
});

test("halaman terakhir dokumenter berisi sisa foto", () => {
  const items = Array.from({ length: 158 }, (_, i) => i + 1);
  assert.equal(paginate(items, 15, 10).length, 8);
});

test("nama file project jadi domain", () => {
  assert.equal(projectFromFile("marcoflow-pages-dev(1).png"), "marcoflow.pages.dev");
  assert.equal(projectFromFile("beasiswa-mncu-ac-id(2).png"), "beasiswa.mncu.ac.id");
  assert.equal(projectFromFile("marcocake-pages-dev(2).png"), "marcocake.pages.dev");
});

test("shotIndex membaca suffix (1) dan (2)", () => {
  assert.equal(shotIndex("marcoflow-pages-dev(1).png"), 0);
  assert.equal(shotIndex("marcoflow-pages-dev(2).png"), 1);
  assert.equal(shotIndex("fallback.png"), 0);
});

test("hash arcade dikenali router", () => {
  assert.equal(screenFromHash("#arcade"), "arcade");
  assert.equal(hashForScreen("arcade"), "#arcade");
});
