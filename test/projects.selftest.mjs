// Render smoke test untuk kartu project. DOM stub minimal supaya modul bisa
// dijalankan di Node tanpa browser.
import test from "node:test";
import assert from "node:assert/strict";
import { WEB_PROJECTS } from "../js/data.js";

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.className = "";
    this.dataset = {};
    this.style = { setProperty() {} };
    this.attributes = {};
    this.textContent = "";
    this.listeners = {};
    this.classList = {
      _set: new Set(),
      add: (...names) => names.forEach((n) => this.classList._set.add(n)),
      remove: (...names) => names.forEach((n) => this.classList._set.delete(n)),
      toggle: (name, force) => {
        if (force) this.classList._set.add(name);
        else this.classList._set.delete(name);
      },
      contains: (name) => this.classList._set.has(name),
    };
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  appendChild(node) {
    this.children.push(node);
    return node;
  }
  replaceChildren(...nodes) {
    this.children = [...nodes];
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const cls = selector.replace(/^\./, "");
    const out = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (typeof child.className === "string" && child.className.split(/\s+/).includes(cls)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
}

globalThis.document = { createElement: (tag) => new FakeElement(tag) };

const { buildProjectCard } = await import("../js/projects.js");

function flatten(node) {
  return [node, ...node.children.flatMap(flatten)];
}

test("lima kartu project terbentuk dengan tombol demo", () => {
  const cards = WEB_PROJECTS.map((project) => buildProjectCard(project));
  assert.equal(cards.length, 5);
  cards.forEach((card, index) => {
    const nodes = flatten(card);
    const link = nodes.find((n) => n.className === "neo-btn project-open");
    assert.ok(link, `${WEB_PROJECTS[index].id} punya tombol`);
    assert.equal(link.href, WEB_PROJECTS[index].url);
    assert.equal(link.target, "_blank");
    assert.match(link.rel, /noopener/);
  });
});

test("kartu punya label kartrid dan nomor urut", () => {
  WEB_PROJECTS.forEach((project, index) => {
    const card = buildProjectCard(project);
    assert.equal(card.dataset.cart, `CART-${index + 1}`, `${project.id} label`);
    const name = card.querySelector(".project-name");
    assert.ok(name.children.length > 0, `${project.id} nama dibungkus span untuk skew`);
  });
});

test("kedua screenshot tampil bersamaan tanpa tab", () => {
  for (const project of WEB_PROJECTS) {
    const card = buildProjectCard(project);
    const shots = card.querySelectorAll(".project-shot");
    assert.equal(shots.length, 2, `${project.id} dua shot`);
    // Keduanya tampil berdampingan lewat grid; tidak ada tab ganti foto.
    assert.ok(shots.every((img) => img.className.includes("project-shot")), `${project.id} kelas shot`);
    assert.equal(card.querySelectorAll(".project-shot-tab").length, 0, `${project.id} tanpa tab`);
    assert.equal(card.querySelectorAll(".project-shot-tabs").length, 0);
  }
});

test("footer project ada di dalam panel info", () => {
  const card = buildProjectCard(WEB_PROJECTS[0]);
  const body = card.querySelector(".project-body");
  const foot = body.querySelector(".project-foot");
  assert.ok(foot, "foot di dalam body");
  assert.ok(foot.querySelector(".project-open"), "tombol di dalam foot");
  assert.equal(body.dataset.no, "01");
  assert.equal(card.querySelector(".project-shot-count").textContent, "2 SCREENSHOT");
});
