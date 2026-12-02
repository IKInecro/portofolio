# Portomarco V2 — Design

Tanggal: 2026-12-02
Repo: `IKInecro/portofolio` (working copy: `portofolio-game-revamp`)
Target deploy: `portomarco.pages.dev` (Cloudflare Pages)
Status: draft, menunggu persetujuan

## 1. Tujuan

Upgrade total portofolio arcade menjadi produk "arcade console v2": tampilan lebih tegas, interaksi lebih hidup, performa lebih ringan, dan tambah layar **ARCADE / PROYEK** berisi 5 project web yang benar-benar sudah dirilis.

Target pengunjung: recruiter, teman, dan calon klien yang membuka link dari bio/CV.

Ukuran berhasil:

- Masuk menu < 1 detik di koneksi 3G setelah cache pertama.
- 158 foto dokumenter tidak memblokir layar lain.
- Tidak ada scroll halaman; semua konten di tiap screen muat dalam satu viewport.
- Enam layar lama + satu layar baru dapat dibuka dengan keyboard, sentuh, dan mouse.
- Semua self-test lama lulus; ada test baru untuk modul baru.
- Kontras teks dan fokus keyboard tetap terlihat.

## 2. Batasan

- Satu halaman HTML, zero-build, vanilla JS/CSS. Tidak menambah framework atau dependency runtime baru.
- Tidak memakai `//` di teks UI.
- Konten lama dipertahankan: bio, sosial, 16 poster, 8 skill (level), 4 organisasi, 158 foto.
- Tech icon inventory (18 ikon) dipertahankan, dengan data tambahan per item.
- Tanpa mode terang/gelap baru. Palet tetap mengikuti tema yang sudah ada.
- Font Google tetap (Oswald, Space Grotesk, JetBrains Mono).
- Tidak push/deploy sampai diminta.

## 3. Arah visual

Neo-brutalist arcade, dipertajam. Palet paper/ink/neon yang ada dipertahankan. Tech Stack tetap tema gelap cyber. Yang berubah adalah komposisi dan state interaksi:

- Bayangan keras lebih konsisten; state hover/aktif memakai dorong (`translate`) + shadow lebih tebal.
- Tiap layar punya satu fokus visual yang jelas.
- Layar logo jadi kanvas interaktif (gravitasi), bukan dekorasi pasif.
- Transisi pakai View Transition API bila tersedia; fallback ke animasi CSS yang sudah ada.

## 4. Peta layar

```
BOOT (loader)
  └─ MENU (logo gravitasi + preview)
       ├─ PROFILE
       ├─ PORTO DESIGN
       ├─ LEARN (tech stack)
       ├─ ARCADE PROYEK          ← baru
       ├─ ORGANIZATION
       └─ DOKUMENTER
```

Chrome global tetap: tombol `MENU`, nama layar, toggle `SFX ON/OFF`. Navigasi keyboard tetap: panah, Enter, Esc/Backspace/Home, swipe.

URL hash menyimpan layar aktif. Hash baru: `#arcade`.

## 5. Layar baru: ARCADE PROYEK

Data bersumber dari `assets/web/*.png`. Nama file = subdomain, dengan `-` diganti `.`; `(1)` dan `(2)` adalah dua screenshot per project.

| File prefix | Domain | Repo | Status repo |
|---|---|---|---|
| `marcoflow-pages-dev` | https://marcoflow.pages.dev | flow-app | publik |
| `beaofficial-pages-dev` | https://beaofficial.pages.dev | BEA | publik |
| `beasiswa-mncu-ac-id` | https://beasiswa.mncu.ac.id | mfls | publik |
| `marcocake-pages-dev` | https://marcocake.pages.dev | marco-cake | publik |
| `boothtag-pages-dev` | https://boothtag.pages.dev | booth-TAG | publik |

`marcocake.pages.dev` tercatat sebagai target Cloudflare; deploy live saat ini masih di `ikinecro.github.io/marco-cake/`. Tautan tombol memakai `marcocake.pages.dev`; fallback jika belum aktif bukan tanggung jawab halaman.

Isi tiap project:

- **MarcoFlow** — Editor flowchart web untuk belajar algoritma, jalan di browser tanpa backend, menerjemahkan flowchart ke 27 bahasa pemrograman, punya debugger langkah-per-langkah. Stack: React 19, TypeScript, Vite, Tailwind, `@xyflow/react`, Zustand, CodeMirror 6, IndexedDB.
- **BEA Official** — Business & Enterprise Academy. Situs profil korporat dengan hero, program, dan halaman pendaftaran. Stack: HTML, JavaScript, CSS, Cloudflare Pages Functions.
- **Beasiswa MNCU** — Landing pendaftaran MNCU Future Leader Scholarship 2027, beasiswa sarjana sampai 100%. Stack: PHP, Laravel Blade, Vite.
- **Marco Cake** — Situs booth MARCO CAKE di Lobby MNC University: menu, info booth, dan alur pemesanan. Stack: HTML, CSS, JavaScript, GitHub Pages.
- **Booth MNCU (booth-TAG)** — Photobooth multi-foto dengan frame PNG transparan dan cetak. Stack: JavaScript, CSS, PHP, Python, Cloudflare Workers.

### 5.1 Komponen

- **Grid project**: kartu besar, 2 kolom desktop / 1 kolom mobile (paginasi di mobile, satu kartu per halaman).
- **Kartu**: dua screenshot bertumpuk sebagai "layar arcade" (tab `(1)` / `(2)` dapat diklik, dot indikator, label `SCREEN 1/2`). Judul, satu baris tagline, chip stack, dan tombol `BUKA SITE →`.
- **Hover/fokus**: screenshot belakang bergeser, garis aksen menyala, kartu naik.
- **Tombol BUKA SITE**: `target="_blank"` + `rel="noopener noreferrer"`. Tanpa tautan source.

### 5.2 Data

Data ditaruh di `js/data.js` sebagai `WEB_PROJECTS` (array objek: `id`, `name`, `domain`, `url`, `tagline`, `stack`, `shots: [src1, src2]`, `accent`). Render di `js/projects.js`.

## 6. Upgrade layar lama

### 6.1 Loader & preload

- Critical hanya: `assets/profile.webp`, satu poster pertama, satu thumbnail dokumenter, logo avatar.
- 16 poster + 158 thumb + 5 project screenshots tidak ikut preload awal; dimuat lazy saat layarnya dibuka.
- Loader tidak lagi menunggu seluruh galeri. `loaderContinue` tetap ada sebagai jalur manual.
- Progres yang tampil melaporkan hanya aset critical.

### 6.2 Menu — logo gravitasi + preview

- Judul `IKI MARCO` tetap. Di belakang judul ada kanvas huruf portofolio yang jatuh perlahan karena gravitasi palsu; pointer mendorong huruf (impulse), huruf memantul lantai dan mendarat.
- Huruf: potongan dari "IKI MARCO" + beberapa glyph pendukung (`< / >`, `•`, `0/1`). Maksimum ~24 huruf, ukuran bervariasi.
- Kanvas 2D ringan, satu `requestAnimationFrame` loop, tidur saat `document.hidden`. `prefers-reduced-motion` memakai layout statis (tanpa loop).
- Interaksi: huruf bisa diketuk untuk memberi dorongan; klik pada area kosong memindahkan `gravityWell` (pointer menarik huruf).
- **Preview di desktop**: saat baris menu difokus/di-hover, panel kanan menampilkan ringkasan layar tujuan (ikon + satu baris keterangan). Preview memakai elemen HTML yang sudah ada, tidak memuat gambar baru.

### 6.3 Profile — magnetic sudah ada; tambah sorotan.

- Kartu tilt dan magnetic pills dipertahankan.
- Bio highlight tetap.

### 6.4 Porto Design

- Carousel, rail, dan lightbox dipertahankan.
- Transisi thumbnail ke lightbox memakai FLIP ringan: posisi thumbnail menjadi posisi awal gambar lightbox.

### 6.5 Tech Stack (LEARN)

- Tetap tema gelap cyber.
- Inventory 18 ikon tetap, sekarang setiap kartu menyimpan data tambahan (`why`, `usedIn`).
- Kartu menjadi tombol yang membuka panel detail: nama, tipe, kenapa dipakai, dipakai di project mana (merujuk ARCADE). Panel detail berupa modal di dalam layar tech (bukan window baru), dengan tombol tutup dan Esc.
- Tambah 5 project sebagai "quest" GC di tab `QUESTS & GITHUB`, memakai `WEB_PROJECTS`, menggantikan 4 quest lama.

### 6.6 Organization

- Grid desktop 2×2 dan pager mobile dipertahankan.

### 6.7 Dokumenter

- Ganti pagination 6/10 per halaman menjadi galeri **lazy** bersambung: grid tetap 1 layar penuh per halaman, tetapi thumbnail dimuat lewat `IntersectionObserver`, sehingga pindah halaman tidak menunggu jaringan.
- Total halaman tetap sama dengan sekarang; tombol panah tetap.
- Lightbox tetap.

### 6.8 Autoplay tour

- Tombol `TOUR` di chrome (layar mana pun) yang menjalankan urutan: menu → profile → porto → tech → arcade → org → dokumenter → menu, masing-masing 3.5 detik dengan efek transisi yang ada.
- Interaksi user (klik/panah) menghentikan tour.

## 7. Arsitektur

### 7.1 Modul

| File | Peran |
|---|---|
| `js/core.js` | fungsi murni lama; tambah `projectFromFile`, `shotIndex`, `shuffleLetters` |
| `js/data.js` | tambah `WEB_PROJECTS`, `TECH_WHY` |
| `js/motion.js` | tambah `viewTransition(update)` dan `flipFrom(fromEl, toEl)` |
| `js/projects.js` | kontroler ARCADE + render quest |
| `js/logo.js` | kanvas gravitasi + preview menu |
| `js/tech.js` | render skill/quest + modal detail |
| `js/main.js` | router, load, lightbox, suffix wiring |
| `js/quest.js` / `org.js` / `docs.js` / `poster.js` | dipecah dari `main.js` |

Jika memecah `main.js` menyentuh terlalu banyak import, minimal: `main.js` tetap router + bootstrap, kontroler pindah ke modul masing-masing.

### 7.2 Data flow

`data.js` (konten) → modul render → DOM. Router di `main.js` memanggil controller via `init*`. Semua modul ekspor fungsi murni atau `init*`, injeksi `playSfx` melalui parameter atau import tunggal dari `main.js` tidak dipakai (hindari siklus); SFX dipindah ke `js/audio.js`.

### 7.3 Error handling

- Gambar gagal dimuat: kartu project/dokumenter menyembunyikan gambar rusak dan tetap menampilkan teks/alternatif.
- View Transition tidak tersedia: fallback animasi CSS. `try/catch` di sekitar API.
- Tour berjalan di layar yang tidak ada: berhenti.
- Modal tech: fokus terjebak di dalam modal sampai ditutup.

## 8. Aksesibilitas

- `prefers-reduced-motion`: logo gravitasi statis, tour tidak auto-start, transisi langsung.
- Fokus terlihat di semua kontrol baru (kartu project, tab screen project, modal).
- Kartu project adalah `<a>` (tombol BUKA SITE) atau `<article>` dengan tombol; tab screenshot adalah `<button>` dengan `aria-selected`.
- Modal detail tech `role="dialog"`, `aria-modal="true"`, judul berlabel.

## 9. Performa

- Awal: critical assets ≤ 4 file.
- Screenshot project: `loading="lazy"`, `decoding="async"`, ukuran intrinsik ditulis.
- Dokumenter: `IntersectionObserver` dengan root `#docsGrid`, `rootMargin: 200px`.
- Kanvas logo: `devicePixelRatio` maksimum 2, berhenti saat tab tersembunyi.

## 10. Testing

Self-test Node:

- `core`: `projectFromFile`, `shotIndex`, `shuffleLetters` deterministik untuk seed tetap.
- `data`: `WEB_PROJECTS` punya 5 item, setiap item 2 screenshot, semua URL valid.
- `ui`: hash `#arcade` dikenali router, tidak ada `//` di teks, token warna baru tidak ada (palet tetap).
- `motion`: `flipFrom` fallback tanpa Web Animations, `viewTransition` fallback.
- `projects`: render 5 kartu dengan 2 tab masing-masing.

Playwright matrix: 320×568, 390×844, 768×1024, 1280×720, 1366×640, 640×360. Cek layar arcade tidak overflow, tombol BUKA SITE terlihat, tab screenshot berfungsi, modal tech buka/tutup, tour berhenti saat interaksi, reduced-motion bebas animasi loop.

## 11. Urutan implementasi

1. Data & core: `WEB_PROJECTS`, helpers, test data/core.
2. Layar ARCADE + menu entry + router + test render.
3. Loader critical-only + lazy dokumenter.
4. Logo gravitasi + preview menu.
5. Tech modal detail + quests project.
6. Autoplay tour.
7. FLIP lightbox.
8. Verifikasi Playwright + selftest + review spec.

## 12. Non-goals

- Tidak menambah mode gelap/terang global.
- Tidak memakai framework, bundler, atau dependency runtime.
- Tidak memuat konten blog, sertifikat, atau form kontak baru.
- Tidak mengubah palet, font, atau struktur lima layar lama selain yang disebut di atas.
- Tidak deploy tanpa perintah eksplisit.
