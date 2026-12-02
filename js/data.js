export const SCREENS = [
  { id: "menu", label: "MENU" },
  { id: "profile", label: "PROFILE" },
  { id: "porto", label: "PORTO DESIGN" },
  { id: "tech", label: "TECH STACK" },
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

export const QUESTS = [
  {
    name: "xampp-CLI",
    url: "https://github.com/IKInecro/xampp-CLI",
    desc: "Command-line XAMPP manager for local dev. Control Apache dan MySQL lewat terminal.",
    tag: "CLI",
    stars: 3,
    accent: "#FACC15",
    text: "#111111",
  },
  {
    name: "Arduino-cli-manager",
    url: "https://github.com/IKInecro/Arduino-cli-manager",
    desc: "Alat manajemen Arduino CLI. Compile dan upload sketch tanpa IDE.",
    tag: "IOT",
    stars: 2,
    accent: "#0038FF",
    text: "#FFFFFF",
  },
  {
    name: "RFID_absensi",
    url: "https://github.com/IKInecro/RFID_absensi",
    desc: "Sistem absensi berbasis RFID dengan IoT. Tap dan catat kehadiran real-time.",
    tag: "IOT",
    stars: 2,
    accent: "#FF4D8D",
    text: "#111111",
  },
  {
    name: "idk-crud",
    url: "https://github.com/IKInecro/idk-crud",
    desc: "Aplikasi CRUD dasar untuk belajar alur data fullstack.",
    tag: "WEB",
    stars: 1,
    accent: "#22C55E",
    text: "#111111",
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
    accent: "#FF5500",
    text: "#111111",
  },
];

export const SOUNDS = {
  next: "assets/sound/tombol-keranjang.wav",
  back: "assets/sound/batal.wav",
  select: "assets/sound/pilih.wav",
  open: "assets/sound/mau-ini.wav",
  start: "assets/sound/retrogame.wav",
  page: "assets/sound/ganti-halaman.wav",
};

export const CRITICAL_ASSETS = ["assets/profile.webp"];
