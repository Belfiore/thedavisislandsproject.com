"""The paint on the streets, for streets.py: center lines, lane lines, hatching, bays, crosswalks, arrows.

Road paint holds glass beads, so it sends the lidar's pulse back far more strongly than any asphalt,
in the sun, in the shade and under a tree alike. That is one reading (January 2025). The other is the
County's photograph (8 cm a pixel, November 2022 to January 2023), sharper and in color, but blind
under leaves, in deep shade and under parked cars. `sheet` puts both on one raster of 5 cm, moved by
the few centimetres by which the two surveys differ. `strokes` takes what is painted apart into
straight rectangles, the largest first. `along_streets` follows the lines that run with a street in the
street's own coordinates, finds out whether they are whole, dashed or dotted, and draws them so:
straight or gently bent, evenly spaced, and carried on where a tree or a car hides a part. `tidied`
makes the rest regular: the bars of a crosswalk, the slanted lines of a buffer, the lines between
parking bays. `cleared` drops what is no paint of its own, and `proved` what only one survey shows.

Last come the steps that look at the whole street again. `gilded` draws the yellow lines along the
middle as one line or two, whole and of one width. `framed` gives a stroke the color of the lines it
stands between, which the shade of a tree can hide. `arrows` lays the outline of every kind of arrow
over the street and keeps what fits, and `without_scraps` drops the pieces of those arrows, of letters
and of manhole covers. Letters and the bicycle signs are left out: they do not read cleanly.
"""
import math
import sys
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
import shapely
from scipy import ndimage as nd
from shapely.geometry import LineString, Point, Polygon, box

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
    # Worn yellow is hardly lighter than the road, but it still lacks blue and still sends the pulse back.
    worn = np.clip((hue / np.maximum(light, 60) - 0.035) / 0.045, 0, 1) * np.clip((i - base - 7) / 12, 0, 1) * there
    worn = np.max([cv2.morphologyEx(worn.astype(np.float32), cv2.MORPH_OPEN, b) for b in WORN], axis=0)
    yellow = np.maximum(yellow, worn)
    seen = np.maximum(np.clip((rise - 0.07) / 0.14, 0, 1), worn)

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
    # Flecks of sun, pale leaves and patches are bright as well, but only paint sends the lidar's pulse
    # back. So where the lidar reaches the ground the photograph is believed as far as the lidar agrees,
    # and elsewhere only where it is calm.
    ground = cv2.erode(((w > 6) & (i > 60)).astype(np.uint8), disc(0.25)) > 0
    pulse[leaf & ~ground] *= 0.55
    support = cv2.dilate(np.clip((i - base - 5) / 12, 0, 1).astype(np.float32), disc(0.12))
    busy = cv2.blur((seen > 0.4).astype(np.float32), (51, 51))
    seen = seen * np.where(ground, support, np.clip(1.6 - busy / 0.2, 0, 1))

    clear = np.maximum(np.where(leaf | car, 0, np.where(shade, 0.4, 1)), there * np.where(leaf, 0.3, 1))
    # Where the photograph sees the road it draws every line sharper than the lidar. There the lidar
    # only adds what it alone shows, paint of the two years since, if it is a good broad mark.
    sharp = ~(leaf | car | shade)
    known = cv2.dilate((seen > 0.3).astype(np.uint8), disc(0.45)) > 0
    newer = cv2.morphologyEx(((pulse > 0.6) & ~known).astype(np.uint8), cv2.MORPH_OPEN, disc(0.1)) > 0
    paint = np.where(sharp, np.maximum(seen, pulse * newer), 1 - (1 - pulse) * (1 - seen))
    return paint, yellow * ~(leaf | shade | car), clear.astype(np.float32), f, pulse, seen


# ---------------------------------------------------------------- from the raster to strokes


def bar_of(turn, size):
    """A thin straight line of ones, for finding what is straight in one direction."""
    k = int(round(size / CELL)) | 1
    a = np.zeros((k, k), np.uint8)
    c, u = k // 2, np.array([math.cos(turn), math.sin(turn)]) * (k // 2)
    cv2.line(a, (int(round(c - u[0])), int(round(c - u[1]))), (int(round(c + u[0])), int(round(c + u[1]))), 1)
    return a


TURNS = np.radians(np.arange(0, 180, 7.5))
BARS = [bar_of(t, 0.95) for t in TURNS]
WORN = [bar_of(t, 0.6) for t in np.radians(np.arange(0, 180, 11.25))]


def rectangles(cells, least=0.6):
    """The straight strokes a joined shape is made of, the largest first, each taken only if most of it
    is not covered yet: the bars of a crosswalk and the two lines across them, a buffer and its slants."""
    found = []
    grown = cv2.copyMakeBorder(cells.astype(np.uint8), 2, 2, 2, 2, cv2.BORDER_CONSTANT)
    for t, bar in zip(TURNS, BARS):
        some = cv2.morphologyEx(grown, cv2.MORPH_OPEN, bar)
        n, labels, stats, _ = cv2.connectedComponentsWithStats(some, connectivity=8)
        for k in range(1, n):
            x, y, w, h, area = stats[k]
            if area * CELL * CELL < 0.04 or max(w, h) * CELL < least * 0.7:
                continue
            rows, cols = np.nonzero(labels[y:y + h, x:x + w] == k)
            own = np.column_stack([cols + x, rows + y]).astype(np.float32)
            # A long line may bend: it is taken a few metres at a time.
            along = own @ np.float32([math.cos(t), math.sin(t)])
            count = max(1, int(np.ptp(along) * CELL // 2.5))
            part = np.minimum(((along - along.min()) / (np.ptp(along) + 1e-6) * count).astype(int), count - 1)
            for j in range(count):
                some_ = own[part == j]
                if len(some_) < 12:
                    continue
                c = some_.mean(0)
                way = np.linalg.eigh(np.cov((some_ - c).T))[1][:, 1]
                near, far = np.sort((some_ - c) @ way)[[0, -1]]
                a, area = far - near + 1, len(some_)
                b = area / a
                # An even strip spreads across by its width over the root of twelve.
                rough = math.sqrt(12) * ((some_ - c) @ [-way[1], way[0]]).std() / b
                if a * CELL >= least and a > 1.7 * b and rough < 1.4:
                    found.append((a / max(rough, 1), c + way * (near + far) / 2, a, b * max(1, rough), math.atan2(way[1], way[0]), area))
    out, covered = [], np.zeros(grown.shape, np.uint8)
    for _, c, a, b, turn, area in sorted(found, key=lambda v: -v[0]):
        u, v = np.array([math.cos(turn), math.sin(turn)]) * a / 2, np.array([-math.sin(turn), math.cos(turn)]) * b / 2
        ring = np.round(np.array([c + u + v, c + u - v, c - u - v, c - u + v])).astype(np.int32)
        x0, y0 = np.maximum(ring.min(0) - 1, 0)
        x1, y1 = ring.max(0) + 2
        own = np.zeros(grown[y0:y1, x0:x1].shape, np.uint8)
        cv2.fillPoly(own, [ring - [int(x0), int(y0)]], 1)
        own &= grown[y0:y1, x0:x1]
        if (own & ~covered[y0:y1, x0:x1] & 1).sum() < 0.6 * own.sum():
            continue
        covered[y0:y1, x0:x1] |= cv2.dilate(own, np.ones((3, 3), np.uint8))
        end = u * (a - 1) / a
        out.append((np.vstack([c - end, c + end]) - 2, area / a * CELL, True))
    return out


def strokes(paint, least=0.35):
    """Every painted thing as straight strokes [(ends in cells, width in metres, solid)]. A thing that
    fills its own rectangle is one stroke; anything else is taken apart into the strokes it is made of."""
    mask = cv2.morphologyEx((paint > 0.5).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    whole = []
    for k in range(1, n):
        x, y, w, h, area = stats[k]
        if area * CELL * CELL < 0.045:
            continue
        cells = labels[y:y + h, x:x + w] == k
        rows, cols = np.nonzero(cells)
        (cx, cy), (a, b), turn = cv2.minAreaRect(np.column_stack([cols, rows]).astype(np.float32))
        a, b = a + 1, b + 1
        if area / (a * b) > 0.72 and max(a, b) > 1.6 * min(a, b):
            turn = math.radians(turn if a >= b else turn + 90)
            u = np.array([math.cos(turn), math.sin(turn)]) * (max(a, b) - 1) / 2
            c = np.array([cx + x, cy + y])
            if max(a, b) * CELL >= least:
                whole.append((np.vstack([c - u, c + u]), area / max(a, b) * CELL, True))
        else:
            whole += [(q + [x, y], wide, solid) for q, wide, solid in rectangles(cells)]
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

    def __init__(self, photo):
        self.held, self.photo = {}, photo

    def tint(self, q, n):
        """How yellow the paint at points q is against the asphalt beside it, n being the way across:
        what blue lacks and what the paint is brighter by, point by point. Their ratio is near 0 for
        white paint and above a third for yellow."""
        core = self.photo(q[:, None] + np.array([-0.04, 0, 0.04])[None, :, None] * n[:, None]).mean(1)
        side = np.array([-0.62, -0.54, -0.46, -0.38, -0.3, 0.3, 0.38, 0.46, 0.54, 0.62])
        ground = np.percentile(self.photo(q[:, None] + side[None, :, None] * n[:, None]), 25, axis=1)
        rise = core - ground
        there = np.clip((rise.mean(1) - 4) / 10, 0, 1)
        return (np.minimum(rise[:, 0], rise[:, 1]) - rise[:, 2]) * there, rise.mean(1) * there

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
            if gap < -0.6 or gap > longest:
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
    for again in (0.22, 0.13, None):
        q = course.at(np.repeat(s, len(side)), (d[:, None] + side[None]).ravel()).reshape(len(s), len(side), 2)
        if again is None:
            break
        # Onto the paint itself: the strokes only say about where it runs.
        v = nd.gaussian_filter(sheets(('paint',), q)[0], (8, again / dd / 2)) * np.exp(-(side / (2.2 * again)) ** 2)
        k = np.argmax(v, 1)
        w = np.clip(v[np.arange(len(s)), k] - 0.08, 0, 1) + 1e-4
        turn = lambda a: nd.gaussian_filter1d(a, 12, mode='nearest')
        d = d + turn(side[k] * w) / turn(w)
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
    if not isinstance(color, str):  # the color found at the middle of the stretch
        color = 'yellow' if np.interp((a + b) / 2, s, color) > 0.5 else 'white'
    return [{'p': np.vstack([u, v]), 'w': width, 'color': color, 'sure': sure, 'kind': 'line'} for u, v in zip(q[:-1], q[1:])]


def colored(course, s, ds, clear, sheets, change=0.27):
    """Whether a line is yellow (1) or white (0) at each station, from the paint within some metres."""
    num, den = np.zeros(len(s)), np.zeros(len(s)) + 1e-3
    for d in ds:
        k = np.clip(np.round(s * course.scale).astype(int), 0, len(course.p) - 1)
        a, b = sheets.tint(course.at(s, d), course.n[k])
        w = clear > 0.7
        num, den = num + a * w, den + b * w
    if den.sum() < 40:
        return np.zeros(len(s))
    wide = [nd.gaussian_filter1d(v, 80, mode='nearest') for v in (num, den)]
    yes = wide[0] / (wide[1] + 0.02 * den.max()) > change
    for a, b in runs_of(yes):  # a line does not change its color for a few metres
        if (b - a) * 0.1 < 6 and b - a < len(s):
            yes[a:b] = False
    for a, b in runs_of(~yes):
        if (b - a) * 0.1 < 6 and b - a < len(s):
            yes[a:b] = True
    return yes.astype(float)


STANDARD = (0.1, 0.15, 0.2, 0.3, 0.45, 0.6)


def usual_width(w):
    return min(STANDARD, key=lambda v: abs(v - w))


def one_track(course, s, d, on, clear, width, color):
    """One line, whole or broken or both in turn, from where it was seen (0 to 1 along it) and how
    well one could see there."""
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
    out, beat, long = [], None, 0
    parts = runs_of(seen)
    whole = [(a, b) for a, b in parts if (b - a) * 0.1 < 5 and (a == 0 or known[max(a - 6, 0):a].mean() > 0.6) and (b == len(s) or known[b:b + 6].mean() > 0.6)]
    if len(whole) >= 3:
        longs = np.array([(b - a) * 0.1 for a, b in whole])
        long = float(np.median(longs))
        some = [(a, b) for (a, b), n in zip(whole, longs) if 0.55 * long < n < 1.6 * long]
        beat = rhythm([s[a] + (b - a) * 0.05 for a, b in some], long) if len(some) >= 3 else None
        if beat and (long > 0.85 * beat[1] or beat[3] < 0.35):
            beat = None
    solid = np.zeros(len(s), bool)
    for a, b in parts:
        solid[a:b] = not beat or (b - a) * 0.1 > 1.6 * long + 0.5
    if beat:
        small = [(a, b) for a, b in parts if not solid[a]]
        middle, step = beat[0], beat[1]
        half = np.concatenate([s[a:b] for a, b in small]) if small else np.zeros(0)
        if len(small):
            k0, k1 = round((s[small[0][0]] + long / 2 - middle) / step), round((s[small[-1][1] - 1] - long / 2 - middle) / step)
            for k in range(int(k0), int(k1) + 1):
                at = middle + k * step
                if solid[np.abs(s - at) < long / 2 + 0.3].any():
                    continue
                got = half[(half > at - step * 0.45) & (half < at + step * 0.45)]
                if len(got) * 0.1 > 0.4 * long:  # a dash where the eye finds it, of the common length
                    c = at if abs(np.median(got) - at) < 0.25 * long + 0.1 else float(np.median(got))
                    out += drawn_line(course, s, d, c - long / 2, c + long / 2, width, color, 'measured')
                elif clear[np.abs(s - at) < long / 2].mean() < 0.45:
                    out += drawn_line(course, s, d, at - long / 2, at + long / 2, width, color, 'interpreted')
    if solid.any():
        first, last = np.flatnonzero(solid)[[0, -1]]
        for a, b in runs_of(~solid):  # carried on under a tree or a car, or over a worn spot
            if a > first and b <= last:
                dark = 1 - known[a:b].mean()
                if (b - a) * 0.1 < 0.9:
                    solid[a:b] = True
                elif dark > 0.6 and (b - a) * 0.1 < 25 and not (beat and seen[a:b].any()):
                    out += drawn_line(course, s, d, s[a], s[b - 1] + 0.1, width, color, 'interpreted')
    for a, b in runs_of(solid):
        if (b - a) * 0.1 >= 0.5:
            out += drawn_line(course, s, d, s[a], s[b - 1] + 0.1, width, color, 'measured')
    return out


def tracks(course, chain, sheets, plain=False):
    """The one, two or more lines that run side by side in a chain, each drawn as it is painted."""
    s, d, side, paint, seen, pulse, yellow, clear = table_of(course, chain, sheets)
    if len(s) < 8:
        return []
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
    color = colored(course, s, [d + side[k] for k in keep], clear.mean(1), sheets) if keep else None
    is_yellow = color is not None and color.mean() > 0.5
    if len(keep) == 1:
        prof = sharp if sharp.max() > 0.2 else blunt
        w = breadth(side, prof) or 0.12
        if is_yellow and (w >= 0.27 or np.median([v['w'] for v in chain]) >= 0.3):
            centre = float(side[keep[0]])
            on = np.maximum(seen[:, np.abs(side - centre) < 0.2].max(1), pulse[:, np.abs(side - centre) < 0.2].max(1))
            out = []
            for o in (-0.15, 0.15):
                out += one_track(course, s, d + centre + o, on, clear.mean(1), 0.12, color)
            return out
    out = []
    firm = np.maximum(seen, pulse).max(1) > 0.4
    both = float(min(seen[firm].max(1).mean(), pulse[firm].max(1).mean())) if firm.sum() > 5 else 0.0
    if plain and not (is_yellow and both > 0.15) and not (both > 0.35 and firm.sum() * 0.1 > 8):
        return []  # on a street of houses this is the side of a parked car, not a line
    for k in keep:
        near = np.abs(side - side[k]) < 0.09
        w = breadth(side - side[k], sharp if sharp.max() > 0.2 else blunt) or 0.12
        w = 0.12 if len(keep) > 1 else 0.15 if is_yellow or sharp.max() <= 0.2 else max(0.15, usual_width(min(w - 0.03, 0.6)))
        on = seen[:, near].max(1)
        dim = pulse[:, near].max(1)
        if len(keep) > 1:  # the lidar cannot tell two lines a hand apart: it only helps where the photograph is blind
            on = np.where(clear.mean(1) > 0.6, np.maximum(on, 0.3 * dim), np.maximum(on, dim))
        else:
            on = np.maximum(on, dim)
        out += one_track(course, s, d + side[k], on, clear[:, near].mean(1), w, color)
    return out


def along_streets(marks, courses, grounds, sheets, plain):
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
            made = tracks(courses[k], chain, sheets, plain[k])
            if plain[k] and not made and total > 2.4:
                used |= {v['mark'] for v in chain if v['long'] < 6 and v['w'] < 0.3}
            if made:
                lines += [{**v, 'street': k} for v in made]
                used |= {v['mark'] for v in chain}
    return lines, [m for i, m in enumerate(marks) if i not in used]


# ---------------------------------------------------------------- worn center lines


def risen(h, step=0.05, near=0.45, far=0.8):
    """What stands above both sides of it, across the columns: a line does, the edge of a patch does not."""
    a, b = int(round(near / step)), int(round(far / step))
    side = nd.uniform_filter1d(h, b - a + 1, axis=1, mode='nearest')
    k = (a + b) // 2
    return nd.uniform_filter1d(h, 3, axis=1, mode='nearest') - np.maximum(np.roll(side, k, 1), np.roll(side, -k, 1))


def steady_path(gain, bend=0.3):
    """The way down the rows that gathers most, moving one column a row at the most."""
    n, m = gain.shape
    best, back = gain[0].astype(float), np.zeros((n, m), np.int8)
    for r in range(1, n):
        left, right = np.roll(best, 1) - bend, np.roll(best, -1) - bend
        left[0] = right[-1] = -1e9
        three = np.stack([best, left, right])
        k = three.argmax(0)
        back[r] = np.array([0, -1, 1])[k]
        best = three.max(0) + gain[r]
    out = np.zeros(n, int)
    out[-1] = int(best.argmax())
    for r in range(n - 1, 0, -1):
        out[r - 1] = out[r] + back[r, out[r]]
    return out


def golden(course, off_left, off_right, oneway, sheets, photo, lidar):
    """The yellow lines along one street, also those so worn that they are hardly lighter than the
    road. They still lack blue against the asphalt on both sides, and still send the lidar back: a
    ridge that has both, for ten metres and more, is a yellow line and nothing else is."""
    long, ds, dd = course.line.length, 0.2, 0.05
    s = np.arange(0.3, long - 0.2, ds)
    if len(s) < 40:
        return []
    at = np.clip(np.round(s * course.scale).astype(int), 0, len(course.p) - 1)
    # In the middle third of a street with two directions, by the left edge of one with a single one: nearer
    # the curb a yellow ridge is a white edge line under leaves.
    least = np.maximum(2.8, 0.3 * (off_left + off_right)[at])
    lo, hi = -off_left[at] + (0.3 if oneway else least), off_right[at] - (3.0 if oneway else least)
    hi = np.maximum(hi, lo + 0.2)
    o = np.arange(lo.min() - 0.9, hi.max() + 0.95, dd)
    hue, laser, clear = [], [], []
    for part in np.array_split(np.arange(len(s)), max(1, len(s) // 300)):
        q = course.at(np.repeat(s[part], len(o)), np.tile(o, len(part))).reshape(len(part), len(o), 2)
        f = photo(q).astype(np.float32)
        light = np.maximum(nd.uniform_filter1d(f.mean(2), 31, axis=1, mode='nearest'), 60)
        hue.append((np.minimum(f[..., 0], f[..., 1]) - f[..., 2]) / light)
        laser.append(lidar('i', q).astype(np.float32))
        clear.append(sheets(('clear',), q)[0])
    hue, laser, clear = np.concatenate(hue), np.concatenate(laser), np.concatenate(clear)
    blind = np.isnan(laser)
    run = lambda a, k: nd.uniform_filter1d(a, k, axis=0, mode='nearest')  # noqa: E731
    h = run(risen(hue), 7)
    p = run(risen(np.where(blind, 105, laser)), 7)
    shown = clear > 0.6
    gold = np.where(shown, np.minimum(h / 0.055, np.where(blind, 0.7, p / 12)), 0.3 * np.clip(p / 16, 0, 1)).clip(0, 1)
    inside = (o[None] > lo[:, None]) & (o[None] < hi[:, None])
    gold = np.where(inside, gold, 0)
    sure = np.where(shown & inside, np.minimum(h / 0.055, np.where(blind, 0.7, p / 12)).clip(0, 1), 0)
    found = []
    for _ in range(9):
        path = steady_path(gold - 0.25)
        row = np.arange(len(s))
        have = nd.uniform_filter1d(gold[row, path], 25, mode='nearest')
        on = have > 0.42
        for a, b in runs_of(~on):  # over a worn spot, a side street or a tree
            if a > 0 and b < len(s) and (b - a) * ds < (45 if shown[row[a:b], path[a:b]].mean() < 0.5 else 6):
                on[a:b] = True
        some = False
        for a, b in runs_of(on):
            good = gold[row[a:b], path[a:b]] > 0.4
            if not good.any():
                continue
            a, b = a + int(np.flatnonzero(good)[0]), a + int(np.flatnonzero(good)[-1]) + 1
            seen = shown[row[a:b], path[a:b]].sum() * ds
            firm = (sure[row[a:b], path[a:b]] > 0.6).sum() * ds
            if (b - a) * ds < 9 or firm < max(6, 0.55 * seen) or seen < 0.3 * (b - a) * ds:
                for r, c in zip(range(a, b), path[a:b]):  # flecks: not to be met again
                    gold[r, max(c - 5, 0):c + 6] = 0
                some = True
                continue
            some = True
            k = path[a:b]
            w = gold[row[a:b], k] + 0.02
            d = nd.median_filter(o[k], 31, mode='nearest')
            d = nd.gaussian_filter1d(d * w, 14, mode='nearest') / nd.gaussian_filter1d(w, 14, mode='nearest')
            found.append((s[a:b], d))
            for r, c in zip(range(a, b), k):
                gold[r, max(c - 11, 0):c + 12] = 0
        if not some:
            break
    return found


def relined(course, s, d, sheets, photo, oneway=False):
    """A yellow line found by `golden` drawn as it is painted: single or double, whole or in dashes. Beside
    a median it is single, and what looks like a second one there is the curb."""
    t = np.arange(s[0], s[-1], 0.1)
    d = np.interp(t, s, d)
    side = np.arange(-0.6, 0.601, 0.03)
    k = np.clip(np.round(t * course.scale).astype(int), 0, len(course.p) - 1)
    for again in (0, 1):
        q = course.at(np.repeat(t, len(side)), (d[:, None] + side[None]).ravel()).reshape(len(t), len(side), 2)
        f = photo(q).astype(np.float32)
        light = np.maximum(np.percentile(f.mean(2), 40, axis=1), 60)[:, None]
        lack = (np.minimum(f[..., 0], f[..., 1]) - f[..., 2]) / light + 0.5 * f.mean(2) / light
        rise = lack - np.percentile(lack[:, np.abs(side) > 0.36], 50, axis=1)[:, None]
        clear = sheets(('clear',), q)[0].mean(1)
        rise = np.where(clear[:, None] > 0.6, rise, 0).clip(-0.05, 0.4)
        if again:
            break
        # The middle of the whole mark, over fifteen metres at a time.
        w = np.exp(-(side / 0.3) ** 2)[None] * rise.clip(0)
        num, den = nd.gaussian_filter1d((w * side).sum(1), 50, mode='nearest'), nd.gaussian_filter1d(w.sum(1), 50, mode='nearest')
        d = d + np.where(den > 0.05, num / (den + 1e-6), 0)
    out = []
    size = 400  # a line may be double for a while and single after
    for a in range(0, len(t), size):
        b = len(t) if len(t) - a < 1.5 * size else a + size
        lit = clear[a:b] > 0.6
        prof = rise[a:b][lit].mean(0) if lit.sum() > 20 else np.zeros(len(side))
        prof = nd.gaussian_filter1d(prof, 0.7)
        tops = [j for j in range(8, len(side) - 8) if prof[j] == prof[j - 2:j + 3].max() and prof[j] > max(0.2 * prof.max(), 0.01)]
        first = max(tops, key=lambda j: prof[j], default=None)
        other = [j for j in tops if first is not None and 0.17 < abs(side[j] - side[first]) < 0.42 and prof[min(j, first):max(j, first)].min() < 0.85 * prof[j]]
        if oneway and first is not None:
            pairs = [float(side[first])]
        elif other:
            j = max(other, key=lambda j: prof[j])
            middle, half = float(side[first] + side[j]) / 2, 0.14
            pairs = [middle - half, middle + half]
        elif first is None or breadth_of(side, prof) > 0.3:
            pairs = [-0.14, 0.14]
        else:
            pairs = [float(side[first])]
        level = [nd.uniform_filter1d(rise[a:b][:, np.abs(side - c) < 0.08].mean(1), 7, mode='nearest') for c in pairs]
        usual = max(max(float(np.percentile(v[lit], 70)) for v in level), 0.02) if lit.sum() > 20 else None
        for c, v in zip(pairs, level):
            # Beside a whole line the photograph blurs a little of it over to the other.
            weak = usual is not None and v[lit].mean() < 0.75 * max(w[lit].mean() for w in level)
            share = 1.0 if usual is None else float((v[lit] > (0.62 if weak else 0.4) * usual).mean())
            wide = 0.12 if len(pairs) > 1 else 0.15
            if share > 0.5:  # a whole line, worn or not
                at = [a, *(a + i for i in np.flatnonzero(np.diff(lit.astype(int))) + 1), b]
                parts = []
                for i, j in zip(at[:-1], at[1:]):
                    kind = lit[i - a] or j - i < 25
                    if parts and parts[-1][2] == kind:
                        parts[-1][1] = j
                    else:
                        parts.append([i, j, kind])
                for i, j, kind in parts:
                    out += drawn_line(course, t[a:b], d[a:b] + c, t[i], t[min(j, len(t) - 1)], wide, 'yellow', 'measured' if kind else 'interpreted')
            elif share > 0.08:
                got = one_track(course, t[a:b], d[a:b] + c, np.clip(v / (0.8 * usual), 0, 1), clear[a:b], wide, 'yellow')
                if len(got) > 2 and sum(length(m['p']) for m in got) > 0.1 * (b - a) * 0.1:
                    out += got
        if b == len(t):
            break
    return out


def breadth_of(side, prof):
    over = side[prof > 0.5 * prof.max()] if prof.max() > 0 else side[:0]
    return float(np.ptp(over)) if len(over) else 0.0


def gilded(rows, courses, offs, sheets, photo, lidar, plain_at):
    """The rows with the yellow lines along the streets read again by `golden`, whatever ran there before left out."""
    fresh, tree, seen = [], None, []
    for course, (left, right, oneway) in zip(courses, offs):
        for s, d in golden(course, left, right, oneway, sheets, photo, lidar):
            q = course.at(s, d)
            line = LineString(q[::5]) if len(q) > 10 else LineString(q)
            if seen and shapely.distance(np.array(seen, object), line).min() < 0.4:  # the same line met from the next street
                line = line.difference(unary([g.buffer(0.45) for g in seen]))
                if line.length < 9:
                    continue
                ends = [course.of(np.array(g.coords))[0] for g in getattr(line, 'geoms', [line]) if g.length > 9]
                parts = [(s[(s >= e.min()) & (s <= e.max())], d[(s >= e.min()) & (s <= e.max())]) for e in ends]
            else:
                parts = [(s, d)]
            for a, b in parts:
                if len(a) > 30:
                    seen.append(LineString(course.at(a, b)))
                    fresh += relined(course, a, b, sheets, photo, oneway)
    if not seen:
        return rows
    tree = shapely.STRtree(seen)
    kept = []
    for m in rows:
        mid = Point(*m['p'].mean(0))
        k = tree.query(mid.buffer(0.55), predicate='intersects')
        if m['w'] < 0.7 and any(ran_with(m, seen[int(j)]) for j in k):
            continue
        # On a street of houses only a long yellow line is one, and those are read by now.
        if m['kind'] == 'line' and m['color'] == 'yellow' and plain_at(m['p'].mean(0)):
            continue
        kept.append(m)
    return kept + fresh


def ran_with(m, line):
    far = shapely.distance(shapely.points(m['p']), line)
    a = line.project(Point(*m['p'].mean(0)))
    u, v = line.interpolate(max(a - 0.6, 0)), line.interpolate(a + 0.6)
    return far.max() < 0.75 and off(heading(m['p']), math.degrees(math.atan2(v.y - u.y, v.x - u.x)) % 180) < 14


def unary(shapes):
    return shapely.union_all(np.array(shapes, object))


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


def cleared(rows, edge):
    """Without what is no paint of its own: the pale gutter along a curb, the bits of a line found
    where it crosses a broader mark, and the second reading of the same stroke."""
    from shapely import STRtree

    lines = [LineString(m['p']) for m in rows]
    shapes = [g.buffer(m['w'] / 2 + 0.06, cap_style=2) for g, m in zip(lines, rows)]
    tree, dead = STRtree(shapes), set()
    beside = shapely.distance(shapely.points(np.array([m['p'].mean(0) + u * (m['p'][1] - m['p'][0]) for m in rows for u in (-0.4, 0, 0.4)])), edge).reshape(-1, 3)
    for i in sorted(range(len(rows)), key=lambda i: length(rows[i]['p']) * rows[i]['w']):
        m = rows[i]
        if m['kind'] == 'mark' and m.get('clear', 1) < 0.6:  # flecks of sun under a tree cross one another
            across = sum(1 for j in tree.query(lines[i], predicate='intersects') if j != i and rows[j]['kind'] == 'mark' and off(heading(m['p']), heading(rows[j]['p'])) > 18)
            if across >= 2:
                dead.add(i)
                continue
        if beside[i].max() < (0.5 if m['color'] == 'white' else 0.12) and m['w'] < 0.55:
            dead.add(i)
            continue
        hidden, size = 0.0, length(m['p'])
        for j in tree.query(lines[i]):
            o = rows[j]
            if j == i or j in dead or length(o['p']) * o['w'] < size * m['w']:
                continue
            bend = off(heading(m['p']), heading(o['p']))
            if bend > 18 and o['w'] >= m['w'] * 0.9 or bend < 8:
                hidden += lines[i].intersection(shapes[j]).length
        if hidden > (0.55 if size < 1.5 else 0.75) * size:
            dead.add(i)
    return [m for i, m in enumerate(rows) if i not in dead]


def believed(m, plain):
    """Whether a stroke that stands alone is paint. On the streets of houses only what both the lidar
    and the photograph show is taken, or what either shows beyond doubt."""
    size, strong, both = length(m['p']), max(m['seen'], m['pulse']), min(m['seen'], m['pulse'])
    if m['sides'] > 0.3 and m['w'] < 0.3:
        return False
    if m.get('family') is not None and not plain:
        return strong > 0.5 and size > 0.5
    if m['clear'] < (0.7 if plain else 0.5):
        return m['pulse'] > 0.7 and size > (2.2 if plain else 1.5) and m['sides'] < 0.2
    if plain:
        return size > 1.4 and (both > 0.4 or m['pulse'] > 0.8 and m['w'] > 0.2 and size > 2)
    return size > 0.8 and (both > 0.3 or strong > 0.8 and size > 1.2)


def tidied(marks, lines, plain_at, sheets):
    """Everything that does not run with the street, regular where it is meant to be."""
    marks = evened(marks)
    marks = [m for m in marks if believed(m, plain_at(m['p'].mean(0)))]
    marks = fitted(marks, lines)
    out = []
    for m in marks:
        # The lidar's spot is broad: a line reads 0.15 m wider in it than the photograph shows it.
        w = m['photo'] if m['photo'] and m['seen'] > 0.45 else (m['laser'] - 0.15 if m['laser'] else m['w'])
        w = min(w, m['w'] * 1.4 + 0.05)
        w = usual_width(max(0.1, w - 0.04)) if w < 0.7 else round(float(m['w']), 1)
        t = np.linspace(0.05, 0.95, 24)[:, None]
        u = (m['p'][1] - m['p'][0]) / length(m['p'])
        a, b = sheets.tint(m['p'][0] + t * (m['p'][1] - m['p'][0]), np.repeat([[-u[1], u[0]]], 24, 0))
        m['yellow'] = float(m['clear'] > 0.5 and b.sum() > 100 and a.sum() / b.sum() > 0.27)
        row = {'p': m['p'], 'w': w, 'color': 'yellow' if m['yellow'] > 0.45 else 'white', 'sure': 'measured', 'kind': 'mark', 'family': m.get('family'), 'clear': m['clear']}
        if row['color'] == 'yellow' and length(m['p']) > 7 and w >= 0.3:  # a center line is two lines a hand apart
            out += [{**row, 'w': 0.12, 'p': m['p'] + o * np.array([-u[1], u[0]])} for o in (-0.15, 0.15)]
        else:
            out.append(row)
    return out


def proof(m, lidar):
    """How much brighter a stroke sends the lidar back than the road round it, and how much of that
    road is dark or unseen, as it is under leaves."""
    a, b = m['p']
    size = length(m['p'])
    u = (b - a) / size
    n = np.array([-u[1], u[0]])
    t = a + np.arange(0.1, max(size - 0.1, 0.2), 0.1)[:, None] * u
    core = lidar('i', t[:, None] + np.array([-0.05, 0, 0.05])[None, :, None] * n)
    r = np.arange(0.5, 1.55, 0.15) + m['w'] / 2
    q = t[:, None] + np.concatenate([r, -r])[None, :, None] * n
    side, count = lidar('i', q), np.nan_to_num(lidar('w', q))
    v = side[(count > 3) & ~np.isnan(side)]
    if len(v) < 20 or np.isnan(core).all():
        return None, 1.0
    road = np.percentile(v, 40)
    return float(np.nanmedian(np.nanmax(core, 1)) - road), float((v < road - 28).mean() + (count <= 3).mean())


def proved(rows, plain_at, lidar, photo, edge):
    """Only the strokes that both surveys bear out. The lidar reads the road two years after the
    photograph and with other cars on it, so the outline of a parked car shows in one of them only, and
    under a tree what looks like a stroke is mostly the gaps between leaves: there the road round a
    stroke must read as calm as open road does."""
    kept = []
    for m in sorted(rows, key=lambda m: tuple(np.floor(m['p'].mean(0) / 100))):  # square by square, as the rasters lie
        a, b = m['p']
        ends = np.array([a, b, (a + b) / 2])
        ring = ends[:, None] + 0.7 * np.array([[1, 0], [-1, 0], [0, 1], [0, -1]])[None]
        if photo(ring).max(-1).min() < 3:  # the rim of the photograph
            continue
        if m['sure'] != 'measured':
            kept.append(m)
            continue
        plain = plain_at((a + b) / 2)
        rise, rough = proof(m, lidar)
        clear = m.get('clear', 1)
        if m['kind'] == 'line' and not plain:
            kept.append(m)
            continue
        if rise is None:
            if clear > 0.6 and not plain:
                kept.append(m)
            continue
        broad = rise > 75 and rough < 0.25 and length(m['p']) > 2.5 and not plain  # a bar under a tree
        if clear < 0.6 and (rise < 28 or rough > 0.12) and not broad:
            continue
        if m['kind'] == 'mark' and m['color'] == 'yellow' and rise < 70:  # only tinged by what stood beside it
            m = {**m, 'color': 'white'}
        if rough < 0.3 and rise < 14 or plain and (rise < 25 or rough > 0.35 and m['w'] < 0.4):
            continue
        if plain and shapely.distance(shapely.points(ends), edge).max() < 0.9 and m['w'] < 0.55:  # the gutter
            continue
        kept.append(m)
    # On a street of houses a line is carried on only from one that was proved.
    sure = [LineString(m['p']) for m in kept if m['sure'] == 'measured']
    tree = shapely.STRtree(sure)
    return [m for m in kept if m['sure'] == 'measured' or not plain_at(m['p'].mean(0)) or len(tree.query(LineString(m['p']).buffer(1.0), predicate='intersects'))]


def agreed(rows):
    """The bars of one crossing or one buffer have one color, whatever a tinge makes of one of them."""
    marks = [i for i, m in enumerate(rows) if m['kind'] == 'mark']
    mids = np.array([rows[i]['p'].mean(0) for i in marks])
    if not len(mids):
        return rows
    tree = shapely.STRtree(shapely.points(mids))
    out = list(rows)
    for n, i in enumerate(marks):
        m = rows[i]
        by = [rows[marks[k]] for k in tree.query(Point(*mids[n]).buffer(3.2), predicate='intersects') if k != n]
        by = [o['color'] for o in by if off(heading(o['p']), heading(m['p'])) < 12 and 0.6 < length(o['p']) / length(m['p']) < 1.7]
        other = 'white' if m['color'] == 'yellow' else 'yellow'
        if by.count(other) >= 2 and by.count(other) > 2 * by.count(m['color']):
            out[i] = {**m, 'color': other}
    return out


# ---------------------------------------------------------------- arrows


def straight(high, head, half, shaft):
    """An arrow that points ahead: its height, the length and half the breadth of its head, half that of its shaft."""
    top, neck = high / 2, high / 2 - head
    return np.array([(0, top), (half, neck), (shaft, neck + 0.06), (shaft, -top), (-shaft, -top), (-shaft, neck + 0.06), (-half, neck)])


# Drawn off six of them in the photograph, in metres, to the right and ahead as the driver sees them.
LEFT = np.array([(-1.01, 0.37), (-0.24, 1.24), (-0.14, 1.26), (-0.32, 0.47), (-0.11, 0.52), (0.12, 0.53), (0.36, 0.47), (0.58, 0.35), (0.78, 0.16), (0.92, -0.13), (0.99, -0.48), (1.01, -0.87),
                 (1.02, -1.27), (0.62, -1.24), (0.62, -0.84), (0.58, -0.51), (0.48, -0.28), (0.33, -0.15), (0.15, -0.1), (-0.05, -0.07), (-0.24, -0.04), (-0.14, -0.7), (-0.22, -0.7)])
ARROWS = {'left': LEFT, 'right': LEFT[::-1] * [-1, 1], 'ahead': straight(3.0, 1.6, 0.5, 0.16), 'bicycle': straight(1.87, 0.87, 0.31, 0.125)}
FINE = 0.08


def shape_of(name, degrees=0.0, scale=1.0, back=False):
    a = math.radians(degrees)
    return ARROWS[name] * scale @ np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]) * (-1 if back else 1)


@lru_cache(maxsize=None)
def stencil(name, degrees, scale, back):
    """An arrow as a small picture, its rows ahead along the street and its columns to the right."""
    p = shape_of(name, degrees, scale, back)
    reach, k = np.abs(p).max(0) + 0.3, 8
    w, h = (2 * reach / FINE).astype(int)
    im = np.zeros((h * k, w * k), np.float32)
    cv2.fillPoly(im, [np.round((p + [w * FINE / 2, h * FINE / 2]) / FINE * k).astype(np.int32)], 1.0)
    return cv2.GaussianBlur(cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA), (0, 0), 0.7)


def whiteness(q, photo, lidar):
    """How plainly white paint lies at points (rows, columns, 2), by the photograph and the lidar together. Both
    are read as steps above the ground around, so that paint on pale worn asphalt counts as much as on dark."""
    v = photo(q).min(-1).clip(0, 255).astype(np.uint8)
    i = np.nan_to_num(lidar('i', q - np.array(SHIFT))).clip(0, 255).astype(np.uint8)
    base, calm = cv2.medianBlur(v, 25).astype(np.float32), cv2.medianBlur(i, 25).astype(np.float32)
    seen = np.clip((v - base * 1.04 - 3) / (0.14 * base + 6), 0, 1)
    return (0.6 * seen + 0.4 * np.clip((i - calm - 8) / 34, 0, 1)).astype(np.float32)


def barbed(p, w):
    """Whether an arrow that points ahead has a head, or is only a dash of a lane line: both barbs are painted,
    the asphalt right behind them is not, and no line runs on from either end. The arrow comes in cells of the
    picture, column and row."""
    tip, one, near, last, end, far, two = p
    neck, tail = (near + far) / 2, (last + end) / 2
    back = (tail - neck) / np.hypot(*(tail - neck)) * 0.28 / FINE
    at = [e * 0.62 + tip * 0.18 + neck * 0.2 for e in (one, two)] + [e * 0.75 + neck * 0.25 + back for e in (one, two)] + [neck * 0.5 + tail * 0.5]
    u = -back / np.hypot(*back) / FINE
    at += [tip + u * k for k in (0.35, 0.5, 0.65)] + [tail - u * k for k in (0.3, 0.45, 0.6)]
    v = nd.map_coordinates(w, np.array(at)[:, ::-1].T, order=1, mode='nearest')
    return min(v[:2]) - max(v[2:4]) > 0.15 and v[4] > 0.25 and v[5:8].mean() < 0.3 and v[8:].mean() < 0.3


def arrows(course, photo, lidar, half=11.0, least=0.6):
    """The arrows on the lanes of a street: [{ring, turn, like}]. The street is laid out flat a hundred metres at
    a time and every kind of arrow is laid over it, both ways, a little turned and a little larger or smaller."""
    long, found = course.line.length, []
    d = np.arange(-half, half, FINE)
    for a in np.arange(0, max(long - 3, 1), 100):
        s = np.arange(a, min(a + 106, long), FINE)
        q = course.at(np.repeat(s, len(d)), np.tile(d, len(s))).reshape(len(s), len(d), 2)
        w = whiteness(q, photo, lidar)
        soft = cv2.blur(w, (3, 3))
        for name in ARROWS:
            for back in (False, True):
                for degrees in (-12, -6, 0, 6, 12):
                    for scale in (0.88, 1.0, 1.12):
                        t = stencil(name, degrees, scale, back)
                        if min(w.shape[0] - t.shape[0], w.shape[1] - t.shape[1]) < 2:
                            continue
                        r = cv2.matchTemplate(w, t, cv2.TM_CCOEFF_NORMED)
                        h, b = t.shape
                        mean = cv2.boxFilter(w, -1, (b, h), anchor=(0, 0))[:r.shape[0], :r.shape[1]]
                        square = cv2.boxFilter(w * w, -1, (b, h), anchor=(0, 0))[:r.shape[0], :r.shape[1]]
                        r[square - mean * mean < 0.01] = 0  # where nothing is painted anything looks like anything
                        for _ in range(12):
                            i, j = np.unravel_index(np.argmax(r), r.shape)
                            if r[i, j] < least:
                                break
                            m, n = i + t.shape[0] / 2, j + t.shape[1] / 2
                            if name in ('left', 'right') or barbed(shape_of(name, degrees, scale, back) / FINE + [n, m], soft):
                                found.append((float(r[i, j]), name, back, degrees, scale, a + m * FINE, -half + n * FINE))
                            r[max(0, i - 20):i + 20, max(0, j - 14):j + 14] = -1
    out = []
    for like, name, back, degrees, scale, s, d in sorted(found, reverse=True):
        k = int(np.clip(round(s * course.scale), 0, len(course.p) - 1))
        at, p = course.at(s, d).reshape(2), shape_of(name, degrees, scale, back)
        ring = at + p[:, :1] * course.n[k] + p[:, 1:] * course.t[k]
        kind = name in ('left', 'right')
        if all(np.hypot(*(o['at'] - at)) > 1.6 or (o['turn'] in ('left', 'right')) != kind for o in out):
            out.append({'ring': ring, 'turn': name, 'like': like, 'at': at})
    return out


def arrow_at(at, ahead, turn, photo, lidar):
    """One arrow fitted near a point where it was seen by eye, ahead being the way its lane runs."""
    t = np.array(ahead) / np.hypot(*ahead)
    n, d, best = np.array([-t[1], t[0]]), np.arange(-3.2, 3.2, FINE), (-1,)
    q = np.array(at) + d[None, :, None] * n + d[:, None, None] * t
    w = whiteness(q, photo, lidar)
    for degrees in range(-20, 21, 5):
        for scale in (0.8, 0.88, 1.0, 1.12):
            r = cv2.matchTemplate(w, stencil(turn, degrees, scale, False), cv2.TM_CCOEFF_NORMED)
            i, j = np.unravel_index(np.argmax(r), r.shape)
            if r[i, j] > best[0]:
                h, b = stencil(turn, degrees, scale, False).shape
                best = float(r[i, j]), degrees, scale, d[0] + (i + h / 2) * FINE, d[0] + (j + b / 2) * FINE
    p, c = shape_of(turn, best[1], best[2]), np.array(at) + best[3] * t + best[4] * n
    return {'ring': c + p[:, :1] * n + p[:, 1:] * t, 'turn': turn, 'like': best[0], 'at': c}


def without_scraps(rows, signs, sheets):
    """The strokes without those that are no line of their own: the pieces of the arrows, which are drawn whole
    now, the strokes of letters, and short marks that stand alone, as the bits of a symbol, the rim of a
    manhole's cover and the side of a car do."""
    heads = [Polygon(a['ring']).buffer(0.3) for a in signs]
    boxes = shapely.STRtree(heads) if heads else None
    lines = [LineString(m['p']) for m in rows]
    tree, bearing, out = shapely.STRtree(lines), [heading(m['p']) for m in rows], []
    small = [m['kind'] != 'hand' and g.length < 2.9 and m['w'] < 0.36 for m, g in zip(rows, lines)]

    def lies_by(i, j):  # like the uprights of two letters
        a, b = rows[i]['p'], rows[j]['p']
        u = (a[1] - a[0]) / (length(a) + 1e-9)
        across = abs((b.mean(0) - a.mean(0)) @ [-u[1], u[0]])
        along = abs((b.mean(0) - a.mean(0)) @ u)
        return off(bearing[i], bearing[j]) < 20 and 0.12 < across < 0.85 and along < 0.45 * min(length(a), length(b)) + 0.2

    for i, (m, g) in enumerate(zip(rows, lines)):
        if m['kind'] == 'hand':
            out.append(m)
            continue
        size = g.length
        if boxes is not None and size < 3.4 and any(g.intersection(heads[j]).length > 0.6 * size for j in boxes.query(g, predicate='intersects')):
            continue
        near = [int(j) for j in tree.query(g.buffer(3.2), predicate='intersects') if j != i]
        if small[i] and m['kind'] == 'mark':
            beside = [j for j in near if small[j] and rows[j]['kind'] == 'mark' and lies_by(i, j)]
            if len(beside) >= 2 or any(sum(small[k] and k != j and lies_by(j, k) for k in near) >= 2 for j in beside):
                continue
        # A short thick piece along a line is that line, blurred by the shade of a tree.
        middle = g.interpolate(0.5, normalized=True)
        if m['kind'] == 'mark' and size < 3.5 and any(rows[j]['kind'] != 'mark' and off(bearing[i], bearing[j]) < 20 and (
                lines[j].distance(g) < 0.3 and off(bearing[i], bearing[j]) < 16 if rows[j]['w'] < 0.6 * m['w'] else lines[j].length > size and lines[j].distance(middle) < 0.35) for j in near):
            continue
        if m['kind'] == 'mark' and size < 4.2:
            kin = [j for j in near if rows[j]['kind'] == 'mark' and off(bearing[i], bearing[j]) < 14 and 0.55 < lines[j].length / size < 1.8 and abs(rows[j]['w'] - m['w']) < 0.25]
            if len(kin) < 2 and not any(lines[j].length > 2.2 and lines[j].distance(g) < 0.35 for j in near):
                # Alone and short it is nothing; alone and longer it has to be seen, not only guessed under a tree.
                if size < 2.0 or sheets(('clear',), m['p'][0] + np.linspace(0, 1, 9)[:, None] * (m['p'][1] - m['p'][0]))[0].mean() < 0.6:
                    continue
        out.append(m)
    return out


def framed(rows, reach=1.7):
    """The marks with the color of the lines that hold them: a slanted bar between two yellow lines is yellow
    however pale it has worn, and a yellow piece in the course of a white line is white."""
    long = [m for m in rows if m['kind'] in ('line', 'hand') and length(m['p']) > 1.2 and m['w'] < 0.3]
    lines = [LineString(m['p']) for m in long]
    tree = shapely.STRtree(lines)

    def met(at, go):
        """The color of the first line on the way from the end of a mark outward."""
        ray = LineString([at - 0.35 * go, at + reach * go])
        some = [(lines[j].intersection(ray).distance(Point(*(at - 0.35 * go))), long[j]['color']) for j in tree.query(ray, predicate='intersects')]
        return min(some)[1] if some else None

    out = []
    for m in rows:
        if m['kind'] == 'mark' and 0.6 < length(m['p']) < 9:
            u = (m['p'][1] - m['p'][0]) / length(m['p'])
            a, b = met(m['p'][0], -u), met(m['p'][1], u)
            if a == b and a is not None and a != m['color']:
                m = {**m, 'color': a}
            elif m['color'] == 'yellow':
                near = [j for j in tree.query(LineString(m['p']).buffer(0.8), predicate='intersects') if off(heading(lines[j].coords), heading(m['p'])) < 9]
                near = [j for j in near if shapely.distance(shapely.points(m['p']), lines[j]).min() < 0.5]
                if near and all(long[j]['color'] == 'white' for j in near):
                    m = {**m, 'color': 'white', 'w': min(m['w'], 0.3)}
        out.append(m)
    return out
