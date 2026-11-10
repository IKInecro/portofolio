# Arcade Layout & Motion Revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recompose all five portfolio screens and animate every navigation, tab, filter, pagination, and lightbox transition with a shared, reduced-motion-safe motion layer.

**Architecture:** Add a small `js/motion.js` Motion Director (WAAPI plus pure helpers), wire it into the existing router/controllers, and upgrade layout with CSS tokens and per-screen composition. No new runtime dependencies, no scroll, no content changes.

**Tech Stack:** HTML, CSS custom properties, vanilla JS ES modules, Web Animations API, Node self-tests.

**Spec:** `docs/superpowers/specs/2026-11-10-arcade-layout-motion-revamp-design.md`

## Global Constraints

- Satu halaman HTML, zero-build, tanpa dependency runtime.
- Tanpa scroll halaman maupun panel. Layout tetap `100dvh` + `overflow: hidden`.
- Konten dan teks isi tidak berubah. Tidak ada teks hiasan tanpa fungsi.
- Tidak memakai `//` di teks UI.
- Lima layar dan alur navigasi tetap.
- Semua animasi hanya `transform` dan `opacity`.
- `prefers-reduced-motion: reduce` mematikan animasi dan langsung menampilkan state akhir.
- Mobile 320×568 sampai desktop harus tanpa overlap dan tanpa scroll.
- Tidak push sebelum diminta.
- Perubahan working tree yang sudah ada di luar lingkup tidak boleh di-commit.

## Review Focus

- Spam klik/back saat transisi berjalan: tidak boleh ada dua layar aktif atau hash kacau.
- Reduced motion: konten tidak boleh tertinggal `opacity: 0` atau `transform` tersembunyi.
- 320×568: menu, profile, tech, dan dokumenter tidak boleh overflow atau saling menimpa.
- Keyboard: fokus harus selalu terlihat setelah outline global diubah.
- Lightbox saat route berubah: `app.inert` tidak boleh tertinggal dan Esc harus menutup lightbox lebih dulu.

---

### Task 1: Motion tokens dan modul Motion Director

**Files:**
- Create: `js/motion.js`
- Modify: `css/style.css` (`:root`, hapus animasi CSS layar lama)
- Create: `test/motion.selftest.mjs`
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Produces:
  - `screenMotion(direction: "forward" | "back") -> { enterX: number, exitX: number }`
  - `staggerIndex(index: number, limit?: number) -> number`
  - `motionAllowed() -> boolean`
  - `lockNav() -> void`, `unlockNav() -> void`, `isNavLocked() -> boolean`
  - `transitionScreen(prevEl, nextEl, direction?: "forward" | "back") -> Promise<void>`
  - `staggerIn(container, selector, limit?: number) -> void`
  - `swapPanel(element, update: () => void, options?: { x?: number, y?: number }) -> Promise<void>`
  - `pulse(element) -> void`

- [ ] **Step 1: Tulis test motion yang gagal**

Buat `test/motion.selftest.mjs`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import {
  screenMotion,
  staggerIndex,
  motionAllowed,
  lockNav,
  unlockNav,
  isNavLocked,
  transitionScreen,
  swapPanel,
} from "../js/motion.js";

test("arah transisi forward dan back", () => {
  assert.deepEqual(screenMotion("forward"), { enterX: 28, exitX: -18 });
  assert.deepEqual(screenMotion("back"), { enterX: -28, exitX: 18 });
});

test("stagger dibatasi delapan item", () => {
  assert.equal(staggerIndex(0, 8), 0);
  assert.equal(staggerIndex(7, 8), 7);
  assert.equal(staggerIndex(20, 8), 7);
});

test("nav lock bisa dibuka tutup", () => {
  unlockNav();
  assert.equal(isNavLocked(), false);
  lockNav();
  assert.equal(isNavLocked(), true);
  unlockNav();
});

test("reduced motion mematikan animasi", async () => {
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  assert.equal(motionAllowed(), false);
  let calls = 0;
  const el = { animate: () => { calls += 1; return { finished: Promise.resolve(), cancel() {} }; } };
  await transitionScreen({ animate: el.animate }, el, "forward");
  await swapPanel(el, () => {});
  assert.equal(calls, 0);
  delete globalThis.window;
});

test("swapPanel tetap menjalankan update tanpa Web Animations API", async () => {
  let updated = false;
  await swapPanel({}, () => { updated = true; });
  assert.equal(updated, true);
});
```

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("css punya token motion", () => {
  for (const token of ["--t-fast", "--t-base", "--t-slow", "--ease-out", "--ease-spring"]) {
    assert.match(css, new RegExp(token.replace("-", "\\-")));
  }
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/motion.selftest.mjs && node test/ui.selftest.mjs`
Expected: FAIL karena `js/motion.js` belum ada / token belum ada.

- [ ] **Step 3: Implementasikan `js/motion.js`**

Implementasi wajib memakai nilai persis: `enterX`/`exitX` dari test, durasi layar 300ms, durasi masuk panel 220ms, stagger step 35ms, dan `limit` default 8.

Aturan implementasi:
- `motionAllowed()` membaca `window.matchMedia("(prefers-reduced-motion: reduce)")`; kembalikan `true` bila `window` tidak ada.
- `transitionScreen` memakai `Element.animate` dengan `fill: "both"`, lalu `cancel()` setelah selesai. Bila `motionAllowed()` false atau `animate` tidak tersedia, langsung return.
- `staggerIn` memberi animasi `opacity 0 -> 1` dan `translateY(10px) -> 0` ke maksimal `limit` item pertama; item lain langsung terlihat.
- `swapPanel` animasi keluar `opacity 1 -> 0` + `translate(x/2, y/2)`, jalankan `update()`, lalu animasi masuk. Bila animasi tidak tersedia, tetap jalankan `update()`.
- `pulse` memakai `element.animate` scale `1 -> 0.96 -> 1` selama 140ms; no-op tanpa API.

- [ ] **Step 4: Tambahkan token dan bersihkan animasi layar lama di CSS**

Di `:root` tambahkan:

```css
--t-fast: 120ms;
--t-base: 220ms;
--t-slow: 300ms;
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--ease-in: cubic-bezier(0.7, 0, 0.84, 0);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
```

Hapus `animation: screen-in ...` dari `.screen.is-active` dan `animation: screen-out ...` dari `.screen.is-leaving`. Hapus keyframes `screen-in`/`screen-out` hanya jika tidak dipakai selector lain.

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `node test/motion.selftest.mjs && node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add js/motion.js css/style.css test/motion.selftest.mjs test/ui.selftest.mjs
git commit -m "feat: tambah motion director dan token animasi"
```

---

### Task 2: Sambungkan Motion Director ke router

**Files:**
- Modify: `js/main.js` (import, `setScreen`, `go`, `back`, `onGlobalKeydown`, `initSwipe`, `initRouter`)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: semua API dari Task 1.
- Produces: `setScreen` menjadi async dan mengunci navigasi; `go()` mengembalikan Promise.

- [ ] **Step 1: Tulis test integrasi router yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("router memakai motion director dan nav lock", () => {
  assert.match(main, /from "\.\/motion\.js"/);
  assert.match(main, /transitionScreen/);
  assert.match(main, /isNavLocked/);
  assert.match(main, /staggerIn/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena `main.js` belum mengimpor `motion.js`.

- [ ] **Step 3: Implementasikan integrasi router**

Perubahan `js/main.js`:
- Import `transitionScreen`, `staggerIn`, `isNavLocked`, `lockNav`, `unlockNav`, `pulse` dari `./motion.js`.
- `setScreen(next, { silent, direction })` menjadi `async`.
- Di awal `setScreen`: return `false` bila `isNavLocked()` atau elemen tujuan tidak ada. Setelah valid, panggil `lockNav()`.
- Toggle `is-leaving` / `is-active` seperti sekarang, lalu bila `silent` false panggil `await transitionScreen(prevEl, nextEl, direction)`.
- Set `current`, `updateChrome`, SFX, fokus, dan panggil enter handler setelah animasi selesai.
- Di akhir selalu `unlockNav()` dan return `true`.
- `go()` menjadi async: bila `setScreen` return `false`, jangan ubah hash. Bila berhasil, panggil `updateHash`.
- `back()` tidak boleh memanggil `history.back()` saat `isNavLocked()`.
- `onGlobalKeydown` dan `initSwipe` return lebih awal saat `isNavLocked()`.
- `initRouter` tetap memakai jalur langsung tanpa animasi untuk layar awal.

- [ ] **Step 4: Jalankan test runtime dan UI**

Run: `node test/main.runtime.mjs && node test/ui.selftest.mjs`
Expected: PASS. Bila stub DOM kurang, tambahkan hanya method yang dibutuhkan ke stub, jangan mengubah perilaku produksi.

- [ ] **Step 5: Verifikasi manual cepat**

Buka `index.html`, klik menu cepat berkali-kali, lalu back. Expected: hanya satu layar aktif, tidak ada error konsol, hash kembali benar.

- [ ] **Step 6: Commit**

```bash
git add js/main.js test/ui.selftest.mjs test/main.runtime.mjs
git commit -m "feat: animasikan perpindahan layar dan kunci navigasi"
```

---

### Task 3: Shell global dan Menu arcade

**Files:**
- Modify: `index.html` (menu rows)
- Modify: `css/style.css` (shell, menu, fokus)
- Modify: `js/main.js` (`initMenu` enter handler)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `staggerIn` dari Task 1.
- Produces: menu row punya `.menu-index` dan `.menu-arrow`; `initMenu` animasi stagger 5 baris.

- [ ] **Step 1: Tulis test markup dan fokus yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("menu punya nomor urut dan fokus terlihat", () => {
  assert.equal((html.match(/class="menu-index"/g) || []).length, 5);
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*3px solid/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena `.menu-index` dan outline fokus belum ada.

- [ ] **Step 3: Ubah markup menu**

Untuk setiap `.menu-row`, tambahkan sebelum `.menu-label`:

```html
<span class="menu-index" aria-hidden="true">01</span>
```

Gunakan `01` sampai `05` berurutan. Tambahkan setelah label:

```html
<span class="menu-arrow" aria-hidden="true">→</span>
```

- [ ] **Step 4: Recompose shell dan menu di CSS**

- Kembalikan fokus terlihat: hapus aturan global yang mematikan `outline`, lalu tambahkan `:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }`.
- `.menu-stage` desktop menjadi grid dua kolom: judul kiri, daftar kanan; `max-width` sekitar 1100px.
- `.menu-row` desktop menjadi grid `auto minmax(0, 1fr) auto`, dengan gap dan padding konsisten.
- `.menu-index` memakai font mono, ukuran kecil, warna aksen; `.menu-arrow` mendorong ke kanan.
- Hover/fokus baris: `transform: translate(-3px, -3px)`, shadow lebih tebal, border aksen.
- Mobile ≤640px: satu kolom, judul di atas, lima baris tetap muat 320×568.
- Tambahkan padding `env(safe-area-inset-*)` pada `.app` atau `.chrome` tanpa mengubah `100dvh`.

- [ ] **Step 5: Animasi masuk menu**

Di `registerEnter("menu", ...)` pada `initMenu`, setelah `highlightRow(0)`, panggil:

```js
staggerIn(list, ".menu-row", 5);
```

- [ ] **Step 6: Jalankan test dan verifikasi layout**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

Verifikasi browser di 320×568 dan 1280×720: menu tidak scroll, lima baris terlihat, fokus keyboard terlihat.

- [ ] **Step 7: Commit**

```bash
git add index.html css/style.css js/main.js test/ui.selftest.mjs
git commit -m "feat: compose ulang shell dan menu arcade"
```

---

### Task 4: Profile recompose dan entrance stagger

**Files:**
- Modify: `css/style.css` (profile)
- Modify: `js/main.js` (`renderProfile`)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `staggerIn` dari Task 1.
- Produces: `renderProfile()` animasi stagger untuk intro dan sosial.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("profile memakai stagger saat masuk", () => {
  const block = main.match(/function renderProfile\(\)[\s\S]*?\n}/);
  assert.ok(block);
  assert.match(block[0], /staggerIn/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena `renderProfile` belum memanggil `staggerIn`.

- [ ] **Step 3: Recompose CSS profile**

- Desktop: `.profile-stage` grid `clamp(240px, 26vw, 320px) minmax(0, 1fr)` dengan gap konsisten.
- Tambahkan aksen sudut pada `#profileCard` memakai pseudo-element, tanpa teks baru.
- Rapikan jarak headline, bio card, dan pill agar tidak melebihi tinggi layar.
- Mobile ≤640px: satu kolom, kartu foto lebih ringkas, bio tetap terbaca, dua pill tetap terlihat.
- Jangan mengubah struktur data atau menambah teks.

- [ ] **Step 4: Animasi masuk profile**

Di `renderProfile()` setelah `setPageDots(1, 0)`, panggil:

```js
staggerIn(document.querySelector(".profile-intro"), ":scope > *", 6);
staggerIn(document.querySelector(".profile-card-socials"), ".social-icon-btn", 4);
```

- [ ] **Step 5: Jalankan test dan verifikasi**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

Verifikasi 360×640 dan 1280×720: tidak scroll, kartu tidak menutupi bio, sosial tetap terlihat.

- [ ] **Step 6: Commit**

```bash
git add css/style.css js/main.js test/ui.selftest.mjs
git commit -m "feat: compose ulang profil dan entrance stagger"
```

---

### Task 5: Porto stage dan lightbox animation

**Files:**
- Modify: `js/main.js` (`stepPoster`, rail click)
- Modify: `css/style.css` (stage HUD, lightbox masuk)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `swapPanel` dari Task 1.
- Produces: ganti poster memakai `swapPanel(stage, renderPoster, { x: delta * 22 })`.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("porto memakai swapPanel dan lightbox dianimasikan", () => {
  assert.match(main, /swapPanel/);
  assert.match(css, /lightbox-in/);
  assert.match(main, /app\.inert = true/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena `swapPanel` dan keyframe `lightbox-in` belum ada.

- [ ] **Step 3: Implementasikan transisi poster**

- `stepPoster(delta)` menjadi async; setelah `posterIndex` berubah dan SFX diputar, panggil `await swapPanel(document.getElementById("posterStage"), renderPoster, { x: delta * 22 })`.
- Rail click: bungkus `renderPoster()` dengan `swapPanel` dan arah `x` sesuai `index > posterIndex ? 22 : -22`.

- [ ] **Step 4: Animasi lightbox dan rapikan stage**

- Tambahkan keyframe `lightbox-in`: `opacity 0 -> 1`, `transform scale(0.94) -> 1`.
- Terapkan pada `#lightbox:not([hidden]) .lightbox-figure` dengan durasi `--t-base` dan `--ease-out`.
- Rapikan stage Porto: caption/HUD sejajar, rail tidak menutupi stage, panah tetap terlihat di mobile.

- [ ] **Step 5: Jalankan test dan verifikasi**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

Verifikasi 360×640 dan 1280×720: next/prev poster bergerak, lightbox buka/tutup tanpa sisa `opacity: 0`.

- [ ] **Step 6: Commit**

```bash
git add js/main.js css/style.css test/ui.selftest.mjs
git commit -m "feat: animasikan poster dan lightbox"
```

---

### Task 6: Tech tab, filter, dan layout inventory

**Files:**
- Modify: `js/main.js` (`setTechTab`, filter handler)
- Modify: `css/style.css` (tabs, chips, panel enter)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `staggerIn`, `motionAllowed` dari Task 1.
- Produces: `setTechTab` animasi panel; filter memanggil stagger kartu.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("tech memakai staggered panel dan filter", () => {
  const tabBlock = main.match(/function setTechTab\([\s\S]*?\n}/);
  assert.ok(tabBlock);
  assert.match(tabBlock[0], /staggerIn/);
  assert.match(main, /tech-filter-btn/);
  assert.match(css, /max-width:\s*640px\)[\s\S]*?repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena `setTechTab` belum memanggil `staggerIn`.

- [ ] **Step 3: Implementasikan animasi tab dan filter**

- `setTechTab` tetap toggle class/hidden, lalu panggil `staggerIn(nextPanel, ".tech-icon-card, .quest-card", 8)`.
- Tambahkan CSS `.tech-panel.is-active { animation: panel-enter var(--t-base) var(--ease-out) both; }` dengan keyframe `opacity 0 -> 1`, `transform translateY(8px) -> 0`.
- Filter handler setelah hide/show memanggil `staggerIn(grid, ".tech-icon-card", 8)` dan `pulse(btn)`.
- Pertahankan perbaikan grid: desktop 6 kolom, mobile 4 kolom, `grid-auto-rows: minmax(0, 1fr)`, tanpa `overflow-y: auto`.

- [ ] **Step 4: Rapikan segmented tabs dan filter chips**

- Tabs menjadi satu baris segmented control dengan border dan radius neo-brutalist konsisten.
- Filter chips responsif; di 320px tetap dua baris dan tidak memotong teks.
- Pastikan `#screen-tech` tetap `overflow: hidden`.

- [ ] **Step 5: Jalankan test dan verifikasi**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

Verifikasi di 320×568, 360×640, 1280×720: tab/filter berubah, tidak ada overlap, tidak ada scroll.

- [ ] **Step 6: Commit**

```bash
git add js/main.js css/style.css test/ui.selftest.mjs
git commit -m "feat: animasikan tech tab dan filter"
```

---

### Task 7: Organization dan Dokumenter pagination animation

**Files:**
- Modify: `js/main.js` (`stepOrg`, `stepPage`, `renderDocs`)
- Modify: `css/style.css` (org card, docs thumb, page enter)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `swapPanel`, `staggerIn` dari Task 1.
- Produces: `stepOrg` dan `stepPage` memakai `swapPanel`; `renderDocs` memakai stagger.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("org dan dokumenter memakai transisi halaman", () => {
  assert.match(main, /function renderDocs[\s\S]*?staggerIn/);
  assert.match(main, /stepOrg[\s\S]*?swapPanel/);
  assert.match(main, /stepPage[\s\S]*?swapPanel/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena transisi belum dipasang.

- [ ] **Step 3: Implementasikan transisi halaman**

- `stepOrg`: bungkus `renderOrg()` dengan `await swapPanel(orgGrid, renderOrg, { x: delta * 22 })`.
- `stepPage`: bungkus `renderDocs()` dengan `await swapPanel(docsGrid, renderDocs, { x: delta * 22 })`.
- `renderDocs` setelah `replaceChildren` panggil `staggerIn(grid, ".doc-thumb", 8)`.
- `renderOrg` setelah toggle aktif panggil `staggerIn(grid, ".org-card.is-active", 1)`.

- [ ] **Step 4: Polish visual org dan dokumen**

- Kartu org: animasi masuk rotasi kecil, foto `scale(1.03)` saat hover, badge tetap terbaca.
- Grid dokumen: 3×2 mobile, 4×3 desktop, thumbnail hover zoom, border aksen pada fokus.
- Counter ikut fade singkat saat halaman berubah.

- [ ] **Step 5: Jalankan test dan verifikasi**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

Verifikasi 360×640 dan 1280×720: ganti halaman org/docs tidak scroll dan tidak ada gambar tertinggal kosong.

- [ ] **Step 6: Commit**

```bash
git add js/main.js css/style.css test/ui.selftest.mjs
git commit -m "feat: animasikan pagination organisasi dan dokumenter"
```

---

### Task 8: Polish interaksi, aksesibilitas, dan verifikasi penuh

**Files:**
- Modify: `css/style.css` (hover, focus, reduced motion)
- Modify: `js/main.js` (lightbox focus, SFX transisi)
- Modify: `test/ui.selftest.mjs`
- Modify: `docs/superpowers/plans/2026-11-10-arcade-layout-motion-revamp.md` (checklist)

**Interfaces:**
- Consumes: seluruh task sebelumnya.
- Produces: tidak ada API baru; hanya penyelesaian perilaku.

- [ ] **Step 1: Tulis test akhir yang gagal**

Tambahkan ke `test/ui.selftest.mjs`:

```js
test("reduced motion dan fokus tetap aman", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
  assert.doesNotMatch(css, /:focus-visible\s*\{[^}]*outline:\s*none/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal bila fokus masih dimatikan**

Run: `node test/ui.selftest.mjs`
Expected: PASS hanya setelah aturan fokus dibersihkan.

- [ ] **Step 3: Polish final**

- Pastikan hover lift hanya untuk `(hover: hover)`.
- Pastikan `prefers-reduced-motion` tidak menyisakan `animation-fill-mode` yang membuat elemen tak terlihat.
- Tambahkan SFX `page` pada pergantian tab/filter jika belum ada.
- Lightbox: Esc tetap menutup lightbox lebih dulu; fokus kembali ke pemicu.
- Cek semua `button` punya label aksesibel.

- [ ] **Step 4: Jalankan seluruh test**

Run:

```bash
for f in test/*.mjs; do node "$f" || exit 1; done
```

Expected: semua exit 0.

- [ ] **Step 5: Verifikasi matrix browser**

Cek manual atau Playwright di: 320×568, 360×640, 390×844, 768×1024, 1280×720, 1366×640, 640×360 landscape.

Untuk setiap ukuran:
- buka menu dan kelima layar;
- ganti tab tech, semua filter, next/prev poster/org/docs;
- buka/tutup lightbox;
- cek tidak ada scroll, tidak ada kartu overlap, tidak ada elemen transparan tertinggal;
- aktifkan reduced-motion dan ulangi;
- uji Tab, Enter, panah, Esc.

- [ ] **Step 6: Update checklist plan dan commit final**

Tandai semua langkah yang selesai di file plan ini, lalu:

```bash
git add css/style.css js/main.js js/motion.js index.html test/motion.selftest.mjs test/ui.selftest.mjs docs/superpowers/plans/2026-11-10-arcade-layout-motion-revamp.md
git commit -m "feat: selesaikan revamp layout dan motion arcade"
```

Jangan push.
