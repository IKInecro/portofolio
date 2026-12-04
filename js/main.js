import {
  CRITICAL_ASSETS,
  DOCS,
  ORGS,
  POSTERS,
  SCREENS,
} from "./data.js";
import {
  buildManifest,
  formatCounter,
  hashForScreen,
  progressPercent,
  screenFromHash,
  wrapIndex,
} from "./core.js";
import {
  isNavLocked,
  lockNav,
  staggerIn,
  swapPanel,
  transitionScreen,
  unlockNav,
  flipFrom,
} from "./motion.js";
import { initAudio, unlockAudio, playSfx } from "./audio.js";
import { initProjects } from "./projects.js";
import { initDocs } from "./docs.js";
import { initTour } from "./tour.js";
import { initTech, isTechDetailOpen, renderQuests, renderSkills } from "./tech.js";

const PRELOAD_CONCURRENCY = 6;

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

  // Hanya aset critical yang menahan loader. Poster, dokumenter, dan
  // screenshot project dimuat saat layarnya dibuka.
  const manifest = buildManifest({ critical: CRITICAL_ASSETS });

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

let menuFocusIndex = 0;
// Layar yang sedang aktif menurut router (current). Dipakai saat memilih item:
// "#menu-tech" = layar tech yang sedang dibuka lewat menu.
function markMenuReturn(screen) {
  menuReturnSlug = screen && screen !== "menu" ? screen : menuReturnSlug;
}

// Saat layar berganti selesai, simpan slug tujuan sebagai "menu terakhir".
window.__onScreenChanged = null;

function handleJump(event) {
  const button = event.target.closest("button[data-screen]");
  if (!button) return;
  playSfx("select");
  go(button.dataset.screen);
}

function initMenu() {
  const list = document.getElementById("menuList");
  if (!list) return;

  const rows = Array.from(list.querySelectorAll(".menu-row"));
  const windowEl = document.getElementById("menuSlotWindow");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Objek slot: semua baris ditumpuk di tengah jendela. Baris tepat di slot
  // penuh & terang; tetangganya pudar, mengecil, dan mundur ke belakang.
  const GAP = 12;
  const ROW_H = () => Math.round(rows[0]?.getBoundingClientRect().height || 60);
  const STEP = () => ROW_H() + GAP;

  // Item awal mengikuti URL. Saat muat langsung #menu-tech, layar TECH STACK
  // terbuka dan slot juga menunjuk TECH STACK; saat kembali via tombol MENU,
  // URL sudah #menu-tech sehingga slot pulih ke item yang sama.
  {
    const fromHash = screenFromHash(window.location.hash);
    const idx = rows.findIndex((r) => r.dataset.screen === fromHash);
    if (idx >= 0) menuFocusIndex = idx;
    menuReturnSlug = fromHash === "menu" ? "profile" : fromHash;
  }

  // Baris di luar ruang terlihat tidak boleh "terpotong" jadi kotak setengah.
  // Himpunannya mengecil & memudar tanpa batas sampai pusatnya lewat tepi.
  function fadeNearEdge(row, centerY, half) {
    const r = row.getBoundingClientRect();
    const cy = r.top + r.height / 2;
    const over = Math.abs(cy - centerY) + r.height / 2 - half;
    if (over <= 0) {
      row.style.setProperty("--edge-fade", "1");
      row.style.setProperty("--edge-scale", "1");
      return;
    }
    const away = Math.min(1, over / (r.height * 0.9));
    row.style.setProperty("--edge-fade", String(1 - away));
    row.style.setProperty("--edge-scale", String(1 - away * 0.34));
  }

  const stageEl = document.querySelector("#screen-menu .menu-stage");
  const headEl = document.querySelector("#screen-menu .menu-head");
  const wrapEl = list.parentElement;

  function layout() {
    // Baca SEMUA ukuran dulu, tulis belakangan. Sebelumnya tiap baris
    // membaca getBoundingClientRect sambil baris sebelumnya sudah diubah,
    // jadi browser memaksa reflow 6x per layout (~85ms GB + ~50ms layout).
    const h = ROW_H();
    const step = h + GAP;
    const st = stageEl ? stageEl.getBoundingClientRect() : null;
    const hd = headEl ? headEl.getBoundingClientRect() : null;
    const heights = rows.map((row) => row.getBoundingClientRect().height || h);

    let viewH = h * 3.4;
    if (st && hd) {
      const room = st.bottom - hd.bottom - 18;
      viewH = Math.max(h * 3.0, Math.min(room, h * 5.2));
    }
    const spread = Math.min(step * 0.92, viewH / 3.2);
    const half = viewH / 2;

    list.style.setProperty("--view-h", `${Math.round(viewH)}px`);
    if (wrapEl) wrapEl.style.height = `${Math.round(viewH)}px`;

    rows.forEach((row, i) => {
      const off = i - menuFocusIndex;
      const dist = Math.abs(off);
      const away = Math.min(dist, 2.4);
      const y = off * spread;
      // Baris tepi dipudarkan extra agar tidak tampak "terpotong kotak".
      const rh = heights[i];
      const over = Math.abs(y) + rh / 2 - half;
      const edge = over > 0 ? Math.max(0, 1 - over / (rh * 0.8)) : 1;
      const baseAway = Math.max(0.08, 1 - away * 0.5);
      row.style.setProperty("--slot-y", `${y}px`);
      row.style.setProperty("--slot-scale", String(1 - away * 0.2));
      row.style.setProperty("--slot-opacity", String(baseAway * edge));
      row.style.setProperty("--slot-blur", `${Math.min(dist, 2) * 0.6 + (edge < 1 ? (1 - edge) * 1.4 : 0)}px`);
      row.dataset.slot = dist === 0 ? "center" : dist === 1 ? "near" : "back";
      row.style.zIndex = String(100 - Math.min(Math.round(dist * 10), 90));
      row.classList.toggle("is-focused", i === menuFocusIndex);
      if (i === menuFocusIndex) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    });

    list.dataset.centered = String(menuFocusIndex);
  }

  function highlightRow(idx) {
    const next = (idx + rows.length) % rows.length;
    if (next === menuFocusIndex && list.dataset.ready === "1") return false;
    menuFocusIndex = next;
    list.dataset.ready = "1";
    // Kunci transisi dulu, ukur jendela, baru lepas: mencegah pengukuran
    // saat baris masih memantul (bisa merusak jendela di layar pendek).
    list.classList.add("is-measuring");
    layout();
    list.classList.remove("is-measuring");
    rows[menuFocusIndex]?.focus({ preventScroll: true });
    // URL ikut item terpilih agar kembali dari layar lain mereset slot ke
    // tech stack kalau yang terakhir dipilih tech stack.
    const slug = rows[menuFocusIndex]?.dataset.screen;
    markMenuReturn(slug);
    if (window.location.hash !== `#menu-${slug}`) {
      window.history.replaceState(null, "", `#menu-${slug}`);
    }
    return true;
  }

  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-screen]");
    if (!button) return;
    playSfx("select");
    go(button.dataset.screen);
  });

  // Roda mouse / trackpad: satu langkah slot per "notch", dinamis dengan
  // akumulasi deltaTracker agar tidak lompat dua-tiga item.
  let wheelAcc = 0;
  let wheelLock = 0;
  list.addEventListener(
    "wheel",
    (event) => {
      if (document.body.dataset.screen !== "menu") return;
      event.preventDefault();
      const now = performance.now();
      if (now < wheelLock) return;
      wheelAcc += event.deltaY;
      if (Math.abs(wheelAcc) < 18) return;
      const dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      wheelLock = now + 90;
      if (highlightRow(menuFocusIndex + dir)) playSfx("page");
    },
    { passive: false },
  );

  // Swipe vertikal pada daftar (HP). Horizontal tetap milik router.
  let startY = null;
  let startX = null;
  list.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    startY = event.clientY;
    startX = event.clientX;
  });
  list.addEventListener(
    "pointerup",
    (event) => {
      if (startY === null) return;
      const dy = event.clientY - startY;
      const dx = event.clientX - startX;
      startY = null;
      if (Math.abs(dy) < 36 || Math.abs(dy) <= Math.abs(dx)) return;
      const dir = dy < 0 ? 1 : -1;
      if (highlightRow(menuFocusIndex + dir)) playSfx("page");
    },
    { passive: true },
  );

  // Tautan cepat profil + panel organisasi.
  document.getElementById("screen-profile")?.addEventListener("click", handleJump);
  document.getElementById("screen-org")?.addEventListener("click", handleJump);

  registerArrows("menu", {
    prev() {
      if (highlightRow(menuFocusIndex - 1)) playSfx("page");
    },
    next() {
      if (highlightRow(menuFocusIndex + 1)) playSfx("page");
    },
  });

  registerEnter("menu", () => {
    setPageDots(0, -1);
    // Bukan reset ke PROFILE: Enter membuka item yang ada di slot.
    // highlightRow() -> layout(). Hanya bila ia tidak melakukannya (posisi
    // indeks tak berubah) layout tetap dijalankan sekali: ukuran layar bisa
    // berubah sejak terakhir diukur.
    const changed = highlightRow(menuFocusIndex);
    if (!changed) layout();
    staggerIn(list, ".menu-row", 5);
  });

  // Tombol resize: hitung ulang tinggi baris.
  window.addEventListener("resize", () => {
    if (document.body.dataset.screen === "menu") layout();
  });
  if (document.fonts?.ready) document.fonts.ready.then(() => layout());

  layout();
  // Dipakai back() agar slot mengikuti URL (#menu-<slug>) saat menu dibuka.
  // Cukup pilih indeks: enter handler menu yang menjalankan layout, jadi
  // pindah ke menu hanya mengukur sekali (bukan dua kali beruntun).
  window.refreshMenuSlot = () => {
    const fromHash = screenFromHash(window.location.hash);
    const idx = rows.findIndex((r) => r.dataset.screen === fromHash);
    if (idx >= 0) menuFocusIndex = idx;
  };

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

// Grafik kontribusi ala GitHub: 18 minggu x 7 hari, pola tetap (bukan acak)
// supaya tidak berubah tiap muat dan tidak mengganggu reduced-motion.
function renderContributionGraph() {
  const cells = document.querySelector(".gh-cells");
  if (!cells || cells.childElementCount) return;
  const WEEKS = 18;
  const LEVELS = [0, 0, 1, 0, 2, 1, 0, 0, 3, 1, 2, 0, 4, 2, 1, 0, 3, 2, 1, 0];
  const frag = document.createDocumentFragment();
  for (let d = 0; d < WEEKS * 7; d++) {
    const cell = document.createElement("i");
    // Gabungkan posisi dengan indeks hari agar tiap kolom punya ritme sendiri.
    cell.dataset.l = String(LEVELS[(d * 5 + Math.floor(d / 7) * 3) % LEVELS.length]);
    frag.append(cell);
  }
  cells.append(frag);
}

export function initProfile() {
  const profileScreen = document.getElementById("screen-profile");
  if (!profileScreen) return;

  renderContributionGraph();
  registerArrows("profile", {
    prev() {},
    next() {},
  });
  registerEnter("profile", renderProfile);
  window.matchMedia(MOBILE_QUERY).addEventListener("change", () => {
    if (currentScreen() === "profile") renderProfile();
  });

  // 0. Hero profil desktop: pangkas bio sampai blok intro muat tanpa scroll.
  // Baris intro berbagi 1fr; sisa ruang di bawahnya kecil, jadi hitung dari
  // jarak bawah elemen terakhir ke dasar panggung dan longgarkan 2px.
  const fitProfileHero = () => {
    const screenEl = document.getElementById("screen-profile");
    const bio = screenEl && screenEl.querySelector(".profile-bio-text");
    const stageEl = screenEl && screenEl.querySelector(".profile-stage");
    const intro = screenEl && screenEl.querySelector(".profile-intro");
    if (!bio || !stageEl || !intro) return;
    bio.style.webkitLineClamp = "";
    if (window.innerWidth < 901) return;
    const base = stageEl.getBoundingClientRect().bottom;
    const over = () => {
      const last = intro.lastElementChild;
      return last.getBoundingClientRect().bottom - base;
    };
    let clamp = 12;
    while (over() > 1 && clamp > 2) {
      clamp -= 1;
      bio.style.webkitLineClamp = String(clamp);
    }
  };
  const scheduleFit = () => requestAnimationFrame(fitProfileHero);
  document.addEventListener("DOMContentLoaded", scheduleFit, { once: true });
  window.addEventListener("resize", scheduleFit);

  // 1. 3D Tilt Card + Glare Interaction
  const profileCard = document.getElementById("profileCard");
  const tiltGlare = profileCard?.querySelector(".tilt-glare");
  if (profileCard && window.matchMedia("(hover: hover)").matches) {
    profileCard.addEventListener("mousemove", (e) => {
      const rect = profileCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      // Tanpa translateZ: kedipan 2D cukup dari rotasi. translateZ dalam
      // perspektif menskalakan kartu ke arah kursor, jadi ukurannya berubah
      // (termasuk saat software raster) dan tata letak ikut bergeser.
      profileCard.style.transform = `perspective(700px) rotateX(${y * -14}deg) rotateY(${x * 14}deg)`;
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

/* ---------- Poster carousel and lightbox ---------- */

let posterIndex = 0;
let lightboxItems = [];
let lightboxIndex = 0;
let lightboxOpen = false;
let lastLightboxFocus = null;
let lastLightboxSource = null;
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

export function openLightbox(items, index, sourceEl = null) {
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
  lastLightboxSource = sourceEl;
  playSfx("open");
  const close = document.getElementById("lightboxClose");
  if (close) close.focus({ preventScroll: true });
  runFlipIn();
}

export function closeLightbox() {
  if (!lightboxOpen) return;
  const fromImage = document.getElementById("lightboxImage");
  if (lastLightboxSource && fromImage) {
    const target = lastLightboxSource.getBoundingClientRect();
    if (target.width && target.height) {
      flipFrom(fromImage, lastLightboxSource);
    }
  }
  lastLightboxSource = null;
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

function runFlipIn() {
  const image = document.getElementById("lightboxImage");
  if (!lastLightboxSource || !image) return;
  const start = () => flipFrom(lastLightboxSource, image);
  if (typeof image.decode === "function") {
    image.decode().then(start).catch(start);
  } else {
    start();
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

  const openCurrent = () =>
    openLightbox(posterItems(), posterIndex, document.getElementById("posterImage"));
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

function renderOrg() {
  const cards = [...document.querySelectorAll("#orgGrid .org-card")];
  if (!cards.length) return;
  // Selalu satu kartu per layar; sisanya digeser.
  cards.forEach((card, index) => {
    card.classList.toggle("is-active", index === orgPage);
    card.setAttribute("aria-hidden", String(index !== orgPage));
  });
  staggerIn(document.getElementById("orgGrid"), ".org-card.is-active", 4);
  setPageDots(cards.length, orgPage);
  const counter = document.getElementById("orgCounter");
  if (counter) counter.textContent = formatCounter(orgPage, cards.length);
}

export function initOrg() {
  const grid = document.getElementById("orgGrid");
  if (!grid) return;

  function stepOrg(delta) {
    orgPage = wrapIndex(orgPage + delta, ORGS.length);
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

// Menu mengingat layar terakhir: #menu-tech, bukan #menu. Entri riwayat
// "menu" diganti (replace) saat memilih, sehingga tombol MENU/Back tidak
// memunculkan riwayat lama setelah keluar-masuk layar.
let menuReturnSlug = "profile";

function hashForScreenWithMemory(screen) {
  return screen === "menu" && menuReturnSlug ? `#menu-${menuReturnSlug}` : hashForScreen(screen);
}

function updateHash(screen, replace) {
  const hash = hashForScreenWithMemory(screen);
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
    window.__onScreenChanged?.(next);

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
    if (!silent) {
      updateHash(target, replace);
      if (target === "menu") window.refreshMenuSlot?.();
    }
    return true;
  }
  const dir = direction || (target === "menu" ? "back" : "forward");
  const moved = await setScreen(target, { silent, direction: dir });
  if (moved) {
    updateHash(target, replace);
    if (target === "menu") window.refreshMenuSlot?.();
  }
  return moved;
}

export function back() {
  if (isLightboxOpen()) {
    closeLightbox();
    return;
  }
  if (current === "menu" || isNavLocked()) return;
  playSfx("back");
  // Kembali ke item yang sedang dibuka: entri menu yang di bawah layar
  // saat ini menggantikan tempatnya (replace), jadi tombol browser, MENU,
  // dan Escape sama-sama mendarat di item itu, tanpa menambah riwayat.
  const entry = menuReturnSlug || current || "profile";
  menuReturnSlug = entry;
  historyDepth = 0;
  window.history.replaceState(null, "", `#menu-${entry}`);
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

  // Modal tech menangani keyboard sendiri (Esc/Tab). Tanpa guard ini Escape
  // mengganti layar di belakang modal yang sedang mem-blok #app -> buntu.
  if (isTechDetailOpen()) return;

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

  // Kiri/kanan tidak dipakai untuk menggulir. Di layar menu tombol panah
  // dipakai untuk menyorot, jadi jangan dibajak ke handler swipe.
  if (
    (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
    current !== "menu"
  ) {
    const handler = arrowHandlers.get(current);
    if (handler) {
      event.preventDefault();
      if (event.key === "ArrowLeft") handler.prev();
      else handler.next();
      return;
    }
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
  window.__onScreenChanged = (next) => {
    if (next !== "menu") markMenuReturn(next);
  };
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
  if (initial !== "menu") menuReturnSlug = initial;
  updateChrome(initial);
  if (window.location.hash !== hashForScreen(initial)) {
    window.history.replaceState(null, "", hashForScreen(initial));
  }
  const enter = enterHandlers.get(initial);
  if (enter) enter();
}

/* ---------- Content rendered from data ---------- */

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
      desc.className = "org-desc";
      desc.textContent = org.desc;

      const label = document.createElement("p");
      label.className = "org-list-label";
      label.textContent = "TANGGUNG JAWAB";
      const list = document.createElement("ul");
      list.className = "org-duties";
      for (const duty of org.duties) {
        const item = document.createElement("li");
        item.textContent = duty;
        list.append(item);
      }

      const stats = document.createElement("dl");
      stats.className = "org-stats";
      for (const [value, name] of org.stats) {
        const row = document.createElement("div");
        row.className = "org-stat";
        const num = document.createElement("dt");
        num.textContent = value;
        const tag = document.createElement("dd");
        tag.textContent = name;
        row.append(num, tag);
        stats.append(row);
      }

      const contact = document.createElement("button");
      contact.type = "button";
      contact.className = "org-cta";
      contact.dataset.screen = "dokumenter";
      contact.textContent = "LIHAT DOKUMENTASI →";

      body.append(title, sub, desc, label, list, stats, contact);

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
initTech({ registerArrows, registerEnter });
initPosters();
initOrg();
initDocs({ registerArrows, registerEnter, openLightbox });
initProjects({ registerArrows, registerEnter });

initRouter();
initTour({ go });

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

  const deckEl = ghostEl.closest(".deck") || ghostSlot;
  let ghostSlow = false;
  let ghostTouchAlt = 0;

  // Ghost berada di atas konten (z-index) tapi pointer-events-nya none.
  // Hit-test di bawah ini yang memutuskan: kontrol seperti tombol/link/kartu
  // selalu menang, area kosong diteruskan ke ghost. Jadi ghost bisa diklik di
  // mana pun tanpa pernah memblokir tombol di belakangnya.
  const pointOnGhost = (x, y) => {
    const r = ghostEl.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const overControl = (x, y) => {
    const target = document.elementFromPoint(x, y);
    return !!(target && target.closest &&
      target.closest("button, a, input, select, textarea, label, [role='button'], [role='menuitem'], [tabindex]"));
  };

  function reactGhost() {
    if (ghostSlow) return;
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
  }

  window.addEventListener("pointerdown", (e) => {
    if (lightboxOpen) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (!pointOnGhost(e.clientX, e.clientY)) return;
    if (overControl(e.clientX, e.clientY)) return;
    ghostDrag = true; dragMoved = false;
    dragStartX = e.clientX; dragStartY = e.clientY;
    const cs = getComputedStyle(ghostEl);
    dragStartLeft = parseFloat(cs.left) || 0;
    dragStartTop = parseFloat(cs.top) || 0;
    ghostEl.style.transition = "none";
    ghostEl.style.left = dragStartLeft + "px";
    ghostEl.style.top = dragStartTop + "px";
    ghostEl.classList.add("ghost-dragging", "ghost-triggered");
    deckEl.classList.add("ghost-hover");
    angerStartTimer = setTimeout(() => {
      if (!ghostDrag) return;
      ghostEl.classList.add("ghost-angry");
      angerBlinkTimer = setInterval(() => {
        ghostEl.style.setProperty("--ghost", GHOST_PALETTE[Math.floor(Math.random() * GHOST_PALETTE.length)]);
      }, 140);
    }, 1500);
    e.preventDefault();
  }, { passive: false });

  window.addEventListener("pointermove", (e) => {
    if (!ghostDrag) {
      deckEl.classList.toggle("ghost-hover", pointOnGhost(e.clientX, e.clientY) && !overControl(e.clientX, e.clientY));
      return;
    }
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
    deckEl.classList.remove("ghost-hover");
    ghostEl.classList.remove("ghost-dragging", "facing-right", "ghost-angry");
    if (!ghostSlow) ghostEl.classList.remove("ghost-triggered");
    ghostEl.style.transition = "left 1.2s ease, top 1.2s ease, transform 0.25s ease";
    if (!dragMoved) reactGhost();
  };

  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("pointerleave", () => deckEl.classList.remove("ghost-hover"));

  // Wandering random
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let lastX = parseFloat(ghostEl.style.left) || 0;

    function wander() {
      if (ghostDrag) { setTimeout(wander, 400); return; }
      // Hemat: jangan menggerakkan ghost saat tab tidak terlihat.
      if (document.hidden) { setTimeout(wander, 1500); return; }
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
