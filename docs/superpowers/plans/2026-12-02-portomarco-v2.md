# Portomarco V2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bangun layar ARCADE PROYEK + upgrade total loader, menu, tech, dokumenter, dan interaksi portofolio game tanpa mengubah palet dan tanpa dependency baru.

**Architecture:** Tetap zero-build vanilla. Konten baru jadi data di `js/data.js`, helper murni di `js/core.js`, kontroler layar di modul baru (`js/audio.js`, `js/projects.js`, `js/logo.js`, `js/tech.js`, `js/tour.js`, `js/docs.js`). Router dan bootstrap tetap di `js/main.js`.

**Tech Stack:** HTML, CSS custom, ES modules vanilla, Node `node:test`, Playwright untuk verifikasi visual.

**Spec:** `docs/superpowers/specs/2026-12-02-portomarco-v2-design.md`

## Global Constraints

- Satu halaman HTML, zero-build, tanpa framework/bundler/dependency runtime baru.
- Palet tetap: `#FAFAFA`, `#111111`, `#FACC15`, `#FF4D8D`, `#0038FF`, `#22C55E`, `#FF5500`.
- Font tetap: Oswald, Space Grotesk, JetBrains Mono.
- Tidak ada `//` di teks UI.
- Tidak ada scroll halaman; tiap layar muat satu viewport (320×568 s.d. 1366×640).
- Konten lama dipertahankan: 16 poster, 8 skill, 4 organisasi, 158 foto.
- BARU: 5 `WEB_PROJECTS`, masing-masing 2 screenshot, tombol demo saja (tanpa link source).
- Semua 18 kartu tech icon tetap dirender (test `ui` menghitung grid tech).
- Tech screen tetap bertema gelap cyber; layar lain tetap paper/ink.
- `prefers-reduced-motion` wajib dihormati: tanpa loop animasi, transisi langsung.
- Deploy target `portomarco.pages.dev`; jangan deploy/push tanpa perintah.

## Review Focus

- Gambar screenshot project gagal dimuat (offline / 404): kartu tetap menampilkan nama, tagline, dan tombol; tidak ada ikon rusak.
- Tab screenshot project diklik berkali-kali cepat: state `aria-selected` dan kelas aktif tetap sinkron, tidak ada dua gambar aktif.
- Modal detail tech dibuka lalu user menekan Esc / tombol MENU: modal tertutup dan fokus kembali ke kartu asal; focus trap tidak melepas fokus ke background.
- Autoplay tour + interaksi user bersamaan: tour berhenti pada interaksi pertama dan tidak melanjutkan setelahnya.
- Reduced motion aktif: logo menu tetap tampil statis (huruf terlihat di posisi tetap), tidak ada `requestAnimationFrame` yang jalan terus.
- Screenshot project menutupi nama/tagline di layar 320×568: kartu tidak boleh overflow dan tombol BUKA SITE tetap terlihat.

---

### Task 1: Data project, helper core, dan aset screenshot

**Files:**
- Modify: `scripts/build_assets.py` (tambah `build_project_shots`, konstanta `PROJECT_SHOT_WIDTH`/`PROJECT_SHOT_QUALITY`, `PROJECT_SHOTS` dir)
- Create: `assets/projects/*.webp` (dari `assets/web/*.png`, via `python3 scripts/build_assets.py`)
- Modify: `js/data.js` (tambah `WEB_PROJECTS`)
- Modify: `js/core.js` (tambah `projectFromFile`, `shotIndex`)
- Test: `test/data.selftest.mjs` (tambah assertion `WEB_PROJECTS`)
- Test: `test/core.selftest.mjs` (tambah `projectFromFile`, `shotIndex`)

**Interfaces:**
- Produces:
  - `WEB_PROJECTS: Array<{ id: string, name: string, domain: string, url: string, tagline: string, stack: string[], shots: [string, string], accent: string }>`
  - `projectFromFile(fileName: string): string` — `"marcoflow-pages-dev(1).png"` → `"marcoflow.pages.dev"`
  - `shotIndex(fileName: string): number` — `"...(2).png"` → `1` (0-based), tanpa suffix → `0`

- [ ] **Step 1: Tambah test data yang gagal**

Di `test/data.selftest.mjs`, import `WEB_PROJECTS` dari `../js/data.js`, lalu tambahkan:

```js
test("lima project web lengkap dengan dua screenshot", () => {
  assert.equal(WEB_PROJECTS.length, 5);
  const domains = WEB_PROJECTS.map((p) => p.domain);
  assert.deepEqual(domains, [
    "marcoflow.pages.dev",
    "beaofficial.pages.dev",
    "beasiswa.mncu.ac.id",
    "marcocake.pages.dev",
    "boothtag.pages.dev",
  ]);
  for (const project of WEB_PROJECTS) {
    assert.equal(project.shots.length, 2, `${project.id} shot`);
    for (const shot of project.shots) {
      assert.ok(existsSync(join(root, shot)), shot);
    }
    assert.ok(project.url.startsWith("https://"), project.url);
    assert.ok(project.stack.length > 0, `${project.id} stack`);
  }
});
```

- [ ] **Step 2: Jalankan test data, pastikan gagal**

Run: `node --test test/data.selftest.mjs`
Expected: FAIL karena `WEB_PROJECTS` tidak diekspor.

- [ ] **Step 3: Tambah test core yang gagal**

Di `test/core.selftest.mjs`, import `projectFromFile` dan `shotIndex`, lalu:

```js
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
```

- [ ] **Step 4: Jalankan test core, pastikan gagal**

Run: `node --test test/core.selftest.mjs`
Expected: FAIL karena `projectFromFile`/`shotIndex` tidak diekspor.

- [ ] **Step 5: Implementasi helper di `js/core.js`**

Signature: `export function projectFromFile(fileName)` dan `export function shotIndex(fileName)`. `projectFromFile` buang ekstensi dan suffix `(n)`, ganti `-` jadi `.`, lowercase. `shotIndex` ambil digit di dalam `(...)`, kurangi 1; tanpa suffix kembalikan `0`.

- [ ] **Step 6: Tambah `build_project_shots` di `scripts/build_assets.py`**

Konstanta `PROJECT_SHOTS = ASSETS / "projects"`, `PROJECT_SHOT_WIDTH = 960`, `PROJECT_SHOT_QUALITY = 62`. Fungsi membaca `ASSETS / "web"` `*.png` (harus 10 file; gagal dengan pesan jika bukan 10), konversi nama `a-b(1).png` → `a-b-1.webp`, simpan ke `assets/projects/`, pakai `resize_webp`. Panggil dari `main()` setelah `build_images()`.

- [ ] **Step 7: Tambah `WEB_PROJECTS` di `js/data.js`**

Isi persis (konstanta objek, `shots` memakai file hasil Step 6):

| id | name | domain | url | tagline | stack | shots | accent |
|---|---|---|---|---|---|---|---|
| `marcoflow` | MarcoFlow | marcoflow.pages.dev | https://marcoflow.pages.dev | Editor flowchart di browser: susun algoritma, jalankan debugger langkah-per-langkah, terjemahkan ke 27 bahasa. | React 19, TypeScript, Vite, Zustand, CodeMirror 6 | `assets/projects/marcoflow-pages-dev-1.webp`, `...-2.webp` | `#0038FF` |
| `bea` | BEA Official | beaofficial.pages.dev | https://beaofficial.pages.dev | Akademi manajemen terintegrasi: profil, program, dan alur pendaftaran dalam satu halaman. | HTML, JavaScript, CSS, Cloudflare Pages | `assets/projects/beaofficial-pages-dev-1.webp`, `...-2.webp` | `#FACC15` |
| `beasiswa` | Beasiswa MNCU | beasiswa.mncu.ac.id | https://beasiswa.mncu.ac.id | Landing pendaftaran MNCU Future Leader Scholarship 2027, beasiswa sarjana sampai 100 persen. | PHP, Laravel Blade, Vite | `assets/projects/beasiswa-mncu-ac-id-1.webp`, `...-2.webp` | `#FF4D8D` |
| `marcocake` | Marco Cake | marcocake.pages.dev | https://marcocake.pages.dev | Situs booth MARCO CAKE di Lobby MNC University: menu, info booth, dan alur pesanan. | HTML, CSS, JavaScript | `assets/projects/marcocake-pages-dev-1.webp`, `...-2.webp` | `#FF5500` |
| `boothtag` | Booth MNCU | boothtag.pages.dev | https://boothtag.pages.dev | Photobooth multi-foto dengan frame PNG transparan yang bisa dicetak langsung. | JavaScript, CSS, PHP, Cloudflare Workers | `assets/projects/boothtag-pages-dev-1.webp`, `...-2.webp` | `#22C55E` |

- [ ] **Step 8: Bangun aset**

Run: `python3 scripts/build_assets.py`
Expected: log `images: 158 thumbs, 16 posters` lalu `project shots: 10 files`.

- [ ] **Step 9: Jalankan test data dan core**

Run: `node --test test/data.selftest.mjs test/core.selftest.mjs`
Expected: PASS semua.

- [ ] **Step 10: Commit**

```bash
git add scripts/build_assets.py js/data.js js/core.js test/data.selftest.mjs test/core.selftest.mjs assets/projects
git commit -m "feat: data lima project web dan aset screenshot"
```

---

### Task 2: Ekstrak audio ke `js/audio.js`

**Files:**
- Create: `js/audio.js`
- Modify: `js/main.js` (hapus blok audio, import dari `./audio.js`)
- Test: `test/ui.selftest.mjs` (sesuaikan sumber teks: cek `audio.js` juga)

**Interfaces:**
- Produces: `playSfx(kind)`, `unlockAudio()`, `toggleSfx()`, `initAudio()`, `isSfxEnabled()`
- Consumes: `SOUNDS` dari `./data.js`

- [ ] **Step 1: Tambah test yang gagal**

Di `test/ui.selftest.mjs` baca `js/audio.js` (jika ada) dan tambahkan:

```js
const audioPath = new URL("../js/audio.js", import.meta.url);
const audio = existsSync(audioPath) ? readFileSync(audioPath, "utf8") : "";

test("audio dipisah ke modul sendiri", () => {
  assert.match(audio, /export function playSfx/);
  assert.match(audio, /export function toggleSfx/);
  assert.match(audio, /localStorage/);
  assert.match(main, /from "\.\/audio\.js"/);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `node --test test/ui.selftest.mjs`
Expected: FAIL `js/audio.js` tidak ada.

- [ ] **Step 3: Pindahkan blok audio**

Pindahkan konstan `SFX_KEY`, `SFX_VOLUME`, `audioCache`, `sfxEnabled`, `audioUnlocked`, semua fungsi audio dan listener `pointerdown`/`sfxToggle` dari `js/main.js` ke `js/audio.js` tanpa mengubah perilaku. Import `SOUNDS` dari `./data.js`. Di `main.js`, import kelima fungsi dari `./audio.js`.

- [ ] **Step 4: Jalankan test dan runtime smoke**

Run: `node --test test/ui.selftest.mjs test/main.runtime.mjs`
Expected: PASS (stub DOM `audio.js` dipanggil lewat main.js).

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/main.js test/ui.selftest.mjs
git commit -m "refactor: pindah audio ke modul sendiri"
```

---

### Task 3: Loader critical-only

**Files:**
- Modify: `js/core.js` (`buildManifest` tetap; tambah `criticalManifest` tidak diperlukan — pakai yang ada)
- Modify: `js/main.js` (`initPreloader` memakai manifest critical saja)
- Modify: `index.html` (teks loader jadi `MEMUAT` + progress hanya critical)
- Test: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `buildManifest`, `CRITICAL_ASSETS`
- Produces: `initPreloader()` tetap Promise, tapi manifest = `buildManifest({ critical: CRITICAL_ASSETS })`

- [ ] **Step 1: Test yang gagal**

```js
test("loader hanya memuat aset critical", () => {
  const preloadBlock = main.match(/export function initPreloader\(\)[\s\S]*?\n}\n/);
  assert.ok(preloadBlock);
  assert.match(preloadBlock[0], /buildManifest/);
  assert.doesNotMatch(preloadBlock[0], /POSTERS\.map/);
  assert.doesNotMatch(preloadBlock[0], /DOCS\.map/);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal.**

Run: `node --test test/ui.selftest.mjs`

- [ ] **Step 3: Ubah manifest**

Di `initPreloader`, ganti manifest menjadi `buildManifest({ critical: CRITICAL_ASSETS })`. Hapus `POSTERS.map` dan `DOCS.map` dari blok itu. `PRELOAD_CONCURRENCY` tetap. Fallback 20 detik tetap.

- [ ] **Step 4: Jalankan test.**

Run: `node --test test/ui.selftest.mjs test/main.runtime.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/main.js test/ui.selftest.mjs
git commit -m "perf: loader hanya memuat aset critical"
```

---

### Task 4: Layar ARCADE PROYEK

**Files:**
- Create: `js/projects.js`
- Modify: `index.html` (menu row baru, `<section id="screen-arcade">`, chip `BUKA SITE`)
- Modify: `js/main.js` (import `initProjects`, daftarkan `registerArrows`/`registerEnter`, hash)
- Modify: `js/core.js` (`SCREEN_IDS` tambah `"arcade"`)
- Modify: `css/style.css` (blok `.arcade-*`)
- Test: `test/core.selftest.mjs` (`screenFromHash("#arcade")`)
- Test: `test/ui.selftest.mjs` (section, aria, jumlah tombol)
- Test: `test/projects.selftest.mjs` (baru: render 5 kartu)

**Interfaces:**
- Consumes: `WEB_PROJECTS`, `formatCounter`, `wrapIndex`, `playSfx`, `staggerIn`, `swapPanel`
- Produces: `initProjects()`, `renderProjects()`, `setProjectShot(index)`

- [ ] **Step 1: Test core `#arcade`**

```js
test("hash arcade dikenali router", () => {
  assert.equal(screenFromHash("#arcade"), "arcade");
  assert.equal(hashForScreen("arcade"), "#arcade");
});
```

- [ ] **Step 2: Test UI layar arcade**

```js
test("layar arcade ada dengan struktur aksesibel", () => {
  const section = html.match(/<section id="screen-arcade"[^>]*>/);
  assert.ok(section);
  assert.match(section[0], /aria-labelledby="[^"]+"/);
  assert.match(html, /id="arcadeGrid"/);
  assert.match(html, /data-screen="arcade"/);
  assert.equal((html.match(/data-screen=/g) || []).length, 7);
  assert.equal((html.match(/data-screen="arcade"/g) || []).length, 1);
});
```

Catatan: test lama `enam elemen data-screen` di `test/ui.selftest.mjs` diubah menjadi `tujuh elemen data-screen dan enam tombol menu`; jumlah `<button` di `menuList` menjadi 6.

- [ ] **Step 3: Test render projects**

File `test/projects.selftest.mjs` memuat DOM stub kecil (pola `test/main.runtime.mjs`), import `WEB_PROJECTS` dan `buildProjectCard` dari `js/projects.js` (ekspor murni), assert:
- kartu berisi 5 elemen dari `WEB_PROJECTS`,
- setiap kartu punya tombol BUKA SITE dengan `href` sama dengan `project.url`,
- setiap kartu punya 2 tombol shot dengan `aria-selected` (satu `true`).

- [ ] **Step 4: Jalankan test, pastikan gagal.**

Run: `node --test test/core.selftest.mjs test/ui.selftest.mjs test/projects.selftest.mjs`

- [ ] **Step 5: Implementasi `js/projects.js`**

Ekspor `buildProjectCard(project, index)` (murni, mengembalikan `<article>`), `renderProjects()` (isi `#arcadeGrid`), `setProjectShot(card, shot)` (toggle kelas `is-active` + `aria-selected`), `initProjects()` (event delegation, `registerArrows("arcade")` ganti project, `registerEnter("arcade")` render, `staggerIn`).

Tombol BUKA SITE: `<a class="neo-btn project-open" href={url} target="_blank" rel="noopener noreferrer">BUKA SITE →</a>`.

- [ ] **Step 6: HTML & CSS**

Tambah menu row `ARCADE PROYEK` setelah `TECH STACK` (sebelum `ORGANIZATION`). Tambah section dengan `<h2 id="arcadeHeading">ARCADE PROYEK</h2>`, `<div id="arcadeGrid" class="arcade-grid">`, dan footer counter `#arcadeCounter`.

CSS: `.arcade-grid` 2 kolom desktop, 1 kolom mobile; `.project-card` memakai `var(--line)`/`--shadow`; `.project-screen` dua `<img>` berlapis, aktif dapat `opacity: 1`; `.project-shot-tab` jadi chip kecil; tetap tanpa `overflow-y`.

- [ ] **Step 7: Jalankan test.**

Run: `node --test test/*.selftest.mjs`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add index.html css/style.css js/projects.js js/main.js js/core.js test
git commit -m "feat: layar arcade proyek dengan dua screenshot per agar"
```

---

### Task 5: Dokumenter lazy per halaman

**Files:**
- Create: `js/docs.js`
- Modify: `js/main.js` (hapus `initDocs`/`renderDocs`, import dari `./docs.js`)
- Test: `test/ui.selftest.mjs` (render docs memakai lazy + IntersectionObserver)
- Test: `test/main.runtime.mjs` (stub `IntersectionObserver`)

**Interfaces:**
- Consumes: `DOCS`, `docsPerPage`, `paginate`, `pageCount`, `swapPanel`, `staggerIn`, `openLightbox`
- Produces: `initDocs({ openLightbox })`, `renderDocs()`

- [ ] **Step 1: Test gagal**

```js
test("dokumenter memakai interseksi untuk muat thumbnail", () => {
  const docsPath = new URL("../js/docs.js", import.meta.url);
  const docsSrc = readFileSync(docsPath, "utf8");
  assert.match(docsSrc, /IntersectionObserver/);
  assert.doesNotMatch(docsSrc, /image\.loading\s*=\s*"lazy"[\s\S]*?button\.appendChild\(image\);\s*return button;[\s\S]*?loading="lazy"/);
  assert.match(docsSrc, /rootMargin/);
});
```

- [ ] **Step 2: Jalankan, gagal.** Run: `node --test test/ui.selftest.mjs`

- [ ] **Step 3: Implementasi**

`renderDocs` tetap membuat 6/10 `<button class="doc-thumb">` per halaman dengan `<img>` tanpa `src` dan `data-src=thumb`. Satu `IntersectionObserver` global (`root: null`, `rootMargin: "200px"`) observe tiap gambar; saat muncul, set `img.src` lalu `unobserve`. Buat observer sekali (lazy singleton). `staggerIn` tetap. Tombol pindah halaman tetap pakai `swapPanel`.

- [ ] **Step 4: Update stub runtime**

Di `test/main.runtime.mjs`, tambahkan `globalThis.IntersectionObserver = class { observe(){} unobserve(){} disconnect(){} }`.

- [ ] **Step 5: Jalankan test.**

Run: `node --test test/ui.selftest.mjs test/main.runtime.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add js/docs.js js/main.js test
git commit -m "perf: dokumenter muat thumbnail via IntersectionObserver"
```

---

### Task 6: Tech modal detail + quests project

**Files:**
- Create: `js/tech.js` (pindah `TECH_ITEMS` + render dari `js/main.js`)
- Modify: `js/data.js` (tambah `TECH_WHY`)
- Modify: `index.html` (tambah `<div id="techDetail" class="tech-detail" role="dialog" aria-modal="true" hidden>`)
- Modify: `js/main.js` (import `initTech` dari modul baru, hapus implementasi lama)
- Modify: `css/style.css` (blok `.tech-detail*`)
- Test: `test/ui.selftest.mjs` (tech.js ada, modal role dialog)

**Interfaces:**
- Consumes: `TECH_ITEMS` (tetap 18), `WEB_PROJECTS`, `QUESTS`
- Produces: `initTech()`, `openTechDetail(name)`, `closeTechDetail()`

- [ ] **Step 1: Test gagal**

```js
test("tech detail modal tersedia dan focus trap", () => {
  const techPath = new URL("../js/tech.js", import.meta.url);
  const techSrc = readFileSync(techPath, "utf8");
  assert.match(techSrc, /openTechDetail/);
  assert.match(techSrc, /closeTechDetail/);
  assert.match(techSrc, /Escape|"Escape"/);
  assert.match(html, /id="techDetail"/);
  assert.match(html, /id="techDetail"[^>]*role="dialog"/);
  assert.match(html, /id="techDetail"[^>]*aria-modal="true"/);
});
```

- [ ] **Step 2: Jalankan, gagal.**

- [ ] **Step 3: Pindahkan render tech**

Pindahkan `TECH_ITEMS`, `renderSkills`, `setTechTab`, `initTech` dari `js/main.js` ke `js/tech.js`. Tetap render 18 kartu. Tambah listener klik/Enter pada kartu → `openTechDetail(item.name)`.

- [ ] **Step 4: Modal**

`openTechDetail` mengisi `#techDetail` dengan nama, tipe, `TECH_WHY[name]` (kalau tidak ada: `-`), dan daftar project yang memuat stack tersebut dalam bentuk teks + tombol BUKA SITE. Simpan `lastFocus`. Set `#app` `inert` (pola lightbox). Esc menutup; Tab terjebak di dalam modal; tutup mengembalikan fokus.

- [ ] **Step 5: Quests dari project**

Ganti `renderQuests` untuk memakai `WEB_PROJECTS` (5 kartu: nama, tagline, stack di-join ` • `, tombol BUKA SITE). Test data lama (`QUESTS[0].name === "xampp-CLI"`, 4 quest) tetap dipertahankan karena `QUESTS` tetap ada di `data.js`.

- [ ] **Step 6: Jalankan test.**

Run: `node --test test/*.selftest.mjs test/main.runtime.mjs`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add index.html css/style.css js/tech.js js/main.js js/data.js test
git commit -m "feat: detail tech dan quest project"
```

---

### Task 7: Menu preview dan logo gravitasi

**Files:**
- Create: `js/logo.js`
- Modify: `index.html` (tambah `<canvas id="logoField">` di dalam `#screen-menu` dan `<aside id="menuPreview">`)
- Modify: `js/main.js` (import `initLogoField`)
- Modify: `css/style.css` (blok `.logo-field`, `.menu-preview`)
- Test: `test/ui.selftest.mjs`

**Interfaces:**
- Produces: `initLogoField({ onDrop })`, `previewFor(screenId)` (konten teks per screen)

- [ ] **Step 1: Test gagal**

```js
test("menu punya kanvas logo dan preview", () => {
  assert.match(html, /id="logoField"/);
  assert.match(html, /id="menuPreview"/);
  const logoPath = new URL("../js/logo.js", import.meta.url);
  const logoSrc = readFileSync(logoPath, "utf8");
  assert.match(logoSrc, /requestAnimationFrame/);
  assert.match(logoSrc, /prefers-reduced-motion/);
  assert.match(logoSrc, /visibilitychange/);
});
```

- [ ] **Step 2: Jalankan, gagal.**

- [ ] **Step 3: Implementasi logo field**

Kanvas `position: absolute; inset: 0; z-index: 1` di belakang `.menu-stage`. Huruf dari `["I","K","I"," ","M","A","R","C","O","<","/",">","0","1","•"]`, maksimum 24, bobot 0.6–1.4. Fisika: gravitasi `0.12 px/frame²`, lantai = tinggi kanvas − radius, pointer mendorong (impulse kecil ke arah menjauh), klik = huruf diberi impuls besar. Loop `requestAnimationFrame`; berhenti saat `document.hidden` atau `prefers-reduced-motion` (render sekali statis). DPR maksimum 2.

- [ ] **Step 4: Preview**

`#menuPreview` adalah `<aside>` di kolom kanan (desktop saja, `display: none` di ≤1023px). Saat `.menu-row` hover/fokus, tampilkan `previewFor(screen)` berisi kicker, judul, dan satu baris. Tanpa gambar baru.

- [ ] **Step 5: Jalankan test.**

Run: `node --test test/ui.selftest.mjs test/main.runtime.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add index.html css/style.css js/logo.js js/main.js test
git commit -m "feat: menu preview dan logo gravitasi"
```

---

### Task 8: Autoplay tour

**Files:**
- Create: `js/tour.js`
- Modify: `index.html` (tombol `#tourToggle` di chrome)
- Modify: `js/main.js` (import `initTour`)
- Modify: `css/style.css` (state `.is-touring`)
- Test: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `go(screen)` di `main.js`
- Produces: `initTour({ go })`, `startTour()`, `stopTour()`, `isTouring()`

- [ ] **Step 1: Test gagal**

```js
test("tour autoplay berhenti saat interaksi", () => {
  const tourPath = new URL("../js/tour.js", import.meta.url);
  const tourSrc = readFileSync(tourPath, "utf8");
  assert.match(tourSrc, /3600/);
  assert.match(tourSrc, /stopTour/);
  assert.match(tourSrc, /pointerdown/);
  assert.match(html, /id="tourToggle"/);
});
```

- [ ] **Step 2: Jalankan, gagal.**

- [ ] **Step 3: Implementasi**

`ORDER = ["menu","profile","porto","tech","arcade","org","dokumenter"]`. `startTour` memulai dari menu, memanggil `go(next)` tiap 3600 ms (atau 1200 ms bila `prefers-reduced-motion`). `stopTour` membersihkan interval dan menghapus `.is-touring`. Listener `pointerdown` dan `keydown` global memanggil `stopTour`. Tombol `#tourToggle` teks `TOUR` / `STOP`, `aria-pressed`.

- [ ] **Step 4: Jalankan test.**

Run: `node --test test/ui.selftest.mjs test/main.runtime.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html css/style.css js/tour.js js/main.js test
git commit -m "feat: autoplay tour semua layar"
```

---

### Task 9: FLIP lightbox dan polish

**Files:**
- Modify: `js/motion.js` (tambah `flipFrom(fromEl, toEl)`)
- Modify: `js/main.js` (pakai `flipFrom` saat membuka lightbox dari thumbnail)
- Modify: `css/style.css` (state `.is-flipping`, fokus baru)
- Test: `test/motion.selftest.mjs`

**Interfaces:**
- Produces: `flipFrom(fromEl: Element, toEl: Element): Promise<void>` — fallback langsung `resolve()` bila `animate` tidak ada atau reduced motion.

- [ ] **Step 1: Test gagal**

```js
test("flipFrom aman tanpa Web Animations", () => {
  const resolved = await flipFrom(null, null);
  assert.equal(resolved, undefined);
});
```

- [ ] **Step 2: Jalankan, gagal.**

- [ ] **Step 3: Implementasi `flipFrom`**

Ambil `getBoundingClientRect()` dari `fromEl` dan `toEl`. Bila keduanya valid, animasikan `toEl` dari posisi/ukuran `fromEl` menuju posisi asli dengan `animate` (transform + `border-radius`), `duration: 280`, `easing` token. `Promise.race` timeout 500 ms. Tanpa elemen/animasi: `Promise.resolve()`.

- [ ] **Step 4: Pakai di lightbox**

`openLightbox` dipanggil dengan `sourceEl` opsional (thumbnail yang diklik). Setelah gambar lightbox `src` dan `decode`, jalankan `flipFrom(sourceEl, lightboxImage)` saat motion diizinkan. `closeLightbox` sebaliknya dari `lightboxImage` ke thumbnail aktif bila masih terlihat.

- [ ] **Step 5: Jalankan test.**

Run: `node --test test/motion.selftest.mjs test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add js/motion.js js/main.js css/style.css test/motion.selftest.mjs
git commit -m "feat: flip transisi lightbox"
```

---

### Task 10: Verifikasi penuh dan polisi teks

**Files:**
- Modify: `test/ui.selftest.mjs` (tambah pengecekan `//` untuk modul baru)
- Modify: `docs/superpowers/plans/2026-12-02-portomarco-v2.md` (centang)

- [x] **Step 1: Pastikan tidak ada `//` di teks UI**

Tambahkan test yang membaca `js/projects.js`, `js/logo.js`, `js/tech.js`, `js/tour.js`, `js/docs.js`, `js/audio.js`: untuk setiap string literal yang berisi spasi dan bisa tampil (heuristik: `textContent = "..."`, `textContent` template, `tagline`, `stack`), `assert.doesNotMatch(..., /\/\//)`. Kecuali pola URL `https://`.

- [x] **Step 2: Jalankan seluruh self-test**

Run: `for f in test/*.selftest.mjs test/main.runtime.mjs; do node "$f"; done`
Expected: semua ok.

- [x] **Step 3: Verifikasi Playwright matrix**

Skrip di `/tmp/opencode/verify.mjs`, viewport `[320,568],[360,640],[390,844],[768,1024],[1280,720],[1366,640],[640,360]`. Untuk tiap viewport: buka `#arcade`, assert jumlah kartu 5, tiap tombol BUKA SITE terlihat, `document.body.scrollHeight === innerHeight`, klik tab shot 2 dan assert `aria-selected="true"` di tab 2 saja, buka `#tech` lalu klik kartu pertama dan modal terlihat, tekan Escape modal hilang, klik `#tourToggle` lalu tunggu 4 detik dan assert hash berganti, `prefers-reduced-motion: reduce` dan assert kanvas logo ada tanpa error.

- [x] **Step 4: Commit**

```bash
git add test/ui.selftest.mjs docs/superpowers/plans/2026-12-02-portomarco-v2.md
git commit -m "test: verifikasi arcade, tech modal, tour"
```

---

## Catatan eksekusi

- Deploy ke `portomarco.pages.dev` hanya setelah semua task lulus dan atas perintah.
- Nama site Cloudflare (`portomarco`) tidak dibuat oleh plan ini; plan hanya menyiapkan kode.

## Catatan eksekusi aktual (2026-12-02)

Semua task 1–9 dieksekusi inline; status di ledger `.superpowers/sdd/2026-12-02-portomarco-v2/progress.md`.

Ruling yang diambil:
- Task 4: `screenFromHash` dikenali lewat `SCREEN_IDS` di `core.js` (bukan router `main.js`) — satu sumber kebenaran.
- Task 4: `data.selftest` assertion `SCREENS.length` 6 → 7, karena layar arcade memang tujuan spec.
- Task 5: test lama yang membaca kode dokumenter dialihkan dari `main.js` ke `js/docs.js`.
- Task 6: test lama `data konten dipakai oleh main.js` dialihkan ke `js/tech.js`.
- Task 7: `initLogoField()` dipanggil tanpa argumen `{ onDrop }`; kanvas sendiri yang menangani pointer.
- Task 8: chrome disembunyikan di menu (perilaku lama), jadi khusus tombol `#tourToggle` ditampilkan di pojok kanan atas menu sebagai pintu masuk tur.
- Task 9: test `flipFrom` ditulis `async` (bukan top-level `await` tanpa `async`) karena `node:test` tidak mengizinkan top-level await di file test.

### Perbaikan layout hasil verifikasi Task 10

Temuan matrix Playwright yang sudah diperbaiki (semua di-commit bersama Task 10):

- Layar pendek (1366×640, 1280×720): `.project-screen` runtuh jadi 4 px karena kartu
  masih `display: flex`. Kartu sekarang grid `minmax(clamp(48px, 12vh, 220px), 1fr) auto auto`
  dengan `box-sizing: border-box`.
- 320×568: override mobile `display: flex` + `min-height: 0` membatalkan perbaikan grid.
  Override diganti `display: grid`.
- 768×1024: counter/hint pindah dari baris footer ke baris judul supaya kartu dapat track `1fr`.
- Tab screenshot meluber keluar kartu (x negatif) karena screenshot landscape melebarkan
  `.project-shots`. Ditambah `width/height: 100%` dan tab dipasang di pojok screen.
- Tour terasa "nyangkut" hanya karena frame lambat: `staggerIn` tetap (satu animasi container),
  kanvas logo 24 fps + budget adaptif + 12 huruf di HP + dpr 1 di layar sempit, ghost berhenti
  saat tab tersembunyi. Jeda antar layar kini 3.5–4.7 dtk di semua viewport.

Guard regresi: `test/ui.selftest.mjs` "kartu arcade tidak meluap" (divalidasi dengan mutasi
`display: flex` → test gagal).

### Perbaikan hasil review final (fresh-context)

1. (must-fix) Dead-end navigasi: modal tech memblok `#app` (inert) tapi `onGlobalKeydown` global
   tetap jalan, jadi Backspace/Home mengubah layar di belakang modal -> tidak bisa keluar.
   Guard `if (isTechDetailOpen()) return;` di awal `onGlobalKeydown`. Divalidasi Playwright:
   Backspace/Home kini no-op, Esc menutup modal dan mengembalikan inert.
2. (should-fix) Paging arcade di layout 1-up tidak memindahkan fokus keyboard (kartu lama
   `display:none`, fokus jatuh ke `<body>`). Handler `keydown` di grid kini `preventDefault` +
   `stopPropagation` dan memindahkan fokus ke tab kartu baru setelah `swapPanel` selesai.
3. (should-fix) Tur melewatkan layar: `go()` ditolak saat nav masih terkunci transisi sebelumnya.
   `startTour` kini menunggu layar pertama, jadwal dihitung dari hasil `go`, dan `go()` mengembalikan
   boolean. Urutan tur kini konsisten menu > profile > porto di 7 viewport.
4. (should-fix) Breakpoint 1-up diluaskan ke layar pendek-sempit: `(max-width: 640px)` atau
   `(max-width: 820px) and (max-height: 480px)`.

Guard baru: "keyboard global diam saat modal tech terbuka", "paging arcade memindahkan fokus ke
kartu baru" (keduanya divalidasi dengan mutasi -> test merah).
