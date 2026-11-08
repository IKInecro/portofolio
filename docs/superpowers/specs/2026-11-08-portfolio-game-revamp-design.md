# Portofolio Game-Like Single Screen — Design

Tanggal: 2026-11-08
Repo: `IKInecro/portofolio`
Status: draft untuk review

## 1. Tujuan

Mengubah portofolio dari website scroll menjadi aplikasi satu layar bergaya game.

Pengunjung masuk lewat loader, mendarat di menu utama, lalu memilih satu dari lima layar. Tidak ada scroll halaman. Semua perpindahan memakai tombol, panah, keyboard, dan SFX.

Target pengunjung: rekruter, guru, teman organisasi, dan siapa pun yang membuka link dari bio atau CV.

Ukuran berhasil:

- Semua konten utama bisa diakses tanpa scroll.
- Perpindahan layar terasa seperti game, bukan website.
- Loader selesai dengan progres yang jujur dan tidak menggantung.
- Tampilan konsisten neo-brutalism di desktop dan mobile.
- Tidak ada regresi pada konten yang sudah ada.

## 2. Prinsip dan batasan

- Satu halaman HTML. Bukan multi-page.
- Tanpa scroll di body maupun layar. Konten panjang dipaginasi.
- Zero-build. Vanilla JS, CSS custom, tanpa Tailwind CDN.
- Semua tema neo-brutalism. Gaya cyberpunk lama dibuang.
- Tidak memakai `//` di teks UI. Judul utama `IKI MARCO`.
- Mobile portrait dan desktop sama-sama didukung.
- SFX saja, tanpa BGM.
- Aset dipreload sebelum menu aktif. Ada jalur keluar jika jaringan sangat lambat.
- `prefers-reduced-motion` dihormati.
- Konten lama dipertahankan: bio, sosial, 16 poster, 8 skill, 4 quest, 4 organisasi, 158 foto.

## 3. Peta layar

```
BOOT (loader pacman)
  └─ MENU
       ├─ PROFILE
       ├─ PORTO DESIGN
       ├─ TECH STACK
       ├─ ORGANIZATION
       └─ DOKUMENTER
```

Menu adalah akar. Setiap layar kembali ke menu. Tidak ada navigasi antar layar isi secara langsung.

Chrome global:

- Kiri: tombol `MENU`.
- Tengah: nama layar dan indikator halaman.
- Kanan: toggle `SFX ON` atau `SFX OFF`.
- Bawah: hint kontrol.

Kontrol:

| Input | Aksi |
|---|---|
| `Esc`, `Backspace`, tombol MENU | kembali |
| `ArrowLeft`, `ArrowRight` | item atau halaman sebelumnya dan berikutnya |
| `Enter`, klik | buka atau pilih |
| `Home` | ke menu |
| Swipe kiri dan kanan | setara panah, tanpa scroll vertikal |

URL hash menyimpan layar aktif (`#profile`, `#porto`, `#tech`, `#org`, `#dokumenter`). Tombol back browser berfungsi.

## 4. Layout per layar

Semua layar memakai grid `header / stage / footer` dengan tinggi `100dvh` dan `overflow: hidden`.

### MENU

- Judul `IKI MARCO`, subjudul mono.
- Lima tombol baris panjang, lebar maksimal 560px, tinggi 64px desktop dan 52px mobile.
- Tiap tombol berisi nomor `01` sampai `05`, label, dan panah.
- Hover dan tekan menggeser shadow.
- Footer `INSERT COIN — 2026` dan pacman idle kecil.

### PROFILE

Desktop satu halaman:

- Kiri: kartu foto, sosial, badge.
- Kanan: headline `IKI MARCO`, bio, empat pill, strip mini-stat.

Mobile dua halaman:

- Halaman 1: foto kecil, nama, bio ringkas.
- Halaman 2: pill, pencapaian, sosial.

Indikator `1/1` di desktop, `1/2` di mobile.

### PORTO DESIGN

Gaya map select.

- Panggung poster besar di tengah, `object-fit: contain`.
- Panah kiri dan kanan besar.
- Nama poster dan counter `03 / 16`.
- Rail thumbnail, maksimal tujuh terlihat.
- Tombol `LIHAT FULL` membuka lightbox.
- Mobile: panggung lebih pendek, panah di bawah, rail berupa titik.

### TECH STACK

Dua halaman dengan toggle `SKILLS` dan `QUESTS`.

- Skills: delapan bar, dua kolom desktop dan satu kolom mobile, berisi level dan persen.
- Quests: empat kartu project berisi judul, stack, dan tautan GitHub.
- Panel neo-brutalism, bukan cyberpunk.

### ORGANIZATION

- Desktop: grid 2x2 berisi TIK, OSIS, Sekretaris Ambalan, Aktivitas Pramuka.
- Mobile: satu kartu per halaman, empat halaman.
- Tiap kartu berisi foto, badge, tahun, judul, dan deskripsi pendek.

### DOKUMENTER

- Desktop: 5x2, 10 foto per halaman, 16 halaman.
- Mobile: 2x3, 6 foto per halaman, 27 halaman.
- Counter halaman dan panah.
- Klik foto membuka lightbox dengan panah dan `Esc`.
- Thumbnail 480px dipreload. File asli dimuat saat lightbox dibuka.

## 5. Visual

Token:

| Token | Nilai |
|---|---|
| background | `#FAFAFA` |
| ink | `#111111` |
| yellow | `#FACC15` |
| pink | `#FF4D8D` |
| blue | `#0038FF` |
| green | `#22C55E` |
| orange | `#FF5500` |

Aturan:

- Border 3px solid ink.
- Shadow keras `8px 8px 0 #111`.
- Sudut kartu 0 sampai 24px, tidak konsisten dibuat seragam.
- Font: Oswald untuk judul, Space Grotesk untuk isi, JetBrains Mono untuk label.
- Gradient hanya pada divider empat warna.
- Tidak ada glow neon, scanline permanen, atau matrix rain.
- Animasi idle dibatasi: hanya pacman, kursor, dan glitch judul sesekali.

## 6. Loader, audio, transisi

### Loader

- Layar penuh, track titik horizontal.
- Pacman bergerak sesuai progres preload.
- Teks `MEMUAT ASET 64%` dan `102 / 158`.
- Klik pacman memicu chomp dan boost animasi.
- Klik track memindahkan pacman ke titik terdekat.
- Setelah 100 persen, pacman mencapai ujung, flash satu frame, lalu masuk menu.
- Jika 20 detik belum selesai, tombol `LANJUT` muncul. Dokumenter memuat thumbnail secara bertahap.
- `prefers-reduced-motion`: loader menjadi progress bar statis.

### SFX

| Aksi | File |
|---|---|
| Masuk layar, next | `tombol keranjang.wav` |
| Kembali, batal, Esc | `batal.wav` |
| Pilih tombol atau item | `pilih_pilih_rasaatautoping.wav` |
| Buka detail atau konfirmasi | `mau ini.wav` |
| Mulai atau buka menu | `retrogame.wav` |
| Ganti halaman | `tambah kurang barang di keranjang.wav` |

- Volume 0.5, `preload="auto"`.
- Audio di-unlock pada gesture pertama.
- Toggle SFX disimpan di `localStorage`.

### Transisi

- Forward: layar lama keluar ke kiri, layar baru masuk dari kanan, 220ms, dengan glitch satu frame.
- Back: kebalikan forward.
- Overlay scanline hanya saat transisi.
- Tidak ada animasi yang menyebabkan layout shift.

## 7. Arsitektur teknis

Struktur file:

```
portofolio/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── core.js        # fungsi murni, bisa dites Node
│   ├── data.js        # daftar poster, foto, skill, quest, organisasi
│   └── main.js        # DOM, router, preloader, audio, controller
├── assets/
│   ├── thumbs/        # thumbnail 480px untuk dokumenter
│   ├── posters/       # thumbnail poster
│   └── sound/         # SFX dari marco-cake
├── test/
│   └── core.selftest.mjs
├── docs/superpowers/specs/
└── vercel.json
```

Perubahan dari struktur lama:

- `gallery.html` dihapus.
- Tailwind CDN dihapus.
- `js/main.js` lama diganti.
- `css/style.css` ditulis ulang.
- `assets/gallery_act` tetap sebagai sumber file asli.
- `assets/org` dan poster asli tetap.

Komponen JS:

- `AssetPreloader`: manifest, batas konkurensi 6, progres, `decode()`.
- `AudioManager`: unlock, play, toggle, persistensi.
- `ScreenRouter`: hash, stack, fokus, transisi, keyboard.
- `Pager`: indeks, wrap, render indikator, tombol prev dan next.
- `Lightbox`: daftar gambar, indeks, fokus trap, panah, Esc.
- `MenuController`: lima tombol, SFX, hash.
- `PosterController`: panggung, rail, lightbox.
- `DocsController`: grid per breakpoint, lightbox.
- `ProfileController`: dua halaman di mobile.
- `TechController`: toggle Skills dan Quests.
- `OrgController`: pagination kartu.

Tidak ada framework. Tidak ada dependency runtime.

Layout kunci:

- `html, body { height: 100%; overflow: hidden; overscroll-behavior: none; }`
- `#app { height: 100dvh; }`
- `.screen { position: absolute; inset: 0; display: grid; grid-template-rows: auto 1fr auto; overflow: hidden; }`
- `touch-action: manipulation` untuk mencegah double-tap zoom, pinch zoom tetap aktif.

## 8. Data dan aset

- Poster: 16 item, nama dan file dari daftar lama.
- Dokumenter: 158 item, `assets/gallery_act/1.webp` sampai `158.webp`.
- Skills: HTML, C++ dan Arduino, CSS, Bash, Python, JavaScript, PHP, Laravel Blade.
- Quests: xampp-CLI, Arduino-cli-manager, RFID_absensi, idk-crud.
- Organisasi: Ketua Bidang TIK, Ketua Bidang Media dan Teknologi OSIS, Sekretaris Ambalan, Aktivitas Kepramukaan.
- SFX disalin dari `marco-cake/asset/sound`.
- Thumbnail dibuat dengan Pillow, lebar 340px, WebP kualitas 52.
- Thumbnail poster lebar 640px, WebP kualitas 58.
- Ukuran ini hasil pengukuran: 480px/720px kualitas 70 menghasilkan 6.7 MB, melewati batas.
- File asli tidak diubah dan hanya dipakai lightbox.

## 9. Aksesibilitas

- Setiap layar punya heading dan `aria-label`.
- Perpindahan layar memindahkan fokus ke heading layar.
- Lightbox memakai `role="dialog"`, `aria-modal="true"`, focus trap, dan mengembalikan fokus.
- Tombol punya label teks, bukan hanya ikon.
- `Escape` selalu menutup atau kembali.
- `prefers-reduced-motion` mematikan transisi dan idle animation.
- Pinch zoom tidak diblokir.
- Kontras teks minimal 4.5:1.

## 10. Performa

- Preload total target di bawah 4 MB, batas keras 4.5 MB.
- Thumbnail dokumenter sekitar 2.6 MB.
- Thumbnail poster sekitar 1.1 MB.
- SFX total sekitar 0.45 MB.
- Total terukur 3.78 MB.
- Font memakai `display=swap` dan preconnect.
- `fetchpriority="high"` untuk aset kritis.
- Tidak ada CDN runtime.
- `vercel.json` diubah: HTML `no-store`, aset `public, max-age=31536000, immutable`.
- Tidak ada request pihak ketiga selain Google Fonts.

## 11. Testing

- `test/core.selftest.mjs` menguji:
  - perhitungan halaman untuk 158 foto pada 10 dan 6 per halaman;
  - wrap indeks poster;
  - manifest preload tidak duplikat;
  - jumlah item sesuai data.
- Pemeriksaan statis:
  - tidak ada `overflow: scroll` atau `auto` pada body;
  - tidak ada `//` di teks UI (URL dan path file tidak dihitung);
  - semua path aset ada.
- Uji manual:
  - desktop 1440x900, 1280x720;
  - mobile 390x844 dan 360x640;
  - keyboard saja;
  - `prefers-reduced-motion`;
  - jaringan lambat, tombol `LANJUT`;
  - audio terkunci sebelum gesture.

## 12. Cutover dan deployment

- Kerja di branch baru dari `main`.
- Konten lama disimpan sampai layar baru lolos uji manual.
- Setelah lolos, `gallery.html` dihapus dan `index.html` diganti.
- Deploy tetap ke Vercel.
- Commit dipisah: aset, CSS, JS, HTML, test, docs.

## 13. Di luar cakupan

- BGM.
- Backend, analytics, CMS.
- Multi-bahasa.
- Game engine atau canvas.
- Perubahan pada repo `marco-cake`.
- Redesign konten baru di luar konten yang sudah ada.
