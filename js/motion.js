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

  const jobs = [out?.finished, enter?.finished]
    .filter(Boolean)
    .map((job) => job.catch(() => {}));
  if (jobs.length) await Promise.all(jobs);

  out?.cancel();
  enter?.cancel();
}

export function staggerIn(container, selector, limit = NAV_LIMIT) {
  if (!container || !motionAllowed()) return;
  const items = [...container.querySelectorAll(selector)];
  items.slice(0, limit).forEach((element, index) => {
    animate(
      element,
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      {
        duration: 220,
        delay: staggerIndex(index, limit) * NAV_STAGGER_STEP,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "backwards",
      },
    );
  });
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
  try {
    await out?.finished;
  } catch {}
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
  try {
    await enter?.finished;
  } catch {}
  enter?.cancel();
}

export function pulse(element) {
  if (!element) return;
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
