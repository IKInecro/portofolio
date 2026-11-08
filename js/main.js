import { CRITICAL_ASSETS, DOCS, POSTERS, SCREENS, SOUNDS } from "./data.js";
import {
  buildManifest,
  clampPage,
  docsPerPage,
  formatCounter,
  hashForScreen,
  pageCount,
  paginate,
  progressPercent,
  screenFromHash,
  wrapIndex,
} from "./core.js";

const SFX_KEY = "sfx";
const SFX_VOLUME = 0.5;
const PRELOAD_CONCURRENCY = 6;

const audioCache = new Map();
let sfxEnabled = true;
let audioUnlocked = false;

function readSfxPreference() {
  try {
    return localStorage.getItem(SFX_KEY) !== "off";
  } catch {
    return true;
  }
}

function saveSfxPreference() {
  try {
    localStorage.setItem(SFX_KEY, sfxEnabled ? "on" : "off");
  } catch {
    // localStorage bisa diblokir; preferensi cukup berlaku di sesi ini.
  }
}

export function isSfxEnabled() {
  return sfxEnabled;
}

export function unlockAudio() {
  audioUnlocked = true;
}

export function playSfx(kind) {
  if (!sfxEnabled) return;
  const base = audioCache.get(kind);
  if (!base) return;
  const node = base.cloneNode(true);
  node.volume = SFX_VOLUME;
  node.play().catch(() => {
    // Browser menolak audio sebelum gesture pertama. Bukan error.
  });
}

export function toggleSfx() {
  sfxEnabled = !sfxEnabled;
  saveSfxPreference();
  syncSfxToggle();
  if (sfxEnabled) playSfx("select");
}

function syncSfxToggle() {
  const button = document.getElementById("sfxToggle");
  if (!button) return;
  button.textContent = sfxEnabled ? "SFX ON" : "SFX OFF";
  button.setAttribute("aria-pressed", String(sfxEnabled));
}

export function initAudio() {
  sfxEnabled = readSfxPreference();
  syncSfxToggle();

  for (const [kind, src] of Object.entries(SOUNDS)) {
    const audio = new Audio(src);
    audio.preload = "auto";
    audio.volume = SFX_VOLUME;
    audioCache.set(kind, audio);
  }

  const button = document.getElementById("sfxToggle");
  if (button) button.addEventListener("click", toggleSfx);

  window.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });
}

function preloadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    image.onload = () => {
      if (typeof image.decode === "function") {
        image.decode().catch(() => {}).finally(finish);
      } else {
        finish();
      }
    };
    image.onerror = finish;
    image.src = src;
    if (image.complete && image.naturalWidth > 0) {
      image.onload();
    }
  });
}

export async function preloadAll(manifest, onProgress) {
  const total = manifest.length;
  let done = 0;
  let next = 0;

  async function worker() {
    while (next < total) {
      const src = manifest[next];
      next += 1;
      await preloadImage(src);
      done += 1;
      if (onProgress) onProgress(done, total);
    }
  }

  const workers = Array.from(
    { length: Math.min(PRELOAD_CONCURRENCY, Math.max(total, 1)) },
    () => worker(),
  );
  await Promise.allSettled(workers);
}

export function initPreloader() {
  const track = document.getElementById("loaderTrack");
  const pacman = document.getElementById("pacman");
  const percentEl = document.getElementById("loaderPercent");
  const countEl = document.getElementById("loaderCount");
  const continueBtn = document.getElementById("loaderContinue");

  const manifest = buildManifest({
    critical: CRITICAL_ASSETS,
    posters: POSTERS.map((poster) => poster.thumb),
    docs: DOCS.map((doc) => doc.thumb),
  });

  let gateOpen = false;
  let resolveGate;
  const gate = new Promise((resolve) => {
    resolveGate = resolve;
  });

  function openGate() {
    if (gateOpen) return;
    gateOpen = true;
    resolveGate();
  }

  function setPacman(percent) {
    if (!pacman) return;
    pacman.style.left = `calc(${percent}% - ${(percent / 100) * 46}px)`;
  }

  function renderProgress(done, total) {
    const percent = progressPercent(done, total);
    setPacman(percent);
    if (track) track.style.setProperty("--progress", `${percent}%`);
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (countEl) countEl.textContent = `${done} / ${total}`;
  }

  const fallbackTimer = setTimeout(() => {
    if (!gateOpen && continueBtn) continueBtn.hidden = false;
  }, 20000);

  if (continueBtn) {
    continueBtn.addEventListener("click", () => {
      playSfx("select");
      go("menu");
      openGate();
    });
  }

  if (pacman) {
    pacman.addEventListener("click", (event) => {
      event.stopPropagation();
      playSfx("select");
      pacman.style.transform = "scale(1.14)";
      setTimeout(() => {
        pacman.style.transform = "";
      }, 220);
    });
  }

  if (track) {
    track.addEventListener("click", (event) => {
      if (!pacman || event.target === pacman) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      pacman.style.left = `calc(${ratio * 100}% - ${ratio * 46}px)`;
      playSfx("page");
    });
  }

  preloadAll(manifest, renderProgress).then(() => {
    clearTimeout(fallbackTimer);
    renderProgress(manifest.length, manifest.length);
    setTimeout(openGate, 260);
  });

  return gate;
}

/* ---------- Controllers: menu, profile, tech ---------- */

const MOBILE_QUERY = "(max-width: 640px)";
let profilePage = 0;
let techTab = "skills";

export function initMenu() {
  const list = document.getElementById("menuList");
  if (!list) return;
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-screen]");
    if (!button) return;
    playSfx("select");
    go(button.dataset.screen);
  });
  registerEnter("menu", () => setPageDots(0, -1));
}

function isMobileLayout() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function renderProfile() {
  const mobile = isMobileLayout();
  if (!mobile) profilePage = 0;
  const pages = document.querySelectorAll("#screen-profile .profile-page");
  pages.forEach((page, index) => {
    page.classList.toggle("is-active", mobile ? index === profilePage : true);
  });
  setPageDots(mobile ? pages.length : 1, mobile ? profilePage : 0);
}

export function initProfile() {
  if (!document.getElementById("screen-profile")) return;
  registerArrows("profile", {
    prev() {
      if (!isMobileLayout()) return;
      profilePage = wrapIndex(profilePage - 1, 2);
      playSfx("page");
      renderProfile();
    },
    next() {
      if (!isMobileLayout()) return;
      profilePage = wrapIndex(profilePage + 1, 2);
      playSfx("page");
      renderProfile();
    },
  });
  registerEnter("profile", renderProfile);
  window.matchMedia(MOBILE_QUERY).addEventListener("change", renderProfile);
}

function setTechTab(tab) {
  techTab = tab === "quests" ? "quests" : "skills";
  document.querySelectorAll("#techTabs .tab").forEach((button) => {
    const active = button.dataset.tab === techTab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("#screen-tech .tech-panel").forEach((panel) => {
    const active = panel.dataset.panel === techTab;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
  setPageDots(2, techTab === "skills" ? 0 : 1);
}

export function initTech() {
  const tabs = document.getElementById("techTabs");
  if (!tabs) return;
  tabs.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button || button.dataset.tab === techTab) return;
    playSfx("page");
    setTechTab(button.dataset.tab);
  });
  registerArrows("tech", {
    prev() {
      playSfx("page");
      setTechTab(techTab === "skills" ? "quests" : "skills");
    },
    next() {
      playSfx("page");
      setTechTab(techTab === "skills" ? "quests" : "skills");
    },
  });
  registerEnter("tech", () => setTechTab(techTab));
}

/* ---------- Poster carousel and lightbox ---------- */

let posterIndex = 0;
let lightboxItems = [];
let lightboxIndex = 0;
let lightboxOpen = false;
let lastLightboxFocus = null;
const RAIL_VISIBLE = 7;

export function isLightboxOpen() {
  return lightboxOpen;
}

function renderLightbox() {
  const item = lightboxItems[lightboxIndex];
  if (!item) return;
  const image = document.getElementById("lightboxImage");
  const caption = document.getElementById("lightboxCaption");
  if (image) {
    image.src = item.src;
    image.alt = item.title || "Pratinjau gambar";
  }
  if (caption) {
    caption.textContent = `${formatCounter(lightboxIndex, lightboxItems.length)} ${item.title || ""}`.trim();
  }
}

function stepLightbox(delta) {
  if (!lightboxItems.length) return;
  lightboxIndex = wrapIndex(lightboxIndex + delta, lightboxItems.length);
  renderLightbox();
  playSfx("select");
}

export function openLightbox(items, index) {
  if (!items || !items.length) return;
  lightboxItems = items;
  lightboxIndex = wrapIndex(index, items.length);
  lightboxOpen = true;
  lastLightboxFocus = document.activeElement;
  const box = document.getElementById("lightbox");
  if (box) box.hidden = false;
  renderLightbox();
  playSfx("open");
  const close = document.getElementById("lightboxClose");
  if (close) close.focus({ preventScroll: true });
}

export function closeLightbox() {
  if (!lightboxOpen) return;
  lightboxOpen = false;
  const box = document.getElementById("lightbox");
  if (box) box.hidden = true;
  const image = document.getElementById("lightboxImage");
  if (image) image.removeAttribute("src");
  playSfx("back");
  if (lastLightboxFocus && typeof lastLightboxFocus.focus === "function") {
    lastLightboxFocus.focus({ preventScroll: true });
  }
}

function trapLightboxFocus(event) {
  const box = document.getElementById("lightbox");
  if (!box) return;
  const focusables = [...box.querySelectorAll("button")].filter((el) => !el.hidden);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function posterItems() {
  return POSTERS.map((poster) => ({ src: poster.src, title: poster.title }));
}

function renderRail() {
  const rail = document.getElementById("posterRail");
  if (!rail) return;
  const buttons = [...rail.querySelectorAll(".rail-thumb")];
  const visible = Math.min(RAIL_VISIBLE, buttons.length);
  const start = Math.max(0, Math.min(posterIndex - Math.floor(visible / 2), buttons.length - visible));
  buttons.forEach((button, index) => {
    button.hidden = index < start || index >= start + visible;
    button.classList.toggle("is-active", index === posterIndex);
  });
}

function renderPoster() {
  const poster = POSTERS[posterIndex];
  if (!poster) return;
  const image = document.getElementById("posterImage");
  if (image) {
    image.src = poster.thumb;
    image.alt = poster.title;
  }
  const title = document.getElementById("posterTitle");
  if (title) title.textContent = poster.title;
  const counter = document.getElementById("posterCounter");
  if (counter) counter.textContent = formatCounter(posterIndex, POSTERS.length);
  renderRail();
  setPageDots(1, 0);
}

function stepPoster(delta) {
  posterIndex = wrapIndex(posterIndex + delta, POSTERS.length);
  playSfx("page");
  renderPoster();
}

export function initPosters() {
  const rail = document.getElementById("posterRail");
  if (rail && rail.childElementCount === 0) {
    POSTERS.forEach((poster, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "rail-thumb";
      button.dataset.index = String(index);
      button.setAttribute("aria-label", `Poster ${index + 1}: ${poster.title}`);
      const image = document.createElement("img");
      image.src = poster.thumb;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      button.appendChild(image);
      rail.appendChild(button);
    });
  }

  rail?.addEventListener("click", (event) => {
    const button = event.target.closest(".rail-thumb");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index) || index === posterIndex) return;
    posterIndex = index;
    playSfx("select");
    renderPoster();
  });

  document.getElementById("posterPrev")?.addEventListener("click", () => stepPoster(-1));
  document.getElementById("posterNext")?.addEventListener("click", () => stepPoster(1));

  const openCurrent = () => openLightbox(posterItems(), posterIndex);
  document.getElementById("posterStage")?.addEventListener("click", openCurrent);
  document.getElementById("posterFull")?.addEventListener("click", openCurrent);

  document.getElementById("lightboxPrev")?.addEventListener("click", () => stepLightbox(-1));
  document.getElementById("lightboxNext")?.addEventListener("click", () => stepLightbox(1));
  document.getElementById("lightboxClose")?.addEventListener("click", closeLightbox);
  document.getElementById("lightbox")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeLightbox();
  });

  registerArrows("porto", {
    prev() {
      stepPoster(-1);
    },
    next() {
      stepPoster(1);
    },
  });
  registerEnter("porto", renderPoster);
}

/* ---------- Organization and dokumenter ---------- */

let orgPage = 0;
let docsPage = 0;

function renderOrg() {
  const cards = [...document.querySelectorAll("#orgGrid .org-card")];
  if (!cards.length) return;
  const mobile = isMobileLayout();
  if (!mobile) orgPage = 0;
  cards.forEach((card, index) => {
    card.classList.toggle("is-active", mobile ? index === orgPage : true);
  });
  setPageDots(mobile ? cards.length : 1, mobile ? orgPage : 0);
}

export function initOrg() {
  const grid = document.getElementById("orgGrid");
  if (!grid) return;
  registerArrows("org", {
    prev() {
      if (!isMobileLayout()) return;
      orgPage = wrapIndex(orgPage - 1, 4);
      playSfx("page");
      renderOrg();
    },
    next() {
      if (!isMobileLayout()) return;
      orgPage = wrapIndex(orgPage + 1, 4);
      playSfx("page");
      renderOrg();
    },
  });
  registerEnter("org", renderOrg);
}

function docsLightboxItems() {
  return DOCS.map((doc) => ({ src: doc.src, title: `Foto ${doc.id}` }));
}

function renderDocs() {
  const grid = document.getElementById("docsGrid");
  if (!grid) return;
  const perPage = docsPerPage(window.innerWidth);
  const totalPages = pageCount(DOCS.length, perPage);
  docsPage = clampPage(docsPage, DOCS.length, perPage);
  const visible = paginate(DOCS, docsPage, perPage);

  grid.replaceChildren(
    ...visible.map((doc) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "doc-thumb";
      button.dataset.index = String(doc.id - 1);
      button.setAttribute("aria-label", `Buka foto ${doc.id}`);
      const image = document.createElement("img");
      image.src = doc.thumb;
      image.alt = `Dokumenter ${doc.id}`;
      image.loading = "lazy";
      image.decoding = "async";
      button.appendChild(image);
      return button;
    }),
  );

  grid.dataset.page = String(docsPage);
  const counter = document.getElementById("docsCounter");
  if (counter) counter.textContent = formatCounter(docsPage, totalPages);
  setPageDots(0, -1);
}

export function initDocs() {
  const grid = document.getElementById("docsGrid");
  if (!grid) return;

  grid.addEventListener("click", (event) => {
    const button = event.target.closest(".doc-thumb");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index)) return;
    openLightbox(docsLightboxItems(), index);
  });

  const stepPage = (delta) => {
    const perPage = docsPerPage(window.innerWidth);
    const totalPages = pageCount(DOCS.length, perPage);
    docsPage = wrapIndex(docsPage + delta, totalPages);
    playSfx("page");
    renderDocs();
  };

  document.getElementById("docsPrev")?.addEventListener("click", () => stepPage(-1));
  document.getElementById("docsNext")?.addEventListener("click", () => stepPage(1));

  registerArrows("dokumenter", {
    prev() {
      stepPage(-1);
    },
    next() {
      stepPage(1);
    },
  });
  registerEnter("dokumenter", renderDocs);

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (currentScreen() === "dokumenter") renderDocs();
      if (currentScreen() === "org") renderOrg();
    }, 150);
  });
}

initAudio();
initMenu();
initProfile();
initTech();
initPosters();
initOrg();
initDocs();

/* ---------- Router ---------- */

const arrowHandlers = new Map();
const enterHandlers = new Map();
let current = "menu";

export function registerArrows(screen, handlers) {
  arrowHandlers.set(screen, handlers);
}

export function registerEnter(screen, handler) {
  enterHandlers.set(screen, handler);
}

export function setPageDots(count, index) {
  const dots = document.getElementById("pageDots");
  if (!dots) return;
  dots.replaceChildren();
  for (let i = 0; i < count; i += 1) {
    const dot = document.createElement("span");
    dot.className = i === index ? "dot is-active" : "dot";
    dots.appendChild(dot);
  }
}

export function currentScreen() {
  return current;
}

function screenLabel(screen) {
  const entry = SCREENS.find((item) => item.id === screen);
  return entry ? entry.label : "IKI MARCO";
}

function focusHeading(element) {
  const heading = element.querySelector("h1, h2");
  if (!heading) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

function updateChrome(screen) {
  const title = document.getElementById("screenTitle");
  if (title) title.textContent = screen === "menu" ? "IKI MARCO" : screenLabel(screen);
  document.body.dataset.screen = screen;
}

function updateHash(screen, replace) {
  const hash = hashForScreen(screen);
  if (window.location.hash === hash) return;
  if (replace) {
    window.history.replaceState(null, "", hash);
  } else {
    window.history.pushState(null, "", hash);
  }
}

function setScreen(next, { silent = false, direction = "forward" } = {}) {
  const nextEl = document.getElementById(`screen-${next}`);
  const prevEl = document.getElementById(`screen-${current}`);
  if (!nextEl) return;

  for (const element of document.querySelectorAll(".screen")) {
    element.classList.remove("is-leaving");
    element.setAttribute("aria-hidden", "true");
  }

  if (prevEl && prevEl !== nextEl) {
    prevEl.classList.remove("is-active");
    prevEl.classList.add("is-leaving");
    window.setTimeout(() => prevEl.classList.remove("is-leaving"), 240);
  }

  nextEl.classList.add("is-active");
  nextEl.setAttribute("aria-hidden", "false");
  current = next;
  updateChrome(next);

  if (!silent) playSfx(direction === "back" ? "back" : "next");
  focusHeading(nextEl);
  const enter = enterHandlers.get(next);
  if (enter) enter();
  else setPageDots(0, -1);
}

export function go(screen, options = {}) {
  const { replace = false, silent = false, direction } = options;
  const target = document.getElementById(`screen-${screen}`) ? screen : "menu";
  if (target === current) {
    if (!silent) updateHash(target, replace);
    return;
  }
  const dir = direction || (target === "menu" ? "back" : "forward");
  setScreen(target, { silent, direction: dir });
  updateHash(target, replace);
}

export function back() {
  if (isLightboxOpen()) {
    closeLightbox();
    return;
  }
  if (current === "menu") return;
  go("menu", { direction: "back" });
}

function routeFromLocation() {
  const target = screenFromHash(window.location.hash);
  go(target, { silent: true, replace: true });
}

function onGlobalKeydown(event) {
  unlockAudio();

  if (event.key === "Escape") {
    event.preventDefault();
    if (isLightboxOpen()) {
      closeLightbox();
    } else {
      back();
    }
    return;
  }

  if (isLightboxOpen()) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    } else if (event.key === "Tab") {
      trapLightboxFocus(event);
    }
    return;
  }

  if (event.key === "Home") {
    event.preventDefault();
    go("menu", { direction: "back" });
    return;
  }

  if (event.key === "Backspace") {
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    event.preventDefault();
    back();
    return;
  }

  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const handler = arrowHandlers.get(current);
    if (!handler) return;
    event.preventDefault();
    if (event.key === "ArrowLeft") handler.prev();
    else handler.next();
  }
}

function initSwipe() {
  const deck = document.querySelector(".deck");
  if (!deck) return;
  let startX = 0;
  let startY = 0;
  let tracking = false;

  deck.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse") return;
      startX = event.clientX;
      startY = event.clientY;
      tracking = true;
    },
    { passive: true },
  );

  window.addEventListener(
    "pointerup",
    (event) => {
      if (!tracking) return;
      tracking = false;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy)) return;
      const handler = arrowHandlers.get(current);
      if (!handler) return;
      playSfx("page");
      if (dx < 0) handler.next();
      else handler.prev();
    },
    { passive: true },
  );
}

export function initRouter() {
  document.getElementById("backToMenu")?.addEventListener("click", back);

  window.addEventListener("keydown", onGlobalKeydown);
  window.addEventListener("popstate", routeFromLocation);
  window.addEventListener("hashchange", routeFromLocation);
  initSwipe();

  const initial = screenFromHash(window.location.hash);
  for (const element of document.querySelectorAll(".screen")) {
    element.classList.remove("is-active");
    element.setAttribute("aria-hidden", "true");
  }
  const initialEl = document.getElementById(`screen-${initial}`);
  if (initialEl) {
    initialEl.classList.add("is-active");
    initialEl.setAttribute("aria-hidden", "false");
  }
  current = initial;
  updateChrome(initial);
  if (window.location.hash !== hashForScreen(initial)) {
    window.history.replaceState(null, "", hashForScreen(initial));
  }
  const enter = enterHandlers.get(initial);
  if (enter) enter();
}

initRouter();

initPreloader().then(() => {
  const loader = document.getElementById("loader");
  if (!loader) return;
  loader.classList.add("is-done");
  setTimeout(() => {
    loader.hidden = true;
  }, 320);
});
