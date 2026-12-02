import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  CRITICAL_ASSETS,
  DOCS,
  POSTERS,
  REPOS,
  GITHUB,
  SCREENS,
  ORGS,
  SKILLS,
  SOUNDS,
  WEB_PROJECTS,
} from "../js/data.js";

const root = new URL("..", import.meta.url).pathname;

test("jumlah konten sesuai data lama", () => {
  assert.equal(POSTERS.length, 16);
  assert.equal(DOCS.length, 158);
  assert.equal(SKILLS.length, 8);
  assert.equal(REPOS.length, 13);
  assert.equal(ORGS.length, 4);
  assert.equal(SCREENS.length, 7);
});

test("dokumenter memakai sumber asli dan thumbnail", () => {
  assert.equal(DOCS[0].src, "assets/gallery_act/1.webp");
  assert.equal(DOCS[0].thumb, "assets/thumbs/1.webp");
  assert.equal(DOCS[157].src, "assets/gallery_act/158.webp");
  assert.equal(DOCS[157].thumb, "assets/thumbs/158.webp");
  assert.ok(DOCS.every((d, i) => d.id === i + 1));
});

test("poster memakai file sumber dan thumbnail yang ada", () => {
  assert.equal(POSTERS[0].title, "Poster 1");
  assert.equal(POSTERS[0].src, "assets/1.webp");
  assert.equal(POSTERS[0].thumb, "assets/posters/1.webp");
  for (const poster of POSTERS) {
    assert.ok(existsSync(join(root, poster.src)), `sumber ${poster.src}`);
    assert.ok(existsSync(join(root, poster.thumb)), `thumb ${poster.thumb}`);
  }
});

test("setiap sfx punya file", () => {
  assert.deepEqual(Object.keys(SOUNDS).sort(), [
    "back",
    "ghostTouch1",
    "ghostTouch2",
    "next",
    "open",
    "page",
    "select",
    "start",
  ]);
  for (const [kind, path] of Object.entries(SOUNDS)) {
    assert.ok(existsSync(join(root, path)), `${kind}: ${path}`);
  }
});

test("aset kritis ada", () => {
  for (const path of CRITICAL_ASSETS) {
    assert.ok(existsSync(join(root, path)), path);
  }
});

test("skills dan quests memakai nilai lama", () => {
  assert.deepEqual(
    SKILLS.map((s) => s.pct),
    [100, 75, 75, 75, 75, 50, 50, 50],
  );
  assert.equal(SKILLS[0].name, "HTML");
  // Semua repo publik IKInecro, satu entri per repo, tanpa duplikat.
  assert.equal(REPOS[0].name, "xampp-CLI");
  assert.ok(REPOS.every((r) => r.url.startsWith("https://github.com/IKInecro/")));
  assert.equal(new Set(REPOS.map((r) => r.name)).size, REPOS.length);
  for (const name of ["lock-door-iot-rfid", "web-dw", "booth-mncu", "spin-wheel-SPJB-CUP", "flow-app", "IKInecro"]) {
    assert.ok(REPOS.some((r) => r.name === name), name);
  }
  assert.equal(GITHUB.username, "IKInecro");
});

test("organisasi lengkap", () => {
  assert.deepEqual(
    ORGS.map((o) => o.title),
    [
      "Ketua Bidang TIK",
      "Ketua Bidang Media & Teknologi",
      "Sekretaris Ambalan",
      "Aktivitas Kepramukaan",
    ],
  );
  for (const org of ORGS) {
    assert.ok(existsSync(join(root, org.img)), org.img);
    // Panel info tidak boleh kopong: ada tugas dan angka.
    assert.ok(org.duties.length >= 3, `${org.id} duties`);
    assert.equal(org.stats.length, 3, `${org.id} stats`);
  }
});

test("lima project web lengkap dengan dua screenshot", () => {
  assert.equal(WEB_PROJECTS.length, 5);
  assert.deepEqual(
    WEB_PROJECTS.map((p) => p.domain),
    [
      "marcoflow.pages.dev",
      "beaofficial.pages.dev",
      "beasiswa.mncu.ac.id",
      "marcocake.pages.dev",
      "boothtag.pages.dev",
    ],
  );
  for (const project of WEB_PROJECTS) {
    assert.equal(project.shots.length, 2, `${project.id} shot`);
    for (const shot of project.shots) {
      assert.ok(existsSync(join(root, shot)), shot);
    }
    assert.ok(project.url.startsWith("https://"), project.url);
    assert.ok(project.stack.length > 0, `${project.id} stack`);
    assert.ok(project.tagline.length > 0, `${project.id} tagline`);
  }
});
