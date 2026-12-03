import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let failures = 0;

function check(label, condition) {
  if (condition) {
    console.log(`ok - ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL - ${label}`);
  }
}

const root = new URL("..", import.meta.url).pathname;
const thumbsDir = join(root, "assets/thumbs");
const postersDir = join(root, "assets/posters");
const soundDir = join(root, "assets/sound");

const expectedSounds = [
  "tombol-keranjang.wav",
  "batal.wav",
  "pilih.wav",
  "mau-ini.wav",
  "retrogame.wav",
  "ganti-halaman.wav",
];

check("folder assets/thumbs ada", existsSync(thumbsDir));
check("folder assets/posters ada", existsSync(postersDir));

const fontsDir = join(root, "assets/fonts");
for (const f of [
  "oswald-latin.woff2",
  "vcr-osd-mono-latin.woff2",
  "space-grotesk-latin.woff2",
  "jetbrains-mono-latin.woff2",
  "pixelify-sans-latin.woff2",
  "press-start-2p-latin.woff2",
]) {
  check(`font ${f} tersedia`, existsSync(join(fontsDir, f)));
}
check("folder assets/sound ada", existsSync(soundDir));

if (existsSync(thumbsDir)) {
  let missing = 0;
  for (let i = 1; i <= 158; i += 1) {
    if (!existsSync(join(thumbsDir, `${i}.webp`))) missing += 1;
  }
  check("158 thumbnail dokumenter lengkap", missing === 0);
  if (missing > 0) console.error(`  thumbnail hilang: ${missing}`);
}

if (existsSync(postersDir)) {
  const posters = readdirSync(postersDir).filter((f) => f.endsWith(".webp"));
  check("16 thumbnail poster", posters.length === 16);
  if (posters.length !== 16) console.error(`  jumlah poster: ${posters.length}`);
}

if (existsSync(soundDir)) {
  for (const name of expectedSounds) {
    check(`sfx ${name} ada`, existsSync(join(soundDir, name)));
  }
}

function dirSize(dir) {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir).reduce((sum, name) => {
    const p = join(dir, name);
    const s = statSync(p);
    return sum + (s.isDirectory() ? dirSize(p) : s.size);
  }, 0);
}

const totalBytes = dirSize(thumbsDir) + dirSize(postersDir) + dirSize(soundDir);
const totalMB = totalBytes / (1024 * 1024);
check(`total aset ${totalMB.toFixed(2)} MB < 4.5 MB`, totalMB < 4.5);

if (failures > 0) {
  console.error(`\n${failures} assertion gagal`);
  process.exit(1);
}

console.log("\nsemua assertion aset lulus");
