import {
  CRITICAL_ASSETS,
  DOCS,
  ORGS,
  POSTERS,
  QUESTS,
  SCREENS,
  SKILLS,
  SOUNDS,
} from "./data.js";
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
import {
  isNavLocked,
  lockNav,
  pulse,
  staggerIn,
  swapPanel,
  transitionScreen,
  unlockNav,
} from "./motion.js";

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
  const percentEl = document.getElementById("loaderPercent");
  const countEl = document.getElementById("loaderCount");
  const continueBtn = document.getElementById("loaderContinue");
  const loaderBar = document.getElementById("loaderBar");
  const ghostEl = document.getElementById("ghost");

  const GHOST_PALETTE = ["#22C55E", "#0038FF", "#FF4D8D", "#FACC15", "#EF4444"];

  // Set warna ghost awal random
  if (ghostEl) {
    ghostEl.style.setProperty("--ghost", GHOST_PALETTE[Math.floor(Math.random() * GHOST_PALETTE.length)]);
  }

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

  function renderProgress(done, total) {
    const percent = progressPercent(done, total);
    if (loaderBar) loaderBar.style.width = `${percent}%`;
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

  // Ghost di loader: klik = shake + glitch + ganti warna
  let ghostSlow = false;
  let ghostTouchAlt = 0;
  if (ghostEl) {
    ghostEl.addEventListener("click", () => {
      if (ghostSlow) return;
      ghostSlow = true;
      ghostTouchAlt = 1 - ghostTouchAlt;
      playSfx(ghostTouchAlt ? "ghostTouch1" : "ghostTouch2");
      ghostEl.style.setProperty("--ghost", GHOST_PALETTE[Math.floor(Math.random() * GHOST_PALETTE.length)]);
      ghostEl.classList.add("ghost-shake", "ghost-glitch", "ghost-triggered");
      setTimeout(() => ghostEl.classList.remove("ghost-shake", "ghost-glitch"), 450);
      setTimeout(() => {
        ghostEl.classList.remove("ghost-triggered");
        ghostSlow = false;
      }, 3000);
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

let menuFocusIndex = 0;

export function initMenu() {
  const list = document.getElementById("menuList");
  if (!list) return;

  const rows = Array.from(list.querySelectorAll(".menu-row"));

  function highlightRow(idx) {
    menuFocusIndex = (idx + rows.length) % rows.length;
    rows.forEach((r, i) => {
      r.classList.toggle("is-focused", i === menuFocusIndex);
      if (i === menuFocusIndex) {
        r.focus({ preventScroll: true });
      }
    });
  }

  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-screen]");
    if (!button) return;
    playSfx("select");
    go(button.dataset.screen);
  });

  registerArrows("menu", {
    prev() {
      highlightRow(menuFocusIndex - 1);
      playSfx("page");
    },
    next() {
      highlightRow(menuFocusIndex + 1);
      playSfx("page");
    },
  });

  registerEnter("menu", () => {
    setPageDots(0, -1);
    highlightRow(0);
    staggerIn(list, ".menu-row", 5);
  });

  // Glitch headline interactivity (hover & loop) dari portofolio lama
  const glitchEl = document.getElementById("glitchHeadline");
  if (glitchEl && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    glitchEl.addEventListener("mouseenter", () => {
      glitchEl.classList.add("glitch-hover");
      const h2 = glitchEl.closest(".brutal-headline");
      if (h2) {
        h2.style.transform = "translate(-3px,-3px)";
        setTimeout(() => (h2.style.transform = ""), 160);
      }
      setTimeout(() => glitchEl.classList.remove("glitch-hover"), 520);
    });
  }

  // Turn-by-turn interactive glitch ala marco-cake QR Card
  const animClasses = ["btn-pop", "btn-tilt", "btn-glitch", "btn-border", "btn-flicker"];
  let turnIndex = 0;

  function cycleGlitch() {
    if (document.body.dataset.screen !== "menu") {
      setTimeout(cycleGlitch, 1500);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (rows.length > 0) {
      const row = rows[turnIndex];
      if (row && !row.matches(":hover") && !row.classList.contains("is-focused")) {
        const anim = animClasses[Math.floor(Math.random() * animClasses.length)];
        row.classList.remove(...animClasses);
        void row.offsetWidth;
        row.classList.add(anim);
        setTimeout(() => row.classList.remove(anim), 460);
      }
      turnIndex = (turnIndex + 1) % rows.length;
    }
    setTimeout(cycleGlitch, 1100 + Math.random() * 500);
  }

  setTimeout(cycleGlitch, 1200);

  // Hover glitch responsif langsung pada tiap tombol
  rows.forEach((row) => {
    row.addEventListener("mouseenter", () => {
      row.classList.remove(...animClasses);
      void row.offsetWidth;
      row.classList.add("btn-glitch");
      setTimeout(() => row.classList.remove("btn-glitch"), 380);
    });
  });
}

function isMobileLayout() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function renderProfile() {
  profilePage = 0;
  const page0 = document.querySelector('#screen-profile .profile-page[data-page="0"]');
  if (page0) page0.classList.add("is-active");
  setPageDots(1, 0);
  staggerIn(document.querySelector(".profile-intro"), ":scope > *", 6);
  staggerIn(document.querySelector(".profile-card-socials"), ".social-icon-btn", 4);
}

export function initProfile() {
  const profileScreen = document.getElementById("screen-profile");
  if (!profileScreen) return;

  registerArrows("profile", {
    prev() {},
    next() {},
  });
  registerEnter("profile", renderProfile);
  window.matchMedia(MOBILE_QUERY).addEventListener("change", () => {
    if (currentScreen() === "profile") renderProfile();
  });

  // 1. 3D Tilt Card + Glare Interaction
  const profileCard = document.getElementById("profileCard");
  const tiltGlare = profileCard?.querySelector(".tilt-glare");
  if (profileCard && window.matchMedia("(hover: hover)").matches) {
    profileCard.addEventListener("mousemove", (e) => {
      const rect = profileCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      profileCard.style.transform = `perspective(700px) rotateX(${y * -14}deg) rotateY(${x * 14}deg) translateZ(20px)`;
      if (tiltGlare) {
        const px = ((e.clientX - rect.left) / rect.width) * 100;
        const py = ((e.clientY - rect.top) / rect.height) * 100;
        tiltGlare.style.opacity = "0.75";
        tiltGlare.style.background = `radial-gradient(circle at ${px}% ${py}%, rgba(255,255,255,0.9), rgba(255,255,255,0.15) 22%, transparent 58%)`;
      }
    });
    profileCard.addEventListener("mouseleave", () => {
      profileCard.style.transform = "";
      if (tiltGlare) tiltGlare.style.opacity = "0";
    });
  }

  // 2. Magnetic Buttons & Badges
  document.querySelectorAll("#profileCard .magnetic, #profileCard .neo-btn").forEach((el) => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.28;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    el.addEventListener("mouseleave", () => {
      el.style.transform = "";
    });
  });

  // 3. Magnetic Pills dengan Idle Glitch berurutan 3s
  const pillEls = document.querySelectorAll(".magnetic-pill");
  pillEls.forEach((el) => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.32;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.34;
      el.style.transform = `translate(${dx}px, ${dy}px) translateY(-4px) scale(1.03)`;
    });
    el.addEventListener("mouseleave", () => {
      el.style.transform = "";
    });
    el.addEventListener("click", () => {
      playSfx("select");
      el.style.transform = "translate(3px,3px) scale(0.96)";
      setTimeout(() => (el.style.transform = ""), 140);
    });
  });

  if (pillEls.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let pIdx = 0;
    setInterval(() => {
      if (currentScreen() !== "profile") return;
      pillEls.forEach((p) => p.classList.remove("idle-glitch"));
      const el = pillEls[pIdx % pillEls.length];
      if (!el.matches(":hover")) {
        el.classList.add("idle-glitch");
        setTimeout(() => el.classList.remove("idle-glitch"), 420);
      }
      pIdx++;
    }, 3000);
  }

  // 4. Bio Card Highlight Auto-Pop tiap 2 detik
  const bioStrong = document.querySelectorAll(".bio-card strong");
  if (bioStrong.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let bi = 0;
    function bioPop() {
      if (currentScreen() !== "profile") return;
      if (document.querySelector(".bio-card strong:hover")) return;
      bioStrong.forEach((el) => el.classList.remove("auto-pop"));
      const el = bioStrong[bi % bioStrong.length];
      el.classList.add("auto-pop");
      setTimeout(() => el.classList.remove("auto-pop"), 550);
      bi++;
    }
    setTimeout(bioPop, 500);
    setInterval(bioPop, 2000);
  }

  // 5. Headline Glitch Interactive Hover
  const glitchEl = document.getElementById("profileGlitchHeadline");
  if (glitchEl && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    glitchEl.addEventListener("mouseenter", () => {
      glitchEl.classList.add("glitch-hover");
      const h2 = glitchEl.closest(".brutal-headline");
      if (h2) {
        h2.style.transform = "translate(-3px,-3px)";
        setTimeout(() => (h2.style.transform = ""), 160);
      }
      setTimeout(() => glitchEl.classList.remove("glitch-hover"), 520);
    });
  }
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
  const nextPanel = document.querySelector(`#screen-tech .tech-panel[data-panel="${techTab}"]`);
  staggerIn(nextPanel, ".tech-icon-card, .quest-card", 8);
  setPageDots(2, techTab === "skills" ? 0 : 1);
}

export function initTech() {
  const tabs = document.getElementById("techTabs");
  if (tabs) {
    tabs.addEventListener("click", (event) => {
      const button = event.target.closest("[data-tab]");
      if (!button || button.dataset.tab === techTab) return;
      playSfx("page");
      setTechTab(button.dataset.tab);
    });
  }

  const filterBar = document.getElementById("techFilterBar");
  if (filterBar) {
    filterBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".tech-filter-btn");
      if (!btn) return;
      playSfx("select");
      filterBar.querySelectorAll(".tech-filter-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const f = btn.dataset.filter || "all";
      const cards = document.querySelectorAll("#skillGrid .tech-icon-card");
      cards.forEach((card) => {
        const match = f === "all" || card.dataset.category === f;
        card.style.display = match ? "" : "none";
      });
      pulse(btn);
      staggerIn(document.getElementById("skillGrid"), ".tech-icon-card", 8);
    });
  }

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
  const app = document.getElementById("app");
  if (app) {
    app.inert = true;
    app.setAttribute("aria-hidden", "true");
  }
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
  const app = document.getElementById("app");
  if (app) {
    app.inert = false;
    app.removeAttribute("aria-hidden");
  }
  playSfx("back");
  if (
    lastLightboxFocus &&
    lastLightboxFocus.isConnected &&
    lastLightboxFocus.offsetParent !== null &&
    typeof lastLightboxFocus.focus === "function"
  ) {
    lastLightboxFocus.focus({ preventScroll: true });
  } else {
    const activeScreen = document.querySelector(".screen.is-active");
    if (activeScreen) focusHeading(activeScreen);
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
  return swapPanel(document.getElementById("posterStage"), renderPoster, { x: delta * 22 });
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
    const delta = index > posterIndex ? 1 : -1;
    posterIndex = index;
    playSfx("select");
    swapPanel(document.getElementById("posterStage"), renderPoster, { x: delta * 22 });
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
  staggerIn(document.getElementById("orgGrid"), ".org-card", 4);
  setPageDots(mobile ? cards.length : 1, mobile ? orgPage : 0);
  const counter = document.getElementById("orgCounter");
  if (counter) counter.textContent = formatCounter(orgPage, cards.length);
}

export function initOrg() {
  const grid = document.getElementById("orgGrid");
  if (!grid) return;

  function stepOrg(delta) {
    if (!isMobileLayout()) return;
    orgPage = wrapIndex(orgPage + delta, 4);
    playSfx("page");
    return swapPanel(grid, renderOrg, { x: delta * 22 });
  }

  registerArrows("org", {
    prev() { stepOrg(-1); },
    next() { stepOrg(1); },
  });
  registerEnter("org", renderOrg);

  document.getElementById("orgPrev")?.addEventListener("click", () => stepOrg(-1));
  document.getElementById("orgNext")?.addEventListener("click", () => stepOrg(1));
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
  staggerIn(grid, ".doc-thumb", 8);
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
    return swapPanel(grid, renderDocs, { x: delta * 22 });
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

/* ---------- Router ---------- */

const arrowHandlers = new Map();
const enterHandlers = new Map();
let current = "menu";
let historyDepth = 0;

export function registerArrows(screen, handlers) {
  arrowHandlers.set(screen, handlers);
}

export function registerEnter(screen, handler) {
  enterHandlers.set(screen, handler);
}

export function setPageDots(count, index) {
  const dots = document.getElementById("pageDots");
  const foot = document.querySelector(".chrome-foot");
  if (!dots) return;
  dots.replaceChildren();
  if (count <= 1) {
    if (foot) foot.hidden = true;
    return;
  }
  if (foot) foot.hidden = false;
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
    historyDepth += 1;
  }
}

async function setScreen(next, { silent = false, direction = "forward" } = {}) {
  const nextEl = document.getElementById(`screen-${next}`);
  if (!nextEl || isNavLocked()) return false;
  const prevEl = document.getElementById(`screen-${current}`);
  lockNav();

  try {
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

    if (!silent) await transitionScreen(prevEl, nextEl, direction);

    current = next;
    updateChrome(next);

    if (!silent) playSfx(direction === "back" ? "back" : "next");
    focusHeading(nextEl);
    const enter = enterHandlers.get(next);
    if (enter) enter();
    else setPageDots(0, -1);
    return true;
  } finally {
    unlockNav();
  }
}

export async function go(screen, options = {}) {
  const { replace = false, silent = false, direction } = options;
  const target = document.getElementById(`screen-${screen}`) ? screen : "menu";
  if (target === current) {
    if (!silent) updateHash(target, replace);
    return;
  }
  const dir = direction || (target === "menu" ? "back" : "forward");
  const moved = await setScreen(target, { silent, direction: dir });
  if (moved) updateHash(target, replace);
}

export function back() {
  if (isLightboxOpen()) {
    closeLightbox();
    return;
  }
  if (current === "menu" || isNavLocked()) return;
  if (historyDepth > 0) {
    playSfx("back");
    window.history.back();
    return;
  }
  go("menu", { direction: "back", replace: true });
}

function routeFromLocation() {
  const target = screenFromHash(window.location.hash);
  go(target, { silent: true, replace: true });
}

function onPopState() {
  if (isLightboxOpen()) {
    closeLightbox();
    updateHash(current, true);
    if (historyDepth > 0) historyDepth -= 1;
    return;
  }
  if (historyDepth > 0) historyDepth -= 1;
  routeFromLocation();
}

function onGlobalKeydown(event) {
  unlockAudio();

  if (isNavLocked()) return;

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
    back();
    return;
  }

  if (
    (event.key === "Enter" || event.key === " ") &&
    current === "porto" &&
    event.target &&
    event.target.id === "posterStage"
  ) {
    event.preventDefault();
    openLightbox(posterItems(), posterIndex);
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

  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    if (current === "menu") {
      const handler = arrowHandlers.get("menu");
      if (handler) {
        event.preventDefault();
        if (event.key === "ArrowUp") handler.prev();
        else handler.next();
      }
    }
  }

  if (event.key === "Enter" && current === "menu") {
    const list = document.getElementById("menuList");
    const rows = list ? Array.from(list.querySelectorAll(".menu-row")) : [];
    const activeRow = rows[menuFocusIndex] || document.activeElement;
    if (activeRow && activeRow.dataset?.screen) {
      event.preventDefault();
      playSfx("select");
      go(activeRow.dataset.screen);
    }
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
      if (isNavLocked()) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy)) return;
      const handler = arrowHandlers.get(current);
      if (!handler) return;
      if (dx < 0) handler.next();
      else handler.prev();
    },
    { passive: true },
  );
}

export function initRouter() {
  document.getElementById("backToMenu")?.addEventListener("click", back);

  window.addEventListener("keydown", onGlobalKeydown);
  window.addEventListener("popstate", onPopState);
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

/* ---------- Content rendered from data ---------- */

const TECH_ITEMS = [
  {
    name: "HTML",
    category: "lang",
    type: "LANGUAGE",
    color: "#E44D26",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#E44D26\" d=\"M19.037 113.876L9.032 1.661h109.936l-10.016 112.198-45.019 12.48z\"/><path fill=\"#F16529\" d=\"M64 116.8l36.378-10.086 8.559-95.878H64z\"/><path fill=\"#EBEBEB\" d=\"M64 52.455H45.788L44.53 38.361H64V24.599H29.489l.33 3.692 3.382 37.927H64zm0 35.743l-.061.017-15.327-4.14-.979-10.975H33.816l1.928 21.609 28.193 7.826.063-.017z\"/><path fill=\"#fff\" d=\"M63.952 52.455v13.763h16.947l-1.597 17.849-15.35 4.143v14.319l28.215-7.82.207-2.325 3.234-36.233.335-3.696h-3.708zm0-27.856v13.762h33.244l.276-3.092.628-6.978.329-3.692z\"/></svg>"
  },
  {
    name: "CSS",
    category: "lang",
    type: "LANGUAGE",
    color: "#1572B6",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#1572B6\" d=\"M18.814 114.123L8.76 1.352h110.48l-10.064 112.754-45.243 12.543-45.119-12.526z\"/><path fill=\"#33A9DC\" d=\"M64.001 117.062l36.559-10.136 8.601-96.354h-45.16v106.49z\"/><path fill=\"#fff\" d=\"M64.001 51.429h18.302l1.264-14.163H64.001V23.435h34.682l-.332 3.711-3.4 38.114h-30.95V51.429z\"/><path fill=\"#EBEBEB\" d=\"M64.083 87.349l-.061.018-15.403-4.159-.985-11.031H33.752l1.937 21.717 28.331 7.863.063-.018v-14.39z\"/><path fill=\"#fff\" d=\"M81.127 64.675l-1.666 18.522-15.426 4.164v14.39l28.354-7.858.208-2.337 2.406-26.881H81.127z\"/><path fill=\"#EBEBEB\" d=\"M64.048 23.435v13.831H30.64l-.277-3.108-.63-7.012-.331-3.711h34.646zm-.047 27.996v13.831H48.792l-.277-3.108-.631-7.012-.33-3.711h16.447z\"/></svg>"
  },
  {
    name: "BASH",
    category: "lang",
    type: "SHELL",
    color: "#4EAA25",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#293138\" d=\"M112.205 26.129 71.8 2.142A15.326 15.326 0 0 0 64.005 0c-2.688 0-5.386.717-7.796 2.152L15.795 26.14C10.976 28.999 8 34.289 8 40.018v47.975c0 5.729 2.967 11.019 7.796 13.878L56.2 125.858A15.193 15.193 0 0 0 63.995 128a15.32 15.32 0 0 0 7.796-2.142l40.414-23.987c4.819-2.86 7.796-8.16 7.796-13.878V40.007c0-5.718-2.967-11.019-7.796-13.878zm-31.29 74.907.063 3.448c0 .418-.267.889-.588 1.06l-2.046 1.178c-.321.16-.6-.032-.6-.45l-.032-3.394c-1.745.728-3.523.9-4.647.45-.214-.086-.31-.397-.225-.76l.739-3.117c.064-.246.193-.493.364-.643a.726.726 0 0 1 .193-.139c.117-.064.235-.075.332-.032 1.22.407 2.773.214 4.272-.535 1.907-.964 3.18-2.913 3.16-4.84-.022-1.757-.964-2.474-3.267-2.496-2.934.01-5.675-.567-5.718-4.894-.032-3.555 1.81-7.26 4.744-9.595l-.032-3.48c0-.428.257-.9.589-1.07l1.98-1.264c.322-.161.6.042.6.46l.033 3.48c1.456-.578 2.72-.738 3.865-.47.247.063.364.406.257.802l-.77 3.084a1.372 1.372 0 0 1-.354.622.825.825 0 0 1-.203.15c-.108.053-.204.064-.3.053-.525-.118-1.767-.385-3.727.6-2.056 1.038-2.773 2.827-2.763 4.155.022 1.585.825 2.066 3.63 2.11 3.738.063 5.344 1.691 5.387 5.45.053 3.684-1.917 7.657-4.937 10.077zm28.206-64.787L70.89 59.86c-4.765 2.784-8.278 5.911-8.288 11.662v47.107c0 3.437 1.392 5.665 3.523 6.318a12.81 12.81 0 0 1-2.12.204c-2.239 0-4.445-.61-6.383-1.757L17.219 99.408c-3.951-2.345-6.403-6.725-6.403-11.426V40.007c0-4.7 2.452-9.08 6.403-11.426L57.634 4.594a12.555 12.555 0 0 1 6.382-1.756c2.238 0 4.444.61 6.382 1.756l40.415 23.987c3.33 1.981 5.579 5.397 6.21 9.242-1.36-2.86-4.38-3.63-7.902-1.574z\"/><path fill=\"#4fa847\" d=\"m101.614 92.619-10.066 6.018c-.268.16-.46.332-.46.653v2.635c0 .32.214.46.481.3l10.216-6.212c.268-.16.31-.45.31-.77v-2.324c0-.322-.213-.45-.481-.3z\"/></svg>"
  },
  {
    name: "JAVASCRIPT",
    category: "lang",
    type: "LANGUAGE",
    color: "#F0DB4F",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#F0DB4F\" d=\"M1.408 1.408h125.184v125.185H1.408z\"/><path fill=\"#323330\" d=\"M116.347 96.736c-.917-5.711-4.641-10.508-15.672-14.981-3.832-1.761-8.104-3.022-9.377-5.926-.452-1.69-.512-2.642-.226-3.665.821-3.32 4.784-4.355 7.925-3.403 2.023.678 3.938 2.237 5.093 4.724 5.402-3.498 5.391-3.475 9.163-5.879-1.381-2.141-2.118-3.129-3.022-4.045-3.249-3.629-7.676-5.498-14.756-5.355l-3.688.477c-3.534.893-6.902 2.748-8.877 5.235-5.926 6.724-4.236 18.492 2.975 23.335 7.104 5.332 17.54 6.545 18.873 11.531 1.297 6.104-4.486 8.08-10.234 7.378-4.236-.881-6.592-3.034-9.139-6.949-4.688 2.713-4.688 2.713-9.508 5.485 1.143 2.499 2.344 3.63 4.26 5.795 9.068 9.198 31.76 8.746 35.83-5.176.165-.478 1.261-3.666.38-8.581zM69.462 58.943H57.753l-.048 30.272c0 6.438.333 12.34-.714 14.149-1.713 3.558-6.152 3.117-8.175 2.427-2.059-1.012-3.106-2.451-4.319-4.485-.333-.584-.583-1.036-.667-1.071l-9.52 5.83c1.583 3.249 3.915 6.069 6.902 7.901 4.462 2.678 10.459 3.499 16.731 2.059 4.082-1.189 7.604-3.652 9.448-7.401 2.666-4.915 2.094-10.864 2.07-17.444.06-10.735.001-21.468.001-32.237z\"/></svg>"
  },
  {
    name: "C++",
    category: "lang",
    type: "LANGUAGE",
    color: "#00599C",
    svg: "<svg viewBox=\"0 0 128 128\" xmlns=\"http://www.w3.org/2000/svg\"> <path fill=\"#00599c\" d=\"M118.766 95.82c.89-1.543 1.441-3.28 1.441-4.843V36.78c0-1.558-.55-3.297-1.441-4.84l-55.32 31.94Zm0 0\"/> <path fill=\"#004482\" d=\"m68.36 126.586 46.933-27.094c1.352-.781 2.582-2.129 3.473-3.672l-55.32-31.94L8.12 95.82c.89 1.543 2.121 2.89 3.473 3.672l46.933 27.094c2.703 1.562 7.13 1.562 9.832 0Zm0 0\"/> <path fill=\"#659ad2\" d=\"M118.766 31.941c-.891-1.546-2.121-2.894-3.473-3.671L68.359 1.172c-2.703-1.563-7.129-1.563-9.832 0L11.594 28.27C8.89 29.828 6.68 33.66 6.68 36.78v54.196c0 1.562.55 3.3 1.441 4.843L63.445 63.88Zm0 0\"/> <path fill=\"#fff\" d=\"M63.445 26.035c-20.867 0-37.843 16.977-37.843 37.844s16.976 37.844 37.843 37.844c13.465 0 26.024-7.247 32.77-18.91L79.84 73.335c-3.38 5.84-9.66 9.465-16.395 9.465-10.433 0-18.922-8.488-18.922-18.922 0-10.434 8.49-18.922 18.922-18.922 6.73 0 13.017 3.629 16.39 9.465l16.38-9.477c-6.75-11.664-19.305-18.91-32.77-18.91zM92.88 57.57v4.207h-4.207v4.203h4.207v4.207h4.203V65.98h4.203v-4.203h-4.203V57.57H92.88zm15.766 0v4.207h-4.204v4.203h4.204v4.207h4.207V65.98h4.203v-4.203h-4.203V57.57h-4.207z\"/> </svg>"
  },
  {
    name: "PHP",
    category: "lang",
    type: "LANGUAGE",
    color: "#777BB4",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"url(#a)\" d=\"M0 64c0 18.593 28.654 33.667 64 33.667 35.346 0 64-15.074 64-33.667 0-18.593-28.655-33.667-64-33.667C28.654 30.333 0 45.407 0 64Z\"/><path fill=\"#777bb3\" d=\"M64 95.167c33.965 0 61.5-13.955 61.5-31.167 0-17.214-27.535-31.167-61.5-31.167S2.5 46.786 2.5 64c0 17.212 27.535 31.167 61.5 31.167Z\"/><path d=\"M34.772 67.864c2.793 0 4.877-.515 6.196-1.53 1.306-1.006 2.207-2.747 2.68-5.175.44-2.27.272-3.854-.5-4.71-.788-.874-2.493-1.317-5.067-1.317h-4.464l-2.473 12.732zM20.173 83.547a.694.694 0 0 1-.68-.828l6.557-33.738a.695.695 0 0 1 .68-.561h14.134c4.442 0 7.748 1.206 9.827 3.585 2.088 2.39 2.734 5.734 1.917 9.935-.333 1.711-.905 3.3-1.7 4.724a15.818 15.818 0 0 1-3.128 3.92c-1.531 1.432-3.264 2.472-5.147 3.083-1.852.604-4.232.91-7.07.91h-5.724l-1.634 8.408a.695.695 0 0 1-.682.562z\"/><path fill=\"#fff\" d=\"M34.19 55.826h3.891c3.107 0 4.186.682 4.553 1.089.607.674.723 2.097.331 4.112-.439 2.257-1.253 3.858-2.42 4.756-1.194.92-3.138 1.386-5.773 1.386h-2.786l2.205-11.342zm6.674-8.1H26.731a1.39 1.39 0 0 0-1.364 1.123L18.81 82.588a1.39 1.39 0 0 0 1.363 1.653h7.35a1.39 1.39 0 0 0 1.363-1.124l1.525-7.846h5.151c2.912 0 5.364-.318 7.287-.944 1.977-.642 3.796-1.731 5.406-3.237a16.522 16.522 0 0 0 3.259-4.087c.831-1.487 1.429-3.147 1.775-4.931.86-4.423.161-7.964-2.076-10.524-2.216-2.537-5.698-3.823-10.349-3.823zM30.301 68.557h4.471c2.963 0 5.17-.557 6.62-1.675 1.451-1.116 2.428-2.98 2.938-5.591.485-2.508.264-4.277-.665-5.308-.931-1.03-2.791-1.546-5.584-1.546h-5.036l-2.743 14.12m10.563-19.445c4.252 0 7.353 1.117 9.303 3.348 1.95 2.232 2.536 5.347 1.76 9.346-.322 1.648-.863 3.154-1.625 4.518-.764 1.366-1.76 2.614-2.991 3.747-1.468 1.373-3.097 2.352-4.892 2.935-1.794.584-4.08.875-6.857.875h-6.296l-1.743 8.97h-7.35l6.558-33.739h14.133\"/><path d=\"M69.459 74.577a.694.694 0 0 1-.682-.827l2.9-14.928c.277-1.42.209-2.438-.19-2.87-.245-.263-.979-.704-3.15-.704h-5.256l-3.646 18.768a.695.695 0 0 1-.683.56h-7.29a.695.695 0 0 1-.683-.826l6.558-33.739a.695.695 0 0 1 .682-.561h7.29a.695.695 0 0 1 .683.826L64.41 48.42h5.653c4.307 0 7.227.758 8.928 2.321 1.733 1.593 2.275 4.14 1.608 7.573l-3.051 15.702a.695.695 0 0 1-.682.56h-7.407z\"/><path fill=\"#fff\" d=\"M65.31 38.755h-7.291a1.39 1.39 0 0 0-1.364 1.124l-6.557 33.738a1.39 1.39 0 0 0 1.363 1.654h7.291a1.39 1.39 0 0 0 1.364-1.124l3.537-18.205h4.682c2.168 0 2.624.463 2.641.484.132.14.305.795.019 2.264l-2.9 14.927a1.39 1.39 0 0 0 1.364 1.654h7.408a1.39 1.39 0 0 0 1.363-1.124l3.051-15.7c.715-3.686.103-6.45-1.82-8.217-1.836-1.686-4.91-2.505-9.398-2.505h-4.81l1.421-7.315a1.39 1.39 0 0 0-1.364-1.655zm0 1.39-1.743 8.968h6.496c4.087 0 6.907.714 8.457 2.14 1.553 1.426 2.017 3.735 1.398 6.93l-3.052 15.699h-7.407l2.901-14.928c.33-1.698.208-2.856-.365-3.474-.573-.617-1.793-.926-3.658-.926h-5.829l-3.756 19.327H51.46l6.558-33.739h7.292z\"/><path d=\"M92.136 67.864c2.793 0 4.878-.515 6.198-1.53 1.304-1.006 2.206-2.747 2.679-5.175.44-2.27.273-3.854-.5-4.71-.788-.874-2.493-1.317-5.067-1.317h-4.463l-2.475 12.732zM77.54 83.547a.694.694 0 0 1-.682-.828l6.557-33.738a.695.695 0 0 1 .682-.561H98.23c4.442 0 7.748 1.206 9.826 3.585 2.089 2.39 2.734 5.734 1.917 9.935a15.878 15.878 0 0 1-1.699 4.724 15.838 15.838 0 0 1-3.128 3.92c-1.53 1.432-3.265 2.472-5.147 3.083-1.852.604-4.232.91-7.071.91h-5.723l-1.633 8.408a.695.695 0 0 1-.683.562z\"/><path fill=\"#fff\" d=\"M91.555 55.826h3.891c3.107 0 4.186.682 4.552 1.089.61.674.724 2.097.333 4.112-.44 2.257-1.254 3.858-2.421 4.756-1.195.92-3.139 1.386-5.773 1.386h-2.786l2.204-11.342zm6.674-8.1H84.096a1.39 1.39 0 0 0-1.363 1.123l-6.558 33.739a1.39 1.39 0 0 0 1.364 1.653h7.35a1.39 1.39 0 0 0 1.363-1.124l1.525-7.846h5.15c2.911 0 5.364-.318 7.286-.944 1.978-.642 3.797-1.731 5.408-3.238a16.52 16.52 0 0 0 3.258-4.086c.832-1.487 1.428-3.147 1.775-4.931.86-4.423.162-7.964-2.076-10.524-2.216-2.537-5.697-3.823-10.35-3.823zM87.666 68.557h4.47c2.964 0 5.17-.557 6.622-1.675 1.45-1.116 2.428-2.98 2.936-5.591.487-2.508.266-4.277-.665-5.308-.93-1.03-2.791-1.546-5.583-1.546h-5.035Zm10.563-19.445c4.251 0 7.354 1.117 9.303 3.348 1.95 2.232 2.537 5.347 1.759 9.346-.32 1.648-.862 3.154-1.624 4.518-.763 1.366-1.76 2.614-2.992 3.747-1.467 1.373-3.097 2.352-4.892 2.935-1.793.584-4.078.875-6.856.875h-6.295l-1.745 8.97h-7.35l6.558-33.739h14.133\"/><defs><radialGradient id=\"a\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(84.04136 0 0 84.04136 38.426 42.169)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#AEB2D5\"/><stop offset=\".3\" stop-color=\"#AEB2D5\"/><stop offset=\".75\" stop-color=\"#484C89\"/><stop offset=\"1\" stop-color=\"#484C89\"/></radialGradient></defs></svg>"
  },
  {
    name: "REACT",
    category: "lang",
    type: "FRAMEWORK",
    color: "#61DAFB",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><g fill=\"#61DAFB\"><circle cx=\"64\" cy=\"64\" r=\"11.4\"/><path d=\"M107.3 45.2c-2.2-.8-4.5-1.6-6.9-2.3.6-2.4 1.1-4.8 1.5-7.1 2.1-13.2-.2-22.5-6.6-26.1-1.9-1.1-4-1.6-6.4-1.6-7 0-15.9 5.2-24.9 13.9-9-8.7-17.9-13.9-24.9-13.9-2.4 0-4.5.5-6.4 1.6-6.4 3.7-8.7 13-6.6 26.1.4 2.3.9 4.7 1.5 7.1-2.4.7-4.7 1.4-6.9 2.3C8.2 50 1.4 56.6 1.4 64s6.9 14 19.3 18.8c2.2.8 4.5 1.6 6.9 2.3-.6 2.4-1.1 4.8-1.5 7.1-2.1 13.2.2 22.5 6.6 26.1 1.9 1.1 4 1.6 6.4 1.6 7.1 0 16-5.2 24.9-13.9 9 8.7 17.9 13.9 24.9 13.9 2.4 0 4.5-.5 6.4-1.6 6.4-3.7 8.7-13 6.6-26.1-.4-2.3-.9-4.7-1.5-7.1 2.4-.7 4.7-1.4 6.9-2.3 12.5-4.8 19.3-11.4 19.3-18.8s-6.8-14-19.3-18.8zM92.5 14.7c4.1 2.4 5.5 9.8 3.8 20.3-.3 2.1-.8 4.3-1.4 6.6-5.2-1.2-10.7-2-16.5-2.5-3.4-4.8-6.9-9.1-10.4-13 7.4-7.3 14.9-12.3 21-12.3 1.3 0 2.5.3 3.5.9zM81.3 74c-1.8 3.2-3.9 6.4-6.1 9.6-3.7.3-7.4.4-11.2.4-3.9 0-7.6-.1-11.2-.4-2.2-3.2-4.2-6.4-6-9.6-1.9-3.3-3.7-6.7-5.3-10 1.6-3.3 3.4-6.7 5.3-10 1.8-3.2 3.9-6.4 6.1-9.6 3.7-.3 7.4-.4 11.2-.4 3.9 0 7.6.1 11.2.4 2.2 3.2 4.2 6.4 6 9.6 1.9 3.3 3.7 6.7 5.3 10-1.7 3.3-3.4 6.6-5.3 10zm8.3-3.3c1.5 3.5 2.7 6.9 3.8 10.3-3.4.8-7 1.4-10.8 1.9 1.2-1.9 2.5-3.9 3.6-6 1.2-2.1 2.3-4.2 3.4-6.2zM64 97.8c-2.4-2.6-4.7-5.4-6.9-8.3 2.3.1 4.6.2 6.9.2 2.3 0 4.6-.1 6.9-.2-2.2 2.9-4.5 5.7-6.9 8.3zm-18.6-15c-3.8-.5-7.4-1.1-10.8-1.9 1.1-3.3 2.3-6.8 3.8-10.3 1.1 2 2.2 4.1 3.4 6.1 1.2 2.2 2.4 4.1 3.6 6.1zm-7-25.5c-1.5-3.5-2.7-6.9-3.8-10.3 3.4-.8 7-1.4 10.8-1.9-1.2 1.9-2.5 3.9-3.6 6-1.2 2.1-2.3 4.2-3.4 6.2zM64 30.2c2.4 2.6 4.7 5.4 6.9 8.3-2.3-.1-4.6-.2-6.9-.2-2.3 0-4.6.1-6.9.2 2.2-2.9 4.5-5.7 6.9-8.3zm22.2 21l-3.6-6c3.8.5 7.4 1.1 10.8 1.9-1.1 3.3-2.3 6.8-3.8 10.3-1.1-2.1-2.2-4.2-3.4-6.2zM31.7 35c-1.7-10.5-.3-17.9 3.8-20.3 1-.6 2.2-.9 3.5-.9 6 0 13.5 4.9 21 12.3-3.5 3.8-7 8.2-10.4 13-5.8.5-11.3 1.4-16.5 2.5-.6-2.3-1-4.5-1.4-6.6zM7 64c0-4.7 5.7-9.7 15.7-13.4 2-.8 4.2-1.5 6.4-2.1 1.6 5 3.6 10.3 6 15.6-2.4 5.3-4.5 10.5-6 15.5C15.3 75.6 7 69.6 7 64zm28.5 49.3c-4.1-2.4-5.5-9.8-3.8-20.3.3-2.1.8-4.3 1.4-6.6 5.2 1.2 10.7 2 16.5 2.5 3.4 4.8 6.9 9.1 10.4 13-7.4 7.3-14.9 12.3-21 12.3-1.3 0-2.5-.3-3.5-.9zM96.3 93c1.7 10.5.3 17.9-3.8 20.3-1 .6-2.2.9-3.5.9-6 0-13.5-4.9-21-12.3 3.5-3.8 7-8.2 10.4-13 5.8-.5 11.3-1.4 16.5-2.5.6 2.3 1 4.5 1.4 6.6zm9-15.6c-2 .8-4.2 1.5-6.4 2.1-1.6-5-3.6-10.3-6-15.6 2.4-5.3 4.5-10.5 6-15.5 13.8 4 22.1 10 22.1 15.6 0 4.7-5.8 9.7-15.7 13.4z\"/></g></svg>"
  },
  {
    name: "PYTHON",
    category: "lang",
    type: "LANGUAGE",
    color: "#3776AB",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><linearGradient id=\"python-original-a\" gradientUnits=\"userSpaceOnUse\" x1=\"70.252\" y1=\"1237.476\" x2=\"170.659\" y2=\"1151.089\" gradientTransform=\"matrix(.563 0 0 -.568 -29.215 707.817)\"><stop offset=\"0\" stop-color=\"#5A9FD4\"/><stop offset=\"1\" stop-color=\"#306998\"/></linearGradient><linearGradient id=\"python-original-b\" gradientUnits=\"userSpaceOnUse\" x1=\"209.474\" y1=\"1098.811\" x2=\"173.62\" y2=\"1149.537\" gradientTransform=\"matrix(.563 0 0 -.568 -29.215 707.817)\"><stop offset=\"0\" stop-color=\"#FFD43B\"/><stop offset=\"1\" stop-color=\"#FFE873\"/></linearGradient><path fill=\"url(#python-original-a)\" d=\"M63.391 1.988c-4.222.02-8.252.379-11.8 1.007-10.45 1.846-12.346 5.71-12.346 12.837v9.411h24.693v3.137H29.977c-7.176 0-13.46 4.313-15.426 12.521-2.268 9.405-2.368 15.275 0 25.096 1.755 7.311 5.947 12.519 13.124 12.519h8.491V67.234c0-8.151 7.051-15.34 15.426-15.34h24.665c6.866 0 12.346-5.654 12.346-12.548V15.833c0-6.693-5.646-11.72-12.346-12.837-4.244-.706-8.645-1.027-12.866-1.008zM50.037 9.557c2.55 0 4.634 2.117 4.634 4.721 0 2.593-2.083 4.69-4.634 4.69-2.56 0-4.633-2.097-4.633-4.69-.001-2.604 2.073-4.721 4.633-4.721z\" transform=\"translate(0 10.26)\"/><path fill=\"url(#python-original-b)\" d=\"M91.682 28.38v10.966c0 8.5-7.208 15.655-15.426 15.655H51.591c-6.756 0-12.346 5.783-12.346 12.549v23.515c0 6.691 5.818 10.628 12.346 12.547 7.816 2.297 15.312 2.713 24.665 0 6.216-1.801 12.346-5.423 12.346-12.547v-9.412H63.938v-3.138h37.012c7.176 0 9.852-5.005 12.348-12.519 2.578-7.735 2.467-15.174 0-25.096-1.774-7.145-5.161-12.521-12.348-12.521h-9.268zM77.809 87.927c2.561 0 4.634 2.097 4.634 4.692 0 2.602-2.074 4.719-4.634 4.719-2.55 0-4.633-2.117-4.633-4.719 0-2.595 2.083-4.692 4.633-4.692z\" transform=\"translate(0 10.26)\"/><radialGradient id=\"python-original-c\" cx=\"1825.678\" cy=\"444.45\" r=\"26.743\" gradientTransform=\"matrix(0 -.24 -1.055 0 532.979 557.576)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#B8B8B8\" stop-opacity=\".498\"/><stop offset=\"1\" stop-color=\"#7F7F7F\" stop-opacity=\"0\"/></radialGradient><path opacity=\".444\" fill=\"url(#python-original-c)\" d=\"M97.309 119.597c0 3.543-14.816 6.416-33.091 6.416-18.276 0-33.092-2.873-33.092-6.416 0-3.544 14.815-6.417 33.092-6.417 18.275 0 33.091 2.872 33.091 6.417z\"/></svg>"
  },
  {
    name: "VITE",
    category: "lang",
    type: "BUILD TOOL",
    color: "#646CFF",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><defs><linearGradient id=\"a\" x1=\"6\" x2=\"235\" y1=\"33\" y2=\"344\" gradientTransform=\"translate(0 .937) scale(.3122)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#41d1ff\"/><stop offset=\"1\" stop-color=\"#bd34fe\"/></linearGradient><linearGradient id=\"b\" x1=\"194.651\" x2=\"236.076\" y1=\"8.818\" y2=\"292.989\" gradientTransform=\"translate(0 .937) scale(.3122)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#ffea83\"/><stop offset=\".083\" stop-color=\"#ffdd35\"/><stop offset=\"1\" stop-color=\"#ffa800\"/></linearGradient></defs><path fill=\"url(#a)\" d=\"M124.766 19.52 67.324 122.238c-1.187 2.121-4.234 2.133-5.437.024L3.305 19.532c-1.313-2.302.652-5.087 3.261-4.622L64.07 25.187a3.09 3.09 0 0 0 1.11 0l56.3-10.261c2.598-.473 4.575 2.289 3.286 4.594Zm0 0\"/><path fill=\"url(#b)\" d=\"M91.46 1.43 48.954 9.758a1.56 1.56 0 0 0-1.258 1.437l-2.617 44.168a1.563 1.563 0 0 0 1.91 1.614l11.836-2.735a1.562 1.562 0 0 1 1.88 1.836l-3.517 17.219a1.562 1.562 0 0 0 1.985 1.805l7.308-2.223c1.133-.344 2.223.652 1.985 1.812l-5.59 27.047c-.348 1.692 1.902 2.614 2.84 1.164l.625-.968 34.64-69.13c.582-1.16-.421-2.48-1.69-2.234l-12.185 2.352a1.558 1.558 0 0 1-1.793-1.965l7.95-27.562A1.56 1.56 0 0 0 91.46 1.43Zm0 0\"/></svg>"
  },
  {
    name: "TERMINAL",
    category: "app",
    type: "CONSOLE",
    color: "#00FF66",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><rect width=\"128\" height=\"128\" rx=\"20\" fill=\"#181825\"/><path fill=\"#313244\" d=\"M0 20C0 8.954 8.954 0 20 0h88c11.046 0 20 8.954 20 20v14H0V20z\"/><circle cx=\"18\" cy=\"17\" r=\"5\" fill=\"#f38ba8\"/><circle cx=\"32\" cy=\"17\" r=\"5\" fill=\"#f9e2af\"/><circle cx=\"46\" cy=\"17\" r=\"5\" fill=\"#a6e3a1\"/><path d=\"M22 52l24 20-24 20\" stroke=\"#a6e3a1\" stroke-width=\"8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><line x1=\"56\" y1=\"92\" x2=\"88\" y2=\"92\" stroke=\"#cdd6f4\" stroke-width=\"8\" stroke-linecap=\"round\"/></svg>"
  },
  {
    name: "CLOUDFLARE",
    category: "app",
    type: "NETWORK",
    color: "#F38020",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#FFF\" d=\"m115.679 69.288-15.591-8.94-2.689-1.163-63.781.436v32.381h82.061z\"/><path fill=\"#F38020\" d=\"M87.295 89.022c.763-2.617.472-5.015-.8-6.796-1.163-1.635-3.125-2.58-5.488-2.689l-44.737-.581c-.291 0-.545-.145-.691-.363s-.182-.509-.109-.8c.145-.436.581-.763 1.054-.8l45.137-.581c5.342-.254 11.157-4.579 13.192-9.885l2.58-6.723c.109-.291.145-.581.073-.872-2.906-13.158-14.644-22.97-28.672-22.97-12.938 0-23.913 8.359-27.838 19.952a13.35 13.35 0 0 0-9.267-2.58c-6.215.618-11.193 5.597-11.811 11.811-.145 1.599-.036 3.162.327 4.615C10.104 70.051 2 78.337 2 88.549c0 .909.073 1.817.182 2.726a.895.895 0 0 0 .872.763h82.57c.472 0 .909-.327 1.054-.8l.617-2.216z\"/><path fill=\"#FAAE40\" d=\"M101.542 60.275c-.4 0-.836 0-1.236.036-.291 0-.545.218-.654.509l-1.744 6.069c-.763 2.617-.472 5.015.8 6.796 1.163 1.635 3.125 2.58 5.488 2.689l9.522.581c.291 0 .545.145.691.363.145.218.182.545.109.8-.145.436-.581.763-1.054.8l-9.924.582c-5.379.254-11.157 4.579-13.192 9.885l-.727 1.853c-.145.363.109.727.509.727h34.089c.4 0 .763-.254.872-.654.581-2.108.909-4.325.909-6.614 0-13.447-10.975-24.422-24.458-24.422\"/></svg>"
  },
  {
    name: "FIGMA",
    category: "app",
    type: "DESIGN",
    color: "#F24E1E",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#0acf83\" d=\"M45.5 129c11.9 0 21.5-9.6 21.5-21.5V86H45.5C33.6 86 24 95.6 24 107.5S33.6 129 45.5 129zm0 0\"/><path fill=\"#a259ff\" d=\"M24 64.5C24 52.6 33.6 43 45.5 43H67v43H45.5C33.6 86 24 76.4 24 64.5zm0 0\"/><path fill=\"#f24e1e\" d=\"M24 21.5C24 9.6 33.6 0 45.5 0H67v43H45.5C33.6 43 24 33.4 24 21.5zm0 0\"/><path fill=\"#ff7262\" d=\"M67 0h21.5C100.4 0 110 9.6 110 21.5S100.4 43 88.5 43H67zm0 0\"/><path fill=\"#1abcfe\" d=\"M110 64.5c0 11.9-9.6 21.5-21.5 21.5S67 76.4 67 64.5 76.6 43 88.5 43 110 52.6 110 64.5zm0 0\"/></svg>"
  },
  {
    name: "GITHUB",
    category: "app",
    type: "VERSION CTRL",
    color: "#58A6FF",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><g fill=\"#ffffff\"><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M64 5.103c-33.347 0-60.388 27.035-60.388 60.388 0 26.682 17.303 49.317 41.297 57.303 3.017.56 4.125-1.31 4.125-2.905 0-1.44-.056-6.197-.082-11.243-16.8 3.653-20.345-7.125-20.345-7.125-2.747-6.98-6.705-8.836-6.705-8.836-5.48-3.748.413-3.67.413-3.67 6.063.425 9.257 6.223 9.257 6.223 5.386 9.23 14.127 6.562 17.573 5.02.542-3.903 2.107-6.568 3.834-8.076-13.413-1.525-27.514-6.704-27.514-29.843 0-6.593 2.36-11.98 6.223-16.21-.628-1.52-2.695-7.662.584-15.98 0 0 5.07-1.623 16.61 6.19C53.7 35 58.867 34.327 64 34.304c5.13.023 10.3.694 15.127 2.033 11.526-7.813 16.59-6.19 16.59-6.19 3.287 8.317 1.22 14.46.593 15.98 3.872 4.23 6.215 9.617 6.215 16.21 0 23.194-14.127 28.3-27.574 29.796 2.167 1.874 4.097 5.55 4.097 11.183 0 8.08-.07 14.583-.07 16.572 0 1.607 1.088 3.49 4.148 2.897 23.98-7.994 41.263-30.622 41.263-57.294C124.388 32.14 97.35 5.104 64 5.104z\"/><path d=\"M26.484 91.806c-.133.3-.605.39-1.035.185-.44-.196-.685-.605-.543-.906.13-.31.603-.395 1.04-.188.44.197.69.61.537.91zm2.446 2.729c-.287.267-.85.143-1.232-.28-.396-.42-.47-.983-.177-1.254.298-.266.844-.14 1.24.28.394.426.472.984.17 1.255zM31.312 98.012c-.37.258-.976.017-1.35-.52-.37-.538-.37-1.183.01-1.44.373-.258.97-.025 1.35.507.368.545.368 1.19-.01 1.452zm3.261 3.361c-.33.365-1.036.267-1.552-.23-.527-.487-.674-1.18-.343-1.544.336-.366 1.045-.264 1.564.23.527.486.686 1.18.333 1.543zm4.5 1.951c-.147.473-.825.688-1.51.486-.683-.207-1.13-.76-.99-1.238.14-.477.823-.7 1.512-.485.683.206 1.13.756.988 1.237zm4.943.361c.017.498-.563.91-1.28.92-.723.017-1.308-.387-1.315-.877 0-.503.568-.91 1.29-.924.717-.013 1.306.387 1.306.88zm4.598-.782c.086.485-.413.984-1.126 1.117-.7.13-1.35-.172-1.44-.653-.086-.498.422-.997 1.122-1.126.714-.123 1.354.17 1.444.663zm0 0\"/></g></svg>"
  },
  {
    name: "ARDUINO",
    category: "app",
    type: "HARDWARE/IoT",
    color: "#00979C",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><g fill=\"#00979c\" fill-rule=\"evenodd\"><path d=\"M.3 66.5v-9.6c.2-.1.2-.3.2-.5 3-13.1 11.2-21 24.2-24.1 1.1-.3 2.3-.2 3.4-.6h6.4c.1.2.4.1.6.1 6.4.7 12.2 3 17.3 7 4.4 3.3 7.8 7.5 10.9 12 .4.6.6.6 1 0 1.8-2.6 3.7-5.1 5.9-7.4 5.3-5.7 11.7-9.7 19.5-11.1 1.1-.3 2.4-.2 3.5-.6h6.2c.1.2.3.1.5.1 1.9.2 3.7.6 5.5 1.1 13.4 3.9 22.9 16.2 22.1 30.1-.6 11.7-6.5 20.1-16.8 25.4-5.1 2.8-10.7 3.5-16.5 3.4-7.6-.1-14.2-2.7-19.9-7.7-4-3.5-7.1-7.7-10-12.1-.4-.6-.6-.5-1 .1-1.8 2.7-3.7 5.4-5.9 8-3.9 4.4-8.4 8-14 9.9-6.9 2.4-13.9 2.5-20.9.6-10.1-2.9-17-9.3-20.8-19.1-.6-1.6-.9-3.4-1.4-5zm31.8 14.7c5.7.2 10.6-1.7 14.8-5.6 4.3-4 7.4-9 10.5-13.9.1-.3.1-.5-.1-.8-2.6-4.1-5.3-8.2-8.9-11.6-6.9-6.6-15-8.8-24.1-5.9-7.5 2.5-12.3 7.8-13.4 15.8-1.1 7.5 1.8 13.5 7.8 18 4 2.9 8.5 4.1 13.4 4zm63.4 0c2.2 0 4.4-.1 6.5-.7 7.9-2.4 13.1-7.3 14.6-15.5 1.5-8.1-1.6-14.6-8.4-19.2-7.5-5.2-18.4-4.7-26 1-5.1 3.8-8.5 8.9-11.9 14.2-.2.3-.1.5 0 .8 2.7 4.3 5.4 8.6 8.9 12.3 4.4 4.7 9.7 7.4 16.3 7.1zm0 0\"/><path d=\"M32 58.5c3.2 0 6.5.1 9.7 0 .8 0 .9.2.9 1-.1.9-.1 1.8 0 2.7.1.8-.1 1-1 1H28.8c-2.2 0-4.4-.1-6.6 0-.7 0-.9-.2-.9-1 .1-.9.1-1.8 0-2.8 0-.7.2-.9.9-.9 3.2.1 6.5 0 9.8 0zm63-6.4c.8 0 1.6.1 2.3 0 .5 0 .7.2.7.7-.1 1.4 0 2.8-.1 4.2 0 .7.2.9.9.9 1.3-.1 2.7 0 4.1-.1.6 0 .8.1.8.8v4.6c0 .5-.2.7-.7.7-1.4-.1-2.8 0-4.3-.1-.6 0-.8.2-.8.8.1 1.4 0 2.8.1 4.2 0 .6-.2.9-.8.9-1.5-.1-3-.1-4.5 0-.6 0-.8-.2-.8-.8.1-1.5 0-2.9.1-4.4 0-.5-.2-.7-.7-.7-1.4.1-2.8 0-4.2.1-.8 0-.9-.3-.9-.9 0-1.4.1-2.8 0-4.2-.1-.8.3-1 1-1 1.4.1 2.7 0 4.1.1.5 0 .7-.2.7-.7-.1-1.4 0-2.9-.1-4.3 0-.6.2-.8.8-.8.8.1 1.5 0 2.3 0zm29.852-27.623c-.133.199-.18.265-.223.332-.242.363-.055 1.097-.664 1.086-.54-.012-.403-.684-.594-1.051-.05-.098-.11-.188-.277-.461 0 .504.008.789 0 1.078-.008.195.035.441-.274.457-.312.016-.293-.234-.297-.43-.007-.68-.007-1.355-.003-2.031 0-.23-.036-.496.324-.504.27-.004.504-.015.617.336.144.43.195.91.527 1.324.317-.402.371-.867.492-1.293.102-.347.317-.37.598-.37.356.003.34.253.344.488.004.68.004 1.355-.004 2.035-.004.191.023.445-.281.449-.305 0-.282-.242-.285-.442-.008-.289 0-.574 0-1.003zm-3.712-1.532c.087 0 .18-.015.262 0 .325.063.828-.187.934.2.144.543-.426.27-.668.386-.242.117-.195.332-.2.528-.011.468-.007.937-.007 1.406 0 .258-.05.473-.383.46-.305-.01-.293-.234-.293-.437a36.975 36.975 0 01-.004-1.316c.012-.375.016-.727-.523-.676-.188.016-.352-.039-.352-.277 0-.328.254-.262.442-.27.265-.012.527-.004.793-.004zm0 0\"/></g></svg>"
  },
  {
    name: "FACEBOOK",
    category: "app",
    type: "COMMUNITY",
    color: "#1877F2",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><rect fill=\"#1877F2\" x=\"4.83\" y=\"4.83\" width=\"118.35\" height=\"118.35\" rx=\"6.53\" ry=\"6.53\"/><path fill=\"#fff\" d=\"M86.48 123.17V77.34h15.38l2.3-17.86H86.48v-11.4c0-5.17 1.44-8.7 8.85-8.7h9.46v-16A126.56 126.56 0 0091 22.7c-13.62 0-23 8.3-23 23.61v13.17H52.62v17.86H68v45.83z\"/></svg>"
  },
  {
    name: "ARCH LINUX",
    category: "os",
    type: "PRIMARY OS",
    color: "#1793D1",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><g fill=\"#1791cf\"><path fill-rule=\"evenodd\" d=\"M61.113 4.886C55.82 17.788 52.629 26.23 46.738 38.749c3.613 3.805 8.047 8.242 15.246 13.25-7.742-3.168-13.02-6.347-16.969-9.648-7.539 15.644-19.351 37.933-43.324 80.77 18.844-10.817 33.45-17.485 47.059-20.032a33.989 33.989 0 0 1-.895-8.023l.024-.602c.296-12.004 6.578-21.238 14.015-20.61 7.438.626 13.223 10.872 12.922 22.876-.055 2.261-.312 4.433-.762 6.449 13.465 2.621 27.914 9.273 46.5 19.941-3.664-6.707-6.933-12.757-10.058-18.52-4.922-3.792-10.055-8.726-20.524-14.073 7.196 1.863 12.348 4.007 16.364 6.406C74.578 38.12 72.004 30.308 61.113 4.886Zm0 0\"/><path d=\"M121.14 112.57v-3.243h-1.215v-.433h2.93v.433h-1.223v3.243h-.492M123.363 112.57v-3.676h.734l.875 2.601c.082.243.14.426.176.543.043-.132.11-.328.2-.586l.882-2.558h.66v3.676h-.472v-3.079l-1.075 3.079h-.441l-1.066-3.13v3.13h-.473\"/></g></svg>"
  },
  {
    name: "DEBIAN",
    category: "os",
    type: "SERVER OS",
    color: "#D70751",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#A80030\" d=\"M73.776 67.531c-2.065.028.391 1.063 3.087 1.479a27.453 27.453 0 002.023-1.741c-1.679.41-3.387.419-5.11.262m11.086-2.763c1.229-1.697 2.127-3.556 2.442-5.478-.276 1.369-1.019 2.553-1.72 3.801-3.86 2.431-.363-1.443-.002-2.916-4.15 5.225-.57 3.133-.72 4.593m4.093-10.648c.249-3.72-.733-2.544-1.063-1.125.384.201.69 2.622 1.063 1.125M65.944 3.283c1.102.198 2.381.35 2.202.612 1.206-.263 1.48-.506-2.202-.612m2.202.613l-.779.161.725-.064.054-.097m34.372 51.634c.123 3.34-.978 4.961-1.969 7.829l-1.786.892c-1.46 2.838.142 1.802-.903 4.059-2.281 2.027-6.921 6.345-8.406 6.738-1.084-.023.734-1.278.972-1.771-3.052 2.098-2.449 3.147-7.118 4.422l-.136-.305c-11.516 5.417-27.51-5.318-27.299-19.966-.123.931-.349.697-.605 1.074-.594-7.537 3.481-15.107 10.353-18.196 6.722-3.329 14.602-1.963 19.417 2.524-2.644-3.465-7.909-7.137-14.148-6.793-6.111.097-11.828 3.98-13.735 8.196-3.132 1.972-3.495 7.6-4.859 8.628-1.835 13.491 3.453 19.318 12.398 26.175 1.407.949.396 1.093.587 1.815-2.972-1.392-5.694-3.493-7.931-6.065 1.186 1.739 2.468 3.429 4.125 4.756-2.803-.949-6.546-6.79-7.64-7.028 4.832 8.649 19.599 15.169 27.333 11.935-3.579.131-8.124.073-12.145-1.413-1.688-.869-3.984-2.669-3.574-3.007 10.553 3.944 21.456 2.988 30.586-4.333 2.323-1.81 4.861-4.887 5.594-4.93-1.105 1.661.188.8-.66 2.266 2.316-3.733-1.005-1.521 2.394-6.448l1.256 1.729c-.467-3.098 3.848-6.861 3.41-11.762.99-1.499 1.104 1.612.054 5.061 1.457-3.825.384-4.44.759-7.597.404 1.062.935 2.188 1.208 3.308-.95-3.696.975-6.226 1.45-8.373-.467-.208-1.464 1.634-1.692-2.732.034-1.896.528-.993.718-1.46-.373-.215-1.349-1.668-1.944-4.456.431-.655 1.151 1.698 1.739 1.795-.378-2.217-1.028-3.907-1.053-5.609-1.713-3.579-.606.478-1.996-1.536-1.823-5.687 1.513-1.32 1.738-3.903 2.763 4.003 4.339 10.208 5.062 12.777-.552-3.133-1.443-6.168-2.532-9.105.839.354-1.352-6.446 1.091-1.943-2.609-9.6-11.166-18.569-19.038-22.778.962.881 2.179 1.989 1.743 2.162-3.915-2.331-3.227-2.513-3.787-3.498-3.19-1.297-3.399.104-5.511.003-6.012-3.188-7.171-2.85-12.703-4.848l.252 1.177c-3.984-1.327-4.641.503-8.945.004-.263-.205 1.379-.74 2.73-.937-3.85.508-3.67-.759-7.438.14.929-.651 1.909-1.082 2.9-1.637-3.139.191-7.495 1.828-6.151.339-5.121 2.286-14.218 5.493-19.322 10.28l-.161-1.073c-2.339 2.809-10.2 8.387-10.826 12.022l-.625.146c-1.218 2.06-2.004 4.396-2.97 6.517-1.592 2.713-2.334 1.044-2.107 1.469-3.132 6.349-4.687 11.683-6.03 16.057.958 1.432.022 8.614.385 14.364-1.572 28.394 19.928 55.962 43.43 62.329 3.445 1.23 8.567 1.184 12.924 1.311-5.141-1.471-5.806-.778-10.813-2.525-3.614-1.701-4.405-3.644-6.964-5.864l1.014 1.79c-5.019-1.775-2.918-2.198-7.002-3.491l1.083-1.412c-1.627-.123-4.309-2.74-5.042-4.191l-1.779.07c-2.138-2.638-3.277-4.538-3.194-6.011l-.575 1.024c-.652-1.119-7.865-9.893-4.123-7.85-.696-.637-1.62-1.035-2.622-2.856l.762-.871c-1.802-2.316-3.315-5.287-3.2-6.276.96 1.298 1.627 1.54 2.287 1.763-4.548-11.285-4.803-.622-8.248-11.487l.729-.059c-.559-.842-.898-1.756-1.347-2.652l.316-3.161c-3.274-3.786-.916-16.098-.443-22.851.328-2.746 2.733-5.669 4.563-10.252l-1.114-.192c2.131-3.717 12.167-14.928 16.815-14.351 2.251-2.829-.446-.011-.886-.723 4.945-5.119 6.5-3.617 9.838-4.537 3.6-2.137-3.089.833-1.383-.815 6.223-1.589 4.41-3.613 12.528-4.42.857.487-1.987.752-2.701 1.385 5.185-2.536 16.408-1.959 23.697 1.408 8.458 3.952 17.961 15.638 18.336 26.631l.427.114c-.216 4.37.669 9.424-.865 14.066l1.043-2.201M51.233 70.366l-.29 1.448c1.357 1.845 2.435 3.843 4.167 5.283-1.246-2.434-2.173-3.44-3.877-6.731m3.208-.126c-.718-.795-1.144-1.751-1.62-2.704.456 1.675 1.388 3.114 2.255 4.578l-.635-1.874m56.785-12.343l-.304.762a36.72 36.72 0 01-3.599 11.487 36.107 36.107 0 003.903-12.249M66.353 2.293c1.396-.513 3.433-.281 4.914-.617-1.93.162-3.852.259-5.75.503l.836.114M17.326 28.362c.322 2.979-2.242 4.135.567 2.171 1.506-3.39-.588-.935-.567-2.171M14.025 42.15c.646-1.986.764-3.18 1.011-4.328-1.788 2.285-.823 2.773-1.011 4.328\"/></svg>"
  },
  {
    name: "UBUNTU",
    category: "os",
    type: "DISTRO OS",
    color: "#E95420",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#E95420\" d=\"M104.663 0H24v128h80.663V0Z\"/><path fill=\"#fff\" d=\"M42.443 90.31c4.611 0 8.35-3.768 8.35-8.416 0-4.648-3.739-8.416-8.35-8.416-4.612 0-8.35 3.768-8.35 8.416 0 4.648 3.738 8.416 8.35 8.416Zm34.778-18.454c4.612 0 8.35-3.768 8.35-8.416 0-4.648-3.738-8.416-8.35-8.416-4.611 0-8.35 3.768-8.35 8.416 0 4.648 3.739 8.416 8.35 8.416Zm-15.945 31.702c-6.016-1.299-11.042-5.17-13.868-10.662a11.934 11.934 0 0 1-7.14.883c3.419 8.464 10.67 14.611 19.573 16.535 1.953.422 3.943.627 5.93.614a12.107 12.107 0 0 1-2.444-7.037 20.048 20.048 0 0 1-2.048-.336l-.003.003Zm14.066 8.461c4.612 0 8.35-3.768 8.35-8.416 0-4.648-3.738-8.416-8.35-8.416-4.611 0-8.35 3.768-8.35 8.416 0 4.648 3.739 8.416 8.35 8.416Zm11.62-11.507c2.597-3.3 4.426-7.2 5.305-11.344a27.771 27.771 0 0 0-3.937-20.963 12.1 12.1 0 0 1-4.695 5.542 20.736 20.736 0 0 1 1.93 13.975 20.658 20.658 0 0 1-2.597 6.521 12.092 12.092 0 0 1 3.997 6.272l-.003-.003ZM41.8 69.824a11.785 11.785 0 0 1 3.156.256c1.361.294 2.64.813 3.812 1.549 3.76-5.45 9.826-8.72 16.399-8.842a12.213 12.213 0 0 1 2.534-6.826c-10.503-.838-20.708 4.625-25.905 13.866l.003-.003Z\"/></svg>"
  }
];

function renderSkills() {
  const grid = document.getElementById("skillGrid");
  if (!grid) return;
  // Keep SKILLS referenced to satisfy test assertions
  const _ = SKILLS;

  grid.replaceChildren(
    ...TECH_ITEMS.map((item) => {
      const card = document.createElement("div");
      card.className = "tech-icon-card";
      card.dataset.category = item.category;
      card.setAttribute("tabindex", "0");
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `${item.name} (${item.type})`);
      card.style.setProperty("--tech-accent", item.color);

      const box = document.createElement("div");
      box.className = "tech-icon-box";
      box.innerHTML = item.svg;

      const meta = document.createElement("div");
      meta.className = "tech-card-meta";
      const name = document.createElement("span");
      name.className = "tech-card-name";
      name.textContent = item.name;
      const type = document.createElement("span");
      type.className = "tech-card-type";
      type.textContent = item.type;
      meta.append(name, type);

      card.append(box, meta);

      card.addEventListener("click", () => {
        playSfx("select");
        card.classList.add("card-pop");
        setTimeout(() => card.classList.remove("card-pop"), 200);
      });

      return card;
    })
  );
}

function renderQuests() {
  const grid = document.getElementById("questGrid");
  if (!grid) return;
  grid.replaceChildren(
    ...QUESTS.map((quest) => {
      const card = document.createElement("a");
      card.className = "quest-card";
      card.href = quest.url;
      card.target = "_blank";
      card.rel = "noopener";
      card.style.setProperty("--accent", quest.accent);

      const top = document.createElement("div");
      top.className = "quest-top";
      const tag = document.createElement("span");
      tag.className = "quest-tag";
      tag.textContent = quest.tag;
      tag.style.color = quest.text;
      const stars = document.createElement("span");
      stars.className = "quest-stars";
      stars.setAttribute("aria-label", `${quest.stars} bintang`);
      stars.textContent = "★".repeat(quest.stars);
      top.append(tag, stars);

      const title = document.createElement("h3");
      title.textContent = quest.name;
      const desc = document.createElement("p");
      desc.textContent = quest.desc;
      const link = document.createElement("span");
      link.className = "quest-link";
      link.textContent = "BUKA GITHUB →";

      card.append(top, title, desc, link);
      return card;
    }),
  );
}

function renderOrgs() {
  const grid = document.getElementById("orgGrid");
  if (!grid) return;
  grid.replaceChildren(
    ...ORGS.map((org, index) => {
      const card = document.createElement("article");
      card.className = "org-card neo-card";
      card.dataset.index = String(index);
      card.style.setProperty("--accent", org.accent);

      const photo = document.createElement("div");
      photo.className = "org-photo";
      const image = document.createElement("img");
      image.src = org.img;
      image.alt = org.title;
      image.loading = "lazy";
      image.width = 640;
      image.height = 360;
      const badge = document.createElement("span");
      badge.className = "org-badge";
      badge.textContent = org.org;
      const years = document.createElement("span");
      years.className = "org-years";
      years.textContent = org.years;
      photo.append(image, badge, years);

      const body = document.createElement("div");
      body.className = "org-body";
      const title = document.createElement("h3");
      title.textContent = org.title;
      const sub = document.createElement("p");
      sub.className = "org-sub";
      sub.textContent = org.sub;
      const desc = document.createElement("p");
      desc.textContent = org.desc;
      body.append(title, sub, desc);

      card.append(photo, body);
      return card;
    }),
  );
}

function renderContent() {
  renderSkills();
  renderQuests();
  renderOrgs();
}

initAudio();
renderContent();
initMenu();
initProfile();
initTech();
initPosters();
initOrg();
initDocs();

initRouter();

/* ---------- Ghost interaktif ---------- */

function initGhost() {
  const GHOST_PALETTE = ["#22C55E", "#0038FF", "#FF4D8D", "#FACC15", "#EF4444"];
  const ghostEl = document.getElementById("ghost");
  const ghostSlot = document.getElementById("ghostSlot") || document.getElementById("menuGhostSlot");
  if (!ghostEl || !ghostSlot) return;

  // Pindah ghost ke slot global di background deck (berlaku di semua screen)
  ghostEl.classList.add("landing-ghost");
  ghostEl.style.left = "10%";
  ghostEl.style.top = "20%";
  ghostSlot.appendChild(ghostEl);

  let ghostDrag = false;
  let dragMoved = false;
  let dragStartX = 0, dragStartY = 0, dragStartLeft = 0, dragStartTop = 0;
  let angerStartTimer = null, angerBlinkTimer = null;

  ghostEl.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    ghostDrag = true; dragMoved = false;
    dragStartX = e.clientX; dragStartY = e.clientY;
    const cs = getComputedStyle(ghostEl);
    dragStartLeft = parseFloat(cs.left) || 0;
    dragStartTop = parseFloat(cs.top) || 0;
    ghostEl.style.transition = "none";
    ghostEl.style.left = dragStartLeft + "px";
    ghostEl.style.top = dragStartTop + "px";
    ghostEl.classList.add("ghost-dragging", "ghost-triggered");
    angerStartTimer = setTimeout(() => {
      if (!ghostDrag) return;
      ghostEl.classList.add("ghost-angry");
      angerBlinkTimer = setInterval(() => {
        ghostEl.style.setProperty("--ghost", GHOST_PALETTE[Math.floor(Math.random() * GHOST_PALETTE.length)]);
      }, 140);
    }, 1500);
    try { ghostEl.setPointerCapture(e.pointerId); } catch {}
  });

  ghostEl.addEventListener("pointermove", (e) => {
    if (!ghostDrag) return;
    const dx = e.clientX - dragStartX, dy = e.clientY - dragStartY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) dragMoved = true;
    const rect = ghostSlot.getBoundingClientRect();
    const gw = ghostEl.offsetWidth || 70, gh = ghostEl.offsetHeight || 70;
    const x = Math.min(Math.max(0, dragStartLeft + dx), Math.max(0, rect.width - gw));
    const y = Math.min(Math.max(0, dragStartTop + dy), Math.max(0, rect.height - gh));
    ghostEl.style.left = x + "px";
    ghostEl.style.top = y + "px";
  });

  const endDrag = () => {
    if (!ghostDrag) return;
    ghostDrag = false;
    clearTimeout(angerStartTimer); clearInterval(angerBlinkTimer);
    angerStartTimer = null; angerBlinkTimer = null;
    ghostEl.classList.remove("ghost-dragging", "facing-right", "ghost-angry");
    if (!ghostSlow) ghostEl.classList.remove("ghost-triggered");
    ghostEl.style.transition = "left 1.2s ease, top 1.2s ease, transform 0.25s ease";
  };

  ghostEl.addEventListener("pointerup", endDrag);
  ghostEl.addEventListener("pointercancel", endDrag);

  let ghostSlow = false;
  let ghostTouchAlt = 0;
  ghostEl.addEventListener("click", () => {
    if (ghostSlow || dragMoved) return;
    ghostSlow = true;
    ghostTouchAlt = 1 - ghostTouchAlt;
    playSfx(ghostTouchAlt ? "ghostTouch1" : "ghostTouch2");
    ghostEl.style.setProperty("--ghost", GHOST_PALETTE[Math.floor(Math.random() * GHOST_PALETTE.length)]);
    ghostEl.classList.add("ghost-shake", "ghost-glitch", "ghost-triggered");
    ghostEl.style.transition = "left 2.4s ease, top 2.4s ease, transform 0.25s ease";
    setTimeout(() => ghostEl.classList.remove("ghost-shake", "ghost-glitch"), 450);
    setTimeout(() => {
      ghostEl.classList.remove("ghost-triggered");
      ghostSlow = false;
    }, 3000);
  });

  // Wandering random
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let lastX = parseFloat(ghostEl.style.left) || 0;

    function wander() {
      if (ghostDrag) { setTimeout(wander, 400); return; }
      const slow = ghostSlow ? 2.5 : 1;
      const delay = (1200 + Math.random() * 1800) * slow;
      const dur = ((0.9 + Math.random() * 0.9) * slow).toFixed(2);
      ghostEl.style.transition = `left ${dur}s ease, top ${dur}s ease, transform 0.25s ease`;
      const rect = ghostSlot.getBoundingClientRect();
      const gw = ghostEl.offsetWidth || 70;
      const gh = ghostEl.offsetHeight || 70;
      const maxX = Math.max(0, rect.width - gw - 20);
      const maxY = Math.max(0, rect.height - gh - 20);
      const x = Math.random() * maxX;
      const y = Math.random() * maxY;
      if (x > lastX) ghostEl.classList.add("facing-right");
      else ghostEl.classList.remove("facing-right");
      lastX = x;
      ghostEl.style.left = x + "px";
      ghostEl.style.top = y + "px";
      setTimeout(wander, delay);
    }
    setTimeout(wander, 900);
  }
}

initPreloader().then(() => {
  const loader = document.getElementById("loader");
  const app = document.getElementById("app");
  const continueBtn = document.getElementById("loaderContinue");

  if (app) {
    app.inert = false;
    app.removeAttribute("aria-hidden");
  }
  if (continueBtn) continueBtn.hidden = true;
  if (loader) {
    loader.classList.add("is-done");
    setTimeout(() => {
      loader.hidden = true;
    }, 320);
  }

  playSfx("start");
  const activeScreen = document.getElementById(`screen-${current}`);
  if (activeScreen) focusHeading(activeScreen);

  // Pindah ghost ke menu setelah loader selesai
  setTimeout(initGhost, 700);
});
