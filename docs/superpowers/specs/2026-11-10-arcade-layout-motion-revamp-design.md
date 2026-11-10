# Arcade Layout & Motion Revamp — Design

Tanggal: 2026-11-10
Repo: `IKInecro/portofolio` (working copy: `portofolio-game-revamp`)
Status: disetujui arahnya, menunggu review spec

## 1. Tujuan

Menaikkan kualitas visual dan interaksi portofolio tanpa mengubah alur produk.

- Semua perpindahan terasa hidup: menu ke layar, balik ke menu, ganti tab, filter, pagination, dan lightbox.
- Layout tiap layar dikomposisi ulang agar lebih tegas, unik, dan nyaman di HP maupun desktop.
- Motion terasa arcade tapi tetap terkontrol: tidak mengganggu konten, tidak membuat pusing, tidak berat di HP.
- Tidak ada scroll halaman. Semua konten tetap satu layar.

Ukuran berhasil:

- Setiap navigasi punya animasi masuk/keluar yang arahnya sesuai.
- Tidak ada kartu/teks bertumpuk di 320×568 sampai desktop.
- Tidak ada scrollbar halaman atau panel.
- Keyboard, fokus, dan `prefers-reduced-motion` tetap berfungsi.
- Semua self-test lulus dan verifikasi Playwright matrix bersih.

## 2. Batasan

- Satu halaman HTML, zero-build, vanilla JS/CSS.
- Tidak menambah framework, library, atau aset baru.
- Konten dan teks isi tidak berubah. Tidak ada teks hiasan tanpa fungsi.
- Tidak memakai `//` di teks UI.
- Lima layar dan alur navigasi tetap.
- Tidak mengubah perubahan working tree yang sudah ada di luar lingkup ini.
- Tidak push sampai diminta.

## 3. Arah visual

Neo-brutalist arcade upgrade.

- Palet paper/ink/neon yang sudah ada dipertahankan.
- Border tebal, shadow keras, grid, dan tipografi Oswald/Space Grotesk/JetBrains Mono tetap.
- Tech Stack tetap tema gelap cyber, tapi disatukan oleh bahasa motion dan bentuk panel yang sama.
- Motion seimbang: fade, slide pendek, scale kecil, stagger, glow sesekali. Bukan chaos.

## 4. Arsitektur motion

### 4.1 Token CSS

Ditambahkan di `:root`:

- `--t-fast`: 120ms
- `--t-base`: 220ms
- `--t-slow`: 380ms
- `--ease-out`: cubic-bezier(0.16, 1, 0.3, 1)
- `--ease-in`: cubic-bezier(0.7, 0, 0.84, 0)
- `--ease-spring`: cubic-bezier(0.34, 1.56, 0.64, 1)
- `--enter-x`, `--enter-y`, `--exit-x`, `--exit-y`: diisi per arah navigasi

Semua animasi memakai `transform` dan `opacity`. Tidak ada animasi properti layout.

### 4.2 Modul `js/motion.js`

Modul baru, tanpa dependency.

API:

- `motionAllowed()` — `true` bila `prefers-reduced-motion` tidak aktif.
- `transitionScreen(prevEl, nextEl, direction)` — animasi keluar/masuk layar. `direction` bernilai `forward` atau `back`. Mengembalikan Promise.
- `staggerIn(container, selector, limit)` — beri `--i` pada maksimal `limit` item. CSS memakai `animation-delay: calc(var(--i) * var(--stagger-step))`.
- `swapPanel(element, update)` — crossfade + scale kecil saat isi panel berubah.
- `pulse(element)` — feedback tekan.
- `lockNav()` / `unlockNav()` — mencegah transisi ganda.
- `isNavLocked()` — untuk test dan guard router.

Aturan:

- Reduced motion: semua fungsi langsung menjalankan update tanpa animasi.
- Elemen yang dianimasikan memakai `will-change` hanya selama animasi, lalu dilepas.
- Tidak ada animasi pada elemen yang sedang `hidden`.
- Durasi mengikuti token CSS; JS hanya memilih jenis animasi dan arah.

### 4.3 Choreography perpindahan

| Perpindahan | Efek |
|---|---|
| Menu ke layar | Layar baru fade + slide masuk dari arah konten; layar lama memudar |
| Layar ke menu | Kebalikan arah |
| Ganti tab Tech | Panel lama fade-scale turun, panel baru fade-scale naik; kartu stagger |
| Ganti filter Tech | Kartu yang tersisa masuk stagger; kartu yang hilang fade-scale |
| Porto/Docs/Org next-prev | Stage slide horizontal + fade; counter ikut fade |
| Lightbox buka/tutup | Zoom-fade dari/ke gambar aktif |
| Hover/fokus | Lift 2px, shadow dorong, glow aksen |
| Loader selesai | Ghost melesat ke slot global; judul menu reveal |

## 5. Recompose layout

### 5.1 Shell global

- Chrome atas dan bawah menjadi HUD arcade yang konsisten.
- Padding memakai `env(safe-area-inset-*)` untuk HP berponi.
- Semua layar memakai wrapper stage dengan max-width dan spacing seragam.
- `focus-visible` dikembalikan: outline tebal kontras, bukan dimatikan.
- Tidak ada perubahan pada `100dvh` dan `overscroll-behavior`.

### 5.2 Menu

- Desktop: dua sisi. Kiri judul + ghost; kanan daftar 5 stage.
- Tiap baris: nomor `01–05`, label, panah.
- Hover/fokus: baris naik, shadow dorong, ghost bereaksi.
- Mobile: judul di atas, lima baris di bawah, tetap muat tanpa scroll.
- Nomor urut adalah satu-satunya teks baru.

### 5.3 Profile

- Desktop: kartu player kiri, dossier bio kanan.
- Mobile: satu kolom, kartu lebih ringkas.
- Data yang dipakai hanya yang sudah ada: nama, tagline, bio, badge, sosial, dua pill.
- Animasi masuk: kartu tilt/glare, badge float, bio fade-up bertahap.

### 5.4 Porto Design

- Panggung poster dibingkai layar arcade.
- Judul dan counter berada di HUD panggung.
- Panah besar kiri/kanan; rail thumbnail dengan item aktif auto-center.
- Ganti poster slide + fade searah.
- Lightbox zoom dari thumbnail aktif.

### 5.5 Tech Stack

- Tabs menjadi segmented control; filter menjadi chip baris.
- Inventory desktop 6 kolom, mobile 4 kolom, baris fleksibel.
- Perbaikan anti-overlap yang sudah ada dipertahankan.
- Quests 2×2 desktop, 1 kolom mobile.
- Ganti tab/filter memakai crossfade + stagger.
- Tetap tanpa scroll.

### 5.6 Organization

- Desktop: grid 2×2.
- Mobile: satu kartu per halaman dengan panah dan counter.
- Kartu masuk dengan rotasi kecil; foto zoom halus; ganti halaman slide.

### 5.7 Dokumenter

- Grid 3×2 mobile, 4×3 desktop.
- Thumbnail hover zoom dan border aksen.
- Ganti halaman stagger flip-in; counter fade.
- Lightbox sama dengan Porto.

### 5.8 Interaksi global

- Keyboard: panah, Enter, Esc, Home, Backspace tetap.
- Highlight aktif menu terlihat jelas.
- SFX transisi memakai sound yang sudah ada: `select`, `page`, `back`.
- Magnetic/tilt hanya untuk pointer presisi; tap di HP tetap sederhana.
- Ghost global tetap, tidak menutupi konten.

## 6. Aksesibilitas

- `prefers-reduced-motion: reduce` mematikan animasi dan langsung menampilkan state akhir.
- `focus-visible` terlihat di semua kontrol.
- Perubahan layar tetap memberi fokus ke heading.
- Lightbox tetap menahan fokus dan menutup dengan Esc.
- Kontras teks dipertahankan; efek glow tidak boleh menurunkan keterbacaan.

## 7. Testing dan verifikasi

Self-test Node:

- `test/motion.selftest.mjs` baru: arah transisi, reduced-motion, stagger limit, nav lock.
- Update `test/ui.selftest.mjs`: token motion ada, tidak ada scroll panel tech, tidak ada `//` di teks.
- Semua test lama wajib tetap lulus.

Playwright matrix:

- 320×568, 360×640, 390×844, 768×1024, 1280×720, 1366×640, 640×360 landscape.
- Cek: tidak ada scroll, tidak ada overlap, semua layar dan tab bisa dibuka.
- Cek transisi berjalan dan selesai; tidak ada elemen tertinggal `opacity: 0`.
- Cek reduced-motion: konten langsung terlihat.
- Cek keyboard: tab focus terlihat, Esc/panah berfungsi.

## 8. Urutan implementasi

1. Token motion + `motion.js` + test.
2. Shell global + Menu.
3. Profile.
4. Porto + lightbox.
5. Tech Stack.
6. Organization + Dokumenter.
7. Polish hover, fokus, keyboard.
8. Verifikasi penuh + update checklist plan.

## 9. Non-goals

- Tidak menambah halaman, konten, atau aset.
- Tidak mengganti alur lima layar.
- Tidak memakai canvas/WebGL.
- Tidak menambah dependency runtime.
- Tidak push sebelum diminta.
