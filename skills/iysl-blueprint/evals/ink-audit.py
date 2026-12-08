"""Compare matching slide previews. Requires Pillow. Percentages are descriptive."""
import argparse
import csv
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageOps


def pages(folder):
    found = {}
    for file in folder.glob("page-*.png"):
        match = re.fullmatch(r"page-(\d+)\.png", file.name)
        if match:
            index = int(match[1])
            if index in found:
                raise ValueError(f"Duplicate page {index} in {folder}")
            found[index] = file
    if not found or set(found) != set(range(1, max(found) + 1)):
        raise ValueError(f"Expected consecutive page-N.png files in {folder}")
    return found


def coverage(image):
    red, green, blue = image.split()
    high = ImageChops.lighter(blue, ImageChops.lighter(red, green))
    low = ImageChops.darker(blue, ImageChops.darker(red, green))
    spread = ImageChops.subtract(high, low)
    blue_lead = ImageChops.subtract(blue, ImageChops.lighter(red, green))
    size = image.width * image.height
    return [round(100 * sum(band.histogram()[16:]) / size, 3) for band in (spread, blue_lead)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--gray-dir", type=Path, help="save grayscale copies of the new pages")
    args = parser.parse_args()
    before, after = pages(args.before), pages(args.after)
    if before.keys() != after.keys():
        parser.error("Compare two renders of the same pages in the same order")
    if args.gray_dir:
        if args.gray_dir.resolve() in (args.before.resolve(), args.after.resolve()):
            parser.error("Grayscale output needs a separate directory")
        args.gray_dir.mkdir(parents=True, exist_ok=True)
    writer = csv.writer(sys.stdout)
    writer.writerow(["page", "before_color_pct", "before_blue_pct", "after_color_pct", "after_blue_pct"])
    for i in sorted(before):
        with Image.open(before[i]) as old, Image.open(after[i]) as new:
            if old.size != new.size:
                parser.error(f"Page {i} has mismatched dimensions")
            writer.writerow([i, *coverage(old.convert("RGB")), *coverage(new.convert("RGB"))])
            if args.gray_dir:
                ImageOps.grayscale(new).save(args.gray_dir / after[i].name)


if __name__ == "__main__":
    main()
