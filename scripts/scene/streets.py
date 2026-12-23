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
import shapely.affinity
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


@lru_cache(maxsize=None)
def filed(bx, bz):
    """When the last returns of a square came in: a raster older than that is made again."""
    return max((p.stat().st_mtime for p in (K.CLOUD / f'{bx:+05d}{bz:+05d}').glob('*.bin')), default=0)


def layer(bx, bz):
    """Ground height in millimetres, strength of the returns, how many there are, and what stands on
    the ground, on a raster of 0.1 m. Kept on disk."""
    path = LAY / f'{bx:+05d}{bz:+05d}.npz'
    if path.exists() and path.stat().st_mtime > max(filed(bx + ax, bz + az) for ax in (-1, 0, 1) for az in (-1, 0, 1)):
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


def layers(patience=85):
    """The rasters of every square within 25 m of a mapped street or path."""
    wanted, started = set(), time.time()
    for f in mapped('road', 'path', 'crossing'):
        if f['shape'] == 'line':
            line = LineString(C.metres(f['at']))
            p = shapely.get_coordinates(shapely.line_interpolate_point(line, np.arange(0, line.length + 5, 5)))
            for ox in (-25, 0, 25):
                for oz in (-25, 0, 25):
                    wanted |= {(int(a), int(b)) for a, b in np.floor((p + [ox, oz]) / SIDE)}
    wanted = sorted(w for w in wanted if filed(*w))
    for k, w in enumerate(wanted):
        if layer(*w) and time.time() - started > patience:
            print('layers', k, 'of', len(wanted), flush=True)
            return False
    print('layers ready', len(wanted), flush=True)
    return True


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
    if len(q) > 200:  # a long street in lengths, or the picture that holds it all would be too large
        return np.concatenate([photo_at(q[a:a + 200], year) for a in range(0, len(q), 200)])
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


# The hospital's street and the ramps down from the bridge are mapped as service roads, but they are the
# way onto the island.
ALSO = {'way/28923858', 'way/27608212', 'way/563729630', 'way/28923862'}


def centre_lines():
    """The mapped public streets, their pieces joined end to end: [{name, kind, oneway, line}]."""
    named = defaultdict(list)
    for f in mapped('road'):
        t = f['tags']
        if (t.get('highway') in PUBLIC or t.get('name') == 'Tampa General Circle' or f['id'] in ALSO) and not t.get('bridge') and f['shape'] == 'line':
            named[(t.get('name') or f['id'], t.get('oneway') == 'yes')].append((LineString(C.metres(f['at'])), t))
    # Of the mainland only the shore road and the mouths of the streets that open on it.
    shore = unary_union([g for (name, _), some in named.items() if name in ('Bayshore Boulevard', 'West Platt Street') for g, _ in some]).buffer(45)
    found = []
    for (name, oneway), some in named.items():
        joined = linemerge([g for g, _ in some]) if len(some) > 1 else some[0][0]
        for line in getattr(joined, 'geoms', [joined]):
            seen = line.intersection(covered())
            if line.intersects(MAINLAND) and name not in ('Bayshore Boulevard', 'West Platt Street'):
                seen = unary_union([seen.difference(MAINLAND), seen.intersection(shore)])
            for part in pieces(seen, 10):
                found.append({'name': name, 'kind': some[0][1]['highway'], 'oneway': oneway, 'line': part})
    return found


# Everything north and west of the channel between the two bridges and Bayshore.
MAINLAND = Polygon([(-900, -1600), (-560, -1690), (-420, -1790), (-250, -1930), (-150, -2100), (-60, -2160), (300, -2160), (300, -2600), (-900, -2600)])


@lru_cache(maxsize=1)
def covered():
    """The squares that both the photograph and the lidar show."""
    names = {p.stem for p in LAY.glob('*.npz')} & {p.stem for p in (aerial.AERIAL / '2023').glob('*.jpg')}
    return unary_union([box(int(n[:5]) * SIDE, int(n[5:]) * SIDE, int(n[:5]) * SIDE + SIDE, int(n[5:]) * SIDE + SIDE) for n in names]).buffer(0.01, join_style=2)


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


LOT_CELL, LOT_AT = 0.25, (-1000, -2500)


@lru_cache(maxsize=1)
def lot_map(inset=0.6):
    """Every lot drawn once on a raster of the island, a little smaller than it is."""
    size = (18200, 10800)
    path = WORK / 'lots.npy'
    if not path.exists():
        m = np.zeros(size, np.uint8)
        for g in lots():
            for p in polygons(g.buffer(-inset)):
                cv2.fillPoly(m, [np.round(((np.array(p.exterior.coords) - LOT_AT) / LOT_CELL - 0.5) * 16).astype(np.int32)], 1, shift=4)
        np.save(path, m)
    return np.load(path, mmap_mode='r')


def on_lots(q):
    """Which of the points (.., 2) lie well inside a lot."""
    m = lot_map()
    r, c = ((q[..., 1] - LOT_AT[1]) / LOT_CELL).astype(int), ((q[..., 0] - LOT_AT[0]) / LOT_CELL).astype(int)
    return m[r.clip(0, m.shape[0] - 1), c.clip(0, m.shape[1] - 1)] > 0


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
    # The asphalt is the darker part of what lies about the middle: a median may stand there.
    middle = np.where(seen[:, MID - 35:MID + 36] > 0.2, flat[:, MID - 35:MID + 36], np.nan)
    many = (~np.isnan(middle)).sum(1)
    middle = np.sort(np.where(np.isnan(middle), 999, middle), 1)
    road = np.where(many > 5, middle[np.arange(len(p)), (many * 0.35).astype(int).clip(0, middle.shape[1] - 1)], np.nan)
    road = smooth_nan(road, 12)
    road = np.where(np.isnan(road), np.nanmedian(road) if (~np.isnan(road)).any() else 120, road)
    return {'q': q, 'i': i, 'flat': flat, 'seen': seen, 'h': h, 'road': road, 'tone': toned(q, noise)}


SHIFT = np.array([-0.04, 0.08])  # the photograph shows what the lidar has at 0, 0 at this place


def toned(q, noise):
    """What the photograph says of every cell in the sun: below zero the tone of the street's own
    asphalt, above it a lawn or something brighter, and nothing in the shade or under leaves."""
    rgb = photo_at(q + SHIFT)
    rgb = np.dstack([cv2.GaussianBlur(rgb[..., k], (0, 0), 0.8) for k in range(3)])
    light = rgb.mean(2)
    middle = light[:, MID - 35:MID + 36]
    own = np.percentile(middle, 70, 1)
    own = nd.gaussian_filter1d(nd.percentile_filter(own, 70, 81, mode='nearest'), 10, mode='nearest')[:, None]
    far = light / np.maximum(own, 40) - 1
    green = grassiness(rgb)
    clear = np.clip((far + 0.36) / 0.12, 0, 1) * np.clip(1 - (cv2.blur(noise, (9, 9)) - 7) / 8, 0, 1)
    says = np.where(far > 0, np.clip((far - 0.2) / 0.08, -1, 1), np.clip((-far - 0.16) / 0.1, -1, 0))
    says = np.maximum(says, np.clip(green * 2.5 - 1, -1, 1))
    return cv2.blur((says * clear).astype(np.float32), (3, 5))


def edge_costs(u, lot):
    """How badly each offset would do as the edge, for the left side and for the right."""
    # Fresh lanes send back less than the older asphalt of the bays beside them, and yet both are road:
    # below about 130 there is nothing but asphalt.
    e = np.clip((u['flat'] - np.maximum(u['road'][:, None] + 24, 132)) / 20, -1, 1) * u['seen']
    # Between fresh asphalt and grass lie the oldest asphalt and concrete, alike to the lidar: there the
    # photograph has most of the say.
    alike = 0.75 * np.clip((u['flat'] - 125) / 15, 0, 1) * np.clip((200 - u['flat']) / 10, 0, 1) * np.minimum(np.abs(u['tone']) * 2, 1)
    e = e * (1 - alike) + u['tone'] * alike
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
        # Whoever goes on beyond a step has left the road, even where a strip of turf or old concrete
        # beyond it looks like asphalt to the lidar. A bed in the middle of the road does not count.
        step = nd.uniform_filter1d(np.nan_to_num(rise), 9, axis=0, mode='nearest')
        step[:, :25] = 0
        past = np.maximum.accumulate(np.clip(step - 0.35, 0, 0.5), 1)
        past = np.concatenate([np.zeros((len(past), 5), past.dtype), past[:, :-5]], 1)
        cost = 1.0 * inside + 0.75 * outside - 0.9 * np.nan_to_num(rise) - 0.45 * jump + 1.6 * past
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
            if look == 1:
                recentred(s)
        look, fresh = look + 1, []
    if not area:
        path.unlink(missing_ok=True)
    return found


def more(found):
    """Streets added to the network since the last reading, and their neighbours read again."""
    def key(s):
        return s['name'], s['oneway'], tuple(np.round(s['line'].bounds)), round(s['line'].length)

    known = {key(s) for s in found}
    fresh = [s for s in centre_lines() if key(s) not in known]
    for s in fresh:
        s.update(first_look(s))
    every = found + fresh
    for look in (1, 2):
        shapes = ribbons_of(every)
        for k in range(len(found), len(every)):
            every[k].update(next_look(k, every, shapes))
            if look == 1:
                recentred(every[k])
    shapes = ribbons_of(every)
    for k in range(len(found)):
        if any(LineString(every[k]['p']).distance(LineString(s['p'])) < 25 for s in fresh):
            print('again', every[k]['name'], flush=True)
            every[k].update(next_look(k, every, shapes))
    print(len(fresh), 'more', flush=True)
    return every


def recentred(s):
    """The middle of the asphalt, not of the map's line, is followed next."""
    move = nd.gaussian_filter1d((s['off'][1] - s['off'][0]) / 2, 12, mode='nearest')
    q, _ = stations(LineString(eased(s['p'] + move[:, None] * s['n'], 4)), STEP)
    half = (s['off'][0] + s['off'][1]) / 2
    half = np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(half)), half)
    s['p'], s['n'], s['off'] = q, across(q, STEP), [half, half.copy()]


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


# Curbs that jump in and out, traced by eye on the lidar's heights and strength laid out flat along the
# street (scene metres): planters at the ends of a block, bays cut in behind them. The reading then
# only looks about the traced line for the step itself.
TRACED = [
    ('East Davis Boulevard',
        [(411.0, -612.0), (416.5, -601.6), (421.1, -603.5), (428.3, -588.6), (430.3, -584.5), (432.1, -580.6), (434.1, -576.4), (435.9, -572.5), (440.1, -564.0), (457.7, -528.1), (462.3, -518.5), (466.0, -508.7), (469.8, -501.8), (472.5, -498.0), (473.7, -495.0), (474.9, -491.8), (480.2, -481.2), (475.9, -478.6), (489.6, -450.8),
         (494.2, -452.4), (498.8, -443.0), (503.7, -434.3), (505.6, -429.3), (510.0, -420.6), (523.0, -393.3), (527.7, -384.1), (532.2, -374.6), (536.2, -366.1), (556.0, -324.6), (552.0, -322.4), (554.6, -316.1), (563.3, -299.2), (566.4, -291.8), (571.4, -293.5), (582.6, -270.4)]),
    ('East Davis Boulevard',
        [(404.0, -608.2), (409.1, -598.3), (404.4, -595.2), (410.4, -583.4), (412.1, -579.8), (413.9, -575.6), (416.3, -570.7), (418.9, -565.5), (446.7, -507.3), (448.9, -502.8), (452.3, -496.7), (454.3, -492.4), (456.6, -487.6), (458.7, -483.4), (463.8, -473.4), (468.4, -475.0), (481.9, -447.4), (477.6, -444.8), (482.5, -434.4),
         (486.0, -427.3), (489.6, -420.0), (491.4, -416.1), (502.0, -394.5), (508.7, -381.1), (512.6, -372.9), (514.6, -368.5), (516.3, -365.8), (517.6, -362.8), (539.2, -317.0), (544.4, -318.6), (546.6, -313.1), (555.6, -296.2), (558.9, -288.4), (554.5, -285.9), (566.0, -262.1)]),
]


def with_traces(found, room=0.6):
    """The edges of the streets with the traced curbs in place of what was read there."""
    for name, points in TRACED:
        q = np.array(points, float)
        for s in found:
            line = LineString(s['p'])
            if s['name'] != name or line.distance(Point(q.mean(0))) > 25:
                continue
            at = np.array([line.project(Point(v)) for v in q]) / line.length * (len(s['p']) - 1)
            k = np.clip(np.round(at).astype(int), 0, len(s['p']) - 1)
            d = ((q - s['p'][k]) * s['n'][k]).sum(1)
            if np.abs(d).max() > REACH - 1 or np.ptp(at) < 4:
                continue
            side = int(np.mean(d) > 0)
            turn = np.argsort(at, kind='stable')
            a, b = int(math.ceil(at.min())), int(math.floor(at.max()))
            rows = np.arange(a, b + 1)
            want = np.interp(rows, at[turn] + np.arange(len(at)) * 1e-6, np.abs(d)[turn])
            u = unrolled(s['p'][a:b + 1], s['n'][a:b + 1])
            _, rise, jump = edge_costs(u, np.zeros(u['h'].shape, bool))[side]
            ruler = np.arange(rise.shape[1]) * FINE
            cost = np.where(np.abs(ruler[None] - want[:, None]) < room, -0.9 * np.nan_to_num(rise) - 0.3 * jump + 0.25 * np.abs(ruler[None] - want[:, None]), 1e3)
            steep = np.abs(np.gradient(want)) > 0.4
            fine = want.copy()
            for i, j in runs(~nd.binary_dilation(steep, iterations=1)):
                if j - i > 6:
                    path = best_path(cost[i:j], 1, cost.shape[1] - 1, 0.15, 2.0, 4)
                    fine[i:j] = straightened(ruler[path], np.clip(np.nan_to_num(rise[np.arange(i, j), path]), 0.05, 1), 0.6)
            s['off'][side][a:b + 1] = fine
            s['seen'][side]['mask'][a:b + 1] = True
    return found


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
    ground = ground.intersection(box(at[0] - 95, at[1] - 95, at[0] + 95, at[1] + 95))
    wider, lap = ground.buffer(1e-4), ground.buffer(0.03)
    for r in RADII:
        reach = r * math.tan(half) + 3
        if reach > 45:
            break
        near = ground.intersection(Point(at).buffer(reach + 1.5 * r))
        full = near.buffer(r, quad_segs=24).buffer(-r, quad_segs=24)
        extra = [g for g in polygons(full.difference(wider), 0.02) if g.distance(Point(at)) < 0.4]
        if not extra:
            continue
        piece = unary_union(extra)
        arc = piece.boundary.difference(lap)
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
    for at, turn in sorted(bends(ground), key=lambda b: (b[0][0] // SIDE, b[0][1] // SIDE)):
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
    ground = shapely.simplify(ground.buffer(0.06, join_style=2).buffer(-0.06, join_style=2), 0.015)
    return unary_union(polygons(ground, 5))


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


# ---------------------------------------------------------------- the sidewalks

BAND = np.arange(0.0, 9.01, FINE)


def outlines(road, least=25):
    """The edge of the road as lines with the ground beyond on their left: [(line, whether closed)].
    Going along, the road is on the right hand as the map is drawn."""
    found = []
    for p in polygons(road):
        for nth, ring in enumerate((p.exterior, *p.interiors)):
            if ring.length < least:
                continue
            c = np.array(ring.coords)
            if shapely.is_ccw(ring) == (nth == 0):
                c = c[::-1]
            found.append(LineString(c))
    return found


def grassiness(rgb):
    """How green the photograph is, from 0 for pavement to 1 for a lawn."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return np.clip(((2 * g - r - b) / (r + g + b + 20) - 0.02) / 0.07, 0, 1)


def beside(line):
    """The ground beyond a curb laid out flat: rows are half metres along it, columns are offsets."""
    p, _ = stations(line, STEP)
    closed = np.hypot(*(p[0] - p[-1])) < 0.3
    t = np.roll(p, -2, 0) - np.roll(p, 2, 0) if closed else np.gradient(p, axis=0)
    t = nd.gaussian_filter1d(t, 3, axis=0, mode='wrap' if closed else 'nearest')
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    out = np.column_stack([t[:, 1], -t[:, 0]])
    return p, out, p[:, None] + BAND[None, :, None] * out[:, None], closed


@lru_cache(maxsize=1)
def mapped_walks():
    """OpenStreetMap's sidewalks as lines, and a tree over them."""
    lines = [LineString(C.metres(f['at'])) for f in mapped('path') if f['shape'] == 'line' and f['tags'].get('footway') == 'sidewalk' and f['tags'].get('bridge') != 'yes']
    return lines, STRtree(lines)


def far_from(lines, q, limit=6.0):
    """How far points (.., 2) lie from any of the lines, up to a limit."""
    flat = shapely.points(q.reshape(-1, 2))
    some = [g for g in lines if g.intersects(box(*q.reshape(-1, 2).min(0), *q.reshape(-1, 2).max(0)).buffer(limit))]
    if not some:
        return np.full(q.shape[:-1], limit)
    return np.minimum(shapely.distance(flat, MultiLineString(some)), limit).reshape(q.shape[:-1])


def window_mean(v, k):
    """The mean over k columns centred on each, the ends repeated."""
    return nd.uniform_filter1d(v, k, axis=1, mode='nearest')


def moved(v, k):
    """A table shifted k columns so that column j holds what was at j + k."""
    out = np.empty_like(v)
    if k > 0:
        out[:, :-k], out[:, -k:] = v[:, k:], v[:, -1:]
    else:
        out[:, -k:], out[:, :k] = v[:, :k], v[:, :1]
    return out


def walk_evidence(q):
    """For every place and offset, how much a slab 1.5 m wide lies there between grass on both sides."""
    i, w = np.nan_to_num(lidar_at('i', q)), np.nan_to_num(lidar_at('w', q))
    noise = cv2.blur(np.abs(i - cv2.GaussianBlur(i, (0, 0), 3)), (9, 9))
    trust = np.clip((w - 6) / 30, 0, 1) * np.clip(1 - (noise - 8) / 12, 0.08, 1)
    lawn = np.clip((i - 178) / 26, 0, 1)  # a lawn sends back above 205, concrete about 155
    rgb = photo_at(q)
    light = rgb.mean(-1)
    green = grassiness(cv2.GaussianBlur(rgb, (0, 0), 1.0))
    clear = np.clip((light - 45) / 60, 0, 1) * np.clip(1 - (nd.generic_gradient_magnitude(light, nd.sobel) - 90) / 150, 0.2, 1)
    # Leaves overhead are green as well: there the photograph says nothing.
    leaf = np.clip(cv2.blur((noise > 12).astype(np.float32), (11, 11)) * 2, 0, 1)
    clear *= 1 - leaf
    soft = (lawn * trust * 1.5 + green * clear) / (trust * 1.5 + clear + 1e-3)
    sure = np.clip(trust + clear, 0, 1)
    return soft, sure, rgb, light, leaf


def sidewalks(road):
    """The slabs that run beside the streets, followed all along each block's curb and round its corners."""
    known, _ = mapped_walks()
    found = []
    for line in outlines(road):
        p, out, q, closed = beside(line)
        if len(p) < 30:
            continue
        soft, sure, rgb, light, leaf = walk_evidence(q)
        gap = far_from(known, q)
        inner = window_mean(soft, 13)
        rim = 0.5 * (window_mean(moved(soft, 11), 5) + window_mean(moved(soft, -11), 5))
        far = window_mean(moved(soft, 11), 5)
        c = np.where(BAND[None] < 1.8, 0.75 * far, rim) - inner
        c = c * window_mean(sure, 13)
        near = np.exp(-(gap / 0.9) ** 2)
        inside = on_lots(q)
        cost = -(nd.uniform_filter1d(c, 7, axis=0, mode='nearest') + 0.3 * near) + 0.8 * inside
        if closed:  # once round and a little more, so that the ends meet
            k = min(60, len(p) // 3)
            cost = np.vstack([cost[-k:], cost, cost[:k]])
        path = best_path(cost, 9, len(BAND) - 8, 0.10, 2.0, 5)
        path = path[k:-k] if closed else path
        at = np.arange(len(p)), path
        found.append({'p': p, 'out': out, 'closed': closed, 'path': path * FINE, 'score': c[at], 'gap': gap[at], 'sure': sure[at], 'lot': inside[at],
                      'soft': inner[at], 'rim': rim[at], 'q': q, 'table': soft, 'sure_all': sure, 'rgb': rgb, 'leaf': leaf})
    return found


# ---------------------------------------------------------------- the road in pieces, each with its tone

RANK = {'secondary': 0, 'tertiary': 1, 'secondary_link': 2, 'tertiary_link': 3, 'unclassified': 4, 'residential': 5, 'service': 6}


def usual(rgb):
    """The most common brightness of the asphalt in the sun, and the color that goes with it."""
    light = rgb.mean(1)
    if len(light) < 40:
        return None
    top = np.percentile(light, 92)
    some = light > 0.62 * top
    if some.sum() < 30:
        return None
    count, edge = np.histogram(light[some], bins=np.arange(0.6 * top, 1.15 * top + 3, 3))
    k = int(np.argmax(np.convolve(count, [1, 2, 3, 2, 1], 'same')))
    near = np.abs(light - (edge[k] + 1.5)) < 5
    return np.median(rgb[near], 0) if near.sum() > 15 else None


def tones(s):
    """The color of a street in the sun every ten metres, and what share of it could be seen."""
    offs = np.arange(-REACH, REACH, 0.4)
    q = s['p'][:, None] + offs[None, :, None] * s['n'][:, None]
    on = (offs[None] > -s['off'][0][:, None] + 0.5) & (offs[None] < s['off'][1][:, None] - 0.5)
    rgb = photo_at(q)
    green = grassiness(rgb) > 0.35
    out = []
    for a in range(0, len(q), 20):
        lo, hi = max(0, a - 10), min(len(q), a + 30)
        cells = rgb[lo:hi][on[lo:hi] & ~green[lo:hi]]
        out.append(usual(cells))
    return out


def breaks(tone, least=5, step=11.0):
    """Where the asphalt changes: the indices at which the color differs before and after."""
    v = np.array([t if t is not None else [np.nan] * 3 for t in tone], float)
    ok = ~np.isnan(v[:, 0])
    if ok.sum() < 2 * least:
        return []
    v = np.column_stack([np.interp(np.arange(len(v)), np.flatnonzero(ok), v[ok, k]) for k in range(3)])
    found = []

    def split(a, b):
        best, at = 0, None
        for k in range(a + least, b - least + 1):
            d = np.abs(np.median(v[a:k], 0) - np.median(v[k:b], 0)).mean() * math.sqrt(min(k - a, b - k, 12) / 12)
            if d > best:
                best, at = d, k
        if at is not None and best > step * 0.8:
            found.append(at)
            split(a, at)
            split(at, b)

    split(0, len(v))
    return sorted(found)


def cuts_of(s, tone, others, longest=190):
    """The stations at which a street is cut: where its tone changes, and often enough that no piece
    is very long, never in a junction."""
    n = len(s['p'])
    free = np.ones(n, bool)
    if others is not None and not others.is_empty:
        prepare(others)
        free = ~contains_xy(others, s['p'][:, 0], s['p'][:, 1])
    want = [k * 20 for k in breaks(tone)]
    ends = [0, *want, n - 1]
    for a, b in zip(ends[:-1], ends[1:]):
        k = int((b - a) * STEP // longest)
        want += [a + (b - a) * j // (k + 1) for j in range(1, k + 1)]
    spots = np.flatnonzero(free)
    spots = spots[(spots > 16) & (spots < n - 17)]
    out = []
    for w in sorted(want):
        if len(spots):
            at = int(spots[np.argmin(np.abs(spots - w))])
            if abs(at - w) < 60 and all(abs(at - o) > 40 for o in out):
                out.append(at)
    return sorted(out)


def surface_at(point, ways=[]):
    """What the mapped street nearest to a point is made of."""
    if not ways:
        ways += [(LineString(C.metres(f['at'])), f['tags'].get('surface')) for f in mapped('road') if f['shape'] == 'line' and f['tags'].get('surface') and f['tags'].get('highway') in PUBLIC]
    line, kind = min(ways, key=lambda w: w[0].distance(point))
    return {'brick': 'brick', 'bricks': 'brick', 'paving_stones': 'paver', 'concrete': 'concrete'}.get(kind, 'asphalt') if line.distance(point) < 8 else 'asphalt'


def dissolved(faces, owner):
    out = defaultdict(list)
    for f, o in zip(faces, owner):
        out[o].append(f)
    return {o: unary_union(g) for o, g in out.items()}


def in_pieces(road, found, special=()):
    """The road cut into pieces that meet corner to corner: [{street, ground, color, surface}]. The
    greater street runs through a junction and the lesser one stops at its edge, as the paving does."""
    order = sorted(range(len(found)), key=lambda k: (RANK[found[k]['kind']], -found[k]['line'].length))
    own = [ribbon(s) for s in found]
    tree = STRtree(own)
    left, regions, info = road, [], []
    for g, surface, color in special:
        regions.append(road.intersection(g))
        info.append({'street': None, 'color': color, 'surface': surface})
        left = left.difference(g)
    for k in order:
        s = found[k]
        mine = left.intersection(own[k].buffer(0.3, join_style=2))
        left = left.difference(own[k].buffer(0.3, join_style=2))
        tone = tones(s)
        others = unary_union([own[j].buffer(4) for j in tree.query(own[k]) if j != k])
        cuts = cuts_of(s, tone, others)
        ends = [0, *cuts, len(s['p'])]
        for a, b in zip(ends[:-1], ends[1:]):
            some = [t for t in tone[a // 20:max(a // 20 + 1, b // 20)] if t is not None] or [t for t in tone if t is not None]
            info.append({'street': k, 'color': np.median(some, 0) if some else None, 'surface': surface_at(Point(s['p'][(a + min(b, len(s['p']) - 1)) // 2]))})
        lines = [LineString([s['p'][a] - (s['off'][0][a] + 1.5) * s['n'][a], s['p'][a] + (s['off'][1][a] + 1.5) * s['n'][a]]) for a in cuts]
        faces = polygons(mine)
        if lines:
            faces = [f for g in faces for f in (polygonize(unary_union([g.boundary, *lines])) if any(g.intersects(l) for l in lines) else [g]) if g.buffer(1e-6).contains(f.representative_point())]
        middle = LineString(s['p'])
        parts = defaultdict(list)
        for f in faces:
            at = middle.project(f.representative_point()) / STEP
            parts[int(np.searchsorted(cuts, at)) if cuts else 0].append(f)
        for j in range(len(ends) - 1):
            regions.append(unary_union(parts[j]) if j in parts else Polygon())
    # What is left are the rounded corners: each goes with the lesser street it touches.
    loose = polygons(left)
    touch = STRtree(regions)
    for g in loose:
        near = [j for j in touch.query(g.buffer(0.05)) if regions[j].distance(g) < 0.02 and info[j]['street'] is not None]
        if near:
            j = max(near, key=lambda j: (order.index(info[j]['street']), regions[j].boundary.intersection(g.buffer(0.03)).length))
            regions[j] = unary_union([regions[j], g])
        elif g.area > 1:
            regions.append(g)
            info.append({'street': None, 'color': None, 'surface': 'asphalt'})
    # One net of lines under them all, so that neighbours share every corner.
    regions = [shapely.set_precision(g, 0.005) for g in regions]
    faces = list(polygonize(unary_union([g.boundary for g in regions if not g.is_empty])))
    touch, owner = STRtree(regions), []
    for f in faces:
        at = f.representative_point()
        inside = [j for j in touch.query(at) if regions[j].contains(at)]
        owner.append(inside[0] if inside else -1)
    beside_ = STRtree(faces)
    for n, f in enumerate(faces):
        if owner[n] == -1 and f.area < 0.6 and f.buffer(-0.05).is_empty:  # a hair between two pieces
            near = [(f.boundary.intersection(faces[m].boundary).length, owner[m]) for m in beside_.query(f) if m != n and owner[m] >= 0]
            owner[n] = max(near)[1] if near else -1
    whole = dissolved(faces, owner)
    out = []
    for j, g in whole.items():
        if j >= 0:
            out += [{**info[j], 'ground': p} for p in polygons(g, 0.2)]
    return out


# ---------------------------------------------------------------- the curbs


def curbs(road):
    """The road's edge wherever it steps up: [(line, height)], open at every driveway that drops it."""
    found = []
    for line in outlines(road):
        p, out, _, closed = beside(line)
        d = np.array([-0.45, -0.3, -0.18, 0.15, 0.25, 0.35, 0.5])
        q = p[:, None] + d[None, :, None] * out[:, None]
        h, w = lidar_at('h', q) / 1000, np.nan_to_num(lidar_at('w', q))
        rise = np.nanmax(np.nan_to_num(h[:, 3:], nan=-99), 1) - np.nanmin(np.nan_to_num(h[:, :3], nan=99), 1)
        seen = (w.min(1) > 4) & (np.abs(rise) < 0.6)
        calm = nd.median_filter(np.where(seen, rise, np.nan_to_num(np.median(rise[seen]) if seen.any() else 0)), 5, mode='wrap' if closed else 'nearest')
        calm = nd.gaussian_filter1d(calm, 1.0, mode='wrap' if closed else 'nearest')
        up = calm > 0.085
        for a, b in runs(~up):  # a dip shorter than any driveway is a gap in the reading
            if b - a < 4:
                up[a:b] = True
        for a, b in runs(up):
            if b - a >= 4:
                found.append((p[a:b], float(np.median(calm[a:b]))))
    return found


# ---------------------------------------------------------------- from the walks' courses to slabs


def sunny(rgb, ok):
    """The color of some cells in the sun, or nothing where none is."""
    c = rgb[ok]
    if len(c) < 25:
        return None
    light = c.mean(1)
    top = c[(light > np.percentile(light, 55)) & (light < np.percentile(light, 92))]
    return np.median(top, 0) if len(top) else None


def slab_width(w, stations_, middle):
    """How broad the slab is, halfway down from the grass on either side, over some stations."""
    some = [s for s in stations_ if w['score'][s] > 0.3]
    if len(some) < 6:
        return None
    o = np.arange(-1.8, 1.81, 0.1)
    rows = np.array([np.interp(middle[s] + o, BAND, w['table'][s], left=np.nan, right=np.nan) for s in some])
    with np.errstate(all='ignore'):
        prof = np.nanmean(rows, 0)
    prof = np.where(np.isnan(prof), np.nanmax(prof), prof)
    core = prof[(np.abs(o) < 0.4)].min()
    left, right = prof[o < -0.5].max(), prof[o > 0.5].max()
    lo = o[o <= 0][prof[o <= 0] > (left + core) / 2]
    hi = o[o >= 0][prof[o >= 0] > (right + core) / 2]
    if not len(lo) or not len(hi):
        return None
    wide = float(hi.min() - lo.max() - 0.1)
    return wide if 0.7 < wide < 3.4 else None


def slabs(found):
    """The sidewalks as lines with a width: [{line, width, sure}]. A walk goes on through a driveway,
    except where the photograph shows the driveway's own paving laid right across it."""
    out = []
    for w in found:
        n = len(w['p'])
        mode = 'wrap' if w['closed'] else 'nearest'
        score, known = nd.uniform_filter1d(w['score'], 25, mode=mode), w['gap'] < 1.5
        on = (score > 0.2) | (known & (nd.uniform_filter1d(w['score'], 61, mode=mode) > 0.02))
        on &= nd.uniform_filter1d(w['lot'].astype(float), 9, mode=mode) < 0.7
        path = w['path']
        for a, b in runs(~on):
            if a > 0 and b < n and b - a <= 44 and abs(path[a - 1] - path[b]) < 1.2:
                on[a:b] = True
        for a, b in runs(on):
            size, good = (b - a) * STEP, float(np.mean(w['score'][a:b] > 0.25))
            mapped_ = float(known[a:b].mean())
            if size < 9 or (mapped_ < 0.4 and (size < 16 or good < 0.5)):
                continue
            weight = np.clip(w['score'][a:b], 0.02, 1)
            calm = straightened(path[a:b], weight, 1.2)
            calm = nd.gaussian_filter1d(calm, 2, mode='nearest')
            middle = np.zeros(n)
            middle[a:b] = calm
            # A slab under paving stones: the driveway's color lies across, and it is not the walk's.
            cut = np.zeros(b - a, bool)
            band = np.abs(BAND[None] - calm[:, None]) < 0.55
            flank = (np.abs(BAND[None] - calm[:, None]) > 1.0) & (np.abs(BAND[None] - calm[:, None]) < 1.6) & (BAND[None] > 0.4)
            hard = (w['table'][a:b] * flank).sum(1) / flank.sum(1).clip(1) < 0.45
            clear = w['leaf'][a:b] < 0.4
            tone = sunny(w['rgb'][a:b], band & clear & ~hard[:, None])
            if tone is not None:
                for i, j in runs(hard):
                    if not 4 <= j - i <= 40:
                        continue
                    here = sunny(w['rgb'][a + i:a + j], (band & clear)[i:j])
                    by = sunny(w['rgb'][a + i:a + j], (flank & clear)[i:j])
                    if here is None or by is None:
                        continue
                    def hue(c):
                        return np.array([c[0] - c[2], c.mean() * 0.6])
                    if np.abs(hue(here) - hue(tone)).max() > 24 and np.abs(here - by).max() < 14:
                        cut[i:j] = True
            pieces_ = [(i, j) for i, j in runs(~cut) if j - i > 8]
            for i, j in pieces_:
                for c in range(i, j, 120):
                    e = min(c + 121, j)
                    if j - e < 40:
                        e = j
                    wide = slab_width(w, range(a + c, a + e), middle)
                    rest = [v for v in (slab_width(w, range(a + i, a + j), middle),) if v]
                    out.append({'q': w['p'][a + c:a + e] + calm[c:e, None] * w['out'][a + c:a + e], 'width': wide or (rest[0] if rest else 1.5), 'read': wide is not None,
                                'good': float(np.mean(w['score'][a + c:a + e] > 0.25)), 'known': float(known[a + c:a + e].mean())})
                    if e == j:
                        break
    return out


def park_paths():
    """The paths that do not run beside a street, moved onto the slab the lidar shows."""
    out = []
    o = np.arange(-3.2, 3.21, 0.1)
    for f in mapped('path'):
        t = f['tags']
        if f['shape'] != 'line' or t.get('footway') in ('sidewalk', 'crossing', 'traffic_island') or t.get('bridge') == 'yes' or t.get('layer') in ('-1', '2'):
            continue
        for line in pieces(LineString(C.metres(f['at'])).intersection(covered()), 6):
            p, _ = stations(line, STEP)
            p = eased(p, 1.5) if len(p) > 8 else p
            n = across(p, STEP)
            q = p[:, None] + o[None, :, None] * n[:, None]
            soft, sure, rgb, light, leaf = walk_evidence(q)
            best = None
            for wide in (1.2, 1.5, 1.8, 2.4, 3.0, 3.6):
                k = int(wide / 0.1)
                inner = window_mean(soft, k | 1)
                rim = 0.5 * (window_mean(moved(soft, k // 2 + 3), 3) + window_mean(moved(soft, -(k // 2 + 3)), 3))
                c = (rim - inner) * window_mean(sure, k | 1)
                path = best_path(-nd.uniform_filter1d(c, 7, axis=0, mode='nearest') + 0.05 * np.abs(o)[None], 3, len(o) - 3, 0.12, 2.0, 5)
                got = float(c[np.arange(len(p)), path].mean()) * wide ** 0.25
                if best is None or got > best[0]:
                    best = (got, wide, path)
            got, wide, path = best
            told = t.get('width', '').replace("'", '')
            if got < 0.12:
                path, wide = np.full(len(p), len(o) // 2), float(told) * 0.3048 if told else 1.5
            d = nd.gaussian_filter1d(nd.median_filter(o[path], 9, mode='nearest'), 3, mode='nearest')
            band = np.abs(o[None] - d[:, None]) < wide / 2 - 0.2
            tone = sunny(rgb, band & (leaf < 0.4))
            surface = {'asphalt': 'asphalt', 'concrete': 'concrete', 'paved': 'concrete'}.get(t.get('surface'))
            if not surface:
                surface = 'concrete' if tone is None or tone.mean() > 135 else 'asphalt'
            out.append({'q': p + d[:, None] * n, 'width': wide, 'surface': surface, 'color': tone, 'read': got >= 0.12})
    return out


# ---------------------------------------------------------------- brick crossings, read off the photograph

# The three junctions of East Davis Boulevard laid in brick: a line on each side, west, north, east, south.
BRICK = [
    (((387.5, -615.9), (391.3, -608.4)), ((394.4, -625.2), (403.3, -629.5)), ((416.9, -624.2), (418.4, -620.7)), ((403.1, -608.6), (411.9, -613.1))),
    (((463.0, -461.3), (467.9, -450.7)), ((470.1, -471.0), (477.7, -474.4)), ((490.6, -473.3), (494.9, -464.2)), ((480.1, -450.7), (488.1, -454.2))),
    (((538.6, -304.0), (542.3, -296.2)), ((546.3, -312.7), (553.2, -316.1)), ((566.0, -315.5), (569.7, -307.7)), ((554.6, -295.6), (563.7, -300.0))),
]


def meeting(a, b):
    (p, q), (r, s) = np.array(a, float), np.array(b, float)
    u, v = q - p, s - r
    return p + ((r[0] - p[0]) * v[1] - (r[1] - p[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]) * u


def brick():
    out = []
    for sides in BRICK:
        g = Polygon([meeting(sides[k], sides[(k + 1) % 4]) for k in range(4)])
        g = shapely.affinity.translate(g, 0.04, -0.08)  # from the photograph's place to the lidar's
        x0, z0, x1, z1 = g.bounds
        u, v = np.meshgrid(np.arange(x0, x1, 0.2), np.arange(z0, z1, 0.2))
        prepare(g)
        out.append((g, 'brick', sunny(photo_at(np.dstack([u, v])), contains_xy(g, u, v))))
    return out


# ---------------------------------------------------------------- stop signs


def signs(found, bars=()):
    """Stop and yield signs of the map, moved to the right-hand curb beside the stop bar they belong to."""
    lines = [LineString(s['p']) for s in found]
    ends = STRtree(lines)
    out = []
    for f in mapped('furniture'):
        kind = {'stop': 'stop', 'give_way': 'yield'}.get(f['tags'].get('highway'))
        if not kind:
            continue
        at = Point(C.metres([f['at']])[0])
        near = [k for k in ends.query(at.buffer(6)) if lines[k].distance(at) < 6]
        if not near:
            continue
        k = min(near, key=lambda k: lines[k].distance(at))
        s, line = found[k], lines[k]
        here = line.project(at)
        # It is meant for whoever drives towards the nearest crossing with another street.
        best = None
        for j in ends.query(at.buffer(45)):
            if j == k:
                continue
            for g in getattr(line.intersection(lines[j].buffer(0.5)), 'geoms', [line.intersection(lines[j].buffer(0.5))]):
                if not g.is_empty:
                    d = line.project(g.centroid) - here
                    if best is None or abs(d) < abs(best):
                        best = d
        for e in (0.0, line.length):
            if best is None and abs(e - here) < 40:
                best = e - here
        if best is None:
            continue
        ahead = 1 if best > 0 else -1
        if s['oneway'] and f['tags'].get('direction') is None and best is not None:
            ahead = 1 if best > 0 else -1
        i = int(np.clip(round(here / STEP), 0, len(s['p']) - 1))
        for bar in bars:  # beside the stop bar, where one is painted
            mid = Point(*bar['p'].mean(0))
            if mid.distance(at) < 9 and line.distance(mid) < s['off'][0][i] + s['off'][1][i]:
                i = int(np.clip(round(line.project(mid) / STEP), 0, len(s['p']) - 1))
                break
        side = 1 if ahead > 0 else 0  # to the right of the way one drives
        way = 1 if side else -1
        q = s['p'][i] + way * (s['off'][side][i] + 0.75) * s['n'][i]
        t = np.array([s['n'][i][1], -s['n'][i][0]]) * ahead
        out.append({'at': q, 'faces': round(math.degrees(math.atan2(-t[0], t[1])) % 360), 'kind': kind, 'ref': f['id']})
    return out


# ---------------------------------------------------------------- the paint

# Along the shops of East Davis Boulevard the lines of the parking bays run on over the concrete apron.
APRONS = box(330, -740, 660, -240)


def read_paint(area=None, patience=85):
    """The strokes of every square, kept as they are done."""
    import paint

    started = time.time()
    ground = pickle.loads((WORK / 'outline.pkl').read_bytes())['full']
    wider = unary_union([ground.buffer(0.15), ground.buffer(4.5).intersection(APRONS)])
    path = WORK / 'strokes.pkl'
    done = pickle.loads(path.read_bytes()) if path.exists() else {}
    x0, z0, x1, z1 = area or ground.bounds
    side = paint.SIDE
    todo = [(bx, bz) for bx in range(int(x0 // side), int(x1 // side) + 1) for bz in range(int(z0 // side), int(z1 // side) + 1)]
    prepare(ground)
    for n, (bx, bz) in enumerate(todo):
        if (bx, bz) in done or not ground.intersects(box(bx * side, bz * side, bx * side + side, bz * side + side)):
            continue
        done[bx, bz] = paint.read_square(bx, bz, ground, wider, lidar_window, drawn)
        if time.time() - started > patience:
            path.write_bytes(pickle.dumps(done))
            print('paint', n, 'of', len(todo), flush=True)
            return False
    path.write_bytes(pickle.dumps(done))
    print('paint ready', sum(len(v) for v in done.values()), flush=True)
    return True


def make_paint(area=None):
    """From the strokes of all the squares to the lines as they are painted."""
    import paint

    d = pickle.loads((WORK / 'outline.pkl').read_bytes())
    marks = [m for some in pickle.loads((WORK / 'strokes.pkl').read_bytes()).values() for m in some]
    if area:
        marks = [m for m in marks if area[0] <= m['p'].mean(0)[0] < area[2] and area[1] <= m['p'].mean(0)[1] < area[3]]
    marks = paint.merged(marks)
    print(len(marks), 'strokes joined', flush=True)
    sheets = paint.Sheets()
    streets = d['streets']
    courses = [paint.Course(s['p'], STEP) for s in streets]
    lines, rest = paint.along_streets(marks, courses, [ribbon(s).buffer(0.5) for s in streets], sheets)
    painted = unary_union([ribbon(s) for s in streets if RANK[s['kind']] < 5 or s['name'] in WIDE]).buffer(1)
    prepare(painted)
    rest = paint.tidied(rest, lines, lambda q: not contains_xy(painted, *q))
    return lines + rest


# ---------------------------------------------------------------- the file


def hexed(c):
    return '#%02x%02x%02x' % tuple(int(round(float(v))) for v in np.clip(c, 0, 255))


def write_out(parts):
    """Everything as one file, each list with what holds for all its rows at its head."""
    lidar, photo = 'usgs-lidar-2025', 'county-aerial-2023'
    out = {
        'period': 'present', 'built': '2026-12-23',
        'note': 'The public streets of Davis Islands and the landing on Bayshore. Positions are WGS84 longitude, latitude; widths are metres. A row that says nothing of its confidence has that of its list.',
        'sources': {
            lidar: {'title': 'USGS 3DEP, FL_HillsboroughPinellas_B24', 'date': '2025-01', 'rights': 'public domain', 'method': 'ground returns, their height and strength'},
            photo: {'title': 'Hillsborough County aerial photograph', 'date': '2022-11 to 2023-01', 'rights': 'terms of reuse not stated; only colors and positions measured from it are kept', 'method': 'read by scripts/scene/streets.py'},
            'osm': {'title': 'OpenStreetMap', 'rights': 'Open Database License 1.0, OpenStreetMap contributors', 'method': 'which streets there are, their names, sidewalks and stop signs'}},
        'counts': {}}
    out.update(parts)
    out['counts'] = {k: len(v['rows']) for k, v in parts.items()}

    def row(v):
        return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

    text = []
    for key, value in out.items():
        if isinstance(value, dict) and 'rows' in value:
            head = ', '.join(f'{json.dumps(k)}: {json.dumps(v)}' for k, v in value.items() if k != 'rows')
            text.append(f'{json.dumps(key)}: {{{head}, "rows": [\n' + ',\n'.join(row(v) for v in value['rows']) + '\n]}')
        else:
            text.append(f'{json.dumps(key)}: {json.dumps(value)}')
    path = C.DATA / 'streets-2026.json'
    path.write_text('{\n' + ',\n'.join(text) + '\n}\n')
    print(path, f'{path.stat().st_size / 1e6:.2f} MB', out['counts'])


def simple(q, tolerance=0.03):
    return shapely.get_coordinates(LineString(q).simplify(tolerance))


def build():
    lidar, photo = 'usgs-lidar-2025', 'county-aerial-2023'
    d = pickle.loads((WORK / 'roads.pkl').read_bytes())
    w = pickle.loads((WORK / 'walks.pkl').read_bytes())
    road = d['pieces']
    usual_tone = np.median([p['color'] for p in road if p['color'] is not None], 0)
    tone = {k: np.median(v, 0) for k, v in _by_street(road).items()}
    parts = {'roads': {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'note': 'Curb to curb, medians and islands cut out. Pieces meet corner to corner. The color is the asphalt in the sun, from the photograph of 2022-11 to 2023-01.', 'rows': [
        {'ring': C.lonlat(np.array(p['ground'].exterior.coords)[:-1]), 'holes': [C.lonlat(np.array(h.coords)[:-1]) for h in p['ground'].interiors],
         'surface': p['surface'], 'color': hexed(p['color'] if p['color'] is not None else tone.get(p['street'], usual_tone))} for p in road]}}
    parts['kerbs'] = {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'note': 'Where the edge of the road steps up. Open where a driveway drops the curb.', 'rows': [
        {'line': C.lonlat(simple(q)), 'height': round(min(h, 0.2), 2)} for q, h in d['curbs']]}
    parts['sidewalks'] = {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'rows': [
        {'line': C.lonlat(simple(s['q'], 0.04)), 'width': round(s['width'], 1), **({} if s['good'] > 0.45 else {'confidence': 'interpreted'})} for s in w['walks']],
        'note': 'Middle lines of the slabs. Interpreted where trees or paving on both sides hide the slab and it is carried on between the ends that are seen, along the line OpenStreetMap has.'}
    parts['paths'] = {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'note': 'Paths that do not run beside a street, found from OpenStreetMap and moved onto what the lidar shows.', 'rows': [
        {'line': C.lonlat(simple(s['q'], 0.05)), 'width': round(s['width'], 1), 'surface': s['surface'], 'color': hexed(s['color'] if s['color'] is not None else (190, 184, 170)), **({} if s['read'] else {'confidence': 'interpreted', 'source': 'osm'})} for s in w['paths']]}
    marks = WORK / 'paint.pkl'
    if marks.exists():
        rows = pickle.loads(marks.read_bytes())
        parts['paint'] = {'source': f'{lidar}+{photo}', 'date': '2025-01', 'confidence': 'measured', 'note': 'Strokes. Interpreted where a tree or a parked car hides a part of a line that plainly runs on.', 'rows': [
            {'line': C.lonlat(m['p']), 'width': round(m['w'], 2), 'color': m['color'], **({} if m['sure'] == 'measured' else {'confidence': m['sure']})} for m in rows]}
    bars = [m for m in pickle.loads(marks.read_bytes()) if m.get('kind') == 'mark' and m['w'] >= 0.3 and np.hypot(*(m['p'][1] - m['p'][0])) > 2] if marks.exists() else []
    parts['stops'] = {'source': 'osm', 'date': '2026-12', 'confidence': 'interpreted', 'note': 'Stop and yield signs of OpenStreetMap, set at the right-hand curb. faces is the compass bearing the sign looks to.', 'rows': [
        {'at': C.lonlat([s['at']])[0], 'faces': s['faces'], 'kind': s['kind'], 'ref': s['ref']} for s in signs(d['streets'], bars)]}
    write_out(parts)


def _by_street(road):
    found = defaultdict(list)
    for p in road:
        if p['color'] is not None:
            found[p['street']].append(p['color'])
    return found


# ---------------------------------------------------------------- to look at


def look(x0, z0, x1, z1, out, edge=1100):
    """The file drawn as it will be seen, beside the photograph, and its outlines on the photograph."""
    d = json.loads((C.DATA / 'streets-2026.json').read_text())
    s = edge / max(x1 - x0, z1 - z0)
    u, v = np.meshgrid(x0 + (np.arange(int((x1 - x0) * s)) + 0.5) / s, z0 + (np.arange(int((z1 - z0) * s)) + 0.5) / s)
    photo = photo_at(np.dstack([u, v])).clip(0, 255).astype(np.uint8)[..., ::-1].copy()
    plan = np.full_like(photo, 0)
    plan[:] = (96, 128, 112)

    def cells(line):
        return np.round((C.metres(line) - [x0, z0]) * s * 16).astype(np.int32)

    def bgr(h):
        return tuple(int(h[k:k + 2], 16) for k in (5, 3, 1))

    near = box(x0, z0, x1, z1)

    def shown(line):
        q = C.metres(line)
        return near.intersects(box(*q.min(0), *q.max(0)))

    def broad(im, line, width, color):
        g = LineString(C.metres(line)).buffer(width / 2, cap_style=2)
        for p in polygons(g):
            cv2.fillPoly(im, [np.round((np.array(p.exterior.coords) - [x0, z0]) * s * 16).astype(np.int32)], color, cv2.LINE_AA, 4)

    for r in d['paths']['rows']:
        if shown(r['line']):
            broad(plan, r['line'], r['width'], bgr(r['color']))
            cv2.polylines(photo, [cells(r['line'])], False, (255, 120, 0), 1, cv2.LINE_AA, 4)
    for r in d['sidewalks']['rows']:
        if shown(r['line']):
            broad(plan, r['line'], r['width'], (176, 196, 204) if 'confidence' not in r else (150, 176, 214))
            for p in polygons(LineString(C.metres(r['line'])).buffer(r['width'] / 2, cap_style=2)):
                cv2.polylines(photo, [np.round((np.array(p.exterior.coords) - [x0, z0]) * s * 16).astype(np.int32)], True, (255, 160, 0) if 'confidence' not in r else (0, 140, 255), 1, cv2.LINE_AA, 4)
    for r in d['roads']['rows']:
        if shown(r['ring']):
            cv2.fillPoly(plan, [cells(r['ring']), *[cells(h) for h in r['holes']]], bgr(r['color']), cv2.LINE_AA, 4)
            for h in (r['ring'], *r['holes']):
                cv2.polylines(photo, [cells(h)], True, (0, 255, 255), 1, cv2.LINE_AA, 4)
    for r in d['kerbs']['rows']:
        if shown(r['line']):
            cv2.polylines(plan, [cells(r['line'])], False, (214, 226, 230), max(1, round(0.15 * s)), cv2.LINE_AA, 4)
            cv2.polylines(photo, [cells(r['line'])], False, (0, 0, 255), 1, cv2.LINE_AA, 4)
    for r in d.get('paint', {'rows': []})['rows']:
        if shown(r['line']):
            broad(plan, r['line'], r['width'], (245, 248, 248) if r['color'] == 'white' else (60, 176, 232))
            cv2.polylines(photo, [cells(r['line'])], False, (255, 0, 255) if 'confidence' not in r else (0, 255, 0), 1, cv2.LINE_AA, 4)
    for r in d['stops']['rows']:
        if shown([r['at'], r['at']]):
            a = cells([r['at']])[0]
            t = math.radians(r['faces'])
            b = a + np.round(np.array([math.sin(t), -math.cos(t)]) * 2.5 * s * 16).astype(int)
            for im in (plan, photo):
                cv2.circle(im, tuple(int(k) for k in a), int(0.6 * s * 16), (40, 40, 220), -1, cv2.LINE_AA, 4)
                cv2.line(im, tuple(int(k) for k in a), tuple(int(k) for k in b), (40, 40, 220), 2, cv2.LINE_AA, 4)
    step = 10 if x1 - x0 <= 130 else 20 if x1 - x0 <= 300 else 50
    for im in (photo, plan):
        for k in range(math.ceil(x0 / step) * step, int(x1) + 1, step):
            cv2.putText(im, str(k), (int((k - x0) * s), 10), 0, 0.35, (0, 0, 255), 1)
        for k in range(math.ceil(z0 / step) * step, int(z1) + 1, step):
            cv2.putText(im, str(k), (0, int((k - z0) * s)), 0, 0.35, (0, 0, 255), 1)
    cv2.imwrite(out, np.hstack([photo, plan]) if x1 - x0 < 1.6 * (z1 - z0) else np.vstack([photo, plan]), [cv2.IMWRITE_JPEG_QUALITY, 88])


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'layers':
        sys.exit(0 if layers() else 3)
    if what == 'edges':
        area = tuple(map(float, sys.argv[2:6])) if len(sys.argv) > 5 else None
        t = time.time()
        found = edges(area, 1e9 if area else 85)
        if found:
            (WORK / ('edges-try.pkl' if area else 'edges.pkl')).write_bytes(pickle.dumps(found))
            print(len(found), 'streets', round(time.time() - t), 's')
    if what == 'again':  # the last look once more, for the streets named by number or for all
        path = WORK / 'edges.pkl'
        found, t = pickle.loads(path.read_bytes()), time.time()
        part = WORK / 'again.pkl'
        done = pickle.loads(part.read_bytes()) if part.exists() else {}
        shapes = ribbons_of(found)
        for k in map(int, sys.argv[2:]) if len(sys.argv) > 2 else range(len(found)):
            if k not in done and time.time() - t < 80:
                done[k] = next_look(k, found, shapes)
        if len(sys.argv) > 2 or len(done) == len(found):
            for k, v in done.items():
                found[k].update(v)
            path.write_bytes(pickle.dumps(found))
            part.unlink(missing_ok=True)
        else:
            part.write_bytes(pickle.dumps(done))
            print(len(done), 'of', len(found))
            sys.exit(3)
    if what == 'more':
        path = WORK / 'edges.pkl'
        path.write_bytes(pickle.dumps(more(pickle.loads(path.read_bytes()))))
    if what == 'roads':
        t = time.time()
        found = pickle.loads((WORK / f'{sys.argv[2] if len(sys.argv) > 2 else "edges"}.pkl').read_bytes())
        ground = together(with_traces(found))
        full, told = junctions(ground)
        print(len(told), 'corners', round(time.time() - t), 's', flush=True)
        whole, stand = islands(full)
        stand = [v for v in stand if v[1] > 0.5 and v[2] > 0.3 and not v[0].is_empty]
        for g, rise, jump, size in stand:
            print('island', [round(v) for v in (ring_centre(g))], round(size, 1), round(rise, 2), round(jump, 2))
        full = whole.difference(unary_union([g for g, *_ in stand])) if stand else whole
        full = unary_union([g.simplify(0.03) for g in polygons(full, 5)])
        (WORK / 'outline.pkl').write_bytes(pickle.dumps({'ground': ground, 'full': full, 'told': told, 'stand': stand, 'streets': found}))
        print(round(time.time() - t), 's')
    if what == 'pieces':
        t = time.time()
        d = pickle.loads((WORK / 'outline.pkl').read_bytes())
        d['curbs'] = curbs(d['full'])
        print(len(d['curbs']), 'curbs', round(sum(LineString(q).length for q, _ in d['curbs'])), 'm', round(time.time() - t), 's', flush=True)
        d['pieces'] = in_pieces(d['full'], d['streets'], brick())
        (WORK / 'roads.pkl').write_bytes(pickle.dumps(d))
        print(len(d['pieces']), 'pieces, the most corners', max(len(p['ground'].exterior.coords) for p in d['pieces']), round(time.time() - t), 's')
    if what == 'walks':
        t = time.time()
        d = pickle.loads((WORK / 'outline.pkl').read_bytes())
        found = sidewalks(d['full'])
        w = {'walks': slabs(found), 'paths': park_paths(), 'raw': [{k: v[k] for k in ('p', 'out', 'closed', 'path', 'score', 'gap', 'lot')} for v in found]}
        (WORK / 'walks.pkl').write_bytes(pickle.dumps(w))
        print(len(w['walks']), 'sidewalks', round(sum(LineString(s['q']).length for s in w['walks'])), 'm;', len(w['paths']), 'paths', round(time.time() - t), 's')
    if what == 'paint':
        sys.exit(0 if read_paint(tuple(map(float, sys.argv[2:6])) if len(sys.argv) > 5 else None) else 3)
    if what == 'strokes':
        t = time.time()
        rows = make_paint(tuple(map(float, sys.argv[2:6])) if len(sys.argv) > 5 else None)
        (WORK / ('paint-try.pkl' if len(sys.argv) > 5 else 'paint.pkl')).write_bytes(pickle.dumps(rows))
        print(len(rows), 'strokes', round(sum(np.hypot(*(m['p'][1] - m['p'][0])) for m in rows)), 'm', round(time.time() - t), 's')
    if what == 'look':
        look(*map(float, sys.argv[2:6]), sys.argv[6])
    if what == '':
        build()
