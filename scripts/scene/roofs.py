"""The real shape of every roof on Davis Islands, as faces, from the 2025 lidar.

  python scripts/scene/roofs.py                   model every roof (two workers, about half an hour)
  python scripts/scene/roofs.py more              only those whose lidar has grown since the last run
  python scripts/scene/roofs.py report            fit, cover and topology, and the worst 30 roofs
  python scripts/scene/roofs.py unmapped          roofs in the lidar that no outline on the map explains
  python scripts/scene/roofs.py write             data/scene/roofs-2026.json, and the lists for others
  python scripts/scene/roofs.py check x0 z0 x1 z1 out.png [px per metre] [turn]
                                                  one place: photograph, relief, faces and returns

Buildings that share a roof are modelled together. The returns over a group are cut into planes by
region growing; pool cages are found by how many returns pass through them, and left out. Borders
between planes become straight lines: where two planes meet, their intersection; at a step or an
eave, a line squared to the building's own axes where it nearly is. The lines cut the roof into
pieces, each piece goes to the plane that explains its returns, and the pieces of one plane are a
face. Last, corners that all but meet are made one, and what stands on the roof becomes a box.

Under a tree the roof is drawn on from the planes beside it, out to the mapped outline: such a face
says `estimated`. The record's format is in docs/pull-requests/atlas-fidelity-2/data-format.md.
Work in progress is kept in .local/roofs, which Git ignores: roofs.jsonl (one roof or row a line),
cages.json (pool cages, for grounds.py), changed.json and unmapped.json (for the audit).
"""
import heapq
import json
import math
import os
import sys
import time
import traceback
from multiprocessing import Pool
from pathlib import Path

for name in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ.setdefault(name, '1')  # the sums are small: threads would only wait on each other

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud  # noqa: E402
import common as C  # noqa: E402

CELL = 0.25
LOW = 1.8        # a roof is at least this far above the ground beside it
WORK = Path('.local/roofs')
NEAR = 0.08      # a return this close to a plane belongs to it


# ---------------------------------------------------------------- returns

def ground_of(p, near, record):
    m = (p['c'] == 2) & near
    if m.sum() >= 20:
        return float(np.median(p['y'][m]))
    return float((record.get('height') or {}).get('ground') or 1.5)


class Grid:
    def __init__(self, x0, z0, x1, z1):
        self.x0, self.z0 = math.floor(x0), math.floor(z0)
        self.nx, self.nz = int(math.ceil((x1 - self.x0) / CELL)), int(math.ceil((z1 - self.z0) / CELL))

    def cell(self, x, z):
        return ((z - self.z0) / CELL).astype(np.int64), ((x - self.x0) / CELL).astype(np.int64)

    def centres(self):
        return np.meshgrid((np.arange(self.nx) + 0.5) * CELL, (np.arange(self.nz) + 0.5) * CELL)

    def sums(self, j, i, w):
        return np.bincount(j * self.nx + i, w, self.nx * self.nz).reshape(self.nz, self.nx)

    def inside(self, poly):
        """The cells whose middles lie in a polygon."""
        out = np.zeros((self.nz, self.nx), bool)
        x0, z0, x1, z1 = np.clip((np.array(poly.bounds) / CELL).astype(int) + [0, 0, 1, 1], 0, [self.nx, self.nz] * 2)
        ii, jj = np.meshgrid(np.arange(x0, x1), np.arange(z0, z1))
        out[z0:z1, x0:x1] = shapely.contains_xy(poly, (ii + 0.5) * CELL, (jj + 0.5) * CELL)
        return out


def normals(grid, j, i, u, v, y):
    """Best plane through each cell's neighbourhood: of the nine windows that hold the cell, the
    one its returns fit best, so that a ridge or a step does not blur."""
    terms = {'n': np.ones_like(y), 'u': u, 'v': v, 'y': y, 'uu': u * u, 'uv': u * v, 'vv': v * v, 'uy': u * y, 'vy': v * y, 'yy': y * y}
    raw = {k: grid.sums(j, i, t) for k, t in terms.items()}
    best = np.full((grid.nz, grid.nx), np.inf)
    plane = np.zeros((grid.nz, grid.nx, 3))
    for size, bar in ((5, 0.0), (3, 0.02)):
        s = {k: nd.uniform_filter(t, size, mode='constant') * size * size for k, t in raw.items()}
        n = np.maximum(s['n'], 1e-9)
        mu, mv, my = s['u'] / n, s['v'] / n, s['y'] / n
        suu, suv, svv = s['uu'] / n - mu * mu, s['uv'] / n - mu * mv, s['vv'] / n - mv * mv
        suy, svy, syy = s['uy'] / n - mu * my, s['vy'] / n - mv * my, s['yy'] / n - my * my
        det = suu * svv - suv * suv
        ok = (s['n'] >= 7) & (det > 1e-4)
        det = np.where(ok, det, 1)
        a, b = (suy * svv - svy * suv) / det, (svy * suu - suy * suv) / det
        c = my - a * mu - b * mv
        rms = np.sqrt(np.maximum(syy - a * suy - b * svy, 0) * n / np.maximum(n - 3, 1)) + bar
        rms = np.where(ok, rms, np.inf)
        h = size // 2
        for dj in (-h, 0, h):
            for di in (-h, 0, h):
                r = np.full_like(rms, np.inf)
                J, I = slice(max(dj, 0), grid.nz + min(dj, 0)), slice(max(di, 0), grid.nx + min(di, 0))
                Js, Is = slice(max(-dj, 0), grid.nz + min(-dj, 0)), slice(max(-di, 0), grid.nx + min(-di, 0))
                r[J, I] = rms[Js, Is] + (0.002 if dj or di else 0)
                win = r < best
                best[win] = r[win]
                for k, t in enumerate((a, b, c)):
                    q = np.zeros_like(rms)
                    q[J, I] = t[Js, Is]
                    plane[win, k] = q[win]
    return plane, best


def fit(u, v, y, rounds=4, start=None):
    """Least squares plane that ignores what lies off it."""
    mu, mv = u.mean(), v.mean()
    A = np.column_stack([u - mu, v - mv, np.ones_like(u)])
    w = np.ones(len(u), bool) if start is None else np.abs(y - off(start, u, v)) < 0.15
    p = start
    for _ in range(rounds):
        if w.sum() < 6:
            break
        B = A[w]
        q = np.linalg.pinv(B.T @ B, rcond=1e-9, hermitian=True) @ (B.T @ y[w])
        p = np.array([q[0], q[1], q[2] - q[0] * mu - q[1] * mv])
        r = np.abs(y - A @ q)
        w = r < max(0.05, min(0.12, 3 * 1.48 * np.median(r[w])))
    return p


def off(plane, u, v):
    return plane[0] * u + plane[1] * v + plane[2]


def tilt(p, q):
    """Angle between two planes in degrees."""
    a, b = np.array([-p[0], -p[1], 1]), np.array([-q[0], -q[1], 1])
    return math.degrees(math.acos(min(1.0, a @ b / np.linalg.norm(a) / np.linalg.norm(b))))


def spot(p, left, height, lean, cu, cv, seed, near):
    """The cells joined to a seed that lie on a plane and lean its way."""
    n = np.array([-p[0], -p[1], 1]) / math.sqrt(p[0] ** 2 + p[1] ** 2 + 1)
    miss = np.abs(height - off(p, cu, cv))
    here = (miss < near) & left & ((lean @ n) > math.cos(math.radians(14)))
    here = nd.binary_closing(here, np.ones((3, 3))) & left & (miss < near * 1.5)
    parts, _ = nd.label(here)
    hit = np.unique(parts[seed & here])
    return np.isin(parts, hit[hit > 0])


def grow(seed, left, height, lean, plane, rms, cu, cv):
    """Fit a plane to a patch and take in all that lies on it. A patch that is really curved, as on
    a turret or a vault, or that runs over a very low ridge, gives up only the flat piece round its
    smoothest cell."""
    at = seed & np.isfinite(height)
    if at.sum() < 6:
        return None, None

    def widen(p, core, always, near):
        here = spot(p, left, height, lean, cu, cv, core, near) | always
        for _ in range(3):
            ok = here & np.isfinite(height)
            if ok.sum() < 6:
                break
            p = fit(cu[ok], cv[ok], height[ok], start=p)
            here = spot(p, left, height, lean, cu, cv, core, near) | always
        ok = here & np.isfinite(height)
        return p, here, float(np.median(np.abs(height[ok] - off(p, cu[ok], cv[ok])))) if ok.any() else 1.0

    never = np.zeros_like(seed)
    p = fit(cu[at], cv[at], height[at], start=np.median(plane[seed], axis=0) if seed.sum() < 60 else None)
    p, here, miss = widen(p, seed, never, 0.1)
    held = (here & seed).sum() / seed.sum()
    if held < 0.85:
        q = np.where(seed, rms, np.inf)
        one = never.copy()
        one[np.unravel_index(int(np.argmin(q)), q.shape)] = True
        flat = widen(plane[one][0], one, one, 0.07)
        if held < 0.45 or (flat[2] < 0.6 * miss and (flat[1] & seed).sum() > 0.15 * seed.sum()):
            return flat[:2]
    return p, here if here.any() else None


def regions(grid, j, i, u, v, y, height, valid, least=1.3):
    """Planes grown over cells whose neighbours lean the same way and meet at the same height."""
    plane, rms = normals(grid, j, i, u, v, y)
    cu, cv = grid.centres()
    good = valid & (rms < 0.09)
    lean = np.dstack([-plane[..., 0], -plane[..., 1], np.ones_like(rms)])
    lean /= np.linalg.norm(lean, axis=2, keepdims=True)
    index = np.arange(grid.nx * grid.nz).reshape(grid.nz, grid.nx)
    left = good.copy()
    found = []
    label = np.zeros((grid.nz, grid.nx), np.int32)
    while left.sum() * CELL**2 > least and len(found) < 600:
        pairs = []
        for J, I, J2, I2 in ((slice(None), slice(0, -1), slice(None), slice(1, None)), (slice(0, -1), slice(None), slice(1, None), slice(None))):
            same = left[J, I] & left[J2, I2] & ((lean[J, I] * lean[J2, I2]).sum(axis=2) > math.cos(math.radians(7)))
            mu, mv = (cu[J, I] + cu[J2, I2]) / 2, (cv[J, I] + cv[J2, I2]) / 2
            a, b = plane[J, I], plane[J2, I2]
            same &= np.abs((a[..., 0] - b[..., 0]) * mu + (a[..., 1] - b[..., 1]) * mv + a[..., 2] - b[..., 2]) < 0.06
            pairs.append((index[J, I][same], index[J2, I2][same]))
        a, b = np.concatenate([p[0] for p in pairs]), np.concatenate([p[1] for p in pairs])
        n, comp = connected_components(coo_matrix((np.ones(len(a), np.int8), (a, b)), (index.size, index.size)), directed=False)
        comp = comp.reshape(label.shape)
        size = np.bincount(comp[left], minlength=n)
        before = left.sum()
        # the largest few patches of this round, each grown to all it can hold
        for k in np.argsort(-size)[:12]:
            if size[k] * CELL**2 < least * 0.5:
                break
            seed = (comp == k) & left
            if seed.sum() < 0.7 * size[k]:
                continue
            jj, ii = np.nonzero(seed)
            w = np.s_[max(jj.min() - 24, 0) : jj.max() + 25, max(ii.min() - 24, 0) : ii.max() + 25]
            p, part = grow(*(q[w] for q in (seed, left, height, lean, plane, rms, cu, cv)))
            here = None
            if part is not None:
                here = np.zeros_like(seed)
                here[w] = part
            if here is None or here.sum() * CELL**2 < least:
                left &= ~(seed if here is None else here)
                continue
            found.append(p)
            label[here] = len(found)
            left &= ~here
        if left.sum() == before:
            break
    return found, label


def join(planes, label, u, v, y, j, i):
    """Merge touching regions that are one plane cut in two. Each is judged by up to 1,500 of its
    returns."""
    lab, rng = label[j, i], np.random.default_rng(1)
    order = np.argsort(lab, kind='stable')
    cuts = np.searchsorted(lab[order], np.arange(1, len(planes) + 2))
    some = {k: order[a:b] for k, a, b in zip(range(1, len(planes) + 1), cuts[:-1], cuts[1:])}
    size = {k: len(q) for k, q in some.items()}
    some = {k: q if len(q) <= 1500 else rng.choice(q, 1500, replace=False) for k, q in some.items()}

    def miss(p, k):
        q = some[k]
        return math.sqrt(np.mean(np.minimum(np.abs(y[q] - off(p, u[q], v[q])), 0.1) ** 2)) if len(q) else 0.0

    tried = {}
    while True:
        best = None
        for (a, b), n in touching(label).items():
            if n < 3 or not a or tilt(planes[a - 1], planes[b - 1]) > 6:
                continue
            if (a, b) not in tried:
                p, q = planes[a - 1], planes[b - 1]
                # both sides count for as many returns as they have, up to the 1,500
                m = np.concatenate([some[a], some[b]])
                r = fit(u[m], v[m], y[m])
                both = miss(r, a), miss(r, b)
                worse = max(both[0] - miss(p, a), both[1] - miss(q, b))
                level = max(np.hypot(p[0], p[1]), np.hypot(q[0], q[1])) < 0.06  # a deck that falls to its drains is one deck
                tried[(a, b)] = worse, worse < 0.012 or max(both) < (0.07 if level else 0.045), r
            worse, fits, r = tried[(a, b)]
            if fits and (best is None or worse < best[0]):
                best = (worse, a, b, r)
        if best is None:
            break
        _, a, b, r = best
        planes[a - 1] = r
        label[label == b] = a
        both, share_ = size[a] + size[b], size[a] / max(size[a] + size[b], 1)
        if len(some[a]) + len(some[b]) > 1500:
            na = min(len(some[a]), max(1, round(1500 * share_)))
            some[a] = np.concatenate([rng.choice(some[a], na, replace=False), rng.choice(some[b], min(len(some[b]), 1500 - na), replace=False)])
        else:
            some[a] = np.concatenate([some[a], some[b]])
        size[a] = both
        tried = {k: t for k, t in tried.items() if a not in k and b not in k}
    return renumber(planes, label)


def renumber(planes, label):
    keep = [k for k in range(1, len(planes) + 1) if (label == k).any()]
    out = np.zeros(len(planes) + 1, np.int32)
    out[keep] = np.arange(1, len(keep) + 1)
    return [planes[k - 1] for k in keep], out[label]


def touching(label):
    """How many cell sides each pair of labels shares."""
    out = {}
    for a, b in ((label[:, :-1], label[:, 1:]), (label[:-1], label[1:])):
        d = a != b
        lo, hi = np.minimum(a[d], b[d]), np.maximum(a[d], b[d])
        key, n = np.unique(lo.astype(np.int64) * 100000 + hi, return_counts=True)
        for k, c in zip(key, n):
            out[(int(k // 100000), int(k % 100000))] = out.get((int(k // 100000), int(k % 100000)), 0) + int(c)
    return out


def spread(grid, label, planes, height, roof, hidden):
    """Give every roof cell to a plane: first to a neighbour's plane that fits it, then to the
    nearest. Hidden cells (under a tree) take the nearest. Then smooth ragged borders."""
    cu, cv = grid.centres()
    P = np.array([[0, 0, 1e6]] + [list(p) for p in planes])
    L = label.copy()
    want = roof | hidden
    for _ in range(40):
        open_ = want & (L == 0)
        if not open_.any():
            break
        near = np.zeros_like(L)
        err = np.full(L.shape, np.inf)
        for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            q = np.roll(L, (dj, di), (0, 1))
            r = np.where(q > 0, np.abs(np.nan_to_num(height, nan=1e3) - (P[q, 0] * cu + P[q, 1] * cv + P[q, 2])), np.inf)
            win = r < err
            err[win], near[win] = r[win], q[win]
        take = open_ & (err < 0.15)
        if not take.any():
            break
        L[take] = near[take]
    if (L > 0).any():
        jj, ii = nd.distance_transform_edt(L == 0, return_distances=False, return_indices=True)
        L = np.where(want, L[jj, ii], 0)
    for _ in range(2):  # majority of the 3 by 3 round each cell
        best, votes = L.copy(), np.zeros(L.shape)
        for k in np.unique(L):
            n = nd.uniform_filter((L == k).astype(np.float32), 3, mode='constant') * 9 + (L == k) * 0.5
            win = n > votes
            votes[win], best[win] = n[win], k
        L = best
    return crumbs(L)


def crumbs(label):
    """Give stray bits of a plane to what is round them: bits under 0.75 square metres, or 1.5 where
    the plane is seen better elsewhere, and strips one or two cells wide."""
    for k in np.unique(label[label > 0]):
        parts, n = nd.label(label == k)
        size, core = np.bincount(parts.ravel()), np.bincount(parts.ravel(), nd.binary_erosion(parts > 0, np.ones((2, 2))).ravel())
        size[0] = 0
        small = (size > 0) & ((size < 12) | (size < 24) & (size < size.max()) | (core < 0.25 * size) & (size < 60))
        if small.any():
            small = small[parts]
            jj, ii = nd.distance_transform_edt(small, return_distances=False, return_indices=True)
            label = np.where(small, label[jj, ii], label)
    return label


def dissolve(grid, label, planes, height):
    """Take out a face that its neighbors explain as well between them: a level strip along a low
    ridge, or a slice between two nearly equal slopes. Its cells go to the neighbor that fits."""
    cu, cv = grid.centres()
    order = sorted((k for k in np.unique(label) if k), key=lambda k: (label == k).sum())
    for k in order:
        here = label == k
        near = [b if a == k else a for (a, b), n in touching(label).items() if k in (a, b) and n > 3 and a]
        near = [q for q in near if tilt(planes[k - 1], planes[q - 1]) < 8]
        known = here & np.isfinite(height)
        if not near or known.sum() < 20:
            continue
        jj, ii = np.nonzero(here)
        w = np.s_[jj.min() : jj.max() + 1, ii.min() : ii.max() + 1]
        got = known[w]
        share_ = np.maximum(nd.uniform_filter(got * 1.0, 5), 1e-6)

        def miss(q):
            r = np.minimum(np.abs(np.where(got, height[w] - off(planes[q - 1], cu[w], cv[w]), 0)), 0.15)
            return nd.uniform_filter(r, 5) / share_, r

        rows = [miss(q) for q in near]
        best = np.argmin([r[0] for r in rows], axis=0)
        theirs = np.choose(best, [r[1] for r in rows])[got] if len(rows) < 32 else np.min([r[1] for r in rows], axis=0)[got]
        own = miss(k)[1][got]
        if np.sqrt((theirs**2).mean()) < np.sqrt((own**2).mean()) + 0.008 and np.percentile(theirs, 95) < 0.1:
            label[w] = np.where(here[w], np.array(near)[best], label[w])
    return label


def even(grid, label, planes, height):
    """Where two faces meet at a very flat angle, give the cells near the fold to the nearer plane."""
    cu, cv = grid.centres()
    for (a, b), n in touching(label).items():
        if not a or n < 6 or not 1.0 < tilt(planes[a - 1], planes[b - 1]) < 14:
            continue
        pair = (label == a) | (label == b)
        jj, ii = np.nonzero(pair)
        w = np.s_[jj.min() : jj.max() + 1, ii.min() : ii.max() + 1]
        lab, h = label[w], height[w]
        known = np.isfinite(h) & pair[w]
        lead = np.abs(h - off(planes[a - 1], cu[w], cv[w])) - np.abs(h - off(planes[b - 1], cu[w], cv[w]))
        lead = nd.uniform_filter(np.where(known, lead, 0.0), 5)
        for one, other, better in ((a, b, lead > 0.012), (b, a, lead < -0.012)):
            swap = better & (lab == one) & (nd.distance_transform_edt(lab != other) < 10)
            lab[nd.binary_opening(swap, np.ones((2, 2)))] = other
    return label


def level_boxes(grid, label, planes):
    """Small level tops that stand up on every side out of a larger roof face: plant, hatches and
    chimneys, which are drawn as boxes. Returns the labels without them, and the cells they took."""
    cu, cv = grid.centres()
    P = np.array([[0, 0, 0]] + [list(p) for p in planes])
    small = np.zeros(label.shape, bool)
    for k in np.unique(label[label > 0]):
        parts, n = nd.label(label == k)
        size = np.bincount(parts.ravel()) * CELL**2
        size[0] = 99
        small |= size[parts] < 10
    parts, _ = nd.label(small)
    boxy = np.zeros(label.shape, bool)
    for c, where in enumerate(nd.find_objects(parts), 1):
        where = tuple(slice(max(0, w.start - 1), w.stop + 1) for w in where)
        here, lab = parts[where] == c, label[where]
        rim = nd.binary_dilation(here) & ~here
        steep = np.hypot(P[lab, 0], P[lab, 1])
        if (lab[rim] == 0).any() or (steep[here] < 0.2).mean() < 0.7:
            continue
        if here.sum() * CELL**2 > (10 if (steep[rim] < 0.1).all() else 4):
            continue
        high = P[lab, 0] * cu[where] + P[lab, 1] * cv[where] + P[lab, 2]
        jj, ii = nd.distance_transform_edt(~here, return_distances=False, return_indices=True)
        rise = high[jj, ii][rim] - high[rim]
        if (rise > 0.25).mean() < 0.9 or np.median(rise) > 3:
            continue
        boxy[where] |= here
    if boxy.any():
        jj, ii = nd.distance_transform_edt(boxy, return_distances=False, return_indices=True)
        label = np.where(boxy, label[jj, ii], label)
    return label, boxy


# ---------------------------------------------------------------- lines

def chains(label):
    """The borders between labels as runs of points on the cell corners, cut where three meet."""
    L = np.pad(label, 1)
    links = {}
    jj, ii = np.nonzero(L[:, :-1] != L[:, 1:])  # upright sides: corner (j, i+1) to (j+1, i+1)
    for j, i, a, b in zip(jj.tolist(), ii.tolist(), L[jj, ii].tolist(), L[jj, ii + 1].tolist()):
        links.setdefault((j, i + 1), []).append(((j + 1, i + 1), (min(a, b), max(a, b))))
        links.setdefault((j + 1, i + 1), []).append(((j, i + 1), (min(a, b), max(a, b))))
    jj, ii = np.nonzero(L[:-1] != L[1:])
    for j, i, a, b in zip(jj.tolist(), ii.tolist(), L[jj, ii].tolist(), L[jj + 1, ii].tolist()):
        links.setdefault((j + 1, i), []).append(((j + 1, i + 1), (min(a, b), max(a, b))))
        links.setdefault((j + 1, i + 1), []).append(((j + 1, i), (min(a, b), max(a, b))))
    ends = {n for n, e in links.items() if len(e) != 2 or e[0][1] != e[1][1]}
    used, out = set(), []

    def walk(start, step, pair):
        path, here, last = [start, step], step, start
        used.add((start, step))
        used.add((step, start))
        while here not in ends and here != start:
            nxt = next(((n, p) for n, p in links[here] if n != last), None)
            if nxt is None:
                break
            last, here = here, nxt[0]
            used.add((last, here))
            used.add((here, last))
            path.append(here)
        out.append((pair, (np.array(path, float)[:, ::-1] - 1) * CELL))

    for n in ends:
        for m, pair in links[n]:
            if (n, m) not in used:
                walk(n, m, pair)
    for n, e in links.items():
        for m, pair in e:
            if (n, m) not in used:
                walk(n, m, pair)
    return out


def pieces(path, tol):
    """Cut a run of points where it bends (Douglas and Peucker). Returns index pairs."""
    closed = (path[0] == path[-1]).all()
    if closed and len(path) > 8:
        far = int(np.argmax(np.hypot(*(path - path[0]).T)))
        far2 = int(np.argmax(np.hypot(*(path - path[far]).T)))
        path = np.vstack([path[far2:-1], path[: far2 + 1]])
        far = int(np.argmax(np.hypot(*(path - path[0]).T)))
        cuts = [0, far, len(path) - 1]
    else:
        cuts = [0, len(path) - 1]
    stack, keep = [(a, b) for a, b in zip(cuts, cuts[1:])], set(cuts)
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        d = path[b] - path[a]
        n = math.hypot(*d)
        q = path[a + 1 : b] - path[a]
        r = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / n if n > 1e-9 else np.hypot(q[:, 0], q[:, 1])
        k = int(np.argmax(r))
        if r[k] > tol:
            keep.add(a + 1 + k)
            stack += [(a, a + 1 + k), (a + 1 + k, b)]
    keep = sorted(keep)
    return path, list(zip(keep, keep[1:]))


def through(q):
    """Middle and direction of the best line through points."""
    m = q.mean(axis=0)
    d = np.linalg.eigh(np.cov((q - m).T))[1][:, 1] if len(q) > 2 else (q[-1] - q[0]) / max(math.hypot(*(q[-1] - q[0])), 1e-9)
    return m, d


def turn90(a):
    """An angle folded to -45..45 degrees."""
    return (a + 45) % 90 - 45


def axes(segments):
    """The building's own directions: the strongest peaks of its straight edges, folded to a
    quarter turn. Segments are (angle in degrees, length)."""
    if not segments:
        return [0.0]
    a, w = np.array([s[0] for s in segments]) % 90, np.array([s[1] for s in segments]) ** 1.5
    bins = np.arange(0, 90, 0.5)
    d = np.abs(turn90(bins[:, None] - a[None, :]))
    score = (w * np.exp(-((d / 2.0) ** 2))).sum(axis=1)
    found = []
    total = w.sum()
    s = score.copy()
    while s.max() > max(0.12 * total, 0.25 * score.max()) and len(found) < 3:
        k = int(np.argmax(s))
        near = np.abs(turn90(a - bins[k])) < 4
        found.append(float((bins[k] + (w[near] * turn90(a[near] - bins[k])).sum() / max(w[near].sum(), 1e-9)) % 90) if near.any() else float(bins[k]))
        s[np.abs(turn90(bins - bins[k])) < 10] = 0
    return found or [0.0]


class Line:
    """A straight edge: a point on it, its direction, and the stretch of it that was seen."""

    def __init__(self, m, d, lo, hi, kind, weight):
        self.d = np.asarray(d, float) / math.hypot(*d)
        self.n = np.array([-self.d[1], self.d[0]])
        self.m = np.asarray(m, float)
        self.lo, self.hi, self.kind, self.weight = lo, hi, kind, weight

    def ends(self):
        return np.array([self.m + self.d * self.lo, self.m + self.d * self.hi])

    def away(self, q):
        return np.abs((q - self.m) @ self.n)

    @property
    def angle(self):
        return math.degrees(math.atan2(self.d[1], self.d[0]))


def crossing(p, q):
    """The line in plan where two planes meet, or None where they are near parallel."""
    a, b, c = p[0] - q[0], p[1] - q[1], p[2] - q[2]
    n = math.hypot(a, b)
    if n < 0.05:
        return None
    return np.array([-a * c, -b * c]) / n**2, np.array([-b, a]) / n, n


def lines(label, planes, axis_hint, wanted, other):
    """Straight lines for every border: the meeting of two planes where they do meet there, else a
    line through the border, squared to the building. `wanted` and `other` are points on the roof
    with their plane and off it, for setting the edge between them to a few centimetres."""
    first, second = np.argsort(wanted[0][:, 0]), np.argsort(other[:, 0])
    wanted, other = tuple(q[first] for q in wanted), other[second]
    runs = []
    for pair, path in chains(label):
        q = path.copy()
        if len(q) > 4:
            q[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        q, cut = pieces(q, 0.33)
        for a, b in cut:
            runs.append((pair, q[a : b + 1]))
    seen = []
    for pair, q in runs:
        d = q[-1] - q[0]
        n = math.hypot(*d)
        if n >= 1.5:
            m, e = through(q)
            seen.append((math.degrees(math.atan2(e[1], e[0])), n * (1.0 if pair[0] == 0 else 0.6)))
    ax = axes(seen + axis_hint)
    found = []
    for (a, b), q in runs:
        n = math.hypot(*(q[-1] - q[0]))
        if a and b:
            x = crossing(planes[a - 1], planes[b - 1])
            if x is not None:
                m, d, steep = x
                t = (q - m) @ d
                r = np.abs((q - m) @ np.array([-d[1], d[0]]))
                if np.median(r) < min(max(0.3, 0.05 / steep), 0.9):
                    m2 = m + d * t.mean()
                    t = (q - m2) @ d
                    found.append(Line(m2, d, t.min(), t.max(), 'meet', n))
                    continue
        if n < 0.5:
            continue
        m, d = through(q)
        ang = math.degrees(math.atan2(d[1], d[0]))
        best = min(ax, key=lambda x: abs(turn90(ang - x)))
        turn = turn90(ang - best)
        if abs(turn) < min(14, max(2.0, math.degrees(math.atan(0.28 / n)))):
            ang -= turn
        else:
            half = turn90(ang - best - 45)
            if abs(half) < min(8, max(2.0, math.degrees(math.atan(0.2 / n)))):
                ang -= half
        d = np.array([math.cos(math.radians(ang)), math.sin(math.radians(ang))])
        t = (q - m) @ d
        found.append(settle(Line(m, d, t.min(), t.max(), 'edge', n), a, b, wanted, other))
    return tidy(found), ax


def settle(line, a, b, wanted, other):
    """Slide an edge to where it best parts the returns of one side from those of the other."""
    def close(q):
        ends = line.ends()[:, 0]
        return slice(*np.searchsorted(q[:, 0], [ends.min() - 0.6, ends.max() + 0.6]))

    pts, lab = (q[close(wanted[0])] for q in wanted)
    other = other[close(other)]
    near = line.away(pts) < 0.6
    t = (pts[near] - line.m) @ line.d
    ok = (t > line.lo + 0.15) & (t < line.hi - 0.15)
    s, l = ((pts[near] - line.m) @ line.n)[ok], lab[near][ok]
    one = s[l == b]
    if a:
        two = s[l == a]
    else:
        far = line.away(other) < 0.6
        t = (other[far] - line.m) @ line.d
        two = ((other[far] - line.m) @ line.n)[(t > line.lo + 0.15) & (t < line.hi - 0.15)]
    if len(one) < 5:
        return line
    if len(two) < 5:
        side = np.sign(np.median(one)) or 1
        move = np.percentile(one * side, 3) * side - 0.04 * side
    else:
        flip = 1 if np.median(one) > np.median(two) else -1
        one, two = np.sort(one * flip), np.sort(two * flip)
        at = np.linspace(-0.55, 0.55, 56)
        wrong = np.searchsorted(one, at) / len(one) + 1 - np.searchsorted(two, at) / len(two)
        low = at[wrong <= wrong.min() + 1e-9]
        move = float(low.mean()) * flip
    if abs(move) < 0.5:
        line.m = line.m + line.n * move
    return line


def tidy(found):
    """Fold lines that are nearly one line into one, the longest leading."""
    out = []
    for f in sorted(found, key=lambda f: (f.kind != 'meet', -f.weight)):
        for g in out:
            if f.kind != g.kind and f.kind == 'edge':
                near, lean = 0.12, 6
            else:
                near, lean = (0.28, 3) if f.kind == 'edge' else (0.1, 2)
            if abs((f.angle - g.angle + 90) % 180 - 90) > lean:
                continue
            ends = f.ends()
            if g.away(ends).max() > (near if f.weight > 1.5 else near + 0.1):
                continue
            t = (ends - g.m) @ g.d
            if t.min() > g.hi + 12 or t.max() < g.lo - 12:
                continue
            if g.kind == 'edge':
                g.m = g.m + g.n * (((f.m - g.m) @ g.n) * f.weight / (f.weight + g.weight))
            g.lo, g.hi, g.weight = min(g.lo, t.min()), max(g.hi, t.max()), g.weight + f.weight
            break
        else:
            out.append(f)
    return out


# ---------------------------------------------------------------- arrangement

def lengthen(found, slack=3.0, most=8.0):
    """Each line run on past both ends to the second line it meets there, so that corners close.
    Where it ends beside a line that runs the same way, a short cross piece joins the two."""
    out = []
    for f in found:
        if f.kind == 'rim':  # the side of a plane that keeps its place (carpentry.py) ends where it ends
            out.append(tuple(f.ends()))
            continue
        ends = []
        for way, end in ((1, f.hi), (-1, -f.lo)):
            met = []
            for g in found:
                turn = f.d[0] * g.d[1] - f.d[1] * g.d[0]
                if g is f:
                    continue
                w = g.m - f.m
                if abs(turn) < 0.1:
                    tip = f.m + f.d * end * way
                    gap = (g.m + g.d * ((tip - g.m) @ g.d) - tip) @ f.n
                    if 0.004 < abs(gap) < 0.6 and g.lo - 0.5 < (tip - g.m) @ g.d < g.hi + 0.5:
                        out.append((tip - f.n * math.copysign(0.03, gap), tip + f.n * (gap + math.copysign(0.03, gap))))
                    continue
                t = (w[0] * g.d[1] - w[1] * g.d[0]) / turn * way
                r = (w[0] * f.d[1] - w[1] * f.d[0]) / turn
                if end - 0.4 < t < end + most and g.lo - slack < r < g.hi + slack:
                    met.append(t)
            met.sort()
            ends.append(max([end + 1.0] + [t + 0.05 for t in met[:2]]))
        out.append((f.m - f.d * ends[1], f.m + f.d * ends[0]))
    return out


def mesh(found, slack=3.0, most=8.0):
    """Cut the plan along every line. Returns the pieces, and which touch along what length."""
    segs = [LineString(e) for e in lengthen(found, slack, most)]
    net = shapely.unary_union(segs, grid_size=0.002)
    polys = [p for p in polygonize(net) if p.area > 1e-5]
    sides = {}
    for k, p in enumerate(polys):
        for ring in (p.exterior, *p.interiors):
            c = np.round(np.asarray(ring.coords), 4)
            for a, b in zip(map(tuple, c[:-1].tolist()), map(tuple, c[1:].tolist())):
                sides.setdefault((min(a, b), max(a, b)), []).append(k)
    return polys, sides


def choose(polys, sides, planes, pts, y, within, bare, inside, outside, density, reach, found, ax):
    """Label each piece with a plane or as no roof, weighing the returns on it against the length
    of border the choice makes. Label 0 is no roof. Border that is neither a meeting of planes nor
    square to the building counts for more, so that corners hidden by a tree come out square."""
    n, K = len(polys), len(planes) + 1
    tree = shapely.STRtree(polys)
    q, k = tree.query(shapely.points(pts), predicate='intersects')
    P = np.array(planes)
    cost = np.zeros((n, K), np.float32)
    least = np.ones(len(q))
    for c in range(K - 1):
        r = y[q] - (P[c, 0] * pts[q, 0] + P[c, 1] * pts[q, 1] + P[c, 2])
        r = np.minimum((r / NEAR) ** 2, 1.0)
        least = np.minimum(least, r)
        cost[:, c + 1] = np.bincount(k, r, n)
    # leaving a return uncovered costs more than covering it badly, unless no plane explains it and
    # it lies past the outline, where it is more likely a branch
    cost[:, 0] = np.bincount(k, np.where((least < 1) | within[q], 1.35, 0.5), n)
    for some, add, sel in ((bare, 1.0, slice(1, None)), (outside, 0.25, slice(1, None)), (inside, 0.4, slice(0, 1))):
        if len(some):
            q, k = tree.query(shapely.points(some), predicate='intersects')
            cost[:, sel] += (np.bincount(k, minlength=n) * add * density * CELL**2)[:, None]
    # a plane carried on under a tree must stay between the heights seen on this roof
    lowest, highest = np.percentile(y, 1) - 0.6, np.percentile(y, 99.5) + 0.4
    blind = np.vstack([q for q in (inside, outside) if len(q)] or [np.zeros((0, 2))])
    if len(blind):
        q, k = tree.query(shapely.points(blind), predicate='intersects')
        for c in range(K - 1):
            h = off(P[c], blind[q, 0], blind[q, 1])
            cost[:, c + 1] += np.bincount(k, ((h < lowest) | (h > highest)) * 1.5, n) * density * CELL**2
    mid = np.array([p.representative_point().coords[0] for p in polys])
    for c, (x0, z0, x1, z1) in enumerate(reach):
        away = (mid[:, 0] < x0) | (mid[:, 0] > x1) | (mid[:, 1] < z0) | (mid[:, 1] > z1)
        cost[away, c + 1] += 1e4
    rows, cols, length = [], [], []
    rim = np.zeros(n)
    ends = np.array(list(sides))
    d = ends[:, 1] - ends[:, 0]
    lean = np.degrees(np.arctan2(d[:, 1], d[:, 0]))
    square = (np.abs(turn90(lean[:, None] - np.array(ax)[None])) < 3).any(axis=1)
    mids = ends.mean(axis=1)
    fold = np.zeros(len(ends), bool)
    for f in found:
        if f.kind == 'meet':
            fold |= (f.away(mids) < 0.01) & (np.abs((lean - f.angle + 90) % 180 - 90) < 2)
    size = np.hypot(d[:, 0], d[:, 1]) * np.where(square | fold, 1.0, 1.7)
    for ((a, b), who), d in zip(sides.items(), size.tolist()):
        if len(who) == 2:
            rows += who
            cols += who[::-1]
            length += [d, d]
        else:
            rim[who[0]] += d
    W = coo_matrix((length, (rows, cols)), (n, n)).tocsr()
    lam = 0.1 * density
    cost[:, 0] -= lam * rim
    now = np.argmin(cost + 1e-3 * np.arange(K), axis=1)
    rng = np.random.default_rng(3)
    for _ in range(60):
        hot = np.zeros((n, K), np.float32)
        hot[np.arange(n), now] = 1
        e = cost - lam * (W @ hot)
        new = np.argmin(e, axis=1)
        gain = e[np.arange(n), now] - e[np.arange(n), new] > 1e-6
        if not gain.any():
            break
        move = gain & (rng.random(n) < 0.6)
        now[move] = new[move]
    # whole patches: hand one to a neighbour where that is cheaper than keeping it
    face = 0.45 * density
    for _ in range(400):
        same = coo_matrix(W)
        keep = now[same.row] == now[same.col]
        m, comp = connected_components(coo_matrix((np.ones(keep.sum()), (same.row[keep], same.col[keep])), (n, n)), directed=False)
        E = np.zeros((m, K), np.float64)
        np.add.at(E, comp, cost)
        hot = np.zeros((n, K), np.float32)
        hot[np.arange(n), now] = 1
        B = np.zeros((m, K))
        np.add.at(B, comp, W @ hot)
        lab = np.zeros(m, int)
        lab[comp] = now
        B[np.arange(m), lab] = 0
        edge = np.bincount(comp, rim, m)
        free = B > 0
        free[:, 0] |= edge > 0
        free[np.arange(m), lab] = False
        gain = np.where(free, E[np.arange(m), lab][:, None] - E + lam * B + face, -np.inf)
        best = gain.max(axis=1)
        moved = np.zeros(m, bool)
        order = np.argsort(-best)
        links = coo_matrix(W)
        beside = {}
        for a, b in zip(comp[links.row].tolist(), comp[links.col].tolist()):
            if a != b:
                beside.setdefault(a, set()).add(b)
        for k in order:
            if best[k] <= 1e-6:
                break
            if any(moved[o] for o in beside.get(k, ())):
                continue
            moved[k] = True
            now[comp == k] = int(np.argmax(gain[k]))
        if not moved.any():
            break
    return now


# ---------------------------------------------------------------- the net of corners

class Net:
    """Corners and the edges between them, each edge knowing the face on its left and right. All
    clean-up is done here, so that neighbours always share their corners. Face 0 is no roof."""

    def __init__(self, polys, face, planes, soft):
        """`face` gives each piece's face number, `planes` each face's plane (None for 0)."""
        self.at, self.edges, self.near, self.of, self.journal = [], {}, {}, {}, []
        self.planes = planes
        self.soft = soft  # whether trees hide the roof's edge at a point, so that it may be drawn straighter
        names = {}
        for p, f in zip(polys, face):
            if not f:
                continue
            p = shapely.orient_polygons(p)
            for ring in (p.exterior, *p.interiors):
                c = [tuple(q) for q in np.round(np.asarray(ring.coords), 4).tolist()]
                for q in c:
                    if q not in names:
                        names[q] = len(self.at)
                        self.at.append(np.array(q))
                for a, b in zip(c, c[1:]):
                    self.put(names[a], names[b], int(f), 0)

    def lay(self, key, value):
        """Set or remove (None) an edge, noting what was there so that it can be undone."""
        old = self.edges.pop(key, None)
        self.journal.append((key, old))
        if old:
            for f in old:
                self.of[f].discard(key)
            self.near[key[0]].discard(key[1])
            self.near[key[1]].discard(key[0])
        if value:
            self.edges[key] = value
            for f in value:
                self.of.setdefault(f, set()).add(key)
            self.near.setdefault(key[0], set()).add(key[1])
            self.near.setdefault(key[1], set()).add(key[0])

    def undo(self):
        for key, old in list(reversed(self.journal)):
            self.lay(key, old)
        self.journal.clear()

    def put(self, a, b, left, right):
        """Lay an edge. Two on the same corners cancel the face they have between them."""
        if a == b:
            return
        if a > b:
            a, b, left, right = b, a, right, left
        old = self.edges.get((a, b))
        if old:
            lefts, rights = [old[0], left], [old[1], right]
            for f in list(lefts):
                if f in rights:
                    lefts.remove(f)
                    rights.remove(f)
            left, right = ([f for f in lefts if f] or [0])[0], ([f for f in rights if f] or [0])[0]
        self.lay((a, b), (left, right) if left != right else None)

    def sides(self, a, b):
        """Faces left and right of the way from a to b."""
        return self.edges[(a, b)] if a < b else self.edges[(b, a)][::-1]

    def around(self, n):
        out = set()
        for m in self.near.get(n, ()):
            out.update(self.sides(n, m))
        out.discard(0)
        return out

    def rings(self, f):
        """The rings of one face as lists of corners, the face on the left."""
        step = {}
        for a, b in sorted(self.of.get(f, ())):
            if self.edges[(a, b)][0] == f:
                step.setdefault(a, []).append(b)
            else:
                step.setdefault(b, []).append(a)
        out = []
        while step:
            start = next(iter(step))
            path, here, back = [start], start, None
            while True:
                ways = step[here]
                nxt = ways[0]
                if len(ways) > 1 and back is not None:  # a face that touches itself: keep hard left
                    d0 = self.at[back] - self.at[here]

                    def swing(m):
                        d = self.at[m] - self.at[here]
                        return (math.atan2(d0[1], d0[0]) - math.atan2(d[1], d[0])) % (2 * math.pi) or 9

                    nxt = min(ways, key=swing)
                ways.remove(nxt)
                if not ways:
                    del step[here]
                back, here = here, nxt
                if here == start:
                    break
                if here not in step:
                    return None
                path.append(here)
            out.append(path)
        return out

    def polygon(self, f, rings=None):
        rings = rings if rings is not None else self.rings(f)
        if not rings or min(map(len, rings)) < 3:
            return None
        parts = [Polygon([self.at[n] for n in r]) for r in rings]
        if len(parts) == 1:
            return parts[0]
        shells = [p for p in parts if shapely.is_ccw(p.exterior)]
        if len(shells) != 1:
            return None
        return Polygon(shells[0].exterior, [p.exterior for p in parts if p is not shells[0]])

    def sound(self, faces):
        for f in faces:
            if not self.of.get(f):
                continue
            p = self.polygon(f)
            if p is None or not p.is_valid or not shapely.is_ccw(p.exterior):
                return False
        return True

    def level(self, f, q):
        return off(self.planes[f], *q) if f else -9.0

    def drop(self, a, b):
        """Whether an edge is a step (or the roof's rim) rather than a fold."""
        l, r = self.sides(a, b)
        m = (self.at[a] + self.at[b]) / 2
        return abs(self.level(l, m) - self.level(r, m)) > 0.15

    def merge(self, a, b, at):
        """Draw corner a into corner b, both moving to `at`. Undone if a face would break."""
        self.journal.clear()
        faces = self.around(a) | self.around(b)
        was = self.at[a], self.at[b]
        mine = [(m, self.sides(a, m)) for m in self.near[a]]
        for m, _ in mine:
            self.lay((min(a, m), max(a, m)), None)
        for m, (l, r) in mine:
            self.put(b, m, l, r)
        self.at[a] = self.at[b] = np.asarray(at, float)
        if self.sound(faces):
            return True
        self.undo()
        self.at[a], self.at[b] = was
        return False

    def smooth(self, n):
        """Take out a corner with two edges, joining its neighbours."""
        a, b = self.near[n]
        if (min(a, b), max(a, b)) in self.edges:
            return False
        l, r = self.sides(a, n)
        self.journal.clear()
        self.lay((min(a, n), max(a, n)), None)
        self.lay((min(b, n), max(b, n)), None)
        self.put(a, b, l, r)
        if self.sound({l, r} - {0}):
            return True
        self.undo()
        return False

    def bend(self, n, loose):
        """How far a corner with two edges stands off the line between its neighbours, in metres,
        or if `loose` as a share of what may be straightened: 0.12 m for an eave or a step, more
        for the fold of two faces that hardly differ in slope."""
        m = self.near.get(n, ())
        if len(m) != 2:
            return None
        a, b = m
        faces = self.sides(a, n)
        if faces != self.sides(n, b):
            return None
        d, q = self.at[b] - self.at[a], self.at[n] - self.at[a]
        s = math.hypot(*d)
        r = abs(d[0] * q[1] - d[1] * q[0]) / s if s > 1e-6 else math.hypot(*q)
        if not loose:
            return r / 0.02
        if self.drop(a, n) or self.drop(n, b):
            return r / (0.5 if 0 in faces and self.soft(self.at[n]) else 0.12)
        l, g = (self.planes[f] for f in faces)
        return r / min(0.45, max(0.12, 0.08 / max(math.hypot(l[0] - g[0], l[1] - g[1]), 1e-3)))

    def straighten(self, loose):
        """Take out corners that hardly bend, the straightest first."""
        heap = [(r, n) for n in list(self.near) if (r := self.bend(n, loose)) is not None and r < 1]
        heapq.heapify(heap)
        while heap:
            r, n = heapq.heappop(heap)
            if self.bend(n, loose) != r:
                continue
            a, b = self.near[n]
            if self.smooth(n):
                for m in (a, b):
                    if (q := self.bend(m, loose)) is not None and q < 1:
                        heapq.heappush(heap, (q, m))

    def meeting(self, a, b):
        """Where two corners should become one: the point nearest every line that runs into them,
        steps and eaves counting for far more than folds."""
        mid = (self.at[a] + self.at[b]) / 2
        M, v = np.eye(2) * 0.05, mid * 0.05
        for n, o in ((a, b), (b, a)):
            for m in self.near[n]:
                d = self.at[m] - self.at[n]
                s = math.hypot(*d)
                if m == o or s < 0.25:
                    continue
                k = np.array([-d[1], d[0]]) / s
                w = 25.0 if self.drop(n, m) else 1.0
                M += w * np.outer(k, k)
                v += w * k * (k @ self.at[n])
        at = np.linalg.solve(M, v)
        reach = math.hypot(*(self.at[a] - self.at[b]))
        return at if math.hypot(*(at - mid)) < 1.5 * reach + 0.05 else mid

    def size(self, key):
        return math.hypot(*(self.at[key[0]] - self.at[key[1]]))

    def strain(self, a, b, at):
        """How much making one corner of two bends what runs into them. Under 1 nobody would see
        it: a step or an eave out by less than 0.2 m, a fold by less than 0.16 m of height."""
        d = self.at[b] - self.at[a]
        cut = abs((at - self.at[a]) @ [-d[1], d[0]]) / max(math.hypot(*d), 1e-9)
        runs = [self.at[m] - self.at[n] for n, o in ((a, b), (b, a)) for m in self.near[n] if m != o]
        square = len(runs) == 2 and min(map(np.linalg.norm, runs)) > 1 and abs(runs[0] @ runs[1]) < 0.2 * np.linalg.norm(runs[0]) * np.linalg.norm(runs[1])
        worst = cut / (0.8 if square else 0.45)
        for n, o in ((a, b), (b, a)):
            for m in self.near[n]:
                d = self.at[m] - self.at[n]
                s = math.hypot(*d)
                if m == o or s < 0.05:
                    continue
                q = at - self.at[n]
                r = abs(q[0] * d[1] - q[1] * d[0]) / s
                if self.drop(n, m):
                    worst = max(worst, r / (0.45 if 0 in self.sides(n, m) and self.soft(at) else 0.2))
                else:
                    l, g = (self.planes[f] for f in self.sides(n, m))
                    worst = max(worst, r / 0.45, r * math.hypot(l[0] - g[0], l[1] - g[1]) / 0.16)
        return worst

    def close(self, short, long):
        """Close up edges too short to matter, then longer ones where nothing visible changes."""
        for reach, strict in ((short, False), (long, True)):
            heap = [(s, k) for k in self.edges if (s := self.size(k)) < reach]
            heapq.heapify(heap)
            while heap:
                s, k = heapq.heappop(heap)
                if k not in self.edges or self.size(k) != s:
                    continue
                a, b = k
                at = self.meeting(a, b)
                if strict and self.strain(a, b, at) > 1:
                    continue
                if self.merge(a, b, at):
                    for m in self.near.get(b, ()):
                        q = (min(b, m), max(b, m))
                        if (s := self.size(q)) < reach:
                            heapq.heappush(heap, (s, q))

    def tidy(self, short=0.3, long=1.6):
        self.straighten(False)
        self.close(short, long)
        self.straighten(True)
        self.close(short, long)

    def heights(self, rough=None):
        """The height of every face at each of its corners. Faces that all but meet there are
        given one height; a true step keeps two. A face that is really curved (`rough` is how far
        its returns stray) is allowed to bend further to meet its neighbour."""
        slack = {f: 0.17 + min(0.17, 6 * max(0.0, r - 0.025)) for f, r in (rough or {}).items()}
        out = {}
        for n, m in self.near.items():
            if not m:
                continue
            some = sorted((self.level(f, self.at[n]), f) for f in self.around(n))
            runs = [[some[0]]]
            for h, f in some[1:]:
                gap = max(slack.get(f, 0.17), slack.get(runs[-1][-1][1], 0.17))
                if h - runs[-1][-1][0] < gap and h - runs[-1][0][0] < 2 * gap:
                    runs[-1].append((h, f))
                else:
                    runs.append([(h, f)])
            for run in runs:
                h = sum(q for q, _ in run) / len(run)
                for _, f in run:
                    out[(n, f)] = h
        return out


# ---------------------------------------------------------------- one roof, or a row of them

def far(mask):
    """Distance in metres of every cell from the nearest cell of a mask."""
    if not mask.any():
        return np.full(mask.shape, 1e3)
    return nd.distance_transform_edt(~mask) * CELL


def owners(grid, group, others):
    """Which building each cell is nearest to: 1 up for the group's, 0 for a neighbour's, and how
    far it lies from the group's own outlines."""
    cu, cv = grid.centres()
    away = []
    for b in group + others:
        s = b['shape']
        m = shapely.contains_xy(s, cu.ravel() + grid.x0, cv.ravel() + grid.z0).reshape(cu.shape)
        away.append(far(m) if m.any() else shapely.distance(s, shapely.points(cu + grid.x0, cv + grid.z0)))
    away = np.array(away)
    who = np.argmin(away, axis=0) + 1
    who[who > len(group)] = 0
    away = away[: len(group)].min(axis=0)
    return who, away, far(away > 0)


def overhang(roof, bare, away, inner):
    """How far the roof's edge stands out from the mapped outline, where bare ground shows it."""
    rim = roof & nd.binary_dilation(bare & ~roof) & (away < 2) & (inner < 2)
    return float(np.clip(np.median((away - inner)[rim]), -0.5, 1.2)) if rim.sum() > 12 else 0.4


def gather(group, others, reach=9.0):
    """The returns round a group, which of them are its roof, and the ground they stand on."""
    box = np.array([b['box'] for b in group])
    x0, z0, x1, z1 = box[:, 0].min() - reach, box[:, 1].min() - reach, box[:, 2].max() + reach, box[:, 3].max() + reach
    p = cloud.load(x0, z0, x1, z1)
    grid = Grid(x0, z0, x1, z1)
    who, away, inner = owners(grid, group, others)
    s = Shell()
    s.net, s.cages = None, []
    s.grid, s.who, s.away, s.inner = grid, who, away, inner
    s.u, s.v = p['x'].astype(float) - grid.x0, p['z'].astype(float) - grid.z0
    j, i = grid.cell(p['x'].astype(float), p['z'].astype(float))
    s.j, s.i = j.clip(0, grid.nz - 1), i.clip(0, grid.nx - 1)
    s.ground = ground_of(p, (away[s.j, s.i] > 0.5) & (away[s.j, s.i] < 4), group[0]['record'])
    s.y, s.c, s.solid = p['y'].astype(float) - s.ground, p['c'], p['of'] == 1
    return s


class Shell:
    """The returns of one roof, or of a row of them, in the grid's own frame."""


def unlabelled(s, high):
    """Roof that the survey left unclassed, which happens to steep tile and to metal: returns that
    make a smooth sheet at least 3 square metres across, over or against a mapped outline."""
    grid = s.grid
    k = np.flatnonzero((s.c == 1) & (s.y > LOW) & (s.away[s.j, s.i] < 2.5) & (s.who[s.j, s.i] > 0))
    out = np.zeros(len(s.y), bool)
    if len(k) < 60:
        return out
    j, i, u, v, y = s.j[k], s.i[k], s.u[k], s.v[k], s.y[k]
    plane, rms = normals(grid, j, i, u, v, y)
    enough = nd.uniform_filter(grid.sums(j, i, np.ones(len(k))), 5, mode='constant') / CELL**2 > 12
    parts, _ = nd.label((rms < 0.05) & enough & (np.hypot(plane[..., 0], plane[..., 1]) < 1.8))
    on = np.bincount(parts.ravel()) * CELL**2
    over = np.bincount(parts.ravel(), (s.away.ravel() < 0.4)) * CELL**2
    beside = nd.binary_dilation(grid.sums(s.j[high], s.i[high], np.ones(high.sum())) > 0, iterations=2)
    good = (on > 3) & (over > 0.5 * on) | (on > 3) & (np.bincount(parts.ravel(), beside.ravel()) > 6) & (over > 0.2 * on)
    good[0] = False
    r = np.abs(y - (plane[j, i, 0] * u + plane[j, i, 1] * v + plane[j, i, 2]))
    out[k[good[parts[j, i]] & (r < 0.12)]] = True
    return out


def beneath(s, planes, label, where, density):
    """Returns that got through a tree to a roof already found beside it: unclassed ones that lie
    on its plane, close together, next to where it is seen."""
    grid = s.grid
    out = np.zeros(len(s.y), bool)
    k = np.flatnonzero((s.c == 1) & (s.y > LOW) & where[s.j, s.i] & (label[s.j, s.i] == 0))
    if len(k) < 5:
        return out
    for n, p in enumerate(planes, 1):
        on = k[np.abs(s.y[k] - off(p, s.u[k], s.v[k])) < 0.07]
        if len(on) < 4:
            continue
        thick = nd.uniform_filter(grid.sums(s.j[on], s.i[on], np.ones(len(on))), 5, mode='constant') / CELL**2 > 0.22 * density
        here = label == n
        spread_ = nd.binary_dilation(here, np.ones((3, 3)), iterations=24, mask=here | (thick & (label == 0)))
        new = spread_ & ~here
        label[new] = n
        out[on[new[s.j[on], s.i[on]]]] = True
    return out


def screens(s, planes, label, height):
    """Pool cages and other open frames: planes that let a good part of the returns through to the
    ground. Returns them as (ring in the grid's frame, height), and the cells they cover."""
    grid = s.grid
    under, every = grid.sums(s.j, s.i, (s.y < LOW - 0.6) * 1.0), grid.sums(s.j, s.i, np.ones(len(s.y)))
    out, cells = [], np.zeros(label.shape, bool)
    for k in range(1, len(planes) + 1):
        here = label == k
        core = nd.binary_erosion(here, iterations=2)  # the ground beside a porch is seen under its edge
        area = here.sum() * CELL**2
        if area < 5 or core.sum() < 8:
            continue
        open_, share = (under[core] > 0).mean(), under[core].sum() / max(every[core].sum(), 1)
        if (open_ > 0.42 and share > 0.28 and area > 8) or (open_ > 0.75 and share > 0.35):
            cells |= nd.binary_dilation(here)
    cells &= ~np.isin(label, [k for k in range(1, len(planes) + 1) if not cells[label == k].mean() > 0.9])
    parts, n = nd.label(nd.binary_closing(cells, iterations=2))
    for k in range(1, n + 1):
        here = parts == k
        if here.sum() * CELL**2 < 4:
            continue
        jj, ii = np.nonzero(here)
        ring = np.array(shapely.MultiPoint(np.column_stack([ii + 0.5, jj + 0.5]) * CELL).minimum_rotated_rectangle.exterior.coords)[:-1]
        path = max((c for c in chains(here.astype(int))), key=lambda c: len(c[1]))[1]
        if here.sum() * CELL**2 < 0.8 * Polygon(ring).area:
            q, cut = pieces(path, 0.5)
            ring = q[[a for a, _ in cut]]
        out.append((ring, float(np.nanmedian(height[here])), s.who[here]))
    return out, cells


def model(group, others, debug=None):
    s = gather(group, others)
    grid, who, away, inner = s.grid, s.who, s.away, s.inner
    high = (s.c == 6) & (s.y > LOW)
    high |= unlabelled(s, high)
    # what the roof covers: its own cells, and any roof that runs on from them past the outline
    solid = nd.binary_closing(grid.sums(s.j[high], s.i[high], np.ones(high.sum())) > 0, np.ones((3, 3)))
    mine = solid & (who > 0)
    parts, _ = nd.label(mine)
    roots = np.unique(parts[(away < 0.3) & mine])
    roots = roots[(roots > 0) & (nd.sum_labels(away < 0.3, parts, roots) * CELL**2 > 1.0)]
    roof = np.isin(parts, roots)
    # past the outline a narrow strip is a branch or a fence, not roof
    for wide, beyond in ((2, 0.0), (3, 0.9), (5, 2.5)):
        yy, xx = np.mgrid[-wide : wide + 1, -wide : wide + 1]
        body = nd.binary_opening(roof, yy**2 + xx**2 <= wide**2 + 1)
        roof &= nd.binary_dilation(body, iterations=2) | (away <= beyond)
    if roof.sum() * CELL**2 < 4:
        return s
    k = high & roof[s.j, s.i]
    top = np.full(roof.shape, -9.0)
    np.maximum.at(top, (s.j[k], s.i[k]), s.y[k])
    k[k] = s.y[k] > top[s.j[k], s.i[k]] - 0.3  # the wall below an edge is not roof
    u, v, y, j, i = s.u[k], s.v[k], s.y[k], s.j[k], s.i[k]
    count = grid.sums(j, i, np.ones(len(y)))
    height = np.where(count > 0, grid.sums(j, i, y) / np.maximum(count, 1), np.nan)
    density = len(y) / (roof.sum() * CELL**2)
    planes, label = regions(grid, j, i, u, v, y, height, count > 0)
    if not planes:
        return s
    planes, label = join(planes, label, u, v, y, j, i)
    more = beneath(s, planes, label, roof | (away < 1.2) & (who > 0), density)
    if more.any():
        k = np.flatnonzero(more)
        u, v, y, j, i = (np.concatenate([a, b[k]]) for a, b in ((u, s.u), (v, s.v), (y, s.y), (j, s.j), (i, s.i)))
        roof |= nd.binary_closing(grid.sums(s.j[k], s.i[k], np.ones(len(k))) > 0, np.ones((3, 3)))
        count = grid.sums(j, i, np.ones(len(y)))
        height = np.where(count > 0, grid.sums(j, i, y) / np.maximum(count, 1), np.nan)
    s.cages, open_ = screens(s, planes, label, height)
    if open_.any():
        roof &= ~open_
        k = roof[j, i]
        u, v, y, j, i = u[k], v[k], y[k], j[k], i[k]
        height[open_] = np.nan
        planes, label = renumber(planes, np.where(roof, label, 0))
        if not planes:
            return s
    low = s.y < LOW
    bare = grid.sums(s.j[low], s.i[low], np.ones(low.sum())) > 0
    lip = overhang(roof, bare, away, inner)
    vague = ~roof & ~bare
    under = vague & (away - inner <= lip)
    filled = spread(grid, label, planes, height, roof, under & ~solid)
    for _ in range(2):
        before = filled.copy()
        filled = crumbs(even(grid, dissolve(grid, filled, planes, height), planes, height))
        if (filled != before).sum() < 20:
            break
        lab = filled[j, i]
        for q in np.unique(filled[filled != before]):
            if q and (lab == q).sum() > 20:
                planes[q - 1] = fit(u[lab == q], v[lab == q], y[lab == q], start=planes[q - 1])
    filled, boxy = level_boxes(grid, filled, planes)
    k = ~boxy[j, i]
    u, v, y, j, i = u[k], v[k], y[k], j[k], i[k]
    ring = []
    for b in group:
        d = np.diff(np.vstack([b['ring'], b['ring'][:1]]), axis=0)
        ring += [(math.degrees(math.atan2(e[1], e[0])), math.hypot(*e) * 0.5) for e in d if math.hypot(*e) > 1]
    clear = bare & ~roof
    out = low & clear[s.j, s.i]
    found, ax = lines(filled, planes, ring, (np.column_stack([u, v]), filled[j, i]), np.column_stack([s.u[out], s.v[out]]))
    found = tidy(found + mapped(group, grid, lip, vague) + party(who, roof, ax))
    polys, sides = mesh(found)
    span = []
    for q in range(1, len(planes) + 1):
        jj, ii = np.nonzero(filled == q)
        span.append((ii.min() * CELL - 1, jj.min() * CELL - 1, ii.max() * CELL + 1.25, jj.max() * CELL + 1.25) if len(jj) else (9e9,) * 4)
    cu, cv = grid.centres()

    def cells(m):
        return np.column_stack([cu[m], cv[m]])

    now = choose(polys, sides, planes, np.column_stack([u, v]), y, away[j, i] == 0, cells(clear), cells(under), cells(vague & ~under), density, span, found, ax)
    # pieces of one plane and one building that touch are one face
    mid = np.array([p.representative_point().coords[0] for p in polys])
    near = who[(mid[:, 1] / CELL).astype(int).clip(0, grid.nz - 1), (mid[:, 0] / CELL).astype(int).clip(0, grid.nx - 1)]
    now[near == 0] = 0
    now[scraps(polys, sides, now, away, grid)] = 0
    a = np.array([w for w in sides.values() if len(w) == 2 and now[w[0]] and now[w[0]] == now[w[1]] and near[w[0]] == near[w[1]]]).reshape(-1, 2)
    _, comp = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (len(polys), len(polys))), directed=False)
    names = {}
    face = np.array([names.setdefault((c, l, o), len(names) + 1) if l else 0 for c, l, o in zip(comp, now, near)])
    leaf = (s.c == 1) & (s.y > LOW)
    leafy = nd.binary_dilation(nd.uniform_filter((grid.sums(s.j[leaf], s.i[leaf], np.ones(leaf.sum())) > 0) * ~roof * 1.0, 3) > 0.3, iterations=2)

    def soft(q):
        return leafy[min(max(int(q[1] / CELL), 0), grid.nz - 1), min(max(int(q[0] / CELL), 0), grid.nx - 1)]

    net = Net(polys, face, {f: planes[l - 1] for (_, l, _), f in names.items()}, soft)
    net.owner = {f: int(o) - 1 for (_, _, o), f in names.items()}
    net.tidy()
    s.net, s.density, s.ax, s.roof, s.kept = net, density, ax, roof, (u, v, y)
    if debug is not None:
        debug.update(shell=s, filled=filled, lines=found, polys=polys, planes=planes, now=now)
    return s


def scraps(polys, sides, now, away, grid):
    """Small bits that stick out well past the outline: a clipped hedge or a branch at roof height."""
    mid = np.array([p.representative_point().coords[0] for p in polys])
    out = away[(mid[:, 1] / CELL).astype(int).clip(0, grid.nz - 1), (mid[:, 0] / CELL).astype(int).clip(0, grid.nx - 1)] > 1.2
    out &= now > 0
    a = np.array([w for w in sides.values() if len(w) == 2 and out[w[0]] and out[w[1]]]).reshape(-1, 2)
    _, comp = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (len(polys), len(polys))), directed=False)
    size = np.bincount(comp, [p.area for p in polys])
    return out & (size[comp] < 5)


def mapped(group, grid, lip, vague):
    """The outline's own sides, stood out by the overhang, where trees hide the roof's edge."""
    out = []
    for b in group:
        p = b['shape'].buffer(lip, join_style='mitre')
        for part in getattr(p, 'geoms', [p]):
            q = np.asarray(part.simplify(0.15).exterior.coords) - [grid.x0, grid.z0]
            for a, c in zip(q[:-1], q[1:]):
                n = math.hypot(*(c - a))
                if n < 0.6:
                    continue
                t = a + np.linspace(0, 1, max(3, int(n / CELL)))[:, None] * (c - a)
                j, i = (t[:, 1] / CELL).astype(int).clip(0, grid.nz - 1), (t[:, 0] / CELL).astype(int).clip(0, grid.nx - 1)
                if vague[j, i].mean() > 0.25:
                    out.append(Line((a + c) / 2, c - a, -n / 2, n / 2, 'edge', 0.3))
    return out


def party(who, roof, ax):
    """Lines midway between the outlines of buildings that share a roof."""
    if who.max() < 2:
        return []
    out = []
    for (a, b), path in chains(np.where(nd.binary_dilation(roof, iterations=3), who, 0)):
        if not a:
            continue
        q, cut = pieces(path, 0.4)
        for k, l in cut:
            r = q[k : l + 1]
            n = math.hypot(*(r[-1] - r[0]))
            if n < 1:
                continue
            m, d = through(r)
            ang = math.degrees(math.atan2(d[1], d[0]))
            turn = turn90(ang - min(ax, key=lambda x: abs(turn90(ang - x))))
            if abs(turn) < 8:
                ang -= turn
            d = np.array([math.cos(math.radians(ang)), math.sin(math.radians(ang))])
            t = (r - m) @ d
            out.append(Line(m, d, t.min() - 0.5, t.max() + 0.5, 'edge', n))
    return out


# ---------------------------------------------------------------- what stands on a roof

def parapets(net, heights, s):
    """The raised rim of each flat deck, cut out of it as faces of its own. Returns the faces as
    (owner, polygon with holes, plane or height by corner, kind)."""
    u, v, y = s.kept
    out = []
    for f in [f for f, e in net.of.items() if f and e]:
        rings = net.rings(f)
        poly = net.polygon(f, rings)
        plane = net.planes[f]
        if poly is None or poly.area < 0.05:
            continue
        rows = [[heights[(n, f)] for n in r] for r in rings]
        whole = (net.owner[f], poly, dict(zip((tuple(net.at[n]) for r in rings for n in r), (h for r in rows for h in r))), plane, None)
        if math.hypot(plane[0], plane[1]) > 0.08 or poly.area < 5:
            out.append(whole)
            continue
        x0, z0, x1, z1 = poly.bounds
        k = (u > x0) & (u < x1) & (v > z0) & (v < z1)
        pts, rise = np.column_stack([u[k], v[k]]), y[k] - off(plane, u[k], v[k])
        rims = []
        for r in rings:
            for a, b in zip(r, r[1:] + r[:1]):
                p, q = net.at[a], net.at[b]
                n = math.hypot(*(q - p))
                other = net.sides(a, b)[1]
                if n < 0.8 or (other and net.level(other, (p + q) / 2) > net.level(f, (p + q) / 2) - 0.12):
                    continue
                d = (q - p) / n
                t, e = (pts - p) @ d, (pts - p) @ np.array([-d[1], d[0]])
                m = (t > 0.1) & (t < n - 0.1) & (e > -0.15) & (e < 0.7)
                if m.sum() < 5:
                    continue
                bins = np.full(max(1, int((n - 0.2) / 0.5)) + 1, -1.0)
                np.maximum.at(bins, ((t[m] - 0.1) / 0.5).astype(int).clip(0, len(bins) - 1), rise[m])
                bins = bins[:-1] if len(bins) > 1 else bins
                if (bins > 0.12).mean() < 0.6 or np.median(bins[bins > 0.12]) > 2.2:
                    continue
                tall = float(np.median(bins[bins > 0.12]))
                if tall < 0.2:
                    continue
                deep = m & (rise > 0.6 * tall)
                beyond = (t > 0.1) & (t < n - 0.1) & (e > 0.8) & (e < 1.4)
                if beyond.sum() > 5 and np.median(rise[beyond]) > 0.5 * tall:
                    continue
                rims.append((p, q, d, tall, float(np.clip(np.percentile(e[deep], 85) + 0.04, 0.15, 0.5))))
        if not rims:
            out.append(whole)
            continue
        wide = float(np.median([r[4] for r in rims]))
        left, strips = poly, []
        while rims:
            tall = max(rims, key=lambda r: r[3])[3]
            some = [r for r in rims if tall - r[3] < 0.2]
            rims = [r for r in rims if tall - r[3] >= 0.2]
            tall = float(np.average([r[3] for r in some], weights=[math.hypot(*(r[1] - r[0])) for r in some]))
            band = []
            for p, q, d, _, _ in some:
                k = np.array([-d[1], d[0]])
                band.append(Polygon([p - d * wide, q + d * wide, q + d * wide + k * wide, p - d * wide + k * wide]))
            strip = shapely.intersection(left, unary_union(band), grid_size=0.01)
            rest = shapely.difference(left, unary_union(band), grid_size=0.01)
            strip, rest = (max(g.geoms, key=lambda x: x.area) if len(some) == 1 and hasattr(g, 'geoms') and len(g.geoms) else g for g in (strip, rest))
            if rest.is_empty or not isinstance(rest, Polygon):
                continue
            left = rest
            strips.append((strip, tall))
        out.append((net.owner[f], left, whole[2], plane, None))
        for strip, tall in strips:
            for part in getattr(strip, 'geoms', [strip]):
                if isinstance(part, Polygon) and part.area > 0.1:
                    out.append((net.owner[f], part, {}, (plane[0], plane[1], plane[2] + tall), 'parapet'))
    return out


def standing(faces, s):
    """Boxes for what stands on the roof: plant on a deck, chimneys and vents on a slope."""
    grid, out = s.grid, []
    hard = ((s.c == 6) | ((s.c == 1) & s.solid)) & (s.away[s.j, s.i] < 9)
    rims = [f[1] for f in faces if f[4] == 'parapet']
    rim = unary_union(rims).buffer(0.2) if rims else None
    for owner, poly, _, plane, kind in faces:
        if kind or poly.area < 2:
            continue
        x0, z0, x1, z1 = poly.bounds
        k = np.flatnonzero(hard & (s.u > x0) & (s.u < x1) & (s.v > z0) & (s.v < z1))
        rise = s.y[k] - off(plane, s.u[k], s.v[k])
        flat = math.hypot(plane[0], plane[1]) < 0.1
        m = (rise > 0.25) & (rise < 4.5)
        k, rise = k[m], rise[m]
        inside = shapely.contains_xy(poly.buffer(-0.2), s.u[k], s.v[k])
        if rim is not None:
            inside &= ~shapely.contains_xy(rim, s.u[k], s.v[k])
        k, rise = k[inside], rise[inside]
        if len(k) < 5:
            continue
        seen = nd.binary_closing(np.pad(grid.sums(s.j[k], s.i[k], np.ones(len(k))) > 0, 1), np.ones((2, 2)))[1:-1, 1:-1]
        parts, n = nd.label(seen, np.ones((3, 3)))
        lab = parts[s.j[k], s.i[k]]
        close = np.flatnonzero((s.u > x0 - 1.2) & (s.u < x1 + 1.2) & (s.v > z0 - 1.2) & (s.v < z1 + 1.2))
        close = close[np.argsort(s.u[close])]
        for c in np.flatnonzero(np.bincount(lab, minlength=n + 1) >= 5):
            if c == 0:
                continue
            w = lab == c
            q, h = np.column_stack([s.u[k][w], s.v[k][w]]), rise[w]
            # leaves let light through and are ragged on top; a box is solid
            by = close[slice(*np.searchsorted(s.u[close], [q[:, 0].min() - 1.2, q[:, 0].max() + 1.2]))]
            around = parts[s.j[by], s.i[by]] == c
            if (s.solid[by] & around).sum() < 0.72 * around.sum():
                continue
            # what rises all round it is a tree that touches the roof, not a box on it
            m, r = q.mean(axis=0), np.hypot(*(q - q.mean(axis=0)).T).max()
            d = np.hypot(s.u[by] - m[0], s.v[by] - m[1])
            beside = by[(d > r + 0.1) & (d < r + 1.0) & ~around]
            if (s.y[beside] > off(plane, s.u[beside], s.v[beside]) + 0.3).mean() > 0.12:
                continue
            box = min((boxed(q, a) for a in s.ax), key=lambda b: b[2] * b[3])
            free = min((boxed(q, a) for a in range(0, 90, 5)), key=lambda b: b[2] * b[3])
            if free[2] * free[3] < 0.7 * box[2] * box[3]:
                box = free
            mid, turn, long, wide = box
            area = long * wide
            fill = (parts == c).sum() * CELL**2 / max(area, 0.01)
            tall = float(np.percentile(h, 85))
            if area > 60 or (area > 2 and fill < 0.6) or (np.std(h[h > 0.6 * tall]) > 0.3 and (s.c[k][w] == 1).mean() > 0.5):
                continue
            base = off(plane, *mid)
            if flat:
                kind_ = 'vent' if area < 0.35 else 'hatch' if tall < 0.45 and area < 2.5 else 'plant'
            else:
                kind_ = 'chimney' if tall > 0.45 and area > 0.2 and area < 8 else 'vent' if area < 0.6 else 'other'
            out.append((owner, mid, long, wide, turn, base, base + tall, kind_))
    return out


def boxed(q, a):
    """The box round some points with its sides at `a` degrees: middle, angle, long, wide."""
    c, n = math.cos(math.radians(a)), math.sin(math.radians(a))
    p, r = q @ [c, n], q @ [-n, c]
    (p0, p1), (r0, r1) = np.percentile(p, [3, 97]) + [-0.05, 0.05], np.percentile(r, [3, 97]) + [-0.05, 0.05]
    p_, r_ = (p0 + p1) / 2, (r0 + r1) / 2
    mid = np.array([p_ * c - r_ * n, p_ * n + r_ * c])
    return (mid, a, p1 - p0, r1 - r0) if p1 - p0 >= r1 - r0 else (mid, a + 90, r1 - r0, p1 - p0)


# ---------------------------------------------------------------- the record

def roughness(s):
    """How far the returns on each face stray from its plane, in the middle of them."""
    u, v, y = s.kept
    out = {}
    for f in [f for f, e in s.net.of.items() if f and e]:
        p = s.net.polygon(f)
        if p is None:
            continue
        x0, z0, x1, z1 = p.bounds
        k = np.flatnonzero((u > x0) & (u < x1) & (v > z0) & (v < z1))
        k = k[shapely.contains_xy(p, u[k], v[k])]
        r = np.abs(y[k] - off(s.net.planes[f], u[k], v[k]))
        r = r[r < 0.3]
        out[f] = 1.48 * float(np.median(r)) if len(r) > 8 else 0.02
    return out


def triangles(poly, high):
    """A face cut into triangles with a height at each corner."""
    out = []
    for t in shapely.constrained_delaunay_triangles(poly).geoms:
        c = np.asarray(t.exterior.coords)[:3]
        out.append(np.column_stack([c, [high(q) for q in c]]))
    return out


def lift(corners, plane):
    """The height of a face at a point: its agreed height at a shared corner, else its plane."""
    if not corners:
        return lambda q: off(plane, *q)
    keys = np.array(list(corners))
    values = np.array(list(corners.values()))

    def high(q):
        d = np.abs(keys - np.asarray(q)).sum(axis=1)
        k = int(np.argmin(d))
        return float(values[k]) if d[k] < 0.02 else off(plane, *q)

    return high


def rounded(poly, origin):
    """A face with its corners where the file will put them, to the centimetre. Where that makes
    two corners one, the face is parted there."""
    rings = [C.metres(C.lonlat(np.asarray(r.coords)[:-1] + origin)) - origin for r in (poly.exterior, *poly.interiors)]
    rings = [r[(r != np.roll(r, 1, axis=0)).any(axis=1)] for r in rings]
    if len(rings[0]) < 3:
        return []
    out = Polygon(rings[0], [r for r in rings[1:] if len(r) > 2])
    if out.is_valid:
        return [out]
    out = shapely.make_valid(out)
    return [q for q in getattr(out, 'geoms', [out]) if isinstance(q, Polygon) and q.area > 0.05]


def bearing(east, north):
    return round(math.degrees(math.atan2(east, north)) % 360)


def describe(group, s):
    """The records of a group, keyed by building id."""
    heights = s.net.heights(roughness(s))
    faces = parapets(s.net, heights, s)
    units = standing(faces, s)
    u, v, y = s.kept
    out = {}
    origin = np.array([s.grid.x0, s.grid.z0])
    got = nd.binary_dilation(s.grid.sums((v / CELL).astype(int), (u / CELL).astype(int), np.ones(len(u))) > 0, iterations=2)
    for n, b in enumerate(group):
        mine = [(part, *f[2:]) for f in faces if f[0] == n for part in rounded(f[1], origin)]
        if not mine:
            continue
        near = s.who[(v / CELL).astype(int).clip(0, s.grid.nz - 1), (u / CELL).astype(int).clip(0, s.grid.nx - 1)] == n + 1
        pts, tall = np.column_stack([u, v])[near], y[near]
        gap = np.full(len(pts), 9.0)
        rows, top, known = [], [], []
        for poly, corners, plane, kind in mine:
            high = lift(corners, plane)
            for t in triangles(poly, high):
                p = fit(t[:, 0], t[:, 1], t[:, 2], 1, None) if len(t) > 6 else np.linalg.lstsq(np.column_stack([t[:, :2], np.ones(3)]), t[:, 2], rcond=None)[0]
                x0, z0, x1, z1 = t[:, 0].min(), t[:, 1].min(), t[:, 0].max(), t[:, 1].max()
                k = np.flatnonzero((pts[:, 0] >= x0) & (pts[:, 0] <= x1) & (pts[:, 1] >= z0) & (pts[:, 1] <= z1))
                k = k[shapely.contains_xy(Polygon(t[:, :2]), pts[k, 0], pts[k, 1])]
                gap[k] = np.minimum(gap[k], np.abs(tall[k] - off(p, pts[k, 0], pts[k, 1])))
            rings = []
            for r in (poly.exterior, *poly.interiors):
                c = np.asarray(r.coords)[:-1]
                # in this frame z runs south, so a ring that is clockwise here is counter-clockwise from above
                if shapely.is_ccw(r) == (r is poly.exterior or r.equals(poly.exterior)):
                    c = c[::-1]
                rings.append({'ring': C.lonlat(c + origin), 'h': [round(high(q), 2) for q in c]})
            steep = math.hypot(plane[0], plane[1])
            row = {'ring': rings[0]['ring'], 'h': rings[0]['h']}
            if len(rings) > 1:
                row['holes'] = rings[1:]
            row['slope'] = round(math.degrees(math.atan(steep)), 1)
            if steep > 0.02:
                row['facing'] = bearing(-plane[0], plane[1])
            row['area'] = round(poly.area * math.sqrt(1 + steep**2), 1)
            if kind:
                row['kind'] = kind
            elif poly.area > 0.5:
                seen = got & s.grid.inside(poly)
                share_ = seen.sum() * CELL**2 / poly.area
                known.append((poly.area, share_))
                if share_ < 0.5:
                    row['confidence'] = 'estimated'  # trees hide most of it: its shape comes from its neighbors
            top.append(max(rings[0]['h']))
            rows.append(row)
        rows.sort(key=lambda r: -r['area'])
        boxes = [w for w in units if w[0] == n]
        if boxes:
            hidden = np.zeros(len(pts), bool)
            for _, mid, long, wide, turn, _, _, _ in boxes:
                a = math.radians(turn)
                q = pts - mid
                hidden |= (np.abs(q @ [math.cos(a), math.sin(a)]) < long / 2 + 0.15) & (np.abs(q @ [-math.sin(a), math.cos(a)]) < wide / 2 + 0.15)
            gap = gap[~hidden]
        cover = float((gap < 0.15).mean()) if len(gap) else 0.0
        rim = []
        for a, c in s.net.edges:
            l, r = s.net.sides(a, c)
            if (l and r) or s.net.owner[l or r] != n:
                continue
            rim.append(((heights[(a, l or r)] + heights[(c, l or r)]) / 2, s.net.size((a, c))))
        rim = np.array(sorted(rim))
        eave = rim[np.searchsorted(np.cumsum(rim[:, 1]), rim[:, 1].sum() / 2), 0]
        out[b['id']] = {
            'ground': round(s.ground, 2),
            'eave': round(float(eave), 1),
            'top': round(float(max(top)), 1),
            'fit': round(float(np.median(gap)), 3),
            'cover': round(cover, 2),
            'source': 'usgs-lidar-2025',
            'date': '2025-01',
            'confidence': 'measured' if cover >= 0.8 and sum(a * min(1, k) for a, k in known) > 0.6 * sum(a for a, _ in known) else 'estimated',
            'faces': rows,
            'stray': round(float(max(top) - np.percentile(tall, 99.8)), 2),
            'roofed': round(float((s.roof & (s.who == n + 1)).sum() * CELL**2), 1),
        }
        if boxes:
            out[b['id']]['units'] = [
                {'at': C.lonlat([mid + origin])[0], 'long': round(long, 1), 'wide': round(wide, 1), 'turn': bearing(math.cos(math.radians(t)), -math.sin(math.radians(t))) % 180, 'base': round(base, 2), 'top': round(up, 2), 'kind': k}
                for _, mid, long, wide, t, base, up, k in boxes
            ]
    return out


# ---------------------------------------------------------------- pictures to check by

def solid_of(record):
    """A record as triangles in scene metres, heights above its ground: (corners, normal, tone)."""
    out = []
    for f in record['faces']:
        rings = [f] + (f.get('holes') or [])
        xy = [C.metres(r['ring']) for r in rings]
        poly = Polygon(xy[0], xy[1:])
        if not poly.is_valid:
            continue
        high = {tuple(np.round(q, 3)): h for r, x in zip(rings, xy) for q, h in zip(x, r['h'])}
        for t in shapely.constrained_delaunay_triangles(poly).geoms:
            c = np.asarray(t.exterior.coords)[:3]
            out.append((np.column_stack([c, [high.get(tuple(np.round(q, 3)), 0) for q in c]]), 'roof'))
        for r, x in zip(rings, xy):
            for a, b, g, h in zip(x, np.roll(x, -1, axis=0), r['h'], np.roll(r['h'], -1)):
                out.append((np.array([[*a, g], [*b, h], [*b, 0]]), 'wall'))
                out.append((np.array([[*a, g], [*b, 0], [*a, 0]]), 'wall'))
    for w in record.get('units') or []:
        m = C.metres([w['at']])[0]
        t = math.radians(w['turn'])
        d, e = np.array([math.sin(t), -math.cos(t)]) * w['long'] / 2, np.array([math.cos(t), math.sin(t)]) * w['wide'] / 2
        c = [m + d + e, m + d - e, m - d - e, m - d + e]
        out += [(np.array([[*c[0], w['top']], [*c[1], w['top']], [*c[2], w['top']]]), 'unit'), (np.array([[*c[0], w['top']], [*c[2], w['top']], [*c[3], w['top']]]), 'unit')]
        for a, b in zip(c, c[1:] + c[:1]):
            out += [(np.array([[*a, w['top']], [*b, w['top']], [*b, w['base']]]), 'unit'), (np.array([[*a, w['top']], [*b, w['base']], [*a, w['base']]]), 'unit')]
    return out


class View:
    """A parallel camera: from `turn` degrees (a compass bearing the camera looks along), tipped
    `tip` degrees down, over a rectangle of the scene."""

    def __init__(self, x0, z0, x1, z1, px, turn=335, tip=40, tall=12):
        t = math.radians(turn)
        self.mid, self.px = np.array([(x0 + x1) / 2, (z0 + z1) / 2]), px
        self.right, self.ahead = np.array([math.cos(t), math.sin(t)]), np.array([math.sin(t), -math.cos(t)])
        self.sin, self.cos = math.sin(math.radians(tip)), math.cos(math.radians(tip))
        c = (np.array([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) - self.mid)
        r, a = c @ self.right, c @ self.ahead
        self.x0, self.y1 = r.min(), a.max() * self.sin + tall * self.cos
        self.w, self.h = int((r.max() - r.min()) * px), int((self.y1 - a.min() * self.sin) * px)
        self.depth = np.full((self.h, self.w), -np.inf)
        self.image = np.full((self.h, self.w, 3), 235, np.uint8)

    def place(self, q):
        """Scene x, z and height to picture x, y and nearness."""
        p = q[:, :2] - self.mid
        r, a = p @ self.right, p @ self.ahead
        return (r - self.x0) * self.px, (self.y1 - a * self.sin - q[:, 2] * self.cos) * self.px, q[:, 2] * self.sin - a * self.cos

    def points(self, q, colour, size=2):
        x, y, d = self.place(q)
        k = np.argsort(d, kind='stable')
        x, y, d, colour = x[k].astype(int), y[k].astype(int), d[k], colour[k]
        for dy in range(size):
            for dx in range(size):
                ok = (x + dx >= 0) & (x + dx < self.w) & (y + dy >= 0) & (y + dy < self.h)
                j, i = y[ok] + dy, x[ok] + dx
                win = d[ok] >= self.depth[j, i] - 0.05
                self.depth[j[win], i[win]] = d[ok][win]
                self.image[j[win], i[win]] = colour[ok][win]

    def triangle(self, t, colour):
        x, y, d = self.place(t)
        i0, i1, j0, j1 = max(int(x.min()), 0), min(int(x.max()) + 2, self.w), max(int(y.min()), 0), min(int(y.max()) + 2, self.h)
        if i1 <= i0 or j1 <= j0:
            return
        area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(area) < 1e-6:
            return
        gx, gy = np.meshgrid(np.arange(i0, i1) + 0.5, np.arange(j0, j1) + 0.5)
        a = ((x[1] - gx) * (y[2] - gy) - (x[2] - gx) * (y[1] - gy)) / area
        b = ((x[2] - gx) * (y[0] - gy) - (x[0] - gx) * (y[2] - gy)) / area
        c = 1 - a - b
        near = a * d[0] + b * d[1] + c * d[2]
        win = (a >= -1e-3) & (b >= -1e-3) & (c >= -1e-3) & (near > self.depth[j0:j1, i0:i1])
        self.depth[j0:j1, i0:i1][win] = near[win]
        self.image[j0:j1, i0:i1][win] = colour


def shade(t, tone):
    n = np.cross(t[1] - t[0], t[2] - t[0])
    n = n / max(np.linalg.norm(n), 1e-9)
    if tone == 'roof' and n[2] < 0:
        n = -n
    light = max(0.0, abs(n @ np.array([-0.5, 0.35, 0.79])) if tone != 'roof' else n @ np.array([-0.5, 0.35, 0.79]))
    return np.clip(np.array({'roof': (214, 150, 118), 'wall': (236, 226, 206), 'unit': (150, 170, 190)}[tone]) * (0.42 + 0.62 * light), 0, 255).astype(np.uint8)


def picture(records, x0, z0, x1, z1, path, px=10, turn=335):
    """Four views of one place: the photograph and the lidar with the faces' edges over them, the
    faces as a visitor would see them, and the returns themselves from the same side."""
    p = cloud.load(x0, z0, x1, z1)
    photo = aerial.load(x0, z0, x1, z1)
    size = (int((x1 - x0) * px), int((z1 - z0) * px))
    here = {k: r for k, r in records.items() if r.get('faces') and any(x0 < q[0] < x1 and z0 < q[1] < z1 for q in C.metres(r['faces'][0]['ring']))}
    grid = Grid(x0, z0, x1, z1)
    j, i = grid.cell(p['x'].astype(float), p['z'].astype(float))
    ok = (p['c'] != 7) & (j < grid.nz) & (i < grid.nx) & (j >= 0) & (i >= 0)
    top = np.full((grid.nz, grid.nx), -99.0)
    np.maximum.at(top, (j[ok], i[ok]), p['y'][ok])
    top[top < -50] = np.nan
    jj, ii = nd.distance_transform_edt(np.isnan(top), return_distances=False, return_indices=True)
    top = top[jj, ii]
    gz, gx = np.gradient(top, CELL)
    relief = np.clip((1 + 0.6 * gx + 0.6 * gz) / np.sqrt(1 + gx**2 + gz**2) * 130 + top * 5, 0, 255).astype(np.uint8)
    plans = [Image.fromarray(photo).resize(size), Image.fromarray(relief).resize((int(grid.nx * CELL * px), int(grid.nz * CELL * px)), Image.BILINEAR).crop((0, 0, *size)).convert('RGB')]
    for im in plans:
        d = ImageDraw.Draw(im)
        for r in here.values():
            for f in r['faces']:
                for q in [f] + (f.get('holes') or []):
                    c = [tuple((e - [x0, z0]) * px) for e in C.metres(q['ring'])]
                    d.line(c + c[:1], fill=(255, 60, 40) if not f.get('kind') else (60, 220, 255), width=1)
            for w in r.get('units') or []:
                m, t = (C.metres([w['at']])[0] - [x0, z0]) * px, math.radians(w['turn'])
                a, b = np.array([math.sin(t), -math.cos(t)]) * w['long'] / 2 * px, np.array([math.cos(t), math.sin(t)]) * w['wide'] / 2 * px
                c = [tuple(m + a + b), tuple(m + a - b), tuple(m - a - b), tuple(m - a + b)]
                d.line(c + c[:1], fill=(80, 255, 80), width=1)
    level = float(np.median([r['ground'] for r in here.values()])) if here else 1.5
    seen = View(x0, z0, x1, z1, px, turn)
    pj, pi = ((p['z'] - z0) * 12.5).astype(int).clip(0, photo.shape[0] - 1), ((p['x'] - x0) * 12.5).astype(int).clip(0, photo.shape[1] - 1)
    ok = p['c'] != 7
    seen.points(np.column_stack([p['x'], p['z'], p['y'] - level])[ok], photo[pj, pi][ok], 3)
    drawn = View(x0, z0, x1, z1, px, turn)
    drawn.triangle(np.array([[x0, z0, -0.02], [x1, z0, -0.02], [x1, z1, -0.02]]), (196, 206, 180))
    drawn.triangle(np.array([[x0, z0, -0.02], [x1, z1, -0.02], [x0, z1, -0.02]]), (196, 206, 180))
    for r in here.values():
        for t, tone in solid_of(r):
            t = t + [0, 0, r['ground'] - level]
            drawn.triangle(t, shade(t, tone))
    views = [Image.fromarray(v.image) for v in (drawn, seen)]
    wide = max(size[0] * 2 + 8, views[0].width * 2 + 8)
    sheet = Image.new('RGB', (wide, size[1] + views[0].height + 8), (255, 255, 255))
    for k, im in enumerate(plans):
        sheet.paste(im, (k * (size[0] + 8), 0))
    for k, im in enumerate(views):
        sheet.paste(im, (k * (views[0].width + 8), size[1] + 8))
    if max(sheet.size) > 2570:
        k = 2570 / max(sheet.size)
        sheet = sheet.resize((int(sheet.width * k), int(sheet.height * k)), Image.LANCZOS)
    sheet.save(path)
    print(path, sheet.size)


# ---------------------------------------------------------------- the whole island

def rows_of(found):
    """Buildings that stand so close that they may share a roof, modelled together."""
    for b in found:
        b['shape'] = C.shape(b)
    shapes = [b['shape'] for b in found]
    tree = shapely.STRtree(shapes)
    a, b = tree.query(shapes, predicate='dwithin', distance=2.6)
    m = a < b
    return shapes, np.column_stack([a[m], b[m]]), tree


def share(b, c):
    """Whether one roof runs across the gap between two buildings: along the line midway between
    them there are three metres or more with roof and no returns from below."""
    gap = shapely.shortest_line(b['shape'], c['shape']).length
    if gap < 0.05:
        return True
    x0, z0, x1, z1 = b['shape'].buffer(gap + 1).intersection(c['shape'].buffer(gap + 1)).bounds
    p = cloud.load(x0, z0, x1, z1)
    at = shapely.points(p['x'].astype(float), p['z'].astype(float))
    one, two = shapely.distance(b['shape'], at), shapely.distance(c['shape'], at)
    k = (np.abs(one - two) < 0.25) & (one < gap / 2 + 0.6)
    if k.sum() < 10:
        return False
    cell = np.round(p['x'][k] * 2).astype(int) * 100003 + np.round(p['z'][k] * 2).astype(int)
    ground = (b['record'].get('height') or {}).get('ground') or 1.5
    _, cell = np.unique(cell, return_inverse=True)
    roof, all_ = np.bincount(cell, (p['c'][k] == 6) & (p['y'][k] > ground + LOW)), np.bincount(cell)
    return bool((roof > 0.9 * all_).sum() >= 6)


def work(job):
    ids, group, others = job
    behind = fed(group)
    try:
        s = model(group, others)
        out = describe(group, s) if s.net else {}
        for n, b in enumerate(group):
            # a branch or a shed over what is otherwise open ground is no longer this building's roof
            left = sum(f['area'] for f in out.get(b['id'], {}).get('faces', []))
            if left < 0.2 * b['shape'].area and (b['id'] not in out or absent(s, n) == 'bare'):
                out[b['id']] = {'ground': round(s.ground, 2), 'missing': absent(s, n), 'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'measured'}
        for ring, high, who in s.cages:
            b = group[max(0, int(np.bincount(who.ravel()).argmax()) - 1)]
            out.setdefault('cages', []).append({'building': b['id'], 'ring': C.lonlat(ring + [s.grid.x0, s.grid.z0]), 'height': round(high, 2)})
        return ids, {**out, 'fed': behind}
    except Exception as error:  # one odd roof must not stop the island
        return ids, {'error': f'{error!r} ' + traceback.format_exc(limit=-3)}


def absent(s, n):
    """Why a mapped building has no roof here: `bare` where the lidar shows open ground over its
    outline, `hidden` where trees cover it, `none` where there are no returns at all."""
    here = (s.away == 0) & (s.who == n + 1)
    low = s.grid.sums(s.j, s.i, (s.y < 1.0) * 1.0) > 0
    every = s.grid.sums(s.j, s.i, np.ones(len(s.y))) > 0
    if not every[here].any():
        return 'none'
    return 'bare' if low[here].mean() > 0.4 else 'hidden'


def groups(found):
    """Every building once, those that share a roof together, in the order the lidar is filed."""
    _, near, tree = rows_of(found)
    links = [(a, b) for a, b in near.tolist() if share(found[a], found[b])]
    n = len(found)
    a = np.array(links).reshape(-1, 2)
    _, comp = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (n, n)), directed=False)
    out = []
    for k in np.unique(comp):
        some = np.flatnonzero(comp == k)
        box = np.array([found[q]['box'] for q in some])
        x0, z0, x1, z1 = box[:, 0].min(), box[:, 1].min(), box[:, 2].max(), box[:, 3].max()
        others = [found[q] for q in tree.query(shapely.box(x0 - 12, z0 - 12, x1 + 12, z1 + 12)) if q not in some]
        out.append(([found[q]['id'] for q in some], [found[q] for q in some], others))
    return sorted(out, key=lambda g: (int(g[1][0]['box'][0] // 100), int(g[1][0]['box'][1] // 100)))


def fed(group):
    """How many files of returns stand behind a group of buildings: it grows as tiles are filed."""
    box = np.array([b['box'] for b in group])
    x, z = (np.arange(int(a // cloud.SIDE), int(c // cloud.SIDE) + 1) for a, c in zip(box[:, :2].min(axis=0) - 9, box[:, 2:].max(axis=0) + 9))
    return sum(len(list((cloud.CLOUD / f'{a:+05d}{b:+05d}').glob('*.bin'))) for a in x for b in z)


def run(everything=True):
    """Model every roof, two at a time, and keep the records in .local/roofs as they come. When not
    everything, only the buildings whose lidar has grown since they were last done."""
    WORK.mkdir(parents=True, exist_ok=True)
    filed = {tuple(int(v) for v in (q.name[:5], q.name[5:])) for q in cloud.CLOUD.iterdir() if q.is_dir()}
    jobs = [g for g in groups([b for b in C.buildings() if tuple(int(math.floor(v / cloud.SIDE)) for v in b['ring'].mean(axis=0)) in filed])]
    kept = []
    if not everything:
        rows = [json.loads(r) for r in (WORK / 'roofs.jsonl').read_text().splitlines()]
        done = {(tuple(r['ids']), r.get('fed')): r for r in rows if 'error' not in r}
        kept = [done[key] for g in jobs if (key := (tuple(g[0]), fed(g[1]))) in done]
        jobs = [g for g in jobs if (tuple(g[0]), fed(g[1])) not in done]
    print(len(kept), 'kept', len(jobs), 'roofs or rows to do', flush=True)
    started = time.time()
    with Pool(int(os.environ.get("WORKERS", 2)), maxtasksperchild=60) as pool, open(WORK / 'roofs.jsonl', 'w') as f:
        f.writelines(json.dumps(r) + '\n' for r in kept)
        for n, (ids, out) in enumerate(pool.imap(work, jobs, chunksize=4)):
            f.write(json.dumps({'ids': ids, **out}) + '\n')
            if 'error' in out:
                print(ids, out['error'], flush=True)
            if n % 50 == 0:
                print(n, 'of', len(jobs), round(time.time() - started), 's', flush=True)
    print('done', round(time.time() - started), 's', flush=True)


def unmapped(records):
    """Roofs in the lidar that no outline on the map accounts for, for the audit: sheds, covered
    docks, garages and houses built since the outlines were drawn. Read 100 m square by square."""
    zones = [C.shape(b).buffer(1.5) for b in C.buildings()]
    for r in records.values():
        zones += [Polygon(C.metres(f['ring'])).buffer(1.0) for f in r.get('faces') or []]
    tree = shapely.STRtree(zones)
    land = unary_union([Polygon(r).buffer(0) for r in cloud.shore()]).buffer(25)
    cell, rows = 0.5, []
    n = int(cloud.SIDE / cell)
    for folder in sorted(q.name for q in cloud.CLOUD.iterdir() if q.is_dir()):
        x0, z0 = int(folder[:5]) * cloud.SIDE, int(folder[5:]) * cloud.SIDE
        p = cloud.load(x0, z0, x0 + cloud.SIDE, z0 + cloud.SIDE)
        at = ((p['z'] - z0) / cell).astype(int).clip(0, n - 1) * n + ((p['x'] - x0) / cell).astype(int).clip(0, n - 1)

        def cells(m, w=None):
            return np.bincount(at[m], None if w is None else w[m], n * n).reshape(n, n)

        low = cells(p['c'] == 2)
        if not low.any() or (p['c'] == 6).sum() < 20:
            continue
        jj, ii = nd.distance_transform_edt(low == 0, return_distances=False, return_indices=True)
        ground = (cells(p['c'] == 2, p['y']) / np.maximum(low, 1))[jj, ii]
        above = p['y'] - ground.ravel()[at]
        roof = (p['c'] == 6) & (above > LOW)
        many = cells(roof)
        high, under = cells(roof, above) / np.maximum(many, 1), cells(above < 0.6) / np.maximum(cells(above > -9), 1)
        jj, ii = np.nonzero(many >= 2)
        q = np.column_stack([x0 + (ii + 0.5) * cell, z0 + (jj + 0.5) * cell])
        free = shapely.contains_xy(land, q)
        free[tree.query(shapely.points(q), predicate='intersects')[0]] = False
        rows.append(np.column_stack([q, high[jj, ii], under[jj, ii]])[free])
    pts = np.vstack(rows)
    pairs = cKDTree(pts[:, :2]).query_pairs(0.75, output_type='ndarray')
    _, comp = connected_components(coo_matrix((np.ones(len(pairs)), pairs.T), (len(pts), len(pts))), directed=False)
    order, out = np.argsort(comp, kind='stable'), []
    for some in np.split(order, np.flatnonzero(np.diff(comp[order])) + 1):
        q = pts[some]
        if len(q) * cell**2 < 6:
            continue
        body = unary_union([shapely.box(x - 0.26, z - 0.26, x + 0.26, z + 0.26) for x, z in q[:, :2]]).buffer(0.5).buffer(-1.0).buffer(0.5)
        body = max(getattr(body, 'geoms', [body]), key=lambda g: g.area)
        if body.area < 6:
            continue
        out.append(
            {
                'ring': C.lonlat(np.asarray(body.simplify(0.4).exterior.coords)[:-1]),
                'at': C.lonlat([body.centroid.coords[0]])[0],
                'scene': [round(v) for v in body.centroid.coords[0]],
                'area': round(body.area, 1),
                'height': round(float(np.median(q[:, 2])), 2),
                'uneven': round(float(np.std(q[:, 2])), 2),
                'kind': 'open frame' if np.mean(q[:, 3]) > 0.25 else 'roof',
                'nearest': round(float(min(shapely.distance(body, zones[k]) for k in tree.query_nearest(body))) + 1.0, 1),
            }
        )
    return sorted(out, key=lambda r: -r['area'])


def verify(records):
    """What is wrong with each record's shape: rings that cross themselves, faces that overlap,
    roof left uncovered, corners that neither meet nor step."""
    out = {}
    for key, r in records.items():
        if not r.get('faces'):
            continue
        polys = [Polygon(C.metres(f['ring']), [C.metres(h['ring']) for h in f.get('holes') or []]) for f in r['faces']]
        bad = [p for p in polys if not p.is_valid]
        polys = [p if p.is_valid else p.buffer(0) for p in polys]
        whole = unary_union(polys)
        meet = {}
        for f in r['faces']:
            for ring in [f] + (f.get('holes') or []):
                for q, h in zip(ring['ring'], ring['h']):
                    meet.setdefault(tuple(q), []).append(h)
        loose = 0
        for hs in meet.values():
            hs = sorted(hs)
            loose += sum(0.05 < b - a < 0.15 for a, b in zip(hs, hs[1:]))
        out[key] = {
            'crossed': len(bad),
            'overlap': round(sum(p.area for p in polys) - whole.area, 2),
            'area': round(whole.area, 1),
            'covers': round(whole.area / max(r.get('roofed') or whole.area, 1), 3),
            'loose': loose,
            'corners': sum(len(f['ring']) + sum(len(h['ring']) for h in f.get('holes') or []) for f in r['faces']),
            'faces': len(polys),
        }
    return out


def finished():
    """Every record the last run made, keyed by building, and the cages it left out."""
    records, cages = {}, []
    for row in (WORK / 'roofs.jsonl').read_text().splitlines():
        row = json.loads(row)
        cages += row.pop('cages', [])
        for key in row.pop('ids'):
            if key in row:
                records[key] = row[key]
    return records, cages


def report():
    records, _ = finished()
    checks = verify(records)
    has = {k: r for k, r in records.items() if r.get('faces')}
    print(len(records), 'buildings,', len(has), 'with a roof;', {w: sum(r.get('missing') == w for r in records.values()) for w in ('bare', 'hidden', 'none')})
    miss, cover = np.array([r['fit'] for r in has.values()]), np.array([r['cover'] for r in has.values()])
    over = np.array([checks[k]['covers'] for k in has])
    print('fit, median', np.median(miss), 'worst tenth', round(float(np.percentile(miss, 90)), 3))
    print('cover, median', np.median(cover), 'share of roofs over 0.95:', round((cover > 0.95).mean(), 3), 'over 0.9:', round((cover > 0.9).mean(), 3))
    print('area covered, share of roofs over 0.95:', round((over > 0.95).mean(), 3))
    print('faces', sum(c['faces'] for c in checks.values()), 'corners', sum(c['corners'] for c in checks.values()), 'units', sum(len(r.get('units') or []) for r in has.values()))
    print('crossed rings', sum(c['crossed'] for c in checks.values()), 'overlaps over 0.1 m2', sum(c['overlap'] > 0.1 for c in checks.values()), 'loose corners', sum(c['loose'] for c in checks.values()))
    print('worst 30 by share of returns within 0.15 m:')
    for k in sorted(has, key=lambda k: has[k]['cover'] * min(1, checks[k]['covers']))[:30]:
        print(' ', k, 'cover', has[k]['cover'], 'fit', has[k]['fit'], checks[k])


def tally(values):
    return {k: values.count(k) for k in sorted(set(values))}


# Planes that are the screen over a pool or the bars of a pergola, and no roof. The lidar gives them
# away: a sixth to a half of the pulses pass through to the ground in the middle of them. Each was then
# looked at on the aerial. A point inside each, in scene metres.
SCREENS_SEEN = {
    'city-187937': [(173.7, 875.1)],
    'city-193675': [(-315.0, 1023.6)],
    'city-21072': [(33.5, -586.3)],
    'city-230329': [(-59.0, 1249.1), (-57.4, 1251.2)],
    'city-278243': [(639.3, -227.9)],
    'city-294156': [(-323.1, 256.4)],
    'city-340671': [(-168.9, -623.7)],
    'city-57526': [(110.9, -243.7)],
    'city-57565': [(162.9, 1280.6)],
    'city-66331': [(42.3, 144.5)],
    'city-695304': [(-205.0, 1392.2)],
    'city-695362': [(-264.6, 629.5)],
    'city-695367': [(-329.0, 577.8)],
    'city-695470': [(66.9, -41.8)],
    'city-695565': [(95.2, -1330.9)],
    'city-742447': [(247.7, 507.9)],
    'city-771857': [(10.8, 1389.4)],
    'city-772031': [(-150.1, -546.0)],
    'city-95869': [(167.8, -1165.0)],
    'osm-522955752': [(416.6, 739.1)],
}


def screened(rows):
    """Marks those planes, so that they are not drawn as solid."""
    for i, spots in SCREENS_SEEN.items():
        for f in rows.get(i, {}).get('faces') or []:
            if any(shapely.contains_xy(Polygon(C.metres(f['ring'])), *q) for q in spots) and f.get('kind') != 'parapet':
                f['kind'] = 'screen'


def write():
    """The agreed file, the cages for grounds.py, and what changed between aerial and lidar."""
    records, cages = finished()
    found = C.buildings()
    lost = [b['id'] for b in found if b['id'] not in records]
    if lost:
        print('not modelled:', len(lost), lost[:10])
    rows = {b['id']: {k: v for k, v in records[b['id']].items() if k not in ('roofed', 'stray')} for b in found if b['id'] in records}
    screened(rows)
    has = [r for r in rows.values() if r.get('faces')]
    C.write(
        'roofs-2026.json',
        {
            'period': 'present',
            'built': time.strftime('%Y-%m-%d'),
            'note': (
                'The shape of every roof as it stood in January 2025. Present day only: never shown for an earlier year (research ADR-3202). '
                'Positions are GeoJSON WGS84 [longitude, latitude], lengths are metres. `h` is the height of each corner above `ground`, which is NAVD88. '
                '`eave` is the usual height of the roof\'s edge and `top` its highest corner. `fit` is the median distance of the returns from the faces, `cover` the share within 0.15 m of one. '
                'A face marked `estimated` is mostly hidden by trees and drawn on from the faces beside it. `kind: parapet` marks the raised rim of a flat roof, `kind: screen` the screen over a pool or the bars of a pergola. '
                '`missing` says why a mapped building has no faces: `bare`, the lidar shows open ground there; `hidden`, trees cover it; `none`, no returns.'
            ),
            'sources': {
                'usgs-lidar-2025': {
                    'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)',
                    'url': 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/FL_HillsboroughPinellas_1_B24/LAZ/',
                    'fetched': '2026-12-23',
                    'date': '2025-01',
                    'rights': 'U.S. Government work, public domain.',
                    'research': 'src-3205',
                    'method': 'Planes grown over the building returns (about 30 to a square metre) and met along straight lines, by scripts/scene/roofs.py. Outlines from buildings-2026.json and island-2026.json say which building a roof belongs to.',
                }
            },
            'counts': {
                'buildings': len(rows),
                'roofs': len(has),
                'confidence': tally([r['confidence'] for r in has]),
                'missing': tally([r['missing'] for r in rows.values() if 'missing' in r]),
                'faces': sum(len(r['faces']) for r in has),
                'estimatedFaces': sum(f.get('confidence') == 'estimated' for r in has for f in r['faces']),
                'units': tally([w['kind'] for r in has for w in r.get('units') or []]),
            },
            'buildings': rows,
        },
    )
    (WORK / 'cages.json').write_text(json.dumps(cages, indent=1))
    changed(records, found)
    print(len(rows), 'buildings,', len(has), 'roofs,', len(cages), 'cages')


def changed(records, found):
    """Buildings that the lidar of January 2025 and the aerial of winter 2022 to 2023 do not agree
    on, with the year the County gives where it helps. `seen.json` holds what was read off the
    aerial by eye: {building id: what it shows there}."""
    path = WORK / 'seen.json'
    seen = json.loads(path.read_text()) if path.exists() else {}
    parcels = json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels']
    zones = [Polygon(C.metres(p['rings'][0])).buffer(0) for p in parcels]
    tree = shapely.STRtree(zones)
    rows = []
    for b in found:
        r = records.get(b['id'], {})
        if 'missing' not in r and b['id'] not in seen:
            continue
        mid = C.shape(b).representative_point()
        years = [parcels[k].get('ACT') for k in tree.query(mid, predicate='within')]
        rows.append(
            {
                'building': b['id'],
                'at': C.lonlat([mid.coords[0]])[0],
                'scene': [round(v) for v in mid.coords[0]],
                'lidar': {'bare': 'open ground', 'hidden': 'under trees', 'none': 'no returns'}.get(r.get('missing'), 'roof'),
                'aerial': seen.get(b['id'], 'not looked at'),
                'built': max((y for y in years if y), default=None),
            }
        )
    (WORK / 'changed.json').write_text(json.dumps(rows, indent=1))


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'report':
        report()
    elif what == 'unmapped':
        strays = unmapped(finished()[0])
        (WORK / 'unmapped.json').write_text(json.dumps(strays, indent=1))
        print(len(strays), 'roofs with no outline')
    elif what == 'check':
        picture(finished()[0], *map(float, sys.argv[2:6]), sys.argv[6], *map(float, sys.argv[7:9]))
    elif what == 'write':
        write()
    else:
        run(everything=what != 'more')
