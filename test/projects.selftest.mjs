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

const { buildProjectCard, setProjectShot } = await import("../js/projects.js");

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

test("setiap kartu punya dua tab screenshot dengan satu aktif", () => {
  for (const project of WEB_PROJECTS) {
    const card = buildProjectCard(project);
    const tabs = card.querySelectorAll(".project-shot-tab");
    assert.equal(tabs.length, 2, `${project.id} tab`);
    assert.equal(tabs.filter((t) => t.attributes["aria-selected"] === "true").length, 1);
    assert.equal(card.querySelectorAll(".project-shot").length, 2);
  }
});

test("setProjectShot memindah satu tab aktif", () => {
  const card = buildProjectCard(WEB_PROJECTS[0]);
  setProjectShot(card, 1);
  const tabs = card.querySelectorAll(".project-shot-tab");
  assert.equal(tabs[0].attributes["aria-selected"], "false");
  assert.equal(tabs[1].attributes["aria-selected"], "true");
  const images = card.querySelectorAll(".project-shot");
  assert.ok(images[0].classList.contains("is-active") === false);
  assert.ok(images[1].classList.contains("is-active") === true);
});
