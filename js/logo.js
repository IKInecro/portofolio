// Kanvas huruf jatuh di belakang judul menu. Fisika ringan: gravitasi konstan,
// huruf memantul lantai, pointer memberi dorongan. Berhenti saat tab tersembunyi
// atau saat prefers-reduced-motion.
const LETTERS = ["I", "K", "I", "M", "A", "R", "C", "O", "<", "/", ">", "0", "1", "•"];
const MAX_LETTERS = 24;
const GRAVITY = 0.12;
const BOUNCE = 0.55;
const FRICTION = 0.985;
const INK = "#111111";
const ACCENTS = ["#FACC15", "#FF4D8D", "#0038FF", "#22C55E", "#FF5500"];

const PREVIEWS = {
  menu: ["ROOT", "Menu utama", "Pilih salah satu layar."],
  profile: ["PLAYER 01", "PROFILE", "Bio, keahlian, dan sosial."],
  porto: ["CABINET", "PORTO DESIGN", "16 poster desain, carousel dan lightbox."],
  tech: ["INVENTORY", "TECH STACK", "18 ikon, detail tiap alat, dan quest project."],
  arcade: ["CABINET BARU", "ARCADE PROYEK", "5 situs web yang sudah live."],
  org: ["GUILD LOG", "ORGANIZATION", "4 organisasi dan peran yang dijalani."],
  dokumenter: ["ARSIP FOTO", "DOKUMENTER", "158 dokumentasi kegiatan."],
};

export function previewFor(screenId) {
  return PREVIEWS[screenId] || PREVIEWS.menu;
}

function reducedMotion() {
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function shuffleLetters(count = MAX_LETTERS, seed = 7) {
  let state = seed >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return Array.from({ length: Math.min(count, MAX_LETTERS) }, (_, index) => {
    const glyph = LETTERS[Math.floor(next() * LETTERS.length)];
    return {
      glyph,
      x: next(),
      y: next(),
      size: 0.6 + next() * 0.8,
      accent: index % 5,
    };
  });
}

export function initLogoField() {
  const canvas = document.getElementById("logoField");
  if (!canvas || typeof canvas.getContext !== "function") return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const seeds = shuffleLetters();
  let width = 0;
  let height = 0;
  let dpr = 1;
  let frame = 0;
  const particles = seeds.map((seed) => ({ ...seed, vx: 0, vy: 0, r: 14 }));

  function measure() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function layOutStatic() {
    ctx.clearRect(0, 0, width, height);
    const columns = 6;
    particles.forEach((p, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      drawGlyph(p.glyph, (col + 0.5) * (width / columns), (row + 1) * (height / (Math.ceil(particles.length / columns) + 1)), 26, 0.12);
    });
  }

  function drawGlyph(glyph, x, y, size, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    ctx.font = `800 ${size}px Oswald, "Arial Narrow", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, x, y);
    ctx.restore();
  }

  function placeInitial() {
    particles.forEach((p, index) => {
      const col = index % 6;
      const row = Math.floor(index / 6);
      p.r = 10 + p.size * 10;
      p.x = (col + 0.5) * (width / 6);
      p.y = (row + 0.5) * (height / (Math.ceil(particles.length / 6) + 1));
    });
  }

  function step() {
    for (const p of particles) {
      p.vy += GRAVITY;
      p.vx *= FRICTION;
      p.vy *= FRICTION;
      p.x += p.vx;
      p.y += p.vy;
      if (p.y > height - p.r) {
        p.y = height - p.r;
        p.vy *= -BOUNCE;
      }
      if (p.x < p.r) {
        p.x = p.r;
        p.vx *= -BOUNCE;
      } else if (p.x > width - p.r) {
        p.x = width - p.r;
        p.vx *= -BOUNCE;
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      drawGlyph(p.glyph, p.x, p.y, 10 + p.size * 12, 0.16);
    }
  }

  function loop() {
    step();
    render();
    frame = requestAnimationFrame(loop);
  }

  function start() {
    if (frame || reducedMotion()) return;
    frame = requestAnimationFrame(loop);
  }

  function stop() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function push(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = document.querySelector("#screen-menu").contains(canvas) ? clientY - rect.top : clientY;
    for (const p of particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 140) continue;
      const force = (140 - dist) / 140;
      p.vx += (dx / dist) * force * 6;
      p.vy -= force * 4;
    }
  }

  measure();
  placeInitial();
  layOutStatic();

  window.addEventListener("resize", () => {
    measure();
    if (reducedMotion()) layOutStatic();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  canvas.addEventListener("pointermove", (event) => push(event.clientX, event.clientY), { passive: true });
  canvas.addEventListener("pointerdown", (event) => push(event.clientX, event.clientY), { passive: true });

  start();
}

export function initMenuPreview() {
  const list = document.getElementById("menuList");
  const preview = document.getElementById("menuPreview");
  if (!list || !preview) return;

  const render = (screenId) => {
    const [kicker, title, line] = previewFor(screenId);
    preview.querySelector(".preview-kicker").textContent = kicker;
    preview.querySelector(".preview-title").textContent = title;
    preview.querySelector(".preview-line").textContent = line;
  };

  list.addEventListener("mouseover", (event) => {
    const row = event.target.closest("[data-screen]");
    if (row) render(row.dataset.screen);
  });
  list.addEventListener("focusin", (event) => {
    const row = event.target.closest("[data-screen]");
    if (row) render(row.dataset.screen);
  });

  render("profile");
}
