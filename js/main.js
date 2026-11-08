import { CRITICAL_ASSETS, DOCS, POSTERS, SOUNDS } from "./data.js";
import { buildManifest, progressPercent } from "./core.js";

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
  window.addEventListener("keydown", unlockAudio, { once: true });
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
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (countEl) countEl.textContent = `${done} / ${total}`;
  }

  const fallbackTimer = setTimeout(() => {
    if (!gateOpen && continueBtn) continueBtn.hidden = false;
  }, 20000);

  if (continueBtn) {
    continueBtn.addEventListener("click", () => {
      playSfx("select");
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

initAudio();

initPreloader().then(() => {
  const loader = document.getElementById("loader");
  if (!loader) return;
  loader.classList.add("is-done");
  setTimeout(() => {
    loader.hidden = true;
  }, 320);
});
