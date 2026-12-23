"""The aerial beside the map, square by square, for the audit.

  node scripts/atlas-audit.mjs --out .local/audit/map          the map's pictures, 400 m to a square
  python scripts/scene/pair.py .local/audit/map .local/audit/pairs [square ...]
  python scripts/scene/pair.py --view x z zoom bearing tilt picture.jpg out.jpg

The first form cuts each top-down picture into four quarters of 200 m, and lays each beside the
County's aerial of the same ground at the same scale: aerial on the left, map on the right, with
the scene's metres along the edges so that a reader can say where a thing is. The second lays an
angled picture beside the aerial of the ground it shows, bent to the same view: right for the
ground, and roofs and trees lie flat in it.

The pictures are for looking at. They hold the County's photograph, so they stay out of Git.
"""
import math
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402

SIDE = 400
HALF = 1270  # two of these and a gap make 2,560 px, under the widest a reader is shown whole


def ruled(img, x0, z0, metres):
    """Ticks and figures every 50 m along the top and the left edge, in the scene's own metres."""
    pen = ImageDraw.Draw(img)
    px = img.width / metres
    for k in range(0, metres + 1, 50):
        at = k * px
        pen.line([(at, 0), (at, 10)], fill='white', width=3)
        pen.line([(0, at), (10, at)], fill='white', width=3)
        pen.text((at + 4, 10), str(int(x0 + k)), fill='white', stroke_width=2, stroke_fill='black')
        if k:
            pen.text((14, at - 6), str(int(z0 + k)), fill='white', stroke_width=2, stroke_fill='black')
    return img


def beside(left, right, out):
    both = Image.new('RGB', (left.width + right.width + 20, max(left.height, right.height)), 'white')
    both.paste(left, (0, 0))
    both.paste(right, (left.width + 20, 0))
    both.save(out, quality=88)


def quarters(folder, out, only):
    for file in sorted(folder.glob('*-top.jpg')):
        i, j = map(int, re.match(r'(-?\d+)_(-?\d+)-top', file.name).groups())
        if only and f'{i}:{j}' not in only:
            continue
        render = Image.open(file).convert('RGB')
        half = render.width // 2
        for b, down in enumerate('ns'):
            for a, along in enumerate('we'):
                x0, z0 = (i + a / 2) * SIDE, (j + b / 2) * SIDE
                photo = Image.fromarray(aerial.load(x0, z0, x0 + SIDE / 2, z0 + SIDE / 2)).resize((HALF, HALF), Image.LANCZOS)
                drawn = render.crop((a * half, b * half, (a + 1) * half, (b + 1) * half)).resize((HALF, HALF), Image.LANCZOS)
                beside(ruled(photo, x0, z0, SIDE // 2), ruled(drawn, x0, z0, SIDE // 2), out / f'{i}_{j}-{down}{along}.jpg')
        print(f'{i}:{j}', flush=True)


def bent(x, z, zoom, bearing, tilt, width, height):
    """The aerial seen as the map's camera sees level ground: `zoom` 1 shows 2,400 m top to bottom."""
    across, up = np.meshgrid((np.arange(width) + 0.5 - width / 2) * 2400 / zoom / height, (height / 2 - np.arange(height) - 0.5) * 2400 / zoom / height)
    away = up / math.cos(math.radians(tilt))
    turn = math.radians(bearing)
    east = x + across * math.cos(turn) + away * math.sin(turn)
    south = z + across * math.sin(turn) - away * math.cos(turn)
    x0, z0 = math.floor(east.min()) - 1, math.floor(south.min()) - 1
    photo = aerial.load(x0, z0, math.ceil(east.max()) + 1, math.ceil(south.max()) + 1)
    px = photo.shape[1] / (math.ceil(east.max()) + 1 - x0)
    col = np.clip(((east - x0) * px).astype(int), 0, photo.shape[1] - 1)
    row = np.clip(((south - z0) * px).astype(int), 0, photo.shape[0] - 1)
    return Image.fromarray(photo[row, col])


def main():
    if sys.argv[1] == '--view':
        x, z, zoom, bearing, tilt = map(float, sys.argv[2:7])
        render = Image.open(sys.argv[7]).convert('RGB')
        if render.width > HALF:
            render = render.resize((HALF, round(render.height * HALF / render.width)), Image.LANCZOS)
        beside(bent(x, z, zoom, bearing, tilt, *render.size), render, sys.argv[8])
        return
    folder, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    quarters(folder, out, set(sys.argv[3:]))


if __name__ == '__main__':
    main()
