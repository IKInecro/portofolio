import { DOCS } from "./data.js";
import { clampPage, docsPerPage, formatCounter, pageCount, paginate, wrapIndex } from "./core.js";
import { playSfx } from "./audio.js";
import { swapPanel, staggerIn } from "./motion.js";

let docsPage = 0;
let observer = null;

function currentPage() {
  return docsPage;
}

function docsLightboxItems() {
  return DOCS.map((doc) => ({ src: doc.src, title: `Foto ${doc.id}` }));
}

function thumbObserver() {
  if (observer || typeof IntersectionObserver !== "function") return observer;
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const image = entry.target;
        const src = image.dataset.src;
        if (src && !image.src) image.src = src;
        observer.unobserve(image);
      }
    },
    { rootMargin: "200px 0px" },
  );
  return observer;
}

export function renderDocs() {
  const grid = document.getElementById("docsGrid");
  if (!grid) return;
  const perPage = docsPerPage(window.innerWidth);
  const totalPages = pageCount(DOCS.length, perPage);
  docsPage = clampPage(docsPage, DOCS.length, perPage);
  const visible = paginate(DOCS, docsPage, perPage);

  const watch = thumbObserver();
  grid.replaceChildren(
    ...visible.map((doc) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "doc-thumb";
      button.dataset.index = String(doc.id - 1);
      button.dataset.no = String(doc.id).padStart(3, "0");
      button.setAttribute("aria-label", `Buka foto ${doc.id}`);
      const image = document.createElement("img");
      image.alt = `Dokumenter ${doc.id}`;
      image.decoding = "async";
      image.dataset.src = doc.thumb;
      if (watch) watch.observe(image);
      else image.src = doc.thumb;
      button.appendChild(image);
      return button;
    }),
  );

  grid.dataset.page = String(docsPage);
  const counter = document.getElementById("docsCounter");
  if (counter) counter.textContent = formatCounter(docsPage, totalPages);
  staggerIn(grid, ".doc-thumb", 8);
}

export function initDocs(ctx = {}) {
  const grid = document.getElementById("docsGrid");
  if (!grid) return;

  grid.addEventListener("click", (event) => {
    const button = event.target.closest(".doc-thumb");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index)) return;
    const open = ctx.openLightbox;
    if (typeof open === "function") open(docsLightboxItems(), index, button);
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

  if (ctx.registerArrows) {
    ctx.registerArrows("dokumenter", {
      prev() {
        stepPage(-1);
      },
      next() {
        stepPage(1);
      },
    });
  }
  if (ctx.registerEnter) ctx.registerEnter("dokumenter", renderDocs);
}

export { currentPage };
