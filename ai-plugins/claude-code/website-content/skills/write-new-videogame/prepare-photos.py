# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10"]
# ///
"""Prepare original collection photos in a new gallery, leaving inputs untouched."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps


def convert(source: Path, target: Path) -> None:
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original).convert("RGBA")
        image.thumbnail((2048, 2048), Image.Resampling.LANCZOS)
        clean = Image.new("RGB", image.size, "white")
        clean.paste(image, mask=image.getchannel("A"))
        clean.save(target, "JPEG", quality=88, optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--entry", type=Path, required=True)
    parser.add_argument("--kind", choices=["console", "game"], required=True)
    parser.add_argument("--cover", type=Path)
    parser.add_argument("--logo", type=Path)
    parser.add_argument("photos", type=Path, nargs="+")
    args = parser.parse_args()
    game = args.kind == "game"
    if game and (not args.cover or args.logo):
        parser.error("A game requires --cover and no logo")
    if not game and (args.cover or not args.logo):
        parser.error("A console requires --logo and no cover")
    folder = "media" if game else "gallery"
    jobs = [(photo, Path(folder, f"{i}.jpeg")) for i, photo in enumerate(args.photos, 1)]
    jobs.append((args.cover or args.logo, Path("cover.jpg" if game else "logo.jpg")))
    if len({source.resolve() for source, _ in jobs}) != len(jobs):
        parser.error("Use distinct photos and artwork")
    target = args.entry / "media"
    if target.exists() or target.is_symlink():
        parser.error("Media already exists. Review it before adding files.")
    args.entry.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.entry) as temporary:
        stage = Path(temporary, "media")
        (stage / folder).mkdir(parents=True)
        for source, relative in jobs:
            convert(source, stage / relative)
        stage.rename(target)
    for _, relative in jobs:
        print(target / relative)


if __name__ == "__main__":
    main()
