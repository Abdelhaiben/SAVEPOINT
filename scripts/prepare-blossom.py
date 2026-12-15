"""Prepare the curated Blossom Harbor sprites. Run with Pillow and the map pack path."""

import argparse
import json
from collections import deque
from pathlib import Path

from PIL import Image

# Width at native world scale. Keep a fixed feet anchor at the bottom center.
WIDTHS = {
    "cottage-red": 62, "cottage-blue": 62, "large-house": 62, "market-stall": 29,
    "pink-blossom": 49, "green-tree": 42, "pine-large": 32, "willow": 36,
    "wood-bridge-arch": 65, "wood-dock": 44, "wood-fence": 23,
    "crop-growing": 27, "crop-ripe": 27, "planter": 15,
    "white-flowers": 15, "pink-flowers": 16, "purple-flowers": 14, "flower-bush": 23,
    "mossy-rock": 20, "reeds": 12, "lamp": 9, "bench": 21,
    "tent": 33, "campfire": 16, "ruin-arch": 42, "fountain": 26,
    "save-shrine": 32,
}

def clean_sprite(image):
    width, height = image.size
    candidates = {(x, y) for y in range(height) for x in range(width)
                  if image.getpixel((x, y))[3] >= 128}
    groups = []
    while candidates:
        root = candidates.pop()
        component = {root}
        queue = deque([root])
        while queue:
            x, y = queue.popleft()
            for step_y in [-1, 0, 1]:
                for step_x in [-1, 0, 1]:
                    point = (x + step_x, y + step_y)
                    if point in candidates:
                        candidates.remove(point)
                        component.add(point)
                        queue.append(point)
        groups.append(component)
    main = max(groups, key=len)
    left, top, right, bottom = bounds(main)
    clean = Image.new("RGBA", image.size)
    for group in groups:
        if group is not main and (len(group) < 8 or not all(
                left - 2 <= x <= right + 2 and top - 3 <= y <= bottom + 2 for x, y in group)):
            continue
        for point in group:
            clean.putpixel(point, (*image.getpixel(point)[:3], 255))
    return clean.crop(clean.getbbox())

def bounds(points):
    return (min(x for x, _ in points), min(y for _, y in points),
            max(x for x, _ in points), max(y for _, y in points))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path)
    opts = parser.parse_args()
    entries = {entry["name"]: entry for entry in json.loads(
        (opts.pack / "manifest.json").read_text(encoding="utf-8-sig"))}
    output = Path(__file__).resolve().parents[1] / "public/art/blossom"
    output.mkdir(exist_ok=True)
    for name, width in WIDTHS.items():
        source = opts.pack / entries[name]["file"]
        image = Image.open(source).convert("RGBA")
        # The catalog divider touches the tree crown and the blue cottage's smoke.
        if name in ("green-tree", "cottage-blue"):
            image = image.crop((0, 1, image.width, image.height))
        sprite = clean_sprite(image)
        sprite.resize((width, round(sprite.height * width / sprite.width)),
                      Image.Resampling.NEAREST).save(output / f"{name}.png", optimize=True)

if __name__ == "__main__":
    main()

