"""The public streets as they are: carriageways curb to curb, curbs, sidewalks, paths, paint, stop signs.

  python scripts/scene/streets.py layers [part of]   the lidar near the streets as rasters, a square at a time
  python scripts/scene/streets.py edges              where the asphalt ends on either side of every street
  python scripts/scene/streets.py roads              the carriageways with their junctions, medians and islands
  python scripts/scene/streets.py walks              sidewalks and the paths of the parks
  python scripts/scene/streets.py paint [part of]    the painted lines
  python scripts/scene/streets.py                    put it together, write data/scene/streets-2026.json
  python scripts/scene/streets.py look x0 z0 x1 z1 out.jpg [what]    draw the result over the photograph

Everything on the way is kept in .local/streets, which Git ignores.

How it is read. The lidar of January 2025 sends back a strong pulse from grass, a middling one from
concrete, a weak one from asphalt and a very strong one from road paint, and it does so under the
trees and in the shade as well. It also shows the curb as a step. So the lidar finds the edges and
most of the paint, and the County's photograph (8 cm, November 2022 to January 2023) gives the
colors and the fine paint the lidar is too coarse for. Every street is unrolled along its middle
line, the best edge on either side is found over its whole length at once, and the corners of the
junctions take the radius that fits the step best.
"""
import json
import math
import pickle
import sys
import time
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import cv2
import numba
import numpy as np
import shapely
from scipy import ndimage as nd
from scipy.sparse import diags
from scipy.sparse.linalg import spsolve
from shapely import STRtree, contains_xy, prepare
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud as K  # noqa: E402
import common as C  # noqa: E402

WORK = Path('.local/streets')
LAY = WORK / 'lay'
SIDE, PAD, CELL = 100, 3, 0.1
N = int((SIDE + 2 * PAD) / CELL)
PUBLIC = ('residential', 'tertiary', 'secondary', 'tertiary_link', 'secondary_link', 'unclassified')
FEATURES = next(p for p in (C.DATA / 'features-2026.json', Path('../../data/scene/features-2026.json')) if p.exists())


# ---------------------------------------------------------------- the lidar as rasters


@lru_cache(maxsize=40)
def rows_of(bx, bz):
    found = [np.fromfile(p, K.KIND) for p in sorted((K.CLOUD / f'{bx:+05d}{bz:+05d}').glob('*.bin'))]
    return np.concatenate(found) if found else np.zeros(0, K.KIND)


def returns(bx, bz):
    """Every return of one square and its margin, in centimetres from the square's corner."""
    found = []
    for ax in (-1, 0, 1):
        for az in (-1, 0, 1):
            r = rows_of(bx + ax, bz + az)
            x, z = r['x'].astype(np.int32) + ax * 10000, r['z'].astype(np.int32) + az * 10000
            m = (x >= -PAD * 100) & (x < (SIDE + PAD) * 100) & (z >= -PAD * 100) & (z < (SIDE + PAD) * 100)
            r = r[m]
            found.append((x[m], z[m], (r['y'] / 100).astype(np.float32), r['c'], r['r'] & 15, r['i']))
    return dict(zip(('x', 'z', 'y', 'c', 'of', 'i'), (np.concatenate(v) for v in zip(*found))))


def layer(bx, bz):
    """Ground height in millimetres, strength of the returns, how many there are, and what stands on
    the ground, on a raster of 0.1 m. Kept on disk."""
    path = LAY / f'{bx:+05d}{bz:+05d}.npz'
    if path.exists():
        return 0
    p = returns(bx, bz)
    if len(p['x']) < 2000:
        return 0
    k = ((p['z'] + PAD * 100) // 10).clip(0, N - 1) * N + ((p['x'] + PAD * 100) // 10).clip(0, N - 1)
    blur = nd.gaussian_filter

    def count(m, v=None):
        return np.bincount(k[m], weights=None if v is None else v[m].astype(float), minlength=N * N).astype(np.float32).reshape(N, N)

    floor = p['c'] == 2
    n, y = count(floor), count(floor, p['y'])
    base = None
    for s in (3, 8, 25, 80):  # the sharpest height there is, a blunter one where the ground is hidden
        a, b = blur(y, s), blur(n, s)
        v = np.where(b > 1e-4, a / np.maximum(b, 1e-4), np.nan)
        base = v if base is None else np.where(np.isnan(base), v, base)
    base = np.nan_to_num(base, nan=float(np.median(p['y'][floor])) if floor.any() else 0)
    up = p['y'] - base.ravel()[k]
    low = (np.abs(up) < 0.12) & ((p['c'] == 2) | (p['c'] == 1))
    n, y = count(low), count(low, p['y'])
    a, b = blur(y, 1.3), blur(n, 1.3)
    h = np.where(b > 2e-3, a / np.maximum(b, 1e-6), base)
    # A pulse that met leaves on its way down comes back weaker, so it counts for little.
    one, shared = low & (p['of'] == 1), low & (p['of'] != 1)
    a = blur(count(one, p['i']) + 0.03 * count(shared, np.minimum(p['i'] * 1.6, 240)), 1.2)
    b = blur(count(one) + 0.03 * count(shared), 1.2)
    i = np.where(b > 5e-4, a / np.maximum(b, 1e-6), 0)
    over = (up > 0.5) & (up < 3)
    LAY.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        path, h=np.clip(h * 1000, -32000, 32000).astype(np.int16), i=i.clip(0, 255).astype(np.uint8),
        w=np.clip(blur(count(low), 2) * 255, 0, 255).astype(np.uint8), o=np.clip(blur(count(over), 2) * 255, 0, 255).astype(np.uint8))
    return 1


@lru_cache(maxsize=60)
def kept(bx, bz):
    path = LAY / f'{bx:+05d}{bz:+05d}.npz'
    return dict(np.load(path)) if path.exists() else None


def lidar_at(name, q):
    """A lidar raster at points (.., 2) of the scene, bilinear, nan where there is none."""
    q = np.asarray(q, float)
    flat = q.reshape(-1, 2)
    out = np.full(len(flat), np.nan, np.float32)
    at = np.floor(flat / SIDE).astype(int)
    for bx, bz in np.unique(at, axis=0):
        a = kept(int(bx), int(bz))
        if a is None:
            continue
        m = (at[:, 0] == bx) & (at[:, 1] == bz)
        out[m] = nd.map_coordinates(a[name].astype(np.float32), [(flat[m, 1] - bz * SIDE + PAD) / CELL - 0.5, (flat[m, 0] - bx * SIDE + PAD) / CELL - 0.5], order=1, mode='nearest')
    return out.reshape(q.shape[:-1])


def lidar_window(name, x0, z0, m):
    """A lidar raster cut straight from the squares: m by m cells from a corner in whole metres."""
    out = np.zeros((m, m), np.float32)
    side = int(SIDE / CELL)
    c0, r0, rim = int(round(x0 / CELL)), int(round(z0 / CELL)), int(PAD / CELL)
    for bx in range(c0 // side, (c0 + m - 1) // side + 1):
        for bz in range(r0 // side, (r0 + m - 1) // side + 1):
            a = kept(bx, bz)
            if a is None:
                continue
            c, r = bx * side - c0, bz * side - r0
            a0, a1, b0, b1 = max(r, 0), min(r + side, m), max(c, 0), min(c + side, m)
            out[a0:a1, b0:b1] = a[name][a0 - r + rim:a1 - r + rim, b0 - c + rim:b1 - c + rim]
    return out


def photo_at(q, year='2023'):
    """The photograph at points (.., 2) of the scene, as red, green, blue."""
    q = np.asarray(q, float)
    x0, z0 = np.floor(q.reshape(-1, 2).min(0)) - 1
    x1, z1 = np.ceil(q.reshape(-1, 2).max(0)) + 1
    image = aerial.load(x0, z0, x1, z1, year)
    shape = q.shape[:-1]
    u, v = ((q[..., 0] - x0) * aerial.PX - 0.5).astype(np.float32), ((q[..., 1] - z0) * aerial.PX - 0.5).astype(np.float32)
    return cv2.remap(image, u.reshape(shape[0], -1), v.reshape(shape[0], -1), cv2.INTER_LINEAR).astype(np.float32).reshape(*shape, 3)


# ---------------------------------------------------------------- the streets as mapped


def mapped(*kinds):
    for f in json.loads(FEATURES.read_text())['features']:
        if f['kind'] in kinds:
            yield f


def centre_lines():
    """The mapped public streets, their pieces joined end to end: [{name, kind, oneway, line}]."""
    named = defaultdict(list)
    for f in mapped('road'):
        t = f['tags']
        if t.get('highway') in PUBLIC and not t.get('bridge'):
            named[(t.get('name') or f['id'], t.get('oneway') == 'yes')].append((LineString(C.metres(f['at'])), t))
    found = []
    for (name, oneway), some in named.items():
        joined = linemerge([g for g, _ in some]) if len(some) > 1 else some[0][0]
        lanes = max(int(t.get('lanes') or 0) for _, t in some)
        for line in getattr(joined, 'geoms', [joined]):
            found.append({'name': name, 'kind': some[0][1]['highway'], 'oneway': oneway, 'lanes': lanes, 'line': line})
    return found


def stations(line, step):
    """Points along a line and the unit normal at each, to the right on the map when going along it."""
    n = max(2, int(round(line.length / step)) + 1)
    p = shapely.get_coordinates(shapely.line_interpolate_point(line, np.linspace(0, line.length, n)))
    return p, across(p, step)


def across(p, step=0.5):
    t = np.gradient(p, axis=0)
    t = nd.gaussian_filter1d(t, 1.0 / step, axis=0, mode='nearest')
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    return np.column_stack([-t[:, 1], t[:, 0]])


def eased(p, sigma):
    """A line of stations made smooth, its ends kept where they are."""
    q = nd.gaussian_filter1d(np.vstack([2 * p[:1] - p[1:][:60][::-1], p, 2 * p[-1:] - p[:-1][-60:][::-1]]), sigma, axis=0)
    k = len(p[1:][:60])
    return q[k:k + len(p)]


def pieces(g, least):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'LineString' and p.length >= least]


def runs(ok):
    e = np.flatnonzero(np.diff(np.concatenate([[0], ok.astype(int), [0]])))
    return list(zip(e[::2], e[1::2]))


# ---------------------------------------------------------------- the edges of the asphalt

STEP, FINE, REACH = 0.5, 0.1, 17.0
OFFS = np.arange(-REACH, REACH + FINE / 2, FINE)
MID = len(OFFS) // 2


@lru_cache(maxsize=1)
def lots():
    """The County's lots as one shape: a public carriageway never lies on one."""
    rings = [r for p in json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels'] for r in p['rings']]
    shapes = [Polygon(C.metres(r)).buffer(0) for r in rings if len(r) > 3]
    return [s for s in shapes if not s.is_empty]


@lru_cache(maxsize=1)
def lot_tree():
    return STRtree(lots())


def on_lots(q, inset=0.6):
    """Which of the points (.., 2) lie well inside a lot."""
    flat = q.reshape(-1, 2)
    out = np.zeros(len(flat), bool)
    area = box(*flat.min(0), *flat.max(0))
    for k in lot_tree().query(area):
        g = lots()[k].buffer(-inset)
        if not g.is_empty:
            prepare(g)
            out |= contains_xy(g, flat[:, 0], flat[:, 1])
    return out.reshape(q.shape[:-1])


def smooth_nan(a, sigma, axis=0):
    bad = np.isnan(a)
    x, w = nd.gaussian_filter1d(np.where(bad, 0, a), sigma, axis=axis, mode='nearest'), nd.gaussian_filter1d((~bad).astype(np.float32), sigma, axis=axis, mode='nearest')
    return np.where(w > 1e-3, x / np.maximum(w, 1e-3), np.nan)


def unrolled(p, n):
    """What the lidar says over a street laid out flat: rows are stations, columns are offsets."""
    q = p[:, None] + OFFS[None, :, None] * n[:, None]
    i, w, h = lidar_at('i', q), lidar_at('w', q), lidar_at('h', q) / 1000
    seen = np.clip((np.nan_to_num(w) - 6) / 40, 0, 1) * (np.nan_to_num(i) > 5)
    # Under leaves the strength jumps from cell to cell. There only the heights are believed.
    noise = cv2.blur(np.abs(np.nan_to_num(i) - cv2.GaussianBlur(np.nan_to_num(i), (0, 0), 3)), (9, 9))
    seen = seen * np.clip(1 - (noise - 7) / 10, 0.05, 1)
    # Paint is bright and thin; opened, only broad bright things stay. Holes (cars) must not spread.
    calm = np.where(seen > 0, i, np.nan)
    calm = np.where(np.isnan(calm), np.nan_to_num(smooth_nan(calm, 6, 1), nan=130), calm).astype(np.float32)
    flat = cv2.morphologyEx(calm, cv2.MORPH_OPEN, np.ones((1, 8), np.uint8))
    flat = cv2.GaussianBlur(flat, (0, 0), 0.8)
    middle = np.where(seen[:, MID - 20:MID + 21] > 0.2, flat[:, MID - 20:MID + 21], np.nan)
    with np.errstate(all='ignore'):
        road = np.nanmedian(middle, 1) if len(p) else middle
    road = smooth_nan(road, 12)
    road = np.where(np.isnan(road), np.nanmedian(road) if (~np.isnan(road)).any() else 120, road)
    return {'q': q, 'i': i, 'flat': flat, 'seen': seen, 'h': h, 'road': road}


def edge_costs(u, lot):
    """How badly each offset would do as the edge, for the left side and for the right."""
    e = np.clip((u['flat'] - u['road'][:, None] - 24) / 20, -1, 1) * u['seen']
    e = nd.uniform_filter1d(e, 3, axis=0, mode='nearest')
    h = nd.gaussian_filter1d(u['h'], 1.2, axis=0, mode='nearest')
    out = []
    for way in (-1, 1):
        cols = np.arange(MID, len(OFFS)) if way > 0 else np.arange(MID, -1, -1)
        a, hh, f, on = e[:, cols], h[:, cols], u['flat'][:, cols], lot[:, cols]

        def shift(v, k):
            return np.concatenate([v[:, k:], np.repeat(v[:, -1:], k, 1)], 1) if k > 0 else np.concatenate([np.repeat(v[:, :1], -k, 1), v[:, :k]], 1)

        inside = np.cumsum(np.maximum(a, 0) + 3.0 * on, 1) * FINE
        out_ = np.cumsum(np.maximum(-a, 0), 1) * FINE
        outside = shift(out_, 20) - out_
        rise = np.clip(shift(hh, 3) - shift(hh, -3), -0.06, 0.2) / 0.15
        jump = np.clip(shift(f, 3) - shift(f, -3), -30, 70) / 70 * np.minimum(shift(u['seen'][:, cols], 3), shift(u['seen'][:, cols], -3))
        cost = 1.0 * inside + 0.75 * outside - 0.9 * np.nan_to_num(rise) - 0.45 * jump
        out.append((cost.astype(np.float32), rise, jump))
    return out


@numba.njit(cache=True)
def cheapest(c, least, most, price, jumps):
    n, m = c.shape
    back = np.zeros((n, m), np.int8)
    best, fresh = c[0].copy(), np.empty(m, np.float32)
    for s in range(1, n):
        for i in range(m):
            low, at = 1e9, 0
            for k in range(max(-jumps, least - i), min(jumps, most - 1 - i) + 1):
                v = best[i + k] + price[k + jumps]
                if v < low:
                    low, at = v, k
            back[s, i], fresh[i] = at, low + c[s, i]
        best[:] = fresh
    path = np.zeros(n, np.int64)
    path[-1] = np.argmin(best)
    for s in range(n - 1, 0, -1):
        path[s - 1] = path[s] + back[s, path[s]]
    return path


def best_path(cost, least, most, stiff=0.05, cap=0.6, jumps=12):
    """The offsets with the least cost over the whole length, where moving sideways costs too."""
    c = cost.astype(np.float32).copy()
    c[:, :least] = c[:, most:] = 1e4
    ks = np.abs(np.arange(-jumps, jumps + 1))
    return cheapest(c, least, most, (np.minimum(stiff * ks, cap) + 0.002 * ks).astype(np.float32), jumps)


def straightened(v, w, strength, rounds=12, eps=0.02):
    """The values made of straight runs with few bends, near what was read: least squares with the
    second difference counted by its size, not its square, so a real corner stays a corner."""
    n = len(v)
    if n < 5:
        return v
    d = diags([np.ones(n - 2), -2 * np.ones(n - 2), np.ones(n - 2)], [0, 1, 2], (n - 2, n))
    x, ww = np.where(w > 0, v, 0), w + 1e-6
    x = np.interp(np.arange(n), np.flatnonzero(w > 0), v[w > 0]) if (w > 0).any() else x
    base = x.copy()
    for _ in range(rounds):
        bend = 1 / np.maximum(np.abs(d @ x), eps / 10)
        # What lies far from the run is an odd reading and pulls less.
        pull = ww / np.maximum(1, np.abs(base - x) / 0.12)
        x = spsolve((diags(pull) + strength * d.T @ diags(bend) @ d).tocsc(), pull * base)
    return x


def read_edges(p, step, masks, most, stiff, cap):
    """The offset of the asphalt's edge at every station, left then right, and how sure each is."""
    n = across(p, step)
    u = unrolled(p, n)
    sides = []
    for (cost, rise, jump), mask, limit in zip(edge_costs(u, on_lots(u['q'])), masks, most):
        c = cost.copy()
        c[mask] = 0  # across the mouth of another street there is no edge to find
        path = best_path(c, 10, min(int(limit / FINE), cost.shape[1] - 1), stiff, cap)
        at = np.arange(len(path)), path
        sure = np.clip(np.nan_to_num(rise[at]), 0, 1) + np.clip(jump[at], 0, 1)
        sure = np.where(mask, 0, sure)
        # Between two cells the edge is where the step and the jump are strongest.
        around = np.clip(path[:, None] + np.arange(-3, 4)[None], 0, cost.shape[1] - 1)
        g = np.clip(np.nan_to_num(rise)[at[0][:, None], around], 0, 1) + np.clip(jump[at[0][:, None], around], 0, 1) + 1e-3
        fine = path + (g * np.arange(-3, 4)[None]).sum(1) / g.sum(1) * (sure > 0.25)
        sides.append((fine * FINE, sure, np.nan_to_num(rise[at]), np.nan_to_num(jump[at])))
    return n, u, sides


def shrunk(v, k):
    """The value halfway up in a running window, for a width that is typical there."""
    return nd.median_filter(v, k, mode='nearest')


def mouths(k, p, n, offsets, shapes):
    """Where the edge of street k would lie in another street, or in the flare of its corner."""
    out = []
    for way, v in zip((-1, 1), offsets):
        e = p + way * v[:, None] * n
        mask, reach = np.zeros(len(p), bool), box(*e.min(0), *e.max(0))
        for j, (line, own, near) in enumerate(shapes):
            if j == k or not near.intersects(reach):
                continue
            hit = contains_xy(near, e[:, 0], e[:, 1])
            if not hit.any():
                continue
            # A street that runs alongside has no mouth here: only its own asphalt counts.
            where = shapely.line_locate_point(line, shapely.points(e[hit]))
            a, b = (shapely.get_coordinates(shapely.line_interpolate_point(line, np.clip(where + o, 0, line.length))) for o in (-2, 2))
            u = (b - a) / (np.linalg.norm(b - a, axis=1, keepdims=True) + 1e-9)
            cross = np.abs((u * n[hit]).sum(1)) > 0.45
            mask[np.flatnonzero(hit)[cross | contains_xy(own, e[hit, 0], e[hit, 1])]] = True
        out.append(mask)
    return out


FLARE = 7.0


def manner(s):
    """How freely a curb may move sideways: hardly in a street of houses, more where bays are cut in."""
    return (0.16, 3.0, 2.5) if s['kind'] == 'residential' and s['name'] not in WIDE else (0.13, 1.7, 0.8)


def edges(area=None, patience=1e9):
    """Both edges of every street. Three looks: the whole range, then twice round the middle of what
    was found with the mouths of the side streets left out. The whole island takes some minutes, so
    what is done is kept and the next call goes on from there; it is ready when this returns."""
    path, started = WORK / 'edges-part.pkl', time.time()
    if not area and path.exists():
        look, found, fresh = pickle.loads(path.read_bytes())
    else:
        streets = centre_lines()
        if area:
            streets = [{**s, 'line': g} for s in streets for g in pieces(s['line'].intersection(box(*area)), 8)]
        look, found, fresh = 0, streets, []
    while look < 3:
        shapes = ribbons_of(found) if look else None
        for k in range(len(fresh), len(found)):
            if time.time() - started > patience:
                path.write_bytes(pickle.dumps((look, found, fresh)))
                print('look', look, 'street', k, 'of', len(found), flush=True)
                return None
            fresh.append(first_look(found[k]) if look == 0 else next_look(k, found, shapes))
        for s, new in zip(found, fresh):
            s.update(new)
            if look == 1:  # the middle of the asphalt, not of the map's line, is followed next
                move = nd.gaussian_filter1d((s['off'][1] - s['off'][0]) / 2, 12, mode='nearest')
                q, _ = stations(LineString(eased(s['p'] + move[:, None] * s['n'], 4)), STEP)
                half = (s['off'][0] + s['off'][1]) / 2
                half = np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(half)), half)
                s['p'], s['n'], s['off'] = q, across(q, STEP), [half, half.copy()]
        look, fresh = look + 1, []
    if not area:
        path.unlink(missing_ok=True)
    return found


def first_look(s):
    p, _ = stations(s['line'], STEP)
    p = eased(p, 5)
    wide = 14 if s['kind'] != 'residential' or s['name'] in WIDE else 9
    n, _, sides = read_edges(p, STEP, [np.zeros(len(p), bool)] * 2, (wide, wide), *manner(s)[:2])
    return {'p': p, 'n': n, 'off': [np.array(a[0]) for a in sides], 'wide': wide}


def ribbons_of(found):
    """Each street's own ground, and the same with the flare of its corners, cut square at its ends."""
    out = []
    for s in found:
        calm = {**s, 'off': [shrunk(v, 41) for v in s['off']]}
        own = ribbon(calm)
        out.append((LineString(s['p']), own, own.buffer(FLARE).intersection(LineString(s['p']).buffer(40, cap_style=2))))
    return out


def next_look(k, found, shapes):
    s = found[k]
    masks = mouths(k, s['p'], s['n'], [shrunk(v, 21) for v in s['off']], shapes)
    _, _, sides = read_edges(s['p'], STEP, masks, (s['wide'], s['wide']), *manner(s)[:2])
    clean = []
    for (v, sure, _, _), mask in zip(sides, masks):
        w = np.where(mask, 0, np.clip(sure, 0.02, 1.5))
        middle = np.median(v[~mask]) if (~mask).any() else np.median(v)
        w = np.where(np.abs(v - shrunk(np.where(mask, middle, v), 41)) > 5, w * 0.2, w)
        clean.append(straightened(v, w, manner(s)[2]))
    return {'off': clean, 'seen': [{'read': a[0], 'sure': a[1], 'rise': a[2], 'jump': a[3], 'mask': m} for a, m in zip(sides, masks)]}


# Streets marked residential on the map that are as broad as a boulevard in places.
WIDE = {'Barbados Avenue', 'Biscayne Avenue', 'Chesapeake Avenue', 'Columbia Drive', 'Bosphorous Avenue', 'Adalia Avenue', 'West Davis Boulevard'}


# ---------------------------------------------------------------- the carriageways


def ribbon(s):
    """The ground between the two edges of a street, made in short lengths so that a loop holds."""
    left, right = (s['p'] + way * v[:, None] * s['n'] for way, v in zip((-1, 1), s['off']))
    parts = []
    for a in range(0, len(left) - 1, 40):
        b = min(a + 41, len(left))
        g = Polygon(np.vstack([left[a:b], right[a:b][::-1]]))
        parts.append(g if g.is_valid else unary_union([Polygon([left[i], left[i + 1], right[i + 1], right[i]]).buffer(0) for i in range(a, b - 1)]))
    return unary_union(parts).buffer(0.01, join_style=2).buffer(-0.01, join_style=2)


def polygons(g, least=0.0):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > least]


def step_along(points, outward):
    """How much a line looks like a curb: the rise across it and the change from asphalt to something
    brighter, each point from about 0 to 1, for a road on the inner side."""
    q = points[:, None] + np.array([-0.45, -0.3, -0.2, 0.2, 0.3, 0.45])[None, :, None] * outward[:, None]
    h, i, w = lidar_at('h', q) / 1000, lidar_at('i', q), lidar_at('w', q)
    rise = np.clip(np.nanmean(h[:, 3:], 1) - np.nanmean(h[:, :3], 1), -0.05, 0.16) / 0.12
    jump = np.clip(np.nanmean(i[:, 3:], 1) - np.nanmean(i[:, :3], 1), -30, 70) / 70 * (np.nan_to_num(w).min(1) > 8)
    return np.nan_to_num(rise), np.nan_to_num(jump)


def outward_of(ring):
    """The unit normals of a densely stepped open line whose road lies on its right hand."""
    t = np.gradient(ring, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    return np.column_stack([-t[:, 1], t[:, 0]])


def bends(ground, least=22):
    """The corners of the road's outline that point into the road: where two streets meet."""
    found = []
    for p in polygons(ground):
        for nth, ring in enumerate((p.exterior, *p.interiors)):
            c = np.array(shapely.simplify(ring, 0.05).coords)[:-1]
            if len(c) < 4:
                continue
            a, b = c - np.roll(c, 1, 0), np.roll(c, -1, 0) - c
            turn = np.degrees(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1)))
            ccw = shapely.is_ccw(ring) == (nth == 0)
            turn = turn if ccw else -turn
            found += [(c[k], turn[k]) for k in np.flatnonzero(turn < -least)]
    return found


RADII = [1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10, 11, 12, 13.5, 15, 17, 19, 22, 25, 30]


def rounded_corner(ground, at, turn):
    """The piece that rounds one corner of a junction, with the radius whose arc best follows the curb."""
    tries = []
    half = math.radians(abs(turn)) / 2
    for r in RADII:
        reach = r * math.tan(half) + 3
        if reach > 45:
            break
        near = ground.intersection(Point(at).buffer(reach + 1.5 * r))
        full = near.buffer(r, quad_segs=24).buffer(-r, quad_segs=24)
        extra = [g for g in polygons(full.difference(ground.buffer(1e-4)), 0.02) if g.distance(Point(at)) < 0.4]
        if not extra:
            continue
        piece = unary_union(extra)
        arc = piece.boundary.difference(ground.buffer(0.03))
        arcs = [g for g in getattr(arc, 'geoms', [arc]) if g.geom_type == 'LineString']
        arc = linemerge(arcs) if len(arcs) > 1 else (arcs[0] if arcs else None)
        arc = max(getattr(arc, 'geoms', [arc]), key=lambda g: g.length) if arc is not None else None
        if arc is None or arc.length < 0.8:
            continue
        p, _ = stations(arc, 0.25)
        n = outward_of(p)
        inner = contains_xy(piece, *(p[len(p) // 2] + 0.05 * n[len(p) // 2]))
        rise, jump = step_along(p, -n if inner else n)
        score = float(np.mean(rise * 0.8 + jump * 0.5))
        tries.append((score, r, piece, arc))
    return tries


def junctions(ground, least=0.22):
    """Every corner rounded as the lidar shows it."""
    added, told = [], []
    for at, turn in bends(ground):
        tries = rounded_corner(ground, at, turn)
        if not tries:
            continue
        score, r, piece, arc = max(tries, key=lambda t: t[0])
        if score < least:  # nothing to be seen: the usual corner of these streets
            score, r, piece, arc = min(tries, key=lambda t: abs(t[1] - (6 if abs(turn) < 110 else 3)))
            r = -r
        added.append(piece)
        told.append((at, round(turn), r, round(score, 2)))
    return unary_union([ground, *[g.buffer(0.002) for g in added]]), told


def together(found):
    """All the streets as one piece of ground. A street that ends in another stops at its far side."""
    each = [ribbon(s) for s in found]
    tree, extra = STRtree(each), []
    for k, s in enumerate(found):
        others = unary_union([each[j] for j in tree.query(each[k]) if j != k])
        middle = LineString(s['p'])
        for g in polygons(each[k].difference(others)):
            if g.intersection(middle).length < 2.5 and g.area < 150:
                extra.append(g)
    ground = unary_union(each).difference(unary_union(extra).buffer(0.01)) if extra else unary_union(each)
    return unary_union([g for g in polygons(ground.buffer(0.06, join_style=2).buffer(-0.06, join_style=2), 5)])


def drawn(g, x0, z0, c, size):
    """A shape as a mask on a raster whose north-west corner is x0, z0 and whose cells are c wide."""
    m = np.zeros(size, np.uint8)
    for p in polygons(g):
        for ring, value in ((p.exterior, 1), *((h, 0) for h in p.interiors)):
            cv2.fillPoly(m, [np.round(((np.array(ring.coords) - [x0, z0]) / c - 0.5) * 16).astype(np.int32)], value, shift=4)
    return m > 0


def ring_centre(g):
    return (g.representative_point().x, g.representative_point().y) if not g.is_empty else (0, 0)


def islands(ground, least=1.2):
    """What stands in the road with a curb of its own: medians and the islands of the junctions. The
    narrow gaps between two carriageways are looked at as well, and are road where nothing stands."""
    gaps = [Polygon(h) for p in polygons(ground) for h in p.interiors]
    narrow = [g for g in gaps if g.area < 2500 and g.buffer(-6).is_empty]
    whole = unary_union([ground, *[g.buffer(0.05) for g in narrow]])
    x0, z0, x1, z1 = whole.bounds
    found = []
    for bx in range(int(x0 // 80), int(x1 // 80) + 1):
        for bz in range(int(z0 // 80), int(z1 // 80) + 1):
            wx, wz, c, m = bx * 80 - 20, bz * 80 - 20, CELL, 1200
            part = whole.intersection(box(wx, wz, wx + m * c, wz + m * c))
            if part.is_empty or not part.intersects(box(bx * 80, bz * 80, bx * 80 + 80, bz * 80 + 80)):
                continue
            i, w = lidar_window('i', wx, wz, m), lidar_window('w', wx, wz, m)
            on = drawn(part, wx, wz, c, (m, m))
            low = cv2.morphologyEx(np.where(w > 8, i, 0).astype(np.float32), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
            dark = np.where(on & (low > 20) & (low < 175), low, np.nan)
            road = cv2.resize(np.nan_to_num(dark), None, fx=0.1, fy=0.1, interpolation=cv2.INTER_NEAREST)
            # The asphalt's own strength round about, whatever stands on it.
            base = nd.percentile_filter(np.where(road > 0, road, 140), 25, 17)
            base = cv2.resize(base.astype(np.float32), (m, m), interpolation=cv2.INTER_LINEAR)
            bright = on & (low > base + 38)
            labels, n = nd.label(bright)
            for k, at in enumerate(nd.find_objects(labels), 1):
                cells = labels[at] == k
                if cells.sum() * c * c < least:
                    continue
                f = np.pad(cells.astype(np.float32), 6)
                f = cv2.GaussianBlur(f, (0, 0), 1.5)
                lines, _ = cv2.findContours((cv2.resize(f, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC) > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
                for line in lines:
                    p = (line[:, 0] + 0.5) / 4 - 6
                    p = np.column_stack([p[:, 0] + at[1].start, p[:, 1] + at[0].start]) * c + [wx, wz]
                    if len(p) < 12:
                        continue
                    g = Polygon(p).buffer(0)
                    mx, mz = g.centroid.x, g.centroid.y
                    if g.area < least or not (bx * 80 <= mx < bx * 80 + 80 and bz * 80 <= mz < bz * 80 + 80):
                        continue
                    # The opening took the thin rim away with the paint: give it back.
                    ring = max(polygons(g), key=lambda t: t.area).exterior
                    q_, _ = stations(ring, 0.25)
                    n_ = outward_of(q_)
                    if contains_xy(g, *(q_[3] + 0.1 * n_[3])):
                        n_ = -n_
                    # A planted median lies hollow behind its curb: the height just inside the rim counts.
                    near = lidar_at('h', q_[:, None] + np.array([-0.4, -0.3, 0.1, 0.2, 0.3])[None, :, None] * -n_[:, None]) / 1000
                    rise = float(np.mean(np.clip(np.nanmax(near[:, 2:], 1) - np.nanmin(near[:, :2], 1), -0.05, 0.16))) / 0.12
                    _, jump = step_along(q_, -n_)
                    found.append((Polygon(ring).buffer(-0.45).buffer(0.45), rise, float(np.mean(jump)), g.area))
    return whole, found


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'edges':
        area = tuple(map(float, sys.argv[2:6])) if len(sys.argv) > 5 else None
        t = time.time()
        found = edges(area, 1e9 if area else 85)
        if found:
            (WORK / ('edges-try.pkl' if area else 'edges.pkl')).write_bytes(pickle.dumps(found))
            print(len(found), 'streets', round(time.time() - t), 's')
    if what == 'roads':
        t = time.time()
        found = pickle.loads((WORK / f'{sys.argv[2] if len(sys.argv) > 2 else "edges"}.pkl').read_bytes())
        ground = together(found)
        full, told = junctions(ground)
        whole, stand = islands(full)
        for g, rise, jump, size in stand:
            print([round(v) for v in (ring_centre(g))], round(size, 1), round(rise, 2), round(jump, 2))
        stand = [v for v in stand if v[1] > 0.5 and v[2] > 0.3 and not v[0].is_empty]
        full = whole.difference(unary_union([g for g, *_ in stand])) if stand else whole
        (WORK / 'roads-try.pkl').write_bytes(pickle.dumps({'ground': ground, 'full': full, 'told': told, 'stand': stand}))
        print(len(told), 'corners', round(time.time() - t), 's')
