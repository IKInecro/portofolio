// Autoplay tour: keliling semua layar lalu balik ke menu. Berhenti pada
// interaksi pertama user (pointer atau keyboard).
const ORDER = ["menu", "profile", "porto", "tech", "arcade", "org", "dokumenter"];
const STEP_MS = 3600;
const REDUCED_STEP_MS = 1200;

let timer = 0;
let touring = false;
let index = 0;
let goFn = null;

function reducedMotion() {
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isTouring() {
  return touring;
}

function syncToggle() {
  const button = document.getElementById("tourToggle");
  if (!button) return;
  button.textContent = touring ? "STOP" : "TOUR";
  button.setAttribute("aria-pressed", String(touring));
  document.body.classList.toggle("is-touring", touring);
}

function schedule() {
  if (timer) window.clearTimeout(timer);
  const delay = reducedMotion() ? REDUCED_STEP_MS : STEP_MS;
  timer = window.setTimeout(() => {
    if (!touring) return;
    index += 1;
    const next = ORDER[index % ORDER.length];
    if (goFn) goFn(next);
    schedule();
  }, delay);
}

export function stopTour() {
  if (!touring) return;
  touring = false;
  if (timer) window.clearTimeout(timer);
  timer = 0;
  syncToggle();
}

export function startTour() {
  if (touring) return;
  touring = true;
  index = 0;
  syncToggle();
  if (goFn) goFn(ORDER[0]);
  schedule();
}

export function initTour({ go }) {
  goFn = typeof go === "function" ? go : null;
  const button = document.getElementById("tourToggle");
  if (button) {
    button.addEventListener("click", () => {
      if (touring) stopTour();
      else startTour();
    });
  }
  window.addEventListener("pointerdown", (event) => {
    if (event.target && event.target.closest && event.target.closest("#tourToggle")) return;
    stopTour();
  }, { passive: true });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key.startsWith("Arrow") || event.key === "Escape") {
      stopTour();
    }
  });
  syncToggle();
}
