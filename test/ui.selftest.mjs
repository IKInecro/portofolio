import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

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
