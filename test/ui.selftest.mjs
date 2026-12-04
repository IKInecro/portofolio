import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const cssPath = new URL("../css/style.css", import.meta.url);
const css = existsSync(cssPath) ? readFileSync(cssPath, "utf8") : "";

function visibleText(source) {
  return source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ");
}

test("shell punya loader dan app", () => {
  for (const id of ["loader", "app", "ghost", "loaderPercent", "loaderContinue"]) {
    assert.match(html, new RegExp(`id="${id}"`), `#${id}`);
  }
});

test("tombol menu tanpa panah dan tanpa nomor", () => {
  const menu = html.match(/<div[^>]*id="menuList"[\s\S]*?<\/div>/);
  assert.ok(menu, "menuList");
  assert.equal((menu[0].match(/<button/g) || []).length, 6);
  assert.equal((menu[0].match(/data-screen=/g) || []).length, 6);
  // Panah dan nomor urut sudah dihapus dari kartu menu.
  assert.doesNotMatch(menu[0], /menu-arrow|menu-index|→/);
  assert.doesNotMatch(css, /\.menu-arrow/);
  assert.doesNotMatch(css, /counter\(menu-row\)/);
});

test("tidak memakai tailwind", () => {
  assert.doesNotMatch(html, /cdn\.tailwindcss\.com/);
});

test("dimuat sebagai module", () => {
  assert.match(html, /<script type="module" src="js\/main\.js"><\/script>/);
});

test("teks terlihat bebas garis miring ganda", () => {
  assert.doesNotMatch(visibleText(html), /\/\//);
});

test("viewport mengizinkan zoom", () => {
  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/);
  assert.ok(viewport, "meta viewport");
  assert.doesNotMatch(viewport[1], /user-scalable=no/);
  assert.match(viewport[1], /width=device-width/);
});

test("semua layar dan kontrol inti ada", () => {
  for (const id of [
    "screen-menu",
    "screen-profile",
    "screen-porto",
    "screen-tech",
    "screen-dokumenter",
    "menuList",
    "posterStage",
    "posterPrev",
    "posterNext",
    "posterTitle",
    "posterCounter",
    "posterRail",
    "docsGrid",
    "docsPrev",
    "docsNext",
    "docsCounter",
    "lightbox",
    "lightboxImage",
    "lightboxPrev",
    "lightboxNext",
    "lightboxClose",
    "sfxToggle",
    "screenTitle",
    "pageDots",
    "backToMenu",
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `#${id}`);
  }
});

test("css mengunci layout tanpa scroll", () => {
  assert.match(css, /height:\s*100dvh/);
  assert.match(css, /html,\s*body\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /overscroll-behavior:\s*none/);
});

test("tech stack tidak scroll dan kartu tidak bertumpuk", () => {
  assert.doesNotMatch(css, /\.tech-panel\.is-active\s*\{[^}]*overflow-y:\s*auto/);
  assert.match(css, /\.tech-inventory-grid\s*\{[^}]*grid-auto-rows:\s*minmax\(0,\s*1fr\)/);
});

test("css punya breakpoint mobile dan reduced motion", () => {
  assert.match(css, /@media\s*\(max-width:\s*640px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test("css memakai token warna lengkap", () => {
  for (const token of ["#FAFAFA", "#111111", "#FACC15", "#FF4D8D", "#0038FF", "#22C55E", "#FF5500"]) {
    assert.ok(css.toUpperCase().includes(token), token);
  }
});

test("css bebas tailwind", () => {
  assert.doesNotMatch(css.toLowerCase(), /tailwind/);
});

test("css mendefinisikan kelas inti", () => {
  for (const cls of [".screen", ".is-active", ".neo-btn", ".neo-card", ".menu-row", ".stage", ".grid-docs", ".page-dots", ".lightbox"]) {
    assert.ok(css.includes(cls), cls);
  }
});

const mainPath = new URL("../js/main.js", import.meta.url);
const main = existsSync(mainPath) ? readFileSync(mainPath, "utf8") : "";

test("preloader tahan aset gagal", () => {
  assert.match(main, /Promise\.allSettled/);
  assert.match(main, /\.catch\(/);
  assert.match(main, /decode\(\)/);
});

test("audio aman sebelum gesture dan tersimpan", () => {
  const audioSrc = readFileSync(new URL("../js/audio.js", import.meta.url), "utf8");
  assert.match(audioSrc, /play\(\)\.catch\(/);
  assert.match(audioSrc, /localStorage/);
  assert.match(audioSrc, /sfx/);
});

test("router memakai hash dan satu handler keyboard", () => {
  assert.match(main, /hashchange/);
  assert.match(main, /popstate/);
  assert.equal((main.match(/addEventListener\("keydown"/g) || []).length, 1);
  assert.match(main, /ArrowLeft/);
  assert.match(main, /ArrowRight/);
  assert.match(main, /currentScreen/);
});

test("escape menghormati lightbox", () => {
  assert.match(main, /Escape/);
  assert.match(main, /isLightboxOpen\(\)/);
  assert.match(main, /back\(\)/);
});

test("tombol kembali menutup lightbox lebih dulu", () => {
  const popBlock = main.match(/function onPopState\(\)[\s\S]*?\n}/);
  assert.ok(popBlock, "onPopState");
  assert.match(popBlock[0], /isLightboxOpen\(\)/);
  assert.match(popBlock[0], /closeLightbox\(\)/);

  const closeBlock = main.match(/export function closeLightbox\(\)[\s\S]*?\n}/);
  assert.ok(closeBlock, "closeLightbox");
  assert.match(closeBlock[0], /offsetParent|\.screen\.is-active/);
  assert.match(closeBlock[0], /focusHeading/);
});

test("menu memakai listener, bukan onclick inline", () => {
  assert.doesNotMatch(html, /onclick=/i);
  assert.match(main, /menuList/);
  assert.match(main, /addEventListener\("click"/);
  assert.match(main, /initMenu/);
});

test("profile dan tech punya kontrol dua panel", () => {
  assert.match(html, /data-page="0"/);
  assert.match(html, /data-page="1"/);
  assert.match(html, /data-tab="skills"/);
  assert.match(html, /data-tab="quests"/);
  assert.match(main, /initProfile/);
  assert.match(main, /initTech/);
});

test("poster carousel dan lightbox terpasang", () => {
  assert.match(main, /initPosters/);
  assert.match(main, /posterPrev/);
  assert.match(main, /posterNext/);
  assert.match(main, /posterRail/);
  assert.match(main, /openLightbox/);
  assert.match(main, /wrapIndex/);
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
});

test("organization dan dokumenter dipaginasi", () => {
  const docsSrc = readFileSync(new URL("../js/docs.js", import.meta.url), "utf8");
  assert.match(main, /initOrg/);
  assert.match(main, /initDocs/);
  assert.match(docsSrc, /docsPerPage/);
  assert.match(docsSrc, /paginate/);
  assert.match(html, /id="docsGrid"[^>]*data-page="0"/);
  assert.match(html, /id="docsCounter"/);
});

test("organization berupa slider satu kartu dengan navigasi", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  // Hanya kartu aktif yang tampil, bukan berempat sekaligus.
  const orgCard = css.match(/\.org-card \{[\s\S]*?\n\}/)[0];
  assert.match(orgCard, /display:\s*none/);
  assert.match(css, /\.org-card\.is-active \{[^}]*display:\s*grid/);
  // grid satu kolom + panah kiri/kanan selalu tampil
  const grid = css.match(/\.org-grid \{[\s\S]*?\n\}/)[0];
  assert.match(grid, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.doesNotMatch(grid, /repeat\(2/);
  const nav = css.match(/\.org-nav-btn \{[\s\S]*?\n\}/)[0];
  assert.doesNotMatch(nav, /display:\s*none/);
  assert.match(nav, /display:\s*flex/);
  // JS: semua viewport bisa geser (dulu hanya mobile)
  const block = main.match(/function renderOrg\(\)[\s\S]*?\n}/)[0];
  assert.doesNotMatch(block, /isMobileLayout/);
  assert.match(block, /index === orgPage/);
  const step = main.match(/function stepOrg\(delta\)[\s\S]*?\n  }/)[0];
  assert.doesNotMatch(step, /isMobileLayout/);
});

test("menu: judul dan daftar rata kiri, bukan di tengah", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const stage = [...css.matchAll(/\.menu-stage \{[\s\S]*?\n\}/g)].map((m) => m[0]);
  assert.ok(stage.length > 0);
  assert.ok(stage.some((b) => /justify-items:\s*start/.test(b)), "stage rata kiri");
  const list = [...css.matchAll(/\.menu-list \{[\s\S]*?\n\}/g)].map((m) => m[0]);
  assert.ok(list.some((b) => /width:\s*100%/.test(b) && /max-width:\s*620px/.test(b)), "daftar lebar kolom kiri");
  // Tidak ada lagi kartu preview di kanan
  assert.doesNotMatch(css, /\.menu-preview/);
});

test("profil diisi: fakta, keahlian, tautan cepat", () => {
  for (const cls of ["profile-facts", "profile-traits", "profile-quick"]) {
    assert.match(html, new RegExp(`class="${cls}"`), cls);
  }
  assert.equal((html.match(/class="profile-fact"/g) || []).length, 5);
  assert.equal((html.match(/class="trait-card"/g) || []).length, 4);
  assert.equal((html.match(/class="quick-link neo-btn"/g) || []).length, 4);
  // Tautan cepat benar-benar pindah layar lewat router.
  assert.match(main, /function handleJump[\s\S]*?go\(button\.dataset\.screen\)/);
  assert.match(main, /getElementById\("screen-profile"\)[\s\S]*?handleJump/);
});

test("panel repo github memakai REPOS, bukan LABEL quest", () => {
  const techSrc = readFileSync(new URL("../js/tech.js", import.meta.url), "utf8");
  assert.match(techSrc, /import \{[^}]*REPOS[^}]*\} from "\.\/data\.js"/);
  const block = techSrc.match(/export function renderQuests\(\)[\s\S]*?\n}/)[0];
  assert.match(block, /REPOS\.map/);
  assert.doesNotMatch(block, /WEB_PROJECTS/);
  assert.match(block, /BUKA REPO/);
  assert.doesNotMatch(techSrc, /QUESTS/);
  assert.doesNotMatch(html, /QUESTS/);
  assert.match(html, />REPO GITHUB</);
});

test("setiap layar punya label aksesibel", () => {
  for (const id of ["menu", "profile", "porto", "tech", "arcade", "org", "dokumenter"]) {
    const section = html.match(new RegExp(`<section id="screen-${id}"[^>]*>`));
    assert.ok(section, `section ${id}`);
    assert.match(section[0], /aria-labelledby="[^"]+"/);
  }
});

test("tombol ikon punya aria-label", () => {
  for (const id of ["posterPrev", "posterNext", "docsPrev", "docsNext", "lightboxPrev", "lightboxNext", "lightboxClose", "orgPrev", "orgNext"]) {
    const tag = html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`));
    assert.ok(tag, `tombol ${id}`);
    assert.match(tag[0], /aria-label="[^"]+"/);
  }
  // Ghost punya aria-label
  assert.match(html, /id="ghost"[^>]*aria-label/, "ghost aria-label");
});

test("fokus pindah dan tombol lanjut membuka menu", () => {
  assert.match(main, /focusHeading/);
  assert.match(main, /\.focus\(/);
  assert.match(main, /loaderContinue/);
  assert.match(main, /go\("menu"\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(html, /aria-modal="true"/);
});

test("cleanup halaman lama dan cache deploy", () => {
  assert.equal(existsSync(new URL("../gallery.html", import.meta.url)), false);
  const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
  assert.match(vercel, /no-store/);
  assert.match(vercel, /max-age=31536000/);
});

test("tidak ada sisa tailwind di runtime", () => {
  const files = ["../index.html", "../css/style.css", "../js/main.js", "../js/core.js", "../js/data.js"];
  for (const file of files) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8").toLowerCase();
    assert.doesNotMatch(text, /tailwind/, file);
  }
});

test("main.js berjalan di DOM stub", () => {
  const script = new URL("./main.runtime.mjs", import.meta.url).pathname;
  const run = spawnSync(process.execPath, [script], { encoding: "utf8", timeout: 15000 });
  assert.equal(run.status, 0, run.stderr || run.stdout);
});

test("loader hilang dari tab order dan tablet memakai grid 2x3", () => {
  assert.match(css, /\.loader\[hidden\]\s*\{[^}]*display:\s*none/);
  assert.match(css, /@media\s*\(max-width:\s*1023px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*display:\s*none/);
});

test("data konten dipakai oleh modul tampilan", () => {
  const techSrc = readFileSync(new URL("../js/tech.js", import.meta.url), "utf8");
  assert.match(techSrc, /renderSkills/);
  assert.match(techSrc, /TECH_ITEMS/);
  assert.match(techSrc, /renderQuests/);
  assert.match(techSrc, /WEB_PROJECTS/);
  assert.match(main, /renderOrgs/);
  assert.match(main, /ORGS/);
});

test("css punya token motion", () => {
  for (const token of ["--t-fast", "--t-base", "--t-slow", "--ease-out", "--ease-spring"]) {
    assert.match(css, new RegExp(token.replace("-", "\\-")));
  }
});

test("router memakai motion director dan nav lock", () => {
  assert.match(main, /from "\.\/motion\.js"/);
  assert.match(main, /transitionScreen/);
  assert.match(main, /isNavLocked/);
  assert.match(main, /staggerIn/);
});

test("arcade dua screenshot tumpuk atas-bawah dan utuh", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const blocks = [...css.matchAll(/\n\.project-shots \{[\s\S]*?\n\}/g)].map((m) => m[0]);
  const shots = blocks.at(-1);
  assert.match(shots, /flex-direction:\s*column/);
  assert.doesNotMatch(shots, /grid-template-columns:\s*repeat\(2/);
  assert.match(css, /\.project-shot img \{[\s\S]*?object-fit:\s*contain/);
});

test("profil di layar sempit: satu aliran, tidak ada yang meluap", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /@media \(max-width: 900px\) \{\s*\n\s*\.profile-stage \{[\s\S]*?flex-direction:\s*column/);
  // Foto profil tidak lagi abu-abu saat diam (dulu grayscale 100%).
  const img = css.match(/\.profile-img-box img \{[\s\S]*?\n\}/g).at(-1);
  assert.doesNotMatch(img, /grayscale\(1|grayscale\(100%/);
});

test("menu memakai satu skala tipografi responsif antar breakpoint", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /\.menu-row \.menu-label \{[\s\S]*?font-size:\s*clamp\(/);
});

test("kartu menu kotak penuh tanpa radius dan tanpa aksen samping", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  // Blok aktif adalah yang beranotasi (blok lama tanpa radius sudah tidak berlaku).
  const row = css.match(/\/\* Kartu menu: kotak penuh[\s\S]*?\.menu-row \{[\s\S]*?\n\}/)[0];
  assert.match(row, /border-radius:\s*0/);
  assert.match(row, /border:\s*3px solid var\(--ink\)/);
  assert.doesNotMatch(row, /border-left:/);
  // Tidak ada strip warna di kiri saat idle maupun hover/fokus.
  assert.doesNotMatch(css, /--accent-row/);
  const hovers = [...css.matchAll(/\.menu-row:hover,[\s\S]*?\n\}/g)].map((m) => m[0]);
  assert.ok(hovers.some((b) => /background:\s*var\(--orange\)/.test(b)), "sorot jingga");
  // Glitch klasik tetap terpasang.
  for (const k of ["btnPop", "btnTilt", "btnGlitch", "btnBorder", "btnFlicker"]) {
    assert.match(css, new RegExp(`@keyframes ${k}`), k);
  }
  assert.match(main, /btn-glitch/);
});

test("menu tanpa nomor urut dan fokus terlihat", () => {
  assert.doesNotMatch(html, /class="menu-index"/);
  assert.equal((html.match(/class="menu-label"/g) || []).length, 6);
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*[34]px solid/);
});

test("profile memakai stagger saat masuk", () => {
  const block = main.match(/function renderProfile\(\)[\s\S]*?\n}/);
  assert.ok(block);
  assert.match(block[0], /staggerIn/);
});

test("porto memakai swapPanel dan lightbox dianimasikan", () => {
  assert.match(main, /swapPanel/);
  assert.match(css, /lightbox-in/);
  assert.match(main, /app\.inert = true/);
});

test("tech memakai staggered panel dan filter", () => {
  const techSrc = readFileSync(new URL("../js/tech.js", import.meta.url), "utf8");
  const tabBlock = techSrc.match(/export function setTechTab\([\s\S]*?\n}/);
  assert.ok(tabBlock);
  assert.match(tabBlock[0], /staggerIn/);
  // Layout baru: rak kategori, bukan filter bar.
  assert.match(techSrc, /TECH_GROUPS/);
  assert.match(techSrc, /tech-group-row/);
  assert.match(css, /max-width:\s*640px\)[\s\S]*?repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
});

test("org dan dokumenter memakai transisi halaman", () => {
  const docsSrc = readFileSync(new URL("../js/docs.js", import.meta.url), "utf8");
  assert.match(docsSrc, /function renderDocs[\s\S]*?staggerIn/);
  assert.match(main, /stepOrg[\s\S]*?swapPanel/);
  assert.match(docsSrc, /stepPage[\s\S]*?swapPanel/);
});

test("ghost berada di atas konten layar agar bisa diklik", () => {
  const zIndexOf = (selector) => {
    const start = css.indexOf(selector);
    assert.ok(start >= 0, selector);
    const block = css.slice(start, css.indexOf("}", start));
    const found = block.match(/z-index:\s*(-?\d+)/);
    return found ? Number(found[1]) : NaN;
  };
  const ghostZ = zIndexOf(".global-ghost-slot");
  const screenZ = zIndexOf(".screen {");
  assert.ok(Number.isFinite(ghostZ), "ghost slot punya z-index");
  assert.ok(ghostZ > screenZ, `ghost ${ghostZ} di atas screen ${screenZ}`);
  assert.match(css, /\.global-ghost-slot #ghost[^{]*\{[^}]*pointer-events:\s*none/, "ghost tidak menangkap pointer");
  assert.match(main, /window\.addEventListener\("pointerdown"[\s\S]*?overControl/);
  assert.match(main, /\[role='button'\][\s\S]*?\[tabindex\]/, "kontrol di bawah ghost tetap menang");
});

test("reduced motion dan fokus tetap aman", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
  assert.doesNotMatch(css, /:focus-visible\s*\{[^}]*outline:\s*none/);
});

const audioPath = new URL("../js/audio.js", import.meta.url);
const audio = existsSync(audioPath) ? readFileSync(audioPath, "utf8") : "";

test("audio dipisah ke modul sendiri", () => {
  assert.match(audio, /export function playSfx/);
  assert.match(audio, /export function toggleSfx/);
  assert.match(audio, /localStorage/);
  assert.match(main, /from "\.\/audio\.js"/);
});

test("loader hanya memuat aset critical", () => {
  const preloadBlock = main.match(/export function initPreloader\(\)[\s\S]*?\n}\n/);
  assert.ok(preloadBlock);
  assert.match(preloadBlock[0], /buildManifest/);
  assert.doesNotMatch(preloadBlock[0], /POSTERS\.map/);
  assert.doesNotMatch(preloadBlock[0], /DOCS\.map/);
});

test("layar arcade ada dengan struktur aksesibel", () => {
  const section = html.match(/<section id="screen-arcade"[^>]*>/);
  assert.ok(section);
  assert.match(section[0], /aria-labelledby="[^"]+"/);
  assert.match(html, /id="arcadeGrid"/);
  assert.match(html, /id="arcadeCounter"/);
  // Satu di menu, satu tautan cepat di profil.
  assert.equal((html.match(/data-screen="arcade"/g) || []).length, 2);
});

test("projects merender dari WEB_PROJECTS dengan tombol demo", () => {
  const src = readFileSync(new URL("../js/projects.js", import.meta.url), "utf8");
  assert.match(src, /WEB_PROJECTS/);
  assert.match(src, /BUKA SITE/);
  assert.match(src, /noopener noreferrer/);
  assert.doesNotMatch(src, /github\.com\/IKInecro\/(flow-app|BEA|mfls|marco-cake|booth-TAG)/);
});

test("dokumenter memakai interseksi untuk muat thumbnail", () => {
  const docsPath = new URL("../js/docs.js", import.meta.url);
  assert.ok(existsSync(docsPath), "js/docs.js");
  const docsSrc = readFileSync(docsPath, "utf8");
  assert.match(docsSrc, /IntersectionObserver/);
  assert.match(docsSrc, /rootMargin/);
  assert.doesNotMatch(docsSrc, /image\.loading\s*=\s*"lazy"/);
});

test("tech detail modal tersedia dan focus trap", () => {
  const techPath = new URL("../js/tech.js", import.meta.url);
  assert.ok(existsSync(techPath), "js/tech.js");
  const techSrc = readFileSync(techPath, "utf8");
  assert.match(techSrc, /openTechDetail/);
  assert.match(techSrc, /closeTechDetail/);
  assert.match(techSrc, /"Escape"/);
  assert.match(techSrc, /TECH_WHY/);
  const modal = html.match(/id="techDetail"[^>]*>/);
  assert.ok(modal, "#techDetail");
  assert.match(modal[0], /role="dialog"/);
  assert.match(modal[0], /aria-modal="true"/);
  assert.match(main, /from "\.\/tech\.js"/);
});

test("menu tanpa kartu preview dan tanpa teks kanvas berjalan", () => {
  // Kartu preview di samping daftar menu sudah dihapus.
  assert.doesNotMatch(html, /id="menuPreview"|menu-preview/);
  assert.doesNotMatch(css, /\.menu-preview/);
  assert.doesNotMatch(main, /initMenuPreview/);
  // Kanvas huruf jatuh juga sudah tidak ada.
  assert.doesNotMatch(html, /id="logoField"/);
  assert.doesNotMatch(main, /initLogoField/);
  assert.ok(!existsSync(new URL("../js/logo.js", import.meta.url)), "logo.js dihapus");
  // Menu tetap memakai satu kolom penuh.
  assert.match(css, /\.menu-stage \{[\s\S]*?grid-template-areas:\s*\n?\s*"head"\s*\n?\s*"list"/);
});

test("tour autoplay berhenti saat interaksi", () => {
  const tourSrc = readFileSync(new URL("../js/tour.js", import.meta.url), "utf8");
  assert.match(tourSrc, /3600/);
  assert.match(tourSrc, /stopTour/);
  assert.match(tourSrc, /pointerdown/);
  assert.match(html, /id="tourToggle"/);
});

test("teks UI modul baru bebas garis miring ganda", () => {
  for (const file of ["projects", "tech", "tour", "docs", "audio"]) {
    const src = readFileSync(new URL(`../js/${file}.js`, import.meta.url), "utf8");
    const withoutUrls = src.replace(/(https?:)?\/\//g, "");
    const literals = [...withoutUrls.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"/g)].map((m) => m[1]);
    for (const text of literals) {
      if (!/\s/.test(text)) continue;
      assert.doesNotMatch(text, /\/\//, `${file}: ${text}`);
    }
  }
});

test("arcade satu project per layar, dua foto berdampingan", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

  // Hanya kartu aktif yang tampil.
  assert.match(css, /\.project-card \{[^}]*display:\s*none/);
  assert.match(css, /\.project-card\.is-active \{[^}]*display:\s*grid/);

  // Dua screenshot sejajar horizontal, bukan ditumpuk (blok terakhir menang).
  const shotBlocks = [...css.matchAll(/\.project-shots \{[\s\S]*?\n\}/g)].map((m) => m[0]);
  assert.ok(shotBlocks.length > 0, ".project-shots");
  const withColumns = shotBlocks.filter((b) => /grid-template-columns:\s*repeat\(2/.test(b));
  assert.ok(withColumns.length > 0, "shot punya 2 kolom");
  assert.ok(withColumns.some((b) => /display:\s*grid/.test(b)), "shot memakai grid");
  // Tidak boleh ada blok absolut yang menumpuk kedua foto.
  assert.ok(!shotBlocks.some((b) => /position:\s*absolute;\s*inset:\s*0;\s*overflow:\s*hidden/.test(b)));

  // Tidak ada tab ganti foto: keduanya selalu terlihat.
  const script = readFileSync(new URL("../js/projects.js", import.meta.url), "utf8");
  assert.doesNotMatch(script, /project-shot-tab/);
  assert.doesNotMatch(script, /setProjectShot/);
  assert.match(script, /2 SCREENSHOT/);
  assert.match(script, /body\.append\(foot\)/);

  // Grid tidak memaksa tinggi konten melebihi track layar.
  assert.match(css, /#screen-arcade \.arcade-grid \{[^}]*min-height:\s*0/);
});
test("foto arcade tampil utuh sesuai rasio asli dan berjarak", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const shot = [...css.matchAll(/\.project-shot \{[\s\S]*?\n\}/g)].map((m) => m[0]);
  const contain = shot.filter((b) => /object-fit:\s*contain/.test(b));
  assert.ok(contain.length > 0, "foto memakai object-fit: contain (tidak dipotong)");
  assert.ok(contain.some((b) => /aspect-ratio:\s*1366\s*\/\s*768/.test(b)), "wadah rasio foto asli");
  assert.ok(!shot.some((b) => /object-fit:\s*cover/.test(b) && !/object-fit:\s*contain/.test(b)), "tidak ada cover");

  // Jarak antar foto minimum 8px di setiap blok .project-shots.
  const shots = [...css.matchAll(/\.project-shots \{[\s\S]*?\n\}/g)].map((m) => m[0]);
  assert.ok(shots.length > 0, ".project-shots");
  for (const block of shots) {
    const gap = block.match(/\bgap:\s*([^;]+);/);
    assert.ok(gap, `gap wajib ada: ${block.replace(/\s+/g, " ").slice(0, 80)}`);
    const px = gap[1].match(/(\d+(?:\.\d+)?)px/g) || [];
    assert.ok(px.length > 0, `gap harus px, bukan ${gap[1]}`);
    const minPx = Math.min(...px.map((v) => parseFloat(v)));
    assert.ok(minPx >= 8, `gap ${gap[1]} minimal 8px`);
  }
});

test("porto: poster utuh plus panel info terpisah", () => {
  const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(html, /class="poster-info"/);
  assert.match(html, /id="posterTitle"[^>]*class="poster-title"/);
  assert.match(html, /id="posterCounter"/);
  assert.match(html, /id="posterFull"/);
  assert.doesNotMatch(html, /class="stage-caption"/, "caption dipindah ke panel info");
  assert.match(css, /\.stage img \{[^}]*object-fit:\s*contain/, "poster tidak dipotong");
  assert.match(css, /#screen-porto\.is-active \{[^}]*grid-template-rows:\s*auto minmax\(0, 1fr\) auto/, "tiga baris");
  // Rail tidak lagi memotong thumbnail
  const thumb = css.match(/\.rail-thumb img \{[\s\S]*?\n\}/);
  assert.ok(thumb);
  assert.match(thumb[0], /object-fit:\s*contain/);
});


test("keyboard global diam saat modal tech terbuka", () => {
  const handler = main.match(/function onGlobalKeydown\(event\) \{[\s\S]*?\n\}/);
  assert.ok(handler, "onGlobalKeydown");
  assert.match(handler[0], /isTechDetailOpen\(\)/);
  const guardAt = handler[0].indexOf("isTechDetailOpen");
  const escapeAt = handler[0].indexOf('event.key === "Escape"');
  assert.ok(guardAt > 0 && guardAt < escapeAt, "guard sebelum cabang Escape");
});

test("paging arcade memindahkan fokus ke kartu baru", () => {
  const src = readFileSync(new URL("../js/projects.js", import.meta.url), "utf8");
  assert.match(src, /function revealActiveShotTab/);
  assert.match(src, /moveFocus: true/);
  const keyBlock = src.match(/grid\.addEventListener\("keydown"[\s\S]*?\n  \}\);/);
  assert.ok(keyBlock, "keydown grid");
  assert.match(keyBlock[0], /preventDefault/);
  assert.match(keyBlock[0], /stopPropagation/);
});

test("ronde 8: menu selector slot (3 terlihat, sisanya mundur)", () => {
  assert.match(html, /id="menuSlotWindow"/, "penanda jendela slot ada");
  assert.match(html, /class="menu-row[\s\S]*data-screen="profile"/);
  assert.equal((html.match(/class="menu-row/g) || []).length, 6, "enam baris tetap enam");
  assert.equal((html.match(/class="menu-no"/g) || []).length, 6, "tiap baris punya nomor slot");
  assert.match(css, /\.menu-row\[data-slot="center"\][\s\S]*?background:\s*var\(--orange\)/, "tengah = oranye");
  assert.match(css, /translateY\(calc\(-50% \+ var\(--slot-y, 0px\)\)\)/, "baris digeser transform");
  assert.match(main, /addEventListener\(\s*"wheel"/, "roda menu ada");
  assert.match(main, /aria-current/, "aria-current untuk item tengah");
});

test("ronde 8: judul kembali Oswald, VCR hanya label", () => {
  assert.match(css, /--font-title:\s*"Oswald"/, "variabel font judul");
  assert.match(css, /url\("\.\.\/assets\/fonts\/oswald-latin\.woff2"\)/, "Oswald self-host");
  assert.match(html, /assets\/fonts\/oswald-latin\.woff2/);
  assert.match(css, /#menuHeading\.brutal-headline,[\s\S]*?font-family:\s*var\(--font-title\)/, "judul menu Oswald");
});

test("ronde 8: tech stack gelap + kartu verifikasi", () => {
  assert.match(css, /#screen-tech\.is-active \{[^}]*background:\s*#0d1117/, "latar gelap lagi");
  const card = css.match(/#screen-tech \.tech-icon-card \{[\s\S]*?\n\}/);
  assert.ok(card, "aturan kartu tech");
  const accented = [...css.matchAll(/#screen-tech \.tech-icon-card \{[^}]*?\}/g)].some((m) => /border-bottom:\s*5px solid var\(--tech-accent/.test(m[0]));
  assert.ok(accented, "garis aksen bawah");
  assert.match(css, /#screen-tech \.tech-card-line/, "baris SINCE/status");
  assert.match(readFileSync(new URL("../js/tech.js", import.meta.url), "utf8"), /TECH_SINCE/);
});

test("ronde 8: kartu profil bergaya GitHub, glitch tetap", () => {
  assert.match(html, /class="gh-cover"/);
  assert.match(html, /class="gh-stats"/);
  assert.match(html, /class="gh-bars"/);
  assert.match(html, /class="gh-cells"/);
  assert.match(html, /data-text="IKI MARCO"[^>]*id="profileGlitchHeadline"/, "glitch judul utuh");
  assert.match(main, /function renderContributionGraph/);
  assert.equal((html.match(/class="gh-cells"/g) || []).length, 1);
});

test("ronde 8: grid latar satu sumber & ghost tak berubah", () => {
  assert.equal((html.match(/menu-bg-grid/g) || []).length, 0, "grid lama sudah dibuang");
  assert.doesNotMatch(css, /\.menu-bg-grid[^{]*\{[^}]*background-image/);
  assert.match(css, /\.deck::after \{[\s\S]*?background-size:\s*32px 32px/);
  for (const kf of ["ghostShake", "ghostGlitch", "ghostDragShake", "upNDown"]) {
    assert.equal((css.match(new RegExp("@keyframes " + kf + "\\b", "g")) || []).length, 1, kf);
  }
});

test("ronde 8: loader hidup tapi ghost loader tetap", () => {
  assert.match(css, /@keyframes loaderSweep/);
  assert.match(css, /@keyframes loaderBlink/);
  assert.match(css, /@keyframes cassetteLights/);
  assert.match(html, /id="ghost"[^>]*aria-label="Ghost sedang memuat aset"/);
  assert.match(html, /id="loaderPercent"/);
});

test("ronde 9: slot menu pudar bukan terpotong + judul tengah", () => {
  assert.match(css, /#screen-menu \.menu-list-wrap \{[^}]*mask-image/, "jendela memudar");
  assert.doesNotMatch(css, /#screen-menu \.menu-list-wrap \{[^}]*overflow:\s*hidden[^}]*\}[^}]*height:\s*calc\(var\(--slot-window-h/, "tinggi jendela dari JS");
  assert.match(css, /#screen-menu \.menu-head \{[^}]*text-align:\s*center/, "judul tengah");
  assert.match(html, /class="menu-side menu-side-l"/, "plat status kiri");
  assert.match(html, /class="menu-side menu-side-r"/, "plat kontrol kanan");
  assert.match(main, /--slot-opacity/, "opacity per baris");
});

test("ronde 9: menu ingat item lewat #menu-<slug>", () => {
  const coreSrc = readFileSync(new URL("../js/core.js", import.meta.url), "utf8");
  assert.match(coreSrc, /startsWith\("menu-"\)/, "hash #menu-<slug> dikenali");
  assert.match(main, /menuReturnSlug/);
  assert.match(main, /refreshMenuSlot/);
  assert.match(main, /window\.history\.replaceState\(null, "", `#menu-\$\{slug\}`\)/);
  const backFn = main.match(/export function back\(\) \{[\s\S]*?\n\}/);
  assert.ok(backFn, "back()");
  assert.match(backFn[0], /#menu-\$\{entry\}/, "back menulis #menu-<item>");
  assert.match(backFn[0], /historyDepth = 0/, "tanpa menumpuk riwayat");
});

test("ronde 9: foto profil sedikit lebih besar", () => {
  const rule = [...css.matchAll(/\.profile-img-box \{[^}]*\}/g)].map((m) => m[0]).pop();
  assert.match(rule, /width:\s*clamp\(118px/, "lebar foto dinaikkan");
});
