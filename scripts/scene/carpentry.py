"""Gives each roof that roofs.py read from the lidar the shape a carpenter builds.

  python scripts/scene/carpentry.py                     remake the roofs of data/scene/roofs-2026.json that it can better (two workers)
  python scripts/scene/carpentry.py x0 z0 x1 z1 out     only those with their middle in that box, into the file `out`, to look at
  python scripts/scene/carpentry.py again               look at the remade ones again, and remake those that lost something roofs.py had read right
                                                        (with x0 z0 x1 z1 after it only in that box, with a file at the end into that file)
  python scripts/scene/carpentry.py measure [file]      the faults it is there to cure, counted over the whole island

roofs.py cuts the returns into planes and draws a side wherever they change over. Where a branch hangs over the eave, at a porch
or an entry, it left scraps, spikes and torn ends that nobody ever built. A roof is made of few planes. Its eaves and its steps
run along the two directions of the house or halfway between them, its ridges, hips and valleys lie where two planes meet, and
what is left over at a corner is square.

So the planes come first: those that are one plane but for a degree or a hand are made one, a slope falls square to the house
where it nearly does, slopes of nearly one pitch get one pitch, and what no plane explains is looked through for a roof that was
melted into another. Then the lines: where two planes meet, and long straight runs along the house for the rest, each slid to
where it best parts the returns of its two sides. The lines cut the plan into fields and every field goes to one plane or to the
open air, at the least price: a price for each return a plane misses, for each meter of edge (little for a true fold, more for a
step, most for an edge askew to the house) and for each face. This is done with few lines first, then with more and with
many, and the plainest that agrees with the returns as well as the old shape wins. Where only some come near it, the one of the
least price wins, and where none does the old shape stays. So it does where a new one would leave a hole that the returns fill, take in the trunk of a tree,
or spread a tone that a hand read for one plane over a far larger one.
What slits are left between two faces go to the one they lie along.

A plain shape is only worth having where it keeps the roof. So one that loses a patch of returns of four square meters, which the
old shape had right, is refused, and of those that lose nothing the one with the fewest fins, the tongues and wedges narrower than half
a meter, is taken. `again` holds the remade roofs against that rule once more.

A roof that hands have drawn or that is modeled by itself is left alone. A row that was remade says `edges` `plain`, one that was
looked at and left says `edges` `read`, and neither is looked at again: roofs.py writes them anew without the word. A remade
row that a hand has since corrected against the old planes goes back to what roofs.py read (.local/roofs/roofs.jsonl).
"""
import json
import math
import os
import re
import sys
import time
import traceback
from multiprocessing import Pool
from pathlib import Path

for name in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ.setdefault(name, '1')

import numpy as np
import shapely
from scipy import ndimage as nd
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.csgraph import breadth_first_order, connected_components, maximum_flow
from shapely.geometry import Polygon
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import common as C  # noqa: E402
import roofs as R  # noqa: E402
from roofs import CELL, NEAR, Line, fit, off, tilt, turn90  # noqa: E402

HOME = Path(__file__).resolve().parents[2]
# Prices, all in square meters of roof whose returns miss their plane altogether.
EDGE = 0.22      # a meter of eave or of a step, along the house
FOLD = 0.08      # a meter of a true ridge, hip or valley
FACE = 1.3       # a face
TURN = 0.2       # a corner in an eave or a step
SAYS = ' Roofs that say `edges` `plain` were given the shape a carpenter builds by scripts/scene/carpentry.py: few planes, eaves and steps along the house, ridges and hips where the planes meet. Those that say `read` it looked at and left.'


# ---------------------------------------------------------------- planes


def worth(p, u, v, y):
    """What the returns think of a plane: 0 for all on it, 1 for none."""
    return float(np.minimum(((y - off(p, u, v)) / NEAR) ** 2, 1).mean()) if len(y) else 0.0


def leaning(p, u, v, y, way, pitch=None):
    """The plane that falls the way given, with its own pitch or one given, through the returns that lie near it."""
    k = np.abs(y - off(p, u, v)) < 0.15
    if k.sum() < 8:
        return p
    t = u * way[0] + v * way[1]
    if pitch is None:
        a = np.column_stack([t[k] - t[k].mean(), np.ones(k.sum())])
        pitch = float(np.linalg.lstsq(a, y[k], rcond=None)[0][0])
    c = float(np.median(y[k] - pitch * t[k]))
    return np.array([pitch * way[0], pitch * way[1], c])


class Sheet:
    """One plane: its returns, and the ground its old faces covered."""

    def __init__(self, plane, k, shape):
        self.p, self.k, self.shape = plane, k, shape

    @property
    def area(self):
        return self.shape.area


def sheets(old, u, v, y, ax):
    """The planes of a roof, those that are one made one, and laid square to the house where they nearly are."""
    pts = shapely.points(u, v)
    tree = shapely.STRtree(pts)
    found = []
    for shape, plane in old:
        k = tree.query(shape, 'intersects')
        p = plane
        if len(k) >= 12:
            q = fit(u[k], v[k], y[k], start=plane)
            if q is not None and worth(q, u[k], v[k], y[k]) <= worth(p, u[k], v[k], y[k]):
                p = q
        found.append(Sheet(p, k, shape))
    found.sort(key=lambda s: -s.area)

    def one(a, b):
        """The plane of two together, if they are one plane."""
        lean = tilt(a.p, b.p)
        low = max(math.hypot(*a.p[:2]), math.hypot(*b.p[:2])) < 0.12
        if lean > (4.5 if low or b.area < 4 else 3):
            return None
        q = shapely.get_coordinates(b.shape.exterior)
        if np.abs(off(a.p, q[:, 0], q[:, 1]) - off(b.p, q[:, 0], q[:, 1])).max() > (0.3 if low else 0.25):
            return None
        k = np.concatenate([a.k, b.k])
        if len(k) < 12:
            return a.p
        p = fit(u[k], v[k], y[k], start=a.p)
        if p is None:
            return None
        ua, ub = (np.minimum(((y[s.k] - off(p, u[s.k], v[s.k])) / NEAR) ** 2, 1) for s in (a, b))
        wa, wb = worth(a.p, u[a.k], v[a.k], y[a.k]), worth(b.p, u[b.k], v[b.k], y[b.k])
        bar = 0.3 if low else 0.16
        lost = max(ua.sum() - wa * len(ua), 0) + max(ub.sum() - wb * len(ub), 0)
        if (len(ub) and ub.mean() - wb > bar and lost > 0) or (len(ua) and ua.mean() - wa > bar / 2):
            return None
        return p

    out = []
    for s in found:
        for g in sorted(out, key=lambda g: tilt(g.p, s.p)):
            p = one(g, s)
            if p is not None:
                g.p, g.k, g.shape = p, np.concatenate([g.k, s.k]), unary_union([g.shape, s.shape])
                break
        else:
            out.append(s)
    # Square to the house, and level where it is level.
    for s in out:
        steep = math.hypot(*s.p[:2])
        if len(s.k) < 20:
            continue
        own = (u[s.k], v[s.k], y[s.k])
        if steep < 0.03:
            q = np.array([0, 0, float(np.median(own[2]))])
            if worth(q, *own) < worth(s.p, *own) + 0.06:
                s.p = q
            continue
        way = math.degrees(math.atan2(s.p[1], s.p[0]))
        a = min(ax, key=lambda x: abs(turn90(way - x)))
        if abs(turn90(way - a)) < (8 if steep > 0.12 else 25):
            t = math.radians(way - turn90(way - a))
            q = leaning(s.p, *own, (math.cos(t), math.sin(t)))
            if worth(q, *own) < worth(s.p, *own) + 0.05:
                s.p = q
    # Slopes of one pitch: where hips then run at exactly half a right angle.
    steep = [(math.hypot(*s.p[:2]), s) for s in out if math.hypot(*s.p[:2]) > 0.12]
    left = sorted(steep, key=lambda q: -q[1].area)
    while left:
        g, s = left[0]
        same = [q for q in left if abs(q[0] - g) < 0.03]
        left = [q for q in left if abs(q[0] - g) >= 0.03]
        if len(same) < 2:
            continue
        pitch = sum(q[0] * q[1].area for q in same) / sum(q[1].area for q in same)
        for g, s in same:
            own = (u[s.k], v[s.k], y[s.k])
            q = leaning(s.p, *own, s.p[:2] / g, pitch)
            if worth(q, *own) < worth(s.p, *own) + 0.05:
                s.p = q
    # two that have become one plane but for a hand are one
    out.sort(key=lambda s: -s.area)
    last = []
    for s in out:
        for g in last:
            q = np.array(s.shape.representative_point().coords[0]), np.array(g.shape.representative_point().coords[0])
            if math.hypot(*(s.p[:2] - g.p[:2])) < 0.045 and max(abs(off(s.p, *a) - off(g.p, *a)) for a in q) < (0.13 if s.area > 4 else 0.2):
                g.p = g.p + [0, 0, (off(s.p, *q[0]) - off(g.p, *q[0])) * s.area / (s.area + g.area)]
                g.k, g.shape = np.concatenate([g.k, s.k]), unary_union([g.shape, s.shape])
                break
        else:
            last.append(s)
    return [s for s in last if s.area > 0.9]


# ---------------------------------------------------------------- lines


def labels(s, planes, reach, u, v, y, j, i, roof):
    """The plane that each cell of roof lies on, by its returns, with the crumbs taken out."""
    grid = s.grid
    K = len(planes)
    cost = np.zeros((K, grid.nz, grid.nx), np.float32)
    for c, p in enumerate(planes):
        r = np.minimum(((y - off(p, u, v)) / NEAR) ** 2, 1.0) + 2.0 * ~reach[c][j, i]
        cost[c] = grid.sums(j, i, r)
    count = grid.sums(j, i, np.ones(len(y)))
    cost = np.stack([nd.uniform_filter(q, 3, mode='constant') for q in cost]) if K else cost
    count = nd.uniform_filter(count, 3, mode='constant')
    best = np.argmin(cost, axis=0)
    miss = np.take_along_axis(cost, best[None], 0)[0] / np.maximum(count, 1e-6)
    lab = np.where(roof & (count > 0), best + 1, 0)
    return lab, np.where(roof & (count > 0), miss, 0)


def whole(lab, clear):
    """The planes of the cells with the cells that no return fell in, and the crumbs of another plane, given to the plane
    around them. Each of these would cut the side between two planes into pieces too short to be taken for a line."""
    crumb = np.zeros(lab.shape, bool)
    for n in np.unique(lab[lab > 0]):
        part, m = nd.label(lab == n)
        crumb |= (np.bincount(part.ravel(), minlength=m + 1) < 8)[part] & (lab == n)
    empty = (nd.binary_closing(lab > 0, np.ones((3, 3))) & (lab == 0) & ~clear) | crumb
    known = (lab > 0) & ~crumb
    if not empty.any() or not known.any():
        return lab
    j, i = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
    return np.where(empty, lab[j, i], lab)


def straight(q, ax, slack=1.0):
    """A run of points as the direction it was built in, and how surely: along the house, halfway between, or its own."""
    n = math.hypot(*(q[-1] - q[0]))
    m, d = R.through(q) if len(q) > 2 else ((q[0] + q[-1]) / 2, (q[-1] - q[0]) / max(n, 1e-9))
    way = math.degrees(math.atan2(d[1], d[0]))
    turn = min((turn90(way - a) for a in ax), key=abs)
    if abs(turn) < slack * (28 if n < 1.2 else 18 if n < 2.5 else max(6, math.degrees(math.atan(0.5 / n)))):
        return m, way - turn, n, 'along'
    half = min((turn90(way - a - 45) for a in ax), key=abs)
    if abs(half) < (14 if n < 2.5 else 7):
        return m, way - half, n, 'half'
    return m, way, n, 'askew'


def slid(line, side, lab, most=0.45):
    """A line moved to where it best parts the returns of its two sides. `side` and `lab` are places and what lies there."""
    e = line.ends()
    x0, x1 = e[:, 0].min() - 0.7, e[:, 0].max() + 0.7
    k = slice(*np.searchsorted(side[:, 0], [x0, x1]))
    q, l = side[k] - line.m, lab[k]
    t, r = q @ line.d, q @ line.n
    ok = (np.abs(r) < 0.9) & (t > line.lo + 0.1) & (t < line.hi - 0.1)
    r, l = r[ok], l[ok]
    if len(r) < 10:
        return line
    o = np.argsort(r)
    r, l = r[o], l[o]
    at = np.linspace(-most, most, 37)
    cut = np.searchsorted(r, at)
    names = np.unique(l)
    left = np.stack([np.concatenate([[0], np.cumsum(l == n)])[cut] for n in names])
    right = np.array([(l == n).sum() for n in names])[:, None] - left
    # the two sides must be two things
    both = [left[a] + right[b] for a in range(len(names)) for b in range(len(names)) if a != b]
    if not both:
        return line
    held = np.max(both, axis=0)
    good = held >= held.max() - 0.5
    move = at[good][np.argmin(np.abs(at[good] - at[good].mean()))]
    if held.max() < np.max([left[a] + right[a] for a in range(len(names))]) * 1.02:
        return line
    line.m = line.m + line.n * float(move)
    return line


def together(found, gap):
    """Lines that run side by side closer than `gap` made one, the longest leading, and those farther apart that all but line up laid in one line."""
    out = []
    for f in sorted(found, key=lambda f: -f.weight):
        for g in out:
            if abs((f.angle - g.angle + 90) % 180 - 90) > 2.5:
                continue
            e = f.ends()
            r = np.abs((e - g.m) @ g.n).max()
            t = (e - g.m) @ g.d
            apart = max(t.min() - g.hi, g.lo - t.max(), 0)
            if r < (gap if apart < 1.5 else min(gap, 0.3) if apart < 12 else 0):
                g.lo, g.hi, g.weight = min(g.lo, t.min()), max(g.hi, t.max()), g.weight + f.weight
                break
        else:
            out.append(Line(f.m, f.d, f.lo, f.hi, f.kind, f.weight))
    return out


def meets(planes, spots):
    """The lines where two planes that come near each other meet."""
    out = []
    for a in range(len(planes)):
        for b in range(a + 1, len(planes)):
            if spots[a].distance(spots[b]) > 0.6:
                continue
            x = R.crossing(planes[a], planes[b])
            if x is None:
                continue
            m, d, steep = x
            both = spots[a].buffer(1.0).intersection(spots[b].buffer(1.0))
            if both.is_empty:
                continue
            q = shapely.get_coordinates(both)
            near = np.abs((q - m) @ [-d[1], d[0]])
            cut = shapely.LineString([m - d * 400, m + d * 400]).intersection(both.buffer(0.4))
            if cut.is_empty or near.min() > 1.0:
                continue
            t = (shapely.get_coordinates(cut) - m) @ d
            mid = m + d * (t.min() + t.max()) / 2
            half = (t.max() - t.min()) / 2
            if half > 0.2:
                out.append(Line(mid, d, -half, half, 'meet', 2 * half))
    return out


# ---------------------------------------------------------------- fields


class Fields:
    """The plan cut into fields by some lines: what each field costs on each plane, and each side between two fields."""

    def __init__(self, found, planes, reach, u, v, y, sure, cells, density, ax, ease=1.0, held=None):
        self.polys, sides = R.mesh(found, 5.0, 10.0)
        self.ease = ease  # by how much the prices are lowered, for a roof that is not so plain
        self.density, K, n = density, len(planes) + 1, len(self.polys)
        self.planes = planes
        if not n:
            return
        tree = shapely.STRtree(self.polys)
        pts = shapely.points(u, v)
        q, k = tree.query(pts, predicate='within')
        cost = np.zeros((n, K))
        least = np.ones(len(q))
        for c, p in enumerate(planes):
            r = np.minimum(((y[q] - off(p, u[q], v[q])) / NEAR) ** 2, 1.0)
            least = np.minimum(least, r)
            cost[:, c + 1] = np.bincount(k, r, n)
        cost[:, 0] = np.bincount(k, np.where((least < 1) | sure[q], 1.35, 0.5), n)
        for some, add, roofed in cells:
            if not len(some):
                continue
            q, k = tree.query(shapely.points(some), predicate='within')
            much = np.bincount(k, minlength=n) * add * density * CELL**2
            if roofed:
                cost[:, 1:] += much[:, None]
            else:
                cost[:, 0] += much
        mid = np.array([p.representative_point().coords[0] for p in self.polys])
        self.mid = mid
        at = shapely.points(mid)
        for c, spot in enumerate(reach):
            cost[~shapely.within(at, spot), c + 1] += 1e4
        if held is not None and not held.is_empty:
            cost[shapely.contains(held, at), 1:] += 1e4
        self.cost = cost / density
        self.size = np.array([p.area for p in self.polys])
        ends = np.array(list(sides))
        who = [w for w in sides.values()]
        self.a = np.array([w[0] for w in who])
        self.b = np.array([w[1] if len(w) == 2 else n for w in who])  # n is the open air round the plan
        d = ends[:, 1] - ends[:, 0]
        self.long = np.hypot(d[:, 0], d[:, 1])
        lean = np.degrees(np.arctan2(d[:, 1], d[:, 0]))
        along = (np.abs(turn90(lean[:, None] - np.array(ax)[None])) < 3).any(axis=1)
        half = (np.abs(turn90(lean[:, None] - 45 - np.array(ax)[None])) < 3).any(axis=1)
        self.dear = np.where(along, 1.0, np.where(half, 1.7, 3.0))
        # a hip or a valley that runs on past the roof is no eave
        mids, fold, edge = ends.mean(axis=1), np.zeros(len(ends), bool), np.zeros(len(ends), bool)
        for f in found:
            on = (f.away(mids) < 0.012) & (np.abs((lean - f.angle + 90) % 180 - 90) < 2)
            if f.kind == 'meet':
                fold |= on
            else:
                edge |= on
        self.dear[fold & ~edge & ~along] = 3.6
        if held is not None and not held.is_empty:
            self.dear[shapely.distance(held.boundary, shapely.points(mids)) < 0.02] = 0
        self.ends, self.lean = ends, lean
        P = np.array(planes)
        self.apart = np.ones((K, K), bool)
        self.apart[1:, 1:] = np.hypot(*(P[:, None, :2] - P[None, :, :2]).transpose(2, 0, 1)) > 0.05
        self.high = np.full((len(ends), 2, K), -9.0)
        for e in (0, 1):
            self.high[:, e, 1:] = ends[:, e] @ P[:, :2].T + P[:, 2]

    def price(self, a, b):
        """What each side costs between two labels."""
        r = np.arange(len(a))
        gap = np.abs(self.high[r, :, a] - self.high[r, :, b])
        far, near = gap.max(axis=1), gap.min(axis=1)
        fold = far < 0.1
        # neither a fold nor a step: two planes that all but meet, with a sliver of wall between them, or that are one but for a hand
        fold &= self.apart[a, b]
        sliver = ~fold & (far < 0.3)
        rate = np.where(fold, FOLD, EDGE * self.dear * np.where(sliver, 1.7, 1.0))
        return np.where(a == b, 0.0, rate * self.long * self.ease)

    def total(self, now):
        full = np.append(now, 0)
        return self.cost[np.arange(len(now)), now].sum() + self.price(full[self.a], full[self.b]).sum()

    def spread(self, now, c):
        """The best way to give label `c` to more fields, by a cut through the plan."""
        n = len(now)
        full = np.append(now, 0)
        la, lb = full[self.a], full[self.b]
        cc = np.full(len(la), c)
        e00, e01, e10 = self.price(la, lb), self.price(la, cc), self.price(cc, lb)
        rim = self.b == n
        e00 = np.minimum(e00, np.where(rim, e00, e01 + e10))
        one, two = self.cost[np.arange(n), now].copy(), self.cost[:, c].copy()  # keep, take
        np.add.at(one, self.a[rim], e00[rim])
        np.add.at(two, self.a[rim], e10[rim])
        a, b = self.a[~rim], self.b[~rim]
        e00, e01, e10 = e00[~rim], e01[~rim], e10[~rim]
        # E = e00 + (e10 - e00) xa + (0 - e10) xb + (e01 + e10 - e00) (1 - xa) xb
        lin = two - one
        np.add.at(lin, a, e10 - e00)
        np.add.at(lin, b, -e10)
        w = e01 + e10 - e00
        S, T = n, n + 1
        take, keep = np.flatnonzero(lin < -1e-9), np.flatnonzero(lin > 1e-9)
        rows = np.concatenate([np.full(len(take), S), keep, b])
        cols = np.concatenate([take, np.full(len(keep), T), a])
        caps = np.concatenate([-lin[take], lin[keep], w])
        caps = np.minimum(caps, 2e4)
        g = csr_matrix((np.round(caps * 1e4).astype(np.int32), (rows, cols)), shape=(n + 2, n + 2))
        flow = maximum_flow(g, S, T).flow
        rest = g - flow
        rest.data[rest.data < 0] = 0
        rest.eliminate_zeros()
        seen = breadth_first_order(rest, S, return_predecessors=False)
        new = now.copy()
        new[seen[seen < n]] = c
        return new

    def patches(self, now):
        same = (self.b < len(now)) & (np.append(now, 0)[self.a] == np.append(now, 0)[self.b])
        a, b = self.a[same], self.b[same]
        return connected_components(coo_matrix((np.ones(len(a)), (a, b)), (len(now), len(now))), directed=False)

    def solve(self, start=None):
        n, K = self.cost.shape
        now = np.argmin(self.cost, axis=1) if start is None else start
        best = self.total(now)
        for _ in range(4):
            before = best
            for c in np.random.default_rng(1).permutation(K):
                new = self.spread(now, int(c))
                t = self.total(new)
                if t < best - 1e-6:
                    now, best = new, t
            if before - best < 0.02:
                break
        # faces cost something too: each patch, the smallest first, goes to a neighbor where that is cheaper than keeping it
        for _ in range(300):
            m, comp = self.patches(now)
            full = np.append(now, 0)
            tag = np.append(comp, -1)
            size = np.bincount(comp, self.size, m)
            gains = []
            E = np.zeros((m, K))
            np.add.at(E, comp, self.cost)
            lab = np.zeros(m, int)
            lab[comp] = now
            sides = {}
            cut = tag[self.a] != tag[self.b]
            for e in np.flatnonzero(cut):
                for one, two in ((self.a[e], self.b[e]), (self.b[e], self.a[e])):
                    if tag[one] >= 0:
                        sides.setdefault(tag[one], []).append((e, full[two]))
            for k in range(m):
                if size[k] > 14:
                    continue
                here = sides.get(k, [])
                es, ls = np.array([h[0] for h in here], int), np.array([h[1] for h in here], int)
                was = self.sub(es, np.full(len(es), lab[k]), ls)
                # a face no wider than a gutter is the edge of another
                thin = FACE * self.ease if lab[k] and 2 * size[k] < 0.45 * self.long[es].sum() else 0
                for c in set(ls.tolist()) - {lab[k]}:
                    is_ = self.sub(es, np.full(len(es), c), ls)
                    gain = E[k, lab[k]] - E[k, c] + was - is_ + (FACE if lab[k] else FACE * 0.3) * self.ease + thin
                    if gain > 1e-6:
                        gains.append((gain, k, c))
            if not gains:
                break
            gains.sort(reverse=True)
            done, near = set(), {}
            for a, b in zip(tag[self.a[cut]].tolist(), tag[self.b[cut]].tolist()):
                near.setdefault(a, set()).add(b)
                near.setdefault(b, set()).add(a)
            for gain, k, c in gains:
                if k in done or near.get(k, set()) & done:
                    continue
                done.add(k)
                now = now.copy()
                now[comp == k] = c
        return now

    def corner(self, es, full):
        """What the corners cost where some sides meet: nothing where an eave or a step runs straight on, most where it doubles back."""
        turned = []
        for e in es:
            a, b = full[self.a[e]], full[self.b[e]]
            if a != b and np.abs(self.high[e, :, a] - self.high[e, :, b]).max() >= 0.1:
                turned.append(e)
        if len(turned) != 2:
            return TURN if turned else 0.0
        one, two = turned
        bend = self.way[one, two] if (one, two) in self.way else None
        if bend is None:
            p = [tuple(q) for q in np.round(self.ends[one], 4)], [tuple(q) for q in np.round(self.ends[two], 4)]
            at = next((q for q in p[0] if q in p[1]), p[0][0])
            u, v = (np.array(q[1] if q[0] == at else q[0]) - at for q in p)
            bend = math.degrees(math.acos(max(-1.0, min(1.0, float(u @ v) / max(float(np.linalg.norm(u) * np.linalg.norm(v)), 1e-9)))))
            self.way[one, two] = bend
        return 0.0 if bend > 176 else TURN if 80 < bend < 100 else TURN * 1.5 if bend >= 60 else TURN * 4

    def settle(self, now):
        """Single fields handed to the label beside them where that saves more in edge and corners than it costs."""
        if not hasattr(self, 'way'):
            self.way, self.at, self.of = {}, {}, {}
            for e, (q, a, b) in enumerate(zip(np.round(self.ends, 4).tolist(), self.a, self.b)):
                for p in q:
                    self.at.setdefault(tuple(p), []).append(e)
                self.of.setdefault(a, []).append(e)
                if b < len(now):
                    self.of.setdefault(b, []).append(e)
            self.spots = {f: {tuple(p) for e in es for p in np.round(self.ends[e], 4).tolist()} for f, es in self.of.items()}
        full = np.append(now, 0)
        line = np.flatnonzero(full[self.a] != full[self.b])
        todo = sorted({int(f) for e in line for f in (self.a[e], self.b[e]) if f < len(now)}, key=lambda f: self.size[f])
        for _ in range(4):
            moved = set()
            for f in todo:
                if self.size[f] > 6:
                    continue
                es = np.array(self.of[f])
                was = full[f]
                other = np.where(self.a[es] == f, self.b[es], self.a[es])
                names = set(full[other].tolist()) - {was}
                if not names:
                    continue

                def cost(c):
                    full[f] = c
                    return self.cost[f, c] + self.sub(es, np.full(len(es), c), full[other]) + sum(self.corner(self.at[p], full) for p in self.spots[f])

                best = min([(cost(was) - 1e-3, was)] + [(cost(c), c) for c in names])
                full[f] = best[1]
                if best[1] != was:
                    moved |= {int(k) for k in [*other, f] if k < len(now)}
            if not moved:
                break
            todo = sorted(moved, key=lambda f: self.size[f])
        return full[:-1]

    def sub(self, es, a, b):
        keep = self.high, self.dear, self.long
        self.high, self.dear, self.long = self.high[es], self.dear[es], self.long[es]
        out = self.price(a, b).sum()
        self.high, self.dear, self.long = keep
        return out

    def score(self, now):
        """The whole price of a plan, with its faces and its corners."""
        full = np.append(now, 0)
        la, lb = full[self.a], full[self.b]
        m, comp = self.patches(now)
        lab = np.zeros(m, int)
        lab[comp] = now
        # corners in eaves and steps
        r = np.arange(len(la))
        gap = np.abs(self.high[r, :, la] - self.high[r, :, lb]).max(axis=1)
        edge = (la != lb) & (gap >= 0.1)
        at = {}
        for e in np.flatnonzero(edge):
            for q in self.ends[e]:
                at.setdefault(tuple(q), []).append(self.lean[e])
        turns = sum(1 for w in at.values() if len(w) != 2 or abs((w[0] - w[1] + 90) % 180 - 90) > 4)
        return self.total(now) + FACE * (lab > 0).sum() + TURN * turns


# ---------------------------------------------------------------- one roof, or a row of them


def solid(face):
    """A face of the record as a polygon in scene meters with the height at each of its corners."""
    rings = [face, *(face.get('holes') or [])]
    at = [C.metres(r['ring']) for r in rings]
    q, h = np.vstack(at), np.concatenate([r['h'] for r in rings])
    shape = Polygon(at[0], [r for r in at[1:] if len(r) > 2])
    if not shape.is_valid:
        shape = max(C_parts(shapely.make_valid(shape)), key=lambda p: p.area, default=Polygon())
    return shape, q, h


def C_parts(g):
    return [p for q in getattr(g, 'geoms', [g]) for p in getattr(q, 'geoms', [q]) if p.geom_type == 'Polygon' and p.area > 1e-6]


def plane_of(q, h):
    m = q.mean(axis=0)
    a = np.column_stack([q - m, np.ones(len(q))])
    g = np.linalg.lstsq(a, h, rcond=1e-6)[0]
    return np.array([g[0], g[1], g[2] - g[0] * m[0] - g[1] * m[1]])


def judged(faces, s):
    """How well some faces agree with the returns: the root mean square of what they miss by (each up to half a meter), the
    share of the returns within 0.15 m of one, the square meters of open ground they cover, and those where two lie over each other."""
    u, v, y = s.kept
    o = [s.grid.x0, s.grid.z0]
    pts = shapely.points(u, v)
    tree = shapely.STRtree(pts)
    gap = np.full(len(y), 0.5)
    shapes = []
    for f in faces:
        shape, q, h = solid(f)
        if shape.is_empty:
            continue
        q = q - o
        shape = shapely.transform(shape, lambda c: c - o)
        shapes.append(shape)
        p = plane_of(q, h)
        if np.abs(off(p, q[:, 0], q[:, 1]) - h).max() < 0.04:
            k = tree.query(shape, 'intersects')
            gap[k] = np.minimum(gap[k], np.abs(y[k] - off(p, u[k], v[k])))
            continue
        d = {tuple(np.round(a, 3)): b for a, b in zip(q, h)}
        for t in shapely.constrained_delaunay_triangles(shape).geoms:
            c = np.asarray(t.exterior.coords)[:3]
            p = plane_of(c, np.array([d.get(tuple(np.round(a, 3)), off(p, *a)) for a in c]))
            k = tree.query(t, 'intersects')
            gap[k] = np.minimum(gap[k], np.abs(y[k] - off(p, u[k], v[k])))
    free = ~s.boxed
    whole = unary_union(shapes)
    bare = float(shapely.contains_xy(whole, s.open[:, 0], s.open[:, 1]).sum() * CELL**2) if len(s.open) else 0.0
    gap = gap[free]
    return {'rms': float(np.sqrt((gap**2).mean())), 'cover': float((gap < 0.15).mean()), 'fit': float(np.median(gap)), 'bare': bare, 'n': len(gap),
            'lap': sum(p.area for p in shapes) - whole.area}


def torn(old, new, beside=(), s=None):
    """The worst hole or notch a new shape leaves where the old one had roof and the returns have it too: the share of its rim
    with roof beside it, which is 1 for a hole and about half for a corner that is gone, and more the larger it is."""
    worst = 0
    before, after, all_ = (unary_union([solid(f)[0] for f in faces]) for faces in (old, new, [*new, *beside]))
    for p in C_parts(before.difference(after.buffer(0.01)).buffer(-0.35, join_style='mitre').buffer(0.35, join_style='mitre')):
        # a pale metal roof can give few returns, and then the ground gives none there
        if p.area > 1.2 and (s is None or shapely.contains_xy(p, s.kept[0] + s.grid.x0, s.kept[1] + s.grid.z0).sum() > 8 * p.area or
                             shapely.contains_xy(p, s.open[:, 0] + s.grid.x0, s.open[:, 1] + s.grid.z0).sum() * CELL**2 < 0.15 * p.area):
            worst = max(worst, p.boundary.intersection(all_.buffer(0.2)).length / p.length + min(p.area, 10) / 25)
    return worst


def trunks():
    """Where the trees with a trunk stand: at the foot the lidar saw, or else under the middle of the crown."""
    global STEMS
    if STEMS is None:
        trees = json.loads((HOME / 'data/scene/trees-2026.json').read_text())['trees']
        STEMS = shapely.STRtree(shapely.points(C.metres([t.get('trunk') or t['at'] for t in trees if t['kind'] not in BUSHES])))
    return STEMS


def missed(faces, s):
    """How far each return of a roof lies from some faces, 9 where none is over it, and the fall of the face it lies nearest."""
    u, v, y = s.kept
    o = [s.grid.x0, s.grid.z0]
    tree = shapely.STRtree(shapely.points(u, v))
    gap, fall = np.full(len(y), 9.0), np.zeros((len(y), 2))
    for f in faces:
        shape, q, h = solid(f)
        if shape.is_empty:
            continue
        q = q - o
        p = plane_of(q, h)
        k = tree.query(shapely.transform(shape, lambda c: c - o), 'intersects')
        r = np.abs(y[k] - off(p, u[k], v[k]))
        near = r < gap[k]
        gap[k[near]], fall[k[near]] = r[near], p[:2]
    return gap, fall


def lost(old, new, s, least=2.0):
    """The patches of roof that some faces had right and others have not, in square meters, the largest first: where the returns lie
    on the old plane and miss the new one by a foot or more, where a flat became a slope or a slope a flat, or where no roof is
    left over them. What the old faces took for roof and is a hedge, returns through and through, is no loss."""
    grid = s.grid
    (a, one), (b, two) = missed(old, s), missed(new, s)
    j, i = s.cell
    free = ~s.boxed
    every = grid.sums(j, i, free * 1.0)
    other = (b > 0.3) | (b - a > 0.1) & (np.hypot(*(one - two).T) > 0.14)
    bad = grid.sums(j, i, free & (a < 0.15) & other) > 0.6 * np.maximum(every, 1)
    # a cell is a quarter of a meter: what is left of a strip narrower than three of them is where a line was drawn
    lab, n = nd.label(nd.binary_opening(bad, np.ones((3, 3))))
    if not n:
        return []
    size = np.bincount(lab.ravel(), minlength=n + 1) * CELL**2
    gone = np.bincount(lab[j, i], b > 8, n + 1) / np.maximum(np.bincount(lab[j, i], minlength=n + 1), 1)
    k = np.flatnonzero(s.y > R.LOW)
    leaf = np.bincount(lab[s.j[k], s.i[k]], s.c[k] != 6, n + 1) / np.maximum(np.bincount(lab[s.j, s.i], minlength=n + 1), 1)
    return sorted((float(size[k]) for k in range(1, n + 1) if size[k] > least and not (gone[k] > 0.5 and leaf[k] > 0.35)), reverse=True)


def fins(faces):
    """The parts of some faces that are longer than a meter and nowhere wider than a hand and a half: fins, spikes and the ends of wedges."""
    out = []
    for f in faces:
        if f.get('kind') in ('parapet', 'screen'):
            continue
        shape = solid(f)[0]
        for p in C_parts(shape.difference(shape.buffer(-0.22, join_style='mitre').buffer(0.24, join_style='mitre'))):
            box = p.minimum_rotated_rectangle
            if p.area > 0.12 and box.geom_type == 'Polygon' and np.hypot(*np.diff(np.asarray(box.exterior.coords), axis=0).T).max() > 1:
                out.append(p)
    return out


STEMS = None
BUSHES = {'shrub', 'areca', 'paradise', 'bougainvillea', 'sago'}  # what has no trunk of its own, as in scripts/trunks.mjs


def felled(old, new):
    """Whether a new shape takes in the trunk of a tree that stood free of the old one. A corner under a crown is squared unseen, and no
    roof is built round a trunk. A hand's breadth is let go, for an eave may lie over the foot of a leaning tree."""
    before, after = (unary_union([solid(f)[0] for f in faces]) for faces in (old, new))
    return any(not before.contains(p) for p in trunks().geometries[trunks().query(after.buffer(-0.2), 'contains')])


def tones():
    """The places where a hand has read the tone of one plane of a roof by itself, in scene meters, by building."""
    global TONES
    if TONES is None:
        TONES = {}
        for f in sorted((HOME / 'data/scene/places').glob('*.json')):
            for r in (json.loads(f.read_text()).get('roofs') or {}).get('toned') or []:
                TONES.setdefault(r['id'], []).extend(C.metres([p[:2] for p in r.get('planes') or []]) if r.get('planes') else [])
    return TONES


TONES = None


def spilled(ids, old, new):
    """Whether the tone a hand read for one plane would now cover a far larger one, or none."""
    def area(faces, x, z):
        over = [(off(plane_of(q, h), x, z), shape.area) for shape, q, h in map(solid, faces) if shapely.contains_xy(shape, x, z)]
        return max(over)[1] if over else None
    for x, z in (p for i in ids for p in tones().get(i, [])):
        a, b = area(old, x, z), area(new, x, z)
        if a and (b is None or b > 2 * a + 3):
            return True
    return False


def faults(faces):
    """What a carpenter would not have built: planes under 3 square meters, corners beyond four to a plane, spikes, and slits."""
    own = [f for f in faces if f.get('kind') not in ('parapet', 'screen')]
    shapes = [solid(f)[0] for f in own]
    tiny = sum(0 < p.area < 3 for p in shapes)
    more = spikes = 0
    for p in shapes:
        if p.is_empty:
            continue
        q = np.asarray(p.exterior.coords)[:-1]
        a, b = q - np.roll(q, 1, axis=0), np.roll(q, -1, axis=0) - q
        n = np.maximum(np.hypot(*a.T) * np.hypot(*b.T), 1e-9)
        turn = np.degrees(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(axis=1)))
        more += max(0, int((np.abs(turn) > 4).sum()) - 4)
        spikes += int(((np.abs(turn) > 155) & (n > 0)).sum())
    slit = len(slits([solid(f)[0] for f in faces if f.get('kind') != 'screen']))
    return {'planes': len(shapes), 'tiny': tiny, 'more': more, 'spikes': spikes, 'slit': slit}


def slits(shapes):
    """The gaps up to a foot wide between some shapes."""
    whole = unary_union(shapes).buffer(0.001)
    shut = whole.buffer(0.15, join_style='mitre').buffer(-0.15, join_style='mitre').difference(whole.buffer(0.02))
    return [p for p in C_parts(shut) if p.area > 0.04 and p.length > 1.2]


def closed(faces, fixed):
    """The faces of a roof, each slit between them given to the one it lies along most. Those in `fixed` keep their shape."""
    some = [k for k, f in enumerate(faces) if f.get('kind') != 'screen']
    shapes = {k: solid(faces[k])[0] for k in some}
    for p in slits(list(shapes.values())):
        k = max((k for k in some if k not in fixed), key=lambda k: p.boundary.intersection(shapes[k].buffer(0.05)).length, default=None)
        if k is None or p.boundary.intersection(shapes[k].buffer(0.05)).length < 0.3 * p.length:
            continue
        rest = unary_union([q for j, q in shapes.items() if j != k])
        new = max(C_parts(unary_union([shapes[k], p.buffer(0.03, join_style='mitre')]).difference(rest)), key=lambda q: q.area).simplify(0.015)
        if not new.is_valid or len(new.interiors) != len(shapes[k].interiors) or new.area < shapes[k].area:
            continue
        _, q, h = solid(faces[k])
        tilt_ = plane_of(q, h)
        rings = []
        for r in (new.exterior, *new.interiors):
            c = np.asarray(r.coords)[:-1]
            if shapely.is_ccw(r) == (r is new.exterior or r.equals(new.exterior)):
                c = c[::-1]
            rings.append({'ring': C.lonlat(c), 'h': [round(float(off(tilt_, *a)), 2) for a in c]})
        shapes[k] = new
        faces[k] = {**faces[k], **rings[0], **({'holes': rings[1:]} if len(rings) > 1 else {}), 'area': round(new.area * math.sqrt(1 + math.hypot(*tilt_[:2]) ** 2), 1)}
    return faces


def seen(group, others, rows, hold):
    """The returns of a roof and the cells round it, in the way roofs.py had them, held against the shape it made."""
    s = R.gather(group, others)
    grid = s.grid
    o = np.array([grid.x0, grid.z0])
    old = []
    for n, b in enumerate(group):
        for k, f in enumerate(rows[b['id']]['faces']):
            shape, q, h = solid(f)
            if not shape.is_empty:
                old.append((n, shapely.transform(shape, lambda c: c - o), plane_of(q - o, h), f.get('kind'), (b['id'], k) in hold))
    whole = unary_union([shape.buffer(0.02) for _, shape, _, kind, held in old if not held and kind != 'screen'])
    cu, cv = grid.centres()
    mine = grid.inside(whole)
    near = shapely.contains_xy(whole.buffer(0.9), cu.ravel(), cv.ravel()).reshape(cu.shape)
    held = [shape for _, shape, _, kind, h in old if h or kind == 'screen']
    s.held = unary_union(held)
    shut = grid.inside(s.held) if held else np.zeros_like(mine)
    high = (s.c == 6) & (s.y > R.LOW)
    # what trees let through to a face already found
    for _, shape, p, kind, h in old:
        if h or kind == 'screen':
            continue
        x0, z0, x1, z1 = shape.bounds
        k = np.flatnonzero((s.c == 1) & (s.y > R.LOW) & (s.u > x0) & (s.u < x1) & (s.v > z0) & (s.v < z1))
        k = k[np.abs(s.y[k] - off(p, s.u[k], s.v[k])) < 0.07]
        high[k[shapely.contains_xy(shape, s.u[k], s.v[k])]] = True
    solid_ = nd.binary_closing(grid.sums(s.j[high], s.i[high], np.ones(high.sum())) > 0, np.ones((3, 3)))
    # A corner that lies nearer to the neighbor's outline than to its own was cut off, where that outline is a meter or two out
    # of place. What lies on one of these planes, touches it and is under no plane of the neighbor's is a part of this roof.
    theirs = solid_ & (s.who == 0) & ~shut
    if theirs.any():
        taken = [shapely.transform(shape, lambda c: c - o) for b in others for shape in b.get('roofed', ())]
        theirs &= ~grid.inside(unary_union(taken).buffer(0.3)) if taken else True
        for n, shape, p, kind, h in old:
            if h or kind or shape.area < 10:
                continue
            here = grid.inside(shape)
            on = high & theirs[s.j, s.i] & (np.abs(s.y - off(p, s.u, s.v)) < 0.08)
            level = nd.binary_closing(grid.sums(s.j[on], s.i[on], np.ones(on.sum())) > 0, np.ones((3, 3))) & theirs
            new = nd.binary_propagation(here, mask=here | nd.binary_opening(level | here, np.ones((3, 3)))) & ~here & theirs
            if new.sum() * CELL**2 > 0.6:
                s.who[new] = n + 1
                near |= new
                theirs &= ~new
    roof = solid_ & (s.who > 0) & near & ~shut
    k = high & roof[s.j, s.i]
    top = np.full(roof.shape, -9.0)
    np.maximum.at(top, (s.j[k], s.i[k]), s.y[k])
    k[k] = s.y[k] > top[s.j[k], s.i[k]] - 0.3
    s.kept = s.u[k], s.v[k], s.y[k]
    s.cell = s.j[k], s.i[k]
    s.roof, s.shut, s.mine, s.old = roof, shut, mine, old
    s.low = s.y < R.LOW
    s.bare = grid.sums(s.j[s.low], s.i[s.low], np.ones(s.low.sum())) > 0
    clear = s.bare & ~roof & ~shut
    s.clear = clear
    s.open = np.column_stack([cu[clear], cv[clear]])
    # what stands on the roof is no fault of the planes under it
    s.boxed = np.zeros(len(s.kept[0]), bool)
    q = np.column_stack(s.kept[:2])
    for b in group:
        for w in rows[b['id']].get('units') or []:
            m, t = C.metres([w['at']])[0] - o, math.radians(w['turn'])
            r = q - m
            s.boxed |= (np.abs(r @ [math.sin(t), -math.cos(t)]) < w['long'] / 2 + 0.15) & (np.abs(r @ [math.cos(t), math.sin(t)]) < w['wide'] / 2 + 0.15)
    return s


def beside(f, r):
    """Whether a line runs along a short one, a foot away at most."""
    turn = abs((f.angle - r.angle + 90) % 180 - 90)
    t = (r.m - f.m) @ f.d
    return turn < 12 and f.away(np.array([r.m]))[0] < 0.3 and f.lo - 0.3 < t < f.hi + 0.3 and r.hi - r.lo > 0.5 * (f.hi - f.lo)


def leaves(s):
    """The cells under a tree and just beside one."""
    leaf = (s.c == 1) & (s.y > R.LOW)
    return nd.binary_dilation(nd.uniform_filter((s.grid.sums(s.j[leaf], s.i[leaf], np.ones(leaf.sum())) > 0) * ~s.roof * 1.0, 3) > 0.3, iterations=2)


def plans(s, group, filled=False):
    """The plainer plans of a roof, the plainest first, each made only when the one before would not do: a net of corners as roofs.py makes them.
    When `filled`, the sides are read off planes without gaps or crumbs, which finds more of them, and little ones among them."""
    grid = s.grid
    u, v, y = (q[~s.boxed] for q in s.kept)
    j, i = (q[~s.boxed] for q in s.cell)
    if len(u) < 60:
        return []
    count = grid.sums(j, i, np.ones(len(y)))
    density = len(y) / max(1, (count > 0).sum()) / CELL**2
    hint = []
    for b in group:
        d = np.diff(np.vstack([b['ring'], b['ring'][:1]]), axis=0)
        hint += [(math.degrees(math.atan2(e[1], e[0])), math.hypot(*e) * 0.5) for e in d if math.hypot(*e) > 1]
    for _, shape, _, kind, _ in s.old:
        q = np.asarray(shape.exterior.coords)
        d = np.diff(q, axis=0)
        hint += [(math.degrees(math.atan2(e[1], e[0])), math.hypot(*e)) for e in d if math.hypot(*e) > 1.5]
    ax = R.axes(hint)
    # one main direction, and another only where a wing really stands askew
    old = [(shape, p) for _, shape, p, kind, held in s.old if not held and kind is None and shape.area > 0.3]
    if not old:
        return []
    found = sheets(old, u, v, y, ax)
    near = unary_union([shape for shape, _ in old])
    # what no plane explains: a roof that was melted into the one beside it
    least = np.ones(len(y))
    pts = shapely.points(u, v)
    for f in found:
        k = shapely.dwithin(f.shape, pts, 0.4)
        least[k] = np.minimum(least[k], np.minimum(((y[k] - off(f.p, u[k], v[k])) / NEAR) ** 2, 1))
    lost = grid.sums(j, i, least) / np.maximum(count, 1) > 0.6
    lost = nd.binary_opening(nd.binary_closing(lost & (count > 0), np.ones((2, 2))), np.ones((3, 3)))
    if lost.sum() * CELL**2 > 2.5:
        lost = nd.binary_dilation(lost, np.ones((3, 3))) & (count > 0)
        height = np.where(count > 0, grid.sums(j, i, y) / np.maximum(count, 1), np.nan)
        extra, lab = R.regions(grid, j, i, u, v, y, height, lost, least=2.0)
        cu, cv = grid.centres()
        more = []
        for n, p in enumerate(extra, 1):
            here = lab == n
            if here.sum() * CELL**2 < 2.0 or math.hypot(*p[:2]) > 1.6:
                continue
            shape = unary_union(shapely.box(cu[here] - CELL / 2, cv[here] - CELL / 2, cu[here] + CELL / 2, cv[here] + CELL / 2))
            more += [(q, p) for q in C_parts(shape) if q.area > 1.5]
        if more:
            found = sheets(old + more, u, v, y, ax)
    if not found or len(found) > 90:
        return []
    planes = [f.p for f in found]
    spots = [f.shape.buffer(1.5) for f in found]
    reach = [grid.inside(q) for q in spots]
    roof = s.roof & (count > 0)
    lab, _ = labels(s, planes, reach, u, v, y, j, i, roof)
    vague = ~s.roof & ~s.bare & ~s.shut
    lip = R.overhang(s.roof, s.bare, s.away, s.inner)
    under = vague & (s.away - s.inner <= lip) & (s.who > 0)
    past = vague & ~under & ~s.mine
    # lines: eaves and steps, off the old edge and off the returns
    lines = []
    for shape in C_parts(near.buffer(0.08, join_style='mitre').buffer(-0.08, join_style='mitre')):
        for ring in (shape.exterior, *shape.interiors):
            q = np.asarray(ring.simplify(0.12).coords)
            for a, b in zip(q[:-1], q[1:]):
                if math.hypot(*(b - a)) > 0.5:
                    m, way, n, kind = straight(np.array([a, b]), ax)
                    lines.append((m, way, n, kind, 1.0))
    for (a, b), path in R.chains(whole(lab, s.clear) if filled else lab):
        if len(path) < 3:
            continue
        q = path.copy()
        if len(q) > 4:
            q[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        q, cut = R.pieces(q, 0.33)
        for k, l in cut:
            r = q[k:l + 1]
            n = math.hypot(*(r[-1] - r[0]))
            if n < 0.6:
                continue
            if a and b:
                # where the two planes meet, the line on which they do is the side between them
                x = R.crossing(planes[a - 1], planes[b - 1])
                if x is not None and np.median(np.abs((r - x[0]) @ [-x[1][1], x[1][0]])) < max(0.5, min(1.0, 0.06 / x[2])):
                    continue
            m, way, n, kind = straight(r, ax)
            lines.append((m, way, n, kind, 1.0))
    out_ = s.low & s.clear[s.j, s.i]
    side = np.vstack([np.column_stack([u, v]), np.column_stack([s.u[out_], s.v[out_]])])
    tag = np.concatenate([lab[j, i], np.zeros(out_.sum(), int)])
    o = np.argsort(side[:, 0])
    side, tag = side[o], tag[o]
    def told(m, d, n):
        """Whether the returns show a slanted edge: open ground beside it, or a step. Under a tree the corner is taken for square."""
        t = m + np.linspace(-n / 2, n / 2, max(4, int(n / 0.3)))[:, None] * d
        sides = []
        for way in (0.5, -0.5):
            q = ((t + way * np.array([-d[1], d[0]])) / CELL).astype(int)
            q = q[:, 1].clip(0, grid.nz - 1), q[:, 0].clip(0, grid.nx - 1)
            sides.append((s.clear[q], lab[q]))
        (c1, l1), (c2, l2) = sides
        return (c1 | c2 | (l1 > 0) & (l2 > 0) & (l1 != l2)).mean() > 0.5

    edges = []
    for m, way, n, kind, w in lines:
        if kind == 'askew' and n < 2.2:
            continue
        d = np.array([math.cos(math.radians(way)), math.sin(math.radians(way))])
        if kind != 'along' and not told(m, d, n):
            continue
        edges.append(slid(Line(m, d, -n / 2, n / 2, 'edge', n * w * (1 if kind == 'along' else 0.7)), side, tag))
    hidden = R.mapped(group, grid, lip, vague)
    for f in hidden:
        m, way, n, kind = straight(f.ends(), ax)
        d = np.array([math.cos(math.radians(way)), math.sin(math.radians(way))])
        edges.append(Line(m, d, -n / 2, n / 2, 'edge', min(n, 3) * 0.3))
    folds = meets(planes, [f.shape for f in found])
    # The side of a plane that keeps its place is a side of what lies beside it, so that no slit opens between the two.
    rims = []
    for shape in C_parts(s.held):
        for ring in (shape.exterior, *shape.interiors):
            q = np.asarray(ring.coords)
            for a, b in zip(q[:-1], q[1:]):
                n = math.hypot(*(b - a))
                if n > 0.1:
                    rims.append(Line((a + b) / 2, (b - a) / n, -n / 2, n / 2, 'rim', 9.0))
    wall = R.party(s.who, s.roof, ax)
    cu, cv = grid.centres()

    def at(m):
        return np.column_stack([cu[m], cv[m]])

    leafy = leaves(s)
    cells = [(at(s.clear), 1.0, True), (at(s.shut), 3.0, True), (at((s.who == 0) & ~s.clear), 1.5, True), (at(past & ~leafy), 0.35, True), (at(past & leafy), 0.15, True), (at(under), 0.45, False)]
    sure = s.away[j, i] == 0
    def solved(gap, few, ease=1.0):
        kept = [f for f in together(edges, gap) if f.weight >= few and not any(beside(f, r) for r in rims)]
        lines = kept + together(folds, 0.12) + wall + rims
        if not 3 <= len(lines) <= 260:
            return None
        field = Fields(lines, planes, spots, u, v, y, sure, cells, density, ax, ease, s.held)
        if not field.polys or len(field.polys) > 9000:
            return None
        now = field.settle(field.solve())
        return field.score(now), len(lines), field, now

    def soft(q):
        return leafy[min(max(int(q[1] / CELL), 0), grid.nz - 1), min(max(int(q[0] / CELL), 0), grid.nx - 1)]

    for turn, how in enumerate(((0.9, 1.6), (0.55, 1.0), (0.3, 0.6), (0.3, 0.6, 0.45))):
        one = solved(*how)
        if one is None:
            continue
        price, _, field, now = one
        polys, mid = field.polys, field.mid
        near_ = s.who[(mid[:, 1] / CELL).astype(int).clip(0, grid.nz - 1), (mid[:, 0] / CELL).astype(int).clip(0, grid.nx - 1)]
        now = np.where(near_ == 0, 0, now)
        ok = (field.b < len(polys))
        a, b = field.a[ok], field.b[ok]
        ok = (now[a] > 0) & (now[a] == now[b]) & (near_[a] == near_[b])
        _, comp = connected_components(coo_matrix((np.ones(ok.sum()), (a[ok], b[ok])), (len(polys), len(polys))), directed=False)
        names = {}
        face = np.array([names.setdefault((c, l, w), len(names) + 1) if l else 0 for c, l, w in zip(comp.tolist(), now.tolist(), near_.tolist())])
        net = R.Net(polys, face, {f: planes[l - 1] for (_, l, _), f in names.items()}, soft)
        net.owner = {f: int(w) - 1 for (_, _, w), f in names.items()}
        net.tidy()
        s.net, s.density, s.ax = net, density, ax
        yield price, turn == 3


def remade(job):
    """A roof, or a row of them, given a plainer shape: the new rows, or nothing where the old ones stay."""
    group, others, rows, hold = job
    ids = [b['id'] for b in group]
    try:
        s = seen(group, others, rows, hold)
        old = [f for i in ids for k, f in enumerate(rows[i]['faces']) if (i, k) not in hold and f.get('kind') != 'screen']
        was = judged(old, s)
        before = {i: faults(rows[i]['faces']) for i in ids}
        needles = fins(old)
        found = []
        for price, last in (plan for filled in (False, True) for plan in plans(s, group, filled)):
            if last and any(not any(marks[:3]) for marks in found):
                break
            made = drawn(group, s, rows, hold)
            if made is None:
                continue
            now = [f for i in ids for k, f in enumerate(made[i]['faces']) if f.get('kind') != 'screen' and f not in kept_of(rows[i], i, hold)]
            is_ = judged(now, s)
            after = {i: faults(made[i]['faces']) for i in ids}
            gained = sum(b[i]['more'] * k + 3 * (b[i]['tiny'] + b[i]['spikes']) * k for b, k in ((before, 1), (after, -1)) for i in ids)
            slack = WORSE + (0.015 if gained >= 8 else 0)
            hole = torn(old, now, [rows[i]['faces'][k] for i, k in hold if i in ids], s)
            gone = lost(old, now, s)
            thin = sum(all(p.distance(q) > 0.3 for q in needles) for p in fins(now))
            if felled(old, now) or spilled(ids, old, now) or gone and gone[0] > 4:
                continue
            alike = is_['cover'] >= was['cover'] - WORSE / 3 and is_['rms'] <= was['rms'] + WORSE / 2
            if is_['cover'] >= was['cover'] - slack and is_['rms'] <= was['rms'] + slack and is_['bare'] <= was['bare'] + 2 + 0.01 * was['n'] * CELL**2 and is_['lap'] <= was['lap'] + 0.15 and hole < (1.0 if alike else 0.8):
                # one with a notch in it stands only where every other one failed
                if hole <= 0.6 and alike and not gone and not thin:
                    return ids, made, was, is_
                found.append((hole > 0.6, bool(gone), thin, price, len(found), made, is_))
            was['tried'] = is_, made
        if found:
            best = min(found)
            return ids, best[5], was, best[6]
        return ids, None, was, None
    except Exception as error:  # one odd roof must not stop the island
        return ids, None, {'error': f'{error!r} ' + traceback.format_exc(limit=-3)}, None


WORSE = 0.03  # how much smaller the share of the returns on a plane may be, and how many meters more the root mean square of what they miss by


def kept_of(row, i, hold):
    return [f for k, f in enumerate(row['faces']) if (i, k) in hold or f.get('kind') == 'screen']


def drawn(group, s, rows, hold):
    """The rows of a plan in the form of the record, with what stood on the roof and the screens it holds."""
    R.standing = lambda faces, shell: []
    got = R.describe(group, s)
    out = {}
    for b in group:
        i, old = b['id'], rows[b['id']]
        new = got.get(i)
        if not new:
            return None
        new.pop('stray', None), new.pop('roofed', None)
        # a face that cages.py names by its place in the row keeps that place
        for k in sorted(k for (n, k) in hold if n == i):
            if k > len(new['faces']):
                return None
            new['faces'].insert(k, old['faces'][k])
        new['faces'] = closed(new['faces'], {k for (n, k) in hold if n == i})
        new['faces'] += [f for k, f in enumerate(old['faces']) if f.get('kind') == 'screen' and (i, k) not in hold]
        if old.get('units'):
            new['units'] = old['units']
        new['edges'] = 'plain'
        out[i] = new
    return out


# ---------------------------------------------------------------- the whole island


def hands():
    """The buildings whose planes hands have drawn, and those that are modeled by themselves."""
    drawn_ = set()
    for f in [C.DATA / 'roofs-by-hand-2026.json', *sorted((C.DATA / 'places').glob('*.json'))]:
        d = json.loads(f.read_text())
        d = d if f.name.startswith('roofs') else d.get('roofs') or {}
        drawn_ |= set(d.get('buildings') or {})
        # what stands on a roof (`more`) and what a plane is painted in (`tones`) leave its planes as they are
        drawn_ |= {r['id'] for name in ('also', 'added', 'gone') for r in d.get(name) or [] if name != 'also' or set(r) - {'id', 'source', 'date', 'confidence', 'why', 'more', 'tones'}}
    alone = set()
    for f in (HOME / 'src/atlas').rglob('*.ts'):
        alone |= set(re.findall(r"\b(?:city|osm|isl|vil)-\d+\b", f.read_text()))
    return drawn_, alone


def jobs(rows, area=None):
    drawn_, alone = hands()
    leave = drawn_ | alone
    cages = json.loads((C.DATA / 'cages-2026.json').read_text())['roofs']
    hold = {(i, c['n']) for i, some in cages.items() for c in some}
    found = [b for b in C.buildings() if b['id'] in rows]
    for b in found:
        b['roofed'] = [solid(f)[0] for f in rows[b['id']].get('faces') or [] if f.get('kind') != 'screen']
    out = []
    for ids, group, others in R.groups(found):
        mine = [b for b in group if b['id'] not in leave and rows[b['id']].get('faces') and 'edges' not in rows[b['id']]]
        if not mine or area and not any(area.contains(b['shape'].centroid) for b in mine):
            continue
        rest = [b for b in group if b not in mine]
        out.append((mine, others + rest, {b['id']: rows[b['id']] for b in mine}, {h for h in hold if h[0] in ids}))
    return out


def read():
    """The roofs as roofs.py read them, before any was remade."""
    first = {k: r[k] for r in map(json.loads, (R.WORK / 'roofs.jsonl').read_text().splitlines()) for k in r['ids'] if k in r}
    R.screened(first)
    return {i: {k: q for k, q in r.items() if k not in ('roofed', 'stray')} for i, r in first.items()}


def harmed(job):
    """Whether the shape that a roof was given has lost something that roofs.py had read right, or has a fin that was not there."""
    group, others, rows, hold, made = job
    ids = [b['id'] for b in group]
    try:
        s = seen(group, others, rows, hold)
        old, now = ([f for i in ids for k, f in enumerate(some[i]['faces']) if (i, k) not in hold and f.get('kind') != 'screen'] for some in (rows, made))
        needles = fins(old)
        return ids, bool(lost(old, now, s)) or any(all(p.distance(q) > 0.3 for q in needles) for p in fins(now))
    except Exception as error:
        return ids, f'{error!r} ' + traceback.format_exc(limit=-3)


def main(area=None, out_=None, again=False):
    path = C.DATA / 'roofs-2026.json'
    data = json.loads(path.read_text())
    rows = data['buildings']
    began = time.time()
    # a hand has since corrected the planes that roofs.py read
    drawn_, _ = hands()
    back = [i for i in drawn_ if rows.get(i, {}).get('edges') == 'plain']
    first = read() if back or again else {}
    for i in back:
        rows[i] = first[i]
    if again:
        old = {i: first[i] if r.get('edges') == 'plain' and i in first else r for i, r in rows.items()}
        some = [(*job, {b['id']: rows[b['id']] for b in job[0]}) for job in jobs(old, area) if all(rows[b['id']].get('edges') == 'plain' for b in job[0])]
        with Pool(int(os.environ.get('WORKERS', 2)), maxtasksperchild=80) as pool:
            for ids, how in pool.imap(harmed, some, chunksize=4):
                if isinstance(how, str):
                    print(ids, how, flush=True)
                elif how:
                    rows.update({i: first[i] for i in ids})
        print(len(some), 'remade roofs or rows looked at again,', round(time.time() - began), 's', flush=True)
    todo = jobs(rows, area)
    print(len(todo), 'roofs or rows to look at,', len(back), 'given back to the hands that drew them,', round(time.time() - began), 's', flush=True)
    done = kept = 0

    def save():
        if SAYS not in data['note']:
            data['note'] += SAYS
        has = [r for r in rows.values() if r.get('faces')]
        data['counts'].update({
            'confidence': R.tally([r['confidence'] for r in has]),
            'faces': sum(len(r['faces']) for r in has),
            'estimatedFaces': sum(f.get('confidence') == 'estimated' for r in has for f in r['faces']),
            'edges': R.tally([r['edges'] for r in has if 'edges' in r]),
        })
        if out_:
            Path(out_).write_text(json.dumps(data))
        else:
            C.write('roofs-2026.json', data)

    with Pool(int(os.environ.get('WORKERS', 2)), maxtasksperchild=80) as pool:
        for n, (ids, new, was, _) in enumerate(pool.imap(remade, todo, chunksize=2)):
            if 'error' in was:
                print(ids, was['error'], flush=True)
            for i in ids:
                if new:
                    rows[i], done = new[i], done + 1
                else:
                    rows[i], kept = {**rows[i], 'edges': 'read'}, kept + 1
            if n % 100 == 99:
                print(n + 1, round(time.time() - began), 's', done, 'remade', kept, 'left', flush=True)
            if n % 300 == 299:  # what is done is kept, and a run that was broken off goes on from there
                save()
    if done or back or kept:
        save()
    print(done, 'remade,', kept, 'left as they were read,', round(time.time() - began), 's')


def measure(file=None):
    rows = json.loads(Path(file or C.DATA / 'roofs-2026.json').read_text())['buildings']
    all_ = [faults(r['faces']) for r in rows.values() if r.get('faces')]
    print(len(all_), 'roofs;', ', '.join(f'{name} {sum(q[k] for q in all_)} on {sum(q[k] > 0 for q in all_)}' for k, name in (('planes', 'planes'), ('tiny', 'planes under 3 square meters'), ('more', 'corners beyond four'), ('spikes', 'spikes'), ('slit', 'slits'))))
    has = [r for r in rows.values() if r.get('faces')]
    print('median miss', np.median([r['fit'] for r in has]), 'mean share of returns on a plane', round(float(np.mean([r['cover'] for r in has])), 4))


if __name__ == '__main__':
    words = sys.argv[1:]
    if words[:1] == ['measure']:
        measure(*words[1:2])
    elif words[:1] == ['again']:
        main(shapely.box(*map(float, words[1:5])) if len(words) > 4 else None, words[-1] if len(words) in (2, 6) else None, True)
    elif len(words) > 4:
        main(shapely.box(*map(float, words[:4])), words[4])
    else:
        main()
