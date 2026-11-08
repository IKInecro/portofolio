import test from "node:test";
import assert from "node:assert/strict";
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
  for (const id of ["loader", "app", "pacman", "loaderTrack", "loaderPercent", "loaderContinue"]) {
    assert.match(html, new RegExp(`id="${id}"`), `#${id}`);
  }
});

test("enam elemen data-screen dan lima tombol menu", () => {
  assert.equal((html.match(/data-screen=/g) || []).length, 6);
  const menu = html.match(/<div[^>]*id="menuList"[\s\S]*?<\/div>/);
  assert.ok(menu, "menuList");
  assert.equal((menu[0].match(/<button/g) || []).length, 5);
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
    "screen-org",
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
  assert.match(main, /play\(\)\.catch\(/);
  assert.match(main, /localStorage/);
  assert.match(main, /sfx/);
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
  assert.match(main, /initOrg/);
  assert.match(main, /initDocs/);
  assert.match(main, /docsPerPage/);
  assert.match(main, /paginate/);
  assert.match(html, /id="docsGrid"[^>]*data-page="0"/);
  assert.match(html, /id="docsCounter"/);
});

test("setiap layar punya label aksesibel", () => {
  for (const id of ["menu", "profile", "porto", "tech", "org", "dokumenter"]) {
    const section = html.match(new RegExp(`<section id="screen-${id}"[^>]*>`));
    assert.ok(section, `section ${id}`);
    assert.match(section[0], /aria-labelledby="[^"]+"/);
  }
});

test("tombol ikon punya aria-label", () => {
  for (const id of ["posterPrev", "posterNext", "docsPrev", "docsNext", "lightboxPrev", "lightboxNext", "lightboxClose", "pacman"]) {
    const tag = html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`));
    assert.ok(tag, `tombol ${id}`);
    assert.match(tag[0], /aria-label="[^"]+"/);
  }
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
