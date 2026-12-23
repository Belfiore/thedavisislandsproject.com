"""The paint on the streets, for streets.py: center lines, lane lines, hatching, bays, crosswalks, arrows.

Road paint holds glass beads, so it sends the lidar's pulse back far more strongly than any asphalt,
in the sun, in the shade and under a tree alike. That is one reading (January 2025). The other is the
County's photograph (8 cm a pixel, November 2022 to January 2023), sharper and in color, but blind
under leaves, in deep shade and under parked cars. `sheet` puts both on one raster of 5 cm, moved by
the few centimetres by which the two surveys differ. `strokes` thins what is painted to straight
pieces with a width. `runs_along` follows the lines that run with a street in the street's own
coordinates, finds out whether they are whole, dashed or dotted, and draws them so: straight or gently
bent, evenly spaced, and carried on where a tree or a car hides a part. `tidied` makes the rest regular:
the bars of a crosswalk, the slanted lines of a buffer, the lines between parking bays.
"""
import math
import sys
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np
import shapely
from scipy import ndimage as nd
from shapely.geometry import LineString, Point, box
from skimage.morphology import skeletonize

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402

CELL = 0.05
SHIFT = (-0.04, 0.08)  # where the photograph shows what the lidar has at 0, 0: the middle of 17 places
TOPS = [Path('.local/grounds/mosaic/top.u8'), Path('../../.local/grounds/mosaic/top.u8')]


def disc(r):
    k = max(1, int(round(r / CELL)))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))


def blurred(a, metres):
    return cv2.GaussianBlur(a, (0, 0), metres / CELL)


def overhead(x0, z0, size):
    """The height of the highest thing over each cell, from the raster grounds.py made of the lidar."""
    path = next((p for p in TOPS if p.exists()), None)
    m, k = int(round(size / CELL)), int(round(size / 0.2))
    if path is None:
        return np.zeros((m, m), np.float32)
    a = np.memmap(path, np.uint8, 'r', shape=(22000, 12500))
    r, c = int(round((z0 + 2400) / 0.2)), int(round((x0 + 900) / 0.2))
    out = np.zeros((k, k), np.uint8)
    a0, a1, b0, b1 = max(r, 0), min(r + k, 22000), max(c, 0), min(c + k, 12500)
    if a1 > a0 and b1 > b0:
        out[a0 - r:a1 - r, b0 - c:b1 - c] = a[a0:a1, b0:b1]
    return cv2.resize(out, (m, m), interpolation=cv2.INTER_NEAREST).astype(np.float32) / 10


def sheet(x0, z0, size, window):
    """Paint on a square of the scene: how likely each cell is painted (0 to 1), how yellow, how well
    it could be seen, and the photograph. `window` cuts the lidar's rasters (streets.lidar_window)."""
    m, n = int(round(size / CELL)), int(round(size / 0.1))
    i = cv2.resize(window('i', x0, z0, n), (m, m), interpolation=cv2.INTER_CUBIC)
    w = cv2.resize(window('w', x0, z0, n), (m, m), interpolation=cv2.INTER_LINEAR)
    u = (np.arange(m, dtype=np.float32) + 0.5) * CELL + 1
    gx, gz = np.meshgrid(u, u)
    picture = aerial.load(x0 - 1, z0 - 1, x0 + size + 1, z0 + size + 1)
    f = cv2.remap(picture, (gx + SHIFT[0]) * aerial.PX - 0.5, (gz + SHIFT[1]) * aerial.PX - 0.5, cv2.INTER_CUBIC).astype(np.float32).clip(0, 255)
    leaf = cv2.dilate((overhead(x0, z0, size) > 2.3).astype(np.uint8), disc(0.3)) > 0

    base = blurred(cv2.morphologyEx(i, cv2.MORPH_OPEN, disc(0.5)), 0.2)
    there = np.clip((w - 6) / 20, 0, 1)
    pulse = np.clip((i - base - 12) / 38, 0, 1) * there

    light = cv2.GaussianBlur(f.mean(2), (0, 0), 1.1)
    asphalt = blurred(cv2.morphologyEx(light, cv2.MORPH_OPEN, disc(0.42)), 0.25)
    rise = (light - asphalt) / np.maximum(asphalt, 45)
    g = cv2.GaussianBlur(f, (0, 0), 1.6)
    hue = np.minimum(g[..., 0], g[..., 1]) - g[..., 2]
    hue = hue - cv2.morphologyEx(hue, cv2.MORPH_OPEN, disc(0.42))
    yellow = np.clip((hue / np.maximum(light, 60) - 0.06) / 0.12, 0, 1) * (rise > 0.04)
    seen = np.clip((rise - 0.07) / 0.14, 0, 1)

    # Shade, with the flecks of sun in it that look like paint, and cars, broad as no line is.
    small = cv2.resize(asphalt, None, fx=0.05, fy=0.05, interpolation=cv2.INTER_AREA)
    sun = cv2.resize(nd.percentile_filter(small, 75, 15).astype(np.float32), (m, m))
    shade = cv2.morphologyEx((asphalt < 0.72 * sun).astype(np.uint8), cv2.MORPH_CLOSE, disc(0.7)) > 0
    tiny = cv2.resize(light, None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA).clip(0, 255).astype(np.uint8)
    calm = cv2.resize(cv2.medianBlur(tiny, 41), (m, m)).astype(np.float32)
    broad = cv2.morphologyEx(light, cv2.MORPH_CLOSE, disc(0.3))
    bulk = cv2.morphologyEx(((broad > calm * 1.32) | (light < calm * 0.42)).astype(np.uint8), cv2.MORPH_OPEN, disc(0.5))
    car = cv2.dilate(bulk, disc(0.6)) > 0
    # Broad paint, an arrow or a bar, is not a car: the lidar sees through none of them.
    car &= ~(cv2.dilate((pulse > 0.6).astype(np.uint8), disc(0.15)) > 0) | (w < 6)
    seen[leaf | car] = 0
    seen[shade] *= 0.4
    pulse[leaf] *= 0.55

    clear = np.maximum(np.where(leaf | car, 0, np.where(shade, 0.4, 1)), there * np.where(leaf, 0.3, 1))
    return 1 - (1 - pulse) * (1 - seen), yellow * ~(leaf | shade | car), clear.astype(np.float32), f, pulse, seen


# ---------------------------------------------------------------- from the raster to strokes


def straight(rows, cols, bend=0.07):
    """The pixels of one thin branch in order along it, as a line with few corners, in cells."""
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
    return shapely.get_coordinates(LineString(p[order]).simplify(bend / CELL)) if len(order) > 1 else None


def strokes(paint, least=0.35):
    """Every painted thing as straight strokes [(ends in cells, width in metres, solid)]. A thing that
    fills its own rectangle is one stroke; anything else is thinned to its middle lines."""
    mask = cv2.morphologyEx((paint > 0.5).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    whole, rest = [], np.zeros(mask.shape, bool)
    for k in range(1, n):
        x, y, w, h, area = stats[k]
        if area * CELL * CELL < 0.045:
            continue
        cells = labels[y:y + h, x:x + w] == k
        rows, cols = np.nonzero(cells)
        (cx, cy), (a, b), turn = cv2.minAreaRect(np.column_stack([cols, rows]).astype(np.float32))
        a, b = a + 1, b + 1
        if area / (a * b) > 0.7 and max(a, b) > 1.6 * min(a, b):
            turn = math.radians(turn if a >= b else turn + 90)
            u = np.array([math.cos(turn), math.sin(turn)]) * (max(a, b) - 1) / 2
            c = np.array([cx + x, cy + y])
            if max(a, b) * CELL >= least:
                whole.append((np.vstack([c - u, c + u]), area / max(a, b) * CELL, True))
        else:
            rest[y:y + h, x:x + w] |= cells
    if rest.any():
        wide = cv2.distanceTransform(rest.astype(np.uint8), cv2.DIST_L2, 5)
        thin = skeletonize(rest)
        around = nd.convolve(thin.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - 1
        knots = nd.binary_dilation(thin & (around >= 3), np.ones((3, 3)))
        branch, _ = nd.label(thin & ~knots, np.ones((3, 3)))
        for k, at in enumerate(nd.find_objects(branch), 1):
            rows, cols = np.nonzero(branch[at] == k)
            if len(rows) * CELL < 0.3:
                continue
            rows, cols = rows + at[0].start, cols + at[1].start
            line = straight(rows, cols)
            if line is None:
                continue
            half = float(np.median(wide[rows, cols]))
            for a, b in zip(line[:-1], line[1:]):
                if np.hypot(*(b - a)) * CELL >= 0.3:
                    whole.append((np.vstack([a, b]), max(0.08, (2 * half - 0.7) * CELL), False))
    return whole


def across_of(points, values, reach=0.6):
    """The mean of rasters across a stroke given in cells: a profile every 2.5 cm, reach to each side."""
    a, b = points
    u = (b - a) / (np.hypot(*(b - a)) + 1e-9)
    n = np.array([-u[1], u[0]])
    t = np.linspace(0.08, 0.92, max(4, int(np.hypot(*(b - a)) / 2)))[:, None] * (b - a) + a
    d = np.arange(-reach, reach + 0.01, 0.025) / CELL
    q = t[:, None] + d[None, :, None] * n
    return d * CELL, [nd.map_coordinates(v, [q[..., 1], q[..., 0]], order=1, mode='nearest').mean(0) for v in values]


def breadth(d, profile):
    """How wide the bump in the middle of a profile is, halfway up."""
    mid = np.abs(d) < 0.3
    top = profile[mid].max()
    if top < 0.12:
        return None
    k = int(np.flatnonzero(mid)[np.argmax(profile[mid])])
    lo = hi = k
    while lo > 0 and profile[lo - 1] > top / 2:
        lo -= 1
    while hi < len(d) - 1 and profile[hi + 1] > top / 2:
        hi += 1
    return (hi - lo + 1) * 0.025


# ---------------------------------------------------------------- square by square, kept on disk

SIDE, PAD = 80, 4
KEPT = Path('.local/streets/paint')


def read_square(bx, bz, ground, wider, window, mask_of):
    """One square: its sheets kept as bytes near the road, its strokes in scene metres. `ground` is the
    road and `wider` the road with the aprons on which the lines of parking bays run on."""
    x0, z0, size = bx * SIDE - PAD, bz * SIDE - PAD, SIDE + 2 * PAD
    m = int(size / CELL)
    on = mask_of(wider, x0, z0, CELL, (m, m))
    paint, yellow, clear, _, pulse, seen = sheet(x0, z0, size, window)
    inside = mask_of(ground, x0, z0, CELL, (m, m))
    paint = np.where(on, paint, 0)
    found = []
    here = np.array([x0, z0]) + CELL / 2
    for p, width, solid in strokes(paint):
        q = p * CELL + here
        mid = q.mean(0)
        if not (bx * SIDE <= mid[0] < bx * SIDE + SIDE and bz * SIDE <= mid[1] < bz * SIDE + SIDE):
            continue
        d, (a, b, c, y, v) = across_of(p, (paint, seen, pulse, yellow, clear))
        core = np.abs(d) < 0.08
        sides = (np.abs(d) > 0.35) & (np.abs(d) < 0.55)
        r, k = int(p.mean(0)[1]), int(p.mean(0)[0])
        found.append({'p': q, 'w': width, 'solid': solid, 'seen': float(b[core].mean()), 'pulse': float(c[core].mean()), 'sides': float(a[sides].mean()),
                      'yellow': float(y[core].max()), 'clear': float(v[core].mean()), 'photo': breadth(d, b), 'laser': breadth(d, c), 'road': bool(inside[r, k])})
    KEPT.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(KEPT / f'{bx:+05d}{bz:+05d}.npz', **{n: (np.where(on, a, 0) * 255).astype(np.uint8) for n, a in (('paint', paint), ('seen', seen), ('pulse', pulse), ('yellow', yellow), ('clear', clear))})
    return found


class Sheets:
    """The kept sheets read at any points of the scene."""

    def __init__(self):
        self.held = {}

    def get(self, bx, bz):
        if (bx, bz) not in self.held:
            if len(self.held) > 40:
                self.held.pop(next(iter(self.held)))
            path = KEPT / f'{bx:+05d}{bz:+05d}.npz'
            self.held[bx, bz] = dict(np.load(path)) if path.exists() else None
        return self.held[bx, bz]

    def __call__(self, names, q):
        flat = q.reshape(-1, 2)
        out = np.zeros((len(names), len(flat)), np.float32)
        at = np.floor(flat / SIDE).astype(int)
        for bx, bz in np.unique(at, axis=0):
            a = self.get(int(bx), int(bz))
            if a is None:
                continue
            m = (at[:, 0] == bx) & (at[:, 1] == bz)
            rows = [(flat[m, 1] - bz * SIDE + PAD) / CELL - 0.5, (flat[m, 0] - bx * SIDE + PAD) / CELL - 0.5]
            for k, n in enumerate(names):
                out[k, m] = nd.map_coordinates(a[n], rows, output=np.float32, order=1, mode='nearest') / 255
        return out.reshape(len(names), *q.shape[:-1])
