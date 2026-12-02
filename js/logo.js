// Preview kartu menu: judul + baris info per layar.
const PREVIEWS = {
  menu: ["ROOT", "Menu utama", "Pilih salah satu layar."],
  profile: ["PLAYER 01", "PROFILE", "Bio, keahlian, dan sosial."],
  porto: ["CABINET", "PORTO DESIGN", "16 poster desain, carousel dan lightbox."],
  tech: ["INVENTORY", "TECH STACK", "18 ikon, detail tiap alat, dan quest project."],
  arcade: ["CABINET BARU", "ARCADE PROYEK", "5 situs web yang sudah live."],
  dokumenter: ["ARSIP FOTO", "DOKUMENTER", "158 dokumentasi kegiatan."],
};

export function previewFor(screenId) {
  return PREVIEWS[screenId] || PREVIEWS.menu;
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
