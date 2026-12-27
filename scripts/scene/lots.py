"""The parking lots, and every car that stood on the island while it was measured.

  python scripts/scene/lots.py find       the cars in the lidar, square by square
  python scripts/scene/lots.py            the rows of stalls set in order, the cars, data/scene/grounds-2026.json

**The cars** are a snapshot, like everything the map shows of one day. The lidar of January 2025 has some 190 returns to the square
meter: a car is a block of 4 to 6 m by 2 m on paving where no pulse reached the ground, a meter and a half to two high, smooth on
top. Its length, height and the lie of its hood say what it is (a saloon, a tall one, a pickup) and which way it faces, and how strongly
its roof sends the pulse back whether its paint is pale, middling or dark. Which color it is of those is not known and is
given by chance (`paint`, 0 to 99, as src/atlas/cars.ts counts them). The big lots were nearly empty that day and full on the working day of the
photograph, so in every marked stall the photograph is asked too: the stall is taken where most of it differs from the paving
round it, and the car has the color that was seen.

**The stalls**: grounds.py reads the painted lines one by one. In a row they lie side by side at one pitch, so a row is fitted to them, the
lines that are missing under a tree or a car are filled in (`estimated`), and what lies across a row and in no line of it, the stroke
of an arrow or the trim of a car, is left out.
"""
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage as nd
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud as K  # noqa: E402
import common as C  # noqa: E402

C.DATA = Path(__file__).resolve().parents[2] / 'data/scene'
WORK = Path('.local/grounds')
FOUND = WORK / 'cars.json'
LIDAR = {'source': 'usgs-lidar-2025', 'date': '2025-01'}
PHOTO = {'source': 'county-aerial-2023', 'date': '2022-12'}
CELL, PAD, SIDE = 0.1, 6, 100
SIZES = ((4.7, 1.85), (5.0, 1.95), (5.7, 2.0), (4.3, 1.75))     # the bodies a car is tried with, meters


def shape(ring, holes=()):
    g = Polygon(C.metres(ring), [C.metres(h) for h in holes or () if len(h) > 3])
    return g if g.is_valid else g.buffer(0)


def read(name):
    return json.loads((C.DATA / name).read_text())


def floors():
    """All paving and every street: the only ground a car stands on."""
    rows = [p for p in read('grounds-2026.json')['paving'] if p['use'] not in ('pool-deck', 'court')]
    for f in [C.DATA / 'grounds-by-hand-2026.json', *sorted((C.DATA / 'places').glob('*.json'))]:
        part = json.loads(f.read_text())
        rows += [p for p in part.get('grounds', part).get('paving', []) if p['use'] != 'pool-deck']
    return [shape(p['ring'], p.get('holes')) for p in rows], [shape(p['ring'], p.get('holes')) for p in read('streets-2026.json')['roads']['rows']]


def disc(r):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def cars_in(x0, z0, floor, tree):
    """The cars of one square of 100 m."""
    left, top_ = x0 - PAD, z0 - PAD
    side = SIDE + 2 * PAD
    n, half = int(side / CELL), int(side / CELL) // 2
    p = K.load(left, top_, left + side, top_ + side)
    near = [floor[i] for i in tree.query(box(left, top_, left + side, top_ + side))]
    if len(p['x']) < 5000 or not near:
        return []
    i, j = ((p['x'] - left) / CELL).astype(int).clip(0, n - 1), ((p['z'] - top_) / CELL).astype(int).clip(0, n - 1)
    k, q = j * n + i, (j // 2) * half + i // 2
    low = p['c'] == 2
    total, many = (cv2.GaussianBlur(a.reshape(half, half).astype(np.float32), (0, 0), 3) for a in (np.bincount(q[low], p['y'][low], half * half), np.bincount(q[low], minlength=half * half)))
    ground = np.where(many > 1e-3, total / np.maximum(many, 1e-3), np.nan)
    bad = np.isnan(ground)
    ground = ground[tuple(nd.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    up = p['y'] - ground.ravel()[q]
    body = (up > 0.3) & (up < 2.6) & (p['c'] != 6) & (p['c'] != 7) & (p['n'] == p['of'])
    top, bright = np.zeros(n * n, np.float32), np.zeros(n * n, np.float32)
    np.maximum.at(top, k[body], up[body])
    np.maximum.at(bright, k[body & (up > 1)], p['i'][body & (up > 1)])
    top, bright = top.reshape(n, n), bright.reshape(n, n)
    pave = np.zeros((n, n), np.uint8)
    for g in near:
        for e in getattr(g, 'geoms', [g]):
            if not e.is_empty:
                cv2.fillPoly(pave, [np.round((np.array(e.exterior.coords) - [left, top_]) / CELL * 16 - 8).astype(np.int32)], 1, shift=4)
    pave = cv2.dilate(pave, np.ones((9, 9), np.uint8))
    # What stands on the ground is where no pulse reached it: the glass and the dark paint of a car send nothing back.
    reached = (np.bincount(k[np.abs(up) < 0.17], minlength=n * n).reshape(n, n) > 0).astype(np.uint8)
    solid = 1 - cv2.morphologyEx(reached, cv2.MORPH_CLOSE, disc(3))
    # Nor is the ground under a roof.
    roof = (np.bincount(k[(up > 2.8) & (p['c'] == 6)], minlength=n * n).reshape(n, n) > 0).astype(np.uint8)
    solid = cv2.morphologyEx(solid & (1 - cv2.dilate(roof, disc(2))), cv2.MORPH_OPEN, disc(6))

    def tried(x, z, way, long, wide):
        """How full a body is that lies so, against a rim round it that should be empty."""
        u, v = np.meshgrid(np.arange(-long / 2 - 0.35, long / 2 + 0.36, CELL), np.arange(-wide / 2 - 0.35, wide / 2 + 0.36, CELL))
        c, s = math.cos(way), math.sin(way)
        a, b = ((x - left + u * c - v * s) / CELL).astype(int), ((z - top_ + u * s + v * c) / CELL).astype(int)
        if a.min() < 0 or b.min() < 0 or a.max() >= n or b.max() >= n:
            return -1, None
        within = (np.abs(u) <= long / 2) & (np.abs(v) <= wide / 2)
        d = solid[b, a]
        return float(d[within].mean() - 1.1 * d[~within].mean()), (u, v, a, b, within)

    def settle(x, z, way):
        best = max((tried(x, z, way, *size)[0], x, z, way, *size) for size in SIZES)
        if best[0] < 0.3:
            return None
        for step, turn in ((0.4, 0.1), (0.2, 0.05), (0.1, 0.03)):
            _, x, z, way, long, wide = best
            c, s = math.cos(way), math.sin(way)
            moved = [(x + a * step * c - b * step * s, z + a * step * s + b * step * c, way + t * turn) for a in (-1, 0, 1) for b in (-1, 0, 1) for t in (-1, 0, 1)]
            best = max([best] + [(tried(*m, long, wide)[0], *m, long, wide) for m in moved])
        _, x, z, way, _, _ = best
        return max((tried(x, z, way, *size)[0], x, z, way, *size) for size in SIZES)

    out = []
    names, _ = nd.label(solid)
    for a, where in enumerate(nd.find_objects(names), 1):
        mine = names[where] == a
        area = mine.sum() * CELL * CELL
        if not 3.5 < area < 400:
            continue
        yy, xx = np.nonzero(mine)
        cells = np.column_stack([xx + where[1].start, yy + where[0].start]).astype(np.float32)
        if pave[cells[:, 1].astype(int), cells[:, 0].astype(int)].mean() < 0.3:
            continue
        (cx, cy), (w, h), turn = cv2.minAreaRect(cells)
        way = math.radians(turn + (90 if h > w else 0))
        single = max(w, h) * CELL < 6.6 and min(w, h) * CELL < 2.9
        starts = [(left + cx * CELL, top_ + cy * CELL, way)] if single else [(left + x * CELL, top_ + y * CELL, t) for x, y in cells[::37] for t in (way, way + math.pi / 2)]
        taken = []
        for one in sorted((s for s in (settle(*at) for at in starts) if s), reverse=True):
            if one[0] < 0.6:
                break
            if all(math.hypot(one[1] - t[1], one[2] - t[2]) > 1.9 for t in taken):
                taken.append(one)
        for full, x, z, way, long, wide in taken:
            _, (u, v, a_, b_, within) = tried(x, z, way, long, wide)
            t = np.where(within, top[b_, a_], 0)
            on = t > 0
            if on.sum() < 30 or not (x0 <= x < x0 + SIDE and z0 <= z < z0 + SIDE):
                continue
            # Its height along its length, in ten parts, and how uneven it is within half a meter.
            part = np.floor((u / long + 0.5) * 10).clip(0, 9).astype(int)
            along = [round(float(np.median(t[on & (part == m)])), 2) if (on & (part == m)).sum() > 2 else 0 for m in range(10)]
            rough = [np.std(t[on & (part == m) & (np.abs(v) < 0.6)]) for m in range(10) if (on & (part == m) & (np.abs(v) < 0.6)).sum() > 4]
            glint = bright[b_, a_][within & (bright[b_, a_] > 0)]
            out.append({'x': round(x, 2), 'z': round(z, 2), 'way': round(way, 3), 'L': long, 'W': wide, 's': round(full, 2), 'h95': round(float(np.percentile(t[on], 95)), 2), 'along': along, 'rough': round(float(np.mean(rough)) if rough else 9, 3), 'veg': 0, 'on': round(float(on[within].mean()), 2), 'glint': round(float(np.median(glint)) if len(glint) else 0, 1), 'pave': round(float(pave[b_, a_][within].mean()), 2)})
    return out


def find():
    paving, roads = floors()
    floor = paving + roads
    tree = STRtree(floor)
    whole = np.array([g.bounds for g in floor if not g.is_empty])
    x0, z0, x1, z1 = (int(math.floor(v / SIDE)) * SIDE for v in (whole[:, 0].min(), whole[:, 1].min(), whole[:, 2].max(), whole[:, 3].max()))
    found = []
    for x in range(x0, x1 + 1, SIDE):
        for z in range(z0, z1 + 1, SIDE):
            found += cars_in(x, z, floor, tree)
        print(x, len(found), flush=True)
    FOUND.write_text(json.dumps(found, default=float))


# --- the stalls ---------------------------------------------------------------------------------
PITCH = (2.05, 3.75)        # how wide a bay is, from line to line, meters


def pixels(x0, z0, x1, z1, year='2023'):
    return aerial.load(x0, z0, x1, z1, year).astype(np.float32)


class Row:
    """Bays side by side: the way their lines run, and where the lines cross the row."""

    def __init__(self, lines):
        d = np.array([b - a for a, b in lines])
        size = np.hypot(*d.T)
        turn = np.arctan2(d[:, 1], d[:, 0]) * 2
        turn = math.atan2((size * np.sin(turn)).sum(), (size * np.cos(turn)).sum()) / 2
        self.u, self.v = np.array([math.cos(turn), math.sin(turn)]), np.array([-math.sin(turn), math.cos(turn)])
        ends = np.array([[a @ self.u, b @ self.u] for a, b in lines])
        self.low, self.high, self.t = ends.min(1), ends.max(1), np.array([(a + b) @ self.v / 2 for a, b in lines])
        self.size = size


def rows_of(lines):
    """The lines that lie side by side, a row to a list of their numbers."""
    a, b = np.array([l[0] for l in lines]), np.array([l[1] for l in lines])
    d, m = b - a, (a + b) / 2
    size = np.hypot(*d.T)
    u = d / size[:, None]
    turn = np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 180
    over = list(range(len(lines)))

    def top(i):
        while over[i] != i:
            over[i] = i = over[over[i]]
        return i

    for i in range(len(lines)):
        away = m - m[i]
        along, across = away @ u[i], np.abs(away @ np.array([-u[i][1], u[i][0]]))
        same = np.abs((turn - turn[i] + 90) % 180 - 90)
        beside = (same < 9) & (across > 0.9) & (((across < 3.8) & (np.abs(along) < 3.2)) | ((across < 9.5) & (np.abs(along) < 1.2) & (same < 5)))
        for j in np.nonzero(beside)[0]:
            over[top(i)] = top(int(j))
    out = {}
    for i in range(len(lines)):
        out.setdefault(top(i), []).append(i)
    return list(out.values())


def ordered(stalls, lots):
    """The rows of bays set in order: the lines to paint, and every bay between two of them."""
    lines = [np.array(C.metres(s['line']))[[0, -1]] for s in stalls]
    parts = []
    for k, (a, b) in enumerate(lines):
        # A line down two rows that stand head to head is two.
        n = max(1, round(float(np.hypot(*(b - a))) / 5.6)) if np.hypot(*(b - a)) > 8.2 else 1
        parts += [(np.array([a + (b - a) * i / n, a + (b - a) * (i + 1) / n]), k) for i in range(n)]
    done, bays, dropped = [], [], 0
    for name, group in enumerate(rows_of([p[0] for p in parts])):
        r = Row([parts[i][0] for i in group])
        whose = [parts[i][1] for i in group]
        if len(group) < 3:
            for i in group:
                line, k = parts[i]
                if np.hypot(*(line[1] - line[0])) > 3.4:
                    done.append((line, 'measured', k, name, None))
                else:
                    dropped += 1
            continue
        # The ends of the row's lines, as they step along where the bays are slanted.
        long = np.percentile(r.size, 80)
        full = r.size > long * 0.78
        slope = [0.0, 0.0]
        if full.sum() > 3 and np.ptp(r.t[full]) > 5:
            # The two ends run along one line each: the middle of the steepness between every two of them.
            i, j = np.triu_indices(full.sum(), 1)
            dt = r.t[full][j] - r.t[full][i]
            ok = np.abs(dt) > 2
            slope = [float(np.median((e[full][j] - e[full][i])[ok] / dt[ok])) for e in (r.low, r.high)]
            # Bays stand square to their row or at one slant to it, both ends alike.
            slope = [float(np.mean(slope))] * 2 if abs(slope[0] - slope[1]) < 0.2 and abs(np.mean(slope)) > 0.2 else [0.0, 0.0]
        off = [float(np.median((e - k * r.t)[full])) for e, k in zip((r.low, r.high), slope)]
        order = np.argsort(r.t)
        at = []
        for i in order:
            far = max(abs(r.low[i] - off[0] - slope[0] * r.t[i]) - 0.6, 0) + max(abs(r.high[i] - off[1] - slope[1] * r.t[i]) - 0.6, 0)
            good = r.size[i] / long - far * 0.15
            if at and r.t[i] - at[-1][0] < 0.95:
                # Two readings of one line, or a stroke of something else beside it: the one that fits the row stays.
                if good > at[-1][1]:
                    at[-1] = [r.t[i], good, whose[i]]
                continue
            at.append([r.t[i], good, whose[i]])
        gaps = np.diff([t for t, _, _ in at])
        usual = np.median(gaps[(gaps > PITCH[0]) & (gaps < PITCH[1])]) if ((gaps > PITCH[0]) & (gaps < PITCH[1])).any() else 2.75
        # A short stroke that stands at no bay's width from its neighbors is an arrow or a car's edge.
        keep = []
        for i, (t, good, k) in enumerate(at):
            near = [abs(t - at[j][0]) for j in (i - 1, i + 1) if 0 <= j < len(at)]
            fits = any(abs(d / usual - round(d / usual)) < 0.16 and round(d / usual) in (1, 2, 3) or 1.2 < d < 1.9 and good > 0.6 for d in near)
            if good > 0.75 or (good > 0.25 and fits):
                keep.append([t, k])
            else:
                dropped += 1
        where = []
        for i, (t, k) in enumerate(keep):
            if i:
                d = t - where[-1][0]
                n = round(d / usual)
                if 2 <= n <= 5 and abs(d / n - usual) < 0.35:
                    where += [[where[-1][0] + d / n * j, None] for j in range(1, n)] if n > 1 else []
            where.append([t, k])
        # One pitch down each run of like bays: what is left of a line is a few hands off where it was painted.
        i = 0
        while i < len(where):
            j = i
            while j + 1 < len(where) and abs(where[j + 1][0] - where[j][0] - usual) < 0.4:
                j += 1
            if j - i >= 3:
                fit = np.polyfit(np.arange(i, j + 1), [w[0] for w in where[i:j + 1]], 1)
                for k in range(i, j + 1):
                    where[k][0] = float(np.polyval(fit, k)) if abs(np.polyval(fit, k) - where[k][0]) < 0.45 else where[k][0]
            i = max(j, i + 1)
        place = lambda t, k: r.v * t + r.u * (off[k] + slope[k] * t)
        inside = lambda t: any(lots[i].buffer(1.2).covers(Point(*(place(t, 0) + place(t, 1)) / 2)) for i in LOTS.query(Point(*(place(t, 0) + place(t, 1)) / 2).buffer(2)))
        line = [(t, k) for t, k in where if k is not None or inside(t)]
        for t, k in line:
            done.append((np.array([place(t, 0), place(t, 1)]), 'measured' if k is not None else 'estimated', k, name, r.u))
        for (s, _), (t, _) in zip(line, line[1:]):
            if PITCH[0] < t - s < 4.3 and inside((s + t) / 2):
                bays.append({'middle': (place((s + t) / 2, 0) + place((s + t) / 2, 1)) / 2, 'way': r.u, 'long': float(off[1] - off[0] + (slope[1] - slope[0]) * (s + t) / 2), 'wide': float(t - s), 'row': name})
    print(len(stalls), 'lines read,', dropped, 'left out;', len(done), 'painted,', sum(d[1] == 'estimated' for d in done), 'of them filled in;', len(bays), 'bays')
    return done, bays


# --- the cars -----------------------------------------------------------------------------------
# What a bay with a car in it looks like in the photograph, fitted to 154 bays judged by eye (six in seven come out as they were
# judged): much edge, an edge down either flank, not green and not evenly pale. Weights, means and spreads of `looks`.
TAKEN = ([1.36, 0.02, -0.94, 0.0, 0.94, -0.49, -1.17], [4.19, 26.87, 3.58, 0.59, 6.79, 135.3], [2.57, 16.86, 4.46, 0.24, 4.73, 41.15])


def rectified(bay, year='2023', long=6.4, wide=3.2, k=20):
    """The photograph of one bay, turned so that its lines run across the picture, `k` pixels to the meter."""
    (x, z), u, r = bay['middle'], bay['way'], 5
    im = aerial.load(x - r, z - r, x + r, z + r, year)
    s, v = im.shape[0] / (2 * r), np.array([-u[1], u[0]])
    o = np.array([r, r]) - u * long / 2 - v * wide / 2
    m = np.float32([[u[0] * s / k, v[0] * s / k, o[0] * s], [u[1] * s / k, v[1] * s / k, o[1] * s]])
    return cv2.warpAffine(im, m, (int(long * k), int(wide * k)), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)


def looks(p):
    h, w = p.shape[:2]
    gray = cv2.cvtColor(p, cv2.COLOR_RGB2GRAY).astype(np.float32)
    g = cv2.GaussianBlur(gray, (0, 0), 1.5)
    part = (slice(int(h * .22), int(h * .78)), slice(int(w * .14), int(w * .86)))
    edge = np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3)[part], cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)[part]) / 8
    c = p.astype(np.float32)
    green = float((c[..., 1] - (c[..., 0] + c[..., 2]) / 2)[:, int(w * .1):int(w * .9)].mean())
    g = cv2.GaussianBlur(gray, (0, 0), 2)
    fine = g - cv2.GaussianBlur(g, (0, 0), 14)
    k, even = int(h * .34), []
    for o in range(-8, 9, 2):
        a, b = fine[h // 2 + o - k:h // 2 + o, int(w * .12):int(w * .88)], fine[h // 2 + o:h // 2 + o + k, int(w * .12):int(w * .88)][::-1]
        even.append(float(np.corrcoef(a.ravel(), b.ravel())[0, 1]))
    flank = np.abs(cv2.Sobel(g, cv2.CV_32F, 0, 1))[int(h * .15):int(h * .85), int(w * .2):int(w * .8)].mean(1).max() / 8
    inner = gray[part]
    return np.array([edge.mean(), gray[part].std(), green, max(even), flank, np.median(inner)])


def taken(p):
    """How surely a car stands in a bay, 0 to 1."""
    w, mean, spread = (np.array(v) for v in TAKEN)
    return float(1 / (1 + math.exp(-(w[:-1] @ ((looks(p) - mean) / spread) + w[-1]))))


# The share of the paints of src/atlas/cars.ts, in its order: where each begins among 0 to 99.
PAINTS = {'white': (0, 25), 'silver': (25, 41), 'gray': (41, 57), 'black': (57, 74), 'blue': (74, 82), 'red': (82, 88), 'beige': (88, 92), 'green': (92, 95), 'slate': (95, 100)}


def pick(kinds, n):
    """One paint of several, by a number that stays the same for one car."""
    spans = [PAINTS[k] for k in kinds]
    n = n % sum(b - a for a, b in spans)
    for a, b in spans:
        if n < b - a:
            return a + n
        n -= b - a


def paint_of(p, n):
    """The paint of the car in a bay's picture, from the middle of its lid, its roof and its hood; its glass is dark whatever it wears."""
    h, w = p.shape[:2]
    c = p[int(h * .32):int(h * .68), int(w * .16):int(w * .84)].reshape(-1, 3).astype(np.float32)
    light = c @ np.array([0.3, 0.59, 0.11])
    top = np.median(c[light >= np.percentile(light, 55)], 0)
    (r, g, b), l = top, float(top @ np.array([0.3, 0.59, 0.11]))
    if r > g * 1.35 and r > b * 1.3:
        return pick(['red'], n)
    if b > r * 1.22 and b > g * 1.03:
        return pick(['blue'], n)
    return pick(['white'] if l > 200 else ['silver', 'beige'] if l > 158 else ['gray', 'slate'] if l > 98 else ['black'], n)


def number(x, z):
    return int(abs(math.sin(x * 12.9898 + z * 78.233) * 43758.5453) * 9973) % 9973


def bearing(way, ahead=1):
    """Degrees from north for a direction in the scene, x east and z south."""
    return round(math.degrees(math.atan2(math.cos(way) * ahead, -math.sin(way) * ahead)) % 360)


def seen_cars(paving, roads, kerbs):
    """The cars of the lidar that are parked: on paving off the street, or on it with their flank along the curb."""
    lots, ways, edge = STRtree(paving), STRtree(roads), STRtree(kerbs)
    out, left = [], dict.fromkeys(('odd', 'street', 'grass'), 0)
    for c in json.loads(FOUND.read_text()):
        if not (c['s'] >= 0.68 and 1.2 < c['h95'] < 2.45 and c['rough'] < 0.1 and c['on'] > 0.06):
            left['odd'] += 1
            continue
        at, u = Point(c['x'], c['z']), np.array([math.cos(c['way']), math.sin(c['way'])])
        street = any(roads[i].contains(at) for i in ways.query(at, 'intersects'))
        if not street and not any(paving[i].buffer(0.6).contains(at) for i in lots.query(at.buffer(0.6))):
            left['grass'] += 1
            continue
        if street:
            i = edge.nearest(at)
            k, away = kerbs[i], kerbs[i].distance(at)
            s = k.project(at)
            a, b = k.interpolate(max(0, s - 2)), k.interpolate(min(k.length, s + 2))
            along = np.array([b.x - a.x, b.y - a.y])
            line = abs(float(along @ u)) / (np.hypot(*along) or 1)
            if away > 1.75 or line < 0.96:
                left['street'] += 1
                continue
        # Which way it faces: the glass of a car stands behind its middle, but a pickup's cab stands before it.
        along = np.array(c['along'])
        tall = c['h95']
        cab = along > (0.55 * tall + 0.45 * np.median(along[along > 0])) if (along > 0).any() else along > 9
        middle = (np.arange(10)[cab].mean() - 4.5) if cab.any() else 0
        pickup = c['L'] >= 5.6 and tall > 1.68 and cab.sum() <= 5
        body = 'pickup' if pickup else 'tall' if tall > 1.6 else 'saloon'
        ahead = (1 if middle > 0 else -1) * (1 if pickup else -1)
        n = number(c['x'], c['z'])
        kinds = ['white', 'silver', 'beige'] if c['glint'] > 150 else ['gray', 'blue', 'red', 'slate', 'silver'] if c['glint'] > 60 else ['black', 'gray', 'green', 'blue']
        out.append({'x': c['x'], 'z': c['z'], 'bearing': bearing(c['way'], ahead), 'body': body, 'paint': pick(kinds, n), 'long': c['L'], 'way': c['way'], **LIDAR, 'confidence': 'measured'})
    print(len(out), 'parked cars in the lidar; left out', left)
    return out


def bayed(bays, cars, paving, roads):
    """Tells for each bay which of its ends is its head, whether a bar lies there and whether it is painted for the disabled, and stands the photograph's cars in those that were taken."""
    ways, lots = STRtree(roads), STRtree(paving)
    spots = [Polygon([b['middle'] + b['way'] * b['long'] / 2 * i + np.array([-b['way'][1], b['way'][0]]) * b['wide'] / 2 * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for b in bays]
    others = STRtree(spots)
    out = []
    for k, b in enumerate(bays):
        at = Point(*b['middle'])
        if any(roads[i].contains(at) for i in ways.query(at, 'intersects')):
            continue

        def room(side):
            n = 0
            for d in (1.2, 2.6, 4, 5.4):
                p = Point(*(b['middle'] + b['way'] * side * (b['long'] / 2 + d)))
                n += any(paving[i].contains(p) for i in lots.query(p, 'intersects')) + any(roads[i].contains(p) for i in ways.query(p, 'intersects')) > 0 and not len(others.query(p, 'intersects'))
            return n

        b['head'] = -1 if room(1) > room(-1) else 1
        p = rectified(b)
        b['taken'] = taken(p)
        c = p.astype(np.float32)
        # The blue of the painted wheelchair, or of the ground round it.
        blue = (c[..., 2] > c[..., 0] * 1.25) & (c[..., 2] > c[..., 1] * 1.05) & (c[..., 2] > 95)
        b['blue'] = float(blue[8:-8, 12:-12].mean())
        # The bar a wheel stops at: a pale line across the bay near its head, a hand wide, with darker ground before and behind.
        g = cv2.GaussianBlur(cv2.cvtColor(p, cv2.COLOR_RGB2GRAY).astype(np.float32), (0, 0), 1.2)
        middle = np.median(g[int(g.shape[0] * .3):int(g.shape[0] * .7)], 0)
        x = np.arange(len(middle)) / 20 - 3.2
        near = np.abs(x * b['head'] - (b['long'] / 2 - 0.7)) < 0.85
        peak = middle - np.maximum(np.roll(middle, 9), np.roll(middle, -9))
        i = np.argmax(np.where(near, peak, -99))
        b['bar'], b['barAt'] = float(peak[i]), float(x[i] * b['head'])
        out.append(b)
    return out


def spot(b, long=0, wide=0):
    across = np.array([-b['way'][1], b['way'][0]])
    return Polygon([b['middle'] + b['way'] * (b['long'] / 2 + long) * i + across * (b['wide'] / 2 + wide) * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


def sorted_out(lines, bays):
    """Leaves out a short row that lies across a longer one: strokes in the lane, read as bays. Two rows that stand head to head are drawn on until they meet."""
    many = {}
    for b in bays:
        many[b['row']] = many.get(b['row'], 0) + 1
    spots = [spot(b) for b in bays]
    tree = STRtree(spots)
    crossed = {}
    for k, b in enumerate(bays):
        for j in tree.query(spots[k], 'intersects'):
            o = bays[j]
            if o['row'] != b['row'] and (many[o['row']], o['row']) > (many[b['row']], b['row']) and spots[k].intersection(spots[j]).area > 0.2 * spots[k].area:
                crossed[b['row']] = crossed.get(b['row'], 0) + 1
                break
    bad = {name for name, n in crossed.items() if n >= many[name] * 0.5}
    lines, bays = [l for l in lines if l[3] not in bad], [b for b in bays if b['row'] not in bad]
    print(len(bad), 'rows left out that lie across another;', len(bays), 'bays')
    return lines, bays


def met(lines, bays):
    """Draws the heads of two rows that all but touch on to the line between them."""
    by = {}
    for name in {b['row'] for b in bays}:
        row = [b for b in bays if b['row'] == name]
        others = [b for b in bays if b['row'] != name]
        gaps = []
        for b in row:
            u = b['way'] * b['head']
            tip = b['middle'] + u * b['long'] / 2
            for o in others:
                far = o['middle'] - tip
                if o['way'] @ o['way'] and abs(o['way'] @ b['way']) > 0.97 and abs(far @ np.array([-u[1], u[0]])) < 1.6 and -1 < far @ u - o['long'] / 2 < 2.2:
                    gaps.append(far @ u - o['long'] / 2)
        if len(gaps) >= len(row) * 0.4:
            by[name] = float(np.median(gaps)) / 2
    for b in bays:
        g = by.get(b['row'], 0)
        b['middle'], b['long'], b['meets'] = b['middle'] + b['way'] * b['head'] * g / 2, b['long'] + g, b['row'] in by
    heads = {b['row']: b['way'] * b['head'] for b in bays}
    out = []
    for line, sure, k, name, way in lines:
        if way is not None and name in by:
            i = int(np.argmax(line @ heads[name]))
            line = line.copy()
            line[i] = line[i] + heads[name] * by[name]
        out.append((line, sure, k, name, way))
    return out, bays


LOTS = None


def main():
    global LOTS
    data, streets = read('grounds-2026.json'), read('streets-2026.json')
    paving, roads = floors()
    LOTS = STRtree(paving + roads)
    # The lines as they were first read are kept beside the ones that are painted, so that this can be run again.
    first = WORK / 'stalls.json'
    if not first.exists():
        first.write_text(json.dumps(data['stalls']))
    stalls = json.loads(first.read_text())
    # The lines of the tennis courts are in the same list, and are no bays.
    courts = [shape(p['ring'], p.get('holes')) for p in data['paving'] if p['use'] == 'court']
    court = [any(g.buffer(1).contains(Point(*C.metres(s['line']).mean(0))) for g in courts) for s in stalls]
    lines, bays = ordered([s for s, c in zip(stalls, court) if not c], paving + roads)
    painted = [s for s, c in zip(stalls, court) if not c]
    kerbs = [LineString(C.metres(k['line'])) for k in streets['kerbs']['rows'] if len(k['line']) > 1]
    cars = seen_cars(paving, roads, kerbs)
    lines, bays = sorted_out(lines, bays)
    lines, bays = met(lines, bayed(bays, cars, paving, roads))
    # A row is as full as the fuller of the two days shows it: the cars of one day only, for they never stood side by side with the other's.
    stood = STRtree([Point(c['x'], c['z']) for c in cars])
    gone, photographed = set(), []
    for name in sorted({b['row'] for b in bays}):
        row = [b for b in bays if b['row'] == name]
        by_lidar = {int(i) for b in row for i in stood.query(Point(*b['middle']).buffer(max(2.2, b['long'] / 2 - 0.4)))}
        # In a row that is mostly full an unsure bay is more likely taken: a black car on black tar shows little.
        full = np.mean([b['taken'] > 0.55 for b in row])
        by_photo = [b for b in row if b['taken'] > (0.22 if full > 0.45 else 0.55) and b['wide'] > 2.2 and b['long'] > 3.6]
        if len(by_photo) <= len(by_lidar):
            continue
        gone |= by_lidar
        photographed += by_photo
    bars = {name: np.mean([b['bar'] > 12 for b in bays if b['row'] == name and b['taken'] < 0.35] or [0]) for name in {b['row'] for b in bays}}
    out = []
    for i, c in enumerate(cars):
        if i not in gone:
            out.append({'id': f"car-{round(c['x'] * 10)}-{round(c['z'] * 10)}", 'at': C.lonlat([(c['x'], c['z'])])[0], 'bearing': c['bearing'], 'body': c['body'], 'paint': c['paint'], **LIDAR, 'confidence': 'measured'})
    for b in photographed:
        n = number(*b['middle'])
        ahead = b['head'] if n % 100 < 80 else -b['head']
        x, z = b['middle'] + b['way'] * b['head'] * (b['long'] / 2 - 2.75 - (n % 7) * 0.05) + np.array([-b['way'][1], b['way'][0]]) * ((n % 11) - 5) * 0.03
        body = 'saloon' if n % 97 < 42 else 'tall' if n % 97 < 84 else 'pickup'
        out.append({'id': f'car-{round(x * 10)}-{round(z * 10)}', 'at': C.lonlat([(x, z)])[0], 'bearing': bearing(math.atan2(b['way'][1], b['way'][0]) + (n % 5 - 2) * 0.012, ahead), 'body': body, 'paint': paint_of(rectified(b), n), **PHOTO, 'confidence': 'interpreted'})
    print(len(out), 'cars,', len(photographed), 'of them as the photograph has them in marked bays')
    keep = [s for s, c in zip(stalls, court) if c]
    for line, sure, k, _, _ in lines:
        first_row = painted[k] if k is not None else None
        keep.append({'line': C.lonlat(line), 'color': first_row['color'] if first_row else '#dcdcd4', **({'source': first_row['source'], 'date': first_row['date']} if first_row else LIDAR), 'confidence': first_row['confidence'] if first_row else 'estimated'})
    data['stalls'] = keep
    data['bays'] = [{'at': C.lonlat([b['middle']])[0], 'bearing': bearing(math.atan2(b['way'][1], b['way'][0]), b['head']), 'width': round(b['wide'], 2), 'length': round(b['long'], 2), **({'bar': True} if bars[b['row']] > 0.45 else {}), **({'disabled': True} if 0.02 < b['blue'] < 0.2 and b['taken'] < 0.5 else {}), **PHOTO, 'confidence': 'interpreted'} for b in bays]
    data['cars'] = out
    for k in ('stalls', 'bays', 'cars'):
        data['counts'][k] = len(data[k])
    print(len(data['bays']), 'bays,', sum('bar' in b for b in data['bays']), 'with a bar,', sum('disabled' in b for b in data['bays']), 'for the disabled')
    data['note'] = data['note'].split(' The stalls stand in')[0] + ' The stalls stand in rows set in order by scripts/scene/lots.py; `bays` are the spaces between them, `bearing` where the head of each lies. `cars` are those the lidar found parked in January 2025, and in lots that were fuller in the photograph those it shows.'
    C.write('grounds-2026.json', data)


if __name__ == '__main__':
    {'find': find}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: main())()
