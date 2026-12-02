import { WEB_PROJECTS } from "./data.js";
import { formatCounter, wrapIndex } from "./core.js";
import { playSfx } from "./audio.js";
import { staggerIn, swapPanel } from "./motion.js";

let projectIndex = 0;

export function buildProjectCard(project) {
  const card = document.createElement("article");
  card.className = "project-card";
  card.dataset.project = project.id;
  card.dataset.cart = `CART-${WEB_PROJECTS.indexOf(project) + 1}`;
  card.style.setProperty("--accent", project.accent);

  const screen = document.createElement("div");
  screen.className = "project-screen";

  const shots = document.createElement("div");
  shots.className = "project-shots";
  const images = project.shots.map((src, index) => {
    const image = document.createElement("img");
    image.src = src;
    image.alt = `${project.name} tampilan ${index + 1}`;
    image.width = 960;
    image.height = 540;
    image.loading = "lazy";
    image.decoding = "async";
    image.className = index === 0 ? "project-shot is-active" : "project-shot";
    image.addEventListener("error", () => image.classList.add("is-broken"));
    return image;
  });
  shots.append(...images);

  const tabs = document.createElement("div");
  tabs.className = "project-shot-tabs";
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", `Screenshot ${project.name}`);
  const tabButtons = project.shots.map((_, index) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = index === 0 ? "project-shot-tab is-active" : "project-shot-tab";
    tab.dataset.shot = String(index);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(index === 0));
    tab.setAttribute("aria-label", `Tampilan ${index + 1}`);
    tab.textContent = String(index + 1);
    return tab;
  });
  tabs.append(...tabButtons);
  screen.append(shots, tabs);

  const body = document.createElement("div");
  body.className = "project-body";
  const name = document.createElement("h3");
  name.className = "project-name";
  const nameText = document.createElement("span");
  nameText.textContent = project.name;
  name.appendChild(nameText);
  const domain = document.createElement("p");
  domain.className = "project-domain";
  domain.textContent = project.domain;
  const tagline = document.createElement("p");
  tagline.className = "project-tagline";
  tagline.textContent = project.tagline;
  const stack = document.createElement("ul");
  stack.className = "project-stack";
  for (const item of project.stack) {
    const chip = document.createElement("li");
    chip.textContent = item;
    stack.appendChild(chip);
  }
  body.append(name, domain, tagline, stack);

  const foot = document.createElement("div");
  foot.className = "project-foot";
  const counter = document.createElement("span");
  counter.className = "project-shot-count";
  counter.textContent = "SCREEN 1 / 2";
  const open = document.createElement("a");
  open.className = "neo-btn project-open";
  open.href = project.url;
  open.target = "_blank";
  open.rel = "noopener noreferrer";
  open.textContent = "BUKA SITE →";
  foot.append(counter, open);

  card.append(screen, body, foot);
  return card;
}

export function setProjectShot(card, shot) {
  if (!card) return;
  const images = [...card.querySelectorAll(".project-shot")];
  const tabs = [...card.querySelectorAll(".project-shot-tab")];
  if (!images.length || shot < 0 || shot >= images.length) return;
  images.forEach((image, index) => image.classList.toggle("is-active", index === shot));
  tabs.forEach((tab, index) => {
    const active = index === shot;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  const count = card.querySelector(".project-shot-count");
  if (count) count.textContent = `SCREEN ${shot + 1} / ${images.length}`;
}

export function renderProjects() {
  const grid = document.getElementById("arcadeGrid");
  if (!grid) return;
  grid.replaceChildren(...WEB_PROJECTS.map((project) => buildProjectCard(project)));
  syncProjectCards();
  staggerIn(grid, ".project-card", 5);
}

function syncProjectCards() {
  const grid = document.getElementById("arcadeGrid");
  const cards = grid ? [...grid.querySelectorAll(".project-card")] : [];
  cards.forEach((card, index) => card.classList.toggle("is-active", index === projectIndex));
  const counter = document.getElementById("arcadeCounter");
  if (counter) counter.textContent = formatCounter(projectIndex, WEB_PROJECTS.length);
}

function revealActiveShotTab() {
  // swapPanel memperbarui DOM di tengah animasi; tunggu microtask supaya
  // kartu baru sudah ter-render sebelum fokus dipindah.
  queueMicrotask(() => {
    const incoming = document.querySelector(".project-card.is-active");
    const target = incoming && (incoming.querySelector(".project-shot-tab") || incoming.querySelector(".project-open"));
    if (target) target.focus({ preventScroll: true });
  });
}

function stepProject(delta, { moveFocus = false } = {}) {
  projectIndex = wrapIndex(projectIndex + delta, WEB_PROJECTS.length);
  playSfx("page");
  if (moveFocus) {
    const fromCard = document.activeElement && document.activeElement.closest
      ? document.activeElement.closest(".project-card")
      : null;
    if (fromCard && fromCard.offsetParent === null) revealActiveShotTab();
  }
  const panel = swapPanel(document.getElementById("arcadeGrid"), syncProjectCards, { x: delta * 22 });
  if (moveFocus) {
    // swapPanel async (animasi) — update terjadi di tengah, jadi pindahkan
    // fokus setelah promise selesai.
    Promise.resolve(panel).then(revealActiveShotTab);
  }
  return panel;
}

export function initProjects(ctx) {
  const grid = document.getElementById("arcadeGrid");
  if (!grid) return;

  grid.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const card = event.target.closest(".project-card");
    if (!card) return;
    event.preventDefault();
    event.stopPropagation();
    stepProject(event.key === "ArrowRight" ? 1 : -1, { moveFocus: true });
  });

  grid.addEventListener("click", (event) => {
    const tab = event.target.closest(".project-shot-tab");
    if (!tab) return;
    const card = tab.closest(".project-card");
    const shot = Number(tab.dataset.shot);
    if (!Number.isInteger(shot)) return;
    playSfx("select");
    setProjectShot(card, shot);
  });

  const registry = ctx && ctx.registerArrows;
  if (registry) {
    registry("arcade", {
      prev: () => stepProject(-1),
      next: () => stepProject(1),
    });
  }
  if (ctx && ctx.registerEnter) ctx.registerEnter("arcade", renderProjects);
}
