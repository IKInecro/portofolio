import { SOUNDS } from "./data.js";

const SFX_KEY = "sfx";
const SFX_VOLUME = 0.5;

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
