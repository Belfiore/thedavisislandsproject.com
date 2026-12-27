"""The public streets as they are: carriageways curb to curb, curbs, sidewalks, paths, paint, stop signs.

  python scripts/scene/streets.py layers             the lidar near the streets as rasters, a square at a time
  python scripts/scene/streets.py edges [area]       where the asphalt ends on either side of every street
  python scripts/scene/streets.py more               streets added to the network since the last reading
  python scripts/scene/streets.py again [streets]    a second look at the edges, with the neighbours known
  python scripts/scene/streets.py roads [area]       the carriageways with junctions, medians and islands, the curbs evened
  python scripts/scene/streets.py pieces             the same cut into pieces with their color, and the curbs
  python scripts/scene/streets.py walks [share of]   sidewalks and the paths of the parks
  python scripts/scene/streets.py paint [area] [share of]    every painted stroke, a square at a time
  python scripts/scene/streets.py strokes [area]     the strokes made into whole lines
  python scripts/scene/streets.py gild               the last step of that alone: the yellow lines
  python scripts/scene/streets.py arrows             the arrows on the lanes
  python scripts/scene/streets.py                    put it together, write data/scene/streets-2026.json
  python scripts/scene/streets.py look x0 z0 x1 z1 out.jpg    draw the result over the photograph

An area is x0 z0 x1 z1 in scene metres. `again`, `layers`, `edges`, `walks` and `paint` stop after a
minute and a half with exit code 3 and go on where they stopped when called again.

Everything on the way is kept in .local/streets, which Git ignores.

How it is read. The lidar of January 2025 sends back a strong pulse from grass, a middling one from
concrete, a weak one from asphalt and a very strong one from road paint, and it does so under the
trees and in the shade as well. It also shows the curb as a step. So the lidar finds the edges and
most of the paint, and the County's photograph (8 cm, November 2022 to January 2023) gives the
colors and the fine paint the lidar is too coarse for. Every street is unrolled along its middle
line, the best edge on either side is found over its whole length at once, and the corners of the
junctions take the radius that fits the step best. A few places no rule reads well, the shops of East
Davis Boulevard, the bulbs at its crossings and the street through the hospital, were traced by eye
off both surveys: those lines stand in this file as lists of scene metres. So does the paint at the
junction beside Villa de Leon (REPAINTED).
"""
import hashlib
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
from scipy.interpolate import PchipInterpolator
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

        # The road to the airport and the hospital's street run over private land: there it says nothing.
        on = on & ~lot[:, MID - 10:MID + 11].any(1, keepdims=True)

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
        [(411.0, -612.0), (416.5, -601.6), (421.1, -603.5), (424.4, -597.8), (426.1, -593.9), (428.1, -589.7), (431.1, -589.5), (434.1, -583.2), (437.4, -576.5), (441.6, -568.0),
         (443.5, -563.8), (445.6, -559.3), (448.4, -553.5), (454.9, -540.4), (461.4, -527.0), (468.0, -513.5), (474.6, -499.4), (476.1, -495.3), (475.4, -492.9), (476.8, -489.2),
         (478.4, -484.8), (480.2, -481.2), (475.9, -478.6), (489.6, -450.8), (494.2, -452.4), (498.8, -443.0), (503.7, -434.3), (505.6, -429.3), (510.0, -420.6), (523.0, -393.3),
         (527.7, -384.1), (532.2, -374.6), (536.2, -366.1), (556.0, -324.6), (552.0, -322.4), (554.6, -316.1), (563.3, -299.2), (566.4, -291.8), (571.4, -293.5), (582.6, -270.4)]),
    ('East Davis Boulevard',
        [(404.0, -608.2), (409.1, -598.3), (404.4, -595.2), (410.4, -583.4), (412.1, -579.8), (413.9, -575.6), (416.3, -570.7), (415.9, -571.6), (424.9, -552.9), (427.5, -548.0),
         (425.5, -545.2), (430.9, -534.5), (437.4, -520.9), (444.0, -507.4), (449.0, -497.2), (452.1, -497.0), (455.1, -491.2), (458.3, -484.8), (463.8, -473.4), (468.4, -475.0),
         (481.9, -447.4), (477.6, -444.8), (482.5, -434.4), (486.0, -427.3), (488.3, -421.5), (490.2, -417.4), (492.7, -413.8), (490.7, -411.0), (494.3, -403.8), (498.4, -395.3),
         (502.0, -386.6), (506.6, -377.5), (510.3, -370.4), (512.6, -365.9), (515.6, -365.6), (519.5, -358.0), (527.2, -342.2), (539.2, -317.0), (544.4, -318.6), (546.6, -313.1),
         (555.6, -296.2), (558.9, -288.4), (554.5, -285.9), (566.0, -262.1)]),
]


# The road along the beach has no curb and sand on both sides, which the heights cannot tell from the
# road. Its breadth was read off the lidar's strength, and off the photograph where sand has blown over
# it: a point of the middle line and how far the asphalt goes from there, to the left and to the right.
BREADTHS = {
    'Severn Avenue': (
        [
            (1089.0, 1251.7, 3.4), (1092.9, 1261.0, 3.7), (1095.2, 1270.7, 4.3), (1096.2, 1280.6, 4.7), (1096.6, 1290.6, 5.0), (1096.7, 1300.6, 5.2), (1097.1, 1310.6, 5.4),
            (1097.6, 1320.6, 5.6), (1098.0, 1330.6, 5.6), (1098.5, 1340.6, 5.5), (1099.2, 1350.5, 5.3), (1100.7, 1360.4, 4.7), (1102.8, 1370.2, 3.4), (1104.0, 1380.1, 2.7),
            (1103.9, 1390.1, 2.4), (1104.2, 1400.1, 2.3), (1103.7, 1410.1, 2.4), (1101.5, 1419.8, 2.7), (1098.7, 1429.4, 3.2), (1095.0, 1438.7, 3.4), (1090.4, 1447.6, 3.4),
            (1084.9, 1455.9, 3.4), (1079.2, 1464.1, 3.3), (1076.2, 1468.1, 3.3), (1069.5, 1475.5, 3.7), (1062.4, 1482.6, 4.2), (1055.9, 1490.2, 4.2), (1049.9, 1498.2, 3.7),
            (1043.9, 1506.2, 3.3), (1037.3, 1513.7, 3.1), (1029.7, 1520.3, 3.4), (1024.8, 1523.7, 4.2), (1018.0, 1527.9, 5.4), (1011.2, 1532.1, 6.0), (1004.7, 1536.7, 5.7),
            (998.4, 1541.7, 4.6)
        ],
        [
            (1089.0, 1251.7, 3.4), (1092.9, 1261.0, 3.1), (1095.2, 1270.7, 2.9), (1096.2, 1280.6, 2.1), (1096.6, 1290.6, 1.5), (1096.7, 1300.6, 1.1), (1097.1, 1310.6, 0.9),
            (1097.6, 1320.6, 0.8), (1098.0, 1330.6, 0.9), (1098.5, 1340.6, 1.3), (1099.2, 1350.5, 1.7), (1100.7, 1360.4, 2.4), (1102.8, 1370.2, 3.0), (1104.0, 1380.1, 3.2),
            (1103.9, 1390.1, 3.0), (1104.2, 1400.1, 3.1), (1103.7, 1410.1, 3.2), (1101.5, 1419.8, 3.2), (1098.7, 1429.4, 3.2), (1095.0, 1438.7, 3.2), (1090.4, 1447.6, 3.1),
            (1084.9, 1455.9, 2.9), (1079.2, 1464.1, 2.6), (1076.2, 1468.1, 2.5), (1069.5, 1475.5, 2.5), (1062.4, 1482.6, 2.7), (1055.9, 1490.2, 3.2), (1049.9, 1498.2, 3.9),
            (1043.9, 1506.2, 4.4), (1037.3, 1513.7, 4.5), (1029.7, 1520.3, 4.0), (1024.8, 1523.7, 3.1), (1018.9, 1527.4, 1.5), (1014.6, 1530.0, 3.0), (1011.2, 1532.1, 5.2),
            (1008.3, 1534.1, 7.6), (1006.3, 1535.5, 9.0)
        ],
    ),
}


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
    for name, sides in BREADTHS.items():
        for s in found:
            line = LineString(s['p'])
            if s['name'] != name or line.distance(Point(sides[0][0][:2])) > 1:
                continue
            for side, told in enumerate(sides):
                at = np.array([line.project(Point(v[:2])) for v in told]) / line.length * (len(s['p']) - 1)
                a, b = int(at[0]), int(at[-1])
                s['off'][side][a:b + 1] = nd.gaussian_filter1d(np.interp(np.arange(a, b + 1), at, [v[2] for v in told]), 6, mode='nearest')
    return found


# ---------------------------------------------------------------- the carriageways


# Where several streets run together no pair of edges tells the whole shape. These rings were read by
# eye off the lidar's heights and strengths, in scene metres, along the road's side of the curb. A ring
# may lie over ground that is no road anyway: only the side towards the road counts.

# Asphalt between the edges of several streets that belongs to none of them.
FILLED = [
    # Around the island at the fork of East and West Davis Boulevard, which is cut out afterwards.
    [(130.0, -911.0), (133.8, -968.0), (139.6, -968.0), (150.8, -932.0), (150.0, -927.0)],
    # The drive to the hospital's west side, and the bay beside the road that comes off the bridge.
    [(-200.5, -1692.0), (-198.9, -1697.0), (-200.0, -1700.5), (-203.0, -1702.0), (-206.0, -1702.0), (-206.0, -1709.8), (-198.0, -1709.2), (-191.0, -1708.4), (-189.6, -1709.0), (-189.8, -1714.6),
     (-186.0, -1713.2), (-182.0, -1711.4), (-179.0, -1700.0), (-190.0, -1694.0), (-199.0, -1690.5)],
    [(-132.0, -1631.5), (-126.3, -1625.6), (-121.5, -1622.7), (-115.0, -1617.9), (-109.0, -1613.6), (-108.0, -1618.0), (-116.0, -1626.0)],
    # A street that runs on where a parked truck and the trees hid it from both.
    [(-228.4, 623.3), (-222.1, 628.0), (-229.1, 639.6), (-236.6, 635.2)],
    # East Davis Boulevard north of the first brick crossing, and the two bays that begin behind its corners.
    [(388.0, -640.5), (398.0, -645.5), (400.0, -640.0), (407.0, -628.0), (404.0, -622.0), (391.0, -620.0)],
    [(416.4, -601.4), (420.7, -603.8), (423.3, -599.0), (426.1, -593.6), (418.0, -590.0), (414.0, -598.0)],
    [(407.6, -598.2), (404.7, -596.3), (405.7, -592.0), (407.6, -588.0), (412.0, -590.0), (410.0, -598.0)],
    # A corner beside a canal bridge, and an edge under a tree.
    [(-216.0, 586.5), (-212.0, 586.6), (-207.6, 586.4), (-203.5, 585.4), (-199.8, 583.9), (-203.0, 589.0), (-209.0, 590.0), (-216.0, 589.0)],
    [(-298.0, -387.7), (-294.0, -387.5), (-289.0, -386.9), (-284.0, -386.4), (-279.0, -386.3), (-274.0, -386.6), (-268.0, -387.2), (-268.0, -383.0), (-298.0, -383.0)],
    # The road from Columbia Drive to the hospital's garage.
    [(93.4, -1481.5), (91.5, -1479.3), (89.0, -1477.3), (86.0, -1475.0), (83.0, -1472.4), (80.0, -1469.7), (76.5, -1466.4), (73.3, -1463.3), (70.5, -1460.8), (68.0, -1458.8), (65.5, -1457.2),
     (63.0, -1456.2), (60.5, -1455.9), (57.0, -1457.0), (55.0, -1450.0), (70.0, -1434.0), (76.3, -1439.4), (75.2, -1441.2), (74.3, -1443.2), (73.8, -1445.4), (73.9, -1447.6), (74.8, -1449.9),
     (76.6, -1452.4), (79.0, -1454.7), (81.3, -1456.3), (84.6, -1458.7), (88.0, -1461.2), (92.0, -1464.2), (96.0, -1467.3), (99.0, -1469.8), (100.8, -1472.0), (102.0, -1474.4), (102.6, -1477.5)],
    # Where Bayshore meets Platt Street and its bridge.
    [(-139.0, -2192.0), (-133.0, -2192.5), (-128.0, -2188.8), (-120.0, -2186.6), (-112.0, -2186.0), (-112.0, -2169.6), (-118.0, -2168.2), (-124.0, -2164.0), (-131.0, -2158.3), (-139.0, -2160.0),
     (-143.0, -2178.0)],
]

# Corners and planters that stand out into the road.
CUT = [
    # East Davis Boulevard, the northern brick crossing.
    [(380.6, -636.6), (383.4, -637.0), (386.0, -638.7), (387.2, -638.9), (388.2, -638.2), (389.6, -635.8), (391.5, -632.3), (393.0, -630.0), (394.0, -627.5), (394.4, -625.0),
     (394.1, -622.7), (393.3, -620.5), (391.8, -618.6), (390.0, -617.2), (387.5, -615.9), (384.0, -614.9), (382.0, -618.0)],
    [(397.3, -650.0), (399.2, -646.6), (396.6, -644.9), (395.7, -644.1), (395.6, -643.2), (396.4, -641.3), (398.3, -637.3), (400.3, -633.2), (401.8, -630.9), (403.8, -629.3), (406.0, -628.4),
     (408.5, -628.1), (411.0, -628.6), (414.0, -629.8), (418.0, -631.9), (422.0, -634.1), (421.0, -639.0), (410.0, -652.0), (399.0, -652.0)],
    [(441.0, -631.4), (438.4, -630.1), (430.0, -626.2), (422.0, -622.4), (418.0, -620.4), (415.5, -618.4), (413.5, -615.9), (412.2, -613.3), (411.9, -611.0), (412.3, -608.5), (413.3, -606.0),
     (414.8, -602.9), (415.6, -601.6), (416.4, -601.4), (420.8, -604.0), (423.4, -599.0), (426.0, -593.8), (427.3, -590.8), (433.0, -592.0), (442.0, -625.0)],
    # The middle one.
    [(462.8, -475.0), (463.6, -473.0), (467.4, -474.8), (468.4, -474.9), (469.2, -474.1), (469.7, -472.5), (470.0, -470.5), (470.0, -468.5), (469.5, -466.5), (468.5, -464.8), (467.2, -463.6),
     (465.5, -462.7), (463.2, -461.6), (460.0, -460.1), (457.0, -458.7), (455.0, -462.0), (460.0, -475.0)],
    [(477.2, -487.6), (479.0, -483.6), (480.1, -481.3), (476.9, -479.9), (476.2, -479.2), (476.3, -478.2), (476.9, -477.0), (477.9, -475.6), (479.0, -474.5), (480.5, -473.5), (482.5, -472.8),
     (484.5, -472.5), (486.5, -472.7), (489.0, -473.6), (491.5, -474.8), (495.0, -476.6), (500.0, -479.2), (504.0, -481.5), (500.0, -486.0), (485.0, -490.0), (478.0, -490.0)],
    [(521.0, -475.9), (513.0, -472.2), (506.0, -469.0), (500.0, -466.1), (495.0, -463.6), (492.5, -462.2), (490.5, -460.5), (489.2, -458.8), (488.4, -457.0), (488.1, -455.3), (488.2, -453.5),
     (488.9, -451.7), (489.8, -450.8), (494.3, -453.0), (497.6, -446.9), (500.3, -441.2), (503.5, -434.4), (508.0, -436.0), (520.0, -470.0)],
    [(458.0, -445.7), (463.0, -448.2), (467.0, -450.1), (469.5, -451.2), (472.0, -452.2), (474.0, -452.6), (476.0, -452.4), (478.0, -451.6), (479.7, -450.3), (480.9, -449.0), (481.7, -447.6),
     (481.6, -446.6), (480.6, -445.9), (477.6, -444.8), (479.7, -440.5), (482.7, -434.0), (478.0, -434.0), (470.0, -443.0), (460.0, -443.0)],
    # The southern one.
    [(533.5, -329.0), (535.3, -325.2), (538.8, -317.4), (539.2, -316.6), (543.0, -318.5), (544.2, -318.4), (545.1, -317.2), (546.0, -314.2), (546.3, -312.1), (545.9, -310.0), (544.9, -308.2),
     (543.5, -306.8), (541.5, -305.7), (538.5, -304.5), (535.0, -303.1), (530.0, -300.9), (526.0, -299.0), (524.0, -303.0), (530.0, -326.0)],
    [(550.6, -336.2), (554.0, -328.8), (556.3, -323.9), (552.6, -322.6), (551.9, -322.0), (552.0, -320.6), (553.0, -318.8), (554.5, -317.3), (556.5, -316.1), (559.0, -315.4), (561.5, -315.3),
     (563.5, -316.0), (566.0, -317.2), (570.0, -319.1), (575.0, -321.4), (584.0, -325.4), (587.0, -326.9), (580.0, -333.0), (560.0, -341.0), (551.0, -339.0)],
    [(584.0, -314.2), (575.0, -309.9), (570.0, -307.4), (567.2, -305.8), (565.6, -304.2), (564.5, -302.4), (563.8, -300.6), (563.5, -298.6), (563.6, -296.6), (564.2, -294.4), (565.1, -292.5),
     (566.1, -291.7), (567.4, -291.8), (571.4, -293.7), (572.2, -292.2), (575.0, -292.0), (584.0, -311.0)],
    [(526.5, -286.4), (530.0, -288.4), (535.0, -291.4), (540.0, -294.3), (543.5, -296.0), (546.0, -297.0), (548.3, -297.2), (551.0, -296.9), (553.0, -296.1), (554.8, -295.0), (556.3, -293.3),
     (557.8, -291.0), (559.3, -288.2), (558.9, -287.5), (554.2, -285.5), (556.0, -282.3), (559.5, -275.0), (554.0, -275.0), (545.0, -286.0), (530.0, -283.0)],
    # East Davis Boulevard where the first side streets meet it.
    [(219.5, -841.0), (222.0, -836.3), (225.0, -832.0), (227.5, -828.9), (230.0, -826.3), (232.5, -824.3), (235.0, -823.1), (237.5, -822.5), (240.0, -822.7), (242.0, -823.7), (245.0, -826.3),
     (250.0, -830.5), (255.0, -835.2), (261.0, -840.5), (245.0, -843.0), (225.0, -843.0)],
    [(263.0, -829.4), (257.0, -823.9), (252.0, -819.2), (248.2, -815.6), (246.2, -813.5), (245.3, -811.6), (245.1, -809.5), (245.5, -807.3), (246.4, -805.0), (247.8, -802.6), (249.8, -799.8),
     (252.5, -796.8), (255.5, -793.8), (257.6, -792.3), (264.0, -800.0)],
    # Davis Boulevard by Villa de Leon: the nose between the two bridges' roads, and the corner across.
    [(-177.0, -1576.5), (-175.2, -1573.5), (-172.6, -1569.2), (-170.3, -1565.0), (-169.4, -1563.2), (-168.9, -1562.7), (-168.3, -1563.1), (-168.4, -1564.3), (-169.6, -1567.5), (-171.0, -1571.5),
     (-172.2, -1575.0), (-173.2, -1578.0)],
    # A corner house on South Davis Boulevard's side streets whose lawn comes to a long point.
    [(568.0, 12.5), (562.0, 6.3), (558.0, 1.5), (555.5, -0.9), (553.0, -2.7), (550.5, -4.0), (548.0, -5.1), (545.5, -5.9), (543.0, -6.2), (541.0, -6.1), (539.0, -5.6), (537.2, -4.7),
     (535.7, -3.3), (534.4, -1.3), (533.5, 1.2), (532.6, 5.0), (531.6, 9.5), (530.5, 14.0), (529.5, 18.0), (540.0, 18.0), (565.0, 14.0)],
    # Between the bridges and the hospital: the hospital's block, the strip between the road and the ramp,
    # the nose of the ramp, the block south of them, and the end of the planted strip along the bridge road.
    [(-184.5, -1666.9), (-185.1, -1670.0), (-185.3, -1675.0), (-185.2, -1682.0), (-184.3, -1686.5), (-182.5, -1690.4), (-180.2, -1693.6), (-177.5, -1695.4), (-174.0, -1696.4), (-170.0, -1696.1),
     (-166.0, -1695.2), (-160.0, -1693.8), (-150.0, -1692.0), (-140.0, -1690.4), (-120.0, -1687.3), (-100.0, -1684.6), (-85.0, -1682.3), (-75.0, -1680.6), (-65.0, -1679.6), (-60.0, -1678.6),
     (-58.2, -1677.3), (-57.5, -1675.0), (-56.4, -1672.5), (-55.0, -1670.6), (-54.8, -1669.3), (-55.6, -1667.6), (-58.0, -1664.3), (-61.0, -1660.6), (-66.0, -1656.8), (-71.0, -1653.8),
     (-78.0, -1651.0), (-85.0, -1649.4), (-95.0, -1648.4), (-105.0, -1648.6), (-113.0, -1650.0), (-121.0, -1652.1), (-130.0, -1655.3), (-140.0, -1659.2), (-150.0, -1662.7), (-160.0, -1665.2),
     (-166.0, -1666.4), (-172.5, -1667.0)],
    [(-172.0, -1661.3), (-165.0, -1660.0), (-158.0, -1658.6), (-150.0, -1656.3), (-145.0, -1654.6), (-140.0, -1652.8), (-135.0, -1651.0), (-130.0, -1649.0), (-125.0, -1647.0), (-120.0, -1644.2),
     (-115.0, -1640.3), (-110.0, -1635.3), (-105.0, -1630.0), (-100.0, -1624.9), (-95.0, -1619.8), (-90.0, -1614.6), (-85.0, -1609.5), (-80.0, -1604.4), (-75.0, -1599.2), (-70.0, -1594.0),
     (-66.0, -1589.7), (-60.0, -1583.7), (-56.5, -1580.0), (-55.0, -1573.0), (-59.0, -1577.0), (-62.0, -1580.3), (-66.0, -1584.8), (-70.0, -1589.3), (-75.0, -1594.6), (-80.0, -1599.7),
     (-85.0, -1604.8), (-90.0, -1609.8), (-95.0, -1614.3), (-100.0, -1618.5), (-105.0, -1622.4), (-110.0, -1626.3), (-115.0, -1630.2), (-120.0, -1634.0), (-127.0, -1639.0), (-130.0, -1641.2),
     (-135.0, -1644.6), (-140.0, -1647.5), (-145.0, -1650.0), (-150.0, -1652.2), (-158.0, -1655.5), (-165.0, -1658.0)],
    [(-69.0, -1650.2), (-71.0, -1648.7), (-76.0, -1645.0), (-80.0, -1642.3), (-83.0, -1640.9), (-86.0, -1639.8), (-88.5, -1638.1), (-90.3, -1635.5), (-91.0, -1632.3), (-90.5, -1629.3),
     (-89.0, -1626.7), (-85.6, -1623.4), (-82.0, -1619.5), (-77.0, -1614.0), (-73.0, -1618.0), (-68.0, -1642.0)],
    [(-167.8, -1591.0), (-172.0, -1601.5), (-176.4, -1615.0), (-178.6, -1621.5), (-180.3, -1626.5), (-181.1, -1630.0), (-181.2, -1632.0), (-180.9, -1634.3), (-180.0, -1637.0), (-178.6, -1639.3),
     (-176.5, -1641.0), (-173.5, -1642.4), (-169.5, -1643.0), (-165.0, -1642.6), (-160.0, -1641.2), (-155.0, -1639.6), (-150.0, -1638.1), (-145.0, -1635.9), (-150.0, -1625.0), (-160.0, -1600.0)],
    [(-207.0, -1701.8), (-203.5, -1701.6), (-201.0, -1700.7), (-199.6, -1699.0), (-199.0, -1696.8), (-199.4, -1694.6), (-200.8, -1692.2), (-203.0, -1690.2), (-206.0, -1688.6), (-210.0, -1693.0)],
    # The hospital's garage, whose deck hides the road that goes through under it.
    [(24.5, -1668.5), (33.0, -1675.0), (37.0, -1678.5), (60.0, -1697.0), (110.0, -1640.0), (95.5, -1605.5), (86.5, -1598.0), (60.0, -1590.0), (10.0, -1640.0), (18.0, -1664.0)],
    # The block north of the roundabout on South Davis Boulevard.
    [(152.0, 1143.5), (157.0, 1147.0), (162.0, 1149.7), (167.0, 1151.4), (172.0, 1152.5), (177.0, 1153.1), (181.0, 1153.0), (184.0, 1151.8), (185.9, 1149.5), (187.0, 1146.0), (188.0, 1141.0),
     (189.0, 1134.0), (180.0, 1130.0), (155.0, 1135.0)],
    [(-182.5, -1711.7), (-179.0, -1710.5), (-176.5, -1709.7), (-173.0, -1709.1), (-170.0, -1708.7), (-168.0, -1709.2), (-166.0, -1710.4), (-163.5, -1712.6), (-175.0, -1716.0)],
]

# Islands and medians with a curb of their own.
ISLANDS = [
    # At the fork of East and West Davis Boulevard.
    [(130.5, -912.1), (130.6, -913.0), (131.2, -918.0), (131.9, -923.2), (132.6, -930.0), (133.6, -939.0), (134.4, -946.0), (135.1, -955.0), (135.4, -960.5), (135.6, -963.5), (135.9, -965.6),
     (136.4, -966.6), (137.1, -966.9), (137.9, -966.6), (138.6, -965.4), (140.2, -960.0), (142.0, -954.3), (143.9, -948.8), (145.9, -943.4), (147.8, -938.4), (149.4, -934.4), (150.4, -931.2),
     (150.6, -929.8), (150.2, -928.5), (149.2, -927.7), (147.0, -926.7), (144.5, -925.4), (142.0, -924.0), (140.5, -922.9), (139.2, -921.7), (137.0, -919.7), (135.0, -917.5), (133.0, -914.8),
     (131.5, -912.2), (130.9, -911.7)],
    [(128.6, -994.7), (129.2, -994.3), (129.5, -993.5), (129.6, -990.0), (129.7, -980.0), (129.8, -970.0), (129.6, -967.3), (129.1, -966.8), (128.3, -966.9), (127.5, -967.5), (125.5, -969.2),
     (123.0, -971.2), (120.5, -972.4), (117.5, -973.1), (114.3, -973.1), (113.5, -973.5), (113.4, -974.2), (113.9, -975.0), (116.5, -977.7), (119.5, -981.2), (122.5, -985.2), (125.0, -989.3),
     (127.2, -993.2), (127.9, -994.3)],
    [(162.6, -931.8), (163.3, -932.0), (164.0, -931.4), (167.2, -924.0), (170.3, -917.0), (173.6, -909.7), (176.9, -902.5), (177.0, -901.0), (176.4, -899.9), (175.3, -899.2), (174.0, -899.1),
     (172.8, -899.8), (171.9, -901.3), (168.5, -909.0), (165.5, -915.6), (162.5, -922.0), (160.1, -927.2), (160.0, -928.0), (160.4, -928.8), (161.5, -930.5)],
    # Where the first side streets meet East Davis Boulevard.
    [(218.3, -813.0), (219.4, -813.4), (220.5, -812.0), (221.8, -809.8), (222.5, -807.4), (222.2, -806.0), (221.1, -805.1), (220.0, -805.3), (218.9, -806.5), (218.2, -809.0), (218.0, -811.5)],
    [(230.3, -793.0), (231.3, -794.3), (232.8, -794.9), (234.3, -794.6), (236.0, -793.0), (237.8, -791.0), (237.6, -790.3), (236.9, -790.2), (234.0, -791.4), (231.8, -792.3)],
    # The medians of East Davis Boulevard on either side of the shops.
    [(578.2, -257.6), (579.0, -257.8), (579.8, -257.3), (582.3, -252.2), (584.6, -247.8), (585.0, -246.6), (584.6, -245.7), (583.8, -245.4), (583.0, -245.6), (582.4, -246.2), (580.4, -250.6),
     (578.0, -255.7), (577.7, -256.8)],
    # Davis Boulevard by Villa de Leon: the triangle, and the long planted median.
    [(-180.5, -1563.8), (-179.7, -1564.4), (-178.9, -1563.8), (-176.0, -1558.0), (-173.0, -1553.0), (-170.5, -1549.0), (-169.4, -1546.8), (-169.7, -1545.7), (-171.0, -1545.0), (-174.0, -1543.4),
     (-176.5, -1542.7), (-179.0, -1542.9), (-180.5, -1543.8), (-180.7, -1545.0), (-180.7, -1551.0), (-180.8, -1557.0)],
    [(-136.45, -1514.95), (-136.4, -1515.3), (-136.15, -1515.6), (-135.7, -1515.77), (-135.0, -1515.82), (-134.2, -1515.83), (-133.6, -1515.75), (-133.1, -1515.5), (-132.5, -1515.0), (-126.5, -1508.8), (-120.7, -1502.8), (-116.5, -1498.3), (-113.1, -1494.7), (-112.7, -1493.6), (-113.1, -1492.5),
     (-114.0, -1491.9), (-115.0, -1492.1), (-119.0, -1496.3), (-124.0, -1501.6), (-130.0, -1508.05), (-136.2, -1514.5)],
    # Between the road to the bridge and the road that comes off it, and the paved triangle beside it.
    [(-222.2, -1684.3), (-221.5, -1684.9), (-220.2, -1684.6), (-216.0, -1682.4), (-211.0, -1679.5), (-206.0, -1676.0), (-201.0, -1671.5), (-196.5, -1667.4), (-191.5, -1662.4), (-186.0, -1657.4),
     (-180.0, -1653.2), (-175.0, -1650.8), (-172.8, -1649.9), (-172.9, -1649.3), (-174.0, -1649.1), (-178.0, -1648.6), (-181.5, -1647.2), (-184.5, -1645.4), (-186.3, -1644.5), (-187.4, -1644.7),
     (-188.5, -1645.8), (-191.4, -1650.0), (-194.6, -1655.0), (-197.7, -1660.0), (-204.8, -1667.4), (-211.0, -1674.2), (-217.0, -1679.6)],
    [(-202.4, -1680.1), (-200.0, -1681.0), (-196.0, -1683.3), (-193.0, -1686.5), (-191.3, -1689.0), (-190.4, -1689.2), (-190.2, -1688.0), (-190.9, -1683.0), (-191.1, -1677.0), (-190.6, -1671.5),
     (-191.0, -1670.8), (-192.5, -1671.5), (-197.0, -1675.5)],
    # Around the roundabout on South Davis Boulevard, and where Severn Avenue leaves it.
    [(99.0, 1102.3), (101.2, 1102.7), (102.0, 1104.7), (104.7, 1110.0), (107.3, 1115.3), (109.0, 1119.0), (108.3, 1120.4), (96.7, 1121.0), (96.3, 1119.3), (97.2, 1112.7), (98.0, 1104.7)],
    [(135.0, 1140.5), (140.0, 1144.3), (146.7, 1148.7), (153.3, 1152.3), (160.0, 1155.0), (165.3, 1156.3), (166.1, 1157.7), (163.3, 1161.7), (162.0, 1164.7), (161.0, 1167.7), (159.3, 1167.7),
     (153.3, 1163.0), (146.7, 1155.7), (140.0, 1147.7), (135.3, 1142.3)],
    [(199.7, 1158.4), (206.7, 1156.0), (214.4, 1153.4), (221.4, 1150.5), (222.2, 1151.0), (216.0, 1155.7), (209.8, 1160.4), (204.7, 1165.4), (203.6, 1165.3), (201.2, 1161.9)],
    [(177.5, 1193.8), (182.6, 1193.7), (187.6, 1193.8), (186.0, 1198.9), (184.5, 1206.7), (183.3, 1214.4), (182.6, 1216.6), (181.4, 1216.4), (180.2, 1210.6), (179.0, 1202.8)],
    # On Bayshore, where the side streets and Platt Street meet it.
    [(-592.0, -1774.8), (-590.5, -1775.8), (-580.0, -1776.2), (-567.0, -1776.6), (-565.0, -1775.9), (-566.0, -1774.3), (-575.0, -1770.9), (-589.0, -1766.4), (-590.5, -1766.8), (-591.5, -1769.0)],
    [(-329.6, -1936.3), (-328.4, -1937.0), (-319.6, -1934.0), (-319.0, -1932.8), (-324.0, -1925.5), (-325.3, -1925.0), (-326.3, -1926.5)],
    [(-149.3, -2214.0), (-146.0, -2207.5), (-141.6, -2197.0), (-140.4, -2191.4), (-141.2, -2190.6), (-143.2, -2190.7), (-144.4, -2194.0), (-146.6, -2202.0)],
    [(-143.3, -2167.3), (-140.8, -2167.0), (-140.6, -2165.6), (-144.7, -2160.7), (-147.6, -2157.6), (-148.2, -2158.4), (-147.4, -2161.8)],
    [(-142.7, -2173.0), (-126.8, -2173.6), (-126.6, -2172.6), (-130.0, -2170.0), (-136.8, -2167.5), (-138.2, -2168.6), (-139.0, -2170.2), (-142.3, -2170.9)],
]

# Medians of one width with round ends: the middle line and half the width.
MEDIANS = [
    ([(242.8, -796.1), (252.6, -785.2)], 1.12),
    ([(362.5, -682.5), (367.3, -676.5), (372.6, -670.0), (377.2, -663.9), (381.3, -657.5)], 1.2),
    ([(6.4, -1363.7), (13.2, -1354.7)], 1.05),
    ([(-47.1, -1678.65), (-47.1, -1678.55)], 2.4),  # the planted middle of the hospital's roundabout
]

# Where a crosswalk goes through a median at the level of the road, laid in brick: the middle, the
# bearing of the median there as a step in x and z, and how broad the way through is.
THROUGH = [((168.4, -914.6), (6.6, 14.6), 1.6), ((251.0, -786.9), (9.8, 10.9), 1.3), ((-122.9, -1502.7), (6.0, 6.3), 1.7), ((9.95, -1359.0), (6.8, 9.0), 1.6)]


def curved(q, sharp=48):
    """A ring through points read by eye, bent smoothly except where it turns a real corner."""
    q = np.array(q, float)
    n = len(q)
    a, b = q - np.roll(q, 1, 0), np.roll(q, -1, 0) - q
    turn = np.abs(np.degrees(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1))))
    size = np.hypot(*b.T)
    t = (np.roll(q, -1, 0) - np.roll(q, 1, 0)) / (size + np.roll(size, 1))[:, None]
    out = []
    for k in range(n):
        j = (k + 1) % n
        u = np.linspace(0, 1, max(2, int(size[k] / 0.35)), endpoint=False)[:, None]
        go = b[k] / size[k]
        s0, s1 = (go if turn[k] > sharp else t[k]) * size[k], (go if turn[j] > sharp else t[j]) * size[k]
        out.append((2 * u**3 - 3 * u**2 + 1) * q[k] + (u**3 - 2 * u**2 + u) * s0 + (-2 * u**3 + 3 * u**2) * q[j] + (u**3 - u**2) * s1)
    g = Polygon(np.vstack(out)).buffer(0)
    return g.buffer(-0.25).buffer(0.25).simplify(0.01)


def ways_through():
    """The ways through the medians as small squares, a little broader than the median itself."""
    out = []
    for at, along, wide in THROUGH:
        u = np.array(along) / np.hypot(*along)
        v = np.array([-u[1], u[0]])
        out.append(Polygon([np.array(at) + i * wide / 2 * u + j * 2.6 * v for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
    return out


# Concrete pads that stand a curb's height above the asphalt with a gutter left open behind them: before
# the signal at the corner by Villa de Leon.
PADS = [
    [(-169.3, -1534.1), (-168.6, -1534.65), (-167.7, -1535.15), (-166.4, -1535.6), (-164.8, -1535.75), (-163.6, -1535.45), (-162.4, -1534.6), (-161.4, -1533.4), (-163.2, -1531.6),
     (-164.4, -1532.4), (-166.0, -1533.15), (-167.7, -1533.65)],
    [(-161.3, -1529.9), (-159.9, -1531.35), (-157.6, -1529.0), (-159.1, -1527.6)],
]

# Curbs that leave the road's edge: round the two lawns on either side of the forecourt of Villa de Leon,
# which is open to the side street between them. The ground lies on their left, as along every curb.
KERBED = [
    ([(-171.6, -1533.2), (-172.2, -1533.05), (-172.6, -1532.7), (-172.65, -1532.2), (-172.4, -1531.6), (-171.9, -1531.0), (-171.2, -1530.5), (-170.3, -1530.1), (-169.3, -1529.9),
      (-168.2, -1529.75), (-167.2, -1529.45), (-166.3, -1529.0), (-165.6, -1528.4), (-164.8, -1527.6)], 0.1),
    ([(-176.85, -1524.6), (-177.0, -1525.4), (-177.6, -1525.9), (-178.4, -1526.1), (-179.2, -1525.95), (-179.8, -1525.4), (-180.3, -1524.4), (-180.8, -1522.7), (-181.15, -1520.5), (-181.6, -1517.0)], 0.1),
]


def stand():
    """All that is cut out of the road by hand: [(ring, whether it is an island)]."""
    middle = [LineString(q).buffer(r, quad_segs=12) for q, r in MEDIANS]
    gates = unary_union(ways_through())
    lone = [p for g in [*map(curved, ISLANDS), *middle] for p in polygons(g.difference(gates).buffer(-0.12).buffer(0.12), 0.5)]
    return [*[(curved(q), False) for q in CUT], *[(g, True) for g in lone]]


def smoothed(g, sigma=2.0, room=0.13):
    """The road's outline with its small kinks taken out: a line moves only where it needs to move
    by less than a hand's breadth, so that corners and the noses of the islands stay as they are."""
    def ring(r):
        p, _ = stations(r, 0.5)
        if len(p) < 40:
            return p
        q = nd.gaussian_filter1d(p[:-1], sigma / 0.5, axis=0, mode='wrap')
        far = nd.maximum_filter1d(np.hypot(*(q - p[:-1]).T), 9, mode='wrap')
        w = np.clip((2 * room - far) / room, 0, 1)
        w = nd.gaussian_filter1d(w, 3, mode='wrap')[:, None]
        q = w * q + (1 - w) * p[:-1]
        # Where nothing moved the ring keeps its own corners, not the even steps.
        return q
    out = []
    for p in polygons(g):
        t = Polygon(ring(p.exterior), [ring(h) for h in p.interiors])
        out.append(t if t.is_valid else p)
    return unary_union(out)


def level(p, weight, stiff):
    """The fairest line near the points: the change of its bend costs as much as leaving the points."""
    n = len(p)
    d = diags([-1, 3, -3, 1], [0, 1, 2, 3], shape=(n - 3, n))
    return spsolve((diags(weight) + stiff * d.T @ d).tocsc(), weight[:, None] * p)


def evened(g, by_hand, stiff=3e4, least=0.25):
    """The curb without the bulges that a tree, a parked car or a driveway's gutter left in it. Between
    two corners a curb is straight or bends evenly: a line that disregards what strays from it goes
    through each stretch, and where the edge strays by more than a foot it takes that line."""
    traced = unary_union([*[p.boundary for p in by_hand], *[LineString(q) for _, q in TRACED]])
    prepare(traced)

    def ring(r):
        p, _ = stations(r, 0.5)
        if len(p) < 121:
            return np.array(r.coords)
        p = p[:-1]
        s = nd.gaussian_filter1d(p, 10, axis=0, mode='wrap')
        t = np.roll(s, -1, 0) - np.roll(s, 1, 0)
        a = np.arctan2(t[:, 1], t[:, 0])
        turn = np.abs((np.roll(a, -20) - np.roll(a, 20) + np.pi) % (2 * np.pi) - np.pi)
        gentle = turn < math.radians(38)
        back = 0 if gentle.all() else int(np.flatnonzero(~gentle)[0])
        p, gentle = np.roll(p, -back, 0), np.roll(gentle, -back)
        for i, j in runs(gentle):
            if j - i < 60:
                continue
            part = p[i:j]
            w = np.ones(j - i)
            w[:6] = w[-6:] = 3
            for _ in range(14):
                q = level(part, w, stiff)
                n = outward_of(q)
                off = ((part - q) * n).sum(1)
                w = 1 / (1 + (off / 0.12) ** 2)
            stray = np.zeros(j - i, bool)
            for c, d in runs(np.abs(off) > 0.12):
                if c < 4 or d > j - i - 4 or np.abs(off[c:d]).max() < least:
                    continue
                if np.mean(shapely.distance(traced, shapely.points(part[c:d])) < 0.7) > 0.6:
                    continue
                stray[c:d] = True
            if stray.any():
                far = nd.gaussian_filter1d(nd.binary_dilation(stray, iterations=5).astype(float), 1.5)[:, None]
                p[i:j] = far * q + (1 - far) * part
        return p
    out = []
    for p in polygons(g):
        t = Polygon(ring(p.exterior), [ring(h) for h in p.interiors])
        out.append(t if t.is_valid else p)
    return unary_union(out)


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


def raised(piece, ground):
    """The share of a piece of ground that is no road: it lies a curb's height above the gutter beside
    it, or it sends back as much light as a lawn."""
    x0, z0, x1, z1 = piece.bounds
    u, v = np.meshgrid(np.arange(x0 - 1.4, x1 + 1.5, 0.25), np.arange(z0 - 1.4, z1 + 1.5, 0.25))
    q = np.dstack([u, v])
    on = contains_xy(piece, u, v)
    by = contains_xy(ground, u, v) & (shapely.distance(shapely.points(q), piece) < 1.2)
    h, i, w = lidar_at('h', q) / 1000, np.nan_to_num(lidar_at('i', q)), np.nan_to_num(lidar_at('w', q))
    base = by & ~np.isnan(h) & (w > 4)
    if on.sum() < 4 or base.sum() < 12:
        return 0.0
    m = np.column_stack([u[base], v[base], np.ones(base.sum())])
    fit = np.linalg.lstsq(m, h[base], rcond=None)[0]
    calm = np.abs(h[base] - m @ fit) < 0.05
    if calm.sum() > 12:
        fit = np.linalg.lstsq(m[calm], h[base][calm], rcond=None)[0]
    up = np.nan_to_num(h - (u * fit[0] + v * fit[1] + fit[2]))[on]
    lawn = (i[on] > 195) & (w[on] > 8)
    return float(np.mean(np.maximum(np.clip((up - 0.05) / 0.05, 0, 1) * (np.abs(up) < 0.8), 0.8 * lawn)))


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
        if not tries or score > max(t[0] for t in tries):
            score -= 1.5 * raised(piece, near)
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
        if score < least:  # no curb to be seen: the usual corner of these streets, or less where that is no road
            want = 20 if abs(turn) < 45 else 6 if abs(turn) < 110 else 3
            by = ground.intersection(box(at[0] - 60, at[1] - 60, at[0] + 60, at[1] + 60))
            some = sorted((t for t in tries if t[1] <= want), key=lambda t: -t[1]) or tries[:1]
            score, r, piece, arc = next((t for t in some if raised(t[2], by) < 0.15), some[-1])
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


def closed_up(ground):
    """The road without the narrow gaps between two carriageways: what really stands there is cut out
    afterwards, and the rest is painted asphalt."""
    gaps = [Polygon(h) for p in polygons(ground) for h in p.interiors]
    return unary_union([ground, *[g.buffer(0.05) for g in gaps if g.area < 2500 and g.buffer(-6).is_empty]])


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
            if shapely.is_ccw(ring) != (nth == 0):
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
    if k == 0:
        return v
    out = np.empty_like(v)
    if k > 0:
        out[:, :-k], out[:, -k:] = v[:, k:], v[:, -1:]
    else:
        out[:, -k:], out[:, :-k] = v[:, :k], v[:, :1]
    return out


def walk_evidence(q):
    """What tells a slab from the lawn on both sides of it: the lidar's strength with how far it can
    be trusted, and how green the photograph is with where that says anything."""
    i, w = np.nan_to_num(lidar_at('i', q)), np.nan_to_num(lidar_at('w', q))
    noise = cv2.blur(np.abs(i - cv2.GaussianBlur(i, (0, 0), 3)), (9, 9))
    trust = np.clip((w - 6) / 30, 0, 1) * np.clip(1 - (noise - 8) / 12, 0.05, 1) * (i > 60)
    rgb = photo_at(q)
    light = rgb.mean(-1)
    green = grassiness(cv2.GaussianBlur(rgb, (0, 0), 1.0))
    clear = np.clip((light - 45) / 60, 0, 1) * np.clip(1 - (nd.generic_gradient_magnitude(light, nd.sobel) - 90) / 150, 0.2, 1)
    # Leaves overhead are green as well: there the photograph says nothing.
    leaf = np.clip(cv2.blur((noise > 12).astype(np.float32), (11, 11)) * 2, 0, 1)
    return i, trust, green, clear * (1 - leaf), rgb, leaf


def ridge(v, sure, inner, off, scale, low, top):
    """How plainly a slab lies in the middle of a band: how much lower the band is than its flanks, over
    the scale, where the flanks are lawn, which begins at low and is certain at top. Where something
    hides one flank the other has to do, and counts half. Also how surely a slab could have been seen."""
    def part(k, size):
        t = window_mean(moved(sure, k), size)
        return window_mean(moved(v * sure, k), size) / (t + 1e-3), np.clip(t * 2, 0, 1)
    # Both halves of the slab have to lie low: a curb alone is half a slab wide at most.
    k = inner // 3
    (one, sa), (two, sb) = part(-k, inner // 2 | 1), part(k, inner // 2 | 1)
    core, sc = np.maximum(one, two), np.minimum(sa, sb)
    (left, sl), (right, sr) = part(-off, 5), part(off, 5)
    near = BAND[None] < off * FINE + 0.55
    seen = np.stack([sc * sl * sr * ~near, sc * sr * np.where(near, 0.75, 0.5 * (1 - sl)), 0.5 * sc * sl * (1 - sr) * ~near])
    flank = np.stack([np.minimum(left, right), right, left])
    able = np.clip((flank - low) / (top - low), 0, 1) * seen
    score = np.clip((flank - core) / scale, -1, 1.2) * able
    which = np.argmax(able, 0)[None]
    return np.take_along_axis(score, which, 0)[0], np.take_along_axis(able, which, 0)[0]


def beside_ring(line, known):
    """The slab that runs along one curb, followed all along it and round its corners."""
    p, out, q, closed = beside(line)
    i, trust, green, clear, rgb, leaf = walk_evidence(q)
    mode = 'wrap' if closed else 'nearest'

    def along(v, t, k=5):
        d = nd.uniform_filter1d(t, k, axis=0, mode=mode)
        return nd.uniform_filter1d(v * t, k, axis=0, mode=mode) / (d + 1e-3), d

    strong, st = along(i, trust)
    grass, gt = along(green, clear)
    gap = far_from(known, q)
    c, able = np.full(gap.shape, -1.0), np.zeros(gap.shape)
    for inner, off in ((9, 10), (17, 15)):
        one, lawn_l = ridge(strong, st, inner, off, 26, 185, 205)
        two, lawn_c = ridge(grass, gt, inner, off, 0.5, 0.35, 0.65)
        c = np.maximum(c, np.maximum(one, two) + 0.35 * np.minimum(one, two))
        able = np.maximum(able, np.maximum(lawn_l, lawn_c))
    near = np.exp(-(gap / 0.9) ** 2)
    inside = on_lots(q)
    cost = -(nd.uniform_filter1d(c, 7, axis=0, mode=mode) + 0.3 * near) + 0.35 * inside
    if closed:  # once round and a little more, so that the ends meet
        k = min(60, len(p) // 3)
        cost = np.vstack([cost[-k:], cost, cost[:k]])
    path = best_path(cost, 8, len(BAND) - 8, 0.10, 2.0, 5)
    path = path[k:-k] if closed else path
    at = np.arange(len(p)), path
    return {'p': p, 'out': out, 'closed': closed, 'path': path * FINE, 'score': c[at], 'gap': gap[at], 'lot': inside[at], 'able': able[at],
            'strong': i.astype(np.float16), 'trust': trust.astype(np.float16), 'green': green.astype(np.float16), 'clear': clear.astype(np.float16),
            'rgb': rgb.clip(0, 255).astype(np.uint8), 'leaf': leaf.astype(np.float16)}


def sidewalks(road, share=(0, 1), patience=1e9):
    """The slabs beside every curb. Each curb is kept once it is read, by its own shape, so that a
    change in one place does not cost the whole island again. Nothing comes back until all are read."""
    started = time.time()
    known, _ = mapped_walks()
    shelf = WORK / 'rings'
    shelf.mkdir(exist_ok=True)
    found, missing = [], 0
    for n, line in enumerate(sorted(outlines(road), key=lambda g: -g.length)):
        if n % share[1] != share[0]:
            continue
        name = hashlib.sha1(np.round(shapely.get_coordinates(line), 2).tobytes()).hexdigest()[:16]
        path = shelf / f'{name}.pkl'
        if not path.exists():
            if time.time() - started > patience:
                missing += 1
                continue
            path.write_bytes(pickle.dumps(beside_ring(line, known)))
        found.append(path)
    print(len(found), 'curbs read,', missing, 'to go', flush=True)
    return None if missing else [pickle.loads(path.read_bytes()) for path in found]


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
    # The shared map calls two stretches of the Village street paving stones. The photograph shows smooth blacktop with painted bays there, and pavers only at the crossings.
    return {'brick': 'brick', 'bricks': 'brick', 'concrete': 'concrete'}.get(kind, 'asphalt') if line.distance(point) < 8 else 'asphalt'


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


def seamless(pieces, step=3.0):
    """The pieces with their asphalt evened: where two of them meet, no part of the color differs by
    more than the step, or the straight seam between them would show where the street has none. Every
    piece moves as little as it can, a small one before a large one."""
    some = [k for k, p in enumerate(pieces) if p['surface'] == 'asphalt']
    ground = [pieces[k]['ground'] for k in some]
    read = np.array([pieces[k]['color'] if pieces[k]['color'] is not None else [np.nan] * 3 for k in some], float)
    size = np.array([g.area for g in ground])
    a, b = STRtree(ground).query(ground, predicate='intersects')
    pairs = [(i, j) for i, j in zip(a, b) if i < j and ground[i].intersection(ground[j]).length > 0.5]
    beside_ = defaultdict(list)
    for i, j in pairs:
        beside_[i].append(j)
        beside_[j].append(i)
    for _ in range(9):  # a piece whose color could not be read takes that of its neighbours
        for i in np.flatnonzero(np.isnan(read[:, 0])):
            near = [read[j] for j in beside_[i] if not np.isnan(read[j, 0])]
            if near:
                read[i] = np.mean(near, 0)
    read[np.isnan(read[:, 0])] = np.nanmedian(read, 0)
    now, push = read.copy(), {pair: np.zeros(3) for pair in pairs}
    for _ in range(3000):  # one pair after the other, each time from where it stood before its last push
        most = 0
        for (i, j), last in push.items():
            now[i] -= last / size[i]
            now[j] += last / size[j]
            d = now[i] - now[j]
            force = -(d - np.clip(d, -step, step)) / (1 / size[i] + 1 / size[j])
            now[i] += force / size[i]
            now[j] -= force / size[j]
            most = max(most, np.abs(force - last).max() / min(size[i], size[j]))
            push[i, j] = force
        if most < 0.02:
            break
    out = list(pieces)
    for k, color in zip(some, now):
        out[k] = {**pieces[k], 'color': color, 'read': pieces[k]['color']}
    return out


# ---------------------------------------------------------------- the curbs


@lru_cache(maxsize=1)
def spans():
    """Where a public street goes on over a bridge or under a deck, which is not drawn here:
    [(the ground it takes up there, its bearing)]."""
    out = []
    for f in mapped('road'):
        t = f['tags']
        if f['shape'] == 'line' and (t.get('bridge') == 'yes' or t.get('covered') == 'yes') and (t.get('highway') in PUBLIC or t.get('name') == 'Tampa General Circle'):
            q = C.metres(f['at'])
            for a, b in ((q[0], q[1]), (q[-1], q[-2])):
                u = (b - a) / np.hypot(*(b - a))
                out.append((LineString([a - 2.5 * u, a + 6 * u]).buffer(11, cap_style=2), u))
    return out


def severed(p, out):
    """Whether a point of the road's edge lies on the line where the road was cut off at a bridge."""
    off = np.zeros(len(p), bool)
    for g, u in spans():
        off |= contains_xy(g, p[:, 0], p[:, 1]) & (np.abs(out @ u) > 0.75)
    return nd.binary_dilation(off, iterations=1)


def curbs(road):
    """The road's edge wherever it steps up: [(line, height)], open at every driveway that drops it."""
    lone = unary_union([curved(q).boundary.buffer(0.3) for q in ISLANDS] + [LineString(q).buffer(r).boundary.buffer(0.3) for q, r in MEDIANS])
    gates = unary_union(ways_through()).buffer(0.2)
    found = [(stations(LineString(q), STEP)[0], high) for q, high in KERBED] + [(np.array(shapely.normalize(curved(q)).exterior.coords), 0.12) for q in PADS]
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
        # The medians of the boulevards were traced by eye: some of their curbs stand only six centimetres up.
        by_eye = shapely.contains_xy(lone, p[:, 0], p[:, 1]) & ~shapely.contains_xy(gates, p[:, 0], p[:, 1])
        up |= by_eye
        calm = np.where(by_eye, np.maximum(calm, 0.06), calm)
        up &= ~severed(p, out)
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
    """How broad the slab is, halfway between it and the grass on either side, over some stations."""
    some = [s for s in stations_ if w['score'][s] > 0.3]
    if len(some) < 6:
        return None
    o = np.arange(-1.9, 1.91, 0.1)
    read = []
    for name, sure in (('strong', 'trust'), ('green', 'clear')):
        rows = np.array([np.interp(middle[s] + o, BAND, w[name][s], left=np.nan, right=np.nan) for s in some])
        t = np.array([np.interp(middle[s] + o, BAND, w[sure][s], left=0, right=0) for s in some])
        t = np.where(np.isnan(rows), 0, t)
        if t.sum(0).max() < 5:
            continue
        prof = np.where(t.sum(0) > 2, (np.nan_to_num(rows) * t).sum(0) / (t.sum(0) + 1e-6), np.nan)
        if np.isnan(prof).all():
            continue
        core = np.nanmin(np.where(np.abs(o) < 0.4, prof, np.nan)) if not np.isnan(prof[np.abs(o) < 0.4]).all() else np.nan
        sides = [np.nanmax(np.where(part, prof, core)) for part in (o < -0.5, o > 0.5)]
        if np.isnan(core) or min(sides) - core < (12 if name == 'strong' else 0.25):
            continue
        half = [(v + core) / 2 for v in sides]
        a = b = None
        for k in range(len(o) // 2, 0, -1):
            if prof[k - 1] > half[0] >= prof[k]:
                a = o[k] - 0.1 * (half[0] - prof[k]) / (prof[k - 1] - prof[k])
                break
        for k in range(len(o) // 2, len(o) - 1):
            if prof[k + 1] > half[1] >= prof[k]:
                b = o[k] + 0.1 * (half[1] - prof[k]) / (prof[k + 1] - prof[k])
                break
        if a is not None and b is not None and 0.8 < b - a < 3.4:
            read.append((float(b - a), float(a + b) / 2, float(t.sum())))
    if not read:
        return None
    # A fence or a hedge and its shade make a slab look broader in the one or the other.
    if len(read) == 2 and abs(read[0][0] - read[1][0]) > 0.2:
        return min(read)[:2]
    share = sum(r[2] for r in read)
    return sum(r[0] * r[2] for r in read) / share, sum(r[1] * r[2] for r in read) / share


def held(gain, change, closed):
    """The stations at which a walk lies: of all ways to switch it on and off along the curb, the one
    that gains the most, every switch counted as a loss."""
    n = len(gain)
    g = np.concatenate([gain, gain, gain]) if closed else np.asarray(gain)
    best, back = np.zeros(2), np.zeros((len(g), 2), np.int8)
    for k, v in enumerate(g):
        new = np.empty(2)
        for on in (0, 1):
            stay, turn = best[on], best[1 - on] - change
            back[k, on] = on if stay >= turn else 1 - on
            new[on] = max(stay, turn) + (v if on else 0.0)
        best = new - new.max()
    at, out = int(np.argmax(best)), np.zeros(len(g), bool)
    for k in range(len(g) - 1, -1, -1):
        out[k] = at
        at = back[k, at]
    return out[n:2 * n] if closed else out


# The sidewalks of the shops on East Davis Boulevard. They lie between planters, walls and the corners
# that stand out into the road, where no lawn tells a slab from what is beside it: read by eye off the
# lidar and the photograph, the middle line and the breadth.
WALKED = [
    ([(376.0, -639.5), (380.8, -631.6), (384.0, -625.6), (386.6, -621.3)], 2.3),
    ([(376.5, -618.0), (383.5, -620.6), (389.0, -621.6), (392.6, -621.0)], 1.5),
    ([(401.6, -650.2), (405.8, -643.6), (409.0, -637.5), (411.4, -632.6)], 2.3),
    ([(412.5, -632.0), (408.5, -631.0), (404.3, -630.2)], 1.5),
    ([(414.0, -615.8), (418.9, -617.5)], 1.5),
    ([(418.9, -617.5), (422.3, -609.5), (425.9, -601.5), (429.0, -595.0), (432.5, -590.1), (438.8, -577.2), (443.0, -568.7), (447.0, -560.1), (449.8, -554.2), (456.3, -541.1),
      (462.8, -527.8), (469.4, -514.2), (476.1, -500.0), (478.9, -492.6), (481.6, -486.2), (486.3, -478.8)], 2.6),
    ([(396.5, -607.5), (395.6, -605.0), (398.4, -597.9), (401.6, -591.3), (404.9, -584.5)], 2.3),
    ([(380.3, -599.8), (387.0, -602.4), (394.5, -605.6)], 1.8),
    ([(452.3, -492.0), (457.4, -481.4), (460.9, -473.8), (462.0, -470.5)], 2.0),
    ([(461.5, -469.8), (468.9, -466.6)], 2.6),
    ([(433.0, -453.5), (448.0, -461.0), (456.0, -465.0), (462.0, -468.2)], 1.5),
    ([(482.4, -475.3), (486.8, -479.0), (491.4, -481.8), (500.0, -485.8), (512.5, -491.6)], 1.5),
    ([(490.3, -457.6), (498.4, -457.9)], 1.6),
    ([(498.4, -457.9), (505.6, -462.4), (511.0, -465.6)], 1.5),
    ([(498.4, -457.5), (501.3, -449.2), (505.6, -440.5), (509.0, -433.5)], 2.4),
    ([(475.0, -450.0), (470.8, -447.2)], 1.8),
    ([(470.8, -447.2), (464.7, -444.7), (459.2, -441.3)], 1.5),
    ([(471.0, -446.8), (475.9, -436.2), (479.9, -427.6)], 2.2),
    ([(522.9, -343.7), (528.3, -333.2), (532.6, -324.6), (536.6, -315.8), (538.6, -310.4)], 2.6),
    ([(523.0, -302.2), (533.0, -306.6), (538.5, -309.4), (544.6, -308.6)], 1.8),
    ([(552.7, -340.5), (555.3, -334.6), (559.3, -326.7), (561.9, -320.4)], 2.0),
    ([(558.6, -318.0), (561.9, -319.7), (565.2, -321.0), (575.0, -325.9), (586.5, -331.6)], 1.5),
    ([(565.6, -302.6), (571.2, -303.9), (574.3, -296.6), (578.3, -288.1), (582.2, -279.5), (585.0, -273.5)], 2.3),
    ([(571.2, -304.2), (580.3, -308.3), (590.8, -313.6)], 1.5),
    # The west side of Villa de Leon, in the shade of the house and its trees.
    ([(-183.7, -1479.8), (-181.9, -1490.0), (-181.1, -1495.0), (-180.3, -1500.0), (-179.5, -1505.0), (-178.6, -1510.0), (-177.65, -1515.0), (-176.4, -1520.0), (-175.8, -1523.5), (-175.6, -1525.8)], 1.8),
    ([(-216.3, -1680.6), (-210.5, -1674.7), (-205.0, -1669.3), (-200.0, -1664.6), (-195.5, -1659.8), (-192.3, -1654.8), (-189.5, -1650.2), (-187.3, -1647.0)], 1.6),
    # Both sides of the street through the hospital, where the slab runs from the curb to the wall.
    ([(-80.5, -1696.4), (-70.0, -1694.8), (-60.0, -1693.2), (-50.0, -1691.4), (-44.5, -1690.8)], 2.8),
    ([(-80.5, -1696.4), (-84.5, -1697.9), (-87.2, -1700.3), (-87.9, -1702.6), (-87.0, -1705.2)], 2.4),
    ([(-149.0, -1708.7), (-140.0, -1707.7), (-130.0, -1706.2), (-121.0, -1705.0), (-111.0, -1703.3), (-105.0, -1702.2), (-98.8, -1701.1)], 1.6),
    ([(-149.0, -1690.8), (-140.0, -1689.3), (-130.0, -1687.7), (-120.0, -1686.4), (-110.0, -1684.8), (-100.0, -1683.2), (-90.0, -1681.8), (-80.0, -1680.4), (-70.0, -1678.9), (-62.5, -1677.4)], 2.0),
    ([(-62.5, -1677.4), (-60.0, -1675.6), (-58.4, -1672.9), (-56.9, -1669.8), (-59.2, -1666.8), (-62.3, -1663.4)], 1.8),
    ([(547.0, -294.6), (546.4, -292.8), (549.4, -286.7), (552.7, -280.2), (556.0, -273.0)], 2.2),
    ([(546.0, -292.9), (540.9, -290.7), (533.7, -287.4), (524.0, -283.0)], 1.5),
]


def slabs(found):
    """The sidewalks as lines with a width: [{line, width, sure}]. A walk goes on through a driveway,
    except where the photograph shows the driveway's own paving laid right across it."""
    out = []
    by_hand = unary_union([*[LineString(q).buffer(1.7, cap_style=2) for q, _ in WALKED], *[Polygon(q) for q in UNWALKED]])
    corners = unary_union([curved(q).boundary for q in CUT[:12]])
    prepare(corners)
    for w in found:
        n = len(w['p'])
        mode = 'wrap' if w['closed'] else 'nearest'

        def mean(v, k):
            return nd.uniform_filter1d(np.asarray(v, float), k, mode=mode)

        # Only where a lawn lies on both sides can a slab be told at all: a driveway or a tree says nothing.
        known = w['gap'] < 1.2
        calm = nd.uniform_filter1d(np.clip(w['score'], -0.3, 1), 5, mode=mode)
        gain = np.clip(w['able'], 0, 1) * (calm - 0.22) + 0.12 * known - 0.012 - 0.5 * (mean(w['lot'], 5) > 0.6)
        shut = severed(w['p'], w['out']) | (shapely.distance(corners, shapely.points(w['p'])) < 0.3)
        on = held(np.where(shut, -1.0, gain), 4.5, w['closed']) & ~shut
        path = w['path']
        # Medians and islands have no lots on them, and no sidewalk either but for those on the map.
        lone = w['closed'] and not on_lots(w['p'][:, None] + np.array([4.0, 9.0, 14.0])[None, :, None] * w['out'][:, None]).mean() > 0.04
        able, seen = w['able'] > 0.5, (w['able'] > 0.5) & (calm > 0.3)
        for a, b in runs(on):
            if w['closed'] and a == 0 and b == n:
                a, b = 0, n
            else:  # a walk ends where it was last seen, or where the map says that it ends
                fit = np.flatnonzero((seen | known)[a:b])
                if not len(fit):
                    continue
                a, b = a + int(fit[0]), a + int(fit[-1]) + 1
            size = (b - a) * STEP
            good = float(np.mean(w['score'][a:b][able[a:b]] > 0.25)) if able[a:b].sum() > 12 else 0.0
            mapped_ = float(known[a:b].mean())
            if size < 8 or mapped_ < 0.4 and (lone or (seen[a:b].sum() < 14 or good < 0.45)):
                continue
            weight = np.clip(w['score'][a:b], 0.02, 1)
            calm = straightened(path[a:b], weight, 3.0)
            calm = nd.gaussian_filter1d(calm, 4, mode='nearest')
            middle = np.zeros(n)
            middle[a:b] = calm
            # A slab under paving stones: the driveway's color lies across, and it is not the walk's.
            cut = np.zeros(b - a, bool)
            band = np.abs(BAND[None] - calm[:, None]) < 0.55
            flank = (np.abs(BAND[None] - calm[:, None]) > 1.0) & (np.abs(BAND[None] - calm[:, None]) < 1.6) & (BAND[None] > 0.4)
            hard = (w['green'][a:b] * flank).sum(1) / flank.sum(1).clip(1) < 0.3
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
            # The breadth and the exact middle, read over 30 metres at a time.
            spots = [(c, slab_width(w, range(a + c, min(a + c + 60, b)), middle)) for c in range(0, max(1, b - a - 30), 30)]
            spots = [(c + 30, v[0], v[1]) for c, v in spots if v]
            if spots:
                centre, broad, move = (np.array(v) for v in zip(*spots))
                usual_ = float(np.median(broad))
                broad = nd.median_filter(broad, 5, mode='nearest')
                broad = np.where(np.abs(broad - usual_) < 0.3, usual_, broad)
                wide = np.where(np.abs(np.interp(np.arange(b - a), centre, broad) - usual_) < 0.3, usual_, np.nan)
                for i, j in runs(np.isnan(wide)):
                    inside_ = broad[(centre >= i) & (centre < j) & (broad != usual_)]
                    wide[i:j] = np.median(inside_) if len(inside_) and j - i > 30 else usual_
                calm = calm + nd.gaussian_filter1d(np.interp(np.arange(b - a), centre, np.clip(nd.median_filter(move, 3, mode='nearest'), -0.35, 0.35)), 12, mode='nearest')
            else:
                wide = np.full(b - a, 1.5)
            # Where nothing shows it for 15 metres and more it is carried on, and says so.
            blind = nd.uniform_filter1d(seen[a:b].astype(float), 9, mode='nearest') < 0.2
            for i, j in runs(blind):
                blind[i:j] = j - i >= 30
            kind = wide + 100 * blind
            for i, j in runs(~cut):
                if j - i <= 8:
                    continue
                ends = [i, *(i + 1 + np.flatnonzero(np.diff(kind[i:j]))), j]
                for c, e in zip(ends[:-1], ends[1:]):
                    e_ = min(e + 1, j)
                    if e_ - c < 3:
                        continue
                    can = able[a + c:a + e]
                    row = {'width': float(wide[c]), 'read': bool(spots), 'good': float(np.mean(w['score'][a + c:a + e][can] > 0.25)) if can.sum() > 8 else 0.4 * good,
                           'blind': bool(blind[c]), 'known': float(known[a + c:a + e].mean())}
                    for g in pieces(LineString(w['p'][a + c:a + e_] + calm[c:e_, None] * w['out'][a + c:a + e_]).difference(by_hand), 1.0):
                        out.append({'q': np.array(g.coords), **row})
    out += [{'q': eased(stations(LineString(q), STEP)[0], 0.8), 'width': wide, 'read': True, 'good': 1.0, 'blind': False, 'known': 1.0} for q, wide in WALKED]
    # A slab of a few steps that joins no other is a doorstep or a driveway's edge.
    lines = [LineString(r['q']) for r in out]
    tree = STRtree(lines)
    return [r for g, r in zip(lines, out) if g.length > 5 or len(tree.query(g, 'dwithin', 1.5)) > 1]


def park_paths():
    """The paths that do not run beside a street, moved onto the slab the lidar shows."""
    out = []
    o = np.arange(-3.2, 3.21, 0.1)
    # A walk along the side of a bridge goes with the deck, which is not measured here.
    decks = unary_union([LineString(C.metres(f['at'])) for f in mapped('road') if f['shape'] == 'line' and f['tags'].get('bridge') == 'yes'])
    for f in mapped('path'):
        t = f['tags']
        if f['shape'] != 'line' or t.get('footway') in ('sidewalk', 'crossing', 'traffic_island') or t.get('bridge') == 'yes' or t.get('layer') in ('-1', '2'):
            continue
        for line in pieces(LineString(C.metres(f['at'])).intersection(covered()), 6):
            if shapely.distance(shapely.points(stations(line, 3)[0]), decks).mean() < 9:
                continue
            p, _ = stations(line, STEP)
            p = eased(p, 1.5) if len(p) > 8 else p
            n = across(p, STEP)
            q = p[:, None] + o[None, :, None] * n[:, None]
            i, trust, green, clear, rgb, leaf = walk_evidence(q)
            soft = (np.clip((i - 178) / 26, 0, 1) * trust * 1.5 + green * clear) / (trust * 1.5 + clear + 1e-3)
            sure = np.clip(trust + clear, 0, 1)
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
    for row in out:  # one that lies wholly under trees has the middle color of its kind
        if row['color'] is None:
            row['color'] = np.median([r['color'] for r in out if r['color'] is not None and r['surface'] == row['surface']], 0)
    return out


# ---------------------------------------------------------------- brick crossings, read off the photograph

# The three junctions of East Davis Boulevard laid in brick: a line on each side, west, north, east, south.
BRICK = [
    (((387.5, -615.9), (391.3, -608.4)), ((394.4, -625.2), (403.3, -629.5)), ((416.9, -624.2), (418.4, -620.7)), ((403.1, -608.6), (411.9, -613.1))),
    (((463.0, -461.3), (467.9, -450.7)), ((470.1, -471.0), (477.7, -474.4)), ((490.6, -473.3), (494.9, -464.2)), ((480.1, -450.7), (488.1, -454.2))),
    (((538.6, -304.0), (542.3, -296.2)), ((546.3, -312.7), (553.2, -316.1)), ((566.0, -315.5), (569.7, -307.7)), ((554.6, -295.6), (563.7, -300.0))),
]


# The foot of the airport's fence, pale and straight like a slab but none, and the head of the trail,
# which is among the paths.
UNWALKED = [[(872.0, 285.0), (878.0, 262.0), (886.0, 243.0), (907.0, 212.0), (931.0, 150.0), (945.0, 150.0), (945.0, 285.0)],
            # The forecourt of Villa de Leon: the walk from the east ends at its paving.
            [(-160.9, -1524.1), (-162.8, -1522.1), (-167.0, -1524.0), (-173.5, -1528.0), (-173.5, -1532.5), (-162.0, -1532.0)],
            [(-174.5, -1527.0), (-181.0, -1527.0), (-185.9, -1480.0), (-181.0, -1480.0)],
            # The point of the lawn between the two roads that meet north of it.
            [(-190.5, -1602.5), (-186.5, -1605.5), (-172.0, -1580.0), (-166.0, -1562.0), (-171.0, -1560.5), (-180.0, -1576.0)],
            # The strip between the road to the bridge and the road off it, whose one walk is traced above.
            [(-223.0, -1685.5), (-219.0, -1685.0), (-206.0, -1676.5), (-191.0, -1662.6), (-172.0, -1650.5), (-172.0, -1648.5), (-187.0, -1644.0), (-192.0, -1650.0), (-198.0, -1660.3), (-211.0, -1674.5)]]

# Where the cars before the shops stand with their front wheels on concrete: a strip at the level of the
# road, between its asphalt and the curb.
APRONS = [
    [(428.4, -588.7), (431.4, -581.9), (434.3, -575.0), (438.2, -566.2), (442.7, -557.5), (447.6, -548.2), (454.2, -534.6), (460.8, -521.2), (467.3, -507.6), (471.7, -498.2),
     (474.4, -491.9), (475.4, -492.9), (476.1, -495.3), (474.6, -499.4), (468.0, -513.5), (461.4, -527.0), (454.9, -540.4), (448.4, -553.5), (445.6, -559.3), (443.5, -563.8),
     (441.6, -568.0), (437.4, -576.5), (434.1, -583.2), (431.1, -589.5)],
    [(427.8, -547.6), (430.3, -542.2), (435.4, -531.1), (440.9, -519.8), (446.4, -508.6), (451.8, -498.0), (449.0, -497.2), (444.0, -507.4), (437.4, -520.9), (430.9, -534.5), (425.5, -545.2)],
    [(493.0, -413.4), (497.5, -405.4), (501.8, -396.9), (505.6, -388.1), (509.5, -378.7), (515.4, -366.1), (512.6, -365.9), (510.3, -370.4), (506.6, -377.5), (502.0, -386.6),
     (498.4, -395.3), (494.3, -403.8), (490.7, -411.0)],
]


def meeting(a, b):
    (p, q), (r, s) = np.array(a, float), np.array(b, float)
    u, v = q - p, s - r
    return p + ((r[0] - p[0]) * v[1] - (r[1] - p[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]) * u


def brick():
    out = []
    laid = [Polygon([meeting(sides[k], sides[(k + 1) % 4]) for k in range(4)]) for sides in BRICK]
    laid = [shapely.affinity.translate(g, 0.04, -0.08) for g in laid]  # from the photograph's place to the lidar's
    medians = unary_union([*map(curved, ISLANDS), *[LineString(q).buffer(r) for q, r in MEDIANS]])
    laid += [g for way in ways_through() for g in polygons(way.buffer(-0.12).intersection(medians), 0.5)]
    for g in laid:
        x0, z0, x1, z1 = g.bounds
        u, v = np.meshgrid(np.arange(x0, x1, 0.2), np.arange(z0, z1, 0.2))
        prepare(g)
        out.append((g, 'brick', sunny(photo_at(np.dstack([u, v])), contains_xy(g, u, v))))
    return out


def aprons():
    out = []
    for g in map(Polygon, APRONS + PADS):
        x0, z0, x1, z1 = g.bounds
        u, v = np.meshgrid(np.arange(x0, x1, 0.2), np.arange(z0, z1, 0.2))
        q = np.dstack([u, v])
        core = g.buffer(-0.5)
        prepare(core)
        rgb = np.vstack([photo_at(part) for part in np.array_split(q, 1 + len(q) // 200)])
        out.append((g, 'concrete', sunny(rgb, contains_xy(core, u, v) & (np.nan_to_num(lidar_at('i', q)) < 200))))
    return out


# ---------------------------------------------------------------- stop signs


def signs(found, road, bars=()):
    """Stop and yield signs of the map, moved to the right-hand curb beside the stop bar they belong to."""
    lines = [LineString(s['p']) for s in found]
    ends = STRtree(lines)
    rim = road.boundary
    prepare(road)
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
        if road.contains(Point(q)) or rim.distance(Point(q)) < 0.6:  # where a junction opens the curb bends away
            foot = np.array(rim.interpolate(rim.project(Point(q))).coords[0])
            away = (foot - q) if road.contains(Point(q)) else (q - foot)
            q = foot + away / (np.hypot(*away) + 1e-9) * 0.75
        out.append({'at': q, 'faces': round(math.degrees(math.atan2(-t[0], t[1])) % 360), 'kind': kind, 'ref': f['id']})
    return out


# ---------------------------------------------------------------- the paint

# Along the shops of East Davis Boulevard the lines of the parking bays run on over the concrete apron.
SHOPS = box(330, -740, 660, -240)


def read_paint(area=None, share=(0, 1), patience=85):
    """The strokes of every square, each kept as it is done. True when all are."""
    import paint

    started = time.time()
    ground = pickle.loads((WORK / 'outline.pkl').read_bytes())['full']
    wider = unary_union([ground.buffer(0.15), ground.buffer(4.5).intersection(SHOPS)])
    x0, z0, x1, z1 = area or ground.bounds
    side = paint.SIDE
    prepare(ground)
    todo = [(bx, bz) for bx in range(int(x0 // side), int(x1 // side) + 1) for bz in range(int(z0 // side), int(z1 // side) + 1)
            if ground.intersects(box(bx * side, bz * side, bx * side + side, bz * side + side))]
    for n, (bx, bz) in enumerate(todo[share[0]::share[1]]):
        path = paint.KEPT / f'{bx:+05d}{bz:+05d}.pkl'
        if path.exists():
            continue
        if time.time() - started > patience:
            print('paint', n, 'of', len(todo[share[0]::share[1]]), flush=True)
            return False
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(pickle.dumps(paint.read_square(bx, bz, ground, wider, lidar_window, drawn)))
    print('paint ready', flush=True)
    return True


PAINTED = {'West Davis Boulevard', 'Columbia Drive'}  # streets of houses by the map, but with lines on them


def single(s, near=16):
    """A street as [(its middle line, the distances to its edges, whether it runs one way)]: two lanes on
    either side of a median that were joined into one line, there and back, are taken apart again."""
    p, off = s['p'], np.array(s['off'])
    if len(p) > 4 * near:
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        turn = (t[:-2 * near] * t[2 * near:]).sum(1)
        k = int(np.argmin(turn)) + near
        if turn.min() < -0.75 and near < k < len(p) - near:
            return [(p[:k - 12], off[:, :k - 12], True), (p[k + 12:], off[:, k + 12:], True)]
    return [(p, off, bool(s['oneway']))]


def off_paint(streets):
    """Whether a point lies on a street of houses, where no lines are expected."""
    painted = unary_union([ribbon(s) for s in streets if RANK[s['kind']] < 5 or s['name'] in PAINTED]).buffer(1)
    prepare(painted)
    return lambda q: not contains_xy(painted, *q)


def make_paint(area=None):
    """From the strokes of all the squares to the lines as they are painted."""
    import paint

    d = pickle.loads((WORK / 'outline.pkl').read_bytes())
    marks = [m for path in sorted(paint.KEPT.glob('*.pkl')) for m in pickle.loads(path.read_bytes())]
    if area:
        marks = [m for m in marks if area[0] <= m['p'].mean(0)[0] < area[2] and area[1] <= m['p'].mean(0)[1] < area[3]]
    marks = paint.merged(marks)
    print(len(marks), 'strokes joined', flush=True)
    sheets = paint.Sheets(photo_at)
    streets = d['streets']
    courses = [paint.Course(s['p'], STEP) for s in streets]
    lines, rest = paint.along_streets(marks, courses, [ribbon(s).buffer(0.5) for s in streets], sheets, [RANK[s['kind']] >= 5 and s['name'] not in PAINTED for s in streets])
    plain = off_paint(streets)
    rest = paint.tidied(rest, lines, plain, sheets)
    rows = paint.cleared(lines + rest, d['full'].boundary)
    rows = paint.agreed(paint.proved(rows, plain, lidar_at, photo_at, d['full'].boundary))
    if area is None:
        (WORK / 'paint-plain.pkl').write_bytes(pickle.dumps(rows))
    return gild(rows, streets, plain, sheets)


def gild(rows, streets, plain, sheets):
    """The strokes with the yellow lines along the streets read again."""
    import paint

    ways = [w for s in streets for w in single(s)]
    return paint.gilded(rows, [paint.Course(p, STEP) for p, _, _ in ways], [(*o, one) for _, o, one in ways], sheets, photo_at, lidar_at, plain)


# Paint drawn by eye off the photograph and the lidar where the strokes of the script stay in pieces, the
# junction before Villa de Leon first of all: [(the ground, the color that is redrawn there or None for
# both, [(points, width, color)])]. A line in the middle of the boulevard is whole on the outside, and on
# the side of the lane for turning it has dashes of three metres right beside it.
REPAINTED = [
    ([(-186.0, -1588.0), (-178.0, -1588.0), (-176.5, -1583.3), (-173.0, -1583.3), (-156.0, -1565.0), (-140.0, -1538.0), (-121.0, -1510.0), (-122.8, -1505.2), (-125.3, -1502.7),
      (-134.0, -1505.0), (-160.0, -1536.0), (-172.0, -1557.0), (-190.0, -1585.0)], 'yellow', [
        ([(-184.0, -1587.85), (-182.15, -1584.8), (-180.2, -1581.55), (-178.35, -1578.5), (-176.6, -1575.5), (-174.85, -1572.1), (-173.4, -1569.3), (-171.7, -1566.2), (-169.6, -1562.3),
          (-168.2, -1559.65), (-166.35, -1556.3), (-164.35, -1552.75), (-162.6, -1549.55), (-161.3, -1547.2), (-159.95, -1544.9), (-158.5, -1542.4), (-157.05, -1540.0), (-155.75, -1538.1),
          (-154.4, -1536.2), (-153.0, -1534.15), (-151.35, -1531.75), (-149.85, -1529.7), (-148.25, -1527.6), (-146.65, -1525.7), (-143.3, -1521.85), (-138.9, -1517.2), (-136.85, -1515.05)], 0.12, 'yellow'),
        ([(-136.85, -1515.05), (-133.95, -1512.1), (-130.2, -1508.45), (-125.8, -1503.5)], 0.12, 'yellow'),
        ([(-167.55, -1558.75), (-165.8, -1555.55)], 0.12, 'yellow'),
        ([(-161.3, -1547.75), (-159.75, -1545.1)], 0.12, 'yellow'),
        ([(-154.55, -1536.9), (-152.9, -1534.45)], 0.12, 'yellow'),
        ([(-148.35, -1528.2), (-146.5, -1526.0)], 0.12, 'yellow'),
        ([(-145.05, -1524.35), (-142.2, -1521.1)], 0.12, 'yellow'),
        ([(-140.0, -1518.8), (-136.75, -1515.45)], 0.12, 'yellow'),
        ([(-174.8, -1583.25), (-173.25, -1580.05), (-171.1, -1575.6), (-169.3, -1571.2), (-167.6, -1567.15), (-166.05, -1563.65), (-164.4, -1560.4), (-162.85, -1557.3), (-161.5, -1554.5),
          (-160.0, -1551.7), (-158.7, -1549.35), (-157.3, -1546.7), (-155.75, -1544.15), (-154.25, -1541.85), (-152.75, -1539.55), (-150.75, -1536.5), (-148.85, -1534.0), (-146.9, -1531.6),
          (-145.3, -1529.6), (-143.9, -1527.85), (-141.35, -1524.95), (-138.55, -1521.95), (-136.35, -1519.65), (-133.15, -1516.2), (-132.4, -1515.4)], 0.12, 'yellow'),
        ([(-132.4, -1515.4), (-129.55, -1512.4), (-126.1, -1508.95), (-122.95, -1505.65)], 0.12, 'yellow'),
        ([(-164.6, -1560.35), (-163.15, -1557.45)], 0.12, 'yellow'),
        ([(-159.0, -1549.3), (-157.5, -1546.55)], 0.12, 'yellow'),
        ([(-152.55, -1538.85), (-150.9, -1536.35)], 0.12, 'yellow'),
        ([(-146.15, -1530.3), (-144.1, -1527.75)], 0.12, 'yellow'),
        ([(-141.5, -1524.75), (-138.75, -1521.8), (-136.55, -1519.5), (-133.35, -1516.05)], 0.12, 'yellow'),
        ([(-138.95, -1522.2), (-138.95, -1517.4)], 0.45, 'yellow'), ([(-136.8, -1519.8), (-136.8, -1515.4)], 0.45, 'yellow'),
        ([(-172.65, -1576.8), (-171.85, -1578.4)], 0.45, 'yellow'), ([(-171.7, -1573.9), (-170.85, -1575.6)], 0.45, 'yellow'), ([(-170.65, -1571.1), (-169.75, -1572.9)], 0.45, 'yellow'),
        ([(-169.5, -1567.95), (-168.5, -1569.95)], 0.45, 'yellow'), ([(-168.45, -1565.1), (-167.35, -1567.2)], 0.45, 'yellow'), ([(-168.05, -1559.7), (-166.15, -1563.5)], 0.45, 'yellow'),
        ([(-169.65, -1561.95), (-169.3, -1562.7)], 0.3, 'yellow')]),
    # The tip of the triangle, yellow on the side of the oncoming cars.
    ([(-181.6, -1567.0), (-180.55, -1567.0), (-180.4, -1544.0), (-174.0, -1544.0), (-174.0, -1541.5), (-180.9, -1539.4), (-181.6, -1539.6)], None, [
        ([(-180.9, -1565.8), (-180.88, -1555.0), (-180.85, -1545.0), (-181.02, -1540.2)], 0.12, 'yellow'), ([(-180.8, -1542.55), (-179.75, -1542.55)], 0.4, 'yellow'),
        ([(-180.9, -1541.0), (-180.6, -1541.0)], 0.35, 'yellow'), ([(-179.6, -1542.7), (-178.95, -1541.1)], 0.4, 'white'), ([(-180.42, -1541.4), (-180.22, -1540.45)], 0.35, 'white'),
        ([(-178.05, -1542.8), (-177.55, -1541.7)], 0.4, 'white'), ([(-181.0, -1540.15), (-174.5, -1543.1)], 0.13, 'white')]),
    # The side street's stop bar and the line between its two lanes.
    ([(-174.0, -1536.5), (-171.9, -1541.05), (-170.8, -1542.0), (-166.6, -1535.2), (-168.3, -1534.5), (-172.5, -1535.4)], 'white', [
        ([(-171.06, -1541.4), (-167.5, -1535.5)], 0.5, 'white'), ([(-173.28, -1536.6), (-169.65, -1538.5)], 0.13, 'white')]),
    ([(-170.0, -1534.0), (-168.0, -1536.4), (-163.0, -1536.6), (-160.5, -1533.0), (-157.7, -1529.5), (-158.8, -1527.4), (-162.0, -1529.0), (-164.0, -1531.5)], None, []),
    # The hatching along the curb of Villa de Leon.
    ([(-160.0, -1527.4), (-157.3, -1529.9), (-129.9, -1499.2), (-131.9, -1497.0)], None, [
        ([(-157.4, -1529.1), (-155.05, -1526.25), (-152.8, -1523.55), (-150.4, -1520.8), (-148.0, -1518.0), (-145.6, -1515.5), (-143.3, -1513.15), (-141.2, -1510.95), (-138.8, -1508.3), (-136.7, -1506.0),
          (-134.2, -1503.4), (-131.8, -1500.7), (-130.0, -1498.8)], 0.15, 'white'),
        *[([a, b], 0.45, 'white') for a, b in (((-158.15, -1526.85), (-155.35, -1526.5)), ((-156.5, -1524.7), (-153.6, -1524.35)), ((-154.3, -1522.5), (-151.75, -1522.15)),
                                              ((-152.15, -1520.4), (-149.8, -1520.05)), ((-150.0, -1518.2), (-147.95, -1517.9)), ((-147.95, -1516.1), (-145.9, -1515.75)),
                                              ((-145.95, -1513.7), (-143.75, -1513.4)), ((-143.8, -1511.6), (-141.75, -1511.3)), ((-141.65, -1509.25), (-139.55, -1508.95)),
                                              ((-139.55, -1507.0), (-137.45, -1506.7)), ((-137.5, -1504.8), (-135.35, -1504.5)), ((-135.35, -1502.5), (-133.25, -1502.2)),
                                              ((-133.3, -1500.35), (-131.4, -1500.1)))]]),
    # The crosswalk through the median.
    ([(-131.8, -1497.2), (-118.0, -1509.8), (-115.1, -1507.1), (-128.6, -1494.6)], None, [
        ([(-131.1, -1497.6), (-125.2, -1502.75)], 0.2, 'white'), ([(-128.5, -1495.25), (-122.9, -1500.15)], 0.2, 'white'),
        ([(-122.9, -1505.15), (-118.05, -1509.3)], 0.2, 'white'), ([(-120.7, -1502.7), (-115.75, -1507.0)], 0.2, 'white'),
        *[([a, b], 0.5, 'white') for a, b in (((-129.8, -1498.55), (-127.4, -1496.2)), ((-128.5, -1499.7), (-126.15, -1497.4)), ((-127.2, -1500.85), (-124.95, -1498.6)), ((-126.0, -1501.85), (-123.85, -1499.6)),
                                              ((-121.5, -1506.2), (-119.4, -1503.95)), ((-120.3, -1507.2), (-118.2, -1504.95)), ((-119.1, -1508.25), (-116.95, -1505.95)))]]),
    # The edge line across from it.
    ([(-159.1, -1562.2), (-157.7, -1562.6), (-144.1, -1539.6), (-145.5, -1538.8)], None, [
        ([(-158.4, -1562.0), (-156.5, -1558.45), (-154.65, -1554.9), (-152.35, -1550.8), (-150.4, -1547.6), (-148.5, -1544.4), (-146.65, -1541.5), (-145.2, -1539.4)], 0.15, 'white')]),
]


# Strokes that are none, seen over the photograph: a car's side, a bollard's shadow, the rim of a deck, and on
# Bayshore the rails of the bridge above. Each is a place and how far round it a stroke's middle may lie.
UNPAINTED = [((-342.0, -2185.0), 1.5), ((-172.0, -2181.0), 1.0), ((21.0, -1493.0), 1.0), ((589.5, -435.0), 3.0), ((612.0, -204.0), 1.0), ((242.0, 1143.0), 0.6), ((-441.5, -1825.5), 2.6),
             ((-434.3, -1819.3), 2.0)]
# Paint whose color the script read wrongly, in the shade or where it is worn: the ground it lies on, its color.
TINTED = [([(-204.0, -1684.0), (-198.0, -1693.0), (-186.5, -1700.0), (-184.0, -1694.0), (-190.5, -1688.5), (-194.0, -1681.0), (-201.0, -1680.5)], 'yellow'),
          ([(688.0, 465.0), (692.0, 465.0), (692.0, 469.0), (688.0, 469.0)], 'white'), ([(198.2, -867.0), (200.2, -867.0), (200.2, -864.8), (198.2, -864.8)], 'white')]


def repainted(rows):
    """The strokes with those places redrawn: a line of the script's stops at the edge of such a place."""
    rows = [m for m in rows if not any(np.hypot(*(m['p'].mean(0) - at)) < r for at, r in UNPAINTED)]
    for ground, tint in TINTED:
        g = Polygon(ground)
        rows = [{**m, 'color': tint} if g.contains(Point(m['p'].mean(0))) else m for m in rows]
    for ground, tint, drawn in REPAINTED:
        g, out = Polygon(ground), []
        for m in rows:
            line = LineString(m['p'])
            if tint in (None, m['color']) and line.intersects(g):
                left = line.difference(g)
                out += [{**m, 'p': np.array(q.coords)[[0, -1]]} for q in getattr(left, 'geoms', [left]) if q.length > 0.5]
            else:
                out.append(m)
        for points, wide, color in drawn:
            p = np.array(points)
            if len(p) > 2:  # a curve through the points, cut into chords that leave it by a centimetre at most
                along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
                t = np.linspace(0, along[-1], max(int(along[-1] / 0.25), 4))
                fine = np.column_stack([PchipInterpolator(along, nd.gaussian_filter1d(p[:, k], 0.6, mode='nearest') * 0.5 + p[:, k] * 0.5)(t) for k in (0, 1)])
                fine[[0, -1]] = p[[0, -1]]
                p = np.array(LineString(fine).simplify(0.012).coords)
            out += [{'p': np.array(q), 'w': wide, 'color': color, 'sure': 'measured', 'kind': 'hand'} for q in zip(p[:-1], p[1:])]
        rows = out
    return rows


# ---------------------------------------------------------------- the file

SURE = {'left': 0.795, 'right': 0.795, 'ahead': 0.88, 'bicycle': 0.88}  # how like its shape an arrow has to be
# All the arrows found were looked at over the photograph. These are arrows though they are worn or in shade,
ARROWS_TOO = [(-333.8, -2176.2), (-67.5, -1593.5), (-148.7, -2143.5), (-151.7, -2145.8), (-148.5, -2200.2)]
# these are not, though they score well (letters, a shadow, a lawn's edge),
NO_ARROWS = [(-64.4, -1596.4), (448.1, 863.3), (181.4, 1164.7), (-82.9, -1649.3)]
# and these were missed: where, the way their lane runs, what they say.
ARROWS_SEEN = [((-171.9, -1539.2), (0.88, -0.47), 'left'), ((-170.9, -1536.6), (0.88, -0.47), 'right'), ((524.6, -381.4), (-0.91, 0.41), 'ahead')]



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
    save(out)


def save(out):
    """One row a line, and what holds for a list at its head."""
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


def simple(q, tolerance=0.04):
    return shapely.get_coordinates(LineString(q).simplify(tolerance))


def finished():
    """The strokes and the arrows as they are written: (strokes, arrows)."""
    import paint

    def listed(a, places):
        return any(np.hypot(*(a['at'] - p)) < 0.8 for p in places)

    found = [paint.arrow_at(*a, photo_at, lidar_at) for a in ARROWS_SEEN]
    found += [a for a in pickle.loads((WORK / 'arrows.pkl').read_bytes()) if (a['like'] > SURE[a['turn']] or listed(a, ARROWS_TOO)) and not listed(a, NO_ARROWS)]
    heads = []
    for a in found:  # where two streets meet an arrow may be found from both
        if all(np.hypot(*(a['at'] - b['at'])) > 1.6 for b in heads):
            heads.append(a)
    rows = paint.framed(pickle.loads((WORK / 'paint.pkl').read_bytes()))
    return paint.without_scraps(repainted(rows), heads, paint.Sheets(photo_at)), heads


def sound(ring):
    """A ring in degrees that does not cross itself. Rounding can fold a corner back on its own edge by a
    millimetre; the one corner that does so is left out."""
    whole = Polygon(ring)
    if whole.is_valid:
        return ring
    tries = [ring[:k] + ring[k + 1:] for k in range(len(ring))]
    return min((r for r in tries if Polygon(r).is_valid), key=lambda r: abs(Polygon(r).area - whole.area), default=ring)


def build():
    lidar, photo = 'usgs-lidar-2025', 'county-aerial-2023'
    d = pickle.loads((WORK / 'roads.pkl').read_bytes())
    w = pickle.loads((WORK / 'walks.pkl').read_bytes())
    # Corners that bend a curb by less than two centimetres are left out, the same ones in both of two neighbours.
    road = [{**p, 'ground': g} for p, g in zip(d['pieces'], shapely.coverage_simplify(np.array([p['ground'] for p in d['pieces']], object), 0.05))]
    usual_tone = np.median([p['color'] for p in road if p['color'] is not None], 0)
    tone = {k: np.median(v, 0) for k, v in _by_street(road).items()}
    parts = {'roads': {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'note': 'Curb to curb, medians and islands cut out. Pieces meet corner to corner. The color is the asphalt in the sun, from the photograph of 2022-11 to 2023-01. It is evened: two pieces of asphalt that meet differ by three steps of 255 at most in any part of it.', 'rows': [
        {'ring': sound(C.lonlat(np.array(p['ground'].exterior.coords)[:-1])), 'holes': [C.lonlat(np.array(h.coords)[:-1]) for h in p['ground'].interiors],
         'surface': p['surface'], 'color': hexed(p['color'] if p['color'] is not None else tone.get(p['street'], usual_tone))} for p in road]}}
    parts['kerbs'] = {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'note': 'Where the edge of the road steps up. Open where a driveway drops the curb.', 'rows': [
        {'line': C.lonlat(simple(q)), 'height': round(min(h, 0.2), 2)} for q, h in d['curbs']]}
    parts['sidewalks'] = {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'rows': [
        {'line': C.lonlat(simple(s['q'], 0.04)), 'width': round(s['width'], 1), **({'confidence': 'interpreted'} if s['blind'] or s['good'] < 0.45 else {})} for s in w['walks']],
        'note': 'Middle lines of the slabs. Interpreted where trees or paving on both sides hide the slab and it is carried on between the ends that are seen, along the line OpenStreetMap has.'}
    parts['paths'] = {'source': lidar, 'date': '2025-01', 'confidence': 'measured', 'note': 'Paths that do not run beside a street, found from OpenStreetMap and moved onto what the lidar shows.', 'rows': [
        {'line': C.lonlat(simple(s['q'], 0.05)), 'width': round(s['width'], 1), 'surface': s['surface'], 'color': hexed(s['color']), **({} if s['read'] else {'confidence': 'interpreted', 'source': 'osm'})} for s in w['paths']]}
    rows, heads = finished()
    parts['paint'] = {'source': f'{lidar}+{photo}', 'date': '2025-01', 'confidence': 'measured', 'note': 'Strokes. Interpreted where a tree or a parked car hides a part of a line that plainly runs on.', 'rows': [
        {'line': C.lonlat(m['p']), 'width': round(m['w'], 2), 'color': m['color'], **({} if m['sure'] == 'measured' else {'confidence': m['sure']})} for m in rows]}
    parts['arrows'] = {'source': f'{lidar}+{photo}', 'date': '2025-01', 'confidence': 'measured', 'note': 'The arrows on the lanes as outlines to be filled: the usual shape, laid where the photograph and the lidar show one. turn is what the driver may do.', 'rows': [
        {'ring': C.lonlat(a['ring']), 'color': 'white', 'turn': a['turn']} for a in heads]}
    bars = [m for m in rows if m['kind'] in ('mark', 'hand') and m['w'] >= 0.3 and np.hypot(*(m['p'][1] - m['p'][0])) > 2]
    parts['stops'] = {'source': 'osm', 'date': '2026-12', 'confidence': 'interpreted', 'note': 'Stop and yield signs of OpenStreetMap, set at the right-hand curb. faces is the compass bearing the sign looks to.', 'rows': [
        {'at': C.lonlat([s['at']])[0], 'faces': s['faces'], 'kind': s['kind'], 'ref': s['ref']} for s in signs(d['streets'], d['full'], bars)]}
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
    for r in d['arrows']['rows']:
        if shown(r['ring']):
            cv2.fillPoly(plan, [cells(r['ring'])], (245, 248, 248), cv2.LINE_AA, 4)
            cv2.polylines(photo, [cells(r['ring'])], True, (255, 0, 255), 1, cv2.LINE_AA, 4)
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
    if what == 'roads':  # of the whole island, or of one place to look at: roads x0 z0 x1 z1
        t = time.time()
        found = with_traces(pickle.loads((WORK / 'edges.pkl').read_bytes()))
        place = box(*map(float, sys.argv[2:6])) if len(sys.argv) > 5 else None
        if place:
            found = [s for s in found if LineString(s['p']).distance(place) < 30]
        ground = together(found)
        ground = ground.intersection(place.buffer(30)) if place else ground
        full, told = junctions(ground)
        print(len(told), 'corners', round(time.time() - t), 's', flush=True)
        full = smoothed(closed_up(unary_union([full, *[Polygon(q) for q in FILLED]])))
        hand = stand()
        full = full.difference(unary_union([g for g, _ in hand]))
        for _ in range(2):
            full = evened(full, [g for g, _ in hand])
        full = unary_union([g.simplify(0.04) for g in polygons(full, 5)])
        (WORK / ('outline-try.pkl' if place else 'outline.pkl')).write_bytes(pickle.dumps({'ground': ground, 'full': full, 'told': told, 'stand': hand, 'streets': found}))
        print(round(time.time() - t), 's')
    if what == 'pieces':
        t = time.time()
        d = pickle.loads((WORK / 'outline.pkl').read_bytes())
        d['curbs'] = curbs(d['full'])
        print(len(d['curbs']), 'curbs', round(sum(LineString(q).length for q, _ in d['curbs'])), 'm', round(time.time() - t), 's', flush=True)
        d['pieces'] = seamless(in_pieces(d['full'], d['streets'], [*brick(), *aprons()]))
        (WORK / 'roads.pkl').write_bytes(pickle.dumps(d))
        print(len(d['pieces']), 'pieces, the most corners', max(len(p['ground'].exterior.coords) for p in d['pieces']), round(time.time() - t), 's')
    if what == 'walks':
        t = time.time()
        d = pickle.loads((WORK / 'outline.pkl').read_bytes())
        share = tuple(map(int, sys.argv[2:4])) if len(sys.argv) > 3 else (0, 1)
        found = sidewalks(d['full'], share, 85)
        if found is None or share[1] > 1:
            sys.exit(3 if found is None else 0)
        kept_ = WORK / 'parks.pkl'
        if not kept_.exists():
            kept_.write_bytes(pickle.dumps(park_paths()))
        w = {'walks': slabs(found), 'paths': pickle.loads(kept_.read_bytes())}
        (WORK / 'walks.pkl').write_bytes(pickle.dumps(w))
        print(len(w['walks']), 'sidewalks', round(sum(LineString(s['q']).length for s in w['walks'])), 'm;', len(w['paths']), 'paths', round(time.time() - t), 's')
    if what == 'paint':
        some = list(map(float, sys.argv[2:]))
        sys.exit(0 if read_paint(tuple(some[:4]) if len(some) > 3 else None, tuple(map(int, some[-2:])) if len(some) % 4 == 2 else (0, 1)) else 3)
    if what == 'strokes':
        t = time.time()
        rows = make_paint(tuple(map(float, sys.argv[2:6])) if len(sys.argv) > 5 else None)
        (WORK / ('paint-try.pkl' if len(sys.argv) > 5 else 'paint.pkl')).write_bytes(pickle.dumps(rows))
        print(len(rows), 'strokes', round(sum(np.hypot(*(m['p'][1] - m['p'][0])) for m in rows)), 'm', round(time.time() - t), 's')
    if what == 'arrows':
        import paint

        t = time.time()
        found = []
        for s in pickle.loads((WORK / 'outline.pkl').read_bytes())['streets']:
            # On the streets of houses an earlier run found only cars and leaves, so they are left out.
            if RANK[s['kind']] < 5 or s['name'] in PAINTED or (s['p'][:, 1] < -1590).any():
                found += [a for p, _, _ in single(s) for a in paint.arrows(paint.Course(p, STEP), photo_at, lidar_at)]
        (WORK / 'arrows.pkl').write_bytes(pickle.dumps(found))
        print(len(found), 'places like an arrow', round(time.time() - t), 's')
    if what == 'gild':
        import paint

        streets = pickle.loads((WORK / 'outline.pkl').read_bytes())['streets']
        rows = gild(pickle.loads((WORK / 'paint-plain.pkl').read_bytes()), streets, off_paint(streets), paint.Sheets(photo_at))
        (WORK / 'paint.pkl').write_bytes(pickle.dumps(rows))
        print(len(rows), 'strokes')
    if what == 'look':
        look(*map(float, sys.argv[2:6]), sys.argv[6])
    if what == '':
        build()
