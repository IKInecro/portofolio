#!/usr/bin/env python3
"""Build portfolio thumbnails and downmixed SFX.

Sources:
  assets/gallery_act/*.webp  -> assets/thumbs/*.webp   (340px wide, WebP q52)
  assets/*.webp              -> assets/posters/*.webp  (640px wide, WebP q58)
  marco-cake/asset/sound     -> assets/sound/*.wav     (mono 22050 Hz 16-bit)

Set MARCO_CAKE_SOUND to override the SFX source directory.
"""

from pathlib import Path
import os
import sys
import wave

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
THUMBS = ASSETS / "thumbs"
POSTERS = ASSETS / "posters"
SOUND = ASSETS / "sound"
SOUND_SOURCE = Path(
    os.environ.get("MARCO_CAKE_SOUND", "/home/jawaa/marco-cake/asset/sound")
)

THUMB_WIDTH = 340
THUMB_QUALITY = 52
POSTER_WIDTH = 640
POSTER_QUALITY = 58
PROJECT_SHOT_WIDTH = 960
PROJECT_SHOT_QUALITY = 62
PROJECT_SHOTS = ASSETS / "projects"
PROJECT_SHOT_SOURCE = ASSETS / "web"

SOUND_MAP = {
    "tombol keranjang.wav": "tombol-keranjang.wav",
    "batal.wav": "batal.wav",
    "pilih_pilih_rasaatautoping.wav": "pilih.wav",
    "mau ini.wav": "mau-ini.wav",
    "retrogame.wav": "retrogame.wav",
    "tambah kurang barang di keranjang.wav": "ganti-halaman.wav",
}

SFX_RATE = 22050


def resize_webp(src: Path, dest: Path, width: int, quality: int) -> None:
    with Image.open(src) as img:
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA")
        if img.width > width:
            height = round(img.height * width / img.width)
            img = img.resize((width, height), Image.LANCZOS)
        dest.parent.mkdir(parents=True, exist_ok=True)
        img.save(dest, "WEBP", quality=quality, method=6)


def build_images() -> None:
    docs = sorted(ASSETS.joinpath("gallery_act").glob("*.webp"), key=lambda p: int(p.stem))
    if len(docs) != 158:
        sys.exit(f"expected 158 source photos, found {len(docs)}")
    for src in docs:
        resize_webp(src, THUMBS / src.name, THUMB_WIDTH, THUMB_QUALITY)

    posters = sorted(
        p for p in ASSETS.glob("*.webp") if p.name != "profile.webp"
    )
    if len(posters) != 16:
        sys.exit(f"expected 16 posters, found {len(posters)}")
    for src in posters:
        resize_webp(src, POSTERS / src.name, POSTER_WIDTH, POSTER_QUALITY)

    print(f"images: {len(docs)} thumbs, {len(posters)} posters")


def build_project_shots() -> None:
    shots = sorted(PROJECT_SHOT_SOURCE.glob("*.png"))
    if len(shots) != 10:
        sys.exit(f"expected 10 project screenshots, found {len(shots)}")
    for src in shots:
        # "marcoflow-pages-dev(1).png" -> "marcoflow-pages-dev-1.webp"
        name = src.stem.replace("(", "-").replace(")", "") + ".webp"
        resize_webp(src, PROJECT_SHOTS / name, PROJECT_SHOT_WIDTH, PROJECT_SHOT_QUALITY)
    print(f"project shots: {len(shots)} files")


def build_sounds() -> None:
    import audioop

    SOUND.mkdir(parents=True, exist_ok=True)
    for source_name, dest_name in SOUND_MAP.items():
        src = SOUND_SOURCE / source_name
        if not src.exists():
            sys.exit(f"missing sfx source: {src}")
        with wave.open(str(src), "rb") as w:
            channels = w.getnchannels()
            width = w.getsampwidth()
            rate = w.getframerate()
            frames = w.readframes(w.getnframes())
        if channels == 2:
            frames = audioop.tomono(frames, width, 0.5, 0.5)
            channels = 1
        if rate != SFX_RATE:
            frames, _ = audioop.ratecv(frames, width, channels, rate, SFX_RATE, None)
            rate = SFX_RATE
        with wave.open(str(SOUND / dest_name), "wb") as out:
            out.setnchannels(channels)
            out.setsampwidth(width)
            out.setframerate(rate)
            out.writeframes(frames)
    print(f"sounds: {len(SOUND_MAP)} files")


def main() -> None:
    build_images()
    build_project_shots()
    build_sounds()


if __name__ == "__main__":
    main()
