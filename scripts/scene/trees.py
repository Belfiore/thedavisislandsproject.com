"""Every tree and large shrub on Davis Islands and at its bridge landings, from the 2025 lidar.

  python scripts/scene/trees.py crowns [bx bz]   find the crowns, 100 m square by square (two workers)
  python scripts/scene/trees.py beds             find the low planting: beds and foundation shrubs, square by square
  python scripts/scene/trees.py write            name them, stand them, write data/scene/trees-2026.json
  python scripts/scene/trees.py stand            after the coast, the pools, the sheds or the streets were written again: move only the trunks that now stand wrong
  python scripts/scene/trees.py check            test the file against outlines, streets, water and counts by eye

cloud.py and aerial.py must have run. If grounds.py and barriers.py have written their files, pools
are kept clear and hedges they draw are left out here.
"""
import json
import math
import os
import re
import sys
import time
from collections import defaultdict
from heapq import heappop, heappush
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud  # noqa: E402
import common as K  # noqa: E402
import lidar as L  # noqa: E402

WORK = K.CACHE.parent / 'trees'
CELL = 0.25
SIDE, EDGE = 100, 20  # a square, and the margin read round it so that no crown is cut by a seam


# --- the rasters of one square ---------------------------------------------------------------


def highest(values, index, size, floor=0.0):
    out = np.full(size, floor)
    np.maximum.at(out, index, values)
    return out


def is_wire(x, z, h):
    """Returns off a power line, its pole's arms or a mast. A box 2.5 m across about one holds few
    returns, and seen from above they lie in a narrow line. A thick bundle of lines is told by a box
    4.5 m across, high up, where nothing that grows is so narrow."""
    size = 0.5
    i, j, k = (x / size).astype(int), (z / size).astype(int), (h / size).astype(int)
    shape = (j.max() + 1, i.max() + 1, k.max() + 1)
    index, total = (j * shape[1] + i) * shape[2] + k, shape[0] * shape[1] * shape[2]
    count = np.bincount(index, minlength=total)
    full, each = count > 0, np.maximum(count, 1)
    mx, mz = np.bincount(index, weights=x, minlength=total) / each, np.bincount(index, weights=z, minlength=total) / each

    def about(box):
        """Boxes filled about each return, the long variance of their places, and short over long."""
        def mean(a):
            return ndi.uniform_filter(a.reshape(shape), box, mode='constant').ravel()[index]

        n = mean(full.astype(np.float64))
        ax, az = mean(mx) / n, mean(mz) / n
        vx, vz = np.maximum(mean(mx * mx) / n - ax * ax, 0), np.maximum(mean(mz * mz) / n - az * az, 0)
        both = mean(mx * mz) / n - ax * az
        half, spread = (vx + vz) / 2, np.sqrt((vx - vz) ** 2 / 4 + both**2)
        return n * box**3, half + spread, np.maximum(half - spread, 0) / np.maximum(half + spread, 1e-6)

    near, long, narrow = about(5)
    _, longer, thin = about(9)
    return (near <= 11) | ((near <= 30) & (narrow < 0.06) & (long > 0.25)) | ((h > 6) & (thin < 0.10) & (longer > 0.9))


def rasters(x0, z0, x1, z1):
    """The returns of a rectangle with their height above the ground, which of them are plants, and
    the height of the plants on a 0.25 m grid."""
    p = cloud.load(x0, z0, x1, z1)
    w, h = int(round((x1 - x0) / CELL)), int(round((z1 - z0) / CELL))
    if (p['c'] == 2).sum() < 50 or (p['c'] == 1).sum() < 20:
        return None
    i, j = ((p['x'] - x0) / CELL).astype(int).clip(0, w - 1), ((p['z'] - z0) / CELL).astype(int).clip(0, h - 1)
    k = j * w + i
    bare = p['c'] == 2
    ground = -highest(-p['y'][bare], k[bare], h * w, -np.inf).reshape(h, w)
    away, near = ndi.distance_transform_edt(np.isinf(ground), return_indices=True)
    ground = ndi.median_filter(ground[tuple(near)], 5)
    height = p['y'] - ground[j, i]
    built = p['c'] == 6
    roof = highest(height[built], k[built], h * w, -9.0).reshape(h, w)
    plant = (p['c'] == 1) & (height > 0.4) & (height < 40) & (height > ndi.maximum_filter(roof, 5)[j, i] + 0.6)
    tall = np.flatnonzero(plant & (height > 3.5))
    if len(tall):
        plant[tall[is_wire(p['x'][tall] - x0, p['z'][tall] - z0, height[tall])]] = False
    top = highest(height[plant], k[plant], h * w).reshape(h, w)
    wet = np.bincount(k[p['c'] == 9], minlength=h * w).reshape(h, w) > 0
    return {'p': p, 'k': k, 'height': height, 'plant': plant, 'top': top, 'ground': ground, 'far': away * CELL, 'roof': roof, 'wet': wet, 'w': w, 'h': h}


def closed(top):
    """The plants' surface with the one-cell gaps between pulses filled and single spikes gone."""
    seen = top > 0.4
    filled = np.where(seen, top, np.where(ndi.binary_closing(seen, iterations=1), ndi.grey_closing(top, 3), 0))
    return ndi.median_filter(filled, 3)


def unevenness(surface):
    """How far the surface departs from a plane over 1.25 m: near nothing on a roof, a car or a
    boat, 0.2 m and more on leaves."""
    y, x = np.mgrid[-2:3, -2:3].astype(float)
    mean = ndi.uniform_filter(surface, 5)
    sx, sy = ndi.correlate(surface, x) / 50, ndi.correlate(surface, y) / 50
    return np.sqrt(np.maximum(ndi.uniform_filter(surface * surface, 5) - mean**2 - 2 * (sx**2 + sy**2), 0))


# --- crowns ----------------------------------------------------------------------------------


def split(surface, low, widest, sigma=1.6, ease=0.55):
    """Label the crowns of a surface. Every bump is a crown to begin with. Neighbours are then
    joined, the shallowest dip between them first, while the dip is slight for their height and the
    two together are round and no wider than a crown of that height grows (`widest`, a function)."""
    from skimage.feature import peak_local_max
    from skimage.segmentation import watershed

    soft, mask = ndi.gaussian_filter(surface, sigma), surface > low
    peaks = peak_local_max(soft, min_distance=3, threshold_abs=low * 0.6, exclude_border=False)
    peaks = peaks[mask[tuple(peaks.T)]]
    n = len(peaks)
    if not n:
        return np.zeros(surface.shape, int), np.zeros((0, 2), int)
    seeds = np.zeros(surface.shape, int)
    seeds[tuple(peaks.T)] = np.arange(1, n + 1)
    label = watershed(-soft, seeds, mask=mask, connectivity=2)
    dips, touch = defaultdict(float), defaultdict(int)
    for a, b, sa, sb in ((label[:, :-1], label[:, 1:], soft[:, :-1], soft[:, 1:]), (label[:-1], label[1:], soft[:-1], soft[1:])):
        m = (a != b) & (a > 0) & (b > 0)
        for u, v, s in zip(np.minimum(a[m], b[m]).tolist(), np.maximum(a[m], b[m]).tolist(), np.minimum(sa[m], sb[m]).tolist()):
            dips[u, v] = max(dips[u, v], s)
            touch[u, v] += 1
    high = np.concatenate([[0], soft[tuple(peaks.T)]])
    zz, xx = np.mgrid[: surface.shape[0], : surface.shape[1]] * CELL
    area = np.bincount(label.ravel(), minlength=n + 1) * CELL**2
    moment = np.stack([np.bincount(label.ravel(), weights=q.ravel(), minlength=n + 1) * CELL**2 for q in (xx, zz, xx**2 + zz**2)], 1)
    beside = defaultdict(dict)
    for (u, v), s in dips.items():
        beside[u][v] = beside[v][u] = (s, touch[u, v] * CELL)

    def strain(u, v):
        """The dip between two crowns over the dip that would still be one crown: joined below 1."""
        dip, along = beside[u][v]
        lower, upper = min(high[u], high[v]), max(high[u], high[v])
        both, small = area[u] + area[v], math.sqrt(min(area[u], area[v]) / math.pi)
        m = moment[u] + moment[v]
        polar = m[2] - (m[0] ** 2 + m[1] ** 2) / both + both * CELL**2 / 6
        round_ = both**2 / (2 * math.pi * polar)
        room = max(0.0, 1 - math.sqrt(both / math.pi) / widest(upper))
        allowed = ease * room * min(max(along / (1.6 * small), 0.3), 1.3) * min(max((round_ - 0.70) / 0.22, 0), 1.1)
        if small < 0.8:
            allowed = max(allowed, 0.5 * room)
        elif lower < 0.6 * upper and small > 1:
            allowed *= 0.35
        return (lower - dip) / lower / max(allowed, 1e-6)

    parent, stamp = np.arange(n + 1), np.zeros(n + 1, int)

    def offer(u, v):
        u, v = min(u, v), max(u, v)
        cost = strain(u, v)
        if cost < 1:
            heappush(queue, (cost, u, v, stamp[u], stamp[v]))

    queue = []
    for u, v in dips:
        offer(u, v)
    while queue:
        _, u, v, su, sv = heappop(queue)
        if stamp[u] != su or stamp[v] != sv:
            continue
        if high[v] > high[u]:
            u, v = v, u
        parent[v] = u
        area[u] += area[v]
        moment[u] += moment[v]
        stamp[u] += 1
        stamp[v] = -1
        beside[u].pop(v)
        for other, (dip, along) in beside.pop(v).items():
            if other == u:
                continue
            beside[other].pop(v)
            old = beside[u].get(other, (0.0, 0.0))
            beside[u][other] = beside[other][u] = (max(old[0], dip), old[1] + along)
        for other in beside[u]:
            offer(u, other)
    for a in range(1, n + 1):
        r = a
        while parent[r] != r:
            r = parent[r]
        parent[a] = r
    kept = np.flatnonzero(np.bincount(parent[1:], minlength=n + 1))
    number = np.zeros(n + 1, int)
    number[kept] = np.arange(1, len(kept) + 1)
    return number[parent][label], peaks[kept - 1]


def broad(h):
    """The widest a tree's crown is taken to grow for its height, as a radius."""
    return 3.0 + 0.75 * h


def bushy(h):
    return 1.0 + 0.55 * h


def lowest_leaves(x, z, h, top):
    """Height of a crown's lowest leaves. In each square metre the returns are followed down from
    the top to the first clear metre and a half of air; the crown's own figure is the lowest
    eighth of those, so that a hedge or one low branch does not bring it to the ground."""
    column = np.floor(x).astype(np.int64) * 100003 + np.floor(z).astype(np.int64)
    order = np.lexsort((-h, column))
    column, h = column[order], h[order]
    last = np.r_[column[1:] != column[:-1], True]
    stops = np.flatnonzero(last | (h - np.r_[h[1:], 0] > max(0.8, min(1.5, 0.15 * top))))
    starts = np.r_[0, np.flatnonzero(last)[:-1] + 1]
    ends = stops[np.searchsorted(stops, starts)]
    deep = (ends - starts >= 2) | (h[starts] > 0.6 * top)
    lows = h[ends][deep] if deep.any() else h[ends]
    low = float(np.percentile(lows, 12))
    return 0.0 if low < 0.6 else low


def trunk_of(x, z, h, base, cx, cz, r):
    """Where the returns under a crown stand in a column, or nothing. The column must be hit at
    several heights in turn, be narrow, and stand well inside the crown."""
    m = (h > 0.4) & (h < base + 0.5) & (np.hypot(x - cx, z - cz) < 0.8 * r)
    if base < 1.4 or m.sum() < 5:
        return None
    x, z, h = x[m], z[m], h[m]
    spots = np.unique(np.round(np.column_stack([x, z]) * 4) / 4, axis=0)
    away = np.hypot(x[:, None] - spots[:, 0], z[:, None] - spots[:, 1])
    inside, ring = away < 0.4, ((away > 0.7) & (away < 1.3)).sum(0)
    steps = int((base + 0.1) / 0.3) + 1
    hit = np.zeros((steps, len(spots)), bool)
    np.logical_or.at(hit, np.minimum((h - 0.4) // 0.3, steps - 1).astype(int), inside)
    count = hit.sum(0)
    score = count / max(steps, 4) - 0.1 * ring / np.maximum(inside.sum(0), 1) - 0.4 * np.hypot(spots[:, 0] - cx, spots[:, 1] - cz) / max(r, 0.5)
    score[(count < 4) | (inside.sum(0) < 0.9 * ring)] = -9
    best = int(score.argmax())
    if score[best] < -0.1:
        return None
    low = inside[:, best] & (h < max(2.5, 0.5 * base))
    own = low if low.sum() >= 3 else inside[:, best]
    return {'trunk': [round(float(x[own].mean()), 2), round(float(z[own].mean()), 2)], 'steps': int(count[best])}


def measure(s, surface, label, peaks, x0, z0, layer, photo, light):
    """What is known of each crown: its size and place, the shape of its top and edge, how its
    returns lie by height, how much light comes through, and its colour from the air."""
    p, w = s['p'], s['w']
    uneven = unevenness(surface)
    own = label.ravel()[s['k']]
    order = np.argsort(own, kind='stable')
    cuts = np.searchsorted(own[order], np.arange(1, len(peaks) + 2))
    boxes = ndi.find_objects(label)
    lit = sunlit(np.maximum(s['top'], np.maximum(s['roof'], 0)) if layer == 'tree' else surface)
    out = []
    for n, (pj, pi) in enumerate(peaks, 1):
        px, pz = x0 + (pi + 0.5) * CELL, z0 + (pj + 0.5) * CELL
        box = boxes[n - 1]
        if box is None:
            continue
        bare = label[box] == n
        mask = ndi.binary_fill_holes(bare)
        area = mask.sum() * CELL**2
        if area < 0.6:
            continue
        jj, ii = np.nonzero(mask)
        jj, ii = jj + box[0].start, ii + box[1].start
        cx, cz = x0 + (ii.mean() + 0.5) * CELL, z0 + (jj.mean() + 0.5) * CELL
        r = math.sqrt(area / math.pi)
        dx, dz = x0 + (ii + 0.5) * CELL - cx, z0 + (jj + 0.5) * CELL - cz
        far = np.hypot(dx, dz)
        rows = order[cuts[n - 1] : cuts[n]]
        plant = rows[s['plant'][rows]]
        if layer == 'under':
            plant = plant[s['height'][plant] < surface[box].max(initial=0, where=bare) + 0.3]
        if len(plant) < 6:
            continue
        h = s['height'][plant]
        top = float(np.percentile(h, 99.5))
        lands = rows[(p['c'][rows] == 2) | (p['c'][rows] == 9) | (p['c'][rows] == 6)]
        base = lowest_leaves(p['x'][plant], p['z'][plant], h, top)
        crown = plant[h >= base]
        inner = ndi.binary_erosion(np.pad(mask, 1), iterations=2)[1:-1, 1:-1]
        inner = inner if inner.sum() >= 4 else mask
        rim = np.array([far[(np.arctan2(dz, dx) // (math.pi / 12)).astype(int) == a].max(initial=0) for a in range(-12, 12)])
        wave = np.abs(np.fft.rfft(rim / max(rim.mean(), 0.1)))[1:9] / 24
        v = surface[jj, ii]
        polar = (far**2).sum() * CELL**2 + area * CELL**2 / 6
        cov = np.cov(np.stack([dx, dz])) if len(dx) > 2 else np.eye(2)
        axes = np.sqrt(np.maximum(np.linalg.eigvalsh(cov), 1e-4) * 12)
        rec = {
            'label': n, 'x': round(cx, 2), 'z': round(cz, 2), 'px': round(px, 2), 'pz': round(pz, 2), 'layer': layer,
            'height': round(top, 2), 'radius': round(r, 2), 'wide': round(float(np.percentile(far, 95)), 2), 'base': round(base, 2),
            'round': round(float(area**2 / (2 * math.pi * polar)), 3), 'long': round(float(axes[1]), 2), 'narrow': round(float(axes[0]), 2),
            'rim': round(float(rim.std() / max(rim.mean(), 0.1)), 3), 'waves': [round(float(q), 3) for q in wave],
            'edge': round(float(np.median(v[far > 0.7 * r])) / top, 3) if (far > 0.7 * r).any() else 1.0,
            'middle': round(float(np.median(v[far <= 0.4 * r])) / top, 3) if (far <= 0.4 * r).any() else 1.0,
            'uneven': round(float(np.median(uneven[box][inner])), 3), 'smooth': round(float((uneven[box][inner] < 0.07).mean()), 3),
            'multi': round(float((p['of'][crown] > 1).mean()), 3), 'returns': round(float(p['of'][crown].mean()), 3),
            'bright': round(float(p['i'][crown][p['n'][crown] == 1].mean()), 1) if (p['n'][crown] == 1).any() else 0.0,
            'only': round(float(p['i'][crown][p['of'][crown] == 1].mean()), 1) if (p['of'][crown] == 1).any() else 0.0,
            'dense': round(len(crown) / area, 1), 'through': round(len(lands) / max(len(lands) + (p['n'][crown] == 1).sum(), 1), 3),
            'levels': [round(float(q), 3) for q in np.histogram(h / top, np.linspace(0, 1.0001, 9))[0] / len(h)],
            'roof': round(float((s['roof'][jj, ii] > 1.5).mean()), 3), 'wet': round(float(s['wet'][jj, ii].mean()), 3),
            'far': round(float(s['far'][jj, ii].min()), 2), 'ground': round(float(np.median(s['ground'][jj, ii])), 2),
        }
        out.append(rec)
        if not (EDGE <= (pi + 0.5) * CELL < EDGE + SIDE and EDGE <= (pj + 0.5) * CELL < EDGE + SIDE):
            continue
        rec['mine'] = True
        rec |= trunk_of(p['x'][plant], p['z'][plant], h, base, cx, cz, r) or {}
        fit, down, right = lean(lit, light, jj, ii)
        rec |= {'fit': round(fit, 3), 'lean': [round(right * CELL, 2), round(down * CELL, 2)]} | colour(photo, mask, box, (down, right))
    return out


def sunlit(surface):
    """The surface lit as it was when the photograph was taken: sun in the south-east, 42 degrees up,
    a third of the light in the shade."""
    east, south, up = math.sin(math.radians(150)) * math.cos(math.radians(42)), -math.cos(math.radians(150)) * math.cos(math.radians(42)), math.sin(math.radians(42))
    dz, dx = np.gradient(ndi.gaussian_filter(surface, 1.0), CELL)
    lit = np.clip((-dx * east - dz * south + up) / np.sqrt(1 + dx * dx + dz * dz), 0, 1)
    shade = np.zeros(surface.shape, bool)
    for step in range(1, 100, 2):
        i, j = int(round(east * step / math.cos(math.radians(42)))), int(round(south * step / math.cos(math.radians(42))))
        shade |= np.roll(np.roll(surface, -j, 0), -i, 1) - step * CELL * math.tan(math.radians(42)) > surface + 0.3
    return np.where(shade, lit * 0.35, lit)


def lean(lit, light, jj, ii, reach=8):
    """How far, in cells, a crown stands from its place in the photograph, which leans it outwards:
    the shift at which its lit and shaded sides fall on the photograph's."""
    pick = slice(None, None, max(1, len(jj) // 300))
    jj, ii = jj[pick], ii[pick]
    down, right = (v.ravel() for v in np.mgrid[-reach - 2 : reach - 1, -reach - 1 : reach])
    j, i = jj + down[:, None], ii + right[:, None]
    inside = (j.min(1) >= 0) & (i.min(1) >= 0) & (j.max(1) < light.shape[0]) & (i.max(1) < light.shape[1])
    if not inside.any():
        return -1.0, 0, 0
    want = lit[jj, ii] - lit[jj, ii].mean()
    got = light[j[inside], i[inside]]
    got = got - got.mean(1, keepdims=True)
    fit = got @ want / (np.sqrt((got * got).sum(1) * (want * want).sum()) + 1e-6) - 0.012 * np.hypot(down[inside] + 2, right[inside] + 1)
    best = int(fit.argmax())
    return float(fit[best]), int(down[inside][best]), int(right[inside][best])


def colour(photo, mask, box, shift):
    """The sunlit quarter of a crown in the photograph, as a hex colour, and how green it is."""
    z = aerial.PX * CELL
    a, b, c, d = (int(round(v * z)) for v in (box[0].start + shift[0], box[0].stop + shift[0], box[1].start + shift[1], box[1].stop + shift[1]))
    if a < 0 or c < 0 or b > photo.shape[0] or d > photo.shape[1]:
        return {}
    part = photo[a:b, c:d].reshape(-1, 3).astype(float)
    if part.max(initial=0) == 0:
        return {}
    jj = np.minimum((np.arange(b - a) / z).astype(int), mask.shape[0] - 1)
    ii = np.minimum((np.arange(d - c) / z).astype(int), mask.shape[1] - 1)
    part = part[mask[np.ix_(jj, ii)].ravel()]
    light = part @ [0.299, 0.587, 0.114]
    lit = part[light >= np.percentile(light, 75)]
    tone, whole = np.median(lit, axis=0), part.mean(axis=0)
    grain = photo[a:b, c:d] @ [0.299, 0.587, 0.114]
    fine = np.abs(grain - ndi.uniform_filter(grain, 7))[mask[np.ix_(jj, ii)]].mean()
    return {'tone': '#%02x%02x%02x' % tuple(int(round(v)) for v in tone), 'mean': [round(float(v), 1) for v in whole], 'light': [round(float(v), 1) for v in np.percentile(light, [10, 50, 90])], 'leafy': round(float((part[:, 1] * 2 - part[:, 0] - part[:, 2] > 8).mean()), 3), 'grain': round(float(fine), 2)}


def beneath(s, label, found):
    """The surface of what grows under the trees: plants with clear air between them and the crown
    above."""
    base = np.zeros(label.max() + 1)
    for f in found:
        if f['base'] >= 2.5 and f['height'] > 6:
            base[f['label']] = min(f['base'] - 0.6, 7)
    limit = base[label].ravel()[s['k']]
    low = s['plant'] & (s['height'] < limit)
    size = s['w'] * s['h']
    top = highest(s['height'][low], s['k'][low], size).reshape(s['h'], s['w'])
    number = np.bincount(s['k'][low], minlength=size).reshape(s['h'], s['w'])
    filled = ndi.grey_closing(top, 5) * ndi.binary_closing(top > 0, iterations=2)
    thick = ndi.uniform_filter(number.astype(float), 5) * 25 > 10
    kept = ndi.binary_opening((filled > 0.6) & thick, np.ones((3, 3), bool))
    return np.where(kept, ndi.median_filter(filled, 3), 0)


def square(key):
    """The crowns whose highest point lies in one 100 m square, written to WORK/crowns."""
    bx, bz = key
    out = WORK / 'crowns' / f'{bx:+05d}{bz:+05d}.json'
    x0, z0 = bx * SIDE - EDGE, bz * SIDE - EDGE
    s = rasters(x0, z0, x0 + SIDE + 2 * EDGE, z0 + SIDE + 2 * EDGE)
    found = []
    if s:
        surface = closed(s['top'])
        label, peaks = split(surface, 2.0, broad)
        photo = aerial.load(x0, z0, x0 + s['w'] * CELL, z0 + s['h'] * CELL)
        view = (photo, np.asarray(Image.fromarray(photo).convert('L').resize((s['w'], s['h']), Image.BOX), np.float32))
        found = measure(s, surface, label, peaks, x0, z0, 'tree', *view)
        open_ = np.where(ndi.binary_dilation(label > 0), 0, surface)
        open_ = np.where(ndi.binary_opening(open_ > 0.6, np.ones((3, 3), bool)), open_, 0)
        low, spots = split(open_, 0.6, bushy)
        under = beneath(s, label, found)
        hidden, places = split(under, 0.6, bushy)
        found += measure(s, open_, low, spots, x0, z0, 'low', *view) + measure(s, under, hidden, places, x0, z0, 'under', *view)
        np.savez_compressed(out.with_suffix('.npz'), label=label.astype(np.int32), low=low.astype(np.int32), under=hidden.astype(np.int32), surface=surface.astype(np.float32), below=under.astype(np.float32))
        found = [f for f in found if f.pop('mine', False)]
    out.write_text(json.dumps(found))
    return key, len(found)


def osm():
    """Every way of the OpenStreetMap extract, as id, tags and points in scene metres."""
    seen = {}
    for path in sorted((K.CACHE.parent / 'osm').glob('map*.json')):
        elements = json.loads(path.read_text())['elements']
        nodes = {e['id']: (e['lon'], e['lat']) for e in elements if e['type'] == 'node'}
        for e in elements:
            points = [nodes[i] for i in e.get('nodes', []) if i in nodes]
            if e['type'] == 'way' and len(points) > 1 and len(points) > len(seen.get(e['id'], ({}, ()))[1]):
                seen[e['id']] = (e.get('tags') or {}, np.column_stack(L.scene(*np.array(points).T)))
    return seen


def zone():
    """Where trees are wanted: the island, and Bayshore Boulevard where the bridges land."""
    from shapely import box, union_all
    from shapely.geometry import LineString, Polygon

    land = union_all([Polygon(r).buffer(0) for r in cloud.shore()]).buffer(12)
    road = union_all([LineString(p) for tags, p in osm().values() if 'Bayshore' in tags.get('name', '') and tags.get('highway') == 'secondary'])
    return land.union(road.buffer(55).intersection(box(-850, -2100, -300, -1560)))


def crowns():
    from shapely import box

    (WORK / 'crowns').mkdir(parents=True, exist_ok=True)
    if len(sys.argv) > 3:
        return print(square((int(sys.argv[2]), int(sys.argv[3]))))
    todo, wanted = [], zone()
    for folder in sorted(cloud.CLOUD.glob('[+-]*')):
        bx, bz = (int(v) for v in re.match(r'([+-]\d{4})([+-]\d{4})', folder.name).groups())
        if not wanted.intersects(box(bx * SIDE, bz * SIDE, (bx + 1) * SIDE, (bz + 1) * SIDE)):
            continue
        out = WORK / 'crowns' / f'{folder.name}.json'
        if not out.exists() or out.stat().st_mtime < max(f.stat().st_mtime for a in (-1, 0, 1) for b in (-1, 0, 1) for f in (cloud.CLOUD / f'{bx + a:+05d}{bz + b:+05d}').glob('*.bin')):
            todo.append((bx, bz))
    with Pool(int(os.environ.get("WORKERS", 2)), maxtasksperchild=8) as pool:
        for n, (key, count) in enumerate(pool.imap_unordered(square, todo)):
            print(n + 1, 'of', len(todo), key, count, flush=True)


def bed(key):
    """The low planting of one 100 m square: what stands 0.25 to 2.5 m over the ground, closed and an armful wide, and is green in
    the photograph. The split into crowns starts at 0.6 m and takes a flat bed for a thing, so the clipped shrubs before a house are
    found here. Written to WORK/beds as clumps of about 3 square metres: middle, reach, height and colour."""
    bx, bz = key
    x0, z0 = bx * SIDE - 4, bz * SIDE - 4
    s = rasters(x0, z0, x0 + SIDE + 8, z0 + SIDE + 8)
    out = []
    if s:
        p, k, h, shape, size = s['p'], s['k'], s['height'], (s['h'], s['w']), s['h'] * s['w']
        last = p['n'] == p['of']
        low = (p['c'] == 1) & (h > 0.25) & (h < 2.5) & last
        top = highest(h[low], k[low], size).reshape(shape)
        # Most of what falls there must stop in the leaves, or it is a rail, a wire or the skirt of a tree.
        here, all_ = (ndi.uniform_filter(np.bincount(k[m], minlength=size).reshape(shape).astype(float), 3) for m in (low, last))
        photo = aerial.load(x0, z0, x0 + s['w'] * CELL, z0 + s['h'] * CELL)
        view = np.asarray(Image.fromarray(photo).resize((s['w'], s['h']), Image.BOX)).astype(float)
        green = ndi.uniform_filter(view[..., 1] * 2 - view[..., 0] - view[..., 2], 3)
        mask = ndi.binary_closing((top > 0.25) & (here > 0.5 * all_)) & (green > 9)
        # A bed clipped flat and shut was taken for ground itself: a green rise of 0.3 to 1.6 m, narrower than any terrace of a lawn, that
        # part of the light still came up through.
        coarse = ndi.zoom(s['ground'], 0.25, order=1)
        disk = np.hypot(*np.mgrid[-6:7, -6:7]) <= 6.5
        flat = ndi.maximum_filter(ndi.minimum_filter(coarse, footprint=disk), footprint=disk)
        rise = s['ground'] - ndi.zoom(flat, np.array(shape) / np.array(flat.shape), order=1)
        part, whole = (ndi.uniform_filter(np.bincount(k[m], minlength=size).reshape(shape).astype(float), 7) for m in ((p['c'] == 1) & (h < 2.5) & last, last))
        swallowed = ndi.binary_opening((rise > 0.3) & (rise < 1.6) & (part > 0.15 * whole) & (green > 9) & (s['far'] < 0.6), np.ones((5, 5), bool))
        top = np.where(swallowed, np.maximum(top, rise), top)
        mask |= swallowed
        pieces, count = ndi.label(ndi.binary_opening(mask, np.ones((3, 3), bool)))
        for n, box in enumerate(ndi.find_objects(pieces), 1):
            own = pieces[box] == n
            area = own.sum() * CELL**2
            if area < 1.1 or green[box][own].mean() < 16:
                continue
            t = {'base': 0.0}
            for c in clumps(t, pieces == n, np.maximum(top, 0.3), x0, z0, each=2.8):
                if not (bx * SIDE <= c.get('x', 1e9) < (bx + 1) * SIDE and bz * SIDE <= c['z'] < (bz + 1) * SIDE):
                    continue
                j, i = int((c['z'] - z0) / CELL), int((c['x'] - x0) / CELL)
                near = view[max(0, j - 2) : j + 3, max(0, i - 2) : i + 3].reshape(-1, 3)
                lit = near[near.sum(1) >= np.percentile(near.sum(1), 60)].mean(0)
                out.append({'x': round(c['x'], 2), 'z': round(c['z'], 2), 'radius': round(min(c['radius'], 1.3), 2), 'height': round(c['height'], 2), 'tone': '#%02x%02x%02x' % tuple(int(round(v)) for v in lit)})
    (WORK / 'beds' / f'{bx:+05d}{bz:+05d}.json').write_text(json.dumps(out))
    return key, len(out)


def beds():
    (WORK / 'beds').mkdir(parents=True, exist_ok=True)
    todo = [tuple(int(v) for v in re.match(r'([+-]\d{4})([+-]\d{4})', f.stem).groups()) for f in sorted((WORK / 'crowns').glob('*.json'))]
    with Pool(int(os.environ.get('WORKERS', 2)), maxtasksperchild=8) as pool:
        total = sum(count for _, count in pool.imap_unordered(bed, todo))
    print(len(todo), 'squares', total, 'clumps')


# --- where a trunk may stand -----------------------------------------------------------------


class Ground:
    """The mean height of the bare ground on a 0.2 m grid, read square by square as it is asked for."""

    cell, wide = 0.2, 520

    def __init__(self):
        self.kept = {}

    def square(self, bx, bz):
        if (bx, bz) not in self.kept:
            p = cloud.load(bx * SIDE - 2, bz * SIDE - 2, (bx + 1) * SIDE + 2, (bz + 1) * SIDE + 2)
            m = p['c'] == 2
            i, j = ((p['x'][m] - bx * SIDE + 2) / self.cell).astype(int), ((p['z'][m] - bz * SIDE + 2) / self.cell).astype(int)
            size = self.wide**2
            total, count = (np.bincount(j * self.wide + i, weights=w, minlength=size)[:size] for w in (p['y'][m], None))
            self.kept[bx, bz] = np.where(count > 0, total / np.maximum(count, 1), np.nan).reshape(self.wide, self.wide).astype(np.float32)
        return self.kept[bx, bz]

    def __call__(self, x, z):
        out = np.full(len(x), np.nan)
        bx, bz = np.floor(x / SIDE).astype(int), np.floor(z / SIDE).astype(int)
        for a, b in set(zip(bx.tolist(), bz.tolist())):
            m = (bx == a) & (bz == b)
            out[m] = self.square(a, b)[((z[m] - b * SIDE + 2) / self.cell).astype(int), ((x[m] - a * SIDE + 2) / self.cell).astype(int)]
        return out


def carriageway(points, ground, usual):
    """The paved width of a street as a polygon, kerb to kerb. Every 2 m the ground is read across
    the street (the middle value of 20 m of its length), and the kerb is the first step up of 6 cm
    or more on each side. Where there is none, the street's own middle width is used."""
    from shapely.geometry import LineString, Polygon

    across = np.arange(-14, 14.01, 0.2)
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
    at = np.linspace(0, along[-1], max(2, int(along[-1] / 2) + 1))
    c = np.column_stack([np.interp(at, along, points[:, 0]), np.interp(at, along, points[:, 1])])
    d = np.gradient(c, axis=0)
    d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]
    side = np.column_stack([-d[:, 1], d[:, 0]])
    spots = c[:, None] + side[:, None] * across[None, :, None]
    heights = ground(spots[..., 0].ravel(), spots[..., 1].ravel()).reshape(len(at), -1)
    kerbs = np.full((len(at), 2), np.nan)
    for k in range(len(at)):
        some = heights[max(0, k - 5) : k + 6]
        line = np.nanmedian(some - np.nanmedian(some[:, 65:76], axis=1)[:, None], axis=0)
        for s, half in enumerate((line[70::-1], line[70:])):
            for i in range(11, len(half) - 6):
                low, up, on = np.nanmin(half[i - 4 : i + 1]), np.nanmedian(half[i + 1 : i + 4]), np.nanmedian(half[i + 3 : i + 7])
                if up - low > 0.055 and on - low > 0.07:
                    kerbs[k, s] = (i + 1) * 0.2
                    break
    middle = [float(np.nanmedian(k)) if np.isfinite(k).sum() > 0.3 * len(k) else usual for k in kerbs.T]
    kerbs = np.where(np.isnan(kerbs) | (np.abs(kerbs - middle) > 1.5), middle, kerbs)
    left, right = c - side * kerbs[:, :1], c + side * kerbs[:, 1:]
    whole = Polygon(np.vstack([left, right[::-1]])).buffer(0)
    return whole if whole.area > 0 else LineString(points).buffer(usual)


STREETS = {'residential': 3.8, 'tertiary': 5.0, 'secondary': 5.5, 'unclassified': 3.8, 'tertiary_link': 3.5, 'secondary_link': 3.5}
COURTS = {'tennis', 'basketball', 'pickleball', 'volleyball', 'padel'}


def barred():
    """Where no trunk stands: building outlines (a courtyard is left open), carriageways, courts,
    pools, runways and taxiways, and a quarter of a metre round them. Kept once worked out."""
    import pickle
    import warnings

    from shapely.geometry import LineString, Polygon

    path = WORK / 'barred.pickle'
    if path.exists() and path.stat().st_mtime > (cloud.CLOUD / 'tiles.json').stat().st_mtime:
        return pickle.loads(path.read_bytes())
    ground, out, wanted = Ground(), {'building': [K.shape(b) for b in K.buildings()], 'street': [], 'court': [], 'pool': [], 'airfield': []}, zone()
    with warnings.catch_warnings():
        warnings.simplefilter('ignore', RuntimeWarning)
        for tags, points in osm().values():
            if not wanted.intersects(LineString(points)):
                continue
            closed_ = len(points) > 3 and (points[0] == points[-1]).all()
            if tags.get('highway') in STREETS:
                out['street'].append(carriageway(points, ground, STREETS[tags['highway']]))
            elif tags.get('leisure') == 'pitch' and closed_ and COURTS & set(tags.get('sport', '').split(';')):
                out['court'].append(Polygon(points).buffer(0))
            elif tags.get('leisure') == 'swimming_pool' and closed_:
                out['pool'].append(Polygon(points).buffer(0))
            elif tags.get('aeroway') in ('runway', 'taxiway') and not closed_:
                out['airfield'].append(LineString(points).buffer(15 if tags['aeroway'] == 'runway' else 5))
    path.write_bytes(pickle.dumps(out))
    return out


# --- what kind of tree -------------------------------------------------------------------------

# The City inventory's names as the kinds of the map, by the start of the Latin name.
NAMES = {
    'oak': ('Quercus',), 'crape': ('Lagerstroemia',), 'conifer': ('Pinus', 'Taxodium', 'Platycladus'), 'sabal': ('Sabal',), 'fan': ('Washingtonia', 'Bismarckia'),
    'flowering': ('Tabebuia', 'Handroanthus', 'Callistemon', 'Jacaranda', 'Koelreuteria', 'Chorisia', 'Albizia'),
    'queen': ('Syagrus',), 'royal': ('Roystonea',), 'coconut': ('Cocos',), 'date': ('Phoenix canariensis', 'Phoenix dactylifera', 'Phoenix reclinata'), 'shrub': ('Dypsis',),
}
PALMS = ('sabal', 'royal', 'coconut', 'queen', 'date', 'fan')
LEAFY = ('oak', 'broadleaf', 'crape', 'flowering', 'conifer')
# The spread of a trunk's crown by the inventory's class of trunk, as a radius in metres.
SPREAD = {'Over 31 Inches': 8, '24-30in': 6.5, '18 to 23 Inches': 5, '13 to 17 Inches': 4, '7 to 12 Inches': 2.8, '1 to 6 Inches': 1.5}


def kind_named(latin):
    return next((k for k, starts in NAMES.items() if (latin or '').startswith(starts)), 'broadleaf')


# The finer names the map has a form of its own for (`species` in src/atlas/flora.ts), by the start of the Latin name. The forests
# are taught on the broad kinds above, for the inventory has too few of most of these to teach.
FINER = {
    'laurel': ('Quercus laurifolia',), 'magnolia': ('Magnolia',), 'camphor': ('Cinnamomum',), 'seagrape': ('Coccoloba',), 'ficus': ('Ficus',),
    'elm': ('Ulmus', 'Dalbergia', 'Platanus', 'Liquidambar', 'Acer', 'Koelreuteria', 'Chorisia', 'Enterolobium'), 'jacaranda': ('Jacaranda', 'Albizia'), 'poinciana': ('Delonix',),
    'pine': ('Pinus',), 'cypress': ('Taxodium', 'Platycladus'), 'norfolk': ('Araucaria',), 'bismarck': ('Bismarckia',), 'foxtail': ('Ptychosperma', 'Wodyetia', 'Adonidia'), 'areca': ('Dypsis',), 'bougainvillea': ('Bougainvillea',),
}


def finer(latin):
    return next((k for k, starts in FINER.items() if (latin or '').startswith(starts)), None)


# Crowns read by eye from the photograph and the lidar side by side, in decimetres east and south of
# the origin: what the inventory, which lists street and park trees, has few or none of. READ_LOW is
# of what stands under 3 m or beneath a crown.
READ = {
    'areca': (
        (-4060, -1749), (-3217, 1372), (-3054, 7787), (-972, 8034), (-679, 7962), (-4, 13896), (95, 5580), (343, 7145), (360, 8079), (408, 8041), (501, 3775), (595, 3699), (766, -389),
        (919, -546), (1038, 627), (1054, 6580), (1081, -3426), (1082, 619), (1125, 6567), (1140, -39), (1232, 6300), (1252, 6375), (1333, 3576), (1342, 11083), (1463, 3462), (1505, 3817),
        (1567, 2835), (1611, 2769), (3128, -1060), (3896, 2587), (3906, 9453), (4626, -726), (5880, -976), (6036, 4762), (6143, -4971), (7429, -270),
    ),
    'coconut': (
        (672, 5200),
    ),
    'date': (
        (-4268, 996), (-3836, -1613), (-3446, 13069), (-1974, 13983), (-1769, 1336), (-1577, 5291), (2, -9821), (432, -6399), (843, 3312), (875, -11846), (885, 3340), (1238, 2292),
        (1308, -2897), (1377, -509), (2100, -3220), (2226, -2602), (2936, -993), (6165, 4458), (8767, 2272),
    ),
    'fan': (
        (-3366, 7888), (-1929, -708), (103, 9085), (937, 14062), (992, 3736), (1056, 4040), (1269, -3547), (1424, -10748), (1577, 5750), (2863, -7383), (3226, 381), (3286, 3488),
        (3819, 557), (4132, 2654), (4258, 520), (4488, 681), (5241, 1084), (5681, 3122), (6587, 815), (6600, 15728), (6621, 638), (6922, 1893), (7080, 549), (7693, 3353),
    ),
    'feather': (
        (-4107, -1279), (-4068, 7218), (-3913, 8654), (-3812, 1048), (-3428, 6509), (-3335, 12676), (-3086, 14143), (-2971, 11363), (-2792, 4767), (-2711, -927), (-2173, 14330),
        (-1692, 11949), (-1542, 6296), (-1524, 6704), (-1339, 14584), (-1097, -1692), (-690, -302), (-154, 5536), (4, 8082), (18, 6331), (35, 8263), (51, 13329), (67, 13157), (86, 8174),
        (114, 13290), (119, 12555), (180, -1148), (183, 1236), (207, 13500), (224, 12411), (267, 12453), (270, 14448), (273, 8688), (273, 9536), (274, -1129), (299, 15036), (376, 15034),
        (406, 7756), (413, 2398), (483, 11259), (489, 1861), (526, 756), (543, 2907), (600, 2201), (656, -10786), (661, -14159), (669, 5116), (708, 8471), (710, 5624), (737, 5365),
        (891, 5148), (899, 12938), (1191, 6807), (1196, -3486), (1213, 5728), (1230, -9448), (1244, 10875), (1264, 10905), (1318, 13190), (1338, -139), (1440, 14006), (1472, 6848),
        (1524, 13647), (1568, 804), (1577, 11343), (1613, 11444), (1637, 11056), (1639, 988), (1698, 51), (1699, 5173), (1707, 96), (1753, 3546), (1844, 11349), (1896, 9678), (1902, 11214),
        (1928, 8645), (1928, 9754), (1941, 9833), (1955, 8489), (1963, 9896), (2149, 6110), (2253, 3532), (2303, -310), (2462, 1998), (2482, 7100), (2524, 3008), (2544, 9891), (2584, 8047),
        (2599, 9952), (2658, 5189), (2848, 10097), (2860, 5965), (2894, 9774), (2934, 10059), (2961, 3393), (3062, 1460), (3114, 4161), (3314, 2303), (3698, 2732), (3725, 10155),
        (3920, 4055), (4017, -204), (4120, 998), (4138, 3987), (4319, 4155), (4630, 1630), (4631, -398), (4744, 1376), (5194, -943), (5291, 2608), (5396, 1119), (5476, 1122), (5533, 3551),
        (5562, 2892), (5575, -2623), (5588, -2597), (5772, 2994), (5786, -2052), (5792, -5025), (5798, -4952), (5818, -4881), (5847, 453), (5894, -5315), (5895, -1840), (5968, -1438),
        (6093, 4757), (6175, -2283), (6297, -4718), (6432, 4797), (6675, -3180), (6808, 935), (6826, 1851), (6834, 1635), (6835, 1544), (6838, 4269), (6846, 1664), (6881, -2662),
        (6966, 2480), (7051, -3246), (7283, -110), (8428, 346), (8464, -403), (8726, 2111), (8826, 1907), (8907, 255), (9280, 791),
    ),
    'leafy': (
        (-4061, 3702), (-3976, 10644), (-3776, 943), (-3367, 13447), (-3292, 6751), (-3224, 10690), (-3030, 10751), (-2792, 5380), (-2774, 5315), (-2657, 12456), (-2636, -800),
        (-2318, 12772), (-2045, 4890), (-1407, 11283), (-1377, 3478), (-1135, 7707), (-1120, -670), (-787, 13369), (-740, 12066), (-185, 12746), (26, 7941), (34, 4369), (40, 7866),
        (41, 3462), (58, 3517), (77, 14565), (108, 3825), (175, 1729), (197, 10332), (202, 361), (235, 10466), (282, 13706), (285, 10027), (300, 8154), (309, 11647), (320, -2168),
        (336, 4106), (350, 8323), (358, 1409), (362, 10869), (365, 1312), (371, 7888), (378, 14389), (382, -347), (438, 10839), (458, -3240), (471, 256), (491, -1147), (492, -1126),
        (509, 11854), (530, 4501), (554, 14151), (618, 12432), (642, 5976), (658, 6771), (695, 6672), (712, -380), (791, -5446), (821, 7513), (838, 8268), (847, 10938), (855, 10872),
        (859, 4822), (861, 1497), (866, -1152), (872, 4854), (890, 875), (910, 4947), (988, 4956), (990, 8033), (1053, 3458), (1060, 14799), (1065, 14040), (1066, 10279), (1084, -3798),
        (1096, 9762), (1110, 860), (1118, 8584), (1187, 3921), (1203, 2249), (1260, 4720), (1266, 7045), (1303, 8702), (1319, 2240), (1360, 5346), (1368, 12307), (1394, 7443), (1408, -5358),
        (1412, 4715), (1464, 5895), (1512, 11898), (1531, 1056), (1535, 573), (1601, 4788), (1604, 7584), (1621, 4645), (1656, 4617), (1658, 13292), (1670, 220), (1682, -15237),
        (1742, 3411), (1796, -10804), (1800, 3674), (1822, 3820), (1830, 11302), (1853, 10761), (1853, 11236), (1891, 1596), (1903, 6486), (1915, 12984), (1938, 8766), (1956, 3236),
        (1967, 5504), (1974, 13326), (1989, 13188), (2002, 1510), (2041, -796), (2042, 351), (2057, 9427), (2060, 12729), (2078, 8474), (2116, 4570), (2122, -102), (2149, 13415),
        (2167, -1155), (2187, 2504), (2192, -9192), (2194, -9258), (2226, -1141), (2244, -652), (2275, 2903), (2366, 8513), (2423, 2919), (2480, 5836), (2508, 5167), (2519, 1597),
        (2536, 9172), (2548, 1428), (2558, 1388), (2608, 7430), (2662, -5996), (2742, 9081), (2810, 3718), (2815, -301), (2853, 5414), (2854, 1330), (2854, 5744), (2908, -3118),
        (2991, 10917), (3064, 2292), (3066, 2610), (3082, 4855), (3105, 5028), (3182, 4936), (3198, 9879), (3252, 10632), (3261, 7072), (3293, 10910), (3299, 2460), (3333, 8312),
        (3365, 5191), (3369, 4535), (3378, 3656), (3388, 3427), (3514, 4987), (3538, 5168), (3670, 14994), (3741, 14983), (3797, 2929), (3833, 10587), (3842, 4904), (3888, 10601),
        (3941, -531), (3984, 6593), (4091, -717), (4116, 14859), (4204, 7502), (4224, 1211), (4400, -1075), (4476, 5649), (4528, -134), (4532, 3626), (4552, -387), (4561, 274), (4588, 4034),
        (4646, 1783), (4720, 529), (4742, 2699), (4765, 457), (4775, -512), (4789, 3560), (4812, 3708), (4820, 3741), (4964, 3392), (4992, 4934), (5098, 3369), (5120, 3294), (5171, 3587),
        (5172, 5978), (5185, -1), (5438, 4968), (5457, 5506), (5471, 3621), (5567, 3948), (5598, 3692), (5652, -7126), (5655, 2217), (5704, 5184), (5766, 977), (5791, -3881), (5819, 2498),
        (5848, 3396), (5855, 5319), (5887, -1939), (5998, -5112), (6079, -3148), (6115, -2746), (6211, 1997), (6272, -558), (6414, 2331), (6434, -4225), (6824, 2185), (6926, -1248),
        (6959, -3463), (6994, -756), (7043, -3008), (7052, 4189), (7252, -3754), (7267, -1884), (7311, 3254), (7376, -2756), (7453, 4052), (7588, -2224), (7658, -2466), (7679, 1445),
        (7913, -1320), (7934, 10422), (8043, -997), (8047, -1100), (8122, 2668), (8732, 1572), (8776, 1541), (9093, 2140), (9180, 1180), (9302, 15641), (10052, 15232), (10674, 12780),
        (10734, 12754), (11486, 10545), (11528, 10408),
    ),
    'sabal': (
        (-877, 14042), (-644, 6345), (180, 6183), (208, 8526), (247, 971), (326, 696), (428, 6272), (449, 8540), (728, -13507), (1463, 7002), (1613, -828), (1864, 2938), (1980, -7799),
        (1998, 11971), (2012, 8980), (2077, 11149), (2078, 3246), (2154, 489), (2479, -8881), (2697, -6862), (2723, 8920), (2746, -171), (2766, -212), (2890, -3929), (3168, 232),
        (3664, 15496), (3960, 442), (4474, 10017), (4556, 8968), (5190, 6083), (5279, -2853), (5282, -1801), (5289, -5935), (5500, 1164), (5523, -1341), (5588, -1357), (5607, 3910),
        (5641, -7055), (5785, -6397), (5937, 3962), (6016, -1458), (6220, 15638), (6517, 1261), (6888, -537), (7118, 15871), (7502, 369), (7763, -715), (7790, -674), (7907, -1018),
        (8036, 2980), (8041, 1668), (8115, 1443),
    ),
    'shrub': (
        (-792, 14133), (523, 1132), (665, 4246), (731, 14638), (781, 11293), (846, -767), (995, 1107), (1038, 14510), (1159, 6990), (1208, 10505), (1375, 8685), (1528, 3302), (1914, 5739),
        (1948, 5737), (2214, 6509), (2526, -2207), (2530, 3597), (2836, -479), (3047, 7454), (3061, 14427), (3208, 7586), (3911, 759), (3951, 1018), (3953, 45), (7894, -660),
    ),
    'thing': (
        (-1386, 3048), (-1341, 3448), (-1054, 3398), (184, 10063), (242, 7360), (254, 9256), (304, 6049), (313, 9467), (336, 13709), (386, 9473), (417, 3925), (435, 3039), (502, 11348),
        (679, -408), (806, 3931), (828, 10469), (929, 2534), (946, 13346), (991, 10969), (1011, 4280), (1131, 143), (1216, 3358), (1334, 12354), (1416, 6567), (1428, 8172), (1514, 216),
        (1521, 1917), (1566, 10004), (1570, 13333), (1573, 2047), (1587, 13638), (1588, 7061), (1594, 2106), (1701, -727), (1797, 202), (1803, 6120), (1836, 6116), (1880, 4910),
        (1880, 6024), (1960, -890), (2016, 9464), (2040, 4657), (2075, 9825), (2087, 13601), (2130, 3819), (2234, 2542), (2286, 4654), (2412, 2577), (2479, 6706), (2533, 4060), (2661, 5030),
        (2737, -361), (2825, 2962), (2854, -391), (2888, -384), (2902, 5509), (2974, 8162), (3123, 5525), (3184, 5355), (3194, 6050), (3340, 8468), (3612, 2119), (3634, 6358), (3943, 72),
        (3948, 1725), (4004, 3389), (4288, 8137), (4293, 162), (4406, 4888), (4488, 4966), (4806, 7009), (4932, 6865), (5438, 2199), (5472, -4190), (5578, -7069), (5800, -1596),
        (6377, 3941), (6463, -3415), (6745, -1894), (7451, 3326), (7508, 15682), (7874, 2107), (8046, 2425), (8055, 15968), (8057, 9220), (8113, 3560), (8350, 1122), (9204, 15968),
    ),
}
# The same for the crowns the forests were least sure of, some eight hundred of them, looked at one by one in the same way. A palm shows
# spokes on both, a stand of areca or banana a rough strip of arching leaves, a leafy crown neither. `bismarck` are the silver fans, and the only
# palms given that name: another short fan palm is as often a cabbage palm.
READ_AGAIN = {
    'date': (
        (-4339, -1484), (-4338, -1691), (-4022, -3049), (-3827, 3896), (-3813, -5732), (-3798, -5674), (-3733, -1739), (-3732, -5140), (-3729, -1627), (-3720, -1515), (-3503,
        -3542), (-3483, 12274), (-3258, 5402), (-3185, 11235), (-3027, 1383), (-3019, -11901), (-2775, -12533), (-2769, -4912), (-2639, 8422), (-2318, -20356), (-2283, 13411),
        (-2168, -736), (-2086, -679), (-2031, -10730), (-1774, -6990), (-1758, -17225), (-1758, -13367), (-1664, -17212), (-1517, -7012), (-1512, 10894), (-1466, -2686),
        (-1448, 6491), (-1226, -2652), (-666, -3710), (-371, -11950), (-227, -12515), (-111, -8553), (-93, -13540), (-10, -12302), (80, 3887), (434, -9980), (472, 9843), (519,
        -3875), (850, -411), (1222, -9362), (1239, 4212), (1914, -10626), (1925, -13500), (1972, -10633), (2338, -2439), (2543, -11103), (3124, 10624), (3155, -2145), (3639,
        -3828), (4003, -450), (4405, 5887), (4457, 6898), (4537, 6252), (4711, 2604), (5547, 3482),
    ),
    'bismarck': (
        (-3366, 7888), (-3243, 5061), (-2772, -7443), (-1929, -708), (-1923, -14402), (-1408, 8644), (-1329, -8236), (-1179, -8796), (-1114, -8679), (-752, -7501), (-566,
        -13112), (662, 302), (937, 14062), (1269, -3547), (1523, -5714), (1971, 4217), (3345, 6031), (4132, 2654), (7693, 3353),
    ),
    'sabal': (
        (-4373, 2115), (-3616, -6000), (-2722, -11446), (-2501, -14977), (-2493, -1910), (-2387, -12151), (-1694, -14991), (-1174, -11745), (-1142, -14353), (-843, -12383),
        (-777, -17730), (-563, 6873), (-142, -9252), (-8, -15397), (5, 7768), (996, -11481), (1307, -12539), (1330, -12470), (1750, -10416), (2285, -6292), (2360, -6870),
        (2549, -8760), (2678, 2534), (2970, -6736), (2987, -12496), (3042, -12416), (4023, -10390), (4075, -10280), (4168, -10085), (6070, -4378),
    ),
    'fan': (
        (-3901, -5184), (-1676, -16343), (3495, -6355), (5584, 1587),
    ),
    'feather': (
        (-4129, -2159), (-4037, 8940), (-3981, 4049), (-3894, 12602), (-3808, 12634), (-3713, 9611), (-3702, 5418), (-3608, 3784), (-3569, 12209), (-3554, 12735), (-3422,
        12978), (-3419, 12335), (-3391, 12774), (-3219, -1204), (-3209, -1818), (-3172, -1281), (-3074, -11451), (-3073, -532), (-2954, -12275), (-2948, -8332), (-2922, -9072),
        (-2913, -12353), (-2768, -12748), (-2732, -8525), (-2622, -4883), (-2605, -7696), (-2565, -1787), (-2460, -9858), (-2436, 13660), (-2431, -20204), (-2362, -20253),
        (-2356, 5005), (-2332, -12722), (-2327, -12351), (-2319, -12507), (-2283, -10975), (-2264, 6479), (-2251, -12735), (-2174, -10718), (-2110, 10524), (-2073, 10277),
        (-1957, -11256), (-1934, -10741), (-1866, -11298), (-1814, -11320), (-1604, 14935), (-1598, 14545), (-1529, -781), (-1497, 6237), (-1415, 15026), (-1256, 6824), (-1121,
        -10752), (-1060, -3669), (-931, -1238), (-900, -17416), (-899, -17269), (-845, -17169), (-815, -463), (-782, -10466), (-704, -10191), (-696, -11211), (-607, -10882),
        (-603, -12578), (-430, -12510), (-422, -7279), (-387, -11294), (-267, 5128), (-131, 10568), (-112, 10610), (421, -10704), (448, 12899), (452, -14142), (868, -10397),
        (897, -10511), (960, 5110), (1218, -1481), (1261, 5865), (1380, 13688), (1618, -5696), (1695, 13193), (1786, 13394), (1828, -5893), (1905, 2946), (1908, -11801), (2047,
        4147), (2140, 2828), (2209, 9745), (2513, 3836), (2557, 3816), (2730, 3295), (2804, 3405), (3271, 1571), (3604, 10319), (3998, -563), (4083, -484), (4177, -9489),
        (4238, -9522), (5197, 1279), (5408, -2630), (5712, 371), (6287, 1942), (6815, -1649), (7260, -3227), (7406, -2469),
    ),
    'areca': (
        (-4074, 7391), (-3997, 7380), (-3450, -2426), (-1112, -2894), (-1074, -3082), (-4256, -1709), (-4156, -1745), (-4047, 7136), (-3725, -5649), (-3431, -2548), (-3209, -1597), (-3116, 5929), (-3074, -10317), (-3072, 6663), (-3034, 7878), (-3000,
        -1512), (-2989, 9996), (-2974, 7266), (-2826, -1525), (-2752, 3734), (-2701, 3839), (-2578, -11627), (-2568, -12054), (-2556, 4191), (-2527, 4491), (-2369, -8392),
        (-2334, -1551), (-2329, -7282), (-2306, -7198), (-2295, -1605), (-2281, -1373), (-2242, 1801), (-2140, 7002), (-2125, 7650), (-2057, -12344), (-1984, 9782), (-1959,
        -11854), (-1860, 2019), (-1766, -12773), (-1717, -13678), (-1624, -13848), (-1556, -8720), (-1533, -13861), (-1531, 2763), (-1515, -8129), (-1514, 8073), (-1500, -984),
        (-1472, -5905), (-1467, -8774), (-1466, 6838), (-1454, -5804), (-1361, 6864), (-1342, 13714), (-1227, -8297), (-1099, -3197), (-1094, 1659), (-1080, -3404), (-1067,
        -1627), (-1066, -3293), (-1051, -1562), (-1033, -3564), (-886, -9756), (-758, -12359), (-719, 10578), (-698, -12183), (-686, -12356), (-672, -5342), (-512, 12546),
        (-508, 13339), (-480, 3942), (-370, -8300), (-233, 2112), (-205, -8785), (-115, -8922), (-69, -867), (-45, -947), (-33, 9686), (-16, -2070), (30, -7003), (68, -732),
        (124, 10077), (135, -12509), (198, -10682), (213, -4464), (352, 1517), (368, 10602), (380, -14056), (403, 10751), (425, 11027), (439, 1522), (506, -14202), (519, 1513),
        (526, -8169), (544, 1672), (704, 8794), (706, -8956), (866, -663), (874, -582), (953, -229), (991, 3120), (1159, 442), (1197, 6215), (1265, -3473), (1283, -5082),
        (1532, 8483), (1624, -2522), (1772, 11732), (1840, 3533), (1902, 5069), (1921, -9862), (1930, 13479), (1938, -6756), (1961, 13542), (2098, 10922), (2114, -2700), (2127,
        -2883), (2162, 9563), (2195, -2532), (2358, 3446), (2383, 1915), (2392, 2013), (2404, 5140), (2557, 6719), (2575, -1888), (3028, 7927), (3073, 5613), (3416, -2388),
        (3764, 6400), (3946, 7969), (3949, 8615), (3950, 8077), (3983, 7821), (4005, 7686), (4031, -258), (4251, 7754), (4315, 3939), (4557, -2137), (4804, 2815), (5052, 1429),
        (5228, -694), (5434, 2016), (5514, 538), (5720, 894), (5879, 2695), (5938, -861), (5961, 4844), (6170, 1601), (6216, 1786), (6324, 2842), (6442, 1846), (6479, -4101),
        (6764, 778), (6833, 864), (6926, 2364),
    ),
    'leafy': (
        (-4365, -18519), (-4359, 1168), (-4253, 2633), (-4158, -1070), (-4083, -1134), (-4033, -2167), (-4000, -1170), (-3995, -2945), (-3987, -4686), (-3962,
        -1469), (-3952, -20129), (-3905, -20188), (-3870, -4683), (-3869, -4360), (-3852, 4327), (-3815, 10034), (-3809, -1727), (-3747, -19810), (-3733, -1235), (-3722, 459),
        (-3683, 9538), (-3652, -4650), (-3524, -20013), (-3510, -7166), (-3499, -545), (-3463, -20114), (-3380, -7037), (-3368, -798), (-3359, -7860), (-3247, -2763), (-3239,
        -344), (-3218, -7083), (-3215, -3204), (-3210, -20119), (-3199, 5338), (-3186, -2602), (-3174, -10360), (-3154, -585), (-3102, 13228), (-3096, 5874), (-3093, 8116),
        (-3088, -1627), (-3076, 7593), (-3071, 13178), (-3064, 9066), (-3061, -7767), (-3054, -8961), (-3025, 6305), (-3006, -4069), (-2875, -4860), (-2871, 10155), (-2845,
        11851), (-2819, -9705), (-2794, 12754), (-2755, 10269), (-2720, 4162), (-2717, -7476), (-2683, -11609), (-2678, 4054), (-2625, 5237), (-2615, 12625), (-2606, -4753),
        (-2559, 10878), (-2548, -3559), (-2547, -8212), (-2516, 13747), (-2483, 1657), (-2476, 7326), (-2433, -10865), (-2428, -2456), (-2372, -482), (-2356, 11088), (-2341,
        10166), (-2330, -8062), (-2306, -3684), (-2296, -7817), (-2286, 14218), (-2284, -7893), (-2274, -9143), (-2249, -8034), (-2243, -7165), (-2223, 10068), (-2222, -13618),
        (-2208, -15198), (-2190, -358), (-2153, 8262), (-2146, -10470), (-2137, -4726), (-2136, 13535), (-2119, -10698), (-2087, -12248), (-2056, -20975), (-2043, -3444),
        (-2011, -5329), (-1975, -10063), (-1959, -3384), (-1949, 13931), (-1928, 12944), (-1902, -9698), (-1856, 3540), (-1822, -3383), (-1788, -7121), (-1759, 5533), (-1722,
        -11922), (-1710, -3375), (-1693, -10065), (-1661, 7449), (-1654, -5099), (-1649, -9855), (-1610, -13545), (-1597, 8111), (-1561, -14255), (-1512, -6524), (-1512, 881),
        (-1503, -1699), (-1499, -10175), (-1495, -11578), (-1493, -6081), (-1466, -12102), (-1424, -14503), (-1420, -11669), (-1419, -6344), (-1300, -7926), (-1264, -13658),
        (-1230, 7102), (-1202, -7973), (-1164, -14682), (-1143, -8023), (-1127, -1527), (-1121, 4906), (-1118, -5325), (-1116, -2117), (-1113, -13404), (-1032, -9431), (-1026, 1611), (-957, 11284), (-917, -8979), (-880, 1261), (-877, -11182), (-785, -10820), (-762, 10660), (-750, -11560), (-740, 12066), (-725,
        10461), (-723, -5679), (-720, 4696), (-679, 12014), (-668, -13930), (-648, 2873), (-648, 3550), (-636, -8446), (-617, 12401), (-593, -11952), (-576, 3581), (-569,
        13181), (-514, 7421), (-501, 8082), (-430, -13318), (-426, -6848), (-381, -1422), (-311, -8066), (-305, 4369), (-271, -6593), (-250, -6231), (-245, 10152), (-221,
        -7691), (-180, -6576), (-131, -11436), (-129, -6213), (-96, 13854), (-87, -1263), (-77, -2823), (-74, -14432), (-70, -2768), (-32, -7402), (-8, 11352), (58, 3517), (68,
        -16752), (109, -11768), (175, 12246), (232, -5142), (260, -3020), (271, 10502), (288, 1651), (299, -4236), (336, -9827), (361, -5000), (368, 11204), (379, -2287), (390,
        -4171), (401, -11211), (403, 13531), (412, -3507), (416, -8883), (418, -5607), (420, -152), (424, -5328), (428, -3213), (432, 2250), (437, -7834), (445, -8176), (450,
        -9516), (456, -13892), (464, 7719), (472, 3649), (484, -11856), (486, -5179), (521, -12450), (539, 6645), (547, 4051), (574, -5640), (595, -10866), (618, 4156), (638,
        -5408), (642, 4209), (648, 8746), (668, -5816), (683, -15068), (718, 11448), (794, -9354), (796, -13474), (821, -717), (844, 13554), (912, -10110), (918, 7750), (927,
        -7074), (987, 2916), (995, -3411), (1047, -13058), (1121, -7011), (1130, 3339), (1186, 7709), (1212, 3276), (1301, 798), (1328, 12451), (1331, -11877), (1382, 1589),
        (1388, 5903), (1390, -8018), (1409, -12199), (1457, -12158), (1463, 14850), (1470, -1525), (1478, -11900), (1518, -3741), (1535, 8629), (1552, -11734), (1580, 10806),
        (1694, -11939), (1695, -8600), (1697, 13376), (1732, 2765), (1766, -11127), (1772, -15067), (1774, -1721), (1810, 9008), (1819, -7167), (1824, -12310), (1827, 9087),
        (1885, -1591), (1897, 7424), (1917, -3430), (1974, 5035), (2000, 9559), (2018, 272), (2033, 7907), (2049, -6159), (2053, 1520), (2060, -4997), (2077, -7383), (2107,
        -3134), (2141, -5065), (2173, 7857), (2190, -6136), (2208, 2719), (2219, 7360), (2306, 5245), (2311, -6970), (2332, 3627), (2368, 5810), (2396, -4410), (2396, 8526),
        (2434, -457), (2466, 8457), (2481, 2322), (2500, -4112), (2537, -5090), (2580, 6999), (2602, 2386), (2612, 7893), (2616, -8651), (2622, -3832), (2774, -3049), (2800,
        -1469), (2814, 6714), (2822, 2346), (2890, -5726), (2969, -6320), (2980, 7993), (3085, 941), (3118, -2290), (3196, 6965), (3198, 1826), (3205, 3114), (3210, -2530),
        (3210, -2358), (3280, -5391), (3497, 25), (3511, 14012), (3512, -4710), (3624, 671), (3697, -4508), (3707, 3601), (3759, 9924), (3784, 3687), (3792, 9830), (3870,
        5016), (3871, -7444), (3909, -394), (3925, -3892), (4068, 7494), (4075, -2278), (4079, -6852), (4095, 7381), (4115, -10238), (4244, 7218), (4306, -1621), (4338, 1107),
        (4375, -5198), (4398, -3627), (4402, 1140), (4472, -2588), (4492, -923), (4560, -2633), (4567, 5807), (4628, -1492), (4669, 5812), (4714, 5269), (4720, 2440), (4781,
        5838), (4873, 3116), (4873, 5870), (4929, 2823), (4981, -2404), (5031, 1588), (5053, 3138), (5119, 6302), (5161, 6433), (5223, 6207), (5269, 6392), (5303, -4686),
        (5305, 3208), (5315, -2560), (5365, 76), (5370, 5984), (5385, 3759), (5584, -3978), (5618, -1865), (5635, -4564), (5660, 3373), (5734, -1709), (5755, -5875), (5869,
        1141), (6124, -3681), (6125, -1493), (6328, 4497), (6378, 102), (6457, 272), (6612, -3938), (6749, -45), (6832, 4075), (6882, -4368), (6928, -4276), (6946, 1021),
        (6992, -1269), (7052, 4189), (7166, -2855), (7203, -2566), (7228, 15630), (7376, -2756), (7383, -2687), (7744, 3557), (7767, -1443), (8090, 2917), (8127, 910), (8229,
        210), (8589, 15876), (8704, 15868), (10205, 11422), (11411, 13431), (12063, 13064),
    ),
    'thing': (
        (-2934, -7032), (-1662, -17626), (-200, -18562), (22, -18468), (85, -18361), (4368, -8306), (5994, -2848),
    ),
}
READ_LOW = {
    'shrub': (
        (13, 8126), (64, 7404), (68, 7436), (82, 4957), (82, 13231), (108, 1627), (110, 12426), (133, 9213), (147, 13826), (165, 3979), (192, 3949), (248, 13327), (276, 5930), (278, 6745),
        (290, 10491), (298, 1653), (373, 6700), (455, 2191), (455, 11907), (456, 14528), (464, 5862), (486, 3827), (488, 13527), (517, 4571), (530, 7936), (540, 10973), (574, 12724),
        (589, 12873), (606, -718), (705, 3435), (748, 142), (750, 11636), (753, 1281), (812, 5170), (826, 1545), (854, -628), (859, 13268), (870, 9330), (895, 12333), (907, 14514),
        (916, 11913), (918, 6608), (960, 12530), (1001, 1191), (1028, 13215), (1056, 2314), (1058, -91), (1063, 4954), (1085, 10206), (1091, 13500), (1102, -969), (1109, 3459),
        (1204, 12910), (1222, -830), (1277, 12145), (1282, -780), (1302, 1769), (1350, 12412), (1360, 1213), (1369, 9752), (1380, 10364), (1390, 8875), (1433, 13905), (1437, 13732),
        (1453, 13853), (1474, 8963), (1486, 5592), (1526, 9811), (1573, 9192), (1586, -959), (1614, 4836), (1627, -86), (1635, 4616), (1677, -88), (1679, 3277), (1717, 5599), (1790, 3908),
        (1806, 3862), (1893, 4452), (1908, 9136), (1912, 1062), (1914, 4533), (1940, 4313), (1960, 3525), (1964, 4346), (2153, 1921), (2159, 1893), (2271, 3157), (2520, 572),
    ),
    'thing': (
        (170, 933), (210, 692), (239, 2415), (240, 2463), (518, 2481), (537, 14235), (574, 6536), (787, 6996), (809, -656), (879, 8980), (1132, 13634), (1306, 8475), (1348, 14924),
        (1349, 14992), (1399, 11189), (1490, 8692), (1513, 1498), (1550, 2441), (1553, 2180), (1560, 6282), (1585, 870), (1676, -364), (1697, 14794), (1751, 478), (1795, 2666),
        (1801, 14758), (1895, -835), (2195, 1291), (2463, 2278),
    ),
}


def inventory():
    """The City's street and park trees: place, Latin name, trunk class and height where given."""
    out = []
    for f in json.loads((K.CACHE / 'city-trees.geojson').read_text())['features']:
        p = f['properties']
        if not (p['commonname'] or '').startswith(('Unknown', 'Planting')):
            x, z = L.scene(*np.array(f['geometry']['coordinates']))
            feet = p['height'] if p['datasource'] == 'City of Tampa' else 0
            out.append({'x': float(x), 'z': float(z), 'latin': p['species'] or p['commonname'], 'kind': kind_named(p['species']), 'spread': SPREAD.get(p['dbhrange']), 'height': feet * 0.3048})
    return out


def matched(trees, listed):
    """Which crown each inventory tree is, one to one: the nearest that is also about the right
    size. The inventory's places are up to about 5 m out. A pair is kept with its strain; one under
    1.4 is good enough to learn from."""
    from scipy.optimize import linear_sum_assignment
    from scipy.spatial import cKDTree

    cost = np.full((len(listed), len(trees)), 1e3, np.float32)
    near = cKDTree([(t['x'], t['z']) for t in trees])
    for i, c in enumerate(listed):
        for j in near.query_ball_point((c['x'], c['z']), 14):
            t = trees[j]
            away, r = math.hypot(t['x'] - c['x'], t['z'] - c['z']), max(t['radius'], 0.5)
            palm = c['kind'] in PALMS
            if away > max(5.5, 0.75 * r + 2.5) or t['smooth'] > 0.35 or t['height'] < (4 if palm else 1.2) or palm and (t['base'] < 0.3 * t['height'] or r > (4.5 if c['kind'] == 'date' else 3.5)):
                continue
            strain = away / (2.5 + 0.5 * r)
            if palm:
                strain += 1.2 * abs(math.log(r / (3.5 if c['kind'] == 'date' else 2.0)))
            elif c['spread']:
                strain += 0.8 * abs(math.log(r / c['spread']))
            if c['height']:
                strain += 0.8 * abs(math.log(max(t['height'], 1) / (c['height'] * 1.1)))
            cost[i, j] = strain
    return [(i, j, float(cost[i, j])) for i, j in zip(*linear_sum_assignment(cost)) if cost[i, j] < 900]


def traits(t):
    """What the classifier is shown of a crown: its form from the lidar, its colour from the air."""
    tone, mean, light = [int(t['tone'][i : i + 2], 16) for i in (1, 3, 5)], t['mean'], t['light']
    a, b, h, r = sum(tone) / 3 + 1, sum(mean) / 3 + 1, t['height'], t['radius']
    return [
        h, r, r / h, t['base'], t['base'] / h, h - t['base'], (h - t['base']) / r, t['wide'] / r, t['round'], t['rim'], *t['waves'], t['narrow'] / t['long'],
        t['edge'], t['middle'], t['uneven'], t['uneven'] / h, t['smooth'], t['multi'], t['returns'], t['bright'], t['only'], t['dense'], t['through'], *t['levels'], t['roof'], t['wet'], t['ground'],
        *(v / a for v in tone), a, *(v / b for v in mean), b, *light, (light[2] - light[0]) / (light[1] + 1), t['leafy'], t['grain'], t['fit'],
    ]


def found():
    """Every crown found, once: where two squares each kept the same one, the larger stays."""
    from scipy.spatial import cKDTree

    trees = []
    for path in sorted((WORK / 'crowns').glob('*.json')):
        trees += [t | {'square': path.stem} for t in json.loads(path.read_text()) if 'tone' in t]
    double = set()
    for a, b in cKDTree([(t['x'], t['z']) for t in trees]).query_pairs(6):
        s, t = trees[a], trees[b]
        if s['square'] != t['square'] and (s['layer'] == 'under') == (t['layer'] == 'under'):
            small, large = sorted((s, t), key=lambda q: q['radius'])
            if math.hypot(s['x'] - t['x'], s['z'] - t['z']) < 0.6 * large['radius'] and abs(s['height'] - t['height']) < 0.35 * large['height']:
                double.add(a if s is small else b)
    return [t for n, t in enumerate(trees) if n not in double]


def by_eye(trees):
    """The crowns read by eye, as (crown, kind): the nearest within a metre of each place noted."""
    from scipy.spatial import cKDTree

    out, taken = [], set()
    # What was read the second time stands over what was read the first.
    for layers, notes in ((('tree',), READ_AGAIN), (('tree',), READ), (('low', 'under'), READ_LOW)):
        some = [t for t in trees if t['layer'] in layers]
        near = cKDTree([(t['x'], t['z']) for t in some])
        fresh = []
        for kind, places in notes.items():
            for x, z in places:
                away, n = near.query((x / 10, z / 10))
                if away < 1 and id(some[n]) not in taken:
                    if kind == 'bismarck':
                        some[n]['silver'] = True
                    fresh.append((some[n], 'fan' if kind == 'bismarck' else kind))
        taken |= {id(t) for t, _ in fresh}
        out += fresh
    return out


def forest(samples, kinds):
    from sklearn.ensemble import ExtraTreesClassifier

    return ExtraTreesClassifier(600, class_weight='balanced', min_samples_leaf=2, max_features=0.4, n_jobs=2, random_state=7).fit(np.array([traits(t) for t in samples]), kinds)


def coarse(kind):
    """Broad-leaved trees are told apart later, and from the inventory alone; so are the palms with
    feathered fronds."""
    return 'leafy' if kind in LEAFY else 'feather' if kind in ('queen', 'royal', 'coconut') else kind


def guess(trees, first, second):
    """Kind and certainty of each crown: first what sort of plant it is, then which broad-leaved tree."""
    x = np.array([traits(t) for t in trees])
    sort, leaf = first.predict_proba(x), second.predict_proba(x)
    at = list(first.classes_).index('leafy')
    names = [k for k in first.classes_ if k != 'leafy'] + list(second.classes_)
    odds = np.hstack([np.delete(sort, at, 1), sort[:, [at]] * leaf])
    return names, odds


def lessons(trees):
    """Everything there is to learn from: the crowns read by eye and those the inventory names, each
    as (crown, kind, which of the two). Also the inventory's trees with their crowns and strain."""
    listed, upper = inventory(), [t for t in trees if t['layer'] != 'under']
    pairs = [(listed[i], upper[j], strain) for i, j, strain in matched(upper, listed)]
    return [(t, k, 'eye') for t, k in by_eye(trees)] + [(t, c['kind'], 'city') for c, t, strain in pairs if strain < 1.4], pairs


def teach(known):
    """The two forests: what sort of plant (from all), and which broad-leaved tree (from the inventory)."""
    first = forest([t for t, _, _ in known], [coarse(k) for _, k, _ in known])
    leaves = [(t, k) for t, k, who in known if who == 'city' and k in LEAFY]
    return first, forest([t for t, _ in leaves], [k for _, k in leaves])


def trial(known, folds=5):
    """How often the forests are right about trees they were not shown. The island is cut into 150 m
    squares and each fifth of the squares is guessed from the other four, so that no tree is guessed
    from its neighbours in the same row. Returns true and guessed kinds with who named them."""
    fold = np.array([(int(t['x'] // 150) * 7 + int(t['z'] // 150) * 13) % folds for t, _, _ in known])
    out = []
    for f in range(folds):
        rest, held = [k for k, g in zip(known, fold) if g != f], [k for k, g in zip(known, fold) if g == f]
        if held:
            names, odds = guess([t for t, _, _ in held], *teach(rest))
            out += [(k, names[o.argmax()], float(o.max()), who) for (_, k, who), o in zip(held, odds)]
    return out


def table(pairs):
    """A confusion table: the true kinds down, the guesses across."""
    kinds = sorted({a for a, *_ in pairs} | {b for _, b, *_ in pairs})
    lines = ['true \\ guess'.ljust(13) + ''.join(k[:8].rjust(9) for k in kinds) + '      all']
    for a in kinds:
        row = [sum(p[0] == a and p[1] == b for p in pairs) for b in kinds]
        if sum(row):
            lines.append(a.ljust(13) + ''.join(str(n or '.').rjust(9) for n in row) + str(sum(row)).rjust(9))
    return '\n'.join(lines)


def leafiest(odds):
    """Which broad-leaved tree: a name only when it has nearly half of what the broad-leaved share."""
    share = {k: odds.get(k, 0) for k in LEAFY}
    best = max(share, key=share.get)
    return best if share[best] > 0.45 * sum(share.values()) else 'broadleaf'


def feathered(t):
    """Which palm with feathered fronds: a royal stands tall and wide on a bare trunk, a coconut is
    wide, open and yellow-green, and the rest are queens."""
    red, green, blue = (int(t['tone'][i : i + 2], 16) for i in (1, 3, 5))
    if t['height'] >= 11.5 and t['radius'] >= 2.3 and t['base'] >= 6.5:
        return 'royal'
    if t['radius'] >= 2.3 and red - blue > 55 and red >= green - 6 and t['height'] < 13:
        return 'coconut'
    return 'queen'


def named(trees):
    """Give each crown its kind, its species where that is known, how sure the classifier is, and
    where the kind comes from. The inventory's name wins where its tree was found and the crown
    does not plainly look like something else, then what was read by eye, then the classifier."""
    known, pairs = lessons(trees)
    names, odds = guess(trees, *teach(known))
    palm = np.isin(names, ('sabal', 'fan', 'date', 'feather'))
    leafy = np.isin(names, LEAFY)
    for t, o in zip(trees, odds):
        # The broad-leaved kinds stand together against each other sort: five names among them must not lose to one palm with fewer odds than theirs.
        best = names[int(np.where(leafy, o, 0).argmax() if o[leafy].sum() >= np.where(leafy, 0, o).max() else np.where(leafy, 0, o).argmax())]
        t |= {'kind': feathered(t) if best == 'feather' else best, 'sure': float(o.max()), 'palm': float(o[palm].sum()), 'junk': float(o[names.index('thing')]), 'named': 'classifier'}
        if best in LEAFY:
            t['sure'] = float(o[leafy].sum()) * 0.6 + float(o.max()) * 0.4
        t['leafiest'] = leafiest(dict(zip(names, o)))
        if best in LEAFY:
            t['kind'] = t['leafiest']
    for t, kind, who in known:
        if who == 'eye':
            t |= {'kind': t['leafiest'] if kind == 'leafy' else feathered(t) if kind == 'feather' else kind, 'named': 'photo:county-aerial-2023'}
    for c, t, strain in pairs:
        wants = c['kind'] in PALMS
        if strain < 1.5 and t['named'] == 'classifier' and (t['palm'] > 0.25 if wants else t['palm'] < 0.6 and t['junk'] < 0.6):
            t |= {'kind': c['kind'], 'species': c['latin'], 'named': 'city-trees'}
    for t in trees:
        if t['kind'] == 'fan' and 'species' not in t:
            if t.get('silver'):
                t['species'] = 'Bismarckia nobilis'
            elif t['height'] < 11:
                t['kind'] = 'sabal'
            else:
                t['species'] = 'Washingtonia robusta'
    under_one_crown(trees, listed=inventory(), taken=pairs)
    laurels(trees, pairs)
    return known


def under_one_crown(trees, listed, taken):
    """The inventory has the trunks, and the lidar the crowns, and where several trees have grown into one crown, or the
    inventory's place is a little out, a trunk is left over. It names the crown it stands under where nothing better has, the
    crown is large enough for a tree of its class, and what the forests saw there is not plainly another sort of plant."""
    from scipy.spatial import cKDTree

    upper = [t for t in trees if t['layer'] == 'tree' and t['named'] == 'classifier' and t['height'] > 3]
    near, used = cKDTree([(t['x'], t['z']) for t in upper]), {(c['x'], c['z']) for c, _, strain in taken if strain < 1.5}
    for c in listed:
        if (c['x'], c['z']) in used:
            continue
        palm, best = c['kind'] in PALMS, None
        for n in near.query_ball_point((c['x'], c['z']), 9):
            t = upper[n]
            away = math.hypot(t['x'] - c['x'], t['z'] - c['z']) / max(t['radius'], 1)
            if away < (1.1 if palm else 0.85) and t['named'] == 'classifier' and (t['palm'] > 0.5 and 0.5 < t['radius'] < 4.5 if palm else t['palm'] < 0.4 and t['junk'] < 0.4 and t['radius'] > 0.45 * (c['spread'] or 2)):
                best = min(best or (9, n), (away, n))
        if best:
            upper[best[1]].update(kind=c['kind'], species=c['latin'], named='city-trees')


def laurels(trees, pairs):
    """Which of the oaks nobody has named are laurel oaks: the inventory has 465 live oaks and 130 laurel oaks, and a third
    forest is taught on those that were found. A laurel oak stands about half as tall again for its width. Tried on trees it was not
    shown it puts a laurel before a live oak 84 times in 100, but there are few of them, so of those called laurel here
    about half are: they are drawn upright and dense because their crowns are so, and `named` stays `classifier`."""
    from sklearn.ensemble import ExtraTreesClassifier

    known = [(t, c['latin'].startswith('Quercus laur')) for c, t, strain in pairs if strain < 1.6 and c['latin'].startswith('Quercus')]
    forest_ = ExtraTreesClassifier(500, class_weight='balanced', min_samples_leaf=3, max_features=0.4, n_jobs=2, random_state=1).fit(np.array([traits(t) for t, _ in known]), [k for _, k in known])
    some = [t for t in trees if t['kind'] == 'oak' and 'species' not in t]
    for t, odds in zip(some, forest_.predict_proba(np.array([traits(t) for t in some]))[:, 1]):
        if odds > 0.52 and t['height'] > 1.9 * t['radius'] and t['height'] > 7:
            t['laurel'] = float(odds)


# --- where each stands -------------------------------------------------------------------------


def rings(name, key):
    """Outlines another script has written, if it has: the pools of grounds-2026.json, for one."""
    path = K.DATA / name
    return [r for r in json.loads(path.read_text()).get(key, [])] if path.exists() else []


def rows_of(name, key):
    """The rows of a layer, whether the file keeps them in a list or in a note about them."""
    path = K.DATA / name
    got = json.loads(path.read_text()).get(key, []) if path.exists() else []
    return next(v for v in got.values() if isinstance(v, list) and v and isinstance(v[0], dict)) if isinstance(got, dict) else got


def dry_land():
    """The land as the shore of today draws it (shore-2026.json), a hand inside its walls, and the far landing's own; and the lengths of
    its shore where things grow in the water's edge."""
    import shapely
    from shapely.geometry import LineString, Polygon

    old = [Polygon(r).buffer(0) for r in cloud.shore()]
    stretches = rings('shore-2026.json', 'stretches')
    if not stretches:
        return shapely.union_all(old), shapely.Point(1e6, 1e6)
    round_, lines = defaultdict(list), []
    for s in stretches:
        line = np.column_stack(L.scene(*np.array(s['line']).T))
        round_[s['ring']] += line.tolist()
        if s['kind'] in ('mangrove', 'riprap', 'beach', 'bank'):
            lines.append(LineString(line))
    land = shapely.union_all([Polygon(r).buffer(0) for r in round_.values()])
    return shapely.union_all([land.buffer(-0.4)] + [r for r in old if r.intersection(land).area < 0.2 * r.area]), shapely.union_all(lines)


class Places:
    """Answers whether a trunk can stand somewhere: not in a building, on a street, on a court, in
    a pool or on a runway, and on dry land, all as the map draws them today. Inside a building's outline it can where the lidar shows
    a real courtyard: open ground at least 1.5 m from the walls. `soft` are the walks and the paving of the lots, where a trunk
    stands only if there is no bare ground close by."""

    def __init__(self, room=0.35):
        import shapely
        from shapely.geometry import LineString, Polygon

        def areas(rows, key='ring'):
            return [Polygon(K.metres(r[key]), [K.metres(h) for h in r.get('holes') or [] if len(h) > 3]).buffer(0) for r in rows if len(r[key]) > 3]

        out = barred()
        roads = areas(rows_of('streets-2026.json', 'roads')) or out['street']
        pools = out['pool'] + areas(rings('grounds-2026.json', 'pools'))
        courts = out['court'] + areas([r for r in rings('fields-2026.json', 'grounds') if r['kind'] in ('court', 'carpet', 'clay', 'mat', 'slab')])
        sheds = areas([r['footprint'] for r in rings('outbuildings-2026.json', 'buildings')])
        # A measured roof is wider than the outline of its house by the eaves, and often by a porch the outline leaves out.
        roofs = areas([f for b in json.loads((K.DATA / 'roofs-2026.json').read_text())['buildings'].values() for f in b.get('faces', []) if f.get('kind') != 'parapet'])
        walks = [LineString(K.metres(r['line'])).buffer(r['width'] / 2, cap_style='flat') for r in rows_of('streets-2026.json', 'sidewalks') if len(r['line']) > 1]
        self.shapely, self.ground, self.open = shapely, Ground(), {}
        self.built = shapely.union_all(out['building'] + sheds + roofs)
        # A shed has no courtyard, and nothing stands through a roof.
        self.deep = shapely.union_all(out['building']).buffer(-1.5).difference(shapely.union_all(sheds + roofs).buffer(room))
        self.paved = shapely.union_all(roads + courts + out['airfield'] + pools).buffer(room)
        self.soft = shapely.union_all(walks + areas([r for r in rings('grounds-2026.json', 'paving') if r.get('use') != 'pool-deck']))
        self.walls = self.built.buffer(room)
        self.land, self.wild = dry_land()
        self.coast = self.land.boundary.buffer(30) if not rings('shore-2026.json', 'stretches') else shapely.Point(1e6, 1e6).buffer(1)
        for g in (self.deep, self.paved, self.walls, self.land, self.coast, self.soft):
            shapely.prepare(g)

    def bare(self, x, z):
        """Whether bare ground was seen there: within 1.2 m for dry land, and as an opening at
        least a metre and a half wide for a courtyard."""
        near, clear = np.zeros(len(x), bool), np.zeros(len(x), bool)
        bx, bz = np.floor(x / SIDE).astype(int), np.floor(z / SIDE).astype(int)
        for key in set(zip(bx.tolist(), bz.tolist())):
            if key not in self.open:
                seen = np.isfinite(self.ground.square(*key))
                self.open[key] = ndi.distance_transform_edt(~seen) * 0.2 < 1.2, ndi.binary_opening(ndi.binary_closing(seen, iterations=2), np.ones((8, 8), bool))
            m = (bx == key[0]) & (bz == key[1])
            j, i = ((z[m] - key[1] * SIDE + 2) / 0.2).astype(int), ((x[m] - key[0] * SIDE + 2) / 0.2).astype(int)
            near[m], clear[m] = self.open[key][0][j, i], self.open[key][1][j, i]
        return near, clear

    def free(self, x, z, wading=False):
        x, z = np.asarray(x, float), np.asarray(z, float)
        inside = self.shapely.contains_xy
        near, clear = self.bare(x, z)
        walls = inside(self.walls, x, z) & ~(inside(self.deep, x, z) & clear)
        dry = inside(self.land, x, z) & (near | ~inside(self.coast, x, z))
        return ~walls & ~inside(self.paved, x, z) & (dry | wading)

    def nearest(self, x, z, reach, wading=False):
        """The nearest place to (x, z) where a trunk can stand, no farther than `reach`, or nothing."""
        steps = np.arange(0.25, reach + 0.25, 0.25)
        far = np.concatenate([[0.0]] + [np.full(max(8, int(2 * math.pi * q / 0.4)), q) for q in steps])
        turn = np.concatenate([[0.0]] + [np.linspace(0, 2 * math.pi, max(8, int(2 * math.pi * q / 0.4)), endpoint=False) for q in steps])
        px, pz = x + far * np.cos(turn), z + far * np.sin(turn)
        ok = self.free(px, pz, wading)
        if not ok.any():
            return None
        # A verge or a bed close by is likelier than a hole in a walk.
        bare = ok & ~self.shapely.contains_xy(self.soft, px, pz)
        n = bare.argmax() if bare.any() and far[bare.argmax()] < far[ok.argmax()] + 1.6 else ok.argmax()
        return float(px[n]), float(pz[n])


def poles():
    """Where the utility and street light poles stand, from the City's lists."""
    out = []
    for name in ('city-poles-teco', 'city-lights-city', 'city-lights-owned', 'city-lights-private', 'city-lights-teco'):
        for f in json.loads((K.CACHE / f'{name}.geojson').read_text())['features']:
            if (f.get('geometry') or {}).get('type') == 'Point':
                out.append(L.scene(*np.array(f['geometry']['coordinates'][:2])))
    return np.array(out, float)


def hedges():
    """The strips that barriers-2026.json already draws as hedges, a little widened."""
    import shapely
    from shapely.geometry import LineString

    lines = [LineString(np.column_stack(L.scene(*np.array(b['line']).T))).buffer(b.get('width', 1) / 2 + 0.3, cap_style='flat') for b in rings('barriers-2026.json', 'barriers') if b['kind'] == 'hedge' and len(b['line']) > 1]
    whole = shapely.union_all(lines)
    shapely.prepare(whole)
    return whole


def sorted_out(trees):
    """Drop what is not a plant or is drawn elsewhere, and settle what is a shrub and what a tree."""
    import shapely
    from scipy.spatial import cKDTree

    pole, hedge, wanted = cKDTree(poles()), hedges(), zone()
    x, z = np.array([t['x'] for t in trees]), np.array([t['z'] for t in trees])
    inside, clipped, near = shapely.contains_xy(wanted, x, z), shapely.contains_xy(hedge, x, z), pole.query(np.column_stack([x, z]))[0]
    why, kept = defaultdict(int), []
    for t, here, strip, away in zip(trees, inside, clipped, near):
        palm, h, r = t['kind'] in PALMS, t['height'], t['radius']
        sure = t['named'] != 'classifier'
        reason = (
            'outside' if not here
            else 'thing' if t['kind'] == 'thing' or t['junk'] > 0.45 and not sure
            else 'smooth under a crown' if t['layer'] == 'under' and (t['smooth'] > 0.35 or t['narrow'] < 0.22 * t['long'])
            else 'limb' if t['layer'] == 'under' and h > 2.5 and (t['base'] > 0.35 * h or r < 0.8)
            else 'hedge' if strip and h < 4.5 and not palm
            else 'pole' if away < 1.5 and r < 1.3 and h > 5 and not palm and not sure
            else 'scrap' if r < 0.5 or (r < 0.8 and h > 4 and not palm)
            else ''
        )
        why[reason or 'kept'] += 1
        if reason:
            continue
        if t['kind'] == 'areca':
            t['species'] = 'Dypsis lutescens'
        elif t['kind'] == 'shrub' and h > 4.5 or t['kind'] == 'shrub' and r > 4:
            t['kind'] = 'broadleaf'
        elif not sure and h < 3 and (not palm or t['sure'] < 0.4):
            t['kind'] = 'shrub'
            t.pop('species', None)
        elif t['layer'] == 'under' and palm:
            t['kind'] = 'shrub' if h < 3 else t['leafiest']
            t.pop('species', None)
        kept.append(t)
    big = [t for t in kept if t['radius'] > 2 and t['layer'] == 'tree']
    tree, out = cKDTree([(t['x'], t['z']) for t in big]), []
    for t in kept:
        sliver = t['layer'] == 'tree' and t['radius'] < 1.1 and t['kind'] not in PALMS and t['height'] > 3 and t['named'] != 'city-trees'
        if sliver and any(math.hypot(b['x'] - t['x'], b['z'] - t['z']) < b['radius'] + 0.6 for b in (big[i] for i in tree.query_ball_point((t['x'], t['z']), 14))):
            why['sliver'] += 1
        else:
            out.append(t)
    print('sorted:', dict(why))
    return out


def standing_out(t, label, surface, x0, z0):
    """A palm that comes up through lower trees and was taken as their top: a round head 1.1 to
    2.2 m in radius that drops by almost half its height on every side. Returns the palm and what
    is left of the crown, or nothing."""
    j, i = int((t['pz'] - z0) / CELL), int((t['px'] - x0) / CELL)
    window = slice(max(0, j - 24), j + 25), slice(max(0, i - 24), i + 25)
    around, own = surface[window], label[window] == t['label']
    peak = np.unravel_index(np.where(own, around, 0).argmax(), around.shape)
    top = float(around[peak])
    pieces = ndi.label((around > 0.74 * top) & own)[0]
    head = pieces == pieces[peak]
    area = head.sum() * CELL**2
    r = math.sqrt(area / math.pi)
    if not 1.1 < r < 2.2:
        return None
    ring = ndi.binary_dilation(head, iterations=5) & ~ndi.binary_dilation(head, iterations=2)
    low = float(np.median(around[ring]))
    jj, ii = np.nonzero(head)
    polar = ((jj - jj.mean()) ** 2 + (ii - ii.mean()) ** 2).sum() * CELL**4 + area * CELL**2 / 6
    rest = own & ~ndi.binary_dilation(head, iterations=2)
    if low > 0.6 * top or area**2 / (2 * math.pi * polar) < 0.965 or (own & ring).sum() < 0.45 * ring.sum() or rest.sum() * CELL**2 < 5:
        return None
    palm = {k: v for k, v in t.items() if k not in ('trunk', 'species')} | {
        'x': x0 + (window[1].start + ii.mean() + 0.5) * CELL, 'z': z0 + (window[0].start + jj.mean() + 0.5) * CELL, 'height': top, 'radius': r, 'base': 0.8 * top,
        'kind': 'fan' if top >= 13 else 'sabal', 'named': 'classifier', 'sure': 0.5,
    }
    if top >= 13:
        palm['species'] = 'Washingtonia robusta'
    height = float(np.percentile(around[rest], 97))
    return palm, t | {'height': height, 'base': min(t['base'], 0.6 * height)}


def clumps(t, mask, surface, x0, z0, each=7.0):
    """A stand of areca, or a bed, as clumps of about `each` square metres, side by side over all the ground it covers."""
    j, i = np.nonzero(mask)
    n = max(1, int(round(len(j) * CELL**2 / each)))
    if n < 2:
        return [t | {'x': x0 + (i.mean() + 0.5) * CELL, 'z': z0 + (j.mean() + 0.5) * CELL, 'radius': math.sqrt(len(j) * CELL**2 / math.pi), 'height': float(np.percentile(surface[j, i], 90))}]
    # Spread evenly: each new middle where the ground is farthest from those there are, and then all of them settled.
    spots = np.column_stack([j, i]).astype(float)
    middle = [spots[np.hypot(*(spots - spots.mean(0)).T).argmax()]]
    away = np.full(len(spots), np.inf)
    for _ in range(n - 1):
        away = np.minimum(away, np.hypot(*(spots - middle[-1]).T))
        middle.append(spots[away.argmax()])
    middle = np.array(middle)
    for _ in range(8):
        whose = np.hypot(spots[:, None, 0] - middle[:, 0], spots[:, None, 1] - middle[:, 1]).argmin(1)
        middle = np.array([spots[whose == k].mean(0) if (whose == k).any() else middle[k] for k in range(n)])
    out = []
    for k in range(n):
        m = whose == k
        if m.sum() * CELL**2 < 1:
            continue
        top = float(np.percentile(surface[j[m], i[m]], 90))
        # A clump reaches a little into the next, so that no light shows between them.
        out.append({q: v for q, v in t.items() if q != 'trunk'} | {'x': x0 + (middle[k][1] + 0.5) * CELL, 'z': z0 + (middle[k][0] + 0.5) * CELL, 'radius': 1.15 * math.sqrt(m.sum() * CELL**2 / math.pi), 'height': top, 'base': min(t['base'], 0.4)})
    return out


def parted(trees):
    """Palms planted close together come out of the watershed as one wide or long crown, and a tall
    one among lower trees as their top. Cut those into single palms, one to each top of the
    surface, every part keeping the ground nearest it. A stand of areca is a wall of leaves, and is filled with clumps
    that touch, each as tall as the wall is there."""
    from skimage.feature import peak_local_max

    out, groups = [], defaultdict(list)
    for t in trees:
        slim, r = t['narrow'] / t['long'], t['radius']
        screen = t['kind'] == 'areca' and r > 1.6
        close = t['kind'] in PALMS and (r > 3.4 and t['kind'] != 'date' or r > 4.3 or r > 1.9 and slim < 0.68)
        # How far apart two heads of the kind stand at the least: a date palm's leaves are four meters long.
        apart = 3.0 if t['kind'] == 'date' else 1.7 if t['kind'] in ('sabal', 'fan') else 2.5 if t['height'] > 10 else 2.0
        if t['layer'] == 'tree' and (screen or close or t['kind'] not in PALMS and t['height'] > 10):
            groups[t['square']].append((t, screen, close, apart))
        else:
            # Under a tall tree the laser saw no outline, and one clump of areca is no wider than another.
            out.append(t | {'radius': min(t['radius'], 2.2)} if t['kind'] == 'areca' else t)
    for name, some in groups.items():
        raster = np.load(WORK / 'crowns' / f'{name}.npz')
        label, surface = raster['label'], raster['surface']
        soft = ndi.gaussian_filter(surface, 1.5)
        x0, z0 = (int(v) * SIDE - EDGE for v in (name[:5], name[5:]))
        for t, screen, several, apart in some:
            if screen:
                out += clumps(t, label == t['label'], surface, x0, z0)
                continue
            if not several:
                out += standing_out(t, label, surface, x0, z0) or [t]
                continue
            mask = label == t['label']
            tops = peak_local_max(np.where(mask, soft, 0), min_distance=int(apart / CELL), threshold_abs=0.5 * t['height'], exclude_border=False)[: max(1, round((t['radius'] / apart) ** 2))]
            j, i = np.nonzero(mask)
            whose = np.hypot(j[:, None] - tops[:, 0], i[:, None] - tops[:, 1]).argmin(1) if len(tops) else np.zeros(len(j), int)
            parts = [m for m in (whose == k for k in range(max(1, len(tops)))) if m.sum() * CELL**2 > 3]
            if len(parts) < 2:
                out.append(t)
                continue
            for m in parts:
                x, z, top = x0 + (i[m].mean() + 0.5) * CELL, z0 + (j[m].mean() + 0.5) * CELL, float(surface[j[m], i[m]].max())
                one = {k: v for k, v in t.items() if k != 'trunk'} | {'x': x, 'z': z, 'radius': min(math.sqrt(m.sum() * CELL**2 / math.pi), 3.0), 'height': top, 'base': t['base'] * top / t['height']}
                if t['kind'] in ('royal', 'coconut', 'queen') and t['named'] != 'city-trees':
                    one['kind'] = feathered(one)
                if 'trunk' in t and math.hypot(t['trunk'][0] - x, t['trunk'][1] - z) < 1.2:
                    one['trunk'] = t['trunk']
                out.append(one)
    return out


def ashore(trees):
    """Mangroves: low, dense, broad-leaved growth on ground the tide reaches, within 15 m of the water."""
    import shapely
    from shapely.geometry import Polygon

    land = shapely.union_all([Polygon(r).buffer(0) for r in cloud.shore()])
    mapped = [Polygon(p) for tags, p in osm().values() if tags.get('wetland') == 'mangrove' and len(p) > 3]
    edge, marsh = land.boundary, shapely.union_all([m.buffer(0) for m in mapped])
    dry, wild = dry_land()
    shapely.prepare(dry)
    firm = dry.buffer(0.3)
    shapely.prepare(firm)
    for t in trees:
        spot = shapely.Point(t['x'], t['z'])
        if t['named'] == 'classifier' and t['kind'] not in PALMS and t['kind'] != 'areca' and t['height'] < 9 and (marsh.contains(spot) or t['ground'] < 0.6 and edge.distance(spot) < 15):
            # What looks like growth in the water off a seawall is the rim of a dock, a boat under its cover or a lift.
            if not marsh.contains(spot) and wild.distance(spot) > 14:
                t['afloat'] = not dry.contains(spot)
                continue
            t['kind'] = 'mangrove'
            t.pop('species', None)
        elif t['kind'] in ('shrub', 'areca') and not firm.contains(spot):
            t['afloat'] = True


# What has no trunk of its own to lean from: the whole plant moves.
LOW = ('shrub', 'areca')


def footing(places, t):
    """Where the trunk of a plant can stand nearest to where it was seen, or nothing."""
    wading = t['kind'] == 'mangrove'
    x, z = t.get('trunk') or (t['x'], t['z'])
    reach = 0.6 if t['kind'] == 'shrub' else max(1.5, min(1.15 * t['radius'], t['height'] * (0.32 if t['kind'] in PALMS else 0.5)))
    spot = places.nearest(x, z, reach, wading)
    # The trunk may have been seen where the walls are now known to be. Then it is looked for about the crown.
    if spot and t.get('trunk') and math.hypot(spot[0] - t['x'], spot[1] - t['z']) > max(reach, 1.05 * t['radius']):
        spot = places.nearest(t['x'], t['z'], reach, wading) or spot
    return spot


def placed(trees):
    """Stand each where something can stand. The crown stays where the lidar has it; `trunk` is
    given when it was seen, or when the middle of the crown is over a roof, a street or water: then the tree
    reaches out from the verge, the bank or the bed. A tree of boughs can lean over by half its height and a palm by a third
    (src/atlas/flora.ts, placing), so no trunk is stood farther off than that."""
    places, out, lost = Places(), [], defaultdict(int)
    for t in trees:
        if t.get('afloat'):
            lost['dock or boat'] += 1
            continue
        x, z = t.get('trunk') or (t['x'], t['z'])
        spot = footing(places, t)
        if not spot:
            lost[t['kind']] += 1
            continue
        t['id'] = f"tre-{round(t['x'] * 10)}-{round(t['z'] * 10)}"
        moved = math.hypot(spot[0] - x, spot[1] - z)
        if t['kind'] in LOW:
            t['x'], t['z'] = spot
            t.pop('trunk', None)
        elif moved > 0.05:
            t |= {'trunk': spot, 'moved': True}
        out.append(t)
    print('nowhere to stand:', dict(lost))
    return out


def bare(tone):
    """Whether the color read for a low plant is that of a deck, a terrace or mulch: too pale for leaves, or gray, for a
    leaf has clearly less blue in it than green, even in the shade."""
    r, g, b = (int(tone[i : i + 2], 16) for i in (1, 3, 5))
    blue = 1 - b / max(g, 1)
    return r + g + b > 560 or blue < 0.12 or r >= g and blue < 0.2 and r + g + b > 450


def bedded(trees):
    """The low planting found by `bed`, as shrubs, but for what is a hedge with a record of its own, a car or a pot on paving, the foot
    of a fence, or already there as a shrub or as the leaves of a tree that hang to the ground."""
    import shapely
    from scipy.spatial import cKDTree
    from shapely.geometry import LineString

    low = [t for t in trees if t['base'] < 1 and t['height'] < 9]
    there, places, hedge = cKDTree([(t['x'], t['z']) for t in low]), Places(0.15), hedges()
    # Where the photograph shows plain leaves in the open, with no tree over them, paving was read too wide: the island of a drive, a bed at a
    # patio. Under a tree what is green there is the tree, and what stands on the paving is a car.
    over = cKDTree([(t['x'], t['z']) for t in trees if t['height'] > 3])
    wide = [t['radius'] for t in trees if t['height'] > 3]
    leaves = lambda c: (lambda r, g, b: 2 * g - r - b)(*(int(c['tone'][i : i + 2], 16) for i in (1, 3, 5))) >= 20 and not any(math.hypot(over.data[i][0] - c['x'], over.data[i][1] - c['z']) < wide[i] + 0.8 for i in over.query_ball_point((c['x'], c['z']), 13))
    rail = shapely.union_all([LineString(K.metres(b['line'])).buffer(0.55) for b in rings('barriers-2026.json', 'barriers') if b['kind'] != 'hedge' and len(b['line']) > 1])
    shapely.prepare(rail)
    why, out = defaultdict(int), []
    for f in sorted((WORK / 'beds').glob('*.json')):
        some = json.loads(f.read_text())
        if not some:
            continue
        x, z = np.array([c['x'] for c in some]), np.array([c['z'] for c in some])
        free, soft, clipped, fenced = places.free(x, z), *(shapely.contains_xy(g, x, z) for g in (places.soft, hedge, rail))
        for c, ok, paved, strip, line in zip(some, free, soft, clipped, fenced):
            taken = any(math.hypot(low[i]['x'] - c['x'], low[i]['z'] - c['z']) < low[i]['radius'] + 0.35 * c['radius'] for i in there.query_ball_point((c['x'], c['z']), 7))
            reason = 'hedge' if strip else 'paving' if paved and not leaves(c) else 'nowhere to stand' if not ok else 'fence' if line and c['radius'] < 0.8 else 'there already' if taken else 'pale' if bare(c['tone']) else ''
            why[reason or 'kept'] += 1
            if not reason:
                out.append(c | {'id': f"tre-{round(c['x'] * 10)}-{round(c['z'] * 10)}", 'layer': 'low', 'kind': 'shrub', 'base': 0.0, 'named': 'photo:county-aerial-2023'})
    print('low planting:', dict(why))
    return out


NOTE = (
    'Every tree and larger shrub seen by the 2025 lidar on Davis Islands and where its bridges land on Bayshore. Present day only. '
    '`at` is the middle of the crown and `radius` that of a circle of the same area; `base` is the height above the ground of the lowest leaves over most of the crown. '
    '`trunk` is where the trunk stands when that is not the middle of the crown: seen in the lidar, or, with `moved`, the nearest place that is not roof, street, court, pool or water. '
    '`named` says where `kind` comes from and `sure` how much of the classifier agreed. One without `tone` grows under a tree, where the photograph does not see it, or is so thin that what was read is the pale ground beneath it. '
    'The photograph is about two years older than the lidar: where they differ the lidar was followed.'
)
SOURCES = {
    'usgs-lidar-2025': {
        'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'date': '2025', 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.',
        'method': 'Heights of unclassified returns above the bare ground on a 0.25 m grid, without roofs and wires, cut into crowns by a watershed whose basins are joined while the dip between them is slight and the whole is round. A bed of low plants, 0.25 to 2.5 m high, is given as clumps of about 3 square meters.',
    },
    'county-aerial-2023': {
        'title': 'Hillsborough County aerial photograph, 2023 service (flown November 2022 to January 2023)', 'url': 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials_2023_WGS/ImageServer', 'date': '2022-12', 'research': 'src-3207',
        'rights': 'Terms of reuse not stated: only positions and colors measured from it are kept.', 'method': '`tone` is the middle color of the sunlit quarter of a crown, moved for the lean of tall things. Also read by eye to tell kinds apart.',
    },
    'city-trees': {
        'title': 'City of Tampa GIS, tree inventory', 'url': 'https://arcgis.tampagov.net/arcgis/rest/services/Sustainability/TreeSustainability/FeatureServer/0', 'fetched': '2026-12-23', 'rights': 'City of Tampa public GIS data.',
        'method': 'Street and park trees matched one to one to the crowns nearest in place and size: names for those, and lessons for the classifier.',
    },
    'classifier': {'title': 'Random forests taught on the inventory and on crowns read by eye', 'method': 'scripts/scene/trees.py. Shown the form of the crown in the lidar and its color in the photograph.'},
}


def record(t):
    at, trunk = K.lonlat([(t['x'], t['z']), t.get('trunk') or (t['x'], t['z'])])
    r = {'id': t['id'], 'at': at, 'height': round(t['height'], 1), 'radius': round(t['radius'], 1), 'base': round(max(0, min(t['base'], t['height'] - 0.5)), 1), 'kind': finer(t.get('species')) or ('laurel' if 'laurel' in t else t['kind'])}
    if t.get('species'):
        r['species'] = t['species']
    # So pale a crown is thin, and what was read is the drive, the roof or the pool under it. The silver palms are that pale themselves.
    if t['layer'] != 'under' and (t.get('silver') or sum(int(t['tone'][i : i + 2], 16) for i in (1, 3, 5)) / 3 < 186):
        r['tone'] = t['tone']
    if trunk != at:
        r['trunk'] = trunk
    if t.get('moved') and 'trunk' in r:
        r['moved'] = True
    r |= {'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'measured', 'named': t['named']}
    if t['named'] == 'classifier':
        r['sure'] = round(t['laurel'] if 'laurel' in t else t['sure'], 2)
    return r


def through_roofs(rows):
    """The ids of the few plants whose foot comes out well inside a measured roof: a mast, a cooling tower, a sail."""
    import shapely
    from shapely.geometry import Polygon

    faces = [f for b in json.loads((K.DATA / 'roofs-2026.json').read_text())['buildings'].values() for f in b.get('faces', []) if f.get('kind') != 'parapet']
    roofs = [Polygon(np.column_stack(L.scene(*np.array(f['ring']).T))).buffer(0).buffer(-1.2) for f in faces]
    tree = shapely.STRtree(roofs)
    feet = shapely.points(np.column_stack(L.scene(*np.array([r.get('trunk') or r['at'] for r in rows]).T)))
    return {rows[i]['id'] for i in tree.query(feet, predicate='within')[0]}


def write():
    trees = found()
    known = named(trees)
    published(parted(sorted_out(trees)))
    pairs = trial(known)
    print('\nHeld-out crowns, sort of plant\n' + table([(coarse(a) if a in PALMS or a in LEAFY else a, coarse(b), p) for a, b, p, _ in pairs]))
    print('\nHeld-out inventory trees\n' + table([p for p in pairs if p[3] == 'city']))


def same_names(records):
    """A plant keeps the id it had in the file that is written over, though it now stands a hand to a side: what was put right by
    hand speaks of it by that id (data/scene/places)."""
    from scipy.spatial import cKDTree

    path = K.DATA / 'trees-2026.json'
    before = {r['id']: r['at'] for r in json.loads(path.read_text())['trees']} if path.exists() else {}
    free = [key for key in before if key not in records]
    fresh = [key for key in records if key not in before]
    if not free or not fresh:
        return records
    here, near = np.column_stack(L.scene(*np.array([records[k]['at'] for k in fresh]).T)), cKDTree(np.column_stack(L.scene(*np.array([before[k] for k in free]).T)))
    renamed, given = {}, set()
    for away, n, k in sorted((away, int(n), k) for (away, n), k in zip(zip(*near.query(here)), fresh) if away < 1.2):
        if n not in given:
            given.add(n)
            renamed[k] = free[n]
    return {renamed.get(k, k): r | {'id': renamed.get(k, k)} for k, r in records.items()}


def adrift(rows):
    """Names what was put right by hand for a plant that is not on file any more, and what stands there now. A plant that moved has another
    name, and its row has to be pointed at that one; where there is none the row is dropped. scripts/compile-scene.mjs takes neither until then."""
    import re

    known, at = {r['id'] for r in rows}, np.column_stack(L.scene(*np.array([r['at'] for r in rows]).T))
    lost = 0
    for path in [K.DATA / 'grounds-by-hand-2026.json', *sorted((K.DATA / 'places').glob('*.json'))]:
        place = json.loads(path.read_text())
        place = place.get('grounds', place)
        known_here = known | {r['id'] for r in place.get('grown', [])}
        for r in [*place.get('misread', []), *place.get('plants', [])]:
            spot = re.match(r'tre-(-?\d+)-(-?\d+)$', r['id'])
            if not spot or r['id'] in known_here:
                continue
            away = np.hypot(*(at - np.array([int(n) / 10 for n in spot.groups()])).T)
            near = [f"{rows[i]['id']}, {rows[i]['kind']} of {rows[i]['height']} m, {away[i]:.1f} m off" for i in np.argsort(away)[:3] if away[i] < 2.5]
            print(f"{path.name}: {r['id']} ({r['why']}) names no plant.", 'Now there: ' + '; '.join(near) if near else 'Nothing stands there now.')
            lost += 1
    if lost:
        raise SystemExit(f'{lost} rows put right by hand name no plant: point them at the one that stands there, or drop them')


def stand():
    """One of the files the plants stand by was written again: the coast, a pool, a shed, a street. Takes the plants as they are on
    file, moves only the trunks that now stand wrong, and leaves out what can stand nowhere near."""
    path = K.DATA / 'trees-2026.json'
    file = json.loads(path.read_text())
    places, rows, gone = Places(), file['trees'], []
    inside = places.shapely.contains_xy
    at, foot = (np.column_stack(L.scene(*np.array([r.get(key) or r['at'] for r in rows]).T)) for key in ('at', 'trunk'))
    wading = np.array([r['kind'] == 'mangrove' for r in rows])
    wrong = inside(places.walls, *foot.T) & ~inside(places.deep, *foot.T) | inside(places.paved, *foot.T) | ~inside(places.land, *foot.T) & ~wading
    for i in np.flatnonzero(wrong):
        r = rows[i]
        spot = footing(places, r | {'x': at[i, 0], 'z': at[i, 1], 'trunk': tuple(foot[i]) if 'trunk' in r else None})
        if not spot:
            gone.append(r['id'])
        elif r['kind'] in LOW:
            r['at'] = K.lonlat([spot])[0]
        else:
            r |= {'trunk': K.lonlat([spot])[0], 'moved': True}
    file['trees'] = [r for r in rows if r['id'] not in set(gone)]
    file['counts'] = counted(file['trees'])
    K.write('trees-2026.json', file)
    print(int(wrong.sum()), 'stood wrong,', len(gone), 'of them have nowhere to stand:', gone)
    adrift(file['trees'])


def counted(rows):
    from collections import Counter

    return {'trees': len(rows), 'kind': dict(Counter(r['kind'] for r in rows).most_common()), 'named': dict(Counter(r['named'] for r in rows).most_common()), 'trunk seen': sum('trunk' in r and 'moved' not in r for r in rows), 'trunk moved': sum('moved' in r for r in rows)}


def published(trees):
    """Stands them and writes the file."""
    ashore(trees)
    stood = placed(trees)
    records = {r['id']: r for r in map(record, [*bedded(stood), *stood])}
    for key in through_roofs(list(records.values())):
        del records[key]
    records = same_names(records)
    rows = sorted(records.values(), key=lambda r: (-r['at'][1], r['at'][0]))
    counts = counted(rows)
    K.write('trees-2026.json', {'period': 'present', 'built': time.strftime('%Y-%m-%d'), 'note': NOTE, 'sources': SOURCES, 'counts': counts, 'trees': rows})
    print(json.dumps(counts, indent=1))
    adrift(rows)


# --- checks ------------------------------------------------------------------------------------

# Trees over about 3 m counted by eye in the photograph in five blocks of 70 m by 70 m, before
# this script's own count was seen: the block's north-west corner and the number.
COUNTED = {'south residential': (-250, 320, 35), 'southeast residential': (560, 0, 24), 'old oaks north of center': (100, 100, 40), 'south, mixed': (0, 1000, 41), 'oak street': (100, -700, 47)}


def check():
    import shapely
    from shapely.geometry import Polygon

    rows = json.loads((K.DATA / 'trees-2026.json').read_text())['trees']
    foot, crown = (np.column_stack(L.scene(*np.array([r.get(key) or r['at'] for r in rows]).T)) for key in ('trunk', 'at'))
    kind, height, radius = np.array([r['kind'] for r in rows]), np.array([r['height'] for r in rows]), np.array([r['radius'] for r in rows])
    out = barred()
    land = shapely.union_all([Polygon(r).buffer(0) for r in cloud.shore()])
    print(len(rows), 'plants;', len(rows) - len({r['id'] for r in rows}), 'ids twice')
    for name in ('building', 'street', 'court', 'pool', 'airfield'):
        inside = shapely.contains_xy(shapely.union_all(out[name]), *foot.T)
        print(f'standing in a {name}:', int(inside.sum()), [rows[i]['id'] for i in np.flatnonzero(inside)[:12]])
    courts = [f for f in rings('features-2026.json', 'features') if f['kind'] == 'pitch' and 'tennis' in json.dumps(f)]
    for f in courts:
        court = Polygon(K.metres(f.get('ring') or f['at'])).buffer(0)
        print('tennis court', f['id'], 'trunks', int(shapely.contains_xy(court, *foot.T).sum()), 'crown centres', int(shapely.contains_xy(court, *crown.T).sum()))
    wet = ~shapely.contains_xy(land, *foot.T)
    print('off the land:', int(wet.sum()), 'of which mangrove', int((wet & (kind == 'mangrove')).sum()))
    trees = (kind != 'shrub') & (height >= 3)
    for name, (x, z, count) in COUNTED.items():
        here = trees & (crown[:, 0] >= x) & (crown[:, 0] < x + 70) & (crown[:, 1] >= z) & (crown[:, 1] < z + 70)
        print(f'{name}: {here.sum()} trees, {count} by eye, {here.sum() / count - 1:+.0%}; {here.sum() / 0.49:.0f} a hectare')
    old = json.loads((K.DATA / 'canopy-2026.json').read_text())['trees']
    from scipy.spatial import cKDTree

    spots, near = np.column_stack(L.scene(*np.array([t['at'] for t in old]).T)), cKDTree(crown)
    hull = shapely.MultiPoint(spots).convex_hull
    hits, better = 0, []
    for t, spot in zip(old, spots):
        some = [i for i in near.query_ball_point(spot, 12) if math.hypot(*(crown[i] - spot)) < max(radius[i], 1) + 0.5]
        hits += bool(some)
        better += [abs(max(height[i] for i in some) - t['height'])] if some else []
    here = shapely.contains_xy(hull, *crown.T)
    print(f'round the Village: canopy-2026 has {len(old)} crowns, {hits} of them under a crown here (heights {np.median(better):.1f} m apart in the middle); here {int((here & trees).sum())} trees and {int((here & ~trees).sum())} shrubs in the same area')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what in ('crowns', 'beds', 'write', 'stand', 'check'):
        {'crowns': crowns, 'beds': beds, 'write': write, 'stand': stand, 'check': check}[what]()
    else:
        raise SystemExit(__doc__)
