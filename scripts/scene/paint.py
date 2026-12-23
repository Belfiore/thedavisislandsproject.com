"""The paint on the streets: center lines, lane and buffer lines, hatching, crosswalks and stop bars.

  python scripts/scene/paint.py            read it all, write data/scene/paint-2026.json
  python scripts/scene/paint.py look x0 z0 x1 z1 out.jpg    draw what is read over the photograph

Paint is the thin bright (or yellow) thing on the asphalt of the County's photograph, 8 cm a pixel,
November 2022 to January 2023. Within the measured carriageways (grounds.py streets) whatever is
brighter than the asphalt a hand to either side of it is kept, thinned to its middle line and cut
into straight strokes, each with its own width. Cars are masked out by their bulk. Nothing is
filled in: a line hidden under a tree or a parked car is a gap here.
"""
import json
import math
import pickle
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage as nd
from shapely import contains_xy, prepare
from shapely.geometry import LineString, box
from skimage.morphology import skeletonize

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import common as C  # noqa: E402

ROAD = Path('.local/grounds/read/streets.pkl')
SIDE, PAD = 80, 4


def disc(r):
    n = int(math.ceil(r))
    y, x = np.mgrid[-n:n + 1, -n:n + 1]
    return (x * x + y * y <= r * r).astype(np.uint8)


def masks(rgb, px):
    """White paint and yellow paint as masks. `px` is the pixels in a metre."""
    f = cv2.GaussianBlur(rgb, (0, 0), 0.7).astype(np.float32)
    light = f.mean(2)
    kernel = disc(0.42 * px)
    asphalt = cv2.morphologyEx(light, cv2.MORPH_OPEN, kernel)
    asphalt = cv2.GaussianBlur(asphalt, (0, 0), 0.25 * px)
    rise = (light - asphalt) / np.maximum(asphalt, 28)
    # Yellow stands out by its hue even where it is worn: red and green well over blue.
    hue = np.minimum(f[..., 0], f[..., 1]) - f[..., 2]
    base = cv2.morphologyEx(hue, cv2.MORPH_OPEN, kernel)
    yellow = (hue - base > 0.16 * np.maximum(light, 40)) & (rise > 0.06)
    white = (rise > 0.17) & (light - asphalt > 13) & ~nd.binary_dilation(yellow, iterations=2)
    # A car: a bright or a dark thing as broad as no line is.
    broad = cv2.morphologyEx(light, cv2.MORPH_CLOSE, disc(0.3 * px))
    calm = cv2.medianBlur(np.clip(light, 0, 255).astype(np.uint8), 2 * int(2.6 * px) // 2 * 2 + 1).astype(np.float32)
    bulk = cv2.morphologyEx(((broad > calm * 1.32) | (light < calm * 0.42)).astype(np.uint8), cv2.MORPH_OPEN, disc(0.5 * px))
    car = cv2.dilate(bulk, disc(0.55 * px)) > 0
    return white & ~car, yellow & ~car


def strokes(mask, px, least):
    """The mask thinned to lines and cut where they bend or cross: [(points in pixels, width in metres)]."""
    labels, n = nd.label(mask, np.ones((3, 3)))
    size = np.bincount(labels.ravel())
    mask = (size[labels] >= 0.07 * px * px) & mask
    wide = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
    thin = skeletonize(mask)
    # A pixel with three or more neighbors is a crossing: taken out, the branches come apart.
    around = nd.convolve(thin.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - 1
    knots = thin & (around >= 3)
    branch, m = nd.label(thin & ~nd.binary_dilation(knots, np.ones((3, 3))), np.ones((3, 3)))
    found = []
    for k, at in enumerate(nd.find_objects(branch), 1):
        rows, cols = np.nonzero(branch[at] == k)
        if len(rows) < least * px * 0.6:
            continue
        rows, cols = rows + at[0].start, cols + at[1].start
        # Along the branch from one of its ends.
        p = np.column_stack([cols, rows]).astype(float)
        end = p[np.argmax(((p - p.mean(0)) ** 2).sum(1))]
        order, left = [int(np.argmin(((p - end) ** 2).sum(1)))], np.ones(len(p), bool)
        left[order[0]] = False
        while left.any():
            d = ((p - p[order[-1]]) ** 2).sum(1)
            d[~left] = 1e9
            j = int(np.argmin(d))
            if d[j] > 9:
                break
            order.append(j)
            left[j] = False
        line = LineString(p[order]) if len(order) > 1 else None
        if line is None or line.length < least * px:
            continue
        half = float(np.median(wide[rows, cols]))
        found.append((np.array(line.simplify(0.07 * px).coords), max(0.08, 2 * (half - 0.35) / px)))
    return found


def square(at):
    x0, z0 = at
    road = pickle.loads(ROAD.read_bytes())['road']
    part = road.intersection(box(x0 - PAD, z0 - PAD, x0 + SIDE + PAD, z0 + SIDE + PAD))
    if part.area < 20:
        return []
    rgb = np.asarray(aerial.load(x0 - PAD, z0 - PAD, x0 + SIDE + PAD, z0 + SIDE + PAD))[..., :3]
    px = rgb.shape[1] / (SIDE + 2 * PAD)
    zs, xs = (np.arange(rgb.shape[0]) + 0.5) / px + z0 - PAD, (np.arange(rgb.shape[1]) + 0.5) / px + x0 - PAD
    ground = part.buffer(-0.12)
    prepare(ground)
    on = contains_xy(ground, *np.meshgrid(xs, zs))
    out = []
    for color, mask in zip(('white', 'yellow'), masks(rgb, px)):
        for p, width in strokes(mask & on, px, 0.75 if color == 'white' else 1.0):
            q = p / px + [x0 - PAD, z0 - PAD]
            mx, mz = q.mean(0)
            # Each stroke belongs to the square its middle is in, so that none is read twice.
            if not (x0 <= mx < x0 + SIDE and z0 <= mz < z0 + SIDE) or width > 0.75:
                continue
            for a, b in zip(q[:-1], q[1:]):
                if np.hypot(*(b - a)) >= 0.35:
                    out.append((np.vstack([a, b]), round(width, 2), color))
    return out


def joined(marks, reach=0.5, turn=6):
    """Strokes that run on from one another are one: across the squares, and where a skeleton was cut."""
    marks = [list(m) for m in marks]
    changed = True
    while changed:
        changed = False
        ends = {}
        for i, (p, _, _) in enumerate(marks):
            for e in (p[0], p[-1]):
                ends.setdefault((int(e[0] // 1), int(e[1] // 1)), []).append(i)
        dead = set()
        for i, (p, w, c) in enumerate(marks):
            if i in dead:
                continue
            for side in (0, -1):
                e = p[side]
                near = {j for dx in (-1, 0, 1) for dz in (-1, 0, 1) for j in ends.get((int(e[0] // 1) + dx, int(e[1] // 1) + dz), []) if j != i and j not in dead}
                for j in near:
                    q, v, d = marks[j]
                    if d != c or abs(v - w) > 0.12:
                        continue
                    u1, u2 = p[-1] - p[0], q[-1] - q[0]
                    bend = abs(math.degrees(math.atan2(u1[0] * u2[1] - u1[1] * u2[0], u1 @ u2)))
                    gap = min(np.hypot(*(e - q[0])), np.hypot(*(e - q[-1])))
                    if gap > reach or min(bend, 180 - bend) > turn:
                        continue
                    four = np.vstack([p[[0, -1]], q[[0, -1]]])
                    axis = u1 / np.hypot(*u1)
                    t = (four - four[0]) @ axis
                    off = (four - four[0]) @ [-axis[1], axis[0]]
                    if np.ptp(off) > 0.22:
                        continue
                    marks[i][0] = p = np.vstack([four[np.argmin(t)], four[np.argmax(t)]])
                    dead.add(j)
                    changed = True
                    break
        marks = [m for i, m in enumerate(marks) if i not in dead]
    return marks


def read(bounds=None):
    road = pickle.loads(ROAD.read_bytes())['road']
    x0, z0, x1, z1 = bounds or road.bounds
    at = [(x, z) for x in range(int(x0 // SIDE) * SIDE, int(x1) + 1, SIDE) for z in range(int(z0 // SIDE) * SIDE, int(z1) + 1, SIDE)]
    with Pool(2) as pool:
        found = [m for some in pool.imap(square, at, chunksize=8) for m in some]
    return joined(found)


def main():
    if sys.argv[1:2] == ['look']:
        x0, z0, x1, z1 = map(float, sys.argv[2:6])
        rgb = np.ascontiguousarray(aerial.load(x0, z0, x1, z1)[..., :3])
        scale = rgb.shape[1] / (x1 - x0)
        for p, w, c in read((x0, z0, x1, z1)):
            q = np.round((p - [x0, z0]) * scale * 8).astype(np.int32)
            cv2.polylines(rgb, [q], False, (255, 0, 200) if c == 'white' else (0, 90, 255), max(1, round(w * scale * 0.7)), cv2.LINE_AA, 3)
        k = min(1, 1900 / rgb.shape[1])
        cv2.imwrite(sys.argv[6], cv2.resize(rgb, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
        return
    marks = read()
    rows = [{'line': C.lonlat(p), 'width': max(0.1, round(w, 2)), 'color': c} for p, w, c in marks if np.hypot(*(p[-1] - p[0])) >= 0.7]
    rows.sort(key=lambda r: r['line'][0])
    out = {
        'period': 'present', 'built': '2026-12-23', 'source': 'county-aerial-2023', 'date': '2023-01', 'confidence': 'measured',
        'note': 'Paint read off the photograph within the measured carriageways. A line hidden by a tree or a parked car is missing here, and is not filled in.',
        'counts': {c: sum(r['color'] == c for r in rows) for c in ('white', 'yellow')},
        'lines': rows,
    }
    (C.DATA / 'paint-2026.json').write_text('{\n' + ',\n'.join(f'"{k}": {json.dumps(v)}' for k, v in out.items() if k != 'lines') + ',\n"lines": [\n' + ',\n'.join(json.dumps(r) for r in rows) + '\n]}\n')
    print(len(rows), out['counts'])


if __name__ == '__main__':
    main()
