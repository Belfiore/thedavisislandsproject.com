"""Every tree and large shrub on Davis Islands and at its bridge landings, from the 2025 lidar.

  python scripts/scene/trees.py crowns [bx bz]   find the crowns, 100 m square by square (two workers)
  python scripts/scene/trees.py write            name them, stand them, write data/scene/trees-2026.json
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

    out = []
    for layers, notes in ((('tree',), READ), (('low', 'under'), READ_LOW)):
        some = [t for t in trees if t['layer'] in layers]
        near = cKDTree([(t['x'], t['z']) for t in some])
        for kind, places in notes.items():
            for x, z in places:
                away, n = near.query((x / 10, z / 10))
                if away < 1:
                    out.append((some[n], kind))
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
    for t, o in zip(trees, odds):
        best = names[int(o.argmax())]
        t |= {'kind': feathered(t) if best == 'feather' else best, 'sure': float(o.max()), 'palm': float(o[palm].sum()), 'junk': float(o[names.index('thing')]), 'named': 'classifier'}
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
            t['species'] = 'Bismarckia nobilis' if t['radius'] > 2 and t['height'] < 11 else 'Washingtonia robusta'
    return known


# --- where each stands -------------------------------------------------------------------------


def rings(name, key):
    """Outlines another script has written, if it has: the pools of grounds-2026.json, for one."""
    path = K.DATA / name
    return [r for r in json.loads(path.read_text()).get(key, [])] if path.exists() else []


class Places:
    """Answers whether a trunk can stand somewhere: not in a building, on a street, on a court, in
    a pool or on a runway, and on dry land. Inside a building's outline it can where the lidar shows
    a real courtyard: open ground at least 1.5 m from the walls."""

    def __init__(self, room=0.3):
        import shapely
        from shapely.geometry import Polygon

        out = barred()
        pools = out['pool'] + [Polygon(K.metres(r['ring'])).buffer(0) for r in rings('grounds-2026.json', 'pools')]
        self.shapely, self.ground, self.open = shapely, Ground(), {}
        self.built = shapely.union_all(out['building'])
        self.deep = self.built.buffer(-1.5)
        self.paved = shapely.union_all(out['street'] + out['court'] + out['airfield'] + pools).buffer(room)
        self.walls = self.built.buffer(room)
        self.land = shapely.union_all([Polygon(r).buffer(0) for r in cloud.shore()])
        self.coast = self.land.boundary.buffer(30)
        for g in (self.deep, self.paved, self.walls, self.land, self.coast):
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
        return (float(px[ok.argmax()]), float(pz[ok.argmax()])) if ok.any() else None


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
            t |= {'kind': 'shrub', 'species': 'Dypsis lutescens'}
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


def parted(trees):
    """Palms planted close together come out of the watershed as one wide or long crown, and a tall
    one among lower trees as their top. Cut those into single palms, one to each top of the
    surface, every part keeping the ground nearest it. A long screen of areca is cut into clumps."""
    from skimage.feature import peak_local_max

    out, groups = [], defaultdict(list)
    for t in trees:
        slim, r = t['narrow'] / t['long'], t['radius']
        screen = t.get('species') == 'Dypsis lutescens' and r > 2.2
        close = t['kind'] in PALMS and (r > 3.4 and t['kind'] != 'date' or r > 4.5 or r > 1.9 and slim < 0.68)
        if t['layer'] == 'tree' and (screen or close or t['kind'] not in PALMS and t['height'] > 10):
            groups[t['square']].append((t, screen or close, 2.2 if screen else 1.7))
        else:
            out.append(t)
    for name, some in groups.items():
        raster = np.load(WORK / 'crowns' / f'{name}.npz')
        label, surface = raster['label'], raster['surface']
        soft = ndi.gaussian_filter(surface, 1.5)
        x0, z0 = (int(v) * SIDE - EDGE for v in (name[:5], name[5:]))
        for t, several, apart in some:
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
    for t in trees:
        spot = shapely.Point(t['x'], t['z'])
        if t['named'] == 'classifier' and t['kind'] not in PALMS and t['height'] < 9 and (marsh.contains(spot) or t['ground'] < 0.6 and edge.distance(spot) < 15):
            t['kind'] = 'mangrove'
            t.pop('species', None)


def placed(trees):
    """Stand each where something can stand. The crown stays where the lidar has it; `trunk` is
    given when it was seen, or when the middle of the crown is over a roof, a street or water."""
    places, out, lost = Places(), [], defaultdict(int)
    for t in trees:
        wading = t['kind'] == 'mangrove'
        x, z = t.get('trunk') or (t['x'], t['z'])
        reach = 0.6 if t['kind'] == 'shrub' else max(1.5, 1.05 * t['radius'])
        spot = places.nearest(x, z, reach, wading)
        if not spot:
            lost[t['kind']] += 1
            continue
        moved = math.hypot(spot[0] - x, spot[1] - z)
        if t['kind'] == 'shrub':
            t['x'], t['z'] = spot
            t.pop('trunk', None)
        elif moved > 0.05:
            t |= {'trunk': spot, 'moved': True}
        out.append(t)
    print('nowhere to stand:', dict(lost))
    return out


NOTE = (
    'Every tree and larger shrub seen by the 2025 lidar on Davis Islands and where its bridges land on Bayshore. Present day only. '
    '`at` is the middle of the crown and `radius` that of a circle of the same area; `base` is the height above the ground of the lowest leaves over most of the crown. '
    '`trunk` is where the trunk stands when that is not the middle of the crown: seen in the lidar, or, with `moved`, the nearest place that is not roof, street, court, pool or water. '
    '`named` says where `kind` comes from and `sure` how much of the classifier agreed. A shrub without `tone` grows under a tree, where the photograph does not see it. '
    'The photograph is about two years older than the lidar: where they differ the lidar was followed.'
)
SOURCES = {
    'usgs-lidar-2025': {
        'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'date': '2025', 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.',
        'method': 'Heights of unclassified returns above the bare ground on a 0.25 m grid, without roofs and wires, cut into crowns by a watershed whose basins are joined while the dip between them is slight and the whole is round.',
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
    r = {'id': f"tre-{round(t['x'] * 10)}-{round(t['z'] * 10)}", 'at': at, 'height': round(t['height'], 1), 'radius': round(t['radius'], 1), 'base': round(min(t['base'], t['height'] - 0.5), 1), 'kind': t['kind']}
    if t.get('species'):
        r['species'] = t['species']
    if t['layer'] != 'under':
        r['tone'] = t['tone']
    if trunk != at:
        r['trunk'] = trunk
    if t.get('moved'):
        r['moved'] = True
    r |= {'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'measured', 'named': t['named']}
    if t['named'] == 'classifier':
        r['sure'] = round(t['sure'], 2)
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
    from collections import Counter

    trees = found()
    known = named(trees)
    trees = parted(sorted_out(trees))
    ashore(trees)
    records = {r['id']: r for r in map(record, placed(trees))}
    for key in through_roofs(list(records.values())):
        del records[key]
    rows = sorted(records.values(), key=lambda r: (-r['at'][1], r['at'][0]))
    counts = {'trees': len(rows), 'kind': dict(Counter(r['kind'] for r in rows).most_common()), 'named': dict(Counter(r['named'] for r in rows).most_common()), 'trunk seen': sum('trunk' in r and 'moved' not in r for r in rows), 'trunk moved': sum('moved' in r for r in rows)}
    K.write('trees-2026.json', {'period': 'present', 'built': time.strftime('%Y-%m-%d'), 'note': NOTE, 'sources': SOURCES, 'counts': counts, 'trees': rows})
    print(json.dumps(counts, indent=1))
    pairs = trial(known)
    print('\nHeld-out crowns, sort of plant\n' + table([(coarse(a) if a in PALMS or a in LEAFY else a, coarse(b), p) for a, b, p, _ in pairs]))
    print('\nHeld-out inventory trees\n' + table([p for p in pairs if p[3] == 'city']))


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
    if what in ('crowns', 'write', 'check'):
        {'crowns': crowns, 'write': write, 'check': check}[what]()
    else:
        raise SystemExit(__doc__)
