const NAV_STAGGER_STEP = 35;
const NAV_LIMIT = 8;

let navLocked = false;

export function screenMotion(direction) {
  return direction === "back"
    ? { enterX: -28, exitX: 18 }
    : { enterX: 28, exitX: -18 };
}

export function staggerIndex(index, limit = NAV_LIMIT) {
  const max = Math.max(0, limit - 1);
  return Math.min(Math.max(0, index), max);
}

export function motionAllowed() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function lockNav() {
  navLocked = true;
}

export function unlockNav() {
  navLocked = false;
}

export function isNavLocked() {
  return navLocked;
}

function animate(element, frames, options) {
  if (!element || typeof element.animate !== "function") return null;
  try {
    return element.animate(frames, options);
  } catch {
    return null;
  }
}

function settle(animation, limit = 500) {
  if (!animation) return Promise.resolve();
  // Batas tunggu ~durasi animasi + margin kecil. Animasi tetap jalan penuh
  // (fill: both); setelah waktunya frame terakhir = posisi akhir, jadi
  // dianggap selesai walau rAF tersendat. Tanpa ini navigasi bisa terkunci
  // 500ms+ saat raster berat, dan itulah yang terasa sebagai "lag".
  const dur = animation.effect?.getTiming?.().duration;
  const ms = typeof dur === "number" && Number.isFinite(dur) ? Math.min(limit, dur + 80) : limit;
  return Promise.race([
    animation.finished.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
}

export async function transitionScreen(prevEl, nextEl, direction = "forward") {
  if (!motionAllowed()) return;
  const { enterX, exitX } = screenMotion(direction);
  const options = {
    duration: 300,
    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    fill: "both",
  };

  const out = animate(
    prevEl,
    [
      { opacity: 1, transform: "translateX(0)" },
      { opacity: 0, transform: `translateX(${exitX}px)` },
    ],
    options,
  );
  const enter = animate(
    nextEl,
    [
      { opacity: 0, transform: `translateX(${enterX}px)` },
      { opacity: 1, transform: "translateX(0)" },
    ],
    options,
  );

  await Promise.all([settle(out), settle(enter)]);

  out?.cancel();
  enter?.cancel();
}

export function staggerIn(container, selector, limit = NAV_LIMIT) {
  if (!container || !motionAllowed()) return;
  const items = [...container.querySelectorAll(selector)];
  if (!items.length) return;
  const step = staggerIndex(1, limit) * NAV_STAGGER_STEP;

  // Satu animasi untuk container, bukan satu per elemen: 24 elemen beranimasi
  // bersamaan membuat sekitar 70% frame hilang di HP.
  animate(
    container,
    [
      { opacity: 0, transform: "translateY(10px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    {
      duration: 220 + step,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      fill: "backwards",
    },
  );
}

export async function swapPanel(element, update, { x = 0, y = 8 } = {}) {
  if (!motionAllowed() || !element || typeof element.animate !== "function") {
    update?.();
    return;
  }

  const out = animate(
    element,
    [
      { opacity: 1, transform: "translate(0, 0)" },
      { opacity: 0, transform: `translate(${x / 2}px, ${y / 2}px)` },
    ],
    { duration: 120, easing: "ease-in", fill: "both" },
  );
  await settle(out, 300);
  out?.cancel();

  update?.();

  const enter = animate(
    element,
    [
      { opacity: 0, transform: `translate(${x / 2}px, ${y / 2}px)` },
      { opacity: 1, transform: "translate(0, 0)" },
    ],
    {
      duration: 220,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      fill: "both",
    },
  );
  await settle(enter, 400);
  enter?.cancel();
}

export function pulse(element) {
  if (!element || !motionAllowed()) return;
  animate(
    element,
    [
      { transform: "scale(1)" },
      { transform: "scale(0.96)" },
      { transform: "scale(1)" },
    ],
    { duration: 140, easing: "ease-out" },
  );
}

export async function flipFrom(fromEl, toEl) {
  if (!fromEl || !toEl || !motionAllowed()) return;
  if (typeof fromEl.getBoundingClientRect !== "function") return;
  if (typeof toEl.animate !== "function") return;

  const from = fromEl.getBoundingClientRect();
  const to = toEl.getBoundingClientRect();
  if (!from.width || !to.width || !to.height) return;

  const scaleX = from.width / to.width;
  const scaleY = from.height / to.height;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);

  const out = animate(
    toEl,
    [
      {
        opacity: 0.25,
        transform: `translate(${dx}px, ${dy}px) scale(${scaleX}, ${scaleY})`,
      },
      { opacity: 1, transform: "translate(0, 0) scale(1, 1)" },
    ],
    { duration: 280, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" },
  );
  await settle(out, 500);
  out?.cancel();
}
