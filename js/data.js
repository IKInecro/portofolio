export const SCREENS = [
  { id: "menu", label: "MENU" },
  { id: "profile", label: "PROFILE" },
  { id: "porto", label: "PORTO DESIGN" },
  { id: "tech", label: "TECH STACK" },
  { id: "arcade", label: "ARCADE PROYEK" },
  { id: "org", label: "ORGANIZATION" },
  { id: "dokumenter", label: "DOKUMENTER" },
];

const POSTER_TITLES = [
  ["1", "Poster 1"],
  ["2", "Poster 2"],
  ["3", "Poster 3"],
  ["4", "Poster 4"],
  ["AWA", "AWA"],
  ["BANNER", "BANNER"],
  ["BANNER (1)", "BANNER (1)"],
  ["Ir SOEKARNO", "Ir SOEKARNO"],
  ["KEINDAHAN", "KEINDAHAN"],
  ["LATIHAN GABUNGAN PENGGALANG JASINGA 2025", "LATIHAN GABUNGAN PENGGALANG JASINGA 2025"],
  [
    "LATIHAN GABUNGAN PENGGALANG JASINGA 2025 (1)",
    "LATIHAN GABUNGAN PENGGALANG JASINGA 2025 (1)",
  ],
  ["Produktif atau membakar diri", "Produktif atau membakar diri"],
  ["WEBINAR", "WEBINAR"],
  ["IGlogo", "IGlogo"],
  ["IGcard", "IGcard"],
  ["SPJBcup", "SPJBcup"],
];

export const POSTERS = POSTER_TITLES.map(([file, title], index) => ({
  id: `poster-${index + 1}`,
  title,
  src: `assets/${file}.webp`,
  thumb: `assets/posters/${file}.webp`,
}));

export const DOCS = Array.from({ length: 158 }, (_, i) => {
  const n = i + 1;
  return {
    id: n,
    src: `assets/gallery_act/${n}.webp`,
    thumb: `assets/thumbs/${n}.webp`,
  };
});

export const SKILLS = [
  { name: "HTML", level: "MAX", pct: 100, color: "#FACC15" },
  { name: "C++ dan Arduino", level: "ADVANCED", pct: 75, color: "#FF4D8D" },
  { name: "CSS", level: "ADVANCED", pct: 75, color: "#0038FF" },
  { name: "Bash", level: "ADVANCED", pct: 75, color: "#22C55E" },
  { name: "Python", level: "ADVANCED", pct: 75, color: "#FF5500" },
  { name: "JavaScript", level: "INTERMEDIATE", pct: 50, color: "#FACC15" },
  { name: "PHP", level: "INTERMEDIATE", pct: 50, color: "#FF4D8D" },
  { name: "Laravel Blade", level: "INTERMEDIATE", pct: 50, color: "#0038FF" },
];

export const PROFILE_FACTS = [
  ["SEKOLAH", "SMA PGRI Jasinga"],
  ["FOKUS", "IoT - Web - Desain"],
  ["ORGANISASI", "4 organisasi"],
  ["PROYEK LIVE", "5 website"],
  ["REPO PUBLIK", "13 repo"],
];

export const PROFILE_TRAITS = [
  ["01", "IoT & RFID", "Membangun sistem absensi dan kontrol pintu berbasis RFID."],
  ["02", "Web Dev", "HTML, CSS, JavaScript, PHP, Laravel Blade."],
  ["03", "Design", "Poster, banner, konten sosial, dan identitas digital."],
  ["04", "Leadership", "8 tahun Kepramukaan, ketua bidang di sekolah."],
];

export const GITHUB = {
  username: "IKInecro",
  url: "https://github.com/IKInecro",
  joined: "2024",
  stats: { repos: 13, stars: 2, followers: 3 },
};

export const REPOS = [
  {
    name: "xampp-CLI",
    url: "https://github.com/IKInecro/xampp-CLI",
    desc: "XAMPP CLI Manager - Terminal-based XAMPP control panel for Apache, MySQL, PHP, phpMyAdmin",
    lang: "JavaScript",
    stars: 1,
    accent: "#FACC15",
  },
  {
    name: "Arduino-cli-manager",
    url: "https://github.com/IKInecro/Arduino-cli-manager",
    desc: "Terminal-based Arduino CLI dashboard - lightweight, zero dependencies, built for low-spec machines",
    lang: "Shell",
    stars: 1,
    accent: "#0038FF",
  },
  {
    name: "lock-door-iot-rfid",
    url: "https://github.com/IKInecro/lock-door-iot-rfid",
    desc: "Sistem kontrol akses pintu otomatis berbasis RFID MFRC522 dan Arduino Nano dengan relay, LCD I2C, buzzer, dan catu daya step-down MP1584EN",
    lang: "Arduino",
    stars: 0,
    accent: "#FF4D8D",
  },
  {
    name: "RFID_absensi",
    url: "https://github.com/IKInecro/RFID_absensi",
    desc: "Sistem absensi berbasis RFID dengan IoT. Tap dan catat kehadiran real-time.",
    lang: "IoT",
    stars: 0,
    accent: "#22C55E",
  },
  {
    name: "web-dw",
    url: "https://github.com/IKInecro/web-dw",
    desc: "ESTRADA Festival 2026 - Dies Natalis ke-5 MNC University. Landing + form pendaftaran tiket, GAS Google Sheet.",
    lang: "HTML",
    stars: 0,
    accent: "#FF5500",
  },
  {
    name: "booth-mncu",
    url: "https://github.com/IKInecro/booth-mncu",
    desc: "Photobooth multi-foto MNCu - plain HTML, frame PNG transparan",
    lang: "HTML",
    stars: 0,
    accent: "#FACC15",
  },
  {
    name: "spin-wheel-SPJB-CUP",
    url: "https://github.com/IKInecro/spin-wheel-SPJB-CUP",
    desc: "exclusife for spjb cup",
    lang: "JavaScript",
    stars: 0,
    accent: "#0038FF",
  },
  {
    name: "flow-app",
    url: "https://github.com/IKInecro/flow-app",
    desc: "Aplikasi alur kerja ringan.",
    lang: "Web",
    stars: 0,
    accent: "#FF4D8D",
  },
  {
    name: "idk-crud",
    url: "https://github.com/IKInecro/idk-crud",
    desc: "test masuk",
    lang: "Web",
    stars: 0,
    accent: "#22C55E",
  },
  {
    name: "mfls",
    url: "https://github.com/IKInecro/mfls",
    desc: "mfls",
    lang: "Web",
    stars: 0,
    accent: "#FF5500",
  },
  {
    name: "hbd-angel",
    url: "https://github.com/IKInecro/hbd-angel",
    desc: "Ucapan ulang tahun interaktif.",
    lang: "Web",
    stars: 0,
    accent: "#FACC15",
  },
  {
    name: "portofolio",
    url: "https://github.com/IKInecro/portofolio",
    desc: "Portofolio web.",
    lang: "Web",
    stars: 0,
    accent: "#0038FF",
  },
  {
    name: "IKInecro",
    url: "https://github.com/IKInecro/IKInecro",
    desc: "my github profile",
    lang: "Markdown",
    stars: 0,
    accent: "#FF4D8D",
  },
];

export const ORGS = [
  {
    id: "tik",
    img: "assets/org/EKSIT.webp",
    org: "EKSIT",
    sub: "SMA PGRI Jasinga",
    years: "2024 - 2025",
    title: "Ketua Bidang TIK",
    desc: "Memimpin inovasi teknologi sekolah, mengelola sistem digital dan mengoordinasikan kegiatan TIK.",
    duties: [
      "Mengelola sistem absensi IoT berbasis RFID untuk seluruh siswa",
      "Koordinator dokumentasi digital tiap kegiatan sekolah",
      "Membangun dan merawat website serta akun media resmi",
    ],
    stats: [["1", "TAHUN"], ["3", "PROGRAM"], ["1", "SISTEM"]],
    accent: "#0038FF",
    text: "#FFFFFF",
  },
  {
    id: "osis",
    img: "assets/org/OSIS.webp",
    org: "OSIS",
    sub: "OSIS SMA PGRI Jasinga",
    years: "2024 - 2025",
    title: "Ketua Bidang Media & Teknologi",
    desc: "Mengelola media sosial dan website OSIS, produksi konten digital, serta integrasi teknologi di setiap kegiatan.",
    duties: [
      "Produksi konten visual dan video untuk setiap agenda OSIS",
      "Merancang identitas digital dan jadwal publikasi",
      "Mengintegrasikan alat digital ke alur kerja kepanitiaan",
    ],
    stats: [["1", "TAHUN"], ["40+", "KONTEN"], ["2", "PLATFORM"]],
    accent: "#FF4D8D",
    text: "#111111",
  },
  {
    id: "pramuka",
    img: "assets/org/PRAMUKA1.webp",
    org: "PRAMUKA",
    sub: "SMA PGRI Jasinga",
    years: "2024 - 2025",
    title: "Sekretaris Ambalan",
    desc: "Mengelola administrasi dan dokumentasi Pramuka, menyusun laporan kegiatan, menjaga komunikasi antar anggota.",
    duties: [
      "Menyusun laporan dan arsip kegiatan ambalan",
      "Menjaga komunikasi dan koordinasi antar anggota",
      "Mendampingi pelatihan administrasi pengurus baru",
    ],
    stats: [["1", "TAHUN"], ["12+", "LAPORAN"], ["1", "ARSIP"]],
    accent: "#FACC15",
    text: "#111111",
  },
  {
    id: "pengalaman",
    img: "assets/org/PENGALAMAN_PRAMUKA.webp",
    org: "PENGALAMAN",
    sub: "5+ Years Journey",
    years: "2019 - Sekarang",
    title: "Aktivitas Kepramukaan",
    desc: "Perkemahan, manajemen acara, dan leadership development. Ikut pelatihan serta kompetisi Pramuka tingkat daerah.",
    duties: [
      "Latihan gabungan penggalang tingkat daerah",
      "Kompetisi dan lomba Pramuka",
      "Pelatihan manajemen acara serta kepemimpinan",
    ],
    stats: [["8", "TAHUN"], ["20+", "KEGIATAN"], ["5+", "LOMBA"]],
    accent: "#FF5500",
    text: "#111111",
  },
];

export const WEB_PROJECTS = [
  {
    id: "marcoflow",
    name: "MarcoFlow",
    domain: "marcoflow.pages.dev",
    url: "https://marcoflow.pages.dev",
    tagline:
      "Editor flowchart di browser: susun algoritma, jalankan debugger langkah-per-langkah, terjemahkan ke 27 bahasa.",
    stack: ["React 19", "TypeScript", "Vite", "Zustand", "CodeMirror 6"],
    shots: ["assets/projects/marcoflow-pages-dev-1.webp", "assets/projects/marcoflow-pages-dev-2.webp"],
    accent: "#0038FF",
  },
  {
    id: "bea",
    name: "BEA Official",
    domain: "beaofficial.pages.dev",
    url: "https://beaofficial.pages.dev",
    tagline:
      "Akademi manajemen terintegrasi: profil, program, dan alur pendaftaran dalam satu halaman.",
    stack: ["HTML", "JavaScript", "CSS", "Cloudflare Pages"],
    shots: ["assets/projects/beaofficial-pages-dev-1.webp", "assets/projects/beaofficial-pages-dev-2.webp"],
    accent: "#FACC15",
  },
  {
    id: "beasiswa",
    name: "Beasiswa MNCU",
    domain: "beasiswa.mncu.ac.id",
    url: "https://beasiswa.mncu.ac.id",
    tagline:
      "Landing pendaftaran MNCU Future Leader Scholarship 2027, beasiswa sarjana sampai 100 persen.",
    stack: ["PHP", "Laravel Blade", "Vite"],
    shots: ["assets/projects/beasiswa-mncu-ac-id-1.webp", "assets/projects/beasiswa-mncu-ac-id-2.webp"],
    accent: "#FF4D8D",
  },
  {
    id: "marcocake",
    name: "Marco Cake",
    domain: "marcocake.pages.dev",
    url: "https://marcocake.pages.dev",
    tagline:
      "Situs booth MARCO CAKE di Lobby MNC University: menu, info booth, dan alur pesanan.",
    stack: ["HTML", "CSS", "JavaScript"],
    shots: ["assets/projects/marcocake-pages-dev-1.webp", "assets/projects/marcocake-pages-dev-2.webp"],
    accent: "#FF5500",
  },
  {
    id: "boothtag",
    name: "Booth MNCU",
    domain: "boothtag.pages.dev",
    url: "https://boothtag.pages.dev",
    tagline:
      "Photobooth multi-foto dengan frame PNG transparan yang bisa dicetak langsung.",
    stack: ["JavaScript", "CSS", "PHP", "Cloudflare Workers"],
    shots: ["assets/projects/boothtag-pages-dev-1.webp", "assets/projects/boothtag-pages-dev-2.webp"],
    accent: "#22C55E",
  },
];

export const TECH_WHY = {
  HTML: "Fondasi semua halaman: struktur semantik yang dipakai SEO dan pembaca layar.",
  CSS: "Layout, tema arcade, dan animasi dikerjakan dengan CSS custom tanpa framework.",
  BASH: "Automasi mesin sendiri: build aset, deploy, dan perlengkapan harian.",
  JAVASCRIPT: "Bahasa utama untuk interaksi web: router, motion, dan komponen tanpa build.",
  "C++": "Dipakai untuk perangkat mikrokontroler seperti sistem absensi dan lock door RFID.",
  PHP: "Backend yang sudah tersedia di hosting sekolah dan kampus, cukup untuk aplikasi absensi.",
  REACT: "Dipakai di MarcoFlow untuk editor flowchart besar dengan state kompleks.",
  PYTHON: "Skrip build aset portofolio, thumbnailing, dan eksperimen IoT di Raspberry Pi.",
  VITE: "Dev server dan bundler cepat untuk aplikasi React dan Laravel Blade.",
  TERMINAL: "Tempat kerja utama untuk git, XAMPP, Arduino CLI, dan deploy.",
  CLOUDFLARE: "Hosting statis, DNS, dan Pages Functions untuk situs proyek.",
  FIGMA: "Desain poster, komponen UI, dan prototipe sebelum ditulis jadi kode.",
  GITHUB: "Versi, isu, dan deploy otomatis untuk semua proyek.",
  ARDUINO: "Mikrokontroler inti di proyek IoT: RFID, sensor, dan aktuator.",
  FACEBOOK: "Sosial resmi untuk organisasi sekolah dan dokumentasi kegiatan.",
  "ARCH LINUX": "OS utama di laptop kerja: kontrol penuh atas paket dan performa.",
  DEBIAN: "Server OS andal untuk layanan rumah dan VPS kecil.",
  UBUNTU: "OS untuk Raspberry Pi dan mesin uji yang stabil.",
};

export const SOUNDS = {
  next: "assets/sound/tombol-keranjang.wav",
  back: "assets/sound/batal.wav",
  select: "assets/sound/pilih.wav",
  open: "assets/sound/mau-ini.wav",
  start: "assets/sound/retrogame.wav",
  page: "assets/sound/ganti-halaman.wav",
  ghostTouch1: "assets/sound/ghost-touch1.wav",
  ghostTouch2: "assets/sound/ghost-touch2.wav",
};

export const CRITICAL_ASSETS = ["assets/profile.webp"];
