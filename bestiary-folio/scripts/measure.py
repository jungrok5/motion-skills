import argparse
import math
import sys
from pathlib import Path

try:
    from PIL import Image, ImageChops
except ImportError:
    sys.exit("This optional check needs Pillow. Install it with python3 -m pip install Pillow.")


def measure(path):
    with Image.open(path) as source:
        image = source.convert("RGBA")
    red, green, blue, alpha = image.split()
    light = image.convert("L")
    high = ImageChops.lighter(red, ImageChops.lighter(green, blue))
    low = ImageChops.darker(red, ImageChops.darker(green, blue))
    chroma = ImageChops.subtract(high, low)
    width, height = image.size
    stride = max(1, math.ceil(math.sqrt(width * height / 400000)))
    luma, span, opacity = light.load(), chroma.load(), alpha.load()
    count = paper = ink = accent = grain = pairs = 0
    for y in range(0, height, stride):
        for x in range(0, width, stride):
            if opacity[x, y] < 250:
                continue
            count += 1
            value = luma[x, y]
            ink += value <= 76
            accent += span[x, y] >= 80 and value > 35
            if value >= 190 and span[x, y] <= 62:
                paper += 1
                if x and opacity[x - 1, y] >= 250 and luma[x - 1, y] >= 190 and span[x - 1, y] <= 62:
                    grain += abs(value - luma[x - 1, y])
                    pairs += 1
    if count == 0:
        raise ValueError("No opaque samples. Capture the entire playfield.")
    return 100 * paper / count, 100 * ink / count, 100 * accent / count, grain / pairs if pairs else None


def main():
    parser = argparse.ArgumentParser(description="Compare Rune frames at their native resolution.")
    parser.add_argument("frames", type=Path, nargs="+")
    args = parser.parse_args()
    print(" Paper     Ink   Chroma    Grain   Frame")
    for path in args.frames:
        try:
            paper, ink, accent, grain = measure(path)
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            parser.error(f"{path}: {error}")
        tooth = "n/a" if grain is None else f"{grain:.2f}"
        print(f"{paper:5.1f}%  {ink:5.1f}%  {accent:5.1f}%  {tooth:>7}   {path.name}")


if __name__ == "__main__":
    main()
