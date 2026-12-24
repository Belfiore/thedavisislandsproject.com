"""Fences, walls, hedges, gates and nets as they stand today, and the island's edge.

  python scripts/scene/barriers.py read          find the runs in the lidar, a 100 m square at a time
  python scripts/scene/barriers.py               join and name them, write data/scene/barriers-2026.json
  python scripts/scene/barriers.py tones         read the tops of the fences on file in the aerial once more

What is found in a square is kept in .local/barriers/read, one file a kind: .json thin runs, .walls
masonry the survey marked as building, .hedges, and .npz a raster of what stands there. Delete a
file to have it read again. Places the lidar cannot settle are listed by hand in BY_HAND.
"""
import json
import sys
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud as K  # noqa: E402
import common as C  # noqa: E402

WORK = Path(__file__).resolve().parents[2] / '.local/barriers'
READ = WORK / 'read'
SIDE, MARGIN = 100, 12
LOW, HIGH = 0.45, 4.6      # a barrier's top lies between these heights above the ground
REACH = 2.5                # how far round a return its line is looked for
SLAB = 0.15                # how near in height the returns of one top are
BEAM = 0.14                # half the width a thin top is smeared to by the beam and the two passes
TURNS = 60                 # directions tried, 3 degrees apart


# ---------------------------------------------------------------- the returns


def ground(a, x0, z0, x1, z1, cell=0.5):
    """The height of the ground on a half-metre raster, filled under what stands on it."""
    nx, nz = int(np.ceil((x1 - x0) / cell)), int(np.ceil((z1 - z0) / cell))
    k = np.isin(a['c'], (2, 20))
    at = ((a['z'][k] - z0) / cell).astype(int).clip(0, nz - 1) * nx + ((a['x'][k] - x0) / cell).astype(int).clip(0, nx - 1)
    n = np.bincount(at, minlength=nx * nz)
    s = np.bincount(at, a['y'][k], minlength=nx * nz)
    if not n.any():
        return np.zeros((nz, nx)), np.zeros((nz, nx), bool)
    seen = (n > 0).reshape(nz, nx)
    level = np.where(n > 0, s / np.maximum(n, 1), 0).reshape(nz, nx)
    near = nd.distance_transform_edt(~seen, return_distances=False, return_indices=True)
    return nd.gaussian_filter(level[tuple(near)], 1.0, mode='nearest'), seen


class Square:
    """The returns of a rectangle with their height above the ground, and what is building."""

    def __init__(self, x0, z0, x1, z1):
        a = K.load(x0, z0, x1, z1)
        self.box = (x0, z0, x1, z1)
        k = a['c'] != 7
        a = {n: v[k] for n, v in a.items()}
        level, self.land = ground(a, x0, z0, x1, z1)
        self.level = level
        self.x, self.z, self.c, self.of, self.n, self.i, self.y = a['x'], a['z'], a['c'], a['of'], a['n'], a['i'], a['y']
        self.h = self.y - nd.map_coordinates(level, [(self.z - z0) / 0.5 - 0.5, (self.x - x0) / 0.5 - 0.5], order=1, mode='nearest')
        shape = (int(np.ceil((z1 - z0) * 4)), int(np.ceil((x1 - x0) * 4)))
        roof = np.zeros(shape, bool)
        on = (self.c == 6) & (self.h > 1.8)
        on[on] = ~self.clipped(self.x[on], self.z[on], shape)
        roof[self.cell(self.x[on], self.z[on], shape)] = True
        self.roof = nd.binary_opening(nd.binary_closing(roof, iterations=2), iterations=2)
        self.eaves = nd.binary_dilation(self.roof, iterations=2)

    def clipped(self, x, z, shape):
        """Which returns marked as building are a clipped hedge: green, and away from every building's
        outline. The survey takes a level top for a roof."""
        foot, box = np.zeros(shape, np.uint8), Polygon([(self.box[i], self.box[j]) for i, j in ((0, 1), (2, 1), (2, 3), (0, 3))])
        shapes, tree = outlines()
        for j in tree.query(box):
            ring = np.array(shapes[j].buffer(1.0).exterior.coords)
            cv2.fillPoly(foot, [np.round((ring - self.box[:2]) * 4).astype(np.int32)], 1)
        away, green = foot[self.cell(x, z, shape)] == 0, np.zeros(len(x), bool)
        if away.any():
            red, grass, blue = photo(x[away], z[away]).T
            green[away] = (grass - (red + blue) / 2 > 6) & (red + grass + blue < 420)
        return green

    def cell(self, x, z, shape=None):
        shape = shape or self.roof.shape
        return ((z - self.box[1]) * 4).astype(int).clip(0, shape[0] - 1), ((x - self.box[0]) * 4).astype(int).clip(0, shape[1] - 1)

    def reach(self, points):
        """What share of the pulses gets down to a barrier's height round each point, 0 to 1."""
        if not hasattr(self, 'low'):
            k = self.h < 1.6
            self.low = nd.uniform_filter(np.bincount(np.ravel_multi_index(self.cell(self.x[k], self.z[k]), self.roof.shape), minlength=self.roof.size).reshape(self.roof.shape).astype(float), 3) * 16
        return np.minimum(1, self.low[self.cell(points[:, 0], points[:, 1])] / 25)

    def end(self, p, d):
        """What lies past the end of a run: a building, the open, or leaves that hide what follows."""
        ahead = np.asarray(p) + np.asarray(d) * np.arange(0.2, 0.9, 0.2)[:, None]
        if self.eaves[self.cell(ahead[:, 0], ahead[:, 1])].any():
            return 'roof'
        return 'open' if self.reach(np.asarray(p) + np.asarray(d) * np.arange(0.4, 1.7, 0.4)[:, None]).mean() > 0.35 else 'hidden'

    def standing(self):
        """The returns that could be the top of a barrier: low, and not on or against a roof."""
        near = nd.binary_dilation(self.roof, iterations=1)
        k = (self.h > LOW) & (self.h < HIGH) & (self.c != 6) & (self.c != 9) & ~near[self.cell(self.x, self.z)]
        return np.column_stack([self.x[k], self.z[k]]).astype(float), self.h[k].astype(float), self.of[k], self.i[k]


@lru_cache(24)
def _picture(bx, bz):
    return aerial.load(bx * SIDE, bz * SIDE, (bx + 1) * SIDE, (bz + 1) * SIDE).astype(np.float32)


def photo(x, z):
    """The colour of the County's aerial at any points, read between its pixels."""
    out = np.zeros(x.shape + (3,), np.float32)
    bx, bz = np.floor(x / SIDE).astype(int), np.floor(z / SIDE).astype(int)
    for a, b in sorted(set(zip(bx.ravel().tolist(), bz.ravel().tolist()))):
        k = (bx == a) & (bz == b)
        at = [(z[k] - b * SIDE) * aerial.PX - 0.5, (x[k] - a * SIDE) * aerial.PX - 0.5]
        for n in range(3):
            out[k, n] = nd.map_coordinates(_picture(a, b)[..., n], at, order=1, mode='nearest')
    return out


# ---------------------------------------------------------------- thin runs


def leaning(P, h, asked):
    """For every return asked about, the direction in which most of its neighbours at the same height
    lie in a line with it, how many do, and how many neighbours there are."""
    X = np.column_stack([P, h * (REACH / SLAB)])
    tree = cKDTree(X)
    best, most, all_ = np.zeros(len(P)), np.zeros(len(P)), np.zeros(len(P))
    asked = np.flatnonzero(asked)
    for s in range(0, len(asked), 1500):
        some = asked[s : s + 1500]
        found = tree.query_ball_point(X[some], REACH)
        m = len(found)
        size = np.array([len(f) for f in found])
        i, j = np.repeat(np.arange(m), size), np.concatenate(found).astype(int)
        r = P[j] - P[some][i]
        far = np.hypot(r[:, 0], r[:, 1])
        k = far > 0.35
        i, far, r = i[k], far[k], r[k]
        toward = np.arctan2(r[:, 1], r[:, 0]) % np.pi * TURNS / np.pi
        half = np.arcsin(np.minimum(1, BEAM / far)) * TURNS / np.pi
        first, last = np.ceil(toward - half).astype(int), np.floor(toward + half).astype(int) + 1
        step = np.zeros(m * (TURNS + 1))
        for turn in (0, TURNS, -TURNS):
            a, b = (first + turn).clip(0, TURNS), (last + turn).clip(0, TURNS)
            ok = b > a
            step += np.bincount(i[ok] * (TURNS + 1) + a[ok], minlength=len(step)) - np.bincount(i[ok] * (TURNS + 1) + b[ok], minlength=len(step))
        votes = np.cumsum(step.reshape(m, TURNS + 1)[:, :-1], axis=1)
        best[some], most[some] = votes.argmax(1) * np.pi / TURNS, votes.max(1)
        all_[some] = np.bincount(i, minlength=m)
    return best, most, all_


def across(P, c, d):
    r = P - c
    return r @ d, r[:, 1] * d[0] - r[:, 0] * d[1]


def grow(P, h, tree, at, turn, top, used, gap=4, step=0.25):
    """Follow a line both ways from a return, straightening it as it lengthens, until `gap` steps
    of 0.25 m go by with nothing on it."""
    d, c, reach = np.array([np.cos(turn), np.sin(turn)]), np.array(at, float), 2.5
    for pass_ in range(12):
        near = np.array(tree.query_ball_point(c, reach + 1.5), int)
        near = near[~used[near]]
        p, high = P[near], h[near]
        for narrow in (0.22, 0.15):
            u, v = across(p, c, d)
            k = (abs(v) < 0.22) & (abs(high - top) < 0.22)
            if k.sum() < 5:
                return None
            w = np.maximum(0, 1 - (v[k] / narrow) ** 2)
            A = np.column_stack([np.ones(k.sum()), u[k]])
            a, b = np.linalg.solve((A * w[:, None]).T @ A + 1e-6 * np.eye(2), (A * w[:, None]).T @ v[k])
            c = c + np.array([-d[1], d[0]]) * a
            d = np.array([d[0] - d[1] * b, d[1] + d[0] * b]) / np.hypot(1, b)
        u, v = across(p, c, d)
        k = (abs(v) < 0.17) & (abs(high - top) < 0.22)
        if k.sum() < 5:
            return None
        filled = np.unique(np.floor(u[k] / step).astype(int))
        lo = hi = int(np.argmin(abs(filled)))
        if abs(filled[lo]) > 4:
            return None
        while lo > 0 and filled[lo] - filled[lo - 1] <= gap:
            lo -= 1
        while hi < len(filled) - 1 and filled[hi + 1] - filled[hi] <= gap:
            hi += 1
        u0, u1 = filled[lo] * step, (filled[hi] + 1) * step
        k &= (u >= u0) & (u <= u1)
        if k.sum() < 5:
            return None
        top, half, settled = np.median(high[k]), (u1 - u0) / 2, (u1 - u0) / 2 + 1.0 <= reach
        c = c + d * (u0 + u1) / 2
        reach = half + 1.5
        if settled and pass_ > 3:
            break
    return {'c': c, 'd': d, 'half': half, 'top': top, 'on': near[k]}


def measure(P, h, of, light, tree, g):
    """What sets a barrier's top apart from the edge of a bush or a car: how many returns it has a
    metre, how full the strips either side are at its height, how level it is."""
    near = np.array(tree.query_ball_point(g['c'], g['half'] + 0.8), int)
    u, v = across(P[near], g['c'], g['d'])
    k = abs(u) <= g['half']
    near, u, v, high = near[k], u[k], v[k], h[near[k]]
    slab, on = abs(high - g['top']) < 0.22, abs(v) < 0.17
    n = max(1, int((slab & on).sum()))
    beside = [((slab & (v * s > 0.25) & (v * s < 0.6)).sum() * 0.97) / n for s in (1, -1)]
    parts = max(1, round(g['half'] * 4))
    part = ((u + g['half']) / (2 * g['half']) * parts).astype(int).clip(0, parts - 1)
    tops = np.full(parts, np.nan)
    np.fmax.at(tops, part[slab & on], high[slab & on])
    middle = nd.median_filter(np.where(np.isnan(tops), np.nanmedian(tops), tops), 5, mode='nearest')
    mine = near[slab & on]
    return {
        'height': float(np.percentile(high[slab & on], 90)), 'dense': n / (2 * g['half']), 'full': max(beside), 'spare': min(beside),
        'seen': float(np.isfinite(tops).mean()), 'rough': float(np.nanmean(abs(tops - middle))),
        'below': float((on & (high < g['top'] - 0.3)).sum() / n), 'above': float((on & (high > g['top'] + 0.3)).sum() / n),
        'thick': float(np.diff(np.percentile(v[slab & (abs(v) < 0.4)], [10, 90]))[0]), 'whole': float((of[mine] == 1).mean()), 'light': float(np.median(light[mine])),
    }


def follow(P, h, tree, reach, c, d, top, limit=24):
    """How far a known top goes on past its end, under leaves or behind a hedge, in metres. A metre
    counts for it when it holds more returns at that height on the line than beside it, against it
    when pulses pass the line and find nothing, and hardly at all where leaves hide the line."""
    near = np.array(tree.query_ball_point(c + d * limit / 2, limit / 2 + 1), int)
    if not len(near):
        return 0.0, 0.0
    u, v = across(P[near], c, d)
    k = (u > 0) & (u < limit) & (abs(v) < 0.7) & (abs(h[near] - top) < 0.2)
    u, v = u[k], v[k]

    def count(mask):
        return np.bincount(u[mask].astype(int), minlength=limit)[:limit].astype(float)

    on = count(abs(v) < 0.17)
    beside = np.maximum(count((v > 0.25) & (v < 0.6)), count((v < -0.25) & (v > -0.6))) * 0.97
    dull = nd.uniform_filter1d(beside, 3, mode='nearest') + 0.3
    bright = 4.0 * reach(c + d * (np.arange(limit)[:, None] + 0.5))
    gain = np.cumsum(on * np.log((dull + bright) / dull) - bright)
    stop = np.flatnonzero(np.maximum.accumulate(np.maximum(gain, 0)) - gain > 5)
    gain = gain[: stop[0]] if len(stop) else gain
    if not len(gain) or gain.max() < 4:
        return 0.0, 0.0
    last = abs(v) < 0.17
    end = u[last & (u < gain.argmax() + 1)].max()
    return float(end), float(np.median(v[last & (u > end - 2) & (u <= end)]))


def parcel_seeds(P, h, tree, lines):
    """Where returns gather at one height along a parcel line, near enough to it to be its fence.
    A long weak run under trees is found this way and not from its returns alone."""
    seeds = []
    for a, b in lines:
        long = np.hypot(*(b - a))
        if long < 3:
            continue
        d = (b - a) / long
        for s in np.arange(0, max(long - 3, 0.1), 3.0):
            c = a + d * min(s + 3, long / 2 if long < 6 else long - 3)
            near = np.array(tree.query_ball_point(c, 3.6), int)
            if len(near) < 8:
                continue
            u, v = across(P[near], c, d)
            k = (abs(u) < 3) & (abs(v) < 1.6)
            if k.sum() < 8:
                continue
            H = np.histogram2d(v[k], h[near[k]], [np.arange(-1.6, 1.61, 0.1), np.arange(LOW, HIGH, 0.1)])[0]
            S = nd.uniform_filter(H, 3, mode='constant') * 9
            side = np.maximum(np.roll(S, 5, axis=0), np.roll(S, -5, axis=0))
            score = np.where((S >= 9) & (S > 1.7 * side), S - side, 0)
            i, j = np.unravel_index(score.argmax(), score.shape)
            if score[i, j] > 0:
                seeds.append((score[i, j], c + np.array([-d[1], d[0]]) * (-1.55 + 0.1 * i), np.arctan2(d[1], d[0]), LOW + 0.05 + 0.1 * j))
    return sorted(seeds, key=lambda s: -s[0])


def runs(P, h, of, light, lines, reach):
    """Every thin level run among the returns, strongest first, each return used once."""
    if len(P) < 10:
        return []
    tree, used, tried, found = cKDTree(P), np.zeros(len(P), bool), np.full(len(P), np.nan), []
    # Above head height only what stops a whole pulse can be a wall's top: the rest is leaves.
    # Only one return in three to seven is asked, fewer where there are many: a line worth keeping has
    # ten or more.
    turn, most, all_ = leaning(P, h, ((h < 2.7) | (of == 1)) & (np.arange(len(P)) % int(np.clip(len(P) / 25000, 3, 7)) == 0))
    good = (most >= 7) & (most >= np.where(h > 2.7, 0.45, 0.3) * all_)

    def keep(g, least):
        if g is None or g['half'] * 2 < least:
            return
        m = measure(P, h, of, light, tree, g)
        if m['full'] < 0.75 and m['seen'] > 0.6 and m['rough'] < 0.1:
            used[g['on']] = True
            found.append({'a': g['c'] - g['d'] * g['half'], 'b': g['c'] + g['d'] * g['half'], **m})
        else:
            tried[g['on']] = np.arctan2(g['d'][1], g['d'][0]) % np.pi  # leaves: no need to follow this line again

    for i in np.argsort(-most * most / np.maximum(all_, 1), kind='stable'):
        if good[i] and not used[i] and not abs((tried[i] - turn[i] + np.pi / 2) % np.pi - np.pi / 2) < 0.1:
            keep(grow(P, h, tree, P[i], turn[i], h[i], used), 1.2)
            used[i] = True
    for _, at, way, top in parcel_seeds(P, h, tree, lines):
        keep(grow(P, h, tree, at, way, top, used, gap=7), 4.0)
    for r in found:
        r['added'] = 0.0
        if alone(r):
            for end, other in (('b', 'a'), ('a', 'b')):
                for _ in range(3):
                    d = (r[end] - r[other]) / np.hypot(*(r[end] - r[other]))
                    if reach(r[end] + d * np.arange(0.4, 2.1, 0.4)[:, None]).mean() > 0.6:
                        break
                    far, off = follow(P, h, tree, reach, r[end], d, r['height'] - 0.05)
                    if far < 0.3:
                        break
                    r[end] = r[end] + d * far + np.array([-d[1], d[0]]) * off
                    r['added'] += far
    return found


@lru_cache(None)
def parcel_lines():
    """The sides of every parcel, each once, in scene metres."""
    seen, out = set(), []
    for parcel in json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels']:
        for ring in parcel['rings']:
            p = C.metres(ring)
            if (abs(p) > 4000).any():
                continue
            for a, b in zip(p, np.roll(p, -1, axis=0)):
                key = tuple(sorted((tuple(np.round(a, 1)), tuple(np.round(b, 1)))))
                if key not in seen:
                    seen.add(key)
                    out.append((a, b))
    return np.array(out)


def lines_in(x0, z0, x1, z1):
    s = parcel_lines()
    lo, hi = s.min(axis=1), s.max(axis=1)
    return s[(hi[:, 0] > x0) & (lo[:, 0] < x1) & (hi[:, 1] > z0) & (lo[:, 1] < z1)]


def walls(s):
    """Garden walls the survey took for buildings: thin runs among the low returns marked as building
    that no roof stands over."""
    built = s.c == 6
    high, low = np.zeros(s.roof.shape, bool), built & (s.h > 0.6) & (s.h < 2.45)
    tall = built & (s.h > 2.9)
    high[s.cell(s.x[tall], s.z[tall])] = True
    low[low] = ~nd.binary_dilation(high, iterations=2)[s.cell(s.x[low], s.z[low])]
    P = np.column_stack([s.x[low], s.z[low]]).astype(float)
    return runs(P, s.h[low].astype(float), s.of[low], s.i[low], lines_in(*s.box), s.reach)


def fences(s):
    return runs(*s.standing(), lines_in(*s.box), s.reach)


def read(bx, bz):
    """One square, kept in .local for the joining: its thin runs, the walls among its buildings and
    its hedges, each in its own file and only where that is not there yet."""
    s, x0, z0 = None, bx * SIDE - MARGIN, bz * SIDE - MARGIN
    for kind, find in (('.json', fences), ('.walls', walls), ('.hedges', hedges)):
        path = (READ / f'{bx:+05d}{bz:+05d}').with_suffix(kind)
        if path.exists():
            continue
        s = s or Square(x0, z0, x0 + SIDE + 2 * MARGIN, z0 + SIDE + 2 * MARGIN)
        rows = []
        for r in find(s):
            row = {k: [round(float(c), 3) for c in v] if k in 'ab' else round(v, 3) for k, v in r.items()}
            rows.append(row if kind == '.hedges' else {**row, 'ends': [s.end(r['a'], -way_of(r)), s.end(r['b'], way_of(r))]})
        path.write_text(json.dumps(rows))
    return bx, bz


FINE, STEP_UP, LAYERS = 0.2, 0.3, 12  # the raster of what stands: its cell, and the height and number of its layers


@lru_cache(60)
def cells(bx, bz):
    """A square as fine cells: how many returns each layer from 0.45 m up holds, how many pulses get
    down past it, and where the buildings are. Kept in .local once made."""
    path = READ / f'{bx:+05d}{bz:+05d}.npz'
    if not path.exists():
        x0, z0 = bx * SIDE, bz * SIDE
        s, n = Square(x0 - 2, z0 - 2, x0 + SIDE + 2, z0 + SIDE + 2), int(SIDE / FINE)
        i, j = np.floor((s.x - x0) / FINE).astype(int), np.floor((s.z - z0) / FINE).astype(int)
        k = (i >= 0) & (j >= 0) & (i < n) & (j < n) & (s.c != 9)
        layer = np.floor((s.h - LOW) / STEP_UP).astype(int)
        up = k & (layer >= 0) & (layer < LAYERS) & ((s.c != 6) | ~s.roof[s.cell(s.x, s.z)])
        stand = np.bincount(layer[up] * n * n + j[up] * n + i[up], minlength=LAYERS * n * n).reshape(LAYERS, n, n)
        down = np.bincount(j[k & (layer < 0)] * n + i[k & (layer < 0)], minlength=n * n).reshape(n, n)
        u = np.arange(n) * FINE + x0 + FINE / 2
        roof = s.roof[s.cell(*np.meshgrid(u, u - x0 + z0))]
        np.savez_compressed(path, stand=stand.clip(0, 255).astype(np.uint8), down=nd.uniform_filter(down.astype(np.float32), 5) * 25, roof=roof)
    with np.load(path) as kept:
        return kept['stand'], kept['down'], kept['roof']


def standing_at(x, z, low, high):
    """At any points: how many returns stand between two heights, how many pulses reach the ground
    within half a metre, and whether the point is on a building."""
    shape = x.shape
    x, z = x.ravel(), z.ravel()
    count, down, roof = np.zeros(len(x)), np.zeros(len(x)), np.zeros(len(x), bool)
    first, last = max(0, int(np.floor((low - LOW) / STEP_UP))), min(LAYERS, int(np.ceil((high - LOW) / STEP_UP)))
    bx, bz = np.floor(x / SIDE).astype(int), np.floor(z / SIDE).astype(int)
    for a, b in sorted(set(zip(bx.tolist(), bz.tolist()))):
        k = (bx == a) & (bz == b)
        i, j = ((x[k] - a * SIDE) / FINE).astype(int).clip(0, 499), ((z[k] - b * SIDE) / FINE).astype(int).clip(0, 499)
        stand, down_, roof_ = cells(a, b)
        count[k], down[k], roof[k] = stand[first:last, j, i].sum(axis=0), down_[j, i], roof_[j, i]
    return count.reshape(shape), down.reshape(shape), roof.reshape(shape)


# ---------------------------------------------------------------- the island's edge


WATER = -0.05     # NAVD88 metres: the water when the lidar was flown, read from its water returns
INLAND, OUT = 9.0, 11.0   # how far each side of the drawn shore the real edge is looked for
CELL = 0.25


def stations(ring, step=1.0):
    """Points along a shore, the direction along it and the direction out to the water at each."""
    line, land = LineString(np.vstack([ring, ring[:1]])), Polygon(ring)
    at = np.arange(0, line.length, step)
    p = np.array([line.interpolate(u).coords[0] for u in at])
    a, b = (np.array([line.interpolate((u + e) % line.length).coords[0] for u in at]) for e in (-3, 3))
    d = (b - a) / np.maximum(np.hypot(*(b - a).T), 1e-6)[:, None]
    out = np.column_stack([-d[:, 1], d[:, 0]])
    inside = np.mean([land.buffer(0).contains(Point(q)) for q in (p + out * 1.5)[::25]])
    return p, d, -out if inside > 0.5 else out


def slices(ring):
    """A shore cut across at every metre, in quarter-metre cells from inland to the water: the height
    of the ground returns in each cell, NaN where there are none."""
    p, d, out = stations(ring)
    n, m = len(p), int((INLAND + OUT) / CELL)
    total, count = np.zeros((n, m)), np.zeros((n, m))
    for s in range(0, n, 60):
        some = range(s, min(s + 60, n))
        near = p[s : s + 60]
        a = K.load(*(near.min(axis=0) - OUT - 2), *(near.max(axis=0) + OUT + 2))
        k = np.isin(a['c'], (2, 20)) & (a['y'] < 3.6) & (a['y'] > WATER + 0.2)
        P, y = np.column_stack([a['x'][k], a['z'][k]]).astype(float), a['y'][k]
        for i in some if len(P) else ():
            r = P - p[i]
            u, v = r @ d[i], r @ out[i]
            k = (abs(u) < 1.0) & (v > -INLAND) & (v < OUT - 0.01)
            j = ((v[k] + INLAND) / CELL).astype(int)
            total[i] += np.bincount(j, y[k], minlength=m)
            count[i] += np.bincount(j, minlength=m)
    return p, d, out, np.where(count > 1, total / np.maximum(count, 1), np.nan)


def edge(level):
    """Where the land's top edge runs through the slices: the cell at each metre where high ground
    stops, chosen together so that the line does not jump about. Returns the cell and whether the
    lidar saw the edge there or it is carried across under trees."""
    n, m = level.shape
    high = np.nan_to_num(level, nan=-1) > 0.85
    cost = np.full((n, m), 4.0)
    drawn = int(INLAND / CELL)
    for c in range(3, m - 8):
        here = level[:, c]
        after = np.nan_to_num(level[:, c + 1 : c + 5], nan=-1).max(axis=1)
        edge_ = high[:, c] & (after < here - 0.35)
        behind = high[:, c - 3 : c].sum(axis=1)
        beyond = high[:, c + 1 : c + 21].sum(axis=1)
        cost[edge_, c] = (0.6 * (3 - behind) + 0.25 * beyond)[edge_]
    cost += 0.02 * abs(np.arange(m) - drawn)
    pull = 0.5 * CELL * 4 * abs(np.arange(m)[:, None] - np.arange(m)[None])
    best, back = cost[0].copy(), np.zeros((n, m), int)
    for i in range(1, n):
        way = best[:, None] + pull
        back[i] = way.argmin(axis=0)
        best = way.min(axis=0) + cost[i]
    path = np.zeros(n, int)
    path[-1] = best.argmin()
    for i in range(n - 1, 0, -1):
        path[i - 1] = back[i][path[i]]
    return path, cost[np.arange(n), path] < 3.0


def foot(row, c):
    """What lies below the edge of a slice: how far rock or sand runs out from it, and whether the
    edge falls at once, as a wall does, or in a slope. None where nothing was seen."""
    beyond = row[c + 1 : c + 45]
    known = np.flatnonzero(np.isfinite(beyond))
    here = np.nanmedian(row[max(0, c - 2) : c + 1]) if np.isfinite(row[max(0, c - 2) : c + 1]).any() else np.nan
    if not np.isfinite(here):
        return 0.0, None
    if not len(known) or known[0] > 5:
        return 0.0, True
    out = known[: 1 + np.argmax(np.append(np.diff(known) > 5, True))]
    fall = beyond[1:4]
    return (out[-1] + 1) * CELL, bool(not np.isfinite(fall).any() or np.nanmax(fall) < here - 0.55)


def slope(row):
    """A shore without a wall: the cell where the ground meets the water, the cell where it stops
    rising inland, and its height there. None where the lidar did not see it."""
    known = np.flatnonzero(np.isfinite(row))
    if len(known) < 5:
        return None
    breaks = np.flatnonzero(np.diff(known) > 6)
    low = [k for k in known if row[k] < 0.75 and k > INLAND / CELL - 32]
    if not low:
        return None
    first = low[0] if not len(breaks) else min(low, key=lambda k: abs(k - INLAND / CELL))
    foot_ = first
    while foot_ + 1 < len(row) and np.isfinite(row[foot_ + 1 : foot_ + 5]).any() and np.nanmin(row[foot_ + 1 : foot_ + 5]) < 0.75:
        foot_ += 1
    crest = first
    while crest > 5:
        inland = row[crest - 5 : crest]
        if not np.isfinite(inland).any() or np.nanmax(inland) < row[crest] + 0.12 and row[crest] > 0.6:
            break
        crest = crest - 5 + int(np.nanargmax(inland))
    return foot_, crest, float(row[crest])


def settle(labels, size=11):
    """The commonest label round each station, so that a stretch of shore is one thing."""
    names = sorted(set(labels))
    votes = np.array([nd.uniform_filter1d(np.array([l == n for l in labels], float), size, mode='wrap') for n in names])
    return [names[i] for i in votes.argmax(axis=0)]


def shoreline(ring):
    """The top edge of a shore at every metre, what it is there, how high and how far it runs out."""
    p, d, out, level = slices(ring)
    path, seen = edge(level)
    n = len(p)
    v, tall, wide = (path + 1) * CELL - INLAND, np.full(n, np.nan), np.zeros(n)
    labels = []
    for i in range(n):
        wide[i], wall = foot(level[i], path[i])
        near = level[i][max(0, path[i] - 3) : path[i] + 1]
        tall[i] = np.nanmedian(near) if seen[i] and np.isfinite(near).any() else np.nan
        labels.append('wall' if seen[i] and wall else 'slope' if slope(level[i]) else 'hidden')
    kind = settle(labels)
    for i in range(n):
        if kind[i] == 'slope':
            s = slope(level[i])
            v[i], tall[i], wide[i] = ((s[1] + 1) * CELL - INLAND, s[2], (s[0] - s[1]) * CELL) if s else (np.nan,) * 3
        elif kind[i] == 'wall' and labels[i] != 'wall':
            v[i] = tall[i] = np.nan
    return p, out, v, tall, wide, np.array(kind)


def merged(kind, wide, least=12):
    """Stretches of shore as (start, stop, kind), none shorter than `least` metres, and a wall that
    stands in a long run of rock counted as the rock it was read from."""
    cuts = [0, *(np.flatnonzero(kind[1:] != kind[:-1]) + 1).tolist(), len(kind)]
    parts = [[a, b, str(kind[a])] for a, b in zip(cuts, cuts[1:])]
    for part in parts:
        a, b, k = part
        spread = wide[a:b][np.isfinite(wide[a:b])]
        if k == 'wall' and b - a < 62 and len(spread) and np.median(spread) >= 1.4:
            part[2] = 'slope'
    while True:
        for n in range(len(parts) - 1, 0, -1):
            if parts[n][2] == parts[n - 1][2]:
                parts[n - 1][1] = parts.pop(n)[1]
        short = [n for n, (a, b, _) in enumerate(parts) if b - a < least]
        if not short or len(parts) < 2:
            return parts
        n = min(short, key=lambda n: parts[n][1] - parts[n][0])
        beside = [m for m in (n - 1, n + 1) if 0 <= m < len(parts)]
        parts[n][2] = parts[max(beside, key=lambda m: parts[m][1] - parts[m][0])][2]


def bank(p, out, v, wide):
    """What a shore without a wall is made of, from the aerial: sand is bright and even, rock is pale
    and broken, and the rest is a planted or muddy bank."""
    u = np.arange(0, max(np.nanmedian(wide), 1.0), 0.1)
    strip = p[:, None] + out[:, None] * (v[:, None] + u[None])[..., None]
    rgb = photo(strip[..., 0], strip[..., 1])
    tone = rgb.mean(axis=2)
    bright, broken = np.median(tone), np.median(abs(np.diff(tone, axis=1)))
    return 'sand' if bright > 195 and broken < 4 else 'riprap' if bright > 140 and broken >= 7 else 'bank'


def smoothed(v, size):
    """A line of offsets with single wild readings taken out and gaps carried across."""
    known = np.flatnonzero(np.isfinite(v))
    if not len(known):
        return np.zeros(len(v))
    return nd.median_filter(np.interp(np.arange(len(v)), known, v[known]), size, mode='nearest')


def shore_records(ring):
    """The island's edge as records: a wall's line runs along the top of its water face, and a
    slope's along the top of the slope."""
    p, out, v, tall, wide, kind = shoreline(ring)
    seen = np.isfinite(v)
    records = []
    for a, b, k in merged(kind, wide):
        edge_ = smoothed(v[a:b], 5 if k == 'wall' else 15)
        high = smoothed(tall[a:b], 15) if np.isfinite(tall[a:b]).any() else np.full(b - a, np.nan)
        run_ = smoothed(wide[a:b], 15)
        # Cut where the height of the edge steps by a quarter of a metre, or after 80 m.
        cuts, last = [0], 0
        for i in range(1, b - a):
            if i - last >= 8 and (i - last >= 80 or abs(high[i] - np.nanmedian(high[last:i])) > 0.25) and b - a - i >= 8:
                cuts.append(i)
                last = i
        for s, e in zip(cuts, cuts[1:] + [b - a]):
            r = slice(a + s, min(a + e + 1, len(p)))
            off = np.append(edge_[s:e], edge_[min(e, b - a - 1)])[: r.stop - r.start]
            line = LineString(p[r] + out[r] * off[:, None]).simplify(0.2 if k == 'wall' else 0.4)
            share, far = float(seen[a + s : a + e].mean()), float(np.median(run_[s:e]))
            if k == 'slope':
                shore = bank(p[r], out[r], off, np.maximum(run_[s:e], 1.0))
            elif k == 'hidden':
                shore = 'hidden'
            else:
                shore = 'seawall with riprap' if far >= 1.2 else 'seawall'
            records.append({'line': np.array(line.coords), 'shore': shore, 'top': float(np.nanmedian(high[s:e])), 'out': far, 'share': share})
    return records


# ---------------------------------------------------------------- joining


def long_of(r):
    return float(np.hypot(*np.subtract(r['b'], r['a'])))


def way_of(r):
    return np.subtract(r['b'], r['a']) / max(long_of(r), 1e-9)


def turn_between(d, e):
    """The angle between two directions in degrees, 0 to 90."""
    return float(np.degrees(np.arccos(min(1.0, abs(float(np.dot(d, e)))))))


def litter(r):
    """How many returns a run has over and under its top for each one on it. Under a top with nothing
    beside it they are only the fence's own face; beside others they are leaves."""
    return r['above'] + r['below'] * (1.0 if r['full'] > 0.12 and r['spare'] > 0.05 or r['full'] > 0.25 else 0.2)


def alone(r):
    """Whether a run is good enough to be kept with nothing beside it."""
    long, leaves = long_of(r), litter(r)
    if r['height'] > 2.75:
        return long >= 7 and r['full'] < 0.22 and leaves < 0.35 and r['rough'] < 0.04
    if r.get('lot') and long >= 6 and r['whole'] < 0.4 and r['spare'] < 0.35 and leaves < 0.8 and r['rough'] < 0.08:
        return True  # a fence on a lot line with a hedge along one side of it
    if long >= 8 and r['full'] < 0.22 and leaves < 0.4 and r['rough'] < 0.09:
        return True  # pickets with taller posts
    if r.get('lot') and long >= 2.5 and r['full'] < 0.3 and leaves < 0.5 and r['rough'] < 0.045:
        return True
    if long < 5.5 and r['height'] > 0.75:  # the side of a parked car or a boat is this long and this level
        return long >= 3 and r['full'] < 0.08 and leaves < 0.2 and r['rough'] < 0.03
    return (long >= 4 and r['full'] < 0.25 and leaves < 0.35 and r['rough'] < 0.045) or (long >= 8 and r['full'] < 0.42 and leaves < 0.9 and r['rough'] < 0.05)


def fair(r):
    """Whether a run is good enough to be kept when it meets one that is."""
    long, leaves = long_of(r), litter(r)
    if long < 2.5:
        return long >= 0.9 and r['full'] < 0.2 and leaves < 0.3 and r['rough'] < 0.03 and r['height'] < 2.75
    if long < 5 and not r.get('lot') and r['spare'] > 0.12:
        return False  # leaves on both sides
    return r['full'] < 0.36 and leaves < 0.6 and r['rough'] < 0.05 and r['height'] < 3.2


def on_a_lot_line(r, lines, tree):
    """Whether a run lies along the side of a parcel, within a metre and a half of it: the County's
    lines are not all true to the ground."""
    middle = Point((np.array(r['a']) + r['b']) / 2)
    for j in tree.query(middle.buffer(1.5)):
        a, b = lines[j]
        side = {'a': a, 'b': b}
        if long_of(side) > 3 and turn_between(way_of(r), way_of(side)) < 8 and LineString([a, b]).distance(middle) < 1.5:
            return True
    return False


def found_runs():
    """The runs of every square read, each from the square its middle lies in or near."""
    out, (lines, tree) = [], lots()
    for path in sorted([*READ.glob('*.json'), *READ.glob('*.walls')]):
        x0, z0 = int(path.stem[:5]) * SIDE, int(path.stem[5:]) * SIDE
        for r in json.loads(path.read_text()):
            x, z = np.add(r['a'], r['b']) / 2
            if x0 - 6 <= x < x0 + SIDE + 6 and z0 - 6 <= z < z0 + SIDE + 6:
                r['a'], r['b'] = np.array(r['a']), np.array(r['b'])
                r['lot'] = on_a_lot_line(r, lines, tree)
                r['weight'], r['built'] = r['dense'] * long_of(r), path.suffix == '.walls'
                if (alone(r) or fair(r)) and (r['lot'] and r['height'] < 2.3 or not r['built']):
                    out.append(r)
    return sorted(out, key=lambda r: (-r['weight'], r['a'][0], r['a'][1]))


def tree_of(found):
    return STRtree([LineString([r['a'], r['b']]) for r in found])


def fuse(found, gap=0.6):
    """Runs that lie on one line at one height become one. Where two heights lie on one line the
    stronger is kept: the other is a rail, or the leaves over it."""
    gone = [False] * len(found)
    tree = tree_of(found)
    for i, r in enumerate(found):
        if gone[i]:
            continue
        for _ in range(6):
            grew = False
            for j in tree.query(LineString([r['a'], r['b']]).buffer(gap + 0.4)):
                q = found[j]
                if j == i or gone[j]:
                    continue
                d, e = way_of(r), way_of(q)
                long = long_of(r)
                ua, va = across(np.array([q['a'], q['b']]), r['a'], d)
                lo, hi = ua.min(), ua.max()
                over = min(hi, long) - max(lo, 0)
                if turn_between(d, e) > (6 if long_of(q) > 2 else 12) or abs(va).max() > 0.35 or over < -gap:
                    continue
                if abs(q['height'] - r['height']) > 0.25:
                    if over > 0.5 * long_of(q):
                        gone[j] = True
                    continue
                gone[j] = True
                if lo < -0.05:
                    r['a'], r['ends'][0] = (q['a'], q['ends'][0]) if ua[0] < ua[1] else (q['b'], q['ends'][1])
                    grew = True
                if hi > long + 0.05:
                    r['b'], r['ends'][1] = (q['b'], q['ends'][1]) if ua[1] > ua[0] else (q['a'], q['ends'][0])
                    grew = True
                share = q['weight'] / (r['weight'] + q['weight'])
                for k in ('dense', 'thick', 'whole', 'light', 'full', 'above', 'below'):
                    r[k] = r[k] * (1 - share) + q[k] * share
                r['weight'] += q['weight']
            if not grew:
                break
    return [r for i, r in enumerate(found) if not gone[i]]


def distance(p, r):
    """From a point to a run."""
    d, long = way_of(r), long_of(r)
    u = float(np.clip(np.dot(p - r['a'], d), 0, long))
    return float(np.hypot(*(p - r['a'] - d * u)))


def choose(found):
    """The runs that stand up alone, and those that hang on them or run from them to a building."""
    tree = tree_of(found)
    kept = {i for i, r in enumerate(found) if alone(r)}
    waiting = {i for i, r in enumerate(found) if i not in kept and fair(r)}
    for _ in range(5):
        more = set()
        for i in waiting:
            r, met = found[i], [False, False]
            for n, p in enumerate((r['a'], r['b'])):
                for j in tree.query(Point(p).buffer(0.8)):
                    q = found[j]
                    if j in kept and distance(p, q) < 0.7 and abs(q['height'] - r['height']) < 0.8:
                        turn = turn_between(way_of(r), way_of(q))
                        if turn > 25 or min(np.hypot(*(p - q['a'])), np.hypot(*(p - q['b']))) < 0.8:
                            met[n] = True
            held = [m or e == 'roof' for m, e in zip(met, r['ends'])]
            if any(met) and (all(held) or long_of(r) >= 1.8):
                more.add(i)
        if not more:
            break
        kept |= more
        waiting -= more
    return [found[i] for i in sorted(kept)]


@lru_cache(None)
def corners():
    """The corners of every parcel that do not lie on a street: a fence stops short of those."""
    p = np.unique(np.round(parcel_lines().reshape(-1, 2), 1), axis=0)
    streets, tree, _ = carriageways()
    k, _ = tree.query_nearest([Point(q) for q in p], max_distance=9.0, all_matches=False)
    return cKDTree(np.delete(p, np.unique(k), axis=0))


def ahead(p, d, height, limit=45.0, step=0.25):
    """What a line meets beyond its end, a quarter of a metre at a time: `fence` where something thin
    stands at its height, `leaves` where as much stands on both sides of it as on it, `hidden` where
    leaves let nothing through, `open` where pulses reach the ground, and `roof`."""
    u = np.arange(step / 2, limit, step)
    v = np.array([-1.0, -0.8, -0.6, -0.2, 0.0, 0.2, 0.6, 0.8, 1.0])
    x, z = p[0] + d[0] * u[:, None] - d[1] * v, p[1] + d[1] * u[:, None] + d[0] * v
    count, down, roof = standing_at(x, z, height - 0.4, height + 0.3)
    left, on, right = (nd.uniform_filter1d(count[:, n : n + 3].sum(axis=1), 9, mode='nearest') for n in (0, 3, 6))
    there = nd.maximum_filter1d(count[:, 3:6].sum(axis=1), 3) > 0
    thin = on > 1.8 * np.minimum(left, right) + 0.1
    seen = down[:, 3:6].mean(axis=1) > 8
    return np.where(roof[:, 3:6].any(axis=1), 'roof', np.where(there & thin, 'fence', np.where(there, 'leaves', np.where(seen, 'open', 'hidden'))))


def carried(r, step=0.25):
    """A run followed past its ends for as long as the lidar shows it, through hedges and under trees,
    to the last place it is seen or the lot corner beyond that. It stops short of a street it runs at."""
    streets, tree, _ = carriageways()

    def off(q):
        j = tree.nearest(Point(q))
        return streets[j].distance(Point(q))

    for end, other, n in (('b', 'a', 1), ('a', 'b', 0)):
        p, d = r[end], (r[end] - r[other]) / long_of(r)
        last = missed = hidden = stood = covered = 0
        first = off(p)
        for k, state in enumerate(ahead(p, d, r['height'])):
            if state == 'roof':
                if k - last < 6:
                    last, r['ends'][n] = k, 'roof'
                break
            if k % 4 == 0 and off(p + d * k * step) < min(7.0, first - 3):
                break
            r['ends'][n] = 'open' if state == 'open' else 'hidden'
            missed = missed + 1 if state == 'open' else 0
            hidden = hidden + 1 if state in ('hidden', 'leaves') else 0
            stood, covered = stood + (state == 'fence'), covered + (state == 'hidden' or state == 'leaves' and bool(r.get('lot')))
            if state == 'fence' and stood >= 0.6 * (k + 1 - covered):
                last = k + 1
            elif state in ('hidden', 'leaves') and r.get('lot') and corners().query(p + d * (k + 1) * step)[0] < 0.5:
                last, r['ends'][n] = k + 1, 'corner'
            if missed >= (8 if r.get('lot') else 4) or hidden >= (40 if r.get('lot') else 16):
                break
        r[end] = p + d * last * step
    return r


def meet(kept):
    """Ends that fall just short of another run, or just past it, are brought to where they cross."""
    tree = tree_of(kept)
    for i, r in enumerate(kept):
        for name, other in (('a', 'b'), ('b', 'a')):
            p, d = r[name], (r[name] - r[other]) / max(long_of(r), 1e-9)
            best = None
            for j in tree.query(Point(p).buffer(1.6)):
                q = kept[j]
                if j == i:
                    continue
                e = way_of(q)
                cross = d[0] * e[1] - d[1] * e[0]
                if abs(cross) < np.sin(np.radians(12)):
                    near = min((q['a'], q['b']), key=lambda t: np.hypot(*(t - p)))
                    gap = np.hypot(*(near - p))
                    if 0.001 < gap < 0.8 and (best is None or gap < best[0]):
                        best = (gap, (near + p) / 2)
                    continue
                w = q['a'] - p
                ahead, along = (w[0] * e[1] - w[1] * e[0]) / cross, (w[0] * d[1] - w[1] * d[0]) / cross
                if -1.0 < ahead < 1.5 and -1.2 < along < long_of(q) + 1.2 and (best is None or abs(ahead) < best[0]):
                    best = (abs(ahead), p + d * ahead)
            if best and np.hypot(*(best[1] - r[other])) > 0.5:
                r[name], r['met'] = best[1], {**r.get('met', {}), name: True}
    return kept


# ---------------------------------------------------------------- what is not a barrier


@lru_cache(None)
def outlines():
    """Every building's outline, and a tree to find them by."""
    shapes = [C.shape(b) for b in C.buildings()]
    return shapes, STRtree(shapes)


@lru_cache(None)
def lots():
    """The sides of every parcel, and a tree to find them by."""
    lines = parcel_lines()
    return lines, STRtree([LineString(s) for s in lines])


@lru_cache(None)
def airfield():
    """The airport's ground, where what is as long and level as a hedge is an aircraft."""
    rings = [f['at'] for f in json.loads((C.DATA / 'features-2026.json').read_text())['features'] if f['tags'].get('aeroway') == 'aerodrome']
    return unary_union([Polygon(C.metres(r)).buffer(0) for r in rings])


@lru_cache(None)
def plots():
    """Every parcel as one shape: outside it is street, park road or water."""
    rings = [C.metres(r) for p in json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels'] for r in p['rings']]
    return unary_union([Polygon(r).buffer(0.05) for r in rings if len(r) > 3 and (abs(r) < 4000).all()])


def under_eaves(r, off=(0.6, 1.0)):
    """Whether a roof's edge runs all along one side of a run, no more than a step away."""
    d = way_of(r)
    u = np.arange(0.2, long_of(r), 0.4)
    return any(standing_at(r['a'][0] + d[0] * u - d[1] * v, r['a'][1] + d[1] * u + d[0] * v, LOW, HIGH)[2].mean() > 0.7 for w in off for v in (-w, w))


GREAT = 500.0     # square metres: the outline of a building this large is true to its walls


def off_the_roofs(r):
    """Whether the lidar shows no roof along a run or an arm's length either side of it. The County's
    outline of a row of townhouses takes in their garden walls."""
    d = way_of(r)
    u, v = np.meshgrid(np.arange(0.2, long_of(r), 0.4), (-0.5, 0.0, 0.5))
    return standing_at(r['a'][0] + d[0] * u - d[1] * v, r['a'][1] + d[1] * u + d[0] * v, LOW, HIGH)[2].mean() < 0.1


@lru_cache(None)
def pools():
    """Every swimming pool, for telling the frame of a screen over one from a hedge."""
    shapes = [Polygon(C.metres(p['ring'])).buffer(0) for p in json.loads((C.DATA / 'grounds-2026.json').read_text())['pools']]
    return shapes, STRtree(shapes)


@lru_cache(None)
def drives():
    """Every drive and parking place, where a short hedge is a parked car under a tree."""
    paving = json.loads((C.DATA / 'grounds-2026.json').read_text())['paving']
    shapes = [Polygon(C.metres(p['ring'])).buffer(0) for p in paving if p.get('use') in ('driveway', 'parking', 'service')]
    return shapes, STRtree(shapes)


def cleared(r, land):
    """A run with what lies on a building cut off it, or None where it is a wall of a house, an
    eave, a screen cage, a dock, or the side of a car or a boat."""
    long, H = long_of(r), r['height']
    if H > 2.65 and not (long >= 8 and r['whole'] >= 0.5 and r['light'] > 150 and r['thick'] < 0.4):
        return None  # the beams of a pool cage and the hems of trees; a masonry wall this tall stops every pulse
    if H > 2.15 and r['light'] < 110 and r['whole'] < 0.4 and long < 12:
        return None
    line = LineString([r['a'], r['b']])
    shapes, tree = outlines()
    clear = long >= 5 and H < 2.3 and off_the_roofs(r)
    for j in tree.query(line.buffer(1.4)):
        house = shapes[j]
        if clear and house.area < GREAT:
            continue
        near = line.intersection(house.buffer(1.1)).length
        if near > 0.7 * line.length:
            u = np.linspace(0.1, 0.9, 5)
            gap = [house.exterior.distance(line.interpolate(t, normalized=True)) if not house.contains(line.interpolate(t, normalized=True)) else 0 for t in u]
            if (max(gap) - min(gap) < 0.45 or line.length < 2) and not r['built']:
                return None
        rest = line.difference(house.buffer(0.15))
        if rest.is_empty:
            return None
        if rest.length < line.length - 0.05:
            line = max(rest.geoms, key=lambda g: g.length) if rest.geom_type == 'MultiLineString' else rest
            a, b = (np.array(p) for p in (line.coords[0], line.coords[-1]))
            r = {**r, 'ends': [e if np.hypot(*(p - q)) < 0.05 else 'roof' for e, p, q in zip(r['ends'], (a, b), (r['a'], r['b']))], 'a': a, 'b': b}
    long = line.length
    middle = line.interpolate(0.5, normalized=True)
    if long < 0.9 or not land.contains(middle):
        return None
    if land.boundary.distance(middle) < 1.0 and (H < 0.9 or long < 4):
        return None  # the lip of a seawall, a piling, a lift
    if not r['lot'] and under_eaves(r):
        return None
    solid = r['thick'] > 0.27 and r['whole'] > 0.4 or r['thick'] > 0.36
    if long < 7.5 and 0.8 < H < 2.6 and solid and not plots().contains(middle):
        return None  # a car in the street
    return r


def paired(runs_):
    """Runs that are one side of a car or a boat: another as long and as high lies 1.4 to 2.8 m off
    beside it, or it is as thick and as short as a car's roof."""
    tree, out = tree_of(runs_), set()
    for i, r in enumerate(runs_):
        long = long_of(r)
        if not 1.5 < long < 8 or not 0.7 < r['height'] < 2.7:
            continue
        for j in tree.query(LineString([r['a'], r['b']]).buffer(2.9)):
            q = runs_[j]
            if j == i or not 0.5 < long_of(q) / long < 2 or abs(q['height'] - r['height']) > 0.4 or turn_between(way_of(r), way_of(q)) > 14:
                continue
            u, v = across(np.array([q['a'], q['b']]), r['a'], way_of(r))
            if 1.2 < abs(v).mean() < 2.9 and min(u.max(), long) - max(u.min(), 0) > 0.6 * min(long, long_of(q)):
                out |= {i, int(j)}
    return out


# ---------------------------------------------------------------- what each one is


def tint(a, b):
    """The colour of a barrier's top in the aerial, and how far it stands out from what lies either
    side: the line is looked for within 0.4 m of where the lidar has it."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    long = np.hypot(*(b - a))
    d = (b - a) / long
    u, v = np.arange(0.15, max(long - 0.1, 0.2), 0.12), np.arange(-0.96, 0.97, 0.08)
    at = a + d * u[:, None, None] + np.array([-d[1], d[0]]) * v[None, :, None]
    rgb = np.median(photo(at[..., 0], at[..., 1]), axis=0)
    tone = rgb.mean(axis=1)
    mid = np.flatnonzero(abs(v) <= 0.41)
    stand = np.array([min(abs(tone[i] - tone[i - 5]), abs(tone[i] - tone[i + 5])) * (np.sign(tone[i] - tone[i - 5]) == np.sign(tone[i] - tone[i + 5])) for i in mid])
    i = mid[stand.argmax()]
    return rgb[i], float(stand.max() * np.sign(tone[i] - tone[i - 5]))


def body(r):
    """How wide what stands along a run is at two thirds of its height and above, in metres, and how
    far its middle lies from the run. A wall or a fence is a hand wide, a hedge an arm or two."""
    d, long = way_of(r), long_of(r)
    u, v = np.meshgrid(np.arange(0.1, long, 0.2), np.arange(-1.4, 1.41, 0.2), indexing='ij')
    count, _, _ = standing_at(r['a'][0] + d[0] * u - d[1] * v, r['a'][1] + d[1] * u + d[0] * v, 0.62 * r['height'], r['height'] + 0.35)
    share = nd.maximum_filter1d((count > 0).astype(float), 3, axis=0).mean(axis=0)
    first = last = 6 + int(share[6:9].argmax())
    while first > 0 and share[first - 1] > 0.6:
        first -= 1
    while last < len(share) - 1 and share[last + 1] > 0.6:
        last += 1
    return (last - first + 1) * 0.2, (first + last) / 2 * 0.2 - 1.4


def named(r):
    """A run's kind and material, from how it answers the lidar and what the aerial shows. None for
    what is as wide as a hedge and has no growth on it: a trailer, a planter, a stack."""
    rgb, stand = tint(r['a'], r['b'])
    r['rgb'], r['stand'] = [round(float(c)) for c in rgb], round(stand, 1)
    tone, green = rgb.mean(), float(rgb[1] - (rgb[0] + rgb[2]) / 2)
    H, thick, whole, light = r['height'], r['thick'], r['whole'], r['light']
    if r['built']:
        return 'wall', 'stucco'
    wide, middle = body(r)
    if whole < 0.4 and r['spare'] < 0.3 and thick < 0.5:
        wide = 0.0  # one side is clear and pulses pass its top: a fence, whatever grows along the other side
    if wide >= 0.95 or wide >= 0.75 and whole >= 0.35 and green > 6:
        if green > 3 or tone < 150:
            d = way_of(r)
            r['wide'], shift = wide, np.array([-d[1], d[0]]) * middle
            r['a'], r['b'] = r['a'] + shift, r['b'] + shift
            return 'hedge', 'hedge'
        if long_of(r) < 8:
            return None, None
    if thick >= 0.4 and whole >= 0.35 and H > 0.5 and green > 6:
        r['wide'] = 0.6
        return 'hedge', 'hedge'
    if whole >= 0.5:
        return 'wall', 'stucco'
    if light < 62 and whole < 0.2:
        return ('fence', 'iron') if H < 1.62 or H > 2.0 else ('fence', 'chain-link')
    if H < 1.3 and long_of(r) < 9 and light < 115 and H > 0.75:
        return 'rail', 'iron' if tone < 170 else 'vinyl'
    if whole >= 0.33 and H < 1.35:
        return 'wall', 'stucco'
    if tone > 195 or light > 150 and tone > 165:
        return 'fence', 'vinyl'
    return 'fence', 'wood'


# ---------------------------------------------------------------- hedges


GRAIN = 0.2                                               # the raster hedges are looked for on
WIDTHS = (0.6, 1.0, 1.4, 1.8, 2.4, 3.0, 4.0)
TALL = 5.2                                                # taller than this is a tree, whatever its shape
ANGLES = 20


def growth(s):
    """The height of the highest return in each cell, buildings and water left bare. A wire or a high
    crown over a hedge does not hide it: a cell counts as tree only where the square metre round it
    is full of growth just above a hedge's height."""
    x0, z0, x1, z1 = s.box
    shape = (int(round((z1 - z0) / GRAIN)), int(round((x1 - x0) / GRAIN)))
    k = (s.h > 0.35) & (s.c != 9) & ~s.roof[s.cell(s.x, s.z)]
    j, i = ((s.z[k] - z0) / GRAIN).astype(int).clip(0, shape[0] - 1), ((s.x[k] - x0) / GRAIN).astype(int).clip(0, shape[1] - 1)
    low, top, crown = s.h[k] < TALL, np.zeros(shape), np.zeros(shape)
    np.maximum.at(top, (j[low], i[low]), s.h[k][low])
    over = ~low & (s.h[k] < TALL + 1.8)
    np.add.at(crown, (j[over], i[over]), 1.0)
    top = np.where(nd.uniform_filter(crown, 5) * 25 > 12, TALL, top)
    return np.where(top > 0, top, nd.grey_closing(top, 3))


def turned(top, angle):
    """A raster turned so that a direction runs along its rows, and where its middle row is."""
    h, w = top.shape
    n = int(np.ceil(np.hypot(h, w))) // 2
    c, s = np.cos(angle), np.sin(angle)
    back = np.array([[c, -s, w / 2 - 0.5 - n * c + n * s], [s, c, h / 2 - 0.5 - n * s - n * c]])
    size = (2 * n + 1, 2 * n + 1)
    return cv2.warpAffine(top.astype(np.float32), back, size, flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP, borderValue=TALL), n


def strips(top, window=25):
    """Where a strip five metres long is full, even and higher than what lies either side of it, in
    every direction and width: how well it answers, its direction, its place and its width. A strip
    is tried every 0.6 m along itself and every 0.2 m across."""
    found, skip = [], 3
    for angle in np.arange(ANGLES) * np.pi / ANGLES:
        T, n = turned(top, angle)
        sums = []
        for layer in ((T > 0.4).astype(np.float32), T, T * T):
            layer = nd.uniform_filter1d(layer, window, axis=1)[:, ::skip]
            sums.append(np.vstack([np.zeros((1, layer.shape[1]), np.float32), np.cumsum(layer, axis=0)]))
        full, mean, square = sums
        best = np.zeros(full[1:].shape, np.float32)
        wide = best.copy()
        for w in WIDTHS:
            m = int(round(w / GRAIN))
            first, tries = 4, T.shape[0] - 9 - m  # the strip's first row, and how many places it is tried at

            def part(sums, lo, hi):
                return sums[first + hi : first + hi + tries] - sums[first + lo : first + lo + tries]

            inside = np.maximum(part(mean, 0, m) / m, 0.1)
            even = np.sqrt(np.maximum(part(square, 0, m) / m - inside**2, 0)) / inside
            sides = part(mean, m + 1, m + 3) / 2, part(mean, -3, -1) / 2
            high, low = np.maximum(*sides) / inside, np.minimum(*sides) / inside
            fill = part(full, 0, m) / m
            score = np.where((fill > 0.8) & (inside > 0.45) & (inside < 4.6) & (high < 0.62) & (low < 0.45), fill * (1 - high) * (1 - np.minimum(1, 1.2 * even)) * (1 + 0.12 * w**0.5), 0)
            rows = slice(first + m // 2, first + m // 2 + tries)
            better = score > best[rows]
            best[rows][better], wide[rows][better] = score[better], w
        for v, u in zip(*np.nonzero((best > 0.3) & (best == nd.maximum_filter(best, (5, 3))))):
            found.append((float(best[v, u]), float(angle), int(u * skip - n), int(v - n), float(wide[v, u])))
    return sorted(found, reverse=True)


def hedges(s):
    """Rows of clipped or close-planted growth, each followed both ways for as long as it stays as
    high, as wide and as clear of what is beside it."""
    top = growth(s)
    h, w = top.shape
    used, out = np.zeros(top.shape, bool), []
    for score, angle, u, v, wide in strips(top):
        d = np.array([np.cos(angle), np.sin(angle)])
        c = np.array([w / 2 - 0.5 + u * d[0] - v * d[1], h / 2 - 0.5 + u * d[1] + v * d[0]])
        half = wide / GRAIN / 2

        def cells(along, off):
            a, b = np.meshgrid(along, off)
            j, i = np.round(c[1] + d[1] * a + d[0] * b).astype(int), np.round(c[0] + d[0] * a - d[1] * b).astype(int)
            return (j, i) if (j >= 0).all() and (i >= 0).all() and (j < h).all() and (i < w).all() else None

        def metre(k):
            along = np.arange(k * 5 - 2, k * 5 + 3)
            own = cells(along, np.arange(-half + 0.5, half, 1))
            beside = cells(along, np.array([-half - 2.5, -half - 1.5, half + 1.5, half + 2.5]))
            if own is None or beside is None or used[own].mean() > 0.3:
                return None
            sides = top[beside]
            return top[own].mean(), (top[own] > 0.4).mean(), max(sides[:2].mean(), sides[2:].mean()), min(sides[:2].mean(), sides[2:].mean())

        first = metre(0)
        if first is None:
            continue
        ends = []
        for sign in (1, -1):
            k = last = missed = 0
            while missed < 2 and abs(k) < 80:
                k += sign
                m = metre(k)
                if m and m[1] > 0.7 and abs(m[0] - first[0]) < 0.3 * first[0] and m[2] < 0.7 * first[0] and m[3] < 0.5 * first[0]:
                    last, missed = k, 0
                else:
                    missed += 1
            ends.append(last)
        long = (ends[0] - ends[1] + 1) * 5 * GRAIN
        if long < 4 or long < 2.2 * wide:
            continue
        a, b = np.meshgrid(np.arange(ends[1] * 5 - 2, ends[0] * 5 + 3), np.arange(-half - 0.5, half + 0.6))
        own = np.round(c[1] + d[1] * a + d[0] * b).astype(int).clip(0, h - 1), np.round(c[0] + d[0] * a - d[1] * b).astype(int).clip(0, w - 1)
        used[own] = True
        tops = top[own][top[own] > 0.4]
        line = [(c + d * (k * 5 + e) + 0.5) * GRAIN + s.box[:2] for k, e in ((ends[1], -2.5), (ends[0], 2.5))]
        out.append({'a': line[0], 'b': line[1], 'wide': wide, 'height': float(np.percentile(tops, 75)), 'uneven': float(tops.std()), 'score': score})
    return out


# ---------------------------------------------------------------- from runs to barriers


def planted(r, land):
    """Whether a strip of growth is a hedge: on land, off the buildings, green, and no parked car."""
    middle, line = Point((np.array(r['a']) + r['b']) / 2), LineString([r['a'], r['b']])
    if r['height'] > 4.7 or not land.contains(middle) or land.boundary.distance(middle) < 0.8:
        return False
    shapes, tree = outlines()
    over = [shapes[j].area for j in tree.query(line) if line.intersection(shapes[j]).length > 0.4 * line.length]
    housed = bool(over)
    if housed and (r['height'] > 2.6 or r['score'] < 0.6 or max(over) >= GREAT or not off_the_roofs(r)):
        return False
    if airfield().contains(middle):
        return False  # parked aircraft
    edge = False
    if r['height'] > 2.2:
        water, ponds = pools()
        if ponds.query(middle, predicate='dwithin', distance=r['wide'] / 2 + 1.5).size:
            return False  # the frame of a screen over the pool
        edge = under_eaves(r, (r['wide'] / 2 + 0.5,))
    d, long = way_of(r), long_of(r)
    u, v = np.meshgrid(np.arange(0.2, long, 0.25), np.arange(-r['wide'] * 0.35, r['wide'] * 0.36, 0.15))
    rgb = photo(r['a'][0] + d[0] * u - d[1] * v, r['a'][1] + d[1] * u + d[0] * v).reshape(-1, 3)
    red, green, blue = np.median(rgb, axis=0)
    r['rgb'], r['stand'] = [round(float(c)) for c in np.percentile(rgb, 60, axis=0)], 99.0
    lush, tone = green - (red + blue) / 2, (red + green + blue) / 3
    if edge and (long < 12 or lush < 6):
        return False  # the edge of a roof
    if long < 7.5 and 1.3 < r['wide'] < 2.7 and 1.1 < r['height'] < 2.3:
        paved, places = drives()
        held = tree.query(line, predicate='dwithin', distance=1.6).size or on_a_lot_line(r, *lots())
        if lush < 6.5 or not held or sum(line.intersection(paved[j]).length for j in places.query(line)) > 0.6 * long:
            return False  # a parked car
    if blue > green - 6 and tone > 75:
        return False  # the water of a pool, a screen, a car
    if tone < 60 and long >= 8 and r['wide'] >= 1 and r['score'] >= 0.6 and not housed:
        return True  # in a building's shadow no color can be read
    return lush > (8 if housed else 5) and tone < 170 or lush > 2 and tone < 75 and not housed


def squared(r):
    """A hedge turned to lie along its own sides, with the width it has there: the lidar's strips are
    only tried nine degrees apart."""
    middle, long, d = (r['a'] + r['b']) / 2, long_of(r), way_of(r)
    u, v = np.meshgrid(np.arange(-long / 2 + 0.2, long / 2, 0.4), np.arange(-2.4, 2.41, 0.2), indexing='ij')
    best = None
    for lean in np.radians(np.arange(-7, 7.1, 1.0)):
        e = np.array([d[0] * np.cos(lean) - d[1] * np.sin(lean), d[1] * np.cos(lean) + d[0] * np.sin(lean)])
        count, _, _ = standing_at(middle[0] + e[0] * u - e[1] * v, middle[1] + e[1] * u + e[0] * v, 0.5 * r['height'], r['height'] + 0.6)
        share = nd.maximum_filter1d((count > 0).astype(float), 3, axis=0).mean(axis=0)
        inner = share * (abs(v[0]) < r['wide'] / 2 + 0.7)
        if best is None or (inner**2).sum() > best[0]:
            best = ((inner**2).sum(), e, share)
    _, e, share = best
    first = last = 9 + int(share[9:16].argmax())
    while first > 0 and share[first - 1] > 0.55 and last - first < 17:
        first -= 1
    while last < len(share) - 1 and share[last + 1] > 0.55 and last - first < 17:
        last += 1
    wide, off = (last - first + 1) * 0.2, (first + last) / 2 * 0.2 - 2.4
    if abs(wide - r['wide']) > 1.0:
        wide, off = r['wide'], 0.0
    middle = middle + np.array([-e[1], e[0]]) * off
    return {**r, 'a': middle - e * long / 2, 'b': middle + e * long / 2, 'wide': float(max(wide, 0.5))}


def lengthened(r, limit=40):
    """A hedge followed both ways, a metre at a time, for as long as its own width stays full at its
    own height with one side of it clear."""
    half, d = r['wide'] / 2, way_of(r)
    inner = np.arange(-half + 0.1, half, 0.2)
    v = np.concatenate([[-half - 1.0, -half - 0.8, -half - 0.6], inner, [half + 0.6, half + 0.8, half + 1.0]])
    u = np.arange(0.1, limit, 0.2)
    for end, way in (('b', 1), ('a', -1)):
        p = r[end]
        x, z = p[0] + way * d[0] * u[:, None] - d[1] * v, p[1] + way * d[1] * u[:, None] + d[0] * v
        count, _, roof = standing_at(x, z, 0.6 * r['height'], r['height'] + 0.4)
        full = nd.maximum_filter1d(count > 0, 3, axis=0).reshape(-1, 5, len(v))
        own, left, right = full[..., 3:-3].mean(axis=(1, 2)), full[..., :3].mean(axis=(1, 2)), full[..., -3:].mean(axis=(1, 2))
        good = (own > 0.7) & (np.minimum(left, right) < 0.5) & (roof[:, len(v) // 2].reshape(-1, 5).mean(axis=1) < 0.5)
        far = missed = 0
        for k, ok in enumerate(good):
            missed = 0 if ok else missed + 1
            if missed > 1:
                break
            far = k + 1 if ok else far
        r[end] = p + way * d * far
    return r


def rows_of(hedges_, reach=8.0):
    """Hedges that lie in one row, over one another or with growth between them, as one hedge."""
    left = sorted(hedges_, key=lambda r: (-long_of(r), r['a'][0], r['a'][1]))
    out = []
    while left:
        r = left.pop(0)
        grew = True
        while grew:
            grew, d = False, way_of(r)
            for q in left:
                u, v = across(np.array([q['a'], q['b']]), r['a'], d)
                gap = max(u.min() - long_of(r), -u.max())
                near = (r['wide'] + q['wide']) / 4 + 0.35
                if gap > reach or abs(v.mean()) > near or abs(v).max() > near + 0.7 or turn_between(d, way_of(q)) > (10 if long_of(q) > 6 else 16):
                    continue
                if gap > 0.4:
                    lo, hi = (long_of(r), u.min()) if u.min() > 0 else (u.max(), 0)
                    way = np.arange(lo, hi, 0.2)[:, None]
                    count, down, _ = standing_at(*(r['a'] + d * way).T, LOW, HIGH)
                    if ((count > 0) | (down < 6)).mean() < 0.65 or abs(q['height'] - r['height']) > 0.45 * max(q['height'], r['height']):
                        continue
                a, b = min(u.min(), 0), max(u.max(), long_of(r))
                w = long_of(q) / (long_of(q) + long_of(r))
                off = np.array([-d[1], d[0]])
                lean = np.polyfit([0, long_of(r), *u], [0, 0, *v], 1, w=[long_of(r)] * 2 + [long_of(q)] * 2) if gap > 0 else (0.0, v.mean() * w * 0.5)
                ends = [r['a'] + d * t + off * (lean[0] * t + lean[1]) for t in (a, b)]
                for name in ('wide', 'height'):
                    r[name] = r[name] * (1 - w) + q[name] * w
                r = {**r, 'a': ends[0], 'b': ends[1], 'score': max(r['score'], q['score'])}
                left = [o for o in left if o is not q]
                grew = True
                break
        out.append(r)
    return out


def beside(r, others, tree, wide):
    """Whether most of a strip lies along one of the other runs."""
    for j in tree.query(LineString([r['a'], r['b']]).buffer(wide)):
        q = others[j]
        if turn_between(way_of(r), way_of(q)) < 12:
            u, v = across(np.array([q['a'], q['b']]), np.array(r['a']), way_of(r))
            if min(u.max(), long_of(r)) - max(u.min(), 0) > 0.55 * long_of(r) and abs(v).mean() < wide:
                return True
    return False


def hedged(r, hedges_, tree):
    """Whether a thin run is only the dense edge of a hedge found as wide as it is."""
    own = LineString([r['a'], r['b']])
    for j in tree.query(own.buffer(0.5)):
        q = hedges_[j]
        if q['wide'] >= 0.9 and r['height'] < q['height'] + 0.3 and turn_between(way_of(r), way_of(q)) < 12:
            if own.intersection(LineString([q['a'], q['b']]).buffer(q['wide'] / 2 + 0.25)).length > 0.6 * own.length:
                return True
    return False


def agree(found):
    """Runs that carry straight on from one another at one height are one fence: the shorter takes
    the name of the longer."""
    tree = tree_of(found)
    for i in sorted(range(len(found)), key=lambda i: -long_of(found[i])):
        r = found[i]
        for p in (r['a'], r['b']):
            for j in tree.query(Point(p).buffer(0.6)):
                q = found[j]
                if j != i and long_of(q) < long_of(r) and r['kind'] != 'hedge' != q['kind'] and turn_between(way_of(r), way_of(q)) < 10 and abs(r['height'] - q['height']) < 0.2:
                    if min(np.hypot(*(p - q['a'])), np.hypot(*(p - q['b']))) < 0.6:
                        q['kind'], q['material'] = r['kind'], r['material']
    return found


def openings(found):
    """What lies between two runs on one line: a gate where a gap is a gate's width in a fence too
    high to step over, and more of the same fence where leaves hid it."""
    ends = [(i, np.array(r[e]), (np.array(r[e]) - r[o]) / long_of(r), r['ends'][n]) for i, r in enumerate(found) for n, (e, o) in enumerate((('a', 'b'), ('b', 'a')))]
    made = []
    for m, n in sorted(cKDTree(np.array([e[1] for e in ends])).query_pairs(6.5)):
        (i, p, d, s), (j, q, e, t) = ends[m], ends[n]
        r, o, w = found[i], found[j], q - p
        gap = float(np.hypot(*w))
        if i == j or gap < 0.5 or np.dot(d, e) > -0.97 or np.dot(w, d) < 0 or abs(w[0] * d[1] - w[1] * d[0]) > 0.35 or abs(r['height'] - o['height']) > 0.3:
            continue
        if 'hedge' in (r['kind'], o['kind']) or min(long_of(r), long_of(o)) < 1.5:
            continue
        both = {'a': p, 'b': q, 'height': min(r['height'], o['height']), 'material': (r if long_of(r) > long_of(o) else o)['material'], 'thick': r['thick'], 'rgb': r['rgb'], 'stand': r['stand'], 'ends': ['open', 'open'], 'guess': True}
        if s == 'open' and t == 'open':
            if min(r['height'], o['height']) >= 1.1 and (0.75 <= gap <= 1.7 or gap >= 2.4 and min(r['height'], o['height']) >= 1.5):
                made.append({**both, 'kind': 'gate', 'material': 'iron' if both['material'] == 'stucco' else both['material']})
        elif gap < 5 and 'hidden' in (s, t):
            made.append({**both, 'kind': r['kind']})
    return made


@lru_cache(None)
def carriageways():
    """The middle of every street, as wide as the narrowest of them, and of every alley and drive.
    Last, how far out from the middle of the streets cars stand at the curb."""
    shapes, lanes = [], []
    for f in json.loads((C.DATA / 'features-2026.json').read_text())['features']:
        kind = f['tags'].get('highway') if f['kind'] in ('road', 'parking-aisle') else None
        if kind and len(f['at']) > 1:
            shapes.append(LineString(C.metres(f['at'])).buffer(1.0 if kind == 'service' else 2.6))
            if kind != 'service':
                lanes.append(LineString(C.metres(f['at'])).buffer(4.2))
    return shapes, STRtree(shapes), unary_union(lanes)


def doubled(i, found, tree):
    """Whether a thin run lies along a longer one within an arm's length: a rail or the leaves over
    it, or two neighbours' fences that no one sees apart. The one kept takes the greater height."""
    r, own = found[i], LineString([found[i]['a'], found[i]['b']])
    for j in tree.query(own.buffer(1.3)):
        q = found[j]
        if j >= i or q['kind'] == 'hedge' or turn_between(way_of(r), way_of(q)) > (20 if long_of(r) < 4 else 12):
            continue
        if own.intersection(LineString([q['a'], q['b']]).buffer(1.3, cap_style='flat')).length > 0.7 * own.length:
            if long_of(r) > 0.3 * long_of(q) and q['height'] < r['height'] < 2.3:
                q['height'] = r['height']
            return True
    return False


def loose(i, found, tree):
    """Whether a short run hangs from a longer one with nothing at its other end, or leaves it at a
    slant too narrow for a yard: a branch or a rail, not a fence."""
    r = found[i]
    long, own, held, slant = long_of(r), LineString([r['a'], r['b']]), [e == 'roof' for e in r['ends']], False
    if long > 10 or r.get('lot'):
        return False
    for j in tree.query(own.buffer(0.8)):
        q = found[j]
        if j == i or q['kind'] == 'hedge':
            continue
        turn, longer = turn_between(way_of(r), way_of(q)), long_of(q) > long
        for n, p in enumerate((r['a'], r['b'])):
            if distance(p, q) < 0.8:
                held[n], slant = True, slant or longer and 8 < turn < 40
    return slant and not all(held) or long < 4.5 and sum(held) == 1


def trimmed(found, most=3.0):
    """Lines that run a little way past the line they should stop at, cut off there."""
    tree = tree_of(found)
    for i, r in enumerate(found):
        for j in tree.query(LineString([r['a'], r['b']])):
            q = found[j]
            if j == i or 'hedge' in (r['kind'], q['kind']) or turn_between(way_of(r), way_of(q)) < 25:
                continue
            met = LineString([r['a'], r['b']]).intersection(LineString([q['a'], q['b']]))
            if met.is_empty:
                continue
            p = np.array(met.coords[0])
            end = min('ab', key=lambda e: np.hypot(*(p - r[e])))
            tail = float(np.hypot(*(p - r[end])))
            held = any(k not in (i, j) and found[k]['kind'] != 'hedge' and distance(r[end], found[k]) < 0.3 for k in tree.query(Point(r[end]).buffer(0.3)))
            unseen = r['ends']['ab'.index(end)] == 'hidden'
            if 0.02 < tail < min(9.0 if unseen else most, 0.3 * long_of(r)) and not held:
                r[end] = p
    return found


def stopped(hedge, others):
    """A hedge cut off at the longer lines it runs into. None where one goes through its middle, as
    no hedge lets it."""
    for q in others:
        d, long = way_of(hedge), long_of(hedge)
        if long_of(q) < long or turn_between(d, way_of(q)) < 8:
            continue
        met = LineString([hedge['a'], hedge['b']]).intersection(LineString([q['a'], q['b']]))
        if met.is_empty:
            continue
        p = np.array(met.coords[0])
        tails = {e: float(np.hypot(*(p - hedge[e]))) for e in 'ab'}
        end = min(tails, key=tails.get)
        if tails[end] > min(3.0, 0.3 * long):
            return None
        hedge = {**hedge, end: p}
    return hedge


def settled(found, land):
    """What is left when lines over a street, and short bits that touch nothing, are taken out."""
    streets, tree, curb = carriageways()
    kept = []
    for r in found:
        line = LineString([r['a'], r['b']])
        if r['kind'] == 'hedge' and line.intersection(curb).length > 0.5 * line.length:
            continue  # cars parked in a row
        if not any(line.intersection(streets[j]).length > 0.8 for j in tree.query(line)):
            kept.append(r)
    kept.sort(key=lambda r: (-long_of(r), r['a'][0], r['a'][1]))
    tree = tree_of(kept)
    kept = [r for i, r in enumerate(kept) if r['kind'] == 'hedge' or not doubled(i, kept, tree)]
    tree = tree_of(kept)
    kept = [r for i, r in enumerate(kept) if r['kind'] == 'hedge' or not loose(i, kept, tree)]
    shapes, houses = outlines()
    tree = tree_of(kept)
    lines = [LineString([r['a'], r['b']]) for r in kept]
    group = list(range(len(kept)))

    def root(i):
        while group[i] != i:
            group[i] = group[group[i]]
            i = group[i]
        return i

    for i, line in enumerate(lines):
        for j in tree.query(line.buffer(1.0)):
            if j != i and line.distance(lines[j]) < 1.0:
                group[root(i)] = root(int(j))
    total, held = {}, {}
    for i, (r, line) in enumerate(zip(kept, lines)):
        g = root(i)
        total[g] = total.get(g, 0) + line.length
        ends = [Point(r['a']), Point(r['b'])]
        house = any(shapes[j].distance(e) < 1.0 for e in ends for j in houses.query(e.buffer(1.0)))
        held[g] = held.get(g, False) or house or bool(r.get('lot'))
    out = []
    for i, r in enumerate(kept):
        g = root(i)
        if r['kind'] == 'hedge':
            r = stopped(r, [kept[j] for j in tree.query(lines[i]) if j != i])
            if r is None or long_of(r) < 2.5:
                continue
            enough = total[g] >= 6 or r.get('score', 0) > 0.6 and total[g] >= 3.9
        else:
            enough = total[g] >= (3.5 if held[g] else 8)
        if enough:
            out.append(r)
    return out


def chained(found, reach):
    """Runs of one kind whose ends meet, and meet nothing else, as one line of corners."""
    ends = np.array([p for r in found for p in (r['a'], r['b'])]).reshape(-1, 2)
    near = cKDTree(ends).query_ball_point(ends, reach)
    link = {}
    for n, close in enumerate(near):
        others = [m for m in close if m != n]
        if len(others) != 1 or others[0] // 2 == n // 2 or len(near[others[0]]) != 2:
            continue
        r, q = found[n // 2], found[others[0] // 2]
        if (r['kind'], r['material'], bool(r.get('guess'))) == (q['kind'], q['material'], bool(q.get('guess'))) and r['kind'] != 'gate' and abs(r['height'] - q['height']) < (0.6 if r['kind'] == 'hedge' else 0.3) and abs(r.get('wide', 0) - q.get('wide', 0)) < 0.9:
            link[n] = others[0]
    done, out = set(), []
    for start in sorted(range(len(ends)), key=lambda n: (n in link, n)):
        if start // 2 in done:
            continue
        n, parts, line = start, [], [ends[start]]
        while n // 2 not in done:
            done.add(n // 2)
            parts.append(found[n // 2])
            n ^= 1
            line.append(ends[n])
            if n not in link or link[n] // 2 in done:
                break
            n = link[n]
            line[-1] = (line[-1] + ends[n]) / 2
        long = np.array([long_of(r) for r in parts])
        whole = {**parts[int(long.argmax())], 'line': np.array(LineString(line).simplify(0.08).coords)}
        for name in ('height', 'thick', 'wide'):
            if name in whole:
                whole[name] = float(np.average([r[name] for r in parts], weights=long))
        seen = [r for r in parts if abs(r.get('stand', 0)) >= 12]
        whole['stand'] = max((abs(r['stand']) for r in seen), default=0)
        if seen:
            whole['rgb'] = np.average([r['rgb'] for r in seen], axis=0, weights=[long_of(r) for r in seen])
        out.append(whole)
    return out


def ready(bx, bz):
    """Whether every lidar tile that touches a square and its margin has been filed."""
    filed = json.loads((K.CLOUD / 'tiles.json').read_text())
    x0, z0, x1, z1 = bx * SIDE - MARGIN, bz * SIDE - MARGIN, (bx + 1) * SIDE + MARGIN, (bz + 1) * SIDE + MARGIN
    rows = [n for n, (top, foot) in {'4712': (-3200, -1641), '4715': (-1641, -117), '4718': (-117, 1407), '4721': (1407, 3000)}.items() if z1 > top and z0 < foot]
    need = [r + side for r in rows for side, (west, east) in {'02': (-3000, 527.4), '03': (527.4, 3000)}.items() if x1 > west and x0 < east]
    return all(n in filed or n in ('471503', '471203') and x1 < 560 for n in need)


def read_all():
    """Every square of the island whose tiles have come and which has not been read."""
    READ.mkdir(parents=True, exist_ok=True)
    K.BAND = 20
    land = K.Near()
    todo = []
    for bx in range(-6, 14):
        for bz in range(-21, 18):
            gx, gz = np.meshgrid(np.arange(2, SIDE, 4.0) + bx * SIDE, np.arange(2, SIDE, 4.0) + bz * SIDE)
            name = READ / f'{bx:+05d}{bz:+05d}'
            if land(gx.ravel(), gz.ravel()).any() and ready(bx, bz) and not all(name.with_suffix(kind).exists() for kind in ('.json', '.walls', '.hedges')):
                todo.append((bx, bz))
    print(len(todo), 'squares', flush=True)
    for n, square in enumerate(todo):
        read(*square)
        print(n + 1, 'of', len(todo), square, flush=True)


# ---------------------------------------------------------------- places read by hand


# Black mesh and black iron hardly answer the lidar, so these were traced on the 2023 aerial at
# 27 to 40 pixels a metre from the foot of the fence, its posts and the shadow of its rail, and
# moved on to the lidar's returns wherever there are any. Scene metres, x east and z south.

BLACK, SCREEN, YELLOW, GALVANIZED = '#2b2d2d', '#25382e', '#d9b53a', '#9c9f9b'

# The tennis complex: the corners of the eight courts' shared enclosure, fitted to the lidar's
# returns from the fence within 5 cm. Letters run round a court from its west end, north side.
COURTS = {
    'A1': (210.07, -1375.77), 'B1': (220.68, -1380.94), 'C1': (224.85, -1379.48), 'D1': (238.01, -1352.04), 'E1': (237.03, -1348.07), 'I1': (225.92, -1342.62), 'J1': (221.81, -1344.14), 'G1': (208.62, -1371.56),
    'A2': (209.3, -1334.65), 'B2': (220.42, -1339.97), 'E2': (236.04, -1307.22), 'I2': (225.05, -1301.92), 'J2': (221.16, -1303.19), 'G2': (207.8, -1331.01),
    'K': (224.51, -1338.37), 'L': (237.67, -1311.07), 'F3': (240.64, -1346.59), 'M3': (253.96, -1318.86), 'N3': (252.46, -1315.04), 'O3': (241.41, -1309.76),
    'A4': (241.18, -1268.72), 'B4': (252.43, -1274.1), 'G4': (239.64, -1264.87), 'I4': (256.71, -1236.24), 'J4': (252.82, -1237.4),
    'A5': (257.3, -1276.45), 'B5': (268.33, -1281.77), 'C5': (272.27, -1280.47), 'D5': (285.36, -1253.38), 'E5': (284.02, -1249.2), 'G5': (256.46, -1271.99), 'X': (270.48, -1242.68),
    'A6': (240.33, -1228.22), 'B6': (251.31, -1233.46), 'C6': (255.4, -1232.04), 'D6': (268.34, -1204.96), 'E6': (266.88, -1200.47), 'I6': (256.06, -1195.19), 'J6': (252.27, -1196.65), 'G6': (238.95, -1224.37),
    'D7': (285.11, -1212.71), 'E7': (283.47, -1208.46), 'I7': (272.58, -1203.25), 'C8': (287.8, -1247.79), 'D8': (300.8, -1220.5), 'E8': (299.78, -1216.33), 'I8': (288.91, -1211.12),
}
# Sides whose windscreen the lidar saw, with the metres it covers where it is not the whole side.
SCREENED = {
    'E1-F3': None, 'E1-I1': None, 'I1-K': None, 'J1-G1': None, 'G1-A1': None, 'F3-M3': None, 'M3-N3': None, 'N3-O3': None, 'K-B2': None, 'B2-A2': None, 'G2-J2': None, 'J2-I2': None, 'I2-E2': None,
    'A5-B5': None, 'B5-C5': None, 'D5-E5': None, 'E5-X': None, 'X-I4': None, 'A4-B4': None, 'E5-C8': None, 'E8-I8': None, 'E7-I7': None, 'E6-I6': None, 'I6-J6': None, 'J6-G6': None, 'G6-A6': None, 'A6-B6': None,
    'C1-D1': [(0, 6.1)], 'K-L': [(1, 7), (21.5, 29.3)], 'G5-X': [(28, 32.4)], 'C5-D5': [(0, 6.1), (24, 30)], 'J4-G4': [(0, 15)], 'C8-D8': [(0, 6)],
}
OPEN = ('A1-B1', 'B1-C1', 'D1-E1', 'I1-J1', 'O3-L', 'A2-G2', 'E2-L', 'I4-J4', 'G4-A4', 'B4-G5', 'G5-A5', 'D8-E8', 'I8-D7', 'D7-E7', 'I7-D6', 'D6-E6', 'B6-C6', 'C6-I4', 'C6-D6', 'X-D7')
# A gate stands in the cut corner a path comes to. The lidar shows no windscreen there; the frames of
# the two at the south end show in their shadows, the rest are placed in the middle of the panel.
GATES = {'D1-E1': 0.5, 'O3-L': 0.5, 'J2-I2': 0.5, 'B4-G5': 0.5, 'G5-A5': 0.5, 'I8-D7': 0.5, 'D7-E7': 0.7, 'D6-E6': 0.7}
NETS = [
    ((217.58, -1358.91), (229.23, -1364.58)), ((217.04, -1318.07), (228.78, -1323.79)), ((233.37, -1326.03), (245.02, -1331.67)), ((248.75, -1252.41), (260.32, -1257.93)),
    ((264.77, -1260.11), (276.44, -1265.69)), ((248.04, -1211.68), (259.61, -1217.24)), ((264.1, -1219.4), (275.8, -1225.05)), ((280.57, -1227.3), (292.21, -1232.92)),
]
# Light poles of the courts, each 7.25 m tall: four lamps on the shared lines, two at the sides.
POLES = [
    (227.45, -1331.9, 4), (234.3, -1318.25, 4), (259.1, -1265.9, 4), (265.85, -1252.3, 4), (258.5, -1225.1, 4), (265.2, -1211.1, 4), (275.0, -1233.0, 4), (281.6, -1219.0, 4),
    (228.15, -1372.75, 2), (234.7, -1358.9, 2), (244.0, -1339.9, 2), (250.7, -1326.4, 2), (275.55, -1274.0, 2), (282.2, -1260.1, 2), (291.4, -1240.9, 2), (298.0, -1227.0, 2),
    (218.3, -1351.6, 2), (211.9, -1365.4, 2), (217.7, -1310.1, 2), (211.0, -1323.9, 2), (249.4, -1244.2, 2), (242.7, -1258.1, 2), (249.1, -1203.5, 2), (242.6, -1217.4, 2),
]

LIDAR, AERIAL = 'usgs-lidar-2025', 'county-aerial-2023'

# ---------------------------------------------------------------- the tops of thin fences in the aerial


FINE = 0.08                                               # the step the strip along a fence is read at, about a pixel
WHITE, CREAM = 0.185, 0.26                                # how warm a white top looks at most, and one that is also bright


def strip(line):
    """The aerial along a line, laid straight: a row every 8 cm, each reaching 1.6 m to either side."""
    out, v = [], np.arange(-20, 21) * FINE
    for a, b in zip(np.asarray(line, float), np.asarray(line, float)[1:]):
        long = np.hypot(*(b - a))
        if long < FINE:
            continue
        d = (b - a) / long
        at = a + d * np.arange(FINE / 2, long, FINE)[:, None, None] + np.array([-d[1], d[0]]) * v[None, :, None]
        out.append(photo(at[..., 0], at[..., 1]))
    return np.concatenate(out)


def smoothest(gain, bend=14):
    """The way through a strip that gathers the most, a step to the side costing `bend`."""
    n, w = gain.shape
    best, back = gain.copy(), np.zeros((n, w), int)
    for i in range(1, n):
        near = np.stack([np.pad(best[i - 1], 1, constant_values=-1e9)[1 + o : w + 1 + o] - bend * abs(o) for o in (-1, 0, 1)])
        j = near.argmax(0)
        back[i], best[i] = j - 1, gain[i] + near[j, np.arange(w)]
    way = np.zeros(n, int)
    way[-1] = best[-1].argmax()
    for i in range(n - 1, 0, -1):
        way[i - 1] = way[i] + back[i, way[i]]
    return way


def top_of(line):
    """The top of a fence as the aerial shows it, or None where leaves or shade hide it.

    A top is a hand wide and a pixel is 7.5 cm, so what stands in the picture is the top mixed with what lies on both sides.
    It is looked for as one bright line that runs smoothly for a meter and a half at least. What it adds to the ground beside
    it, summed across, over the width of a top is the color it has itself: only so does a white fence on a dark lawn read
    white. A white one shows even in the shade, where boards do not."""
    im = strip(line)
    n = len(im)
    if n < 20:
        return None
    im = nd.uniform_filter1d(im, 3, axis=0)
    grey, i, mid = im @ np.array([0.3, 0.59, 0.11], np.float32), np.arange(n), im.shape[1] // 2
    aside = [(np.roll(grey, 4 * k, 1) + np.roll(grey, 5 * k, 1)) / 2 for k in (1, -1)]
    out = grey - np.maximum(*aside)
    way = smoothest(np.clip(out[:, mid - 8 : mid + 9], -30, 45) - np.abs(np.arange(-8, 9)) * 0.8) + mid - 8
    rise = out[i, way]
    clear = (nd.uniform_filter1d(rise, 13) > 15) & (nd.uniform_filter1d((rise > 9).astype(float), 19) >= 0.88)
    clear &= nd.uniform_filter1d(np.abs(np.gradient(nd.uniform_filter1d(way.astype(float), 7))), 19) < 0.16
    runs, count = nd.label(clear)
    long = np.array([0] + [(runs == k).sum() * FINE for k in range(1, count + 1)])
    if long.max() < 1.6 or long[long >= 1].sum() < min(3, 0.3 * n * FINE):
        return None
    seen = long[runs] >= 1
    left, right = (im[i, way - 5] + im[i, way - 4]) / 2, (im[i, way + 4] + im[i, way + 5]) / 2
    more = sum(im[i, way + j] - left - (right - left) * (j + 4.5) / 9 for j in range(-3, 4)) * FINE
    beside = np.median(((left + right) / 2)[seen], 0)
    own = beside + np.median(more[seen], 0) / 0.10
    light = float(own @ (0.3, 0.59, 0.11))
    under = float(beside @ (0.3, 0.59, 0.11))
    peak = np.max([grey[i, way + j] for j in (-1, 0, 1)], 0)[seen]
    return {'own': own, 'light': light, 'warm': float(own[0] - own[2]) / max(light, 1), 'under': under, 'rise': float(np.median(rise[seen])), 'peak': float(np.percentile(peak, 80)), 'wide': (light - under) * 0.10 / max(240 - under, 60)}


def goes_on(p, d, o, e):
    """Whether a run that comes to its end at `p` goes on in one that begins at `o`, a gate at most between them. `d` and `e` lead back into each."""
    wide = np.hypot(*e)
    return np.hypot(*(p - o)) < 4.5 and np.dot(d, e) < -0.97 * np.hypot(*d) * wide and abs(e[0] * (p - o)[1] - e[1] * (p - o)[0]) < 0.35 * wide


def retoned(rows):
    """The fences of the lidar with the color, and the make that color tells, read off their tops: white vinyl, or boards in the
    tone they have. Boards whose top nothing shows lose the color read there before, which was that of the shade beside them."""
    from collections import Counter

    told, thin = Counter(), [r for r in rows if r['kind'] == 'fence' and r['material'] in ('wood', 'chain-link') and 'note' not in r]
    line = {r['id']: np.column_stack(C.L.scene(*np.array(r['line']).T)) for r in rows if r['kind'] == 'fence'}
    white = [r for r in rows if r['kind'] == 'fence' and r['material'] == 'vinyl']
    for r in thin:
        top = top_of(line[r['id']])
        if r['material'] == 'chain-link' and not (top and top['under'] < 92 and top['rise'] >= 40 and top['light'] >= 180):
            continue
        if top is None:
            told['not seen'] += 1
            r['color'] = PLAIN['wood'][1]
            r['colorFrom'] = 'default'
            continue
        r.pop('colorFrom', None)
        if top['warm'] <= WHITE or top['warm'] <= CREAM and (top['light'] >= 260 or top['peak'] >= 200):
            told['white'] += 1
            r['material'], r['width'] = 'vinyl', PLAIN['vinyl'][0]
            # A top a brick wide is that of a wall.
            if top['wide'] >= 0.24 and r['height'] <= 2.4:
                r['kind'], r['material'], r['width'] = 'wall', 'stucco', round(min(top['wide'], 0.4), 2)
            r['color'] = hexed(238 * (top['own'] / max(top['light'], 1)) ** 0.5)
            white.append(r)
        else:
            told['boards'] += 1
            r['material'], r['width'] = 'wood', PLAIN['wood'][0]
            r['color'] = hexed(top['own'] * min(1, 186 / top['light']))
    # What carries straight on from a white fence at its height, and is hidden itself, is more of it.
    ends = {r['id']: ((p[0], p[1] - p[0]), (p[-1], p[-2] - p[-1])) for r in rows if r['kind'] == 'fence' for p in [line[r['id']]]}
    queue = [r for r in white if r['kind'] == 'fence']
    hidden = [r for r in thin if r.get('colorFrom') == 'default' and r['material'] == 'wood']
    while queue:
        q = queue.pop()
        for r in list(hidden):
            if abs(r['height'] - q['height']) <= 0.25 and any(goes_on(*one, *other) for one in ends[r['id']] for other in ends[q['id']]):
                told['white by the piece it goes on from'] += 1
                r['material'], (r['width'], r['color']) = 'vinyl', PLAIN['vinyl']
                hidden.remove(r)
                queue.append(r)
    print(dict(told))
    return rows


def tones():
    data = json.loads((C.DATA / 'barriers-2026.json').read_text())
    data['barriers'] = retoned(data['barriers'])
    data['counts'] = counted(data['barriers'])
    C.write('barriers-2026.json', data)


# kind, material, height, confidence, source, line, what shows it, and anything more to draw.
BY_HAND = [
    ('wall', 'stucco', 3.65, 'measured', LIDAR, [(288.75, -1205.0), (293.0, -1195.5)], 'tennis practice wall between two hitting courts', {'width': 0.3, 'use': 'practice wall'}),
    ('fence', 'chain-link', 2.0, 'interpreted', AERIAL, [(286.5, -1185.6), (303.75, -1194.4)], 'fence south of the practice court; 13 returns at 1.6 to 2.0 m'),
    ('fence', 'chain-link', 2.2, 'interpreted', AERIAL, [(224.85, -1379.48), (226.3, -1385.4), (228.3, -1388.1)], 'fence from the north court toward the water, goes under a tree'),
    ('gate', 'iron', 1.0, 'interpreted', AERIAL, [(325.4, -1170.4), (331.5, -1172.5)], 'pipe gate at the end of the row of posts across the park', {'opens': 'pipe'}),
    # The ball fields
    ('fence', 'windscreen', 3.65, 'measured', LIDAR, [(421.46, -854.42), (425.12, -849.5), (427.26, -846.07), (430.26, -840.75), (432.81, -835.2), (435.55, -827.6), (435.98, -825.6), (436.53, -821.57), (436.64, -817.48), (436.08, -811.39), (434.84, -805.4), (433.51, -801.53), (431.14, -795.97), (428.11, -790.83), (426.85, -789.22), (424.19, -786.2), (419.86, -781.6)], 'northwest field, outfield fence', {'cap': YELLOW}),
    ('fence', 'chain-link', 2.45, 'measured', LIDAR, [(419.86, -781.6), (413.39, -786.72), (411.9, -788.17), (405.57, -793.54), (395.92, -801.4), (392.3, -806.3), (388.6, -809.8), (384.4, -815.4)], 'northwest field, fence along the street and the dugouts', {'cap': YELLOW}),
    ('fence', 'chain-link', 2.45, 'measured', LIDAR, [(421.46, -854.42), (403.41, -841.1), (401.1, -837.9), (394.6, -832.5), (390.5, -829.0), (384.0, -823.5)], 'northwest field, fence on the water side', {'cap': YELLOW}),
    ('backstop', 'chain-link', 3.7, 'estimated', LIDAR, [(384.0, -823.5), (382.1, -821.3), (381.9, -816.5), (384.4, -815.4)], 'northwest field, behind the plate under trees; its top is lost in the leaves'),
    ('fence', 'chain-link', 1.8, 'measured', LIDAR, [(437.48, -815.71), (439.69, -815.0), (442.9, -811.7)], 'round the plant beside the northwest field'),
    ('fence', 'chain-link', 3.0, 'measured', LIDAR, [(443.9, -819.5), (454.5, -825.1)], 'north of the ball fields, south side of the building yard'),
    ('gate', 'chain-link', 3.0, 'interpreted', AERIAL, [(454.5, -825.1), (460.5, -828.3)], 'north of the ball fields, across the drive to the building yard'),
    ('fence', 'chain-link', 3.0, 'measured', LIDAR, [(460.5, -828.3), (479.5, -837.6), (496.8, -845.9), (499.0, -847.0)], 'north of the ball fields, south side of the building yard, under trees at its west end'),
    ('fence', 'windscreen', 1.8, 'measured', LIDAR, [(492.01, -811.21), (494.62, -805.76), (496.17, -802.05), (497.34, -798.22), (498.03, -794.26), (498.42, -788.24), (498.08, -782.18), (497.31, -778.21), (496.15, -774.34), (494.67, -770.57), (492.89, -766.95), (489.58, -761.93), (486.95, -758.88), (485.56, -757.45), (482.54, -754.86), (477.76, -751.47), (472.35, -748.74), (470.45, -748.1)], 'middle field, outfield fence', {'cap': YELLOW}),
    ('fence', 'chain-link', 3.45, 'measured', LIDAR, [(470.45, -748.1), (451.52, -786.61)], 'middle field, first base side'),
    ('fence', 'chain-link', 2.95, 'measured', LIDAR, [(453.32, -792.06), (463.3, -797.1)], 'middle field, third base side by the stand'),
    ('fence', 'chain-link', 2.65, 'measured', LIDAR, [(463.3, -797.1), (472.17, -801.76)], 'middle field, front of the bench'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(472.17, -801.76), (478.7, -801.5), (491.0, -807.5), (492.01, -811.21)], 'middle field, third base line past the bench'),
    ('fence', 'chain-link', 2.4, 'interpreted', AERIAL, [(473.5, -802.2), (471.2, -807.3), (492.8, -817.8), (494.8, -812.7), (492.01, -811.21)], 'fenced plot between the middle field and the basketball court'),
    ('fence', 'chain-link', 1.27, 'measured', LIDAR, [(505.8, -796.34), (511.76, -795.56), (513.68, -794.95), (517.37, -793.25), (520.24, -790.48), (522.61, -787.36), (525.73, -782.12), (527.89, -776.45), (529.79, -770.7)], 'small field, outfield fence', {'cap': YELLOW}),
    ('fence', 'chain-link', 1.17, 'measured', LIDAR, [(504.8, -792.49), (501.62, -780.82)], 'small field, first base line'),
    ('fence', 'chain-link', 2.4, 'interpreted', AERIAL, [(501.3, -779.4), (499.63, -772.49)], 'small field, front of the west dugout'),
    ('backstop', 'chain-link', 2.95, 'measured', LIDAR, [(499.63, -772.49), (498.76, -768.75), (502.9, -765.2)], 'small field, behind the plate'),
    ('fence', 'chain-link', 2.4, 'interpreted', AERIAL, [(502.9, -765.2), (510.0, -767.0)], 'small field, front of the south dugout'),
    ('fence', 'chain-link', 1.17, 'measured', LIDAR, [(511.6, -766.95), (526.69, -769.7)], 'small field, third base line'),
    ('fence', 'windscreen', 3.1, 'measured', LIDAR, [(479.13, -750.65), (484.19, -753.96), (487.64, -756.04), (489.4, -756.99), (494.94, -759.41), (496.83, -760.09), (502.66, -761.53), (508.64, -762.23), (516.59, -762.83), (522.6, -763.01), (524.55, -762.97)], 'large field, north end of the outfield fence', {'cap': YELLOW}),
    ('fence', 'chain-link', 1.85, 'measured', LIDAR, [(524.55, -762.97), (526.44, -762.16), (528.05, -761.11), (530.99, -758.2), (532.39, -756.68), (534.72, -753.24), (537.66, -750.32), (542.83, -743.91), (544.99, -740.41), (546.89, -736.75), (554.27, -721.99), (559.8, -709.6)], 'large field, outfield fence along the water', {'cap': YELLOW}),
    ('fence', 'windscreen', 3.03, 'measured', LIDAR, [(479.13, -750.65), (480.46, -743.31)], 'large field, west side north of the batting cages', {'cap': YELLOW}),
    ('fence', 'chain-link', 1.78, 'measured', LIDAR, [(559.8, -709.6), (555.66, -707.22), (553.38, -706.47), (551.22, -705.48)], 'large field, foul line', {'cap': YELLOW}),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(551.22, -705.48), (539.4, -700.6), (525.5, -695.6)], 'large field, foul line beside the bullpen', {'cap': YELLOW}),
    ('fence', 'chain-link', 2.4, 'interpreted', AERIAL, [(525.5, -695.6), (513.4, -691.7), (500.5, -688.3)], 'large field, front of the east dugouts'),
    ('backstop', 'chain-link', 6.0, 'estimated', 'default', [(500.5, -688.3), (493.2, -691.4)], 'large field, behind the plate; the net is too fine for the lidar'),
    ('fence', 'chain-link', 2.4, 'interpreted', AERIAL, [(493.2, -691.4), (491.1, -697.1), (489.6, -703.3), (487.2, -713.5)], 'large field, front of the west dugouts'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(526.7, -688.3), (553.2, -700.8), (551.3, -705.4)], 'bullpen along the street'),
    # The batting cages: black netting on poles
    ('net', 'chain-link', 3.6, 'interpreted', AERIAL, [(480.46, -743.0), (486.2, -715.2), (473.3, -711.7), (467.7, -739.4), (480.46, -743.0)], 'batting cages, outside', {'roofed': True}),
    ('net', 'chain-link', 3.6, 'interpreted', AERIAL, [(476.0, -741.8), (481.3, -713.9)], 'batting cages, between lanes'),
    ('net', 'chain-link', 3.6, 'interpreted', AERIAL, [(471.7, -740.6), (477.5, -712.9)], 'batting cages, between lanes'),
    ('net', 'chain-link', 3.6, 'interpreted', AERIAL, [(467.7, -739.4), (462.9, -738.3), (466.7, -719.8), (471.7, -720.9)], 'batting cages, west lane', {'roofed': True}),
    # The hospital's playground: iron pickets with a rail at 1.2 m
    ('fence', 'iron', 1.75, 'measured', LIDAR, [(14.3, -1529.5), (14.0, -1527.0), (13.5, -1520.0), (13.4, -1519.0), (21.3, -1511.0)], 'hospital playground, west and south sides'),
    ('fence', 'iron', 1.75, 'estimated', LIDAR, [(21.3, -1511.0), (28.0, -1515.8)], 'hospital playground, southeast side under trees'),
    ('fence', 'iron', 1.75, 'measured', LIDAR, [(28.0, -1515.8), (24.5, -1519.6), (28.3, -1523.3), (40.3, -1534.0)], 'hospital playground, east side'),
    # Roy Jenkins Pool: the deck stands 3.4 m above the street behind these walls
    ('wall', 'stucco', 4.45, 'measured', LIDAR, [(300.5, -816.0), (297.1, -813.0), (334.5, -782.1)], 'pool, wall to the alley with piers', {'width': 0.35, 'inside': 3.4}),
    ('wall', 'stucco', 4.2, 'measured', LIDAR, [(309.6, -828.3), (312.4, -831.5), (319.8, -825.4), (348.7, -801.5)], 'pool, wall to the street', {'width': 0.35, 'inside': 3.3}),
    ('wall', 'stucco', 3.3, 'measured', LIDAR, [(337.8, -784.8), (343.3, -791.4), (347.6, -796.4)], 'pool, front of the terrace between the pavilions', {'width': 0.35, 'inside': 3.2}),
    # The marina: tall steel portals with wings over the water, one at the head of each pier
    ('gate', 'iron', 3.2, 'measured', LIDAR, [(397.4, -944.2), (399.9, -944.0)], 'marina, south pier'),
    ('gate', 'iron', 3.2, 'measured', LIDAR, [(355.3, -977.2), (357.4, -978.3)], 'marina, west pier'),
    ('gate', 'iron', 3.2, 'measured', LIDAR, [(430.0, -990.9), (431.4, -987.7)], 'marina, north channel pier'),
    ('gate', 'iron', 3.2, 'measured', LIDAR, [(435.6, -965.0), (436.8, -962.3)], 'marina, south channel pier'),
    ('gate', 'iron', 1.0, 'interpreted', AERIAL, [(314.6, -1080.0), (317.1, -1080.4)], 'pipe gate in the row of posts beside the marina drive', {'opens': 'pipe'}),
    # The airport's perimeter, black chain-link; the post shadows give 1.8 to 1.95 m
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(950.9, 83.4), (949.9, 84.5), (950.0, 87.9), (949.0, 91.6), (948.5, 99.9), (945.5, 121.0), (943.3, 136.3), (934.8, 166.0), (921.4, 198.9), (897.4, 237.3), (895.0, 247.5), (892.5, 254.3), (885.1, 280.8), (882.4, 291.1), (882.8, 292.9), (879.2, 304.6), (869.1, 321.7), (853.9, 345.5), (845.7, 355.5), (834.2, 371.9), (791.4, 414.2), (789.6, 414.8)], 'airport, from the seawall to the north drive'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(789.6, 414.8), (784.0, 419.6)], 'airport, gate across the north drive'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(784.0, 419.6), (759.9, 437.9), (712.0, 469.9), (662.4, 509.1), (650.7, 519.0), (637.6, 532.4), (624.6, 549.0), (606.1, 575.3), (554.2, 644.7), (541.6, 666.5), (529.7, 681.0), (522.2, 688.5), (514.9, 698.4), (503.8, 712.5)], 'airport, northwest side'),
    ('gate', 'chain-link', 1.8, 'estimated', AERIAL, [(503.8, 712.5), (500.5, 719.0)], 'airport, gate read from a worn path, a sign and a stub of paving'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(500.5, 719.0), (482.1, 746.9), (474.8, 758.3), (469.6, 769.1), (461.9, 789.8), (455.7, 816.2), (453.8, 832.7), (453.5, 858.1), (455.4, 878.1), (458.0, 909.5), (459.7, 950.6), (455.9, 966.5), (452.3, 991.0), (446.1, 1010.3), (436.4, 1034.2), (422.4, 1059.8), (413.0, 1071.9), (400.7, 1084.7), (384.1, 1098.8), (371.2, 1108.0), (342.7, 1122.1), (327.0, 1127.0), (235.4, 1162.1), (221.8, 1170.7), (214.3, 1178.5), (214.0, 1186.5), (205.1, 1209.1), (198.5, 1221.0), (199.3, 1232.8), (204.2, 1255.9), (212.8, 1284.0), (224.1, 1309.5), (241.8, 1339.7), (253.3, 1353.2), (264.4, 1362.0), (277.3, 1368.3), (292.2, 1372.0), (305.8, 1372.6), (319.3, 1370.8), (357.0, 1357.5), (369.9, 1351.7), (386.5, 1340.6), (394.9, 1332.3), (413.4, 1308.6), (554.3, 1121.9), (590.0, 1074.7), (595.5, 1068.2), (601.8, 1058.2), (602.7, 1057.0), (627.8, 1050.9)], 'airport, west and south sides'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(220.9, 1303.8), (216.3, 1291.4), (227.2, 1287.6), (234.4, 1303.3), (225.3, 1308.4), (222.6, 1307.0)], 'airport, round the beacon'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(220.9, 1303.8), (222.6, 1307.0)], 'airport, gate at the beacon'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(627.8, 1050.9), (634.9, 1049.2)], 'airport, gate to the west ramp'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(695.9, 1033.8), (719.2, 1054.6)], 'airport, between the hangars'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(719.2, 1054.6), (722.4, 1056.5)], 'airport, between the hangars'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(728.2, 1041.1), (736.6, 1041.3)], 'airport, between the hangars'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(814.9, 1044.0), (822.2, 1050.5)], 'terminal, patio'),
    ('gate', 'iron', 1.2, 'interpreted', AERIAL, [(822.2, 1050.5), (823.8, 1055.0)], 'terminal, patio'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(820.8, 1054.1), (823.8, 1055.0), (823.2, 1062.1), (822.8, 1065.8)], 'terminal, patio'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(822.8, 1065.8), (834.5, 1073.6), (856.8, 1082.7), (865.9, 1081.5)], 'terminal, east of the building'),
    ('wall', 'stucco', 0.4, 'measured', LIDAR, [(779.4, 1052.7), (789.5, 1060.6), (796.8, 1060.4)], 'terminal, planter west of the entrance', {'width': 0.2, 'color': '#f1efe9'}),
    ('wall', 'stucco', 0.45, 'measured', LIDAR, [(800.4, 1061.4), (806.3, 1065.0), (819.1, 1063.4), (820.2, 1058.4)], 'terminal, planter east of the entrance', {'width': 0.2, 'color': '#f1efe9'}),
    ('wall', 'stucco', 0.35, 'measured', LIDAR, [(782.3, 1042.9), (782.9, 1040.2), (787.0, 1039.6), (790.8, 1039.2)], 'terminal, planter on the ramp side', {'width': 0.2, 'color': '#f1efe9'}),
    ('wall', 'stucco', 0.75, 'measured', LIDAR, [(790.8, 1039.2), (797.9, 1038.3)], 'terminal, planter on the ramp side', {'width': 0.2, 'color': '#f1efe9'}),
    ('wall', 'stucco', 0.35, 'estimated', LIDAR, [(797.9, 1038.3), (804.8, 1037.3), (807.3, 1039.2), (806.0, 1041.6), (802.0, 1040.8), (798.6, 1038.7)], 'terminal, planter by the path to the ramp', {'width': 0.2, 'color': '#f1efe9'}),
    ('rail', 'iron', 1.1, 'measured', LIDAR, [(799.6, 1039.4), (802.0, 1040.8), (806.0, 1041.6)], 'terminal, handrail of the path to the ramp'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(900.0, 1076.9), (901.7, 1076.9), (917.2, 1075.0), (916.5, 1067.4), (918.0, 1067.3)], 'airport, between the east buildings'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(899.8, 1092.8), (902.8, 1113.5), (909.5, 1113.4)], 'airport, south lot'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(909.5, 1113.4), (916.6, 1112.7)], 'airport, south lot; its leaf stood open in 2023', {'open': True}),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(916.6, 1112.7), (977.8, 1100.7), (975.4, 1090.5), (971.8, 1091.8)], 'airport, south lot'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(981.5, 1099.7), (997.1, 1095.9), (995.8, 1089.9), (1002.0, 1089.1), (1001.4, 1083.8), (1002.8, 1083.8)], 'airport, west of the drive gate'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(1002.8, 1083.8), (1010.0, 1083.2)], 'airport, sliding gate across the drive', {'opens': 'sliding'}),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(1010.0, 1083.2), (1016.0, 1082.8), (1017.4, 1090.7), (1031.0, 1087.2), (1036.9, 1132.0), (1039.85, 1152.5), (1047.7, 1151.5), (1048.5, 1154.4)], 'airport, along the road to the ramp'),
    ('gate', 'iron', 1.1, 'interpreted', AERIAL, [(1048.5, 1154.4), (1050.1, 1166.2)], 'white swing gates across the road to the ramp', {'opens': 'pipe', 'color': '#e8e8e4'}),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(1050.1, 1166.2), (1052.2, 1179.0), (1069.9, 1177.1), (1085.0, 1174.3), (1096.0, 1173.65), (1101.2, 1172.6)], 'airport, south side by the dog beach'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(1101.2, 1172.6), (1105.1, 1172.2)], 'airport, south side by the dog beach'),
    ('fence', 'chain-link', 1.8, 'interpreted', AERIAL, [(1105.1, 1172.2), (1123.0, 1169.9)], 'airport, south side by the dog beach'),
    ('gate', 'chain-link', 1.8, 'interpreted', AERIAL, [(1123.0, 1169.9), (1125.5, 1169.6)], 'airport, south side by the dog beach'),
    ('fence', 'chain-link', 1.7, 'interpreted', AERIAL, [(1125.5, 1169.6), (1128.7, 1169.2)], 'airport, south side by the dog beach'),
    # The dog beach
    ('fence', 'chain-link', 1.65, 'interpreted', AERIAL, [(1135.4, 1198.1), (1133.8, 1191.7), (1133.1, 1190.5), (1130.7, 1177.5), (1128.7, 1169.2), (1126.7, 1150.7), (1125.3, 1139.3), (1124.5, 1130.0), (1124.1, 1122.7), (1124.5, 1116.7), (1125.5, 1108.7), (1126.7, 1100.0), (1128.7, 1090.0), (1130.3, 1080.3), (1131.7, 1073.0), (1132.7, 1064.0), (1134.3, 1058.0), (1138.3, 1047.0), (1144.8, 1032.0), (1149.7, 1021.3), (1152.3, 1013.4), (1160.0, 1001.1), (1166.1, 990.7), (1177.3, 977.3), (1184.6, 965.7), (1194.6, 953.1), (1203.8, 938.1), (1211.9, 923.5), (1219.4, 906.9), (1220.7, 904.2)], 'between the airport and the dog beach; the lidar gives 1.65 m where it answers'),
    ('fence', 'chain-link', 1.2, 'interpreted', AERIAL, [(1220.7, 904.2), (1221.9, 904.2), (1226.7, 906.8), (1231.1, 912.1), (1238.2, 914.6)], 'dog beach, north end, over the seawall and into the water', {'wet': True}),
    ('fence', 'chain-link', 1.3, 'measured', LIDAR, [(1135.4, 1198.1), (1137.7, 1197.6)], 'dog beach, double gate pen'),
    ('gate', 'chain-link', 1.3, 'estimated', AERIAL, [(1137.7, 1197.6), (1140.1, 1197.0)], 'dog beach, outer gate of the pen'),
    ('fence', 'chain-link', 1.3, 'measured', LIDAR, [(1140.1, 1197.0), (1142.8, 1196.5), (1141.4, 1190.5), (1138.6, 1180.6), (1140.1, 1180.2)], 'dog beach, double gate pen'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1134.2, 1193.4), (1136.6, 1192.9)], 'dog beach, double gate pen'),
    ('gate', 'chain-link', 1.3, 'estimated', AERIAL, [(1136.6, 1192.9), (1139.0, 1192.4)], 'dog beach, inner gate of the pen'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1139.0, 1192.4), (1140.1, 1197.0)], 'dog beach, double gate pen'),
    ('fence', 'chain-link', 1.0, 'interpreted', AERIAL, [(1141.7, 1191.6), (1145.9, 1190.9), (1157.5, 1184.1), (1169.2, 1176.4)], 'dog beach, south end, down the beach and into the water; under a tree in the middle', {'wet': True}),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1130.3, 1080.6), (1131.0, 1081.0), (1133.3, 1081.9)], 'dog beach, cross fence'),
    ('gate', 'chain-link', 1.3, 'interpreted', AERIAL, [(1133.3, 1081.9), (1138.0, 1083.0)], 'dog beach, cross fence'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1138.0, 1083.0), (1140.0, 1083.2), (1147.5, 1085.8)], 'dog beach, cross fence'),
    ('fence', 'picket', 1.45, 'measured', LIDAR, [(1147.5, 1085.8), (1162.1, 1090.1), (1164.1, 1082.7), (1149.2, 1078.4), (1147.5, 1085.8)], 'dog beach, round the outfall', {'color': '#b9a88c'}),
    # The dog park
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1112.7, 1340.1), (1119.4, 1339.7), (1132.0, 1338.9), (1136.4, 1338.7), (1160.6, 1332.7), (1162.4, 1332.0)], 'dog park, north side, partly under trees'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1112.7, 1340.1), (1112.85, 1346.4)], 'dog park, west side'),
    ('gate', 'chain-link', 1.3, 'estimated', AERIAL, [(1112.85, 1346.4), (1112.9, 1347.8)], 'dog park, outer gate'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1112.9, 1347.8), (1113.7, 1361.8), (1114.3, 1377.9), (1115.3, 1396.2), (1115.6, 1402.1), (1128.0, 1406.0), (1130.0, 1408.3)], 'dog park, west and south sides, the south under shrubs'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1117.7, 1339.6), (1117.8, 1341.0)], 'dog park, inner fence'),
    ('gate', 'chain-link', 1.3, 'estimated', AERIAL, [(1117.8, 1341.0), (1117.9, 1342.5)], 'dog park, inner gate'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1117.9, 1342.5), (1118.1, 1347.9), (1118.9, 1361.2)], 'dog park, inner fence'),
    ('gate', 'chain-link', 1.3, 'interpreted', AERIAL, [(1118.9, 1361.2), (1119.2, 1364.1)], 'dog park, wide gate; its leaf stood open in 2023', {'open': True}),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1112.85, 1346.3), (1114.9, 1346.2)], 'dog park, across the entry'),
    ('gate', 'chain-link', 1.3, 'interpreted', AERIAL, [(1114.9, 1346.2), (1116.0, 1346.1)], 'dog park, across the entry'),
    ('fence', 'chain-link', 1.3, 'interpreted', AERIAL, [(1116.0, 1346.1), (1118.1, 1345.8)], 'dog park, across the entry'),
    # The yacht club
    ('fence', 'chain-link', 2.5, 'measured', LIDAR, [(982.7, 1543.3), (986.2, 1548.8)], 'yacht club, across the end of the road', {'ref': 'way/1463801807'}),
    ('gate', 'iron', 2.5, 'measured', LIDAR, [(986.2, 1548.8), (988.8, 1553.3)], 'yacht club, sliding gate across the end of the road, shut in January 2025', {'ref': 'node/318132817'}),
    ('fence', 'chain-link', 2.5, 'measured', LIDAR, [(988.8, 1553.3), (992.6, 1560.5)], 'yacht club, across the end of the road', {'ref': 'way/1463801807'}),
    ('fence', 'iron', 1.3, 'measured', LIDAR, [(666.8, 1553.0), (663.4, 1561.5), (659.4, 1580.6), (674.8, 1586.6), (676.6, 1582.8)], 'yacht club, round the pool, pale pickets', {'color': '#e9e7e0'}),
    ('fence', 'iron', 1.3, 'measured', LIDAR, [(679.4, 1555.9), (686.8, 1558.8)], 'yacht club, pool, between the two buildings', {'color': '#e9e7e0'}),
    ('rail', 'iron', 1.05, 'measured', LIDAR, [(678.2, 1582.8), (675.4, 1588.4), (687.4, 1594.0), (690.9, 1588.5)], 'yacht club, round the deck', {'color': '#e9e7e0'}),
    ('fence', 'wood', 1.9, 'measured', LIDAR, [(737.7, 1607.8), (737.2, 1601.4), (741.2, 1601.2), (741.7, 1607.7)], 'yacht club, round the bins'),
    ('fence', 'wood', 1.9, 'measured', LIDAR, [(819.6, 1583.6), (820.0, 1605.1)], 'yacht club, east side of the boat yard'),
    ('fence', 'wood', 2.2, 'measured', LIDAR, [(805.8, 1584.8), (815.2, 1586.8)], 'yacht club, water side of the boat yard'),
    # The Villa de Leon: the curved wall that closes its courtyard, and the gateway in it
    ('wall', 'stucco', 1.3, 'measured', LIDAR, [(-174.2, -1509.6), (-174.2, -1512.1), (-173.6, -1514.7), (-172.9, -1516.5), (-171.8, -1517.8)], 'courtyard wall, west of the gateway, tile coping', {'color': '#e6dcc8', 'cap': '#b0694a'}),
    ('gate', 'iron', 2.6, 'interpreted', LIDAR, [(-171.8, -1517.8), (-170.4, -1518.2), (-168.7, -1519.1)], 'courtyard gateway; the lidar shows a beam or an arch across it, under trees'),
    ('wall', 'stucco', 1.3, 'measured', LIDAR, [(-168.7, -1519.1), (-167.5, -1519.2), (-166.0, -1518.7), (-164.6, -1517.6), (-163.4, -1516.2), (-162.6, -1514.8)], 'courtyard wall, east of the gateway, tile coping', {'color': '#e6dcc8', 'cap': '#b0694a'}),
    ('wall', 'block', 0.62, 'measured', LIDAR, [(-136.9, -1471.7), (-129.4, -1471.7), (-129.3, -1479.0)], 'low brick wall round the lawn beside the Villa de Leon', {'color': '#b98a72'}),
    ('wall', 'block', 0.6, 'interpreted', AERIAL, [(-135.7, -1486.9), (-129.9, -1482.0)], 'low brick wall round the lawn beside the Villa de Leon, street side', {'color': '#b98a72'}),
    # The lots round the Villa: the sandy lot south of it, the drives across the street, the tower
    ('fence', 'chain-link', 1.85, 'measured', LIDAR, [(-182.2, -1482.6), (-182.5, -1481.2)], 'sandy lot south of the Villa de Leon, street side', {'color': GALVANIZED}),
    ('gate', 'chain-link', 1.85, 'estimated', LIDAR, [(-182.5, -1481.2), (-183.4, -1475.6)], 'sandy lot south of the Villa de Leon; the fence crosses the drive, so a gate must stand there', {'color': GALVANIZED}),
    ('fence', 'chain-link', 1.85, 'measured', LIDAR, [(-183.4, -1475.6), (-186.0, -1461.2)], 'sandy lot south of the Villa de Leon, street side', {'color': GALVANIZED}),
    ('fence', 'chain-link', 1.85, 'measured', LIDAR, [(-162.8, -1478.5), (-163.2, -1475.8), (-160.9, -1469.0), (-160.3, -1464.0), (-159.8, -1459.0)], 'sandy lot south of the Villa de Leon, east side', {'color': GALVANIZED}),
    ('hedge', 'hedge', 2.15, 'measured', LIDAR, [(-185.8, -1461.4), (-187.0, -1454.3)], 'clipped hedge along the sidewalk', {'width': 2.0, 'color': '#4f6030'}),
    ('hedge', 'hedge', 2.05, 'measured', LIDAR, [(-186.6, -1460.5), (-178.2, -1459.9)], 'clipped hedge along the sandy lot', {'width': 1.7, 'color': '#4f6030'}),
    ('hedge', 'hedge', 1.0, 'measured', LIDAR, [(-212.1, -1501.6), (-198.1, -1500.4)], 'clipped hedge beside a drive', {'width': 1.5, 'color': '#5d6b34'}),
    ('fence', 'iron', 1.25, 'interpreted', AERIAL, [(-209.4, -1490.5), (-202.3, -1489.0)], 'side of a front lawn, white pier at the street end', {'pierColor': '#efefea', 'piers': 1}),
    ('fence', 'iron', 1.25, 'interpreted', AERIAL, [(-202.5, -1484.9), (-203.0, -1480.2)], 'front of a planted bed between two drives, white piers', {'pierColor': '#efefea', 'piers': 1}),
    ('fence', 'iron', 1.25, 'interpreted', AERIAL, [(-208.4, -1475.6), (-203.1, -1475.4)], 'beside a drive, white pier at the street end', {'pierColor': '#efefea', 'piers': 1}),
    ('fence', 'chain-link', 1.76, 'measured', LIDAR, [(-209.4, -1602.2), (-201.6, -1592.5), (-198.0, -1588.2), (-196.9, -1586.0), (-196.0, -1579.0), (-194.6, -1567.4)], 'along the foot of the apartment tower\'s parking deck'),
    ('wall', 'stucco', 1.35, 'measured', LIDAR, [(-197.6, -1566.8), (-197.6, -1555.0), (-197.9, -1540.2)], 'side of the apartment tower\'s ramp and drive', {'color': '#d8d6cf'}),
    ('rail', 'iron', 1.5, 'interpreted', LIDAR, [(-94.2, -1498.9), (-86.0, -1506.5), (-84.5, -1505.2)], 'ramp up to a side door, outer rail'),
    ('rail', 'iron', 1.5, 'interpreted', LIDAR, [(-93.2, -1498.4), (-86.5, -1504.6)], 'ramp up to a side door, inner rail'),
    # Railings that stand on the seawall: the lidar has them 1.0 to 1.15 m over its cap
    ('rail', 'iron', 1.06, 'measured', LIDAR, [(115.0, -1641.9), (103.6, -1665.3), (101.5, -1672.1), (92.0, -1692.0), (79.7, -1717.5), (76.7, -1723.9), (58.4, -1761.6), (56.5, -1768.0), (23.1, -1837.2), (19.1, -1845.5), (3.9, -1877.0), (-0.9, -1884.6), (-3.6, -1888.8), (-11.1, -1897.0)], 'hospital, on the seawall, east side', {'colorFrom': 'default'}),
    ('rail', 'iron', 1.06, 'measured', LIDAR, [(-184.3, -1887.7), (-211.4, -1858.5), (-214.1, -1855.6), (-261.7, -1804.7), (-264.1, -1802.2), (-309.2, -1754.6)], 'hospital, on the seawall, west side', {'colorFrom': 'default'}),
    ('rail', 'iron', 1.15, 'measured', LIDAR, [(-322.8, -668.2), (-314.1, -660.4), (-303.8, -653.0)], 'on the seawall beside a pool deck', {'colorFrom': 'default'}),
    ('rail', 'iron', 1.0, 'measured', LIDAR, [(-223.2, -622.4), (-209.9, -621.2)], 'on the seawall', {'colorFrom': 'default'}),
    # The Mirasol: the white wall between its pool and the cars, and on along the edge of the basin
    ('wall', 'stucco', 1.65, 'measured', LIDAR, [(69.0, -1083.0), (67.0, -1082.6), (65.0, -1081.5), (63.8, -1079.5), (63.2, -1076.0), (63.8, -1072.0), (64.4, -1070.0)], 'Mirasol, between the pool and the parking', {'color': '#eae6dc'}),
    ('wall', 'stucco', 1.65, 'measured', LIDAR, [(64.4, -1070.0), (60.0, -1071.4), (55.0, -1072.0), (50.0, -1071.8), (45.0, -1070.6), (40.0, -1068.9), (36.0, -1066.1)], 'Mirasol parking, along the edge of the basin', {'color': '#eae6dc'}),
    ('wall', 'stucco', 1.2, 'interpreted', AERIAL, [(86.5, -1031.1), (105.5, -1031.2)], 'Mirasol, between the south wing and its parking', {'color': '#eae6dc'}),
    ('hedge', 'hedge', 1.1, 'measured', LIDAR, [(36.0, -1094.8), (62.0, -1098.6)], 'Mirasol parking, along the sidewalk', {'width': 1.3, 'color': '#5d6b34'}),
    ('wall', 'stucco', 1.95, 'measured', LIDAR, [(-227.4, 320.8), (-195.5, 319.4)], 'garden wall between two houses with eleven piers', {'color': '#cfb98a', 'piers': 10, 'pierColor': '#cfb98a'}),
    ('hedge', 'hedge', 2.9, 'measured', LIDAR, [(-304.9, 204.4), (-304.5, 214.2)], 'clipped hedge between two front lawns, as wide as a car is long', {'width': 4.2, 'color': '#5d6b34'}),
    ('hedge', 'hedge', 3.6, 'measured', LIDAR, [(-358.0, 238.8), (-329.6, 239.0)], 'tall hedge between two houses', {'width': 2.7, 'color': '#64723f'}),
    ('hedge', 'hedge', 1.75, 'measured', LIDAR, [(-329.6, 239.0), (-321.5, 238.8)], 'lower end of the same hedge', {'width': 1.6, 'color': '#64723f'}),
    ('hedge', 'hedge', 1.95, 'measured', LIDAR, [(-290.4, 231.8), (-290.2, 241.0)], 'hedge between two houses', {'width': 1.6, 'color': '#5d6b34'}),
    # Front fences of black iron, too thin for the lidar: brick or white piers show, and shadows
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(-357.7, 212.6), (-358.0, 208.9), (-357.7, 207.8), (-356.6, 206.5), (-354.8, 205.6), (-352.9, 205.1), (-347.25, 204.6), (-340.0, 203.9), (-334.0, 203.6)], 'front of a corner lot, brick piers at its ends'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(-331.4, 203.6), (-322.1, 203.4)], 'front of a corner lot, east of the path'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(-357.6, 217.6), (-357.1, 229.6)], 'front of a corner lot, between its two drives, brick piers at its ends'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(-238.75, 244.4), (-237.9, 242.8), (-235.7, 241.7), (-231.25, 241.0), (-230.0, 242.6), (-227.1, 245.4), (-220.0, 251.5), (-212.9, 257.8), (-209.3, 261.2), (-205.7, 264.6)], 'front of a corner lot; its north end goes under a tree'),
    ('gate', 'iron', 1.3, 'interpreted', AERIAL, [(-238.2, 245.4), (-238.1, 249.75)], 'drive gate of a corner lot, shut in 2023'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(-238.1, 249.75), (-238.4, 258.9)], 'front of a corner lot, between its two drives'),
    ('gate', 'iron', 1.3, 'interpreted', AERIAL, [(-238.4, 258.9), (-238.5, 263.2)], 'drive gate of a corner lot, shut in 2023'),
    ('fence', 'iron', 1.2, 'interpreted', AERIAL, [(-238.5, 263.2), (-239.2, 263.5), (-239.2, 266.9), (-236.4, 267.8)], 'front of a corner lot, south end'),
    ('fence', 'iron', 1.3, 'interpreted', AERIAL, [(-220.6, 226.1), (-206.3, 239.1)], 'front fence with six white piers', {'piers': 5, 'pierColor': '#efefea'}),
    ('fence', 'iron', 1.3, 'interpreted', AERIAL, [(-204.6, 240.6), (-193.6, 249.9)], 'front fence with five white piers', {'piers': 4, 'pierColor': '#efefea'}),
]

# Rows of short wooden posts that keep cars off the grass: the line, and the metres between posts.
POSTS = [
    ([(1024, 1152), (1030, 1185)], 2.0), ([(1061, 1179), (1064, 1206), (1062, 1208), (1076, 1225), (1085, 1228), (1103, 1219)], 2.0), ([(1112, 1212), (1119, 1197), (1132, 1192)], 2.0),
    ([(1049, 1207), (1064, 1228), (1079, 1250)], 2.0), ([(1078, 1256), (1088, 1310), (1091, 1346), (1093, 1370)], 2.0), ([(1019, 1117), (1029, 1165)], 2.0), ([(617, 1087), (708, 1066)], 2.0),
    ([(305.4, -1163.75), (325.0, -1170.4)], 1.5), ([(328.75, -1096.3), (331.3, -1087.9), (317.1, -1080.4)], 1.5), ([(314.6, -1080.0), (309.2, -1075.0), (307.1, -1068.3), (306.7, -1063.75)], 1.5),
    ([(474.2, -811.2), (470.2, -820.2)], 1.9),
]

# Where boats, trailers, cages or plant stand so close that only the list above is drawn.
CLUTTER = {
    'tennis': (200, -1388, 304, -1184), 'cages and benches': (450, -770, 503, -684), 'yacht club south yard': (560, 1606, 1010, 1660), 'yacht club quay': (640, 1500, 800, 1546), 'yacht club boats': (830, 1555, 965, 1606), 'marina': (252, -1012, 520, -850), 'hedge bed by the tower': (-193, -1568, -190, -1558), 'boat behind the offices': (225, -919.5, 232.5, -914.5), 'yard of boats': (546, -588, 561, -568), 'two boats in that yard': (558, -578, 565, -569), 'hospital building site': (-160, -1965, -20, -1874), 'hospital, vehicles south of the site': (-115, -1880, -85, -1866),
}

def courts():
    """The tennis complex as rows like those above, from its corners."""
    rows = []

    def part(side, a, b):
        p, q = (np.array(COURTS[c]) for c in side.split('-'))
        d = (q - p) / np.hypot(*(q - p))
        return [tuple(p + d * a), tuple(p + d * min(b, np.hypot(*(q - p))))]

    for side in (*SCREENED, *OPEN):
        long = float(np.hypot(*np.subtract(*(COURTS[c] for c in side.split('-')))))
        gate = (GATES[side] * long - 0.55, GATES[side] * long + 0.55) if side in GATES else None
        cuts = {0.0: 'chain-link', long: None}
        for a, b in (SCREENED[side] or [(0.0, long)]) if side in SCREENED else ():
            cuts |= {float(a): 'windscreen', float(min(b, long)): None if b >= long else 'chain-link'}
        if gate:
            before = cuts[max(c for c in cuts if c <= gate[0])]
            cuts |= {gate[0]: 'gate', gate[1]: before}
        at = sorted(cuts)
        for a, b in zip(at, at[1:]):
            if b - a < 0.1:
                continue
            made = cuts[a]
            if made == 'gate':
                rows.append(('gate', 'chain-link', 3.05, 'interpreted', AERIAL, part(side, a, b), 'tennis courts, gate in the cut corner a path comes to', {'leaf': 2.1}))
            else:
                more = {'screen': [0.6, 2.35]} if made == 'windscreen' else {}
                rows.append(('fence', made, 3.05, 'measured', LIDAR, part(side, a, b), 'tennis courts', more))
    rows += [('net', 'chain-link', 1.07, 'measured', LIDAR, list(n), 'tennis net', {'middle': 0.914, 'color': '#1f2322', 'cap': '#f1efe8'}) for n in NETS]
    return rows


# ---------------------------------------------------------------- writing


PLAIN = {
    'wood': (0.05, '#9b8a74'), 'vinyl': (0.08, '#eeeeea'), 'iron': (0.04, '#26292b'), 'chain-link': (0.05, BLACK), 'windscreen': (0.05, SCREEN), 'picket': (0.05, '#e9e7e0'),
    'stucco': (0.2, '#d9d2c4'), 'block': (0.2, '#c9c5bb'), 'hedge': (1.0, '#5f7a43'),
}
SOURCES = {
    LIDAR: {'title': 'USGS lidar, Hillsborough and Pinellas counties, 2024-25', 'url': 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/', 'fetched': '2026-12-23', 'date': '2025-01', 'rights': 'Public domain, U.S. Geological Survey',
            'method': 'Thin level tops between 0.45 and 4.6 m above the ground, followed along parcel lines and then wherever they lie in a line; hedges as long narrow strips of growth; the shore as the edge where the ground stops.'},
    AERIAL: {'title': 'Hillsborough County orthophotography, 2023', 'url': 'https://maps.hillsboroughcounty.org/', 'fetched': '2026-12-23', 'date': '2023', 'rights': 'Hillsborough County, used for measuring only',
             'method': 'Colors read along each line. Fences the lidar cannot see traced from their foot, posts and shadows.'},
    'osm': {'title': 'OpenStreetMap', 'url': 'https://www.openstreetmap.org/', 'fetched': '2026-12-23', 'rights': 'OpenStreetMap contributors, ODbL', 'method': 'Barrier ways and gate nodes, named in ref where one confirms a line.'},
    'default': {'title': 'Believable default where nothing is known', 'rights': 'None', 'method': 'A height or a gate usual for its kind.'},
}


def hexed(rgb):
    return '#' + ''.join(f'{int(np.clip(round(c), 0, 255)):02x}' for c in rgb)


def middle_of(line):
    p = LineString(line).interpolate(0.5, normalized=True)
    return p.x, p.y


def land_of(rings):
    """The island, and the small one across the canal from it, inside the shore the lidar shows: the
    drawn land with the strips between its shore and the real one put on or taken off."""
    whole = unary_union([Polygon(ring).buffer(0) for ring in rings])
    more, less = [], []
    for ring in rings:
        p, _, out, level = slices(ring)
        path, seen = edge(level)
        off = np.where(seen, (path + 1) * CELL - INLAND, 0.0)
        q = p + out * off[:, None]
        for i in range(len(p)):
            j = (i + 1) % len(p)
            if min(abs(off[i]), abs(off[j])) > 0.1 and off[i] * off[j] > 0:
                (more if off[i] > 0 else less).append(Polygon([p[i], p[j], q[j], q[i]]).buffer(0.02))
    whole = whole.union(unary_union(more)).difference(unary_union(less))
    return MultiPolygon([Polygon(g.exterior) for g in getattr(whole, 'geoms', [whole]) if g.area > 500])


def cluttered(line):
    x, z = middle_of(line)
    return any(x0 < x < x1 and z0 < z < z1 for x0, z0, x1, z1 in CLUTTER.values())


def found_hedges(land, thin):
    """The hedges of every square, each once, where no thin fence already stands for them."""
    found = []
    for path in sorted(READ.glob('*.hedges')):
        x0, z0 = int(path.stem[:5]) * SIDE, int(path.stem[5:]) * SIDE
        for r in json.loads(path.read_text()):
            x, z = np.add(r['a'], r['b']) / 2
            if x0 <= x < x0 + SIDE and z0 <= z < z0 + SIDE:
                r['a'], r['b'] = np.array(r['a']), np.array(r['b'])
                found.append(r)
    tree = tree_of(thin)
    found = [r for r in found if not (r['wide'] <= 0.8 and beside(r, thin, tree, 0.6)) and planted(r, land)]
    return [{**r, 'kind': 'hedge', 'material': 'hedge', 'thick': r['wide'], 'ends': ['open', 'open']} for r in found]


def outside(rows):
    """Rows with what lies inside a house or a pool cut off, and those that lie mostly inside left out."""
    shapes, houses = outlines()
    water, ponds = pools()
    out = []
    for r in rows:
        line = LineString(r['line'])
        sides = [{'a': a, 'b': b} for a, b in zip(r['line'], r['line'][1:])]
        roofed = not all(long_of(side) < 0.5 or off_the_roofs(side) for side in sides)
        inside = [shapes[j].buffer(-0.3) for j in houses.query(line) if roofed or shapes[j].area >= GREAT] + [water[j].buffer(-0.2) for j in ponds.query(line)]
        left = line.difference(unary_union(inside)) if inside else line
        parts = sorted((p for p in getattr(left, 'geoms', [left]) if p.length >= 2), key=lambda p: -p.length)
        if left.length > line.length - 0.5:
            out.append(r)
        elif left.length > 0.5 * line.length:
            out += [{**r, 'line': np.array(p.coords)} for p in parts]
    return out


def near_enough(r, lines, tree, wide=1.1):
    """Whether most of a run lies along lines read by hand."""
    own = LineString([r['a'], r['b']])
    return own.intersection(unary_union([lines[j].buffer(wide) for j in tree.query(own.buffer(wide))])).length > 0.6 * own.length


@lru_cache(None)
def bridges():
    """Where the bridges' own rails and the footways run: bridges-2026.json holds those."""
    d = json.loads((C.DATA / 'bridges-2026.json').read_text())
    rails = [LineString(C.metres(r['line'])).buffer(1.5) for b in d['bridges'] for r in b['rail']]
    return unary_union(rails + [LineString(C.metres(f['line'])).buffer(f['width'] / 2 + 0.8) for f in d['footways']])


def on_a_bridge(r):
    own = LineString([r['a'], r['b']])
    return own.intersection(bridges()).length > 0.6 * own.length


def by_lidar(land, hand):
    """Everything the lidar shows that the list does not already hold, as rows ready to write."""
    found = [r for r in (cleared(r, land) for r in fuse(found_runs())) if r]
    sides = paired(found)
    found = fuse(meet(fuse([carried(r) for r in choose([r for i, r in enumerate(found) if i not in sides])])))
    for r in sorted(found, key=lambda r: tuple(np.floor((r['a'] + r['b']) / 2 / SIDE))):
        r['kind'], r['material'] = named(r)
    lines = [LineString(row[5]) for row in hand]
    tree = STRtree(lines)
    found = [r for r in agree([r for r in found if r['kind']]) if not near_enough(r, lines, tree) and not cluttered([r['a'], r['b']]) and not on_a_bridge(r)]
    thin = [r for r in found if r['kind'] != 'hedge']
    grown = found_hedges(land, thin) + [{**r, 'score': 0.5} for r in found if r['kind'] == 'hedge' and long_of(r) >= 2]
    hedge = rows_of([lengthened(squared(r)) for r in rows_of(grown)])
    hedge = [r for r in hedge if not near_enough(r, lines, tree) and not cluttered([r['a'], r['b']])]
    tree = tree_of(hedge)
    thin = [r for r in thin if r['whole'] < 0.4 and r['spare'] < 0.3 or not hedged(r, hedge, tree)]
    tree = tree_of(thin)
    hedge = [r for r in hedge if not (r['wide'] <= 1.0 and beside(r, thin, tree, 0.4))]
    both = settled(trimmed(thin) + hedge, land)
    thin, hedge = [r for r in both if r['kind'] != 'hedge'], [r for r in both if r['kind'] == 'hedge']
    return outside(chained(thin + openings(thin), 0.12) + chained(hedge, 0.9))


def record(line, kind, material, height, width, color, source, confidence, **more):
    x, z = middle_of(line)
    row = {'id': f'{"sea" if kind == "seawall" else "bar"}-{round(x * 10)}-{round(z * 10)}', 'line': C.lonlat(line), 'kind': kind, 'material': material, 'height': round(float(height), 2), 'width': round(float(width), 2), 'color': color}
    return {**row, **more, 'source': source, 'date': SOURCES[source].get('date', '2026'), 'confidence': confidence}


def seen_records(rows):
    """Records from the lidar's rows."""
    out = []
    for r in rows:
        line = r['line'] if 'line' in r else np.array([r['a'], r['b']])
        plain, color = PLAIN[r['material']]
        solid = r['kind'] == 'wall'
        width = r['wide'] if 'wide' in r else np.clip(r['thick'] - 0.12, 0.12, 0.6) if solid else plain
        more = {}
        if r['kind'] == 'hedge' or abs(r.get('stand', 0)) >= 12 and r['material'] not in ('iron', 'chain-link'):
            color = hexed(r['rgb'])
        else:
            more['colorFrom'] = 'default'
        level = 'measured'
        if r.get('guess'):
            level = 'interpreted' if r['kind'] == 'gate' else 'estimated'
        out.append(record(line, r['kind'], r['material'], r['height'], width, color, LIDAR, level, **more))
    return out


def hand_records(rows):
    out = []
    for kind, material, height, level, source, line, note, *more in rows:
        more = dict(more[0]) if more else {}
        width, color = PLAIN[material]
        out.append(record(np.array(line, float), kind, material, height, more.pop('width', width), more.pop('color', color), source, level, note=note, **more))
    return out


def shore_rows(ring):
    """The island's edge as records. `height` is from the water when the lidar was flown (-0.05 m
    NAVD88) to the top of the wall or slope, `out` how far rock or sand runs from the line."""
    out = []
    for r in shore_records(ring):
        hidden = r['shore'] == 'hidden' or not np.isfinite(r['top'])
        top = r['top'] if np.isfinite(r['top']) else 1.55
        shore = 'seawall' if r['shore'] == 'hidden' else r['shore']
        color = {'sand': '#d8cbb0', 'bank': '#7d7a5a', 'riprap': '#a8a194'}.get(shore, '#bdb8ac')
        more = {'shore': shore, 'top': round(top, 2)}
        if 'seawall' != shore and r['out'] >= 0.5:
            more['out'] = round(r['out'], 1)
        out.append(record(r['line'], 'seawall', 'block', top - WATER, 0.4, color, LIDAR, 'estimated' if hidden else 'measured', **more))
    return out


def counted(barriers):
    counts = {}
    for r in barriers:
        name = r['shore'] if r['kind'] == 'seawall' else f'{r["kind"]}, {r["material"]}' if r['kind'] in ('fence', 'gate') else r['kind']
        c = counts.setdefault(name, {'records': 0, 'metres': 0, 'measured': 0, 'interpreted': 0, 'estimated': 0})
        c['records'] += 1
        c['metres'] += LineString(np.column_stack(C.L.scene(*np.array(r['line']).T))).length
        c[r['confidence']] += 1
    for c in counts.values():
        c['metres'] = round(c['metres'])
    return counts


def build():
    rings = [r[:-1] if (r[0] == r[-1]).all() else r for r in K.shore()]
    land = land_of(rings)
    hand = [*BY_HAND, *courts()]
    rows = retoned(seen_records(by_lidar(land, hand))) + hand_records(hand)
    for ring in rings:
        rows += shore_rows(ring)
    seen, barriers = set(), []
    for r in rows:
        base, n = r['id'], 1
        while r['id'] in seen:  # two things over one point, such as a gate and the rail above it
            n += 1
            r['id'] = f'{base}-{n}'
        seen.add(r['id'])
        barriers.append(r)
    barriers.sort(key=lambda r: r['id'])
    counts = counted(barriers)
    lamps = [{'at': C.lonlat([(x, z)])[0], 'height': 7.25, 'lamps': n, 'source': LIDAR, 'date': '2025-01', 'confidence': 'measured'} for x, z, n in POLES]
    posts = [{'line': C.lonlat(line), 'every': gap, 'height': 0.75, 'width': 0.2, 'material': 'wood', 'color': '#8a7a66', 'source': AERIAL, 'date': '2023', 'confidence': 'interpreted'} for line, gap in POSTS]
    C.write('barriers-2026.json', {
        'period': 'present', 'built': '2026-12-23',
        'note': 'Heights are metres above the ground beside each thing; a seawall is measured up from the water, with its top in NAVD88 under `top`. A color marked colorFrom default was not readable in the aerial.',
        'sources': SOURCES, 'counts': counts, 'barriers': barriers, 'lamps': lamps, 'posts': posts,
    })


if __name__ == '__main__':
    if sys.argv[1:2] == ['read']:
        read_all()
    elif sys.argv[1:2] == ['tones']:
        tones()
    else:
        build()
