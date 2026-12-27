"""The ground of the far shores as flat pieces, each of one tone, with the outlines the photographs show: far.py's own part.

A model of a port has its lawns, yards and roads cut out of card. So the County's aerials (src-3207) are read here at two meters
to the cell, what stands on the ground is taken out of them and filled from beside it, and what is left is gathered into patches
of one tone. The outline of a patch is kept in a few corners, shared with the patch beside it, so that no gap shows between two.
"""
import heapq

import numba
import numpy as np
from scipy import ndimage as N


def filled(picture, cover):
    """Every covered cell takes the tone of the nearest one that is seen."""
    at = N.distance_transform_edt(cover, return_indices=True, return_distances=False)
    return picture[tuple(at)]


def shadows(high, size):
    """Where the shade of what stands may lie on a flight of a winter's morning, in cells of `size` meters: to the north and
    the north-west, and up to one and a half times as far as a thing is high."""
    top = float(high.max())
    out = np.zeros(high.shape, bool)
    for turn in (5, 22, 38, 54):
        for far in [*np.arange(size, 46, size), *np.arange(46, min(250, top * 1.45), size * 3)]:
            di, dj = int(round(-np.sin(np.radians(turn)) * far / size)), int(round(-np.cos(np.radians(turn)) * far / size))
            moved = np.zeros_like(out)
            h, w = out.shape
            moved[max(0, dj) : h + min(0, dj), max(0, di) : w + min(0, di)] = (high > far / 1.45)[max(0, -dj) : h - max(0, dj), max(0, -di) : w - max(0, di)]
            out |= moved
    return out


def patches(picture, land, open_, size, least, apart, kinds=14, ease=1.7):
    """The ground in patches: a number for every cell, 0 where there is no land. `open_` is what was seen of it, `least` the
    smallest patch in square meters, `apart` how far two tones have to differ to stay two patches."""
    import cv2
    from skimage.measure import label
    from sklearn.cluster import KMeans

    calm = cv2.pyrMeanShiftFiltering(np.clip(picture, 0, 255).astype(np.uint8)[..., ::-1].copy(), 7, 24, maxLevel=1)[..., ::-1]
    lab = cv2.cvtColor((calm / 255).astype(np.float32), cv2.COLOR_RGB2LAB) * np.array([0.78, 1.35, 1.15], np.float32)
    fit = KMeans(kinds, n_init=2, random_state=1).fit(lab[land & open_][::37])
    which = fit.predict(lab.reshape(-1, 3)).reshape(land.shape)
    best, most = np.zeros(land.shape, np.int16), np.zeros(land.shape, np.float32) - 1
    for i in range(kinds):
        share = cv2.GaussianBlur((which == i).astype(np.float32), (0, 0), ease)
        better = share > most
        best[better], most[better] = i, share[better]
    small = least / size / size

    def sieved(of, floor):
        named = label(np.where(land, of + 1, 0), connectivity=1, background=0)
        count = np.bincount(named.ravel())
        gone = (count < floor)[named] & (named > 0)
        at = N.distance_transform_edt(gone | ~land, return_indices=True, return_distances=False)
        return np.where(gone, named[tuple(at)], named)

    named = label(sieved(best.astype(np.int64), small), connectivity=1, background=0)
    joined = together(named, lab, np.where(open_, 1.0, 0.02), size, apart)
    named = label(np.where(land, joined, 0), connectivity=1, background=0)
    return label(np.where(land, sieved(named, small * 0.5), 0), connectivity=1, background=0)


def together(named, lab, weight, size, apart):
    """Neighbors of nearly one tone become one patch, the nearest pair first. A small one has to differ more than a large one."""
    n = named.max() + 1
    flat = named.ravel()
    held = np.bincount(flat, weight.ravel(), n)
    total = np.stack([np.bincount(flat, weight.ravel() * lab.reshape(-1, 3)[:, k], n) for k in range(3)], 1)
    ground = np.bincount(flat, minlength=n) * size * size
    beside = [set() for _ in range(n)]
    for a, b in ((named[:, 1:], named[:, :-1]), (named[1:], named[:-1])):
        on = (a != b) & (a > 0) & (b > 0)
        for pair in np.unique(np.minimum(a[on], b[on]).astype(np.int64) * n + np.maximum(a[on], b[on])):
            u, v = int(pair // n), int(pair % n)
            beside[u].add(v)
            beside[v].add(u)
    changed, alive, into = [0] * n, [True] * n, list(range(n))

    def off(u, v):
        d = total[u] / max(held[u], 1e-6) - total[v] / max(held[v], 1e-6)
        return float(np.sqrt((d * d).sum()) * min(1.7, (min(ground[u], ground[v]) / 2500) ** 0.28))

    heap = [(off(u, v), u, v, 0, 0) for u in range(n) for v in beside[u] if u < v]
    heapq.heapify(heap)
    while heap:
        cost, u, v, a, b = heapq.heappop(heap)
        if cost > apart:
            break
        if not (alive[u] and alive[v] and changed[u] == a and changed[v] == b):
            continue
        alive[v], into[v] = False, u
        total[u] += total[v]
        held[u] += held[v]
        ground[u] += ground[v]
        changed[u] += 1
        for w in beside[v]:
            beside[w].discard(v)
            if w != u:
                beside[u].add(w)
                beside[w].add(u)
        beside[v] = set()
        for w in beside[u]:
            heapq.heappush(heap, (off(u, w), u, w, changed[u], changed[w]))

    def root(i):
        while into[i] != i:
            i = into[i]
        return i

    return np.array([root(i) for i in range(n)])[named]


# ---------------------------------------------------------------- outlines


@numba.njit(cache=True)
def _sides(named):
    """Every side of a cell with another patch beyond it: whose, and its two corners, with the patch on the right hand."""
    h, w = named.shape
    wide = w + 1
    out = []
    for j in range(h):
        for i in range(w):
            v = named[j, i]
            if v <= 0:
                continue
            if j == 0 or named[j - 1, i] != v:
                out.append((v, j * wide + i, j * wide + i + 1))
            if i == w - 1 or named[j, i + 1] != v:
                out.append((v, j * wide + i + 1, (j + 1) * wide + i + 1))
            if j == h - 1 or named[j + 1, i] != v:
                out.append((v, (j + 1) * wide + i + 1, (j + 1) * wide + i))
            if i == 0 or named[j, i - 1] != v:
                out.append((v, (j + 1) * wide + i, j * wide + i))
    return out


@numba.njit(cache=True)
def _rings(e, wide):
    n = len(e)
    used, out = np.zeros(n, np.bool_), []
    for s in range(n):
        if used[s]:
            continue
        k, points = s, []
        while not used[k]:
            used[k] = True
            points.append(e[k, 1])
            v, b, d = e[k, 0], e[k, 2], e[k, 2] - e[k, 1]
            lo, hi = 0, n
            while lo < hi:
                m = (lo + hi) // 2
                if e[m, 0] < v or (e[m, 0] == v and e[m, 1] < b):
                    lo = m + 1
                else:
                    hi = m
            # Where a patch touches itself at a corner there are two ways on: the one that turns in keeps the two halves apart.
            if lo + 1 < n and e[lo + 1, 0] == v and e[lo + 1, 1] == b:
                turn = wide if d == 1 else -1 if d == wide else -wide if d == -1 else 1
                k = lo if e[lo, 2] - e[lo, 1] == turn else lo + 1
            else:
                k = lo
        out.append((e[s, 0], np.array(points)))
    return out


def shapes(named, x0, z0, size):
    """The patches as shapes that share their corners: (number, shape) in the order of the numbers."""
    from shapely.geometry import Polygon

    wide = named.shape[1] + 1
    e = np.array(_sides(named.astype(np.int64)), np.int64)
    e = e[np.lexsort((e[:, 1], e[:, 0]))]
    held = {}
    for v, p in _rings(e, wide):
        ring = np.column_stack([x0 + (p % wide) * size, z0 + (p // wide) * size]).astype(float)
        turn = np.dot(ring[:, 0], np.roll(ring[:, 1], -1)) - np.dot(ring[:, 1], np.roll(ring[:, 0], -1))
        held.setdefault(int(v), ([], []))[0 if turn > 0 else 1].append(ring)
    return [(v, Polygon(outer[0], holes)) for v, (outer, holes) in sorted(held.items())]


def arcs(rings):
    """Rings that share stretches of their outlines, as the stretches, each kept once, and every ring as the numbers of its
    stretches from 1 on, less than nothing where it runs the other way. Rings are lists of corners in whole meters."""
    ends = {}
    for r in rings:
        n = len(r)
        for i, p in enumerate(r):
            pair = frozenset((r[i - 1], r[(i + 1) % n]))
            ends.setdefault(p, set()).add(pair)
    # A corner where the outline goes on the same two ways for all who have it lies inside a stretch. Any other ends one.
    fork = {p for p, pairs in ends.items() if len(pairs) > 1}
    kept, out, known = [], [], {}
    for r in rings:
        at = [i for i, p in enumerate(r) if p in fork] or [min(range(len(r)), key=lambda i: r[i])]
        mine = []
        for a, b in zip(at, at[1:] + [at[0] + len(r)]):
            line = tuple(r[i % len(r)] for i in range(a, b + 1))
            if line in known:
                mine.append(known[line])
            elif line[::-1] in known:
                mine.append(-known[line[::-1]])
            else:
                kept.append(line)
                known[line] = len(kept)
                mine.append(len(kept))
        out.append(mine)
    return kept, out
