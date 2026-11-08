# Portofolio Game-Like Single Screen — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengubah portofolio scroll menjadi aplikasi satu layar bergaya game dengan menu, lima layar, loader pacman, SFX, dan pagination tanpa scroll.

**Architecture:** Satu `index.html` berisi loader, menu, dan lima layar fixed. Router kecil mengatur perpindahan layar lewat hash, stack, keyboard, dan transisi. Controller terpisah menangani poster, dokumenter, profil, tech stack, dan organization. Semua logika murni masuk `js/core.js` supaya bisa dites Node tanpa browser.

**Tech Stack:** HTML, CSS custom, vanilla JS ES modules, Node untuk self-test, Python Pillow untuk thumbnail. Tanpa framework, tanpa Tailwind, tanpa build step.

**Spec:** `docs/superpowers/specs/2026-11-08-portfolio-game-revamp-design.md`

## Global Constraints

- Satu halaman HTML, tanpa scroll di body maupun layar.
- Zero-build. Tidak ada Tailwind CDN, tidak ada dependency runtime.
- Tema neo-brutalism. Token: `#FAFAFA`, `#111111`, `#FACC15`, `#FF4D8D`, `#0038FF`, `#22C55E`, `#FF5500`.
- Border 3px, shadow `8px 8px 0 #111`.
- Tidak memakai `//` di teks UI. URL dan path file dikecualikan.
- SFX saja, tanpa BGM. Volume 0.5.
- Mobile portrait dan desktop didukung.
- Preload total target di bawah 4 MB. Batas keras test 4.5 MB. Thumbnail dokumenter 340px WebP q52, poster 640px q58, SFX 22050 Hz mono. Ukuran ini dipilih dari pengukuran nyata: 480px/720px q70 menghasilkan 6.7 MB.
- `prefers-reduced-motion` wajib dihormati.
- Pinch zoom tidak diblokir.
- Konten lama dipertahankan: 16 poster, 8 skill, 4 quest, 4 organisasi, 158 foto.
- Semua path aset harus ada sebelum commit.

## Review Focus

- Layar mobile 360x640: label panjang, tombol 52px, dan grid 2x3 tidak boleh memicu scrollbar atau konten terpotong.
- Preload: satu gambar gagal tidak boleh menggantung loader selamanya.
- Audio: `play()` yang ditolak browser sebelum gesture tidak boleh melempar error ke konsol.
- Router: tombol back browser dan `Esc` tidak boleh menghasilkan dua transisi atau layar ganda.
- Lightbox: `Esc` harus menutup lightbox lebih dulu, bukan ikut kembali ke menu.

---

### Task 1: Pipeline aset dan SFX

**Files:**
- Create: `scripts/build_assets.py`
- Create: `test/assets.selftest.mjs`
- Create: `assets/thumbs/1.webp` sampai `assets/thumbs/158.webp`
- Create: `assets/posters/*.webp`
- Create: `assets/sound/*.wav`

**Interfaces:**
- Consumes: `assets/gallery_act/*.webp`, poster asli di `assets/`, dan `marco-cake/asset/sound/*.wav`.
- Produces: thumbnail 340px WebP q52, poster thumb 640px WebP q58, SFX dengan nama kebab-case. Total terukur 3.78 MB.

- [ ] **Step 1: Tulis test aset yang gagal**

`test/assets.selftest.mjs` memeriksa:
- `assets/thumbs/1.webp` sampai `158.webp` ada.
- `assets/posters/` berisi 16 file.
- `assets/sound/` berisi `tombol-keranjang.wav`, `batal.wav`, `pilih.wav`, `mau-ini.wav`, `retrogame.wav`, `ganti-halaman.wav`.
- Total ukuran `assets/thumbs` + `assets/posters` + `assets/sound` kurang dari 4.5 MB.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/assets.selftest.mjs`
Expected: FAIL karena folder `assets/thumbs` belum ada.

- [ ] **Step 3: Implementasi `scripts/build_assets.py`**

Script membaca sumber, resize dengan Pillow (`LANCZOS`) ke lebar 340px (dokumenter) dan 640px (poster), simpan WebP q52 dan q58, dan salin SFX dengan nama baru. SFX di-downmix ke mono 22050 Hz 16-bit memakai modul `wave` dan `audioop` sebelum disimpan (sumber 44.1 kHz stereo 2.2 MB).

| Sumber marco-cake | Tujuan |
|---|---|
| `tombol keranjang.wav` | `assets/sound/tombol-keranjang.wav` |
| `batal.wav` | `assets/sound/batal.wav` |
| `pilih_pilih_rasaatautoping.wav` | `assets/sound/pilih.wav` |
| `mau ini.wav` | `assets/sound/mau-ini.wav` |
| `retrogame.wav` | `assets/sound/retrogame.wav` |
| `tambah kurang barang di keranjang.wav` | `assets/sound/ganti-halaman.wav` |

- [ ] **Step 4: Jalankan script dan test**

Run: `python3 scripts/build_assets.py && node test/assets.selftest.mjs`
Expected: PASS, total di bawah 4.5 MB.

- [ ] **Step 5: Commit**

```bash
git add scripts/build_assets.py test/assets.selftest.mjs assets/thumbs assets/posters assets/sound
git commit -m "chore: siapkan thumbnail dan sfx portofolio"
```

---

### Task 2: Logika inti yang bisa dites

**Files:**
- Create: `js/core.js`
- Create: `test/core.selftest.mjs`

**Interfaces:**
- Produces:
  - `wrapIndex(index: number, length: number): number`
  - `pageCount(total: number, perPage: number): number`
  - `clampPage(page: number, total: number, perPage: number): number`
  - `paginate<T>(items: T[], page: number, perPage: number): T[]`
  - `formatCounter(index: number, total: number, pad?: number): string`
  - `screenFromHash(hash: string): ScreenId`
  - `hashForScreen(screen: ScreenId): string`
  - `buildManifest(input: { critical?: string[], posters?: string[], docs?: string[], sounds?: string[] }): string[]`
  - `progressPercent(done: number, total: number): number`
  - `docsPerPage(width: number): number` (10 jika `width >= 1024`, selain itu 6)
  - `type ScreenId = "menu" | "profile" | "porto" | "tech" | "org" | "dokumenter"`

- [ ] **Step 1: Tulis test yang gagal**

Assertions wajib:
- `pageCount(158, 10) === 16`
- `pageCount(158, 6) === 27`
- `clampPage(99, 158, 10) === 15`
- `paginate([1..158], 15, 10)` berisi 10 item, item pertama `151`
- `wrapIndex(-1, 16) === 15` dan `wrapIndex(16, 16) === 0`
- `formatCounter(2, 16) === "03 / 16"`
- `screenFromHash("#profile") === "profile"` dan `screenFromHash("#nope") === "menu"`
- `hashForScreen("menu") === "#menu"` dan `hashForScreen("org") === "#org"`
- `buildManifest` membuang duplikat
- `progressPercent(0, 0) === 100`
- `docsPerPage(1440) === 10` dan `docsPerPage(390) === 6`

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/core.selftest.mjs`
Expected: FAIL karena `js/core.js` belum ada.

- [ ] **Step 3: Implementasi `js/core.js`**

Implementasi murni tanpa DOM. `paginate` memakai `clampPage`. `screenFromHash` menerima `#`, `#/`, dan tanpa prefix.

- [ ] **Step 4: Jalankan test**

Run: `node test/core.selftest.mjs`
Expected: PASS semua assertion.

- [ ] **Step 5: Commit**

```bash
git add js/core.js test/core.selftest.mjs
git commit -m "feat: tambah logika pagination dan router inti"
```

---

### Task 3: Data konten

**Files:**
- Create: `js/data.js`
- Create: `test/data.selftest.mjs`

**Interfaces:**
- Consumes: `js/core.js` tidak diperlukan.
- Produces:
  - `SCREENS: { id: ScreenId, label: string }[]`
  - `POSTERS: { id: string, title: string, src: string, thumb: string }[]` berisi 16 item
  - `DOCS: { id: number, src: string, thumb: string }[]` berisi 158 item
  - `SKILLS: { name: string, level: string, pct: number, color: string }[]` berisi 8 item
  - `QUESTS: { name: string, url: string, desc: string, tag: string, stars: number, accent: string }[]` berisi 4 item
  - `ORGS: { id: string, img: string, org: string, years: string, title: string, desc: string, accent: string }[]` berisi 4 item
  - `SOUNDS: Record<"next"|"back"|"select"|"open"|"start"|"page", string>`
  - `CRITICAL_ASSETS: string[]`

- [ ] **Step 1: Tulis test data**

Assertions: panjang `POSTERS === 16`, `DOCS === 158`, `SKILLS === 8`, `QUESTS === 4`, `ORGS === 4`; `DOCS[0].src === "assets/gallery_act/1.webp"`; `DOCS[157].thumb === "assets/thumbs/158.webp"`; semua nilai `SOUNDS` ada di `assets/sound/`.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/data.selftest.mjs`
Expected: FAIL karena `js/data.js` belum ada.

- [ ] **Step 3: Implementasi `js/data.js`**

Isi persis dari konten lama:

- Poster: `Poster 1`–`Poster 4`, `AWA`, `BANNER`, `BANNER (1)`, `Ir SOEKARNO`, `KEINDAHAN`, `LATIHAN GABUNGAN PENGGALANG JASINGA 2025`, versi `(1)`, `Produktif atau membakar diri`, `WEBINAR`, `IGlogo`, `IGcard`, `SPJBcup`.
- Skills: HTML 100, C++ dan Arduino 75, CSS 75, Bash 75, Python 75, JavaScript 50, PHP 50, Laravel Blade 50.
- Quests: `xampp-CLI`, `Arduino-cli-manager`, `RFID_absensi`, `idk-crud` beserta URL GitHub lama.
- Organisasi: TIK, OSIS, Sekretaris Ambalan, Aktivitas Kepramukaan.
- `DOCS` dibuat dengan `Array.from({ length: 158 }, ...)`.

- [ ] **Step 4: Jalankan test**

Run: `node test/data.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/data.js test/data.selftest.mjs
git commit -m "feat: pusatkan data poster, foto, skill, dan organisasi"
```

---

### Task 4: Shell HTML dan markup layar

**Files:**
- Modify: `index.html` (ganti total)
- Create: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `js/data.js`, `js/main.js` (dimuat sebagai module), `css/style.css`.
- Produces DOM contract:
  - `#loader`, `#pacman`, `#loaderTrack`, `#loaderPercent`, `#loaderContinue`
  - `#app`, `#screen-menu`, `#screen-profile`, `#screen-porto`, `#screen-tech`, `#screen-org`, `#screen-dokumenter`
  - `#menuList` berisi 5 `button[data-screen]`
  - `#posterStage`, `#posterPrev`, `#posterNext`, `#posterTitle`, `#posterCounter`, `#posterRail`
  - `#docsGrid`, `#docsPrev`, `#docsNext`, `#docsCounter`
  - `#lightbox`, `#lightboxImage`, `#lightboxPrev`, `#lightboxNext`, `#lightboxClose`
  - `#sfxToggle`, `#screenTitle`, `#pageDots`, `#backToMenu`

- [ ] **Step 1: Tulis test UI statis**

Assertions:
- 6 elemen `[data-screen]` ada.
- 5 tombol di `#menuList`.
- `index.html` tidak memuat `cdn.tailwindcss.com`.
- `index.html` memuat `<script type="module" src="js/main.js">`.
- Teks yang terlihat tidak mengandung `//` (strip tag dan atribut URL dulu).
- Ada meta viewport tanpa `user-scalable=no`.
- Ada `id="loaderContinue"` untuk fallback jaringan lambat.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena elemen baru belum ada.

- [ ] **Step 3: Tulis `index.html`**

Struktur:
```
body
  #loader (pacman track, persen, tombol LANJUT)
  #app
    header global (MENU, #screenTitle, #sfxToggle)
    main
      section#screen-menu
      section#screen-profile
      section#screen-porto
      section#screen-tech
      section#screen-org
      section#screen-dokumenter
    footer (hint kontrol, #pageDots)
  #lightbox
```

Isi statis: menu 5 tombol, profile, tech skills dan quests, org 4 kartu. Poster dan dokumenter memakai container kosong yang diisi JS. Tidak ada `onclick` inline. Font Google memakai `preconnect` dan `display=swap`, tanpa request pihak ketiga lain.

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html test/ui.selftest.mjs
git commit -m "feat: shell html single-screen dan markup layar"
```

---

### Task 5: Design system dan layout fixed

**Files:**
- Modify: `css/style.css` (ganti total)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: DOM contract Task 4.
- Produces class contract: `.screen`, `.screen.is-active`, `.neo-btn`, `.neo-card`, `.menu-row`, `.stage`, `.grid-docs`, `.page-dots`, `.lightbox`, `.is-reduced`.

- [ ] **Step 1: Tambah test CSS**

Assertions:
- `css/style.css` memuat `height: 100dvh`.
- `css/style.css` memuat `overflow: hidden` pada `html, body`.
- Ada `@media (prefers-reduced-motion: reduce)`.
- Ada `@media (max-width: 640px)`.
- Tidak ada `tailwind` di CSS.
- Token warna lengkap.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL pada assertion CSS.

- [ ] **Step 3: Tulis CSS**

Urutan:
1. Reset dan token.
2. Tipografi.
3. Komponen neo-brutalism.
4. Chrome header dan footer.
5. Menu rows.
6. Profile desktop dan dua halaman mobile.
7. Poster stage, panah, rail.
8. Tech dua halaman.
9. Organization grid dan mobile satu kartu.
10. Dokumenter grid 5x2 desktop dan 2x3 mobile.
11. Lightbox.
12. Transisi layar.
13. `prefers-reduced-motion`.

Aturan kunci:
- `html, body { height: 100%; overflow: hidden; overscroll-behavior: none; }`
- `#app { height: 100dvh; display: grid; grid-template-rows: auto 1fr auto; }`
- `.screen { position: absolute; inset: 0; display: none; overflow: hidden; }`
- `.screen.is-active { display: grid; grid-template-rows: 1fr auto; }`

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Cek manual viewport**

Buka `python3 -m http.server 8000`, cek 1440x900, 390x844, 360x640. Tidak ada scrollbar. Jika ada, perbaiki sebelum commit.

- [ ] **Step 6: Commit**

```bash
git add css/style.css test/ui.selftest.mjs
git commit -m "feat: design system neo-brutalism dan layout fixed"
```

---

### Task 6: Preloader pacman dan audio manager

**Files:**
- Modify: `js/main.js` (buat baru)
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `CRITICAL_ASSETS`, `DOCS`, `POSTERS`, `SOUNDS`, `buildManifest`, `progressPercent`.
- Produces:
  - `initAudio(): void`
  - `playSfx(kind: keyof typeof SOUNDS): void`
  - `unlockAudio(): void`
  - `preloadAll(manifest: string[], onProgress: (done: number, total: number) => void): Promise<void>`
  - `initPreloader(): Promise<void>`

- [ ] **Step 1: Tambah test wiring**

Assertions di `test/ui.selftest.mjs`:
- `js/main.js` memuat `Promise.allSettled` atau `.catch(` untuk aset gagal.
- `js/main.js` memuat `play().catch(`.
- `js/main.js` memuat `localStorage` untuk `sfx`.
- `js/main.js` memuat `decode()`.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL karena `js/main.js` belum ada.

- [ ] **Step 3: Implementasi preloader dan audio**

- `preloadAll` memuat maksimal 6 aset bersamaan.
- Setiap aset memakai `new Image()`, `decode()`, dan `.catch()` yang tetap menaikkan `done`.
- Progres memanggil `onProgress`.
- `initPreloader` menggerakkan pacman sesuai persen, menangani klik track dan pacman, dan menampilkan `#loaderContinue` setelah 20 detik.
- Audio memakai `new Audio(SOUNDS[kind])`, volume 0.5, `play().catch(() => {})`.
- Unlock pada `pointerdown` pertama.
- Toggle menyimpan `sfx=on` atau `sfx=off`.

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/main.js test/ui.selftest.mjs
git commit -m "feat: preloader pacman dan audio manager"
```

---

### Task 7: Router, transisi, dan keyboard

**Files:**
- Modify: `js/main.js`
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `screenFromHash`, `hashForScreen`, `playSfx`.
- Produces:
  - `initRouter(): void`
  - `go(screen: ScreenId, options?: { replace?: boolean, silent?: boolean }): void`
  - `back(): void`
  - `currentScreen(): ScreenId`

- [ ] **Step 1: Tambah test router**

Assertions:
- `main.js` memuat `hashchange` dan `popstate`.
- Ada satu handler `keydown`.
- `Escape` memanggil `back()` hanya jika lightbox tertutup.
- `ArrowLeft` dan `ArrowRight` memanggil controller halaman aktif.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL pada assertion router.

- [ ] **Step 3: Implementasi router**

- `go` menambahkan `.is-leaving` 220ms, menukar `.is-active`, memperbarui hash, judul, focus heading.
- `back` kembali ke `menu` dan memutar `batal.wav`.
- `hashchange` memanggil `go` dengan `silent: true` agar tidak double sound.
- `Escape` dicek setelah lightbox.
- `Home` ke menu.

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/main.js test/ui.selftest.mjs
git commit -m "feat: router layar, transisi, dan keyboard"
```

---

### Task 8: Controller menu, profile, dan tech stack

**Files:**
- Modify: `js/main.js`
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `go`, `playSfx`, `SCREENS`, `SKILLS`, `QUESTS`.
- Produces:
  - `initMenu(): void`
  - `initProfile(): void`
  - `initTech(): void`

- [ ] **Step 1: Tambah test wiring**

Assertions:
- `#menuList` memasang listener klik, bukan `onclick`.
- Profile punya `data-page="0"` dan `data-page="1"`.
- Tech punya tombol `data-tab="skills"` dan `data-tab="quests"`.
- Semua label UI bebas `//`.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementasi controller**

- Menu: klik tombol → `playSfx("select")`, `go(screen)`.
- Profile: `Pager` internal untuk mobile dua halaman; desktop menampilkan semua.
- Tech: toggle dua panel, `playSfx("page")`, reset ke halaman 1 saat tab berubah.

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/main.js test/ui.selftest.mjs
git commit -m "feat: controller menu, profile, dan tech stack"
```

---

### Task 9: Poster carousel dan lightbox

**Files:**
- Modify: `js/main.js`
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `POSTERS`, `wrapIndex`, `formatCounter`, `playSfx`.
- Produces:
  - `initPosters(): void`
  - `openLightbox(items: { src: string, title: string }[], index: number): void`
  - `closeLightbox(): void`
  - `isLightboxOpen(): boolean`

- [ ] **Step 1: Tambah test wiring**

Assertions:
- `#posterPrev` dan `#posterNext` ada listener.
- `#posterRail` dibuat dari `POSTERS`.
- Lightbox punya `role="dialog"` dan `aria-modal="true"`.
- `openLightbox` memakai `wrapIndex`.
- `Escape` menutup lightbox sebelum router.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

- Panggung menampilkan satu poster `object-fit: contain`.
- Panah memakai wrap.
- Rail menampilkan maksimal 7 thumbnail, thumbnail aktif di tengah.
- Klik poster membuka lightbox dengan gambar asli.
- Lightbox: panah, Esc, klik backdrop, focus trap, kembalikan fokus.

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/main.js test/ui.selftest.mjs
git commit -m "feat: carousel poster dan lightbox"
```

---

### Task 10: Organization dan dokumenter

**Files:**
- Modify: `js/main.js`
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: `ORGS`, `DOCS`, `pageCount`, `paginate`, `formatCounter`, `docsPerPage`, `openLightbox`.
- Produces:
  - `initOrg(): void`
  - `initDocs(): void`

- [ ] **Step 1: Tulis test halaman dokumenter**

`test/core.selftest.mjs`:
- `pageCount(158, 10) === 16`
- `pageCount(158, 6) === 27`
- `paginate(Array.from({length:158},(_,i)=>i+1), 15, 10).length === 8`

`test/ui.selftest.mjs`:
- grid memakai `data-page` dan counter.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/core.selftest.mjs && node test/ui.selftest.mjs`
Expected: FAIL pada markup grid dokumenter.

- [ ] **Step 3: Implementasi**

- Organization: desktop semua kartu, mobile satu kartu per halaman dengan `Pager`.
- Dokumenter: hitung per halaman dengan `docsPerPage(window.innerWidth)`, render thumbnail, panah, counter, klik membuka lightbox dengan daftar `DOCS`.
- Ganti ukuran layar → reset ke halaman yang valid.

- [ ] **Step 4: Jalankan test**

Run: `node test/core.selftest.mjs && node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/main.js test/core.selftest.mjs test/ui.selftest.mjs
git commit -m "feat: pagination organization dan dokumenter"
```

---

### Task 11: Aksesibilitas, reduced motion, dan fallback

**Files:**
- Modify: `index.html`
- Modify: `css/style.css`
- Modify: `js/main.js`
- Modify: `test/ui.selftest.mjs`

**Interfaces:**
- Consumes: semua controller.
- Produces: perilaku akhir, bukan API baru.

- [ ] **Step 1: Tambah test aksesibilitas**

Assertions:
- Setiap layar punya `aria-labelledby` atau `aria-label`.
- Tombol ikon punya `aria-label`.
- `#lightbox` punya `aria-modal="true"`.
- CSS punya `prefers-reduced-motion`.
- `main.js` memindahkan fokus setelah pindah layar.
- Tombol `#loaderContinue` memanggil `go("menu")`.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node test/ui.selftest.mjs`
Expected: FAIL pada assertion aksesibilitas.

- [ ] **Step 3: Implementasi**

- Focus ke heading layar setelah transisi.
- `aria-hidden` pada layar nonaktif.
- Lightbox focus trap dan restore.
- `prefers-reduced-motion`: matikan transisi, glitch, dan pacman animasi; loader jadi progress bar.
- `#loaderContinue` muncul setelah 20 detik dan tetap menjalankan preload di background.

- [ ] **Step 4: Jalankan test**

Run: `node test/ui.selftest.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html css/style.css js/main.js test/ui.selftest.mjs
git commit -m "feat: aksesibilitas, reduced motion, dan fallback loader"
```

---

### Task 12: Cleanup, konfigurasi deploy, dan verifikasi akhir

**Files:**
- Delete: `gallery.html`
- Modify: `vercel.json`
- Modify: `test/ui.selftest.mjs`
- Create: `docs/superpowers/plans/2026-11-08-portfolio-game-revamp.md` (sudah ada)

**Interfaces:**
- Consumes: semua task sebelumnya.
- Produces: build final yang siap deploy.

- [ ] **Step 1: Tambah test final**

Assertions:
- `gallery.html` tidak ada.
- `vercel.json` punya `no-store` untuk HTML dan `max-age=31536000` untuk aset.
- Tidak ada referensi `tailwind` di seluruh repo.
- Tidak ada `overflow: auto` atau `overflow: scroll` pada `html, body`.
- Semua path di `CRITICAL_ASSETS` ada.

- [ ] **Step 2: Jalankan semua test**

Run: `node test/core.selftest.mjs && node test/data.selftest.mjs && node test/assets.selftest.mjs && node test/ui.selftest.mjs`
Expected: PASS semua.

- [ ] **Step 3: Cleanup dan konfigurasi**

- Hapus `gallery.html`.
- Update `vercel.json` dengan dua aturan cache.
- Hapus sisa CSS atau komentar Tailwind.
- Pastikan `index.html` tidak memuat `css/style.css?v=` dinamis.

- [ ] **Step 4: Verifikasi manual lengkap**

- Desktop 1440x900 dan 1280x720: tidak ada scrollbar.
- Mobile 390x844 dan 360x640: tidak ada scrollbar, tombol tidak terpotong.
- Keyboard: Tab, Enter, Arrow, Esc, Home.
- Lightbox: buka, panah, Esc.
- Audio: sebelum gesture tidak error, setelah gesture bunyi.
- `prefers-reduced-motion`: tidak ada animasi.
- Jaringan lambat: `LANJUT` muncul setelah 20 detik.

- [ ] **Step 5: Commit final**

```bash
git add -A
git commit -m "chore: hapus gallery lama dan optimalkan cache deploy"
```

- [ ] **Step 6: Push branch dan deploy**

```bash
git push -u origin HEAD
```

Deploy Vercel otomatis dari branch. Setelah verifikasi production, merge ke `main`.
