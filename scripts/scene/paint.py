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


# ---------------------------------------------------------------- strokes that belong together


def heading(p):
    return math.degrees(math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0])) % 180


def off(a, b):
    """The smallest angle between two directions."""
    return abs((a - b + 90) % 180 - 90)


def length(p):
    return float(np.hypot(*(p[1] - p[0])))


def blended(a, b):
    """Two strokes as one: the longer one leads, what was measured is averaged by length."""
    la, lb = length(a['p']), length(b['p'])
    four = np.vstack([a['p'], b['p']])
    lead = a['p'] if la >= lb else b['p']
    if min(la, lb) > 0.5 * max(la, lb):
        lead = np.array([four[np.argmin((four - four.mean(0)) @ (lead[1] - lead[0]))], four[np.argmax((four - four.mean(0)) @ (lead[1] - lead[0]))]])
    u = (lead[1] - lead[0]) / (length(lead) + 1e-9)
    mid = (a['p'].mean(0) * la + b['p'].mean(0) * lb) / (la + lb)
    t = (four - mid) @ u
    out = dict(a if la >= lb else b)
    for k in ('w', 'seen', 'pulse', 'yellow', 'clear', 'sides'):
        out[k] = (a[k] * la + b[k] * lb) / (la + lb)
    out['p'] = np.vstack([mid + t.min() * u, mid + t.max() * u])
    return out


def merged(marks, gap=0.7, turn=6, apart=0.12):
    """Strokes that run on from one another are one: across the squares, and where a crossing cut them."""
    marks, changed = list(marks), True
    while changed:
        changed, ends = False, defaultdict(list)
        for i, m in enumerate(marks):
            for e in m['p']:
                ends[int(e[0] // 1), int(e[1] // 1)].append(i)
        dead = set()
        for i in range(len(marks)):
            if i in dead:
                continue
            for side in (0, 1):
                e = marks[i]['p'][side]
                near = {j for dx in (-1, 0, 1) for dz in (-1, 0, 1) for j in ends.get((int(e[0] // 1) + dx, int(e[1] // 1) + dz), ()) if j != i and j not in dead}
                for j in near:
                    a, b = marks[i], marks[j]
                    pa, pb = a['p'], b['p']
                    if (a['yellow'] > 0.5) != (b['yellow'] > 0.5) and min(a['clear'], b['clear']) > 0.6:
                        continue
                    if min(np.hypot(*(e - pb[0])), np.hypot(*(e - pb[1]))) > gap or max(a['w'], b['w']) > 1.8 * min(a['w'], b['w']) + 0.05:
                        continue
                    long, short = (pa, pb) if length(pa) >= length(pb) else (pb, pa)
                    if off(heading(pa), heading(pb)) > turn + (6 if length(short) < 1 else 0):
                        continue
                    u = (long[1] - long[0]) / length(long)
                    side_ = np.abs((short - long[0]) @ [-u[1], u[0]])
                    if side_.max() > apart + 0.02 * length(short):
                        continue
                    marks[i] = blended(a, b)
                    dead.add(j)
                    changed = True
                    break
        marks = [m for i, m in enumerate(marks) if i not in dead]
    return marks


# ---------------------------------------------------------------- the lines that run with a street


class Course:
    """A street's middle line as a ruler: the way along it and the distance to its right."""

    def __init__(self, p, step):
        self.p, self.step = p, step
        t = nd.gaussian_filter1d(np.gradient(p, axis=0), 1.0 / step, axis=0, mode='nearest')
        self.t = t / (np.linalg.norm(t, axis=1, keepdims=True) + 1e-9)
        self.n = np.column_stack([-self.t[:, 1], self.t[:, 0]])
        self.line = LineString(p)
        self.scale = (len(p) - 1) / self.line.length

    def of(self, q):
        s = shapely.line_locate_point(self.line, shapely.points(q))
        k = np.clip(np.round(s * self.scale).astype(int), 0, len(self.p) - 1)
        return s, ((q - self.p[k]) * self.n[k]).sum(1), self.t[k]

    def at(self, s, d):
        i = np.clip(np.asarray(s, float) * self.scale, 0, len(self.p) - 1)
        k = np.arange(len(self.p))
        p = np.column_stack([np.interp(i, k, self.p[:, j]) for j in (0, 1)])
        n = np.column_stack([np.interp(i, k, self.n[:, j]) for j in (0, 1)])
        return p + np.asarray(d, float)[..., None] * n


def chained(items, longest=13.5):
    """Pieces (s0, s1, d0, d1, ...) that follow one another at the same distance from the middle line."""
    chains = []
    for it in sorted(items, key=lambda v: v['s'][0]):
        best, cost = None, 9e9
        for c in chains:
            last = c[-1]
            gap = it['s'][0] - last['s'][1]
            if gap < -0.6 or gap > longest or it['yellow'] != last['yellow']:
                continue
            back = [v for v in c if v['s'][1] > last['s'][1] - 25]
            k = np.array([[v['s'][0], v['d'][0]] for v in back] + [[v['s'][1], v['d'][1]] for v in back])
            slope = np.polyfit(k[:, 0], k[:, 1], 1)[0] if np.ptp(k[:, 0]) > 4 else 0
            want = last['d'][1] + np.clip(slope, -0.12, 0.12) * gap
            miss = abs(it['d'][0] - want)
            if miss < 0.16 + 0.014 * max(gap, 0) and miss + 0.02 * max(gap, 0) < cost:
                best, cost = c, miss + 0.02 * max(gap, 0)
        if best is None:
            chains.append([it])
        else:
            best.append(it)
    return chains


def table_of(course, chain, sheets, reach=0.7, ds=0.1, dd=0.05):
    """What is painted along a chain: rows every 10 cm, columns to either side of its own course."""
    s0, s1 = chain[0]['s'][0] - 0.6, chain[-1]['s'][1] + 0.6
    s = np.arange(max(s0, 0), min(s1, course.line.length), ds)
    known = sorted((v['s'][k], v['d'][k], v['s'][1] - v['s'][0]) for v in chain for k in (0, 1))
    ks, kd = np.array([k[0] for k in known]), np.array([k[1] for k in known])
    keep = np.concatenate([[True], np.diff(ks) > 0.05])
    d = np.interp(s, ks[keep], kd[keep])
    d = nd.gaussian_filter1d(nd.median_filter(d, 31, mode='nearest'), 20, mode='nearest') if len(s) > 60 else d
    side = np.arange(-reach, reach + 0.01, dd)
    q = course.at(np.repeat(s, len(side)), (d[:, None] + side[None]).ravel()).reshape(len(s), len(side), 2)
    paint, seen, pulse, yellow, clear = sheets(('paint', 'seen', 'pulse', 'yellow', 'clear'), q)
    return s, d, side, paint, seen, pulse, yellow, clear


def runs_of(ok):
    e = np.flatnonzero(np.diff(np.concatenate([[0], ok.astype(int), [0]])))
    return list(zip(e[::2], e[1::2]))


def rhythm(starts, long):
    """The even spacing on which dashes stand: (first, spacing, how far they are off it)."""
    starts = np.sort(np.asarray(starts, float))
    if len(starts) < 3:
        return None
    gaps = np.diff(starts)
    best = None
    for guess in sorted({round(float(g), 1) for g in gaps if g > long * 1.25}):
        k = np.round((starts - starts[len(starts) // 2]) / guess)
        for _ in range(3):
            if len(np.unique(k)) < 3:
                break
            step, first = np.polyfit(k, starts, 1)
            k = np.round((starts - first) / step)
        else:
            miss = np.abs(starts - first - k * step)
            fill = len(np.unique(k)) / (np.ptp(k) + 1)
            if step > long * 1.2 and np.median(miss) < 0.12 * step and (best is None or fill > best[3] + 0.1):
                best = (first, step, float(np.median(miss)), fill)
    return best


def drawn_line(course, s, d, a, b, width, color, sure):
    """A stretch of a line as straight strokes, a corner only where it really bends."""
    k = np.linspace(a, b, max(2, int((b - a) / 0.5) + 1))
    q = course.at(k, np.interp(k, s, d))
    q = shapely.get_coordinates(LineString(q).simplify(0.03))
    return [{'p': np.vstack([u, v]), 'w': width, 'color': color, 'sure': sure, 'kind': 'line'} for u, v in zip(q[:-1], q[1:])]


STANDARD = (0.1, 0.15, 0.2, 0.3, 0.45, 0.6)


def usual_width(w):
    return min(STANDARD, key=lambda v: abs(v - w))


def one_track(course, s, d, on, clear, width, color):
    """One line, whole or broken, from where it was seen (0 to 1 along it) and how well one could see."""
    known = clear > 0.35
    seen = nd.uniform_filter1d(on, 5, mode='nearest') > 0.42
    for a, b in runs_of(~seen):
        if b - a <= 3 and a > 0 and b < len(seen):
            seen[a:b] = True
    for a, b in runs_of(seen):
        if b - a < 4:
            seen[a:b] = False
    if not seen.any():
        return []
    first, last = np.flatnonzero(seen)[[0, -1]]
    inner = np.zeros(len(s), bool)
    inner[first:last + 1] = True
    share = (seen & known & inner).sum() / max((known & inner).sum(), 1)
    parts = runs_of(seen)
    out = []
    whole = [(a, b) for a, b in parts if (a == 0 or known[max(a - 6, 0):a].mean() > 0.6) and (b == len(s) or known[b:b + 6].mean() > 0.6)]
    longs = np.array([(b - a) * 0.1 for a, b in whole])
    if share < 0.78 and len(whole) >= 3 and np.median(longs) < 5:
        long = float(np.median(longs))
        some = [(a, b) for (a, b), n in zip(whole, longs) if 0.55 * long < n < 1.6 * long]
        beat = rhythm([s[a] + (b - a) * 0.05 for a, b in some], long) if len(some) >= 3 else None
        if beat and long < 0.85 * beat[1]:
            middle, step = beat[0], beat[1]
            k0, k1 = round((s[first] + long / 2 - middle) / step), round((s[last] - long / 2 - middle) / step)
            half = (seen.nonzero()[0] * 0.1 + s[0])
            for k in range(int(k0), int(k1) + 1):
                at = middle + k * step
                near = np.flatnonzero((s > at - step / 2) & (s < at + step / 2))
                if not len(near):
                    continue
                got = half[(half > at - step * 0.45) & (half < at + step * 0.45)]
                if len(got) * 0.1 > 0.4 * long:  # a dash where the eye finds it, of the common length
                    c = at if abs(np.median(got) - at) < 0.25 * long + 0.1 else float(np.median(got))
                    out += drawn_line(course, s, d, c - long / 2, c + long / 2, width, color, 'measured')
                elif clear[np.abs(s - at) < long / 2].mean() < 0.45:
                    out += drawn_line(course, s, d, at - long / 2, at + long / 2, width, color, 'interpreted')
            return out
    for a, b in runs_of(~seen):  # carried on under a tree or a car, or over a worn spot
        if a > first and b <= last:
            dark = 1 - known[a:b].mean()
            if (b - a) * 0.1 < 0.9 or dark > 0.6 and (b - a) * 0.1 < 25:
                seen[a:b] = True
                if dark > 0.6 and (b - a) * 0.1 > 1.5:
                    out += drawn_line(course, s, d, s[a], s[b - 1] + 0.1, width, color, 'interpreted')
                    seen[a:b] = False
    for a, b in runs_of(seen):
        if (b - a) * 0.1 >= 0.5:
            out += drawn_line(course, s, d, s[a], s[b - 1] + 0.1, width, color, 'measured')
    return out


def tracks(course, chain, sheets):
    """The one, two or more lines that run side by side in a chain, each drawn as it is painted."""
    s, d, side, paint, seen, pulse, yellow, clear = table_of(course, chain, sheets)
    if len(s) < 8:
        return []
    is_yellow = np.mean([v['yellow'] for v in chain]) > 0.5
    color = 'yellow' if is_yellow else 'white'
    # The photograph is the sharper of the two, so it says how many lines there are and how broad.
    good = seen.max(1) > 0.5
    sharp = seen[good].mean(0) if good.sum() > 20 else np.zeros(len(side))
    blunt = pulse.mean(0)
    peaks = [k for k in range(2, len(side) - 2) if sharp[k] >= sharp[k - 1:k + 2].max() and sharp[k] > max(0.16, 0.22 * sharp.max())]
    keep = []
    for k in sorted(peaks, key=lambda k: -sharp[k]):
        if all(abs(side[k] - side[j]) > 0.14 and sharp[min(k, j):max(k, j) + 1].min() < 0.86 * min(sharp[k], sharp[j]) for j in keep):
            keep.append(k)
    keep = keep[:3]
    if not keep:
        keep = [int(np.argmax(blunt))] if blunt.max() > 0.15 else []
    if len(keep) == 1:
        prof = sharp if sharp.max() > 0.2 else blunt
        w = breadth(side, prof) or 0.12
        if is_yellow and (w >= 0.27 or np.median([v['w'] for v in chain]) >= 0.3):
            centre = float(side[keep[0]])
            on = np.maximum(seen[:, np.abs(side - centre) < 0.2].max(1), pulse[:, np.abs(side - centre) < 0.2].max(1))
            out = []
            for o in (-0.14, 0.14):
                out += one_track(course, s, d + centre + o, on, clear.mean(1), 0.1, color)
            return out
    out = []
    for k in keep:
        near = np.abs(side - side[k]) < 0.09
        w = breadth(side - side[k], sharp if sharp.max() > 0.2 else blunt) or 0.12
        w = usual_width(min(w - 0.03, 0.2 if len(keep) > 1 else 0.6)) if sharp.max() > 0.2 else 0.15
        on = seen[:, near].max(1)
        dim = pulse[:, near].max(1)
        if len(keep) > 1:  # the lidar cannot tell two lines a hand apart: it only helps where the photograph is blind
            on = np.where(clear.mean(1) > 0.6, np.maximum(on, 0.3 * dim), np.maximum(on, dim))
        else:
            on = np.maximum(on, dim)
        out += one_track(course, s, d + side[k], on, clear[:, near].mean(1), w, color)
    return out


def along_streets(marks, courses, grounds, sheets):
    """The strokes that run with a street, made into whole lines. What is left over is handed back."""
    from shapely import STRtree, prepare, contains_xy

    tree = STRtree(grounds)
    mids = shapely.points(np.array([m['p'].mean(0) for m in marks]).reshape(-1, 2))
    mine, used = defaultdict(list), set()
    for i, m in enumerate(marks):
        if m['w'] > 0.55 or length(m['p']) < 0.35:
            continue
        best = None
        for k in tree.query(mids[i], predicate='intersects'):
            s, d, t = courses[k].of(m['p'])
            bend = off(heading(m['p']), math.degrees(math.atan2(*t.mean(0)[::-1])) % 180)
            if bend < (9 if length(m['p']) > 1.2 else 16) and (best is None or bend < best[0]):
                best = (bend, k, s, d)
        if best and length(m['p']) > 1.7 * m['w']:
            _, k, s, d = best
            turn = np.argsort(s)
            mine[k].append({'s': s[turn], 'd': d[turn], 'w': m['w'], 'yellow': m['yellow'] > 0.45, 'mark': i, 'long': length(m['p'])})
    lines = []
    for k, items in mine.items():
        for chain in chained(items):
            total = sum(v['long'] for v in chain)
            if total < 2.4 and len(chain) < 4:
                continue
            made = tracks(courses[k], chain, sheets)
            if made:
                lines += [{**v, 'street': k} for v in made]
                used |= {v['mark'] for v in chain}
    return lines, [m for i, m in enumerate(marks) if i not in used]


# ---------------------------------------------------------------- hatching, bays, bars


def families(marks, turn=9, far=4.5):
    """Strokes that lie side by side in one direction: the bars of a crosswalk, the lines of a buffer."""
    from shapely import STRtree

    lines = [LineString(m['p']) for m in marks]
    tree, group = STRtree(lines), list(range(len(marks)))

    def root(i):
        while group[i] != i:
            group[i] = group[group[i]]
            i = group[i]
        return i

    for i, a in enumerate(marks):
        if length(a['p']) < 0.6:
            continue
        u = (a['p'][1] - a['p'][0]) / length(a['p'])
        for j in tree.query(lines[i].buffer(far)):
            b = marks[j]
            if j <= i or length(b['p']) < 0.6 or off(heading(a['p']), heading(b['p'])) > turn or max(a['w'], b['w']) > 2.2 * min(a['w'], b['w']):
                continue
            t, v = (b['p'] - a['p'][0]) @ u, (b['p'] - a['p'][0]) @ [-u[1], u[0]]
            lap = min(t.max(), length(a['p'])) - max(t.min(), 0)
            if 0.35 < abs(v.mean()) < far and lap > 0.3 * min(length(a['p']), length(b['p'])):
                group[root(int(j))] = root(i)
    out = defaultdict(list)
    for i in range(len(marks)):
        out[root(i)].append(i)
    return [v for v in out.values() if len(v) >= 3]


def evened(marks):
    """The members of each family made parallel to their neighbours, and evenly spaced where they nearly are."""
    marks = [dict(m) for m in marks]
    for some in families(marks):
        mids = np.array([marks[i]['p'].mean(0) for i in some])
        turns = np.array([heading(marks[i]['p']) for i in some])
        longs = np.array([length(marks[i]['p']) for i in some])
        for n, i in enumerate(some):
            near = np.hypot(*(mids - mids[n]).T) < 9
            w = np.exp(-(np.hypot(*(mids[near] - mids[n]).T) / 5) ** 2) * np.minimum(longs[near], 4)
            bend = (turns[near] - turns[n] + 90) % 180 - 90
            ok = np.abs(bend) < 9
            turn = math.radians(turns[n] + (bend[ok] * w[ok]).sum() / w[ok].sum())
            u = np.array([math.cos(turn), math.sin(turn)]) * longs[n] / 2
            marks[i]['p'] = np.vstack([mids[n] - u, mids[n] + u])
            marks[i]['family'] = some[0]
            marks[i]['w'] = float(np.median([marks[j]['w'] for j, k in zip(some, near) if k]))
    return marks


def fitted(marks, lines, reach=0.45):
    """Strokes that end near another line end on it: a slanted line at the edge of its buffer, a bay's
    side at its front."""
    from shapely import STRtree

    marks = [dict(m) for m in marks]
    every = [LineString(v['p']) for v in lines] + [LineString(m['p']) for m in marks]
    tree, own = STRtree(every), len(lines)
    for i, m in enumerate(marks):
        p = m['p'].copy()
        size = length(p)
        if size < 0.5:
            continue
        for end in (0, 1):
            a, b = p[1 - end], p[end]
            u = (b - a) / (np.hypot(*(b - a)) + 1e-9)
            ray = LineString([b - u * min(reach, size * 0.35), b + u * reach])
            best = None
            for j in tree.query(ray):
                if j == own + i or off(heading(np.array(every[j].coords)[[0, -1]]), heading(p)) < 18:
                    continue
                hit = ray.intersection(every[j])
                if hit.geom_type == 'Point':
                    d = np.hypot(hit.x - b[0], hit.y - b[1])
                    if best is None or d < best[0]:
                        best = (d, (hit.x, hit.y))
            if best:
                p[end] = best[1]
        if length(p) > 0.3:
            m['p'] = p
    return marks


def believed(m, plain):
    """Whether a stroke that stands alone is paint. On the streets of houses only what both the lidar
    and the photograph show is taken, or what either shows beyond doubt."""
    size, strong, both = length(m['p']), max(m['seen'], m['pulse']), min(m['seen'], m['pulse'])
    if m['sides'] > 0.3 and m['w'] < 0.3:
        return False
    if m.get('family') is not None:
        return strong > 0.5 and size > 0.5
    if plain:
        return size > 1.4 and (both > 0.4 or m['pulse'] > 0.8 and m['w'] > 0.2 and size > 2)
    return size > 0.8 and (both > 0.3 or strong > 0.8 and size > 1.2)


def tidied(marks, lines, plain_at):
    """Everything that does not run with the street, regular where it is meant to be."""
    marks = evened(marks)
    marks = [m for m in marks if believed(m, plain_at(m['p'].mean(0)))]
    marks = fitted(marks, lines)
    out = []
    for m in marks:
        w = m['photo'] if m['photo'] and m['seen'] > 0.45 else (m['laser'] or m['w'])
        w = min(w, m['w'] * 1.4 + 0.05)
        w = usual_width(max(0.1, w - 0.04)) if w < 0.7 else round(float(m['w']), 1)
        out.append({'p': m['p'], 'w': w, 'color': 'yellow' if m['yellow'] > 0.45 else 'white', 'sure': 'measured', 'kind': 'mark', 'family': m.get('family')})
    return out
