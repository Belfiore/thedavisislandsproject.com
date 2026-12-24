"""The bridges, the canal crossings and the Bayshore landing as they stand today.

  python scripts/scene/bridges.py fetch            the photograph and the City outlines along Bayshore
  python scripts/scene/bridges.py cut A.laz B.laz  file the lidar along Bayshore from two whole tiles
  python scripts/scene/bridges.py                  measure, write data/scene/bridges-2026.json
  python scripts/scene/bridges.py check            plans, sections and elevations in .local/bridges/check

`cut` wants tiles 471502 and 471202, which cloud.py deletes once it has filed the island's own band.
That band stops short of the west ramp and of Bayshore beyond it, so this keeps a wider one of its own.

Everything is measured along a track: a road's centre line from OpenStreetMap, resampled. `s` is
metres along the track and `d` metres to the right of travel. The lidar is read as cross-sections of
the track and the photograph is unrolled along it, so a kerb, a rail or a painted line is a nearly
level line in both. What was read by eye is in the tables below as (s, d) readings and is then
drawn to the nearest edge or line the lidar or the photograph shows. The tables only hold for the tracks
they were read on, so the script stops if a track's length has changed.

Heights are NAVD88 metres. Tables are readings of the County's 2023 photograph unless they say other.
"""
import json
import math
import sys
import warnings
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d, grey_opening, map_coordinates, median_filter, percentile_filter
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent))
import aerial as A  # noqa: E402
import cloud as K  # noqa: E402
import common as C  # noqa: E402
import lidar as L  # noqa: E402

WORK = Path('.local/bridges')
OSM = Path('.local/osm')
FOOT = 0.3048


# The two carriageways of Bayshore for 250 m and more beyond each junction, as ways of the map.
NORTHBOUND = [770021343, 769782517, 769782518, 1370064759, 1370064760, 769781666, 147799178, 1308297791, 147799181]
SOUTHBOUND = [32682455, 147799173, 147799186, 1370064758, 1370064757, 769781663, 276694674]


# ---------------------------------------------------------------- tracks


def roads():
    nodes, ways = {}, {}
    for path in sorted(OSM.glob('map*.json')):
        for e in json.loads(path.read_text())['elements']:
            if e['type'] == 'node':
                nodes[e['id']] = e
            elif e['type'] == 'way':
                ways[e['id']] = e
    return nodes, ways


NODES, WAYS = roads()


def way(i):
    return C.metres([[NODES[n]['lon'], NODES[n]['lat']] for n in WAYS[i]['nodes'] if n in NODES])


def chain(ids):
    """Ways laid end to end, each turned round where the next one needs it. A minus turns the first."""
    line = way(abs(ids[0]))[:: -1 if ids[0] < 0 else 1]
    for i in ids[1:]:
        p = way(abs(i))
        if np.hypot(*(line[-1] - p[0])) > 1 and np.hypot(*(line[-1] - p[-1])) < 1:
            p = p[::-1]
        line = np.vstack([line, p[1:]])
    return line


class Track:
    """A line smoothed over a few metres, with every point's place along it and across it."""

    step = 0.25

    def __init__(self, points, start=0.0, stop=None, smooth=4.0):
        points = np.asarray(points, float)
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
        s = np.linspace(0, run[-1], max(2, round(run[-1] / self.step) + 1))
        p = np.column_stack([np.interp(s, run, points[:, k]) for k in (0, 1)])
        for k in (0, 1):
            chord = np.interp(s, [0, run[-1]], p[[0, -1], k])
            p[:, k] = gaussian_filter1d(p[:, k] - chord, smooth / self.step, mode='constant') + chord
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        along = np.gradient(p, s, axis=0)
        along /= np.hypot(*along.T)[:, None]
        self.whole = s[-1]
        keep = (s >= start - 1e-6) & (s <= (s[-1] if stop is None else stop) + 1e-6)
        self.s, self.p, self.t = s[keep], p[keep], along[keep]
        self.n = np.column_stack([-self.t[:, 1], self.t[:, 0]])
        self.start, self.stop = self.s[0], self.s[-1]
        self.tree = cKDTree(self.p)

    def of(self, x, z, far):
        """s and d of points, NaN beyond `far`."""
        q = np.column_stack([x, z])
        r, i = self.tree.query(q, distance_upper_bound=far * 1.05)
        near = np.isfinite(r)
        s, d = np.full(len(q), np.nan), np.full(len(q), np.nan)
        i = i[near]
        v = q[near] - self.p[i]
        s[near] = self.s[i] + (v * self.t[i]).sum(axis=1)
        d[near] = (v * self.n[i]).sum(axis=1)
        return s, d

    def at(self, s, d=0.0):
        """Scene metres of places on the track."""
        s = np.atleast_1d(np.asarray(s, float))
        d = np.broadcast_to(np.asarray(d, float), s.shape)
        return np.column_stack([np.interp(s, self.s, self.p[:, k]) + d * np.interp(s, self.s, self.n[:, k]) for k in (0, 1)])

    def bearing(self, s):
        x, z = (np.interp(s, self.s, self.t[:, k]) for k in (0, 1))
        return round(float(np.degrees(np.arctan2(x, -z)) % 360), 1)


# ---------------------------------------------------------------- the lidar along a track


def load(x0, z0, x1, z1):
    """The wide cut along Bayshore where it reaches, the island's own elsewhere."""
    wide = WORK / 'cloud'
    shared = K.CLOUD
    if wide.exists() and x1 <= -100 and z1 <= -1400:
        K.CLOUD = wide
    try:
        return K.load(x0, z0, x1, z1)
    finally:
        K.CLOUD = shared


def returns(track, far):
    """Every return within `far` metres of a track, with its s and d. Class 7 is noise."""
    reach = far + 6
    squares = {(math.floor((x + a) / 100), math.floor((z + b) / 100)) for x, z in track.p[::20].tolist() + [track.p[-1].tolist()] for a in (-reach, 0, reach) for b in (-reach, 0, reach)}
    found = []
    for bx, bz in sorted(squares):
        a = load(bx * 100, bz * 100, bx * 100 + 100, bz * 100 + 100)
        if not len(a['x']):
            continue
        s, d = track.of(a['x'], a['z'], far)
        ok = (np.abs(d) <= far) & (s >= track.start) & (s <= track.stop) & (a['c'] != 7)
        found.append({**{k: a[k][ok] for k in ('x', 'z', 'y', 'c', 'i')}, 's': s[ok], 'd': d[ok]})
    return {k: np.concatenate([f[k] for f in found]) for k in found[0]}


class Surface:
    """The road surface at every metre of a track. The beam does not pass a deck, so the lower
    returns in each half-metre cell of the lanes are the deck, and the median of the cells leaves out
    the odd car. Where another deck passes over the road its height is carried across from both sides."""

    def __init__(self, track, points, half=1.6, cell=0.5, window=1.5):
        self.s = np.arange(math.ceil(track.start), math.floor(track.stop) + 1, 1.0)
        ok = np.abs(points['d']) < half
        order = np.argsort(points['s'][ok])
        s, d, y = (points[k][ok][order] for k in ('s', 'd', 'y'))
        h = np.full(len(self.s), np.nan)
        for k, at in enumerate(self.s):
            i, j = np.searchsorted(s, [at - window, at + window])
            if j - i < 8:
                continue
            key = np.floor((s[i:j] - at + window) / cell) * 100 + np.floor((d[i:j] + half) / cell)
            o = np.lexsort((y[i:j], key))
            first = np.flatnonzero(np.r_[True, np.diff(key[o]) > 0])
            many = np.diff(np.r_[first, len(o)])
            h[k] = np.median(y[i:j][o][first + (many * 0.35).astype(int)])
        self.seen = np.isfinite(h)
        h = np.interp(self.s, self.s[self.seen], h[self.seen])
        # A stretch of under 45 m that stands 2 m over the road at both its ends is a bridge above it.
        self.under = h - grey_opening(h, 45, mode='nearest') > 2.0
        self.under = np.convolve(self.under, np.ones(5), 'same') > 0
        self.seen &= ~self.under
        h = np.interp(self.s, self.s[self.seen], h[self.seen])
        self.h = gaussian_filter1d(median_filter(h, 5, mode='nearest'), 1.0, mode='nearest')

    def __call__(self, s):
        return np.interp(s, self.s, self.h)


class Section:
    """Heights over the road surface in cells a metre along and a decimetre across, each read from
    three metres of the track. `mid` is a cell's median return and `top` its 90th hundredth."""

    dd = 0.1

    def __init__(self, track, points, surface, far, low=-0.9, high=1.9):
        self.s, self.far = surface.s, far
        self.d = np.arange(-far + self.dd / 2, far, self.dd)
        y = points['y'] - surface(points['s'])
        ok = (y > low) & (y < high)
        s, d, y = points['s'][ok], points['d'][ok], y[ok]
        rows, cols = len(self.s), len(self.d)
        across = np.clip(((d + far) / self.dd).astype(int), 0, cols - 1)
        along = np.round(s - self.s[0]).astype(int)
        key = np.concatenate([np.clip(along + k, 0, rows - 1) * cols + across for k in (-1, 0, 1)])
        y = np.concatenate([y] * 3)
        order = np.lexsort((y, key))
        key, y = key[order], y[order]
        first = np.searchsorted(key, np.arange(rows * cols + 1))
        self.count = np.diff(first).reshape(rows, cols)

        def pick(share):
            out = np.full(rows * cols, np.nan)
            many = np.diff(first) >= 3
            out[many] = y[first[:-1][many] + (np.diff(first)[many] * share).astype(int)]
            return out.reshape(rows, cols)

        self.mid, self.top = pick(0.5), pick(0.9)

    def rise(self):
        """How much higher the surface lies just right of each cell than just left of it."""
        out = np.full(self.mid.shape, np.nan)
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            out[:, 2:-2] = np.nanmedian(np.stack([self.mid[:, 3:-1], self.mid[:, 4:]]), axis=0) - np.nanmedian(np.stack([self.mid[:, 1:-3], self.mid[:, :-4]]), axis=0)
        return out


def follow(score, d, guess, reach, turn=0.15):
    """The best line through a score with a row a station: at most one cell across a row, and never
    further than `reach` from the guess."""
    rows, cols = score.shape
    v = np.where(np.abs(d[None, :] - np.asarray(guess)[:, None]) > reach, -1e6, np.nan_to_num(score, nan=0.0))
    total = v[0].copy()
    back = np.zeros((rows, cols), int)
    for k in range(1, rows):
        options = np.stack([np.r_[-1e9, total[:-1]] - turn, total, np.r_[total[1:], -1e9] - turn])
        best = options.argmax(axis=0)
        back[k] = best - 1
        total = options[best, np.arange(cols)] + v[k]
    j = int(total.argmax())
    path = np.empty(rows, int)
    for k in range(rows - 1, -1, -1):
        path[k] = j
        j += back[k, j]
    return d[path], np.nan_to_num(score[np.arange(rows), path], nan=0.0)


def along(table, s):
    """A table of (s, value) readings at any s."""
    t = np.asarray(table, float).reshape(-1, 2)
    return np.interp(s, t[:, 0], t[:, 1])


def kerb(section, guess, side, reach=0.5):
    """A kerb: where the surface steps up going outward. side is 1 for the right. Returns d and the
    height of the step a station, smoothed, with the share of stations that show one."""
    step = section.rise() * side
    d, _ = follow(np.clip(step, -0.05, 0.2), section.d, along(guess, section.s), reach, turn=0.05)
    k = np.round((d - section.d[0]) / section.dd).astype(int)
    rise = np.array([np.nanmax(np.r_[step[i, max(0, j - 1) : j + 2], -1]) for i, j in enumerate(k)])
    good = rise > 0.05
    return gaussian_filter1d(d, 1.5, mode='nearest'), rise, good


def wall(section, guess, side, reach=0.8, over=0.4):
    """A barrier or parapet: its inner and outer face and its top over the road surface, a station."""
    steady = percentile_filter(np.nan_to_num(section.top, nan=-9.0), 35, size=(9, 1))
    near = along(guess, section.s)
    inner, outer, top = (np.full(len(section.s), np.nan) for _ in range(3))
    for k, g in enumerate(near):
        ok = np.abs(section.d - g) <= reach
        hot = np.flatnonzero(ok & (steady[k] > over))
        if len(hot) < 2:
            continue
        hot = hot if side > 0 else hot[::-1]
        run = hot[: np.r_[np.flatnonzero(np.abs(np.diff(hot)) > 2) + 1, len(hot)][0]]
        inner[k] = section.d[run[0]] - side * section.dd / 2
        outer[k] = section.d[run[-1]] + side * section.dd / 2
        top[k] = np.median(np.sort(steady[k, run])[-3:])
    return inner, outer, top


# ---------------------------------------------------------------- the photograph along a track


def photograph(x0, z0, x1, z1):
    """The shared squares of the photograph, and the ones fetched here where those are black."""
    shared = A.AERIAL
    image = A.load(x0, z0, x1, z1)
    A.AERIAL = WORK / 'aerial'
    try:
        mine = A.load(x0, z0, x1, z1)
    finally:
        A.AERIAL = shared
    empty = image.sum(axis=2) == 0
    image[empty] = mine[empty]
    return image


def unroll(track, s0, s1, d0, d1, px=12.0):
    """The photograph along a track: a row for each d, a column for each s."""
    s = np.arange(s0, s1, 1 / px) + 0.5 / px
    d = np.arange(d0, d1, 1 / px) + 0.5 / px
    middle = track.at(s)
    out = track.at(s, 1.0) - middle
    x = middle[:, 0] + d[:, None] * out[:, 0]
    z = middle[:, 1] + d[:, None] * out[:, 1]
    x0, z0 = math.floor(x.min() - 1), math.floor(z.min() - 1)
    image = photograph(x0, z0, math.ceil(x.max() + 1), math.ceil(z.max() + 1)).astype(np.float32)
    grid = [(z - z0) * A.PX - 0.5, (x - x0) * A.PX - 0.5]
    return np.stack([map_coordinates(image[:, :, k], grid, order=1, mode='nearest') for k in range(3)], axis=2)


# ---------------------------------------------------------------- what is fetched


def beside(points, line, far):
    return cKDTree(Track(line, smooth=1.0).p[::8]).query(points)[0] <= far


def fetch():
    """The squares of the photograph along Bayshore that aerial.py leaves out, and the City's
    building outlines west of the island's own box."""
    from concurrent.futures import ThreadPoolExecutor

    import fetch as F

    line = chain(NORTHBOUND)
    middles = np.array([(x * 100 + 50, z * 100 + 50) for x in range(-11, 0) for z in range(-23, -13)])
    have = set(A.squares())
    wanted = [((x - 50) // 100, (z - 50) // 100) for x, z in middles[beside(middles, line, 260)].tolist()]
    shared, A.AERIAL = A.AERIAL, WORK / 'aerial'
    with ThreadPoolExecutor(6) as pool:
        for bx, bz in wanted:
            if (bx, bz) not in have:
                A.square('2023', bx, bz, pool)
    A.AERIAL = shared
    west = L.lonlat_of(line[:, 0], line[:, 1])
    box = (float(west[0].min()) - 0.004, float(west[1].min()) - 0.002, float(west[0].max()) + 0.003, float(west[1].max()) + 0.002)
    F.OUT = WORK
    F.layer(F.FOOTPRINTS, 'OBJECTID,FEATURECODE,LASTUPDATE,ROOFFORM,FLOORCOUNT', 'footprints-west', box, page=150)


class Beside:
    """Whether a point lies within `far` metres of Bayshore or of a bridge, on a 4 m raster."""

    cell = 4.0

    def __init__(self, far=230):
        line = np.vstack([Track(chain(NORTHBOUND)).p[::8]] + [way(i) for i in (147293746, 106945323, 10980390, 83747956, 29048542, 545294713, 23981484)])
        self.x0, self.z0 = line.min(axis=0) - far
        nx, nz = (np.ceil((line.max(axis=0) + far - (self.x0, self.z0)) / self.cell)).astype(int)
        gx, gz = np.meshgrid(self.x0 + (np.arange(nx) + 0.5) * self.cell, self.z0 + (np.arange(nz) + 0.5) * self.cell)
        self.mask = (cKDTree(line).query(np.column_stack([gx.ravel(), gz.ravel()]))[0] <= far).reshape(nz, nx)

    def __call__(self, x, z):
        i, j = np.floor((x - self.x0) / self.cell).astype(int), np.floor((z - self.z0) / self.cell).astype(int)
        ok = (i >= 0) & (j >= 0) & (i < self.mask.shape[1]) & (j < self.mask.shape[0])
        out = np.zeros(len(x), bool)
        out[ok] = self.mask[j[ok], i[ok]]
        return out


def cut(paths):
    K.CLOUD = WORK / 'cloud'
    for path in map(Path, paths):
        print(path.stem.split('_')[-2], K.cut(path, Beside()))


# ---------------------------------------------------------------- saying where a thing comes from

WHEN = {'usgs-lidar-2025': '2025', 'county-aerial-2023': '2022-12', 'city-bridges': '2026-12', 'city-lights': '2026-12', 'city-trees': '2026-12', 'default': None}


def told(record, source, confidence, date=None):
    """A record with its source, date and confidence."""
    out = {**record, 'source': source, 'date': date or WHEN.get(source), 'confidence': confidence}
    return {k: v for k, v in out.items() if v is not None}


LIDAR, AERIAL = 'usgs-lidar-2025', 'county-aerial-2023'


def point(track, s, d=0.0):
    return C.lonlat(track.at(s, d))[0]


def run(track, s, d=0.0):
    return C.lonlat(track.at(s, d))


def r2(v):
    return round(float(v), 2)


def tint(track, s0, s1, d0, d1):
    """The middle colour of a strip of the photograph."""
    image = unroll(track, s0, s1, d0, d1, 8).reshape(-1, 3)
    return '#%02x%02x%02x' % tuple(int(v) for v in np.median(image, axis=0))


# ---------------------------------------------------------------- painted lines

DASH = (3.05, 9.14)   # a lane line: ten feet painted, thirty not
DOTS = (0.61, 1.22)   # a line carried through a junction: two feet painted, four not


def painted(track, table, s0, s1, yellow=False, double=False, reach=0.6, px=16):
    """A painted line read by eye as (s, d), moved to the middle of the paint the photograph shows.
    Returns stations, d, and how far each reading was moved."""
    s = np.arange(s0, s1 + 1e-6, min(5.0, (s1 - s0) / max(1, math.ceil((s1 - s0) / 5)))) if s1 - s0 > 1 else np.array([s0, s1], float)
    guess = along(table, s)
    lo, hi = guess.min() - reach - 1.2, guess.max() + reach + 1.2
    image = unroll(track, s0, s1, lo, hi, px)
    light = image[:, :, 0] - image[:, :, 2] if yellow else image.min(axis=2)
    light = light - median_filter(light, (int(1.4 * px) | 1, 1))
    column = s0 + (np.arange(light.shape[1]) + 0.5) / px
    off = np.arange(-reach, reach + 1e-6, 1 / px)
    rows = (along(table, column)[None, :] + off[:, None] - lo) * px - 0.5
    level = map_coordinates(light, [rows, np.broadcast_to(np.arange(light.shape[1]), rows.shape)], order=1)
    if double:
        level = np.minimum(np.roll(level, 3, axis=0), np.roll(level, -3, axis=0))
    level = gaussian_filter1d(level, 1.0, axis=0)
    moved = np.zeros(len(s))
    sure = np.zeros(len(s))
    for k, a in enumerate(s):
        near = np.abs(column - a) <= 6
        profile = level[:, near].mean(axis=1) - 4 * np.abs(off)
        moved[k], sure[k] = off[profile.argmax()], profile.max()
    moved[sure < 4] = np.nan
    if np.isfinite(moved).any():
        ok = np.isfinite(moved)
        moved = gaussian_filter1d(median_filter(np.interp(s, s[ok], moved[ok]), 3, mode='nearest'), 1.0, mode='nearest')
    return s, guess + np.nan_to_num(moved), sure


def first_dash(track, s, d, dash, yellow=False, px=16):
    """Where the first dash of a broken line begins, and the pattern's true length on the ground."""
    column = np.arange(s[0], s[-1], 1 / px)
    lo, hi = d.min() - 1.0, d.max() + 1.0
    image = unroll(track, s[0], s[-1], lo, hi, px)
    light = image[:, :, 0] - image[:, :, 2] if yellow else image.min(axis=2)
    light = light - median_filter(light, (int(1.4 * px) | 1, 1))
    n = min(light.shape[1], len(column))
    rows = (np.interp(column[:n], s, d)[None, :] + np.array([-0.06, 0, 0.06])[:, None] - lo) * px - 0.5
    shown = map_coordinates(light, [rows, np.broadcast_to(np.arange(n), rows.shape)], order=1).mean(axis=0)
    shown = np.clip(shown, -10, 40)
    on, whole = dash[0], sum(dash)
    best = (-1e9, 0.0, whole)
    for period in np.arange(whole * 0.985, whole * 1.015 + 1e-6, whole * 0.0025):
        for phase in np.arange(0, period, 0.1):
            lit = (column[:n] - s[0] - phase) % period < on
            score = shown[lit].mean() - shown[~lit].mean() if lit.any() and not lit.all() else -1e9
            if score > best[0]:
                best = (float(score), float(phase), float(period))
    return best


def stripe(track, table, s0, s1, kind, style='solid', yellow=False, width=0.15):
    """One painted line as a record. A broken line starts at the start of a dash."""
    dash = {'dash': DASH, 'dots': DOTS}.get(style)
    s, d, sure = painted(track, table, s0, s1, yellow, style == 'double', 0.3 if style == 'dots' else 0.6)
    line = {'kind': kind, 'color': 'yellow' if yellow else 'white', 'width': width}
    seen = float(np.median(sure))
    if dash:
        score, phase, period = first_dash(track, s, d, dash, yellow)
        starts = np.r_[s[0] + phase, s[s > s[0] + phase + 0.5]]
        s, d = starts, np.interp(starts, s, d)
        line['dash'] = [dash[0], round(period - dash[0], 2)]
        seen = score
    if style == 'double':
        line['double'] = 0.35
    return told({'id': key('line', track, s[0], d[0]), **line, 'line': run(track, s, d)}, AERIAL, 'measured' if seen > 6 else 'estimated')


def key(kind, track, s, d=0.0):
    """An id from a position, to the decimetre."""
    x, z = track.at(s, d)[0]
    return f'{kind}-{round(x * 10)}-{round(z * 10)}'


# ---------------------------------------------------------------- one bridge

EVERY = 2.5     # metres between the stations of a deck
MEAN_HIGH_WATER = 0.25


class Side:
    """One side of a road: its kerb, its walk and what stands at its edge, at every station."""

    def __init__(self, section, surface, side, read):
        self.side, s = side, section.s
        self.kerb, self.rise, self.stepped = kerb(section, read['kerb'], side, read.get('reach', 0.5))
        # A step this tall is the face of a parapet. The kerb runs in front of it, a narrow strip away.
        parapet = self.rise > 0.33
        if parapet.sum() > 20:
            again = list(zip(s, np.where(parapet, self.kerb - side * 0.6, self.kerb)))
            self.kerb, self.rise, self.stepped = kerb(section, again, side, 0.35)
        steady = percentile_filter(np.nan_to_num(section.mid, nan=9.0), 40, size=(5, 1))
        steady[steady > 1.5] = np.nan

        def level(d):
            """The surface over the crown in the three cells about d."""
            k = np.clip(np.round((d - section.d[0]) / section.dd).astype(int), 1, len(section.d) - 2)
            i = np.arange(len(s))
            with warnings.catch_warnings():
                warnings.simplefilter('ignore')
                h = np.nanmedian(np.stack([steady[i, k - 1], steady[i, k], steady[i, k + 1]]), axis=0)
            ok = np.isfinite(h)
            return gaussian_filter1d(median_filter(np.interp(s, s[ok], h[ok]), 5, mode='nearest'), 1.5, mode='nearest')

        self.gutter = level(self.kerb - side * 0.35)
        self.inner, self.outer, self.top = (np.full(len(s), np.nan) for _ in range(3))
        self.walled = np.zeros(len(s), bool)
        for table in read.get('walls', []) + read.get('rails', []):
            span = (s >= table[0][0]) & (s <= table[-1][0])
            faces = wall(section, table, side)
            ok = span & np.isfinite(faces[0])
            if ok.sum() > 3:
                for name, v in zip(('inner', 'outer', 'top'), faces):
                    smooth = gaussian_filter1d(median_filter(v[ok], 7, mode='nearest'), 1.5, mode='nearest')
                    now = getattr(self, name)
                    # Where two barriers stand side by side, the outer one is the edge.
                    v = np.interp(s, s[ok], smooth)
                    setattr(self, name, np.where(span & (np.isnan(now) | (np.abs(v) > np.abs(now))), v, now))
                self.walled |= span
        self.edge = np.where(self.walled, self.outer, self.kerb)
        # Where a road opens at its foot faster than a kerb can be followed from station to station, its lines are the ones
        # read on the photograph.
        for name, table in read.get('photo', {}).items():
            span = (s >= table[0][0]) & (s <= table[-1][0])
            seen = np.interp(s, *np.array(table).T)
            if name == 'edge':
                self.edge = np.where(span, seen, self.edge)
                self.outer, self.inner = np.where(span, seen, self.outer), np.where(span, seen - side * 0.35, self.inner)
            else:
                self.kerb = np.where(span, seen, self.kerb)
                self.edge = np.where(span & ~self.walled, seen, self.edge)
        self.walk_level = level(np.where(self.walled, self.inner - side * 0.35, self.kerb + side * 0.6))


def bridge(read):
    """Measure one bridge from its readings."""
    track = Track(chain(read['track']), *read['reach'])
    if abs(track.whole - read['whole']) > 0.5:
        raise SystemExit(f"{read['id']}: the map's line is {track.whole:.1f} m long, not {read['whole']}. Read the tables again.")
    points = returns(track, read.get('far', 14))
    surface = Surface(track, points)
    section = Section(track, points, surface, read.get('far', 14))
    sides = {'left': Side(section, surface, -1, read['left']), 'right': Side(section, surface, 1, read['right'])}
    return {'read': read, 'track': track, 'points': points, 'surface': surface, 'section': section, **sides}


def stations(b):
    """The deck every few metres: its height on the track and at the gutters, and its edges."""
    read, track, surface = b['read'], b['track'], b['surface']
    a, z = read['deck']
    p, out = b['points'], []
    bare = np.isin(p['c'], (2, 20))
    land = {}
    for side, k in (('left', -1), ('right', 1)):
        away = (p['d'][bare] - np.interp(p['s'][bare], surface.s, b[side].edge)) * k
        ok = (away > 1.2) & (away < 4.5)
        land[side] = (p['s'][bare][ok], p['y'][bare][ok])
    at = np.unique(np.round(np.r_[np.arange(a, track.start, -EVERY)[::-1], np.arange(a, z, EVERY), z, np.arange(z + EVERY, track.stop, EVERY)], 2))
    for s in at:
        def value(side, name):
            return float(np.interp(s, surface.s, getattr(b[side], name)))

        h = float(surface(s))
        seen = bool(surface.seen[int(np.clip(round(s - surface.s[0]), 0, len(surface.s) - 1))])
        record = {
            's': r2(s), 'at': point(track, s), 'bearing': track.bearing(s), 'height_navd88': r2(h),
            'left': point(track, s, value('left', 'edge')), 'right': point(track, s, value('right', 'edge')),
            'offsets': [r2(value('left', 'edge')), r2(value('left', 'kerb')), r2(value('right', 'kerb')), r2(value('right', 'edge'))],
            'gutters_navd88': [r2(h + value('left', 'gutter')), r2(h + value('right', 'gutter'))],
            'on': 'deck' if a <= s <= z else 'ground',
        }
        beside = []
        for side in ('left', 'right'):
            y = land[side][1][np.abs(land[side][0] - s) < 2.5]
            beside.append(r2(np.median(y)) if len(y) >= 8 else None)
        if any(v is not None for v in beside):
            record['beside_navd88'] = beside
        out.append(told(record, LIDAR, 'measured' if seen else 'estimated'))
    return out


# ---------------------------------------------------------------- Bayshore: what was read
#
# Two tracks: `north` runs from Swann Avenue's corner to Platt Street with the bay on its right,
# `south` runs back with the houses on its right. Readings are (s, d).

BAYSHORE = {
    'north': {
        'ways': NORTHBOUND,
        'whole': 1018.09,
        'left': [(17, -3.2), (60, -3.1), (97, -3.0), (127, -3.2), (131, -3.7), (138, -5.6), (143, -6.6), (150, -6.8), (186, -7.0), (197, -3.8), (209, -3.6), (250, -3.7), (300, -3.9), (365, -3.9), (420, -4.0), (520, -3.9), (590, -3.9), (604, -4.1), (702, -4.2), (717, -4.6), (770, -4.7), (800, -5.0), (840, -6.0), (860, -6.0), (880, -5.4), (900, -4.9), (930, -4.5), (950, -5.1), (973, -5.4), (1005, -5.2), (1018, -4.9)],
        'right': [(0, 5.6), (145, 5.6), (243, 7.9), (252, 5.4), (300, 5.2), (400, 5.0), (450, 5.3), (520, 5.3), (560, 4.8), (585, 4.8), (600, 5.3), (617, 5.3), (632, 5.4), (700, 4.9), (800, 4.9), (845, 3.7), (875, 4.2), (908, 4.8), (1012, 4.8)],
        'left_open': [(0, 17), (186.5, 197), (703, 717), (973.5, 1004.5)],
        'right_open': [(150, 250), (584, 600), (617, 632), (878, 908)],
        'tables': {
            'buffer': [(0, 4.2), (10, 4.0), (75, 4.0), (150, 3.8), (160, 3.5), (168, 3.3), (207, 3.3), (209, 3.45), (225, 3.45), (300, 3.2), (375, 2.9), (401, 2.9), (412, 3.2), (450, 3.25), (525, 3.25), (585, 3.2), (603, 3.7), (675, 3.3), (750, 3.0), (800, 2.75), (825, 2.1), (848, 1.9), (876, 1.95)],
            'edge': [(876, 4.1), (1012, 4.1)],
            'bike': [(150, 5.2), (167, 5.2), (168, 4.8), (207, 4.8), (208, 4.9), (241, 4.9)],
            'gore': [(209, 4.9), (217, 5.5), (225, 6.2), (240, 7.6)],
            'lane': [(7, 0.5), (20, 0.6), (44, 0.8), (78, 0.8), (85, 0.8), (127, 0.7), (158, 0.55), (175, 0.35), (190, 0.2), (220, 0.35), (235, 0.4), (300, 0.1), (345, 0), (375, -0.1), (395, -0.05), (415, 0.1), (445, 0.2), (520, 0.1), (580, 0), (615, 0.6), (665, 0.6), (675, 0.4), (745, 0.1), (760, -0.2), (800, -0.4), (815, -0.75), (830, -1.1), (838, -1.35), (848, -1.4), (860, -1.1), (872, -0.7), (885, -0.35), (900, 0), (935, 0.35), (947, 0.2), (962, 0), (978, -0.3), (1011, 0.1)],
            'turn': [(0, -2.7), (16, -2.7), (127, -2.75), (147, -2.75), (151, -2.9), (185.5, -3.3)],
        },
        'lines': [
            ('buffer', 0, 167, 'bike-buffer', 'double'), ('buffer', 168, 207, 'bike-buffer', 'dots'), ('buffer', 209, 401, 'bike-buffer', 'double'),
            ('buffer', 412, 585, 'bike-buffer', 'double'), ('buffer', 603, 848, 'bike-buffer', 'double'), ('buffer', 848, 876, 'bike-buffer', 'dots'),
            ('edge', 876, 1012, 'edge', 'solid'), ('bike', 150, 167, 'bike', 'solid'), ('bike', 168, 207, 'bike', 'dots'), ('bike', 208, 241, 'bike', 'solid'),
            ('gore', 209, 241, 'gore', 'solid'), ('lane', 5, 43, 'lane', 'dash'), ('lane', 44, 82, 'lane', 'solid'), ('lane', 101, 250, 'lane', 'dash'),
            ('lane', 250, 400, 'lane', 'dash'), ('lane', 412, 536, 'lane', 'dash'), ('lane', 560, 760, 'lane', 'dash'), ('lane', 760, 976, 'lane', 'dash'),
            ('lane', 978, 1002, 'lane', 'solid'), ('turn', 0, 16, 'lane', 'solid'), ('turn', 127, 149, 'lane', 'dash'), ('turn', 151, 185.5, 'lane', 'solid'),
        ],
        'stops': [(84.5, -2.6, 4.2), (1003.5, -4.6, 4.2)],
        'crossings': [(98.8, -7.3, 5.6, 3.5, 'ladder'), (1015, -4.9, 4.8, 3.6, 'ladder')],
        'arrows': [(157, -4.6, 'left'), (177, -4.7, 'left'), (994, -2.0, 'through'), (994, 1.9, 'through')],
        'words': [(22.5, -1.2, 'PED'), (22.5, 2.3, 'PED'), (34.5, -1.2, 'XING'), (34.5, 2.3, 'XING'), (355, -2.0, '35'), (365, -2.0, 'MPH'), (355, 1.6, '35'), (365, 1.6, 'MPH'), (755, -1.7, '35'), (768, -1.7, 'MPH')],
    },
    'south': {
        'ways': SOUTHBOUND,
        'whole': 1010.18,
        'left': [(53, -3.3), (60, -3.0), (100, -3.4), (130, -3.4), (150, -3.1), (200, -3.1), (250, -3.3), (305, -3.8), (320.5, -4.0), (385, -3.7), (420, -4.1), (460, -4.0), (540, -4.2), (580, -4.0), (600, -3.8), (650, -3.8), (700, -3.7), (750, -3.9), (811, -4.0), (822, -4.4), (837, -3.8), (870, -3.9), (885, -4.1), (923, -4.3), (990, -4.2), (1006, -4.3)],
        'right': [(60, 5.0), (112, 4.9), (222, 5.0), (303, 5.0), (345, 4.4), (400, 4.4), (450, 4.8), (560, 4.9), (575, 6.0), (640, 6.0), (650, 5.0), (740, 5.0), (815, 4.8), (842, 4.8), (880, 4.2), (1000, 4.2)],
        'left_open': [(0, 53), (305.5, 320), (825.5, 837)],
        'right_open': [(0, 24), (57, 70), (112, 118), (222, 238), (303, 327), (346, 353), (397, 404), (575, 641), (815, 842), (990, 1010)],
        'tables': {
            'buffer': [(26, 2.95), (40, 2.95), (42, 3.6), (53, 3.6), (71.5, 3.7), (80, 3.5), (107, 3.3), (120, 2.9), (128, 2.9), (132, 3.3), (205, 3.5), (222, 3.4), (239, 3.2), (285, 3.2), (309, 2.8), (329, 2.5), (375, 2.7), (500, 2.6), (553, 2.5), (564, 3.1), (634, 3.2), (641, 2.9), (720, 2.85), (801, 2.7), (850, 3.2), (869, 2.7), (880, 2.5), (910, 2.55), (980, 2.6), (1009, 2.6)],
            'fork': [(565, 4.3), (609, 4.5)],
            'corner': [(990, 4.3), (1009, 4.3)],
            'lane': [(34, -0.4), (50, 0.15), (60, 0.4), (73, 0.35), (90, 0.1), (122, -0.15), (140, 0.1), (175, 0.2), (235, -0.1), (290, -0.25), (305, -0.4), (320, -0.55), (345, -0.7), (370, -0.6), (380, -0.55), (405, -0.75), (460, -0.8), (500, -1.0), (530, -0.8), (565, -0.65), (580, -0.5), (592, -0.35), (605, -0.3), (650, -0.35), (690, -0.35), (755, -0.45), (790, -0.4), (811, -0.5), (845, -0.3), (866, -0.5), (877, -0.75), (916, -0.75), (940, -0.7), (1000, -0.7)],
        },
        'lines': [
            ('buffer', 26, 40, 'bike-buffer', 'solid'), ('buffer', 42, 53, 'bike-buffer', 'dots'), ('buffer', 71.5, 118, 'bike-buffer', 'double'),
            ('buffer', 120, 128, 'bike-buffer', 'solid'), ('buffer', 132, 205, 'bike-buffer', 'double'), ('buffer', 206, 222, 'bike-buffer', 'dots'),
            ('buffer', 239, 285, 'bike-buffer', 'double'), ('buffer', 285, 309, 'bike-buffer', 'dots'), ('buffer', 310, 317, 'bike-buffer', 'solid'),
            ('buffer', 317, 326, 'bike-buffer', 'dots'), ('buffer', 329, 553, 'bike-buffer', 'double'), ('buffer', 564, 573, 'bike-buffer', 'dots'),
            ('buffer', 574, 634, 'bike-buffer', 'solid'), ('buffer', 634, 640, 'bike-buffer', 'dots'), ('buffer', 641, 801, 'bike-buffer', 'double'),
            ('buffer', 802, 827, 'bike-buffer', 'dots'), ('buffer', 828.5, 833, 'bike-buffer', 'solid'), ('buffer', 834, 843, 'bike-buffer', 'dots'),
            ('buffer', 843, 989, 'bike-buffer', 'solid'), ('buffer', 990, 1009, 'bike-buffer', 'dots'), ('fork', 565, 585, 'bike', 'dots'),
            ('fork', 585, 609, 'bike', 'solid'), ('corner', 990, 1009, 'bike', 'dots'), ('lane', 34, 220, 'lane', 'dash'), ('lane', 220, 410, 'lane', 'dash'),
            ('lane', 410, 466, 'lane', 'dash'), ('lane', 484, 600, 'lane', 'dash'), ('lane', 612, 884, 'lane', 'dash'), ('lane', 885.5, 911, 'lane', 'solid'),
            ('lane', 929, 1007, 'lane', 'dash'),
        ],
        'stops': [(911, -3.8, 4.0)],
        'crossings': [(10, -6.0, 5.0, 3.6, 'ladder'), (925.2, -8.0, 4.2, 3.5, 'ladder')],
        'arrows': [],
        'words': [(269, -2.2, '35'), (282, -2.2, 'MPH'), (858, -2.3, 'PED'), (858, 1.0, 'PED'), (871, -2.3, 'XING'), (871, 1.0, 'XING')],
    },
}


# ---------------------------------------------------------------- blocks behind the boulevard


def outlines(line, near, inland):
    """The City's building outlines within `near` metres of the boulevard on its land side, and the
    ones only OpenStreetMap has."""
    from shapely.geometry import Polygon, shape as geometry
    from shapely.ops import transform

    def scene(g):
        return transform(lambda lon, lat, *_: L.scene(np.asarray(lon), np.asarray(lat)), g).buffer(0)

    found = {}
    for path in (L.CACHE / 'city-footprints-island.geojson', WORK / 'city-footprints-west.geojson'):
        for f in json.loads(path.read_text())['features']:
            whole = scene(geometry(f['geometry']))
            parts = [g for g in getattr(whole, 'geoms', [whole]) if g.area >= 12]
            for n, g in enumerate(sorted(parts, key=lambda g: -g.area)):
                name = f"city-{f['properties']['OBJECTID']}" + (f'-{n}' if n else '')
                found[name] = (g, 'city-footprints')
    keep = {i: v for i, v in found.items() if v[0].distance(line) <= near and inland(v[0].centroid)}
    for i, w in WAYS.items():
        if w.get('tags', {}).get('building') and len(w['nodes']) > 3:
            g = Polygon(way(i)).buffer(0)
            if g.area >= 12 and g.distance(line) <= near and inland(g.centroid) and sum(g.intersection(v[0]).area for v in keep.values()) < 0.3 * g.area:
                keep[f'osm-{i}'] = (g, 'osm')
    return keep


def levels(height):
    """One to four roof levels from the heights of a building's square metres: no more than it takes
    to bring most of them within a metre and a quarter."""
    for k in range(1, 5):
        middle = np.quantile(height, (np.arange(k) + 0.5) / k)
        for _ in range(20):
            who = np.abs(height[:, None] - middle).argmin(axis=1)
            middle = np.array([np.median(height[who == n]) if (who == n).any() else middle[n] for n in range(k)])
        if np.median(np.abs(height - middle[who])) < 0.6 and np.mean(np.abs(height - middle[who]) < 1.25) > 0.8:
            break
    return who, middle


def block(name, outline, source):
    """A building as a few plain blocks: rings with a top, over the ground beside it."""
    from shapely import contains_xy
    from shapely.geometry import box
    from shapely.ops import unary_union

    x0, z0, x1, z1 = outline.bounds
    a = load(math.floor(x0 - 10), math.floor(z0 - 10), math.ceil(x1 + 10), math.ceil(z1 + 10))
    if len(a['x']) < 200:
        return None
    beside = outline.buffer(9).difference(outline.buffer(1.5))
    bare = np.isin(a['c'], (2, 20))
    bare[bare] = contains_xy(beside, a['x'][bare], a['z'][bare])
    inside = contains_xy(outline.buffer(-0.4), a['x'], a['z']) & (a['c'] != 7)
    if bare.sum() < 20 or inside.sum() < 60:
        return None
    ground = float(np.median(a['y'][bare]))
    roof = inside & (a['c'] == 6) if (inside & (a['c'] == 6)).sum() > 0.3 * inside.sum() else inside & (a['y'] > ground + 2)
    if roof.sum() < 40:
        return None
    i, j = np.floor(a['x'][roof] - x0).astype(int), np.floor(a['z'][roof] - z0).astype(int)
    cell = j * 10000 + i
    order = np.lexsort((a['y'][roof], cell))
    cell, y = cell[order], a['y'][roof][order]
    first = np.flatnonzero(np.r_[True, np.diff(cell) > 0])
    many = np.diff(np.r_[first, len(cell)])
    height = y[first + (many * 0.7).astype(int)] - ground
    cells = np.column_stack([cell[first] % 10000, cell[first] // 10000])
    who, middle = levels(height)
    grid = np.full((int(z1 - z0) + 3, int(x1 - x0) + 3), -1)
    grid[cells[:, 1] + 1, cells[:, 0] + 1] = who
    parts = []
    for n in np.argsort(middle):
        jj, ii = np.nonzero(grid == n)
        joined = unary_union([box(x0 + u - 1, z0 + v - 1, x0 + u, z0 + v) for u, v in zip(ii, jj)]).buffer(0.8).buffer(-1.6).buffer(0.8)
        for g in getattr(joined, 'geoms', [joined]):
            if g.area >= 25 and len(middle) > 1:
                g = g.intersection(outline).simplify(0.9)
                g = max(getattr(g, 'geoms', [g]), key=lambda q: q.area)
                if g.geom_type == 'Polygon' and g.area >= 20:
                    parts.append((float(middle[n]), g))
    if len(middle) == 1 or not parts:
        parts = [(float(np.median(height)), outline.simplify(0.4))]
    else:
        parts = [(parts[0][0], outline.simplify(0.4))] + [p for p in parts if p[0] > parts[0][0] + 1.0]
    tallest = max(h for h, _ in parts)
    color = roof_color(outline)
    record = {
        'id': name, 'ground_navd88': r2(ground), 'height': round(tallest, 1), 'color': color,
        'blocks': [{'ring': C.lonlat(np.array(g.exterior.coords)[:-1]), 'top': round(h, 1), 'color': roof_color(alone(g, h, parts)) or color} for h, g in parts],
        'outline': source,
    }
    return told(record, LIDAR, 'measured')


def alone(shape, height, parts):
    """What shows of one level of a building from above: without the higher ones on it."""
    from shapely.ops import unary_union

    left = shape.difference(unary_union([g for h, g in parts if h > height + 0.5]))
    return left if left.area > 6 else shape


def roof_color(outline):
    """The middle colour of the roof in the photograph, half a metre in from its edge."""
    from shapely import contains_xy

    x0, z0, x1, z1 = (int(v) for v in np.round(outline.bounds))
    image = photograph(x0, z0, x1 + 1, z1 + 1)[::4, ::4]
    gx, gz = np.meshgrid(x0 + (np.arange(image.shape[1]) * 4 + 2) / A.PX, z0 + (np.arange(image.shape[0]) * 4 + 2) / A.PX)
    ok = contains_xy(outline.buffer(-0.5), gx, gz) & (image.sum(axis=2) > 0)
    if ok.sum() < 20:
        return None
    lit = image[ok].astype(float)
    bright = lit.sum(axis=1)
    lit = lit[bright >= np.median(bright) * 0.8]
    return '#%02x%02x%02x' % tuple(int(v) for v in np.median(lit, axis=0))


ONE_BUILDING = {'city-697444': ('city-697443', [(-641, -1833, -634, -1820), (-617.6, -1833, -615.9, -1817.5), (-632.5, -1849, -624, -1838.8)])}


def massing():
    from shapely.geometry import LineString, Polygon, box
    from shapely.ops import unary_union

    north, south = Track(chain(NORTHBOUND)), Track(chain(SOUTHBOUND))
    line = LineString(north.p[::8]).union(LineString(south.p[::8]))

    def inland(p):
        d = south.of(np.array([p.x]), np.array([p.y]), 400)[1][0]
        return np.isfinite(d) and d > 0

    found, missed = [], []
    known = outlines(line, 150, inland)
    # Two outlines on the map that are one building on the photograph, joined on both sides of a light well.
    for name, (other, between) in ONE_BUILDING.items():
        if name in known and other in known:
            whole = unary_union([known[name][0], known.pop(other)[0]] + [box(*b) for b in between]).buffer(0.3, join_style='mitre').buffer(-0.3, join_style='mitre')
            known[name] = (Polygon(whole.exterior), known[name][1])
    for name, (outline, source) in sorted(known.items()):
        b = block(name, outline, source)
        (found if b else missed).append(b or name)
    return found, missed


# ---------------------------------------------------------------- lamps


def city_points(name, field):
    """A City point layer in scene metres: x, z, the City's id, what it says."""
    out = []
    for f in json.loads((L.CACHE / f'{name}.geojson').read_text())['features']:
        x, z = L.scene(*f['geometry']['coordinates'][:2])
        out.append((float(x), float(z), f['properties']['OBJECTID'], f['properties'].get(field)))
    return out


def upright(a, base, x, z, reach):
    """The slender upright thing nearest a place: a lamp post, not a trunk with a crown on it.
    Returns its x, z and top over the ground, or None."""
    h = a['y'] - base
    near = (np.hypot(a['x'] - x, a['z'] - z) < reach + 0.5) & (h > 1.5) & (h < 16)
    cells = {}
    for px, pz, y in zip(a['x'][near], a['z'][near], h[near]):
        cells.setdefault((math.floor(px / 0.4), math.floor(pz / 0.4)), set()).add(int(y / 0.5))
    best = None
    for (i, j), seen in cells.items():
        if len(seen) < 6:
            continue
        away = np.hypot(a['x'] - (i + 0.5) * 0.4, a['z'] - (j + 0.5) * 0.4)
        shaft = (away < 0.45) & (h > 1.5) & (h < 16)
        px, pz = float(np.median(a['x'][shaft])), float(np.median(a['z'][shaft]))
        away = np.hypot(a['x'] - px, a['z'] - pz)
        top = float(np.percentile(h[(away < 0.7) & (h > 1.5) & (h < 16)], 98))
        body = (h > 2) & (h < top - 1.8)
        inside = (body & (away < 0.45)).sum()
        alone = inside / max(1, (body & (away < 1.8)).sum())
        filled = len(set((h[body & (away < 0.45)] / 0.5).astype(int))) / max(1, (top - 3.8) / 0.5)
        far = math.hypot(px - x, pz - z)
        if top < 5 or far > reach or alone < 0.5 or filled < 0.55:
            continue
        score = filled + alone - 0.12 * far
        if best is None or score > best[0]:
            best = (score, px, pz, top)
    return best[1:] if best else None


# Lamps the lidar does not show at the City's place for them, with where the photograph has the foot of the post; and those of
# which it has neither post nor shadow, in the middle of a road or on the open brick of the parking court. The City's place
# stands for the rest, under trees.
LAMPS_SEEN = {21777: (-130.8, -2155.4), 22093: (-172, -2134.6), 22221: (-196, -2035.5), 22382: (-230.6, -1994.5), 22587: (-264.3, -1958.4), 23121: (-374.5, -1850.6), 24090: (-602.4, -1773.6), 24396: (-709, -1722.9), 24404: (-711.2, -1685.8), 24495: (-745.2, -1699.9)}
LAMPS_GONE = {21934, 22010, 22066, 22088, 22878, 24080, 24155, 24219, 24239}


def lamp(head, poles):
    """A street lamp. The City's record says that there is one and of what kind, but can lie several
    metres off, so its post is the slender upright the lidar shows nearest the utility's record of a
    pole or of the lamp, and its head is the far end of what stands out from the top of that post."""
    hx, hz, number, what = head
    a = load(hx - 14, hz - 14, hx + 14, hz + 14)
    if not len(a['x']):
        return None
    ok = a['c'] != 7
    a = {k: v[ok] for k, v in a.items()}
    low = np.isin(a['c'], (2, 17, 20))
    base = float(np.median(a['y'][low])) if low.sum() > 20 else float(np.percentile(a['y'], 10))
    known = min(poles, key=lambda p: math.hypot(p[0] - hx, p[1] - hz))
    known = known if math.hypot(known[0] - hx, known[1] - hz) < 8 else None
    record = {'id': f'city-light-{number}', 'light': (what or '').split(',')[0].strip()}
    if known:
        record['pole'] = known[3].split(',')[0].split('(')[0].strip()
        record['pole_id'] = f'city-pole-{known[2]}'
    post = (upright(a, base, *known[:2], 2.5) if known else None) or upright(a, base, hx, hz, 8.5)
    if not post and number in LAMPS_SEEN:
        x, z = LAMPS_SEEN[number]
        record |= {'at': C.lonlat([(x, z)])[0], 'base_navd88': r2(base), '_at': (x, z)}
        return told(record, AERIAL, 'measured')
    if not post:
        if number in LAMPS_GONE:
            return None
        x, z = known[:2] if known else (hx, hz)
        record |= {'at': C.lonlat([(x, z)])[0], 'base_navd88': r2(base), '_at': (x, z)}
        return told(record, 'city-lights', 'estimated')
    x, z, top = post
    # What stands out from the top of the post, reached from it without a gap.
    high = (a['y'] > base + top - 1.3) & (a['y'] < base + top + 1.2) & (np.hypot(a['x'] - x, a['z'] - z) < 5.5)
    p = np.column_stack([a['x'][high], a['z'][high]]) - (x, z)
    reached = np.hypot(*p.T) < 0.6
    for _ in range(12):
        if not reached.any() or reached.all():
            break
        more = cKDTree(p[reached]).query(p)[0] < 0.7
        if (more == reached).all():
            break
        reached = more
    far = np.hypot(*p.T)[reached]
    ground = low & (np.hypot(a['x'] - x, a['z'] - z) < 1.5)
    foot = float(np.median(a['y'][ground])) if ground.sum() > 5 else base
    record |= {'at': C.lonlat([(x, z)])[0], 'base_navd88': r2(foot), 'height': round(base + top - foot, 1), '_at': (x, z)}
    if len(far) > 5 and far.max() > 0.9:
        end = p[reached][far > far.max() - 0.7].mean(axis=0)
        record |= {'arm': r2(np.hypot(*end)), 'arm_bearing': round(math.degrees(math.atan2(end[0], -end[1])) % 360), 'head': C.lonlat([(x + end[0], z + end[1])])[0]}
    return told(record, LIDAR, 'measured')


# ---------------------------------------------------------------- trees


def crown(x, z, reach=3.0):
    """The tree at a place: its trunk's place, height, crown and base from the lidar, or None."""
    a = load(x - 12, z - 12, x + 12, z + 12)
    if not len(a['x']):
        return None
    low = np.isin(a['c'], (2, 20))
    if low.sum() < 30:
        return None
    ground = float(np.median(a['y'][low & (np.hypot(a['x'] - x, a['z'] - z) < 8)])) if (low & (np.hypot(a['x'] - x, a['z'] - z) < 8)).sum() > 10 else float(np.median(a['y'][low]))
    leaf = np.isin(a['c'], (1, 3, 4, 5)) & (a['y'] > ground + 1.8) & (a['y'] < ground + 30)
    near = leaf & (np.hypot(a['x'] - x, a['z'] - z) < reach)
    if near.sum() < 15:
        return None
    h = a['y'] - ground
    tall = near & (h > np.percentile(h[near], 85))
    cx, cz = float(np.mean(a['x'][tall])), float(np.mean(a['z'][tall]))
    away = np.hypot(a['x'] - cx, a['z'] - cz)
    if (leaf & (away < 2.5)).sum() < 10:
        return None
    top = float(np.percentile(h[leaf & (away < 2.5)], 99.5))
    # The crown ends where the canopy's height falls to a third of the tree or a neighbour begins to rise.
    ring = [np.percentile(h[leaf & (away >= r) & (away < r + 0.5)], 90) if (leaf & (away >= r) & (away < r + 0.5)).sum() > 6 else 0 for r in np.arange(0, 10, 0.5)]
    radius = 0.5
    for k in range(1, len(ring)):
        filled = (leaf & (away >= k * 0.5) & (away < k * 0.5 + 0.5)).sum() / (math.pi * (k + 0.5) * 0.5)
        if ring[k] < top * 0.35 or filled < 6 or (k > 5 and ring[k] > ring[k - 1] + 0.6):
            break
        radius = (k + 1) * 0.5
    if (leaf & (away < radius)).sum() < 10:
        return None
    base = float(np.percentile(h[leaf & (away < radius)], 4))
    return {'x': cx, 'z': cz, 'height': round(top, 1), 'radius': radius, 'base': round(min(base, top * 0.8), 1), 'ground': r2(ground)}


# ---------------------------------------------------------------- the boulevard


def runs(start, stop, openings):
    """The parts of a stretch that lie between its openings."""
    out, at = [], start
    for a, b in sorted(openings):
        if a > at:
            out.append((at, a))
        at = max(at, b)
    return out + ([(at, stop)] if at < stop else [])


class Carriageway:
    """One direction of Bayshore: its surface, its two kerbs and its paint."""

    def __init__(self, name):
        self.name, self.read = name, BAYSHORE[name]
        self.track = Track(chain(self.read['ways']))
        if abs(self.track.whole - self.read['whole']) > 0.5:
            raise SystemExit(f'Bayshore {name}: the map has changed. Read the tables again.')
        self.points = returns(self.track, 14)
        self.surface = Surface(self.track, self.points, half=1.2)
        self.section = Section(self.track, self.points, self.surface, 14)
        self.sides = {side: Side(self.section, self.surface, k, {'kerb': self.read[side], 'reach': 0.6}) for side, k in (('left', -1), ('right', 1))}

    def d(self, side, s):
        return np.interp(s, self.surface.s, self.sides[side].kerb)

    def level(self, side, s):
        return self.surface(s) + np.interp(s, self.surface.s, self.sides[side].gutter)

    def record(self):
        read, track = self.read, self.track
        at = np.arange(0, track.stop, 5.0)
        rows = []
        for s in at:
            left, right = float(self.d('left', s)), float(self.d('right', s))
            k = int(np.clip(round(s), 0, len(self.surface.s) - 1))
            rows.append(told({
                's': r2(s), 'at': point(track, s), 'bearing': track.bearing(s), 'height_navd88': r2(self.surface(s)),
                'left': point(track, s, left), 'right': point(track, s, right), 'offsets': [r2(left), r2(right)],
                'gutters_navd88': [r2(self.level('left', s)), r2(self.level('right', s))],
                'open': [any(a <= s <= b for a, b in read[f'{side}_open']) for side in ('left', 'right')],
            }, LIDAR, 'measured' if self.surface.seen[k] else 'estimated'))
        return {'id': f'bayshore-{self.name}', 'ways': read['ways'], 'oneway': 'toward downtown' if self.name == 'north' else 'toward the south-west', 'lanes': 2, 'lane_width': 3.3, 'surface': 'concrete', 'stations': rows}

    def kerbs(self):
        out = []
        for side in ('left', 'right'):
            seen = self.sides[side]
            for a, b in runs(self.read[side][0][0], min(self.read[side][-1][0], self.track.stop), self.read[f'{side}_open']):
                if b - a < 2:
                    continue
                s = np.unique(np.r_[np.arange(a, b, 4.0), b])
                part = (self.surface.s >= a) & (self.surface.s <= b)
                found = seen.stepped[part]
                rise = float(np.median(seen.rise[part][found])) if found.sum() > 3 else None
                record = {'id': key('kerb', self.track, a, float(self.d(side, a))), 'of': f'bayshore-{self.name}', 'side': side, 'line': run(self.track, s, self.d(side, s)), 'navd88': [r2(v) for v in self.level(side, s)], 'height': r2(rise) if rise else 0.15}
                out.append(told(record, LIDAR, 'measured' if found.mean() > 0.5 else 'estimated'))
        return out

    def paint(self):
        read, track, out = self.read, self.track, []
        for table, a, b, kind, style in read['lines']:
            out.append(stripe(track, read['tables'][table], a, min(b, track.stop - 1), kind, style))
        for s, a, b in read['stops']:
            out.append(told({'id': key('line', track, s, a), 'kind': 'stop', 'color': 'white', 'width': 0.6, 'line': run(track, np.array([s, s]), np.array([a, b]))}, AERIAL, 'measured'))
        for s, d, what in read['arrows']:
            out.append(told({'id': key('mark', track, s, d), 'kind': 'arrow', 'way': what, 'color': 'white', 'at': point(track, s, d), 'bearing': track.bearing(s), 'length': 2.4}, AERIAL, 'measured'))
        for s, d, what in read['words']:
            out.append(told({'id': key('mark', track, s, d), 'kind': 'word', 'text': what, 'color': 'white', 'at': point(track, s, d), 'bearing': track.bearing(s), 'length': 2.4}, AERIAL, 'measured'))
        return out

    def crossings(self):
        track = self.track
        return [told({'id': key('crossing', track, s, a), 'line': run(track, np.array([s, s]), np.array([a, b])), 'width': w, 'style': style}, AERIAL, 'measured') for s, a, b, w, style in self.read['crossings']]


# On the `north` track unless a row says otherwise. Pieces of the median, from the south-west.
MEDIAN = [('narrow', 0, 7.5), ('planted', 17, 31), ('path', 31, 33), ('planted', 33, 97), ('path', 97, 100.5), ('planted', 100.5, 138), ('concrete', 138, 143), ('narrow', 143, 186.5),
          ('planted', 197, 209), ('path', 209, 211.5), ('planted', 211.5, 366), ('path', 366, 368), ('planted', 368, 597), ('concrete', 597, 604), ('narrow', 604, 702.8), ('narrow', 717.3, 973.8),
          ('painted', 975, 1004.5), ('planted', 1005, 1018)]
# What grows or stands in it: kind, from, to, d of its middle.
PLANTING = [('bed', 19, 30.5, -5.1), ('bed', 34, 45, -5.1), ('bed', 51, 57, -5.1), ('hedge', 65, 96.3, -5.0), ('hedge', 101.6, 127, -5.0), ('bed', 127.5, 137.5, -5.9),
            ('bed', 199, 208.5, -5.3), ('bed', 212, 214, -5.3), ('bed', 230.5, 241, -5.4), ('hedge', 243, 283, -5.4), ('bed', 290.5, 296, -5.6),
            ('bed', 301, 307, -5.6), ('bed', 312, 317, -5.7), ('bed', 322.5, 328, -5.7), ('bed', 334, 343, -5.7), ('bed', 350, 357.5, -5.8), ('bed', 369, 390, -5.8),
            ('bed', 420, 424, -5.8), ('bed', 452, 459, -5.8), ('bed', 511, 523, -5.8), ('bed', 529, 531, -5.9), ('gravel', 531, 532.5, -5.9), ('bed', 532.5, 536, -5.9), ('gravel', 557, 561, -5.9), ('bed', 561, 595, -5.7)]
# The clipped hedges that run in waves: their crests and troughs.
WAVES = [[(214.6, -6.0), (216.5, -4.9), (218.8, -5.8), (221.0, -4.9), (222.5, -5.8)], [(429.8, -5.0), (431.5, -5.9), (434.0, -4.9), (436.0, -5.5)], [(440.3, -5.7), (442.3, -4.8), (444.6, -5.9), (447.0, -4.9)],
         [(468.3, -6.1), (470.2, -4.9), (471.8, -6.1), (473.4, -4.9), (474.8, -6.1), (476.3, -4.9), (477.5, -5.7)], [(483.2, -5.0), (485.0, -6.3), (487.0, -4.9), (488.5, -6.3), (490.1, -4.9), (492.1, -6.2)], [(498.0, -6.1), (499.5, -5.1), (501.0, -6.2), (502.6, -5.0), (504.2, -6.2), (505.0, -5.8)]]
# Trees in the median and two on the land side, by kind. The palms are of the Canary Island date type.
TREES = [('north', s, -5.3, 'date') for s in (48.5, 59.5)] + [('north', s, -5.4, 'date') for s in (226, 287.5, 298, 309.5, 319, 331)] + [('north', s, -5.7, 'date') for s in (393.5, 415.5, 427, 437.5, 449)]
TREES += [('north', s, -5.7, 'crape') for s in (242, 272, 346, 361, 464, 480, 494, 524.5)] + [('north', 508.5, -5.7, 'broadleaf')] + [('south', 22, 5.4, 'date'), ('south', 42.5, 6.3, 'date'), ('south', 49, 6.2, 'date')]
# The trees on the lawn between the road and the bay, which the search for crowns leaves alone because the bridges stand there too,
# and the palms on the land side that it can not tell from other trees. Each was seen on the photograph of 2022 and is kept only
# where the lidar of 2025 still finds it.
TREES += [('north', s, d, 'sabal') for s, d in ((1.5, 15.5), (80, 16), (84, 12), (86.5, 15.5), (93.5, 14.5), (204.5, 23), (212.5, 23.5), (219, 22), (248, 22), (251, 19.5), (347, 19.5), (352, 16), (356, 18), (353, 20),
                                                (16, -27.5), (12, -21.5), (121, -19.5), (138, -25), (144, -27), (148, -24), (234, -26.5), (247, -27), (252, -26), (257, -24.5), (268, -25), (273.5, -21), (282.5, -22.5), (285, -26),
                                                (375, -23), (377, -20), (463.5, -25), (466.5, -22), (475, -22), (479, -20), (633, -20), (638.5, -22), (655, -21), (659, -20), (747, -18), (757.5, -18),
                                                (823, -17.5), (830.5, -17.5), (838.5, -17.5), (846.5, -18), (854, -17.5), (861.5, -18), (878, -18.5), (882.5, -19.5), (938, -20), (943, -16), (948, -20), (984, 14), (993, 14))]
TREES += [('north', s, d, 'date') for s, d in ((273.5, 23), (309, -17), (321, -16.5), (360, -17.5), (378.5, 11.5), (382.5, 10.5), (571.5, 20.5), (571, 25), (675.5, -22.5), (681.5, -23.5), (815.5, -17.5), (893, -22.5))]
TREES += [('north', s, d, 'royal') for s, d in ((157, -25.5), (173, -25.5))]
TREES += [('north', s, d, 'crape') for s, d in ((20, 14), (27, 14.5), (36, 15), (286, 25), (655.5, 7), (682, 9), (698.5, 8), (726, 8), (803, 7.5), (812.5, 7), (825.5, 7.5), (845.5, 7), (855, 6.5), (867.5, 6.5))]
TREES += [('north', s, d, 'broadleaf') for s, d in ((177.5, 16), (193, 17.5), (215.5, 14.5), (232, 23), (260.5, 22), (333, 18.5), (596, 27))] + [('north', s, d, 'oak') for s, d in ((953, 17), (963, 14))]
# How wide the head of a palm grows at the most, by kind.
PALMS = {'sabal': 2.6, 'date': 4.0, 'royal': 3.5}
# The white frames beside the flyovers' columns, by s and d of the middle, length and width.
FRAMES = [(398.5, -5.6, 3.2, 1.7), (411.6, -5.7, 2.6, 1.7), (539, -5.1, 2.4, 1.0), (554, -5.1, 3.0, 1.2)]
# Raised islands on the land side, in (s, d) of the `south` track.
ISLANDS = {
    'driveway splitter': ('concrete', [(61.6, 6.4), (62.3, 5.8), (64.8, 5.8), (65.3, 6.3), (64.5, 7.0), (62.2, 7.1)]),
    'West Verne Street': ('concrete', [(309.8, 4.6), (310.6, 4.1), (316.8, 4.1), (317.9, 4.9), (317.6, 6.0), (316.4, 7.6), (314.9, 10.5), (314.0, 14.0), (310.4, 14.0), (310.2, 9.0), (309.8, 6.0)]),
    'West Bay Street gore': ('planted', [(606.4, 6.3), (606.9, 5.3), (608.2, 5.0), (610.3, 5.0), (610.9, 8.7), (607.6, 7.9)]),
    'West Bay Street': ('planted', [(621.2, 5.2), (632.2, 5.0), (633.0, 5.8), (632.8, 9.0), (633.0, 11.0), (632.0, 13.0), (629.0, 13.2), (621.5, 11.3)]),
    'West Swann Avenue': ('concrete', [(827.0, 4.7), (828.2, 4.3), (832.2, 4.4), (833.0, 4.9), (831.6, 7.5), (830.8, 10.0), (830.8, 14.0), (832.2, 18.0), (830.0, 18.0), (827.8, 15.0), (826.6, 12.4), (825.6, 9.0), (825.9, 6.8)]),
}
# White chevrons on the brick fork and by the west ramp: track, then the corners of each.
CHEVRONS = [('south', p) for p in ([(593.6, 4.6), (591.7, 5.4), (592.6, 6.3)], [(599.2, 4.6), (596.6, 6.0), (598.0, 7.2)], [(603.5, 4.6), (601.2, 6.5), (603.3, 8.8)], [(606.5, 4.9), (604.8, 6.3), (607.1, 9.9)], [(608.8, 8.4), (610.4, 10.7)])]
CHEVRONS += [('north', p) for p in ([(224.4, 5.1), (223.6, 5.7), (224.1, 6.1)], [(229.8, 5.1), (228.7, 5.9), (229.4, 6.4)], [(234.9, 5.1), (233.7, 6.1), (234.6, 7.0)], [(240.1, 5.1), (238.7, 6.3), (239.8, 7.4)], [(156.9, 6.3), (158.0, 5.4)], [(162.4, 6.9), (164.4, 5.4)], [(168.2, 7.0), (170.1, 5.4)], [(174.8, 7.4), (176.6, 5.9)])]
EDGES = [('south', [(581.5, 4.6), (596.5, 7.0), (611.5, 11.0)])]
# The streets and drives that meet the boulevard on its land side: name, from, to, surface, crossing.
STREETS = [
    ('West Platt Street', 0, 13, 'asphalt', None), ('drive', 57, 70, 'brick', None), ('drive', 112, 118, 'concrete', None), ('West Beach Place', 227, 236, 'brick', [(227, 6.6), (236, 6.6), 2.4, 'ladder']),
    ('West Verne Street', 304, 326, 'asphalt', [(304.5, 6.4), (310, 7.4), 2.3, 'ladder']), ('drive', 346, 353, 'concrete', None), ('drive', 397, 404, 'concrete', None), ('West Bay Street', 575, 611, 'brick', None),
    ('service drive', 633, 641, 'brick', None), ('West Swann Avenue', 820, 837, 'asphalt', [(820.5, 13.4), (836.7, 13.4), 2.5, 'ladder']), ('South Magnolia Avenue and West Horatio Street', 991, 1010, 'concrete', None),
]
# The signal at Platt Street: the foot of its mast and the end of its arm, on the `south` track.
MASTS = [('south', (13.6, 7.9), (11.2, -6.3))]
# The posts with a sign and a flashing light at the crossing by the pedestrian paths, in scene metres.
BEACONS = [(-830.5, -1611.1), (-822.1, -1603.3), (-816.6, -1593.0)]


# ---------------------------------------------------------------- the bridges: what was read
#
# `whole` is the length of the track when the readings were made. `deck` is where the structure
# starts and ends. A side has its kerb, its barrier as runs (from the first reading to the last) and
# its walks. A joint is read at the left and at the right edge, since several run aslant; the piers
# stand under the joints. `caps` are the joints whose pier cap shows beside the deck.

BRIDGES = [
    {
        'id': 'bridge-south', 'name': 'Davis Islands Bridge from South Hyde Park Avenue', 'kind': 'bridge', 'oneway': 'to-island', 'city': 105605, 'crosses': 'Bayshore Boulevard and the bay',
        'track': [1029096353, 1029096352, 10980393, 29024668, 147293746, 106945323, 83743889], 'ways': [10980393, 29024668, 147293746, 106945323], 'whole': 573.70, 'reach': (20, 573), 'deck': (85.8, 490.9), 'water': [(155, 488)], 'channel': (311.6, 332.4, 'The middle span of the water. Which span the city code means is not known.'), 'depth': (1.45, LIDAR, 'measured', 'From the road at the kerb down to the tops of the pier caps, which show at several piers.'), 'supports': [(85, 150, 'cap'), (150, 492, 'piles')], 'slabs': (78.6, 498.5), 'lanes': 2,
        'left': {'kerb': [(20, -8.0), (33, -6.5), (38, -4.3), (45, -4.0), (66, -5.0), (80, -5.0), (92, -4.5), (105, -3.7), (117, -3.4), (145, -3.4), (190, -3.6), (228, -3.8), (250, -4.0), (265, -4.8), (275, -5.2), (380, -5.3), (390, -5.9), (400, -7.0), (412, -8.5), (413.6, -3.2), (440, -3.4), (470, -3.5), (490, -3.6), (506, -3.8), (527, -3.6), (550, -4.0), (573, -4.2)],
                 'walls': [[(66, -5.5), (80, -5.6), (92, -5.0), (105, -4.2), (117, -3.9), (145, -4.0), (165, -4.1), (190, -4.2), (228, -4.4), (250, -4.5), (265, -5.3), (275, -5.8), (290, -5.9), (380, -5.9), (390, -6.6), (400, -7.7), (412, -9.4)], [(413.6, -3.8), (440, -4.1), (470, -4.1), (490, -4.2), (498, -4.1)]]},
        'right': {'photo': {'kerb': [(17, 4.0), (45, 4.0), (46.2, 7.8), (50, 7.5), (58, 7.2), (66, 6.6), (69, 6.3)]}, 'kerb': [(20, 4.0), (45, 4.0), (46.2, 8.9), (50, 7.8), (60, 7.2), (75, 6.8), (84, 6.7), (95, 5.3), (108, 4.6), (120, 4.5), (145, 4.5), (186, 4.2), (228.6, 4.0), (231, 9.6), (240, 8.8), (250, 7.6), (260, 6.6), (275, 6.2), (340, 6.2), (380, 6.1), (391, 5.8), (415, 4.9), (440, 4.2), (455, 4.0), (490, 4.1), (505, 4.0), (520, 3.8), (540, 3.8), (573, 4.0)],
                  'walls': [[(48, 8.4), (60, 7.6), (75, 7.2), (85, 7.1), (95, 5.8), (108, 5.2), (120, 5.1), (145, 5.1), (165, 4.9), (186, 4.9), (210, 4.7), (228.6, 4.7)], [(231, 10.3), (240, 9.4), (250, 8.2), (260, 7.3), (265, 7.0), (275, 6.8), (340, 6.8), (380, 6.7), (391, 6.4), (415, 5.5), (440, 4.9), (455, 4.6), (472, 4.7), (490, 4.8), (505, 4.5), (520, 4.3)]]},
        'joints': [(87.4, 84.2), (103.3, 99.8), (117.7, 116.3), (130.6, 129.1), (145.6, 143.0), (164.7, 164.7), (186.2, 186.2), (207.5, 207.5), (226.7, 229.5), (248.6, 249.8), (269.8, 270.2), (290.8, 290.8), (311.6, 311.6), (332.4, 332.4), (353.2, 353.0), (374.0, 374.0), (394.3, 394.7), (414.7, 414.7), (433.7, 433.8), (452.0, 452.6), (470.7, 472.2), (489.8, 492.0)],
        'caps': [117.0, 129.9, 144.3, 164.7, 186.2, 207.5, 228.1, 249.2, 270.0, 290.8, 311.6, 332.4, 353.1, 374.0, 394.5, 433.7, 452.3, 471.4],
        'lines': [('lane', [(30, -0.5), (45, -0.2), (75, -0.9), (103, 0.0), (130, 0.6), (165, 0.4), (200, 0.1), (228, 0.2), (250, -0.1), (263, -0.8), (275, -1.1), (290, -0.7), (300, -0.4), (325, 0.0), (340, 0.3), (350, 0.7), (365, 0.8), (375, 1.0), (400, 0.8), (412, 0.6), (420, 0.3), (433, 0.1), (445, -0.1), (500, 0.0), (530, -0.1), (542, -0.2), (555, -0.6), (570, -0.5)], 44, 500, 'lane', 'dash', False),
                  ('lane', [(500, 0.0), (530, -0.1), (542, -0.2), (555, -0.6), (570, -0.5)], 527, 570, 'lane', 'dash', False), ('merge', [(238.5, 4.4), (250, 3.4), (262, 2.7), (270, 2.3), (281, 2.3)], 238.5, 281, 'lane', 'solid', False),
                  ('exit', [(381, -1.9), (394, -2.2), (400, -2.7), (406, -3.6)], 381, 406, 'gore', 'solid', False), ('exit', [(381, -2.1), (396, -2.4), (409, -2.4)], 394, 409, 'gore', 'solid', False),
                  ('edge', [(527, -3.4), (545, -3.5), (560, -3.8), (573, -3.9)], 527, 573, 'edge', 'solid', True)],
        'signs': [{'s': 107.9, 'kind': 'sign gantry', 'from': -4.4, 'to': 5.3}, {'s': 414.4, 'kind': 'sign mast', 'from': 0.9, 'to': -7.0}],
        'cushions': [(408.7, 412.6, -3.6)], 'island': [(229.6, 4.4), (238.0, 3.8), (238.6, 4.3), (238.0, 4.9), (229.8, 6.6)],
    },
    {
        'id': 'bridge-south-ramp-bayshore', 'name': 'On ramp from Bayshore Boulevard', 'kind': 'ramp', 'oneway': 'to-island', 'city': 105625, 'joins': 'bridge-south', 'crosses': 'the bay',
        'track': [23982372, 10980390], 'ways': [23982372, 10980390], 'whole': 303.15, 'reach': (0, 262), 'deck': (117.6, 261.6), 'water': [(134, 261)], 'depth': (1.45, LIDAR, 'measured', 'From the road at the kerb down to the tops of the pier caps, which show at several piers.'), 'supports': [(117, 262, 'piles')], 'slabs': (110, 261.6), 'lanes': 1,
        'left': {'kerb': [(20, -2.6), (45, -2.6), (75, -2.4), (100, -2.4), (112, -2.6), (140, -2.7), (200, -2.5), (262, -2.4)], 'walls': [[(112, -3.1), (140, -3.3), (180, -3.2), (225, -3.0), (261.5, -2.8)]]},
        'right': {'kerb': [(0, 2.7), (45, 2.6), (75, 2.5), (100, 2.5), (106, 2.5), (140, 2.5), (180, 2.6), (225, 2.8), (262, 2.9)], 'walls': [[(106, 3.1), (120, 3.4), (140, 3.2), (180, 3.3), (225, 3.5), (262, 3.7)]]},
        'joints': [(119.7, 115.5), (143.3, 139.0), (163.3, 163.3), (183.2, 183.2), (202.8, 202.8), (222.3, 222.3), (242.0, 242.0), (261.7, 261.5)], 'caps': [141.2, 163.3, 183.2, 202.8, 222.3, 242.0, 261.6],
        'lines': [], 'signs': [], 'cushions': [], 'crossings': [(81.3, -2.5, 2.5, 3.0, 'ladder')],
    },
    {
        'id': 'bridge-south-ramp-hospital', 'name': 'Off ramp to the hospital', 'kind': 'ramp', 'oneway': 'to-island', 'city': 105626, 'joins': 'bridge-south', 'crosses': 'the bay and Davis Boulevard',
        'track': [83747956, 29048542, 27608223], 'ways': [83747956, 29048542, 27608223], 'whole': 236.24, 'reach': (34, 236), 'deck': (34.4, 172.7), 'water': [(35, 107)], 'depth': (1.45, 'default', 'estimated', 'As the main bridge, which was built with it. Nothing of its underside shows.'), 'supports': [(34, 107, 'piles'), (107, 175, 'cap')], 'slabs': (34.4, 181.8), 'lanes': 1,
        'left': {'kerb': [(34, -3.3), (50, -2.9), (60, -2.6), (75, -2.2), (100, -1.8), (125, -1.8), (150, -1.9), (170, -2.0), (195, -2.0), (215, -1.8), (225, -2.3), (236, -3.0)], 'walls': [[(34, -3.8), (50, -3.5), (60, -3.2), (75, -2.8), (100, -2.4), (125, -2.4), (150, -2.4), (170, -2.6), (195, -2.6), (215, -2.3), (225, -2.8), (235, -3.6)]]},
        'right': {'kerb': [(34, 2.2), (50, 2.3), (60, 2.5), (80, 3.1), (100, 3.4), (150, 3.4), (180, 3.4), (200, 3.3), (212, 2.9), (225, 3.0), (236, 5.6)], 'walls': [[(34, 2.8), (50, 2.9), (60, 3.1), (80, 3.7), (100, 4.0), (150, 4.0), (180, 3.8), (200, 3.8), (212, 3.4), (225, 3.4), (235, 5.7)]]},
        'joints': [(34.8, 34.0), (57.8, 56.8), (80.9, 80.0), (104.2, 103.8), (123.7, 126.4), (147.0, 150.3), (171.0, 174.3)], 'caps': [57.3, 80.4, 104.0],
        'lines': [], 'signs': [], 'cushions': [],
    },
    {
        'id': 'bridge-north', 'name': 'Davis Islands Bridge to South Plant Avenue', 'kind': 'bridge', 'oneway': 'to-mainland', 'city': 105606, 'crosses': 'the bay and Bayshore Boulevard',
        'track': [545294721, 23981484, 27495536, 545294713, 112979281], 'ways': [23981484, 27495536, 545294713], 'whole': 423.09, 'reach': (0, 420), 'deck': (186.1, 379.9), 'water': [(188, 239)], 'channel': (202.3, 214.1, 'The widest span of the old piers: 11.8 m from pier to pier, which fits the 34.7 ft of clear width in the City layer.'), 'depth': (1.45, LIDAR, 'measured', 'From the road at the kerb down to the tops of the pier caps, which show at several piers.'), 'depths': [(186.1, 230.0, 0.95), (230.0, 379.9, 1.45)], 'supports': [(186, 231, 'wall'), (231, 381, 'cap')], 'slabs': (180.5, 387.5), 'lanes': 2,
        'left': {'kerb': [(0, -5.2), (10, -4.3), (28, -4.1), (45, -4.7), (60, -5.5), (66, -6.3), (75, -7.5), (85, -8.1), (120, -8.0), (165, -7.8), (178, -7.2), (183, -6.6), (190, -5.4), (194.5, -4.0), (215, -3.8), (257, -3.8), (290, -4.0), (310, -4.3), (340, -4.4), (385, -4.3), (400, -4.2), (420, -4.2)],
                 'walls': [[(194.5, -4.7), (215, -4.6), (240, -4.3), (257, -4.4), (290, -4.6), (310, -4.9), (340, -5.1), (360, -5.0), (387, -4.8)]], 'rails': [[(68, -10.6), (85, -10.6), (120, -10.5), (150, -10.4), (165, -10.1), (178, -9.6), (183, -9.1), (188, -8.1), (194.4, -7.1)]], 'walks': [(68, 194.4)]},
        'right': {'kerb': [(0, 5.0), (15, 5.2), (45, 4.8), (60, 4.1), (64.5, 4.2), (66, 8.3), (70, 7.3), (78, 6.3), (90, 5.8), (130, 6.0), (165, 6.4), (178, 7.0), (184, 7.8), (193, 9.6), (194.5, 3.2), (240, 3.5), (260, 3.7), (280, 3.7), (300, 3.6), (320, 3.1), (340, 2.9), (360, 2.8), (385, 3.0), (420, 3.4)],
                  'walls': [[(194.5, 3.7), (240, 4.1), (260, 4.3), (280, 4.3), (300, 4.2), (320, 3.7), (340, 3.5), (360, 3.4), (387, 3.6)]], 'walks': [(78, 193)]},
        'joints': [(186.1, 186.1), (194.4, 194.4), (202.3, 202.3), (214.0, 214.0), (221.7, 222.3), (230.0, 230.0), (249.0, 248.4), (266.2, 265.0), (288.4, 287.3), (304.7, 304.0), (323.3, 320.3), (342.2, 341.3), (361.0, 361.6), (380.5, 379.2)], 'caps': [194.4, 202.3, 214.0, 222.0, 230.0, 304.4, 321.8, 341.8, 361.3],
        'lines': [('lane', [(6, -0.4), (20, 0.7), (31, 0.5), (44, 0.0), (55, -0.6), (67, -1.9), (79, -3.0), (92, -3.5), (104, -3.5), (166, -3.6), (180, -3.0)], 6, 92, 'lane', 'dash', False), ('lane', [(92, -3.5), (104, -3.5), (166, -3.6), (180, -3.0)], 92, 181, 'lane', 'dash', False),
                  ('exit', [(64.6, 4.6), (69, 3.2), (80, 2.0), (87.4, 1.3)], 65, 87.4, 'lane', 'solid', False), ('exit', [(87.4, 1.2), (92, 1.0), (130, 1.0), (155, 0.9)], 89, 153.5, 'lane', 'dash', False), ('exit', [(161.5, 0.9), (180, 1.0)], 161.5, 180, 'gore', 'solid', False),
                  ('gore', [(173, 0.95), (180, 1.95)], 173, 180, 'gore', 'solid', False), ('lane', [(190, -1.1), (240, 0.1), (252, 0.0), (300, -0.3), (325, -0.7), (350, -0.8), (373, -0.5), (386, -0.5)], 189, 392, 'lane', 'dash', False)],
        'signs': [{'s': 186.0, 'kind': 'sign gantry', 'from': -7.9, 'to': 10.5}], 'cushions': [(188.5, 193.0, 3.5)],
    },
    {
        'id': 'bridge-north-ramp-bayshore', 'name': 'Off ramp to Bayshore Boulevard', 'kind': 'ramp', 'oneway': 'to-mainland', 'joins': 'bridge-north', 'crosses': 'the bay',
        'track': [27495536, 27495523, 27495518], 'ways': [27495536, 27495523, 27495518], 'whole': 133.63, 'reach': (17, 133), 'deck': (17, 97), 'water': [(17, 82)], 'depth': (0.9, LIDAR, 'measured', 'From the road at the kerb down to the tops of the piers, which show at three of them.'), 'supports': [(17, 98, 'wall')], 'slabs': (17, 104), 'lanes': 1,
        'left': {'kerb': [(17, -2.6), (40, -2.4), (58, -1.8), (66, -1.8), (73, -2.0), (81, -2.1), (89, -2.6), (95, -2.6), (106, -3.7), (112, -3.3), (117, -3.2), (121, -3.7), (123, -5.2)], 'photo': {'kerb': [(93, -3.3), (96, -4.2), (99, -4.2), (106, -3.8), (112, -3.3), (117, -3.2), (121, -3.7), (122.5, -5.2), (125, -6.8), (133, -7)]}, 'walls': [[(58, -2.1), (66, -2.1), (73, -2.3), (81, -2.4), (89, -2.9), (95, -2.9)]]},
        'right': {'kerb': [(17, 2.2), (40, 2.2), (60, 1.9), (80, 1.7), (100, 1.7), (115, 1.8), (119, 1.55), (123, 1.25), (125.7, 1.4), (128.4, 2.5), (130.7, 5.5), (133, 8.5)], 'photo': {'kerb': [(112, 1.9), (115, 1.8), (119, 1.55), (123, 1.25), (125.7, 1.4), (128.4, 2.5), (130.7, 5.5), (133, 8.5)], 'edge': [(112, 5.0), (113, 5.0), (118, 5.3), (122, 5.9), (126, 6.8), (129.5, 8.4), (132.6, 11.4)]}, 'walls': [[(20, 5.0), (40, 4.8), (60, 4.7), (80, 4.5), (97, 4.3)]], 'rails': [[(100, 4.3), (107.5, 4.3), (113, 4.5), (118, 5.0), (122, 5.7), (126, 6.6), (129.5, 8.2), (132.6, 11.3)]], 'walks': [(17, 133)]},
        'joints': [(24.8, 24.8), (37.0, 37.0), (45.0, 45.0), (53.0, 53.0), (72.0, 72.0), (88.0, 88.0)], 'caps': [24.8, 37.0, 45.0, 53.0], 'lines': [], 'signs': [], 'cushions': [], 'crossings': [(112.8, -3.1, 1.6, 3.3, 'ladder')],
    },
    {
        'id': 'bridge-davis-canal', 'name': 'West Davis Boulevard bridge', 'kind': 'bridge', 'oneway': None, 'city': 105608, 'crosses': 'Currituck Channel',
        'track': [1308297768, 28936463, 28936466], 'ways': [28936463], 'whole': 371.89, 'reach': (8, 96), 'deck': (31.0, 61.2), 'slabs': (28, 64.2), 'lanes': 2,
        'left': {'kerb': [(8, -6.1), (15, -5.8), (28, -5.5), (31, -5.2), (60, -5.2), (70, -5.6), (95, -5.6)], 'walls': [[(31, -6.9), (62, -6.8)]], 'walks': [(27, 63)]},
        'right': {'kerb': [(8, 6.4), (15, 6.1), (25, 5.8), (30, 5.7), (60, 5.7), (70, 6.1), (85, 7.0), (92, 8.0)], 'walls': [[(29, 7.4), (60, 7.4)]], 'walks': [(25, 63)]},
        'depth': (0.6, LIDAR, 'estimated', 'The face of the deck shows in the lidar down to 0.65 m under the crown. The beams behind it do not.'),
        'joints': [], 'caps': [],
        'lines': [('centre', [(7, -0.05), (30, 0.2), (50, 0.35), (70, 0.1), (100, -0.65)], 7.5, 96, 'centre', 'double', True), ('bike left', [(8, -4.45), (22, -4.0), (57, -3.65)], 8.5, 22, 'bike', 'dots', False), ('bike left', [(8, -4.45), (22, -4.0), (57, -3.65)], 23.3, 58, 'bike', 'solid', False),
                  ('bike right', [(0, 4.5), (6, 4.8), (12, 4.8), (30, 4.2), (46, 4.25)], 8, 46.5, 'bike', 'solid', False), ('bike right', [(47, 4.25), (70, 4.4), (75, 4.6)], 47, 74.5, 'bike', 'solid', False), ('bike right', [(75, 4.7), (90, 6.2)], 76, 90, 'bike', 'dots', False)],
        'signs': [], 'cushions': [],
    },
    {
        'id': 'bridge-riviera-canal', 'name': 'Riviera Drive bridge', 'kind': 'bridge', 'oneway': None, 'city': 105914, 'crosses': 'Coquimba Channel',
        'track': [276532705, 28940329, 28940328], 'ways': [28940329], 'whole': 277.07, 'reach': (198, 276.8), 'deck': (235.0, 257.9), 'slabs': (229, 264), 'lanes': 2,
        'left': {'kerb': [(198, -3.8), (201, -3.3), (212, -3.3), (222, -4.0), (226, -4.9), (232, -5.1), (240, -5.0), (264, -4.6), (276, -4.6)], 'walls': [[(235, -6.9), (250, -6.8), (264, -6.4)]], 'walks': [(229, 266)]},
        'right': {'kerb': [(198, 4.3), (226, 4.4), (232, 4.7), (245, 4.9), (260, 5.2), (276, 5.2)], 'walls': [[(229, 6.5), (245, 6.7), (260, 7.0)]], 'walks': [(225, 265)]},
        'depth': (0.45, LIDAR, 'measured', 'The tops of the pier caps beside the deck, 1.96 m NAVD88, are where the slab rests.'),
        'joints': [(238.0, 232.0), (245.5, 239.6), (253.5, 247.6), (260.9, 254.9)], 'caps': [242.5, 250.5], 'lines': [], 'signs': [], 'cushions': [],
    },
]


# ---------------------------------------------------------------- ways on foot over, under and between
#
# Beside the flyover to South Plant Avenue a footway of its own crosses the boulevard, with a stair of
# two flights at each end, and the bay walk leaves the bridge and passes under the flyover. Corners are
# in scene metres, read from the photograph. A flight is its top edge, then its bottom edge.

FOOTBRIDGE = {
    'id': 'footbridge-bayshore', 'name': 'Footway over Bayshore Boulevard beside the flyover', 'beside': 'bridge-north', 'ways': [112979328, 112979314, 112979315],
    'span': (301.4, 341.3), 'outer': [(301.4, 6.2), (341.3, 6.1)],
    'stairs': [
        {'end': 'south-east', 'flights': [[(-423.2, -1813.6), (-422.4, -1815.0), (-418.2, -1811.1), (-417.3, -1812.6)], [(-416.4, -1814.3), (-417.2, -1812.9), (-421.2, -1817.0), (-422.0, -1815.7)]], 'landing': [(-418.2, -1811.1), (-416.0, -1810.0), (-414.3, -1813.4), (-416.4, -1814.3), (-417.3, -1812.6)]},
        {'end': 'north-west', 'flights': [[(-451.2, -1836.0), (-449.6, -1836.8), (-453.4, -1840.3), (-451.9, -1841.1)], [(-451.6, -1841.4), (-450.2, -1842.2), (-448.9, -1836.8), (-447.4, -1837.9)]], 'landing': [(-453.4, -1840.3), (-454.5, -1842.0), (-451.1, -1843.8), (-450.1, -1842.2), (-451.9, -1841.1)]},
    ],
}
# The walk of the north bridge goes its own way from the old piers on. `outer` is its bay side edge in
# metres along and across the bridge, from the lidar.
UNDERPASS = {
    'id': 'walk-under-flyover', 'name': 'The bay walk under the flyover', 'ways': [545294719, 545294720], 'width': 2.0,
    'outer': [(194.4, -7.0), (200, -6.7), (207, -6.4), (240, -6.2), (246, -5.9), (250, -5.6), (255, -5.0), (260, -4.0), (265, -3.4), (270, -2.8), (275, -2.5), (280, -2.5), (285, -2.7), (290, -3.2), (295, -4.4), (300, -6.0), (305, -8.2), (307, -9.4)],
}
# Covered ways one storey up between hospital buildings, along their middle.
SKYWALKS = [{'id': 'skywalk-hospital-north', 'name': 'Covered walk to the building at the north point', 'crosses': 'the service road', 'line': [(-113.9, -1894.5), (-115.4, -1879.5), (-119.8, -1834.5)], 'width': 4.0}]


def level_at(x, z, reach=0.35):
    """The height of the open surface at a place, or None."""
    a = load(x - 1, z - 1, x + 1, z + 1)
    near = (np.hypot(a['x'] - x, a['z'] - z) < reach) & (a['c'] != 7)
    return float(np.median(a['y'][near])) if near.sum() >= 5 else None


def edge_level(p, q, inward):
    """The height along an edge of a flight, read a hand's breadth inside it."""
    found = [level_at(*(np.asarray(p) + (np.asarray(q) - p) * share + inward)) for share in (0.35, 0.5, 0.65)]
    found = [v for v in found if v is not None]
    return float(np.median(found)) if found else None


def footbridge(b):
    """The footway beside the flyover, from the wall of the bridge to its own outer wall, and its stairs."""
    read, track, surface, points = FOOTBRIDGE, b['track'], b['surface'], b['points']
    s = np.unique(np.r_[np.arange(*read['span'], EVERY), read['span'][1]])
    inner = np.interp(s, surface.s, b['right'].edge)
    outer = along(read['outer'], s)
    level = []
    for at, a, z in zip(s, inner, outer):
        near = (np.abs(points['s'] - at) < 1.2) & (points['d'] > a + 0.35) & (points['d'] < z - 0.45)
        level.append(float(np.percentile(points['y'][near], 30)) if near.sum() > 8 else np.nan)
    level = np.array(level)
    ok = np.isfinite(level)
    ok[[0, -1]] = False  # The stairs start there, and the lidar mixes the two.
    level = np.interp(s, s[ok], median_filter(level[ok], 3, mode='nearest'))
    band = (points['d'] > np.interp(points['s'], s, outer) - 0.3) & (points['d'] < np.interp(points['s'], s, outer) + 0.3) & (points['s'] > s[0]) & (points['s'] < s[-1])
    over = points['y'][band] - np.interp(points['s'][band], s, level)
    over = over[(over > 0.3) & (over < 2.5)]
    stairs = []
    for stair in read['stairs']:
        corners = [np.array(f, float) for f in stair['flights']]
        landing = np.array(stair['landing'], float)
        middle = level_at(*landing.mean(axis=0), 0.6)
        flights = []
        # The footway ends at the stair, where the lidar mixes the two: its height comes from a little way in.
        tops = float(np.interp(np.clip(track.of(*corners[0][:2].mean(axis=0)[:, None], 20)[0][0], s[0] + 4, s[-1] - 4), s, level))
        for f, (top, bottom) in zip(corners, ((tops, middle), (middle, None))):
            down = f[2:].mean(axis=0) - f[:2].mean(axis=0)
            length = float(np.hypot(*down))
            if bottom is None:
                bottom = edge_level(f[2], f[3], down / length * 0.6)
            flight = {'ring': C.lonlat(f[[0, 1, 3, 2]]), 'length': r2(length), 'width': r2(np.hypot(*(f[1] - f[0]))), 'top_navd88': r2(top) if top else None, 'bottom_navd88': r2(bottom) if bottom else None}
            if top and bottom:
                flight['steps'] = max(1, round((top - bottom) / 0.17))
            flights.append({k: v for k, v in flight.items() if v is not None})
        stairs.append(told({'id': f'stair-{round(landing[0][0] * 10)}-{round(landing[0][1] * 10)}', 'end': stair['end'], 'flights': flights, 'landing': {'ring': C.lonlat(landing), 'navd88': r2(middle) if middle else None}}, LIDAR, 'measured' if middle else 'estimated'))
    return told({
        'id': read['id'], 'name': read['name'], 'kind': 'footbridge', 'ways': read['ways'], 'beside': read['beside'], 'crosses': 'Bayshore Boulevard',
        'line': run(track, s, (inner + outer) / 2), 'navd88': [r2(v) for v in level], 'width': r2(np.median(outer - inner)),
        'left': run(track, s, inner), 'right': run(track, s, outer), 'wall': {'side': 'right', 'height': r2(np.percentile(over, 90)) if len(over) > 50 else 1.0}, 'stairs': stairs,
    }, LIDAR, 'measured')


def underpass(b):
    """The bay walk where it leaves the north bridge, falls beside the flyover and dives under it.
    Where the flyover hides it from the lidar its height is carried across from where it shows."""
    read, points = UNDERPASS, b['points']
    s = np.unique(np.r_[np.arange(read['outer'][0][0], read['outer'][-1][0], EVERY), read['outer'][-1][0]])
    outer = along(read['outer'], s)
    below = points['y'] < b['surface'](points['s']) - np.where(points['s'] > 236, 1.5, -0.4)
    off = points['d'] - np.interp(points['s'], s, outer)
    level = np.full(len(s), np.nan)
    for k, at in enumerate(s):
        near = below & (np.abs(points['s'] - at) < 1.0) & (off > 0.35) & (off < read['width'] - 0.3)
        y = points['y'][near]
        if near.sum() > 15 and np.percentile(y, 80) - np.percentile(y, 20) < 0.35:
            level[k] = np.percentile(y, 40)
    seen = np.isfinite(level)
    level = np.interp(s, s[seen], median_filter(level[seen], 3, mode='nearest'))
    over = points['y'] - np.interp(points['s'], s, level)
    wall = below & (np.abs(off) < 0.35) & (points['s'] > s[0]) & (points['s'] < 262) & (over > 0.3) & (over < 1.6)
    return told({
        'id': read['id'], 'name': read['name'], 'kind': 'walk under a bridge', 'ways': read['ways'], 'under': 'bridge-north', 'width': read['width'],
        'line': run(b['track'], s, outer + read['width'] / 2), 'navd88': [r2(v) for v in level], 'seen': [bool(v) for v in seen],
        'wall': {'side': 'left', 'height': r2(np.percentile(over[wall], 93)) if wall.sum() > 50 else 1.0},
    }, LIDAR, 'measured')


def skywalk(read):
    """A covered walk between two buildings: the top of its roof, its underside where the beam came in from beside it, and the road under it."""
    track = Track(read['line'], smooth=1.0)
    points = returns(track, 7)
    s = np.unique(np.r_[np.arange(0, track.stop, EVERY), track.stop])
    top, road = [], []
    for at in s:
        near = np.abs(points['s'] - at) < 1.3
        over = near & (np.abs(points['d']) < read['width'] / 2 - 0.6)
        beside = near & np.isin(points['c'], (2, 20)) & (np.abs(points['d']) < 7)
        top.append(float(np.median(points['y'][over])) if over.sum() > 10 else np.nan)
        road.append(float(np.median(points['y'][beside])) if beside.sum() > 10 else np.nan)
    top, road = (np.interp(s, s[np.isfinite(v)], np.array(v)[np.isfinite(v)]) for v in (top, road))
    return told({'id': read['id'], 'name': read['name'], 'kind': 'covered walk', 'crosses': read['crosses'], 'line': run(track, s), 'width': read['width'], 'roof_navd88': [r2(v) for v in top], 'ground_navd88': [r2(v) for v in road]}, LIDAR, 'measured')


# ---------------------------------------------------------------- a bridge as a record

# What holds a deck up, as the lidar shows it from beside. The sizes named in `estimated` are usual values.
SUPPORTS = {
    'cap': {'kind': 'columns under a cap', 'cap_height': 0.6, 'cap_width': 1.0, 'reach': 0.2, 'columns': 2, 'column': 0.9, 'estimated': ['columns', 'column']},
    'piles': {'kind': 'row of piles', 'cap_height': 0.6, 'cap_width': 0.9, 'reach': 0.0, 'pile_every': 2.3, 'lean_out': 0.6, 'pile': 0.5, 'estimated': ['cap_height', 'cap_width', 'pile']},
    'wall': {'kind': 'solid pier', 'width': 1.3, 'nose': 1.8, 'nose_top_navd88': 2.1},
}
RAILED = {'pattern': 'solid parapet with a metal rail on posts', 'posts': 2.3}

CITY = {}
# What the city code asks of a boat's clear height under the two bay bridges, in feet over mean high
# water, as the owner gave it (chapter 14, article V). The code's own site could not be opened.
CODE = {'bridge-north': 9.8, 'bridge-south': 13.1}


def city_bridge(number):
    if not CITY:
        for f in json.loads((L.CACHE / 'city-bridges.geojson').read_text())['features']:
            CITY[int(f['properties']['BRIDGENUM'])] = f['properties']
    return CITY.get(number)


def span_of(b, side, run_, name='walls'):
    """A barrier as a record: how high it stands over the deck beside it, its foot and its width."""
    track, surface, seen = b['track'], b['surface'], b[side]
    k = {'left': -1, 'right': 1}[side]
    inner, outer, top = wall(b['section'], run_, k, 0.8, 0.45)
    a, z = run_[0][0], run_[-1][0]
    span = (surface.s >= a) & (surface.s <= z)
    ok = span & np.isfinite(inner)
    if ok.sum() < 4:
        return None
    edge = b['read'][side].get('photo', {}).get('edge')
    if edge:
        # Where it swings out faster than the lidar's cross sections follow, its line is the photograph's, and its width its own.
        here, broad = span & (surface.s >= edge[0][0]) & (surface.s <= edge[-1][0]), float(np.median(np.abs(outer - inner)[ok]))
        outer = np.where(here, np.interp(surface.s, *np.array(edge).T), outer)
        inner, top = np.where(here, outer - k * broad, inner), np.where(here & ~ok, np.median(top[ok]), top)
        ok |= here
    s = np.unique(np.r_[np.arange(a, z, EVERY), z])
    face = np.interp(s, surface.s[ok], gaussian_filter1d(median_filter(inner[ok], 5, mode='nearest'), 1.0, mode='nearest'))
    back = np.interp(s, surface.s[ok], gaussian_filter1d(median_filter(outer[ok], 5, mode='nearest'), 1.0, mode='nearest'))
    high = np.interp(s, surface.s[ok], gaussian_filter1d(median_filter(top[ok], 5, mode='nearest'), 1.0, mode='nearest'))
    foot = np.interp(s, surface.s, seen.walk_level)
    # A hedge or a tree against the barrier reads as a taller or a thicker one. Hold it to its usual size.
    rise = float(np.median(high - foot))
    high = np.where(np.abs(high - foot - rise) > 0.25, foot + rise, high)
    thick = float(np.median(np.abs(back - face)))
    back = np.where(np.abs(np.abs(back - face) - thick) > 0.25, face + k * thick, back)
    # Ten metres at a time: the top at the inner face, where a rail stands, and behind it, where only the parapet is.
    p, tops, solid = b['points'], [], []
    off = (p['d'] - np.interp(p['s'], s, face)) * k
    over = p['y'] - surface(p['s']) - np.interp(p['s'], s, foot)
    for q in np.arange(a, z, 10.0):
        here = (p['s'] >= q) & (p['s'] < min(q + 10, z)) & (over > 0.15) & (over < 1.6)
        for found, part in ((tops, here & (off > -0.1) & (off < 0.22) & (over > 0.3)), (solid, here & (off > 0.24) & (off < 0.4))):
            if part.sum() > 20:
                found.append(np.percentile(over[part], 93 if found is tops else 60))
    if tops:
        rise = float(np.median(tops))
        high = foot + rise
    return {'side': side, 'from': r2(a), 'to': r2(z), 'line': run(track, s, (face + back) / 2), 'width': r2(thick), 'height': r2(rise), '_solid': r2(np.median(solid)) if solid else None,
            'top_navd88': [r2(v) for v in surface(s) + high], '_seen': float(ok.sum() / span.sum())}


def underside(b, record, s):
    """The lowest point of the deck across the road, NAVD88: the lower gutter less the depth there."""
    surface = b['surface']
    low = np.minimum(np.interp(s, surface.s, b['left'].gutter), np.interp(s, surface.s, b['right'].gutter))
    depth = np.full(len(s), record['deck']['depth'])
    for part in record['deck'].get('depths') or []:
        depth[(s >= part['from']) & (s <= part['to'])] = part['depth']
    return surface(s) + low - depth


def clearance(b, record):
    """How high the deck stands over mean high water: over all of the water, and in the span boats
    use, which is what the city code and the City's own figures are held against."""
    read = b['read']
    over = read.get('water') or [read['deck']]
    s = np.concatenate([np.arange(p, q + 0.1, 0.5) for p, q in over])
    clear = underside(b, record, s) - MEAN_HIGH_WATER
    best = int(clear.argmax())
    out = {'mean_high_water_navd88': MEAN_HIGH_WATER, 'water': [[r2(p), r2(q)] for p, q in over], 'highest_m': r2(clear[best]), 'highest_at': point(b['track'], s[best]), 'lowest_m': r2(clear.min())}
    if 'channel' in read:
        p, q, note = read['channel']
        in_span = clear[(s >= p) & (s <= q)]
        feet = [round(float(v) / FOOT, 1) for v in (in_span.min(), in_span.max())]
        out['channel'] = {'from': p, 'to': q, 'clear_m': [r2(in_span.min()), r2(in_span.max())], 'clear_ft': feet, 'city_code_ft': CODE[read['id']], 'over_code_ft': [round(v - CODE[read['id']], 1) for v in feet], 'note': note}
        city = city_bridge(read.get('city')) or {}
        if city.get('NAVVERTCLR'):
            out['channel'] |= {'city_layer_ft': city['NAVVERTCLR'], 'city_layer_width_ft': city['NAVHORCLR']}
    return told(out, LIDAR, 'estimated')


def over_roads(b, record, roads):
    """How much room the deck leaves over each road that passes under it."""
    s = np.arange(b['read']['deck'][0], b['read']['deck'][1], 0.5)
    p = b['track'].at(s)
    under = underside(b, record, s)
    city = (city_bridge(b['read'].get('city')) or {}).get('VERTCLFUNDER')
    out = []
    for name, track, surface in roads:
        along_, across = track.of(p[:, 0], p[:, 1], 4.0)
        gap = under - surface(np.nan_to_num(along_, nan=surface.s[0]))
        ok = np.isfinite(across) & (gap > 2.5)
        if ok.sum() < 3:
            continue
        k = np.flatnonzero(ok)[gap[ok].argmin()]
        out.append(told({'road': name, 'at': C.lonlat(p[[k]])[0], 'road_navd88': r2(under[k] - gap[k]), 'underside_navd88': r2(under[k]), 'clear_m': r2(gap[k]), 'clear_ft': round(gap[k] / FOOT, 1), 'city_layer_ft': city or None}, LIDAR, 'estimated'))
    return out


def spans(b):
    """Joints across the deck, and a pier under each but the first and the last, which are the abutments."""
    read, track = b['read'], b['track']
    joints, piers, ends = [], [], []
    last = len(read['joints']) - 1
    for n, (left, right) in enumerate(read['joints']):
        dl, dr = (float(np.interp(s, b['surface'].s, b[side].edge)) for s, side in ((left, 'left'), (right, 'right')))
        middle = (left + right) / 2
        line = [point(track, left, dl), point(track, right, dr)]
        joints.append({'s': r2(middle), 'line': line})
        if read['id'] == 'bridge-riviera-canal' or read['deck'][0] - 1 < middle < read['deck'][1] + 1:
            capped = any(abs(middle - c) < 1.5 for c in read['caps'])
            mine = {'id': key('pier', track, middle), 's': r2(middle), 'line': line, 'deck_navd88': r2(b['surface'](middle))}
            for p, q, kind in read.get('supports', []):
                if p <= middle <= q and n not in (0, last):
                    mine['support'] = kind
            (ends if n in (0, last) else piers).append(told(mine, LIDAR if capped else AERIAL, 'measured' if capped else 'interpreted'))
    if not read['joints']:
        # Nothing of its supports can be seen: abutments at the ends of the structure, two bents between.
        a, z = read['deck']
        for n in range(4):
            s = a + (z - a) * n / 3
            mine = {'id': key('pier', track, s), 's': r2(s), 'line': [point(track, s, float(np.interp(s, b['surface'].s, b[side].edge))) for side in ('left', 'right')], 'deck_navd88': r2(b['surface'](s))}
            (ends if n in (0, 3) else piers).append(told(mine, 'default', 'estimated'))
    return joints, piers, ends


def approaches(rows):
    """Where the road comes down to the ground at each end: the first place, going away from the
    deck, where the land beside it lies within 0.35 m of the road on both sides."""
    out = []
    deck = [i for i, r in enumerate(rows) if r['on'] == 'deck']
    for end, walk in (('start', range(deck[0] - 1, -1, -1)), ('finish', range(deck[-1] + 1, len(rows)))):
        walk = list(walk)
        if len(walk) < 3:
            continue
        level = None
        for i in walk:
            beside = [v for v in rows[i].get('beside_navd88', [None, None]) if v is not None]
            if beside and all(rows[i]['height_navd88'] - v < 0.35 for v in beside):
                level = i
                break
        last = rows[walk[-1]]
        first = rows[walk[0]]
        record = {'end': end, 'deck_navd88': first['height_navd88'], 'last_navd88': last['height_navd88'], 'last_at': last['at'], 'length': r2(abs(last['s'] - first['s']))}
        if level is not None:
            record |= {'level_with_ground_at': rows[level]['at'], 'level_s': rows[level]['s'], 'level_navd88': rows[level]['height_navd88']}
        out.append(told(record, LIDAR, 'measured'))
    return out


def crossing_record(track, s, a, b, width, style):
    return told({'id': key('crossing', track, s, a), 'line': run(track, np.array([s, s]), np.array([a, b])), 'width': width, 'style': style}, AERIAL, 'measured')


def deck_lamps(b, heads):
    """The lamps of a deck, straight from the lidar: a slender post at the edge, clear of everything
    round it, with an arm that reaches in over the road. The City's record only gives their kind."""
    p, surface, track = b['points'], b['surface'], b['track']
    a, z = b['read']['deck']
    left, right = (np.interp(p['s'], surface.s, b[side].edge) for side in ('left', 'right'))
    over = p['y'] - surface(p['s'])
    near = (p['s'] > a - 20) & (p['s'] < z + 20) & (p['d'] > left - 0.4) & (p['d'] < right + 0.4) & (over > 1.6) & (over < 13)
    s, d, h = p['s'][near], p['d'][near], over[near]
    cells = {}
    for u, v, w in zip(s, d, h):
        cells.setdefault((int(u // 0.4), int(v // 0.4)), set()).add(int(w / 0.5))
    out = []
    for (u, v), seen in sorted(cells.items(), key=lambda q: -len(q[1])):
        if len(seen) < 9:
            break
        about = (np.abs(s - (u + 0.5) * 0.4) < 0.5) & (np.abs(d - (v + 0.5) * 0.4) < 0.5)
        s0, d0 = float(np.median(s[about])), float(np.median(d[about]))
        if any(abs(s0 - m['s']) < 3 for m in out):
            continue
        away = np.hypot(s - s0, d - d0)
        top = float(np.percentile(h[away < 0.5], 99))
        body = (h > 2) & (h < top - 1.5)
        side = 'left' if d0 < 0 else 'right'
        k = {'left': -1, 'right': 1}[side]
        arm = (np.abs(s - s0) < 0.8) & ((d0 - d) * k > 0.6) & ((d0 - d) * k < 3.5) & (h > top - 1.0)
        if top < 8 or top > 10.5 or (body & (away < 0.5)).sum() < 0.5 * (body & (away < 2)).sum() or arm.sum() < 20:
            continue
        reach = float(np.percentile((d0 - d[arm]) * k, 97))
        foot = float(surface(s0))
        x, y = track.at(s0, d0)[0]
        known = [q for q in heads if math.hypot(q[0] - x, q[1] - y) < 25]
        out.append(told({'id': key('lamp', track, s0, d0), 's': r2(s0), 'side': side, 'at': point(track, s0, d0), 'head': point(track, s0, d0 - k * reach), 'arm': r2(reach), 'arm_bearing': round((track.bearing(s0) - k * 90) % 360),
                         'base_navd88': r2(foot), 'height': round(top, 1), 'light': known[0][3].split(',')[0].strip() if known else None}, LIDAR, 'measured'))
    return sorted(out, key=lambda r: r['s'])


def street_lamps(b, heads, poles):
    """The lamps on a short bridge, from the City's record of each."""
    read, track, surface, out = b['read'], b['track'], b['surface'], []
    for head in heads:
        s, d = track.of(np.array([head[0]]), np.array([head[1]]), 12)
        if np.isfinite(d[0]) and read['deck'][0] - 5 < s[0] < read['deck'][1] + 5 and np.interp(s[0], surface.s, b['left'].edge) - 0.5 < d[0] < np.interp(s[0], surface.s, b['right'].edge) + 0.5:
            found = lamp(head, poles)
            if found:
                s, d = track.of(*(np.array([v]) for v in found.pop('_at')), 12)
                if np.isfinite(d[0]):
                    out.append({**found, 's': r2(s[0]), 'side': 'left' if d[0] < 0 else 'right'})
    return sorted(out, key=lambda r: r['s'])


def sign(b, read):
    """A sign over the road, with the top and the foot of what hangs from it."""
    p, track, surface = b['points'], b['track'], b['surface']
    lo, hi = sorted((read['from'], read['to']))
    over = p['y'] - surface(p['s'])
    here = (np.abs(p['s'] - read['s']) < 1.2) & (p['d'] > lo + 0.5) & (p['d'] < hi - 0.5) & (over > 3.5) & (over < 10)
    record = {'id': key('sign', track, read['s'], read['from']), 'kind': read['kind'], 'line': run(track, np.array([read['s']] * 2), np.array([read['from'], read['to']]))}
    if here.sum() > 20:
        record |= {'under': r2(np.percentile(over[here], 2)), 'top': r2(np.percentile(over[here], 98)), 'road_navd88': r2(surface(read['s']))}
    return told(record, LIDAR if here.sum() > 20 else AERIAL, 'measured')


def bridge_record(b, heads, poles):
    read, track, surface = b['read'], b['track'], b['surface']
    city = city_bridge(read.get('city')) or {}
    a, z = read['deck']
    rows = stations(b)
    on = (surface.s >= a) & (surface.s <= z)
    left, right = b['left'].edge, b['right'].edge
    record = {
        'id': read['id'], 'name': read['name'], 'kind': read['kind'], 'ways': read['ways'], 'oneway': read['oneway'], 'crosses': read['crosses'],
        'joins': read.get('joins'), 'built': city.get('YR_BUILT'), 'city_number': city.get('BRIDGENUM'), 'confidence': 'measured', 'source': LIDAR, 'date': WHEN[LIDAR],
    }
    # --- the deck
    depth = read.get('depth')
    record['deck'] = {
        'from': r2(a), 'to': r2(z), 'slabs': list(read['slabs']), 'length': r2(z - a), 'width': [r2((right - left)[on].min()), r2((right - left)[on].max())],
        'surface': 'concrete' if read['id'] != 'bridge-davis-canal' else 'asphalt', 'color': tint(track, a + 5, z - 5, -1.0, 1.0), 'depth': depth[0] if depth else 0.6,
        'depth_from': {'source': depth[1], 'confidence': depth[2], 'note': depth[3]} if depth else {'source': 'default', 'confidence': 'estimated'},
        'depths': [{'from': p, 'to': q, 'depth': v} for p, q, v in read.get('depths', [])] or None,
        'highest_navd88': r2(surface.h[on].max()), 'highest_at': point(track, surface.s[on][surface.h[on].argmax()]), 'grade': [round(float(np.gradient(gaussian_filter1d(surface.h, 3))[on].min()) * 100, 1), round(float(np.gradient(gaussian_filter1d(surface.h, 3))[on].max()) * 100, 1)],
    }
    if city.get('STRUCTURELENGTH'):
        record['deck']['city_length'] = r2(city['STRUCTURELENGTH'] * FOOT)
    record['approaches'] = approaches(rows)
    record['stations'] = rows
    # --- kerbs, walks and barriers
    walks, rails, curbs = [], [], {}
    for side in ('left', 'right'):
        seen = b[side]
        table = read[side]
        if (on & seen.stepped).sum() > 4:
            curbs[side] = r2(np.median(seen.rise[on & seen.stepped]))
        for p, q in table.get('walks', []):
            part = (surface.s >= p) & (surface.s <= q)
            inner = seen.inner
            wide = np.abs(inner - seen.kerb)[part & np.isfinite(inner)]
            s = np.arange(p, q + 0.1, 5.0)
            walk = {'side': side, 'from': p, 'to': q, 'width': r2(np.median(wide)) if len(wide) else 1.5, 'over_road': r2(np.median((seen.walk_level - seen.gutter)[part])),
                    'inner': run(track, s, np.interp(s, surface.s, seen.kerb))}
            if len(wide):
                good = np.isfinite(inner)
                walk['outer'] = run(track, s, np.interp(s, surface.s[good], inner[good]))
            walk['navd88'] = [r2(v) for v in surface(s) + np.interp(s, surface.s, seen.walk_level)]
            walks.append(told(walk, LIDAR, 'measured' if len(wide) else 'estimated'))
        for name, kind in (('walls', 'parapet'), ('rails', 'rail')):
            for table_ in table.get(name, []):
                found = span_of(b, side, table_)
                if not found:
                    continue
                sure = found.pop('_seen')
                solid = found.pop('_solid')
                if read['id'] not in ('bridge-davis-canal', 'bridge-riviera-canal') and solid:
                    found |= {**RAILED, 'solid': solid}
                found = {'id': key('rail', track, table_[0][0], table_[0][1]), 'kind': kind, **found}
                middle = float(np.median([v for _, v in table_]))
                found['color'] = tint(track, table_[0][0], table_[-1][0], middle - 0.15, middle + 0.15)
                rails.append(told(found, LIDAR, 'measured' if sure > 0.6 else 'estimated'))
    record['kerb'] = curbs or None
    record['walks'] = walks
    record['rail'] = rails
    # --- paint
    record['lanes'] = {'count': read['lanes'], 'lines': [stripe(track, table, p, q, kind, style, yellow) for _, table, p, q, kind, style, yellow in read['lines']]}
    record['crossings'] = [crossing_record(track, *c) for c in read.get('crossings', [])] or None
    # --- what holds it up, and what stands on it
    record['joints'], record['piers'], record['abutments'] = spans(b)
    kinds = {n['support'] for n in record['piers'] if 'support' in n}
    record['supports'] = {k: v for k, v in SUPPORTS.items() if k in kinds} or None
    record['lamps'] = deck_lamps(b, heads) if read.get('supports') else street_lamps(b, heads, poles)
    record['signs'] = [sign(b, g) for g in read['signs']] or None
    if 'island' in read:
        s, d = np.array(read['island']).T
        record['island'] = told({'id': key('island', track, s[0], d[0]), 'kind': 'concrete', 'ring': run(track, s, d), 'height': 0.15}, AERIAL, 'estimated')
    record['cushions'] = [told({'id': key('cushion', track, p, d), 'kind': 'crash cushion', 'line': run(track, np.array([p, q]), np.array([d, d])), 'width': 0.8, 'height': 0.8}, AERIAL, 'estimated') for p, q, d in read['cushions']] or None
    record['clearance'] = clearance(b, record)
    return {k: v for k, v in record.items() if v is not None}


# ---------------------------------------------------------------- the median, the walk and the seawall


def median(north, south):
    """The median between the two carriageways' own kerbs, piece by piece, along the `north` track."""
    track = north.track
    s = np.arange(south.read['left'][0][0], south.read['left'][-1][0], 1.0)
    p = south.track.at(s, south.d('left', s))
    far_s, far_d = track.of(p[:, 0], p[:, 1], 14)
    ok = np.isfinite(far_s)
    order = np.argsort(far_s[ok])
    far = (far_s[ok][order], far_d[ok][order])
    pieces, narrow = [], []
    for kind, a, b in MEDIAN:
        at = np.unique(np.r_[np.arange(a, b, 3.0), b])
        near = north.d('left', at)
        other = np.interp(at, *far)
        if kind == 'narrow':
            part = (north.section.s >= a) & (north.section.s <= b)
            middle = (near + other) / 2
            top = np.array([np.nanmax(np.r_[north.section.mid[k][np.abs(north.section.d - m) < 0.35], np.nan]) if (np.abs(north.section.d - m) < 0.35).any() else np.nan for k, m in zip(np.flatnonzero(part), np.interp(north.section.s[part], at, middle))])
            road = np.interp(north.section.s[part], north.surface.s, north.sides['left'].gutter)
            narrow.append(told({'id': key('median', track, a, float(middle[0])), 'line': run(track, at, middle), 'width': r2(np.clip(np.median(near - other), 0.15, 1.0)), 'height': r2(np.nanmedian(top - road)), 'navd88': [r2(v) for v in north.level('left', at)]}, LIDAR, 'measured'))
            continue
        from shapely.geometry import Polygon

        ring = Polygon(np.vstack([track.at(at, near), track.at(at, other)[::-1]])).buffer(0)
        if kind in ('planted', 'concrete'):
            ring = ring.buffer(-0.9).buffer(0.9) if ring.buffer(-0.9).area > 0.4 * ring.area else ring
            ring = max(getattr(ring, 'geoms', [ring]), key=lambda g: g.area)
        pieces.append(told({'id': key('median', track, a, float(near[0])), 'kind': kind, 'ring': C.lonlat(np.array(ring.exterior.coords)[:-1]), 'height': 0.15 if kind != 'painted' else 0.0, 'width': r2(np.median(near - other)), 'navd88': r2(np.median(north.level('left', at)))}, LIDAR if kind != 'painted' else AERIAL, 'measured'))
    return pieces, narrow


def planting(north):
    """Hedges, beds and gravel in the median, with the height the lidar gives them and their colour."""
    out, track, section = [], north.track, north.section
    for kind, a, b, d in PLANTING:
        k = (section.s >= a) & (section.s <= b)
        road = np.interp(section.s[k], north.surface.s, north.sides['left'].gutter)
        band = np.abs(section.d - d) < 0.9
        over = section.top[np.ix_(k, band)] - road[:, None]
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            high = float(np.nanmedian(np.nanpercentile(over, 75, axis=1))) if np.isfinite(over).any() else None
        at = np.unique(np.r_[np.arange(a, b, 4.0), b])
        record = {'id': key('planting', track, a, d), 'kind': kind, 'line': run(track, at, np.full(len(at), d)), 'width': {'hedge': 1.1, 'wave': 0.5, 'gravel': 1.6}.get(kind, 1.5), 'height': r2(max(high - 0.15, 0.05)) if high is not None else None, 'color': tint(track, a, b, d - 0.4, d + 0.4)}
        out.append(told(record, AERIAL, 'measured'))
    for turns in WAVES:
        s, d = np.array(turns).T
        at = np.linspace(s[0], s[-1], max(8, round((s[-1] - s[0]) / 0.4)))
        k = np.clip(np.searchsorted(s, at, side='right') - 1, 0, len(s) - 2)
        share = (1 - np.cos(np.pi * (at - s[k]) / (s[k + 1] - s[k]))) / 2
        line = d[k] + (d[k + 1] - d[k]) * share
        over = [np.nanmax(np.r_[section.top[round(a - section.s[0])][np.abs(section.d - v) < 0.2], np.nan]) - float(np.interp(a, north.surface.s, north.sides['left'].gutter)) for a, v in zip(at, line)]
        out.append(told({'id': key('planting', track, s[0], d[0]), 'kind': 'hedge', 'clipped': 'in waves', 'line': run(track, at, line), 'width': 0.5, 'height': r2(np.nanmedian(over) - 0.15), 'color': '#a3a324'}, AERIAL, 'measured'))
    return out


# The walk along the bay: two tracks, both with the bay on the right, and what stands beside them.
WALKS = {
    'west': {'ways': [-117967364, 384813369, 1308297858], 'skip': 197, 'whole': 647.1, 'inner': [(0, -1.5), (300, -1.4), (610, -1.3), (647, -1.2)], 'surface': 'concrete',
             'gone': (352, 443), 'platforms': [(92.9, 97.1, 3.6), (249.0, 253.5, 3.6), (453.4, 458.2, 3.5), (605.8, 609.9, 3.2)], 'benches': []},
    'east': {'ways': [775660200], 'skip': 0, 'whole': 415.0, 'inner': [(0, -1.5), (415, -1.5)], 'surface': 'concrete',
             'gone': None, 'platforms': [], 'benches': [25.7, 51.5, 69, 78.5, 101, 123, 141, 166, 187, 205.5, 223, 248.5]},
}
# The balustrade and the rails along the water, as (track, from, to, d) or as points in scene metres.
EDGE = [
    ('balustrade', [('west', 0, 92.9, 1.75)]),
    ('balustrade', [('west', 97.2, 249.0, 1.75)]),
    ('balustrade', [('west', 253.5, 340, 1.75), [(-680.0, -1685.0), (-670.0, -1689.3), (-650.0, -1698.9), (-634.4, -1706.6), (-621.1, -1713.3), (-614.4, -1716.7)], ('west', 448, 453.4, 1.7)]),
    ('balustrade', [('west', 458.2, 605.8, 1.6)]),
    ('pipe rail', [('west', 609.9, 647.0, 1.5)]),
    ('balustrade', [[(-384.6, -1843.0), (-380.0, -1844.2), (-375.0, -1844.6), (-371.3, -1844.7)]]),
    ('balustrade', [('east', 4, 18, 1.4)]), ('balustrade', [('east', 20.5, 73, 1.4)]), ('balustrade', [('east', 75, 131.2, 1.4)]),
    ('balustrade', [[(-184.0, -2031.2), (-171.9, -2019.6)]]), ('balustrade', [[(-171.0, -2020.1), (-163.0, -2028.4)]]), ('balustrade', [[(-162.0, -2030.3), (-154.0, -2038.6)]]),
    ('balustrade', [[(-153.0, -2039.8), (-159.9, -2046.2)]]), ('balustrade', [[(-161.0, -2047.6), (-169.6, -2057.6)]]),
    ('balustrade', [('east', 133.3, 195, 1.4)]), ('balustrade', [('east', 197, 258, 1.4)]), ('balustrade', [('east', 291.5, 414, 1.4)]),
]
GATES = [('east', 18, 20.5), ('east', 73, 75), ('east', 131.2, 133.3), ('east', 195, 197)]


def walk_track(name):
    read = WALKS[name]
    line = np.vstack([way(-read['ways'][0])[::-1][read['skip']:]] + [way(i)[::-1][1:] for i in read['ways'][1:]]) if name == 'west' else way(read['ways'][0])
    track = Track(line, smooth=2.0)
    if abs(track.whole - read['whole']) > 0.5:
        raise SystemExit(f'The bay walk ({name}): the map has changed, {track.whole:.1f} m. Read the tables again.')
    return track


def bay_walk():
    """The walk itself, its overlooks and benches, and the balustrade, wall and rails beside it."""
    tracks = {name: walk_track(name) for name in WALKS}
    walks, platforms, rails, furniture = [], [], [], []
    for name, read in WALKS.items():
        track = tracks[name]
        points = returns(track, 9)
        surface = Surface(track, points, half=0.9)
        for a, b in runs(0, track.stop, [read['gone']] if read['gone'] else []):
            s = np.unique(np.r_[np.arange(a, b, 5.0), b])
            walks.append(told({'id': key('walk', track, a), 'ways': [abs(i) for i in read['ways']], 'line': run(track, s), 'inner': run(track, s, along(read['inner'], s)), 'width': 3.0, 'surface': read['surface'], 'color': tint(track, a, min(b, a + 80), -1.0, 0.2), 'navd88': [r2(v) for v in surface(s)]}, LIDAR, 'measured'))
        for a, b, d in read['platforms']:
            platforms.append(told({'id': key('overlook', track, a, d), 'ring': C.lonlat(np.vstack([track.at([a, b], 1.75), track.at([b, a], d)])), 'navd88': r2(surface((a + b) / 2))}, AERIAL, 'measured'))
        for s in read['benches']:
            furniture.append(told({'id': key('bench', track, s, -2.0), 'kind': 'bench', 'at': point(track, s, -2.0), 'bearing': round((track.bearing(s) + 90) % 360, 1)}, AERIAL, 'measured'))
    for kind, parts in EDGE:
        line = []
        for part in parts:
            if isinstance(part, tuple):
                track = tracks[part[0]]
                s = np.unique(np.r_[np.arange(part[1], part[2], 4.0), part[2]])
                line.append(track.at(s, part[3]))
            else:
                line.append(np.array(part))
        rails.append(railing(kind, Track(np.vstack(line), smooth=1.0)))
    for name, a, b in GATES:
        track = tracks[name]
        furniture.append(told({'id': key('gate', track, a, 1.4), 'kind': 'gate', 'line': run(track, np.array([a, b]), 1.4), 'material': 'metal'}, AERIAL, 'measured'))
    return walks, platforms, rails, furniture


def railing(kind, track):
    """A balustrade or rail along the water: its line and top from the lidar, its height over the walk."""
    points = returns(track, 4)
    inside = (points['d'] > -2.6) & (points['d'] < -0.7)
    walk = Surface(track, {k: (v[inside] if k != 'd' else v[inside] + 1.65) for k, v in points.items()}, half=1.0)
    section = Section(track, points, walk, 4, low=-1.5, high=1.6)
    inner, outer, top = wall(section, [(track.start, 0.0), (track.stop, 0.0)], 1, 1.0, 0.45)
    ok = np.isfinite(inner)
    if ok.sum() < 4:
        middle, sure = np.zeros(len(section.s)), 0.0
        width, rise = 0.4, None
    else:
        middle = np.interp(section.s, section.s[ok], median_filter((inner + outer)[ok] / 2, 9, mode='nearest'))
        middle = gaussian_filter1d(middle, 2.0, mode='nearest')
        width, rise, sure = float(np.median((outer - inner)[ok])), float(np.median(top[ok])), float(ok.mean())
    s = np.unique(np.r_[np.arange(track.start, track.stop, 4.0), track.stop])
    record = {'id': key('edge', track, track.start), 'kind': kind, 'line': run(track, s, np.interp(s, section.s, middle)), 'height': r2(rise) if rise else 0.95, 'width': r2(width), 'foot_navd88': [r2(v) for v in walk(s)]}
    if kind == 'balustrade':
        record |= {'material': 'concrete', 'balusters': 0.30, 'panel': 6.0, 'post': 0.5, 'color': tint(track, track.start, track.stop, -0.15, 0.15)}
    else:
        record |= {'material': 'metal pipe on a concrete cap', 'rails': 2, 'posts': 2.35}
    return told(record, LIDAR if rise else AERIAL, 'measured' if sure > 0.6 else 'estimated')


# ---------------------------------------------------------------- pictures to look at


def drawn(data):
    """Everything in the file as (what, colour, points, closed), in scene metres."""
    def xy(line):
        return np.column_stack(L.scene(np.array(line)[:, 0], np.array(line)[:, 1]))

    for b in data['bridges']:
        deck = [s for s in b['stations'] if s['on'] == 'deck']
        yield 'deck', '#ffe600', xy([s['left'] for s in deck] + [s['right'] for s in deck][::-1]), True
        for part in ([s for s in b['stations'] if s['s'] <= deck[0]['s']], [s for s in b['stations'] if s['s'] >= deck[-1]['s']]):
            for side in ('left', 'right'):
                if len(part) > 1:
                    yield 'approach', '#ffa000', xy([s[side] for s in part]), False
        for r in b['rail']:
            yield 'rail', '#ff00ff', xy(r['line']), False
        for w in b['walks']:
            yield 'walk', '#00ffff', xy(w['inner']), False
        for n in b['piers'] + b['abutments']:
            yield 'pier', '#2060ff', xy(n['line']), False
        for m in b['lanes']['lines']:
            yield 'paint', '#ff2020', xy(m['line']), False
        for m in b['lamps']:
            yield 'lamp', '#00ff40', xy([m.get('at', m['head']), m['head']]), False
        for m in (b.get('signs') or []) + (b.get('cushions') or []) + (b.get('crossings') or []):
            yield 'sign', '#ffffff', xy(m['line']), False
    for f in data.get('footways', []):
        yield 'footway', '#00ffff', xy(f['line']), False
        for side in ('left', 'right'):
            if side in f:
                yield 'footway', '#ff00ff', xy(f[side]), False
        for stair in f.get('stairs', []):
            for part in stair['flights'] + [stair['landing']]:
                yield 'footway', '#ff80ff', xy(part['ring']), True
    bay = data.get('bayshore') or {}
    colors = {'kerbs': '#ffe600', 'lines': '#ff2020', 'crossings': '#ffffff', 'planting': '#40ff40', 'balustrade': '#ff00ff', 'walk': '#00ffff', 'signals': '#ffffff', 'narrow': '#ffa000'}
    for name, color in colors.items():
        for r in bay.get(name, []):
            for part in ('line', 'inner', 'outer'):
                if r.get(part) and len(r[part]) > 1:
                    yield name, color, xy(r[part]), False
    for name, color in (('islands', '#ffa000'), ('median', '#ffa000'), ('platforms', '#ff00ff')):
        for r in bay.get(name, []):
            if r.get('ring'):
                yield name, color, xy(r['ring']), True
    for m in bay.get('lamps', []):
        yield 'lamp', '#00ff40', xy([m.get('at', m['head']), m['head']]), False
    for t in bay.get('trees', []):
        x, z = xy([t['at']])[0]
        turn = np.linspace(0, 2 * np.pi, 20)
        yield 'tree', '#80ff80', np.column_stack([x + t['radius'] * np.cos(turn), z + t['radius'] * np.sin(turn)]), True
    for m in bay.get('massing', []):
        for q in m['blocks']:
            yield 'massing', '#ff8080', xy(q['ring']), True


def plan(data, name, x0, z0, x1, z1, px, only=None):
    """The file drawn over the photograph."""
    from PIL import Image, ImageDraw

    image = Image.fromarray(photograph(x0, z0, x1, z1)).resize((round((x1 - x0) * px), round((z1 - z0) * px)), Image.LANCZOS)
    pen = ImageDraw.Draw(image)
    for what, color, p, closed in drawn(data):
        if only and what not in only:
            continue
        q = [((x - x0) * px, (z - z0) * px) for x, z in (np.vstack([p, p[:1]]) if closed else p)]
        pen.line(q, fill=color, width=1)
        if what == 'lamp':
            x, z = q[0]
            pen.ellipse([x - 4, z - 4, x + 4, z + 4], outline=color)
    (WORK / 'check').mkdir(parents=True, exist_ok=True)
    image.save(WORK / 'check' / f'{name}.jpg', quality=92)


def elevation(b, record, side='right', px=6.0, tall=3.0, row=400.0):
    """One side of a bridge seen square on: the lidar in grey and the record over it, `tall` times
    taller than it is long."""
    from PIL import Image, ImageDraw

    p, surface, track = b['points'], b['surface'], b['track']
    lowest, highest = -2.0, float(surface.h.max()) + 11
    height = round((highest - lowest) * px * tall)
    count = math.ceil((track.stop - track.start) / row)
    image = Image.new('RGB', (round(min(row, track.stop - track.start) * px), (height + 8) * count), 'white')
    pen = ImageDraw.Draw(image)
    k = {'left': -1, 'right': 1}[side]
    edge = np.interp(p['s'], surface.s, b[side].edge)
    near = ((p['d'] - edge) * k > -1.2) & ((p['d'] - edge) * k < 1.5)
    rows = record['stations']

    def spot(s, y):
        n = min(count - 1, int((s - track.start) // row))
        return n, ((s - track.start - n * row) * px, n * (height + 8) + (highest - y) * px * tall)

    for s, y in zip(p['s'][near][::2], p['y'][near][::2]):
        if lowest < y < highest:
            _, (u, v) = spot(s, y)
            pen.point((u, v), fill=(150, 150, 150))

    def line(points, color, width=1):
        for (s0, y0), (s1, y1) in zip(points, points[1:]):
            (m, a), (n, c) = spot(s0, y0), spot(s1, y1)
            if m == n:
                pen.line([a, c], fill=color, width=width)

    for level, color in ((MEAN_HIGH_WATER, (60, 120, 255)), (2.0, (225, 225, 225)), (4.0, (225, 225, 225)), (6.0, (225, 225, 225)), (8.0, (225, 225, 225))):
        line([(s, level) for s in np.arange(track.start, track.stop, 10.0)], color)
    line([(r['s'], r['height_navd88']) for r in rows], (220, 0, 0), 2)
    on = np.array([r['s'] for r in rows if r['on'] == 'deck'])
    line(list(zip(on, underside(b, record, on))), (0, 130, 0), 2)
    for r in record['rail']:
        if r['side'] == side:
            line(list(zip(np.unique(np.r_[np.arange(r['from'], r['to'], EVERY), r['to']]), r['top_navd88'])), (200, 0, 200), 2)
    for n in record['piers'] + record['abutments']:
        line([(n['s'], float(underside(b, record, np.array([n['s']]))[0])), (n['s'], lowest)], (0, 0, 200), 2)
    for m in record['lamps']:
        if m['side'] == side and m.get('height'):
            line([(m['s'], m['base_navd88']), (m['s'], m['base_navd88'] + m['height'])], (255, 140, 0), 2)
    for s in np.arange(math.ceil(track.start / 20) * 20, track.stop, 20):
        n, (u, _) = spot(s, 0)
        pen.text((u, n * (height + 8) + height - 12), str(int(s)), fill='black')
    image.save(WORK / 'check' / f"elevation-{record['id']}-{side}.png")


# ---------------------------------------------------------------- the whole landing

KINDS = {'Live Oak': 'oak', 'Laurel Oak': 'oak', 'Mexican Fan Palm': 'fan', 'Senegal Date Palm': 'date', 'White Cedar': 'conifer', 'Jacaranda': 'flowering', 'Common Crapemyrtle': 'crape'}


def tree_record(found, kind, named, species=None):
    x, z = found['x'], found['z']
    return told({'id': f'tre-{round(x * 10)}-{round(z * 10)}', 'at': C.lonlat([(x, z)])[0], 'height': found['height'], 'radius': found['radius'], 'base': found['base'], 'ground_navd88': found['ground'], 'kind': kind, 'species': species, 'named': named}, LIDAR, 'measured')


def bayshore_trees(tracks, buildings):
    """The trees of the landing: the ones read in the photograph along the boulevard, then the City's
    inventory, then any other crown the lidar shows on the ground that is drawn (landing.py)."""
    from landing import INLAND
    from shapely import contains_xy
    from shapely.geometry import LineString
    from shapely.ops import unary_union

    out, taken = [], []

    def add(found, kind, named, species=None):
        if found and found['height'] >= 2.5 and all(math.hypot(found['x'] - x, found['z'] - z) > max(1.8, 0.6 * min(found['radius'], r)) for x, z, r in taken):
            taken.append((found['x'], found['z'], found['radius']))
            out.append(tree_record(found, kind, named, species))

    for name, s, d, kind in TREES:
        x, z = tracks[name].at(s, d)[0]
        found = crown(x, z, 2.5)
        # A palm beside an oak: the crown the lidar shows is of both.
        if found and kind in PALMS and found['radius'] > PALMS[kind]:
            found['radius'], found['base'] = PALMS[kind], max(found['base'], round(found['height'] * 0.55, 1))
        add(found, kind, AERIAL)
    for x, z, _, common in city_points('city-trees', 'commonname'):
        if min(np.nanmin(np.r_[np.abs(t.of(np.array([x]), np.array([z]), 60)[1]), 99]) for t in tracks.values()) < 60:
            add(crown(x, z, 3.5), KINDS.get(common, 'broadleaf'), 'city-trees', common)
    roofs = unary_union([g for g in buildings]).buffer(1.0)
    edge = LineString(INLAND)
    # How far the ground runs inland of the boulevard, and a crown's width short of its end.
    track = tracks['south']
    for x, z in peaks(track, 330, roofs, contains_xy):
        found = crown(x, z, 1.5)
        # A crown a metre or two across is a pole's arm, a wire or a thing on a roof. The next size up is one of those or a
        # small palm, which the photograph tells apart by its green.
        if not found or found['radius'] < 2 or (found['radius'] < 3 and not green(found)):
            continue
        # Within the ground: the way from the crown to the boulevard does not cross its inland edge.
        p = np.array([found['x'], found['z']])
        s, d = (float(v[0]) for v in track.of(*(np.array([v]) for v in p), 340))
        if np.isfinite(d) and found['z'] > INLAND[-1][1] + 1.5 and edge.distance(LineString([p, track.at(s, 0)[0]])) > 3:
            # Leaves only in the upper half, on a narrow crown: a palm. Most that stand here are cabbage palms.
            palm = found['radius'] <= 3 and found['height'] > 4 and found['base'] >= 0.45 * found['height'] and green(found)
            if palm:
                found['radius'] = min(found['radius'], PALMS['sabal'])
            add(found, 'sabal' if palm else 'broadleaf', None)
    return out


def green(found):
    """Whether the photograph shows leaves in the middle of a crown."""
    x, z = found['x'], found['z']
    r = photograph(x - 1.6, z - 1.6, x + 1.6, z + 1.6).reshape(-1, 3).astype(float)
    r = r[r.sum(axis=1) > 0]
    return len(r) > 50 and float(np.mean((r[:, 1] - r[:, 2]) / (r.mean(axis=1) + 1) > 0.16)) > 0.35


def peaks(track, far, roofs, contains_xy, cell=0.5):
    """Tops of the canopy beside a track: the highest cell within a reach that grows with height."""
    from scipy.ndimage import gaussian_filter, maximum_filter
    from trees import is_wire

    lo, hi = track.p.min(axis=0) - far, track.p.max(axis=0) + far
    found = []
    for x0 in np.arange(math.floor(lo[0] / 100) * 100, hi[0], 100):
        for z0 in np.arange(math.floor(lo[1] / 100) * 100, hi[1], 100):
            a = load(x0 - 10, z0 - 10, x0 + 110, z0 + 110)
            if len(a['x']) < 500:
                continue
            n = round(120 / cell)
            index = (((a['z'] - z0 + 10) / cell).astype(int).clip(0, n - 1), ((a['x'] - x0 + 10) / cell).astype(int).clip(0, n - 1))
            low = np.isin(a['c'], (2, 20))
            ground = np.full((n, n), np.nan)
            ground[index[0][low], index[1][low]] = a['y'][low]
            coarse = np.nanmedian(ground)
            leaf = np.isin(a['c'], (1, 3, 4, 5))
            over = a['y'] - coarse
            high = np.flatnonzero(leaf & (over > 4) & (over < 28))
            if len(high):
                leaf[high[is_wire(a['x'][high] - x0 + 10, a['z'][high] - z0 + 10, over[high])]] = False
            top = np.zeros((n, n))
            np.maximum.at(top, (index[0][leaf], index[1][leaf]), a['y'][leaf] - coarse)
            many = np.zeros((n, n))
            np.add.at(many, (index[0][leaf & (a['y'] > coarse + 2.5)], index[1][leaf & (a['y'] > coarse + 2.5)]), 1)
            top[(many < 4) | (top > 28)] = 0
            smooth = gaussian_filter(top, 1.2)
            for reach, a0, a1 in ((5, 2.5, 6), (7, 6, 10), (9, 10, 30)):
                peak = (smooth == maximum_filter(smooth, size=reach)) & (smooth >= a0) & (smooth < a1)
                for j, i in zip(*np.nonzero(peak)):
                    x, z = x0 - 10 + (i + 0.5) * cell, z0 - 10 + (j + 0.5) * cell
                    if x0 <= x < x0 + 100 and z0 <= z < z0 + 100:
                        found.append((float(smooth[j, i]), x, z))
    found.sort(reverse=True)
    p = np.array([(x, z) for _, x, z in found])
    d = track.of(p[:, 0], p[:, 1], far)[1]
    ok = np.isfinite(d) & (d > 4) & (d < far) & ~contains_xy(roofs, p[:, 0], p[:, 1])
    return p[ok].tolist()


def landing(north, south, heads, poles, taken):
    """Bayshore Boulevard for 250 m and more beyond each junction."""
    from shapely.geometry import Polygon

    tracks = {'north': north.track, 'south': south.track}
    pieces, narrow = median(north, south)
    walks, platforms, rails, furniture = bay_walk()
    out = {'carriageways': [north.record(), south.record()], 'kerbs': north.kerbs() + south.kerbs(), 'lines': north.paint() + south.paint(), 'crossings': north.crossings() + south.crossings(), 'median': pieces, 'narrow': narrow, 'planting': planting(north)}
    marks = [r for r in out['lines'] if 'line' not in r]
    out['lines'] = [r for r in out['lines'] if 'line' in r]
    out['marks'] = marks
    for name, p in CHEVRONS + EDGES:
        s, d = np.array(p).T
        out['lines'].append(told({'id': key('line', tracks[name], s[0], d[0]), 'kind': 'chevron' if (name, p) in CHEVRONS else 'gore', 'color': 'white', 'width': 0.4 if (name, p) in CHEVRONS else 0.2, 'line': run(tracks[name], s, d)}, AERIAL, 'measured'))
    out['islands'] = [told({'id': key('island', south.track, *ring[0]), 'at_street': name, 'kind': kind, 'ring': run(south.track, *np.array(ring).T), 'height': 0.15}, AERIAL, 'measured') for name, (kind, ring) in ISLANDS.items()]
    out['streets'] = []
    for name, a, b, surface, crossing in STREETS:
        record = {'id': key('mouth', south.track, a, 5.0), 'name': name, 'surface': surface, 'mouth': run(south.track, np.array([a, b]), 5.0), 'navd88': r2(south.level('right', (a + b) / 2))}
        out['streets'].append(told(record, AERIAL, 'measured'))
        if crossing:
            (s0, d0), (s1, d1), width, style = crossing
            out['crossings'].append(told({'id': key('crossing', south.track, s0, d0), 'line': run(south.track, np.array([s0, s1]), np.array([d0, d1])), 'width': width, 'style': style}, AERIAL, 'measured'))
    out['walk'], out['platforms'], out['balustrade'], out['furniture'] = walks, platforms, rails, furniture
    for s, d, length, width in FRAMES:
        out['furniture'].append(told({'id': key('frame', north.track, s, d), 'kind': 'white frame', 'at': point(north.track, s, d), 'bearing': north.track.bearing(s), 'length': length, 'width': width}, AERIAL, 'measured'))
    out['signals'] = [mast(tracks[name], foot, end) for name, foot, end in MASTS]
    for x, z in BEACONS:
        a = load(x - 6, z - 6, x + 6, z + 6)
        base = float(np.median(a['y'][np.isin(a['c'], (2, 20))]))
        post = (np.hypot(a['x'] - x, a['z'] - z) < 0.7) & (a['y'] > base + 1.5) & (a['y'] < base + 5)
        out['signals'].append(told({'id': f'beacon-{round(x * 10)}-{round(z * 10)}', 'kind': 'crossing sign with a flashing light', 'at': C.lonlat([(x, z)])[0], 'base_navd88': r2(base), 'height': round(float(a['y'][post].max()) - base, 1) if post.sum() > 2 else 3.0}, AERIAL, 'measured' if post.sum() > 2 else 'estimated'))
    out['lamps'] = []
    for head in heads:
        d = [t.of(np.array([head[0]]), np.array([head[1]]), 24)[1][0] for t in tracks.values()]
        if np.isfinite(d).any() and f'city-light-{head[2]}' not in taken:
            found = lamp(head, poles)
            if found:
                found.pop('_at')
                out['lamps'].append(found)
    out['massing'], missed = massing()
    shapes = [Polygon(C.metres(b['blocks'][0]['ring'])).buffer(0) for b in out['massing']]
    out['trees'] = bayshore_trees(tracks, shapes)
    return out, missed


def mast(track, foot, end):
    """A signal on a mast arm: its pole and the end of the arm, with the heights the lidar shows."""
    p, q = track.at(*foot)[0], track.at(*end)[0]
    a = load(min(p[0], q[0]) - 3, min(p[1], q[1]) - 3, max(p[0], q[0]) + 3, max(p[1], q[1]) + 3)
    base = float(np.median(a['y'][np.isin(a['c'], (2, 20))]))
    ahead = (q - p) / np.hypot(*(q - p))
    v = np.column_stack([a['x'], a['z']]) - p
    t = v @ ahead
    across = v @ np.array([-ahead[1], ahead[0]])
    arm = (t > 1) & (t < np.hypot(*(q - p)) + 1) & (np.abs(across) < 0.8) & (a['y'] > base + 4) & (a['y'] < base + 11)
    record = {'id': key('signal', track, *foot), 'kind': 'traffic signal on a mast arm', 'at': C.lonlat([p])[0], 'line': C.lonlat([p, q]), 'arm': r2(np.hypot(*(q - p))), 'base_navd88': r2(base), 'height': round(float(np.median(a['y'][arm])) - base, 1) if arm.sum() > 5 else None}
    return told(record, LIDAR if arm.sum() > 5 else AERIAL, 'measured' if arm.sum() > 5 else 'estimated')


# ---------------------------------------------------------------- the file

NOTE = (
    'Present day only. Positions are WGS84 [longitude, latitude]. Lengths are metres and every height is NAVD88 metres where the field says so. '
    'A bridge is measured along its own line: `s` is metres along it and `offsets` are metres across it, negative to the left of travel, in the order left edge, left kerb, right kerb, right edge. '
    '`left` and `right` of a station are the outer edges of the deck, or the kerbs where the road is on the ground (`on`). `height_navd88` is the road surface on the line and `gutters_navd88` the surface beside each kerb, so both the crown and the cross fall can be drawn. '
    'The ramps are bridges of their own that `join` a main one. A broken line begins at the start of a dash and `dash` gives the painted length and the gap; `double` is the space between two lines. '
    'The underside is worked out from the deck less its depth, and each depth says where it comes from. Mean high water is taken as 0.25 m NAVD88.'
)


def sources():
    return {
        LIDAR: {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025), tiles 471802_W, 471502_W and 471202_W', 'url': L.LIDAR_URL, 'date': '2025', 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.', 'method': 'Cross-sections along each road: the surface is the median of the lowest returns in half-metre cells of the lanes, a kerb is the step beside them, a barrier the standing strip at the edge.'},
        AERIAL: {'title': 'Hillsborough County aerial photograph, 2023 service (Pictometry for the Property Appraiser, flown November 2022 to January 2023)', 'url': 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials_2023_WGS/ImageServer', 'date': '2022-12', 'research': 'src-3207', 'rights': 'Terms of reuse not stated: only positions, sizes and colours measured from it are kept.', 'method': 'Unrolled along each road at 8 cm to the pixel and read by eye; painted lines were then moved to the middle of the paint.'},
        'city-bridges': {'title': 'City of Tampa GIS, bridges', 'url': 'https://arcgis.tampagov.net/arcgis/rest/services/Transportation/Bridges/FeatureServer/0', 'fetched': '2026-12-23', 'rights': 'City of Tampa public GIS data.', 'method': 'Year built, number, lengths and clearances, kept beside what was measured.'},
        'city-lights': {'title': 'City of Tampa GIS, street lights and poles of the electric utility', 'url': 'https://arcgis.tampagov.net/arcgis/rest/services', 'fetched': '2026-12-23', 'rights': 'City of Tampa public GIS data.', 'method': 'Which lamps there are and what kind. Their places and heights were then read from the lidar.'},
        'city-trees': {'title': 'City of Tampa GIS, tree inventory', 'url': 'https://arcgis.tampagov.net/arcgis/rest/services', 'fetched': '2026-12-23', 'rights': 'City of Tampa public GIS data.', 'method': 'The kind of a tree the lidar shows at the same place.'},
        'city-footprints': {'title': 'City of Tampa GIS, building footprints', 'url': 'https://arcgis.tampagov.net/arcgis/rest/services/BaseMaps/BuildingFootprint/FeatureServer/0', 'fetched': '2026-12-23', 'research': 'src-3201', 'rights': 'City of Tampa public GIS data.'},
        'osm': {'title': 'OpenStreetMap', 'url': 'https://www.openstreetmap.org/copyright', 'fetched': '2026-12-23', 'rights': 'Open Database License (ODbL) 1.0, © OpenStreetMap contributors', 'method': 'The centre lines the measuring was done along, street names, and the few building outlines the City does not have.'},
        'default': {'title': 'A usual value where nothing is known', 'method': 'Always marked estimated.'},
    }


def count(data):
    """How many records of each kind there are, and how sure they are."""
    kinds, sure = {}, {}

    def visit(v, name):
        if isinstance(v, dict):
            if 'confidence' in v and 'source' in v:
                sure[v['confidence']] = sure.get(v['confidence'], 0) + 1
            for k, w in v.items():
                visit(w, k)
        elif isinstance(v, list):
            if v and isinstance(v[0], dict):
                kinds[name] = kinds.get(name, 0) + len(v)
            for w in v:
                visit(w, name)

    visit({k: data[k] for k in ('bridges', 'footways', 'bayshore') if k in data}, 'all')
    return {**dict(sorted(sure.items())), **dict(sorted(kinds.items()))}


def write(data):
    """One record a line, as common.write does it, with the landing's lists written the same way
    one step further in."""
    def row(v):
        return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

    def listed(v, pad):
        return '[\n' + ',\n'.join(pad + ' ' + row(r) for r in v) + '\n' + pad + ']'

    out = []
    for name, value in data.items():
        if name == 'bayshore':
            value = '{\n' + ',\n'.join(f'  {json.dumps(k)}: {listed(v, "  ")}' for k, v in value.items()) + '\n }'
        elif isinstance(value, list):
            value = listed(value, ' ')
        else:
            value = json.dumps(value, indent=1, ensure_ascii=False).replace('\n', '\n ')
        out.append(f' {json.dumps(name)}: {value}')
    path = C.DATA / 'bridges-2026.json'
    path.write_text('{\n' + ',\n'.join(out) + '\n}\n')
    print(path, f'{path.stat().st_size / 1e6:.2f} MB')


def build():
    import time

    heads, poles = city_points('city-lights-teco', 'Description'), city_points('city-poles-teco', 'Description')
    measured, records = {}, []
    for read in BRIDGES:
        b = bridge(read)
        measured[read['id']] = b
        record = bridge_record(b, heads, poles)
        clear = record['clearance']
        print(f"{read['id']:30s} {len(record['stations'])} stations, deck {record['deck']['highest_navd88']} m at most, clear {clear.get('channel', clear).get('clear_ft', clear['highest_m'])}, {len(record['lamps'])} lamps")
        records.append(record)
    # A lamp the City lists beside a deck is one of those found on it.
    taken = {m['id'] for r in records for m in r['lamps']}
    for b in measured.values():
        if b['read'].get('supports'):
            s, d = b['track'].of(np.array([h[0] for h in heads]), np.array([h[1] for h in heads]), 10)
            near = np.isfinite(d) & (s > b['read']['deck'][0]) & (s < b['read']['deck'][1])
            taken |= {f'city-light-{h[2]}' for h, on in zip(heads, near) if on and '145W' in (h[3] or '')}
    north, south = Carriageway('north'), Carriageway('south')
    davis = measured['bridge-north']
    roads = [('Bayshore Boulevard toward downtown', north.track, north.surface), ('Bayshore Boulevard toward the south-west', south.track, south.surface), ('Davis Boulevard', davis['track'], davis['surface'])]
    for record in records:
        over = over_roads(measured[record['id']], record, roads)
        if over:
            record['clearance']['over_roads'] = over
    bay, missed = landing(north, south, heads, poles, taken)
    data = {'period': 'present', 'built': time.strftime('%Y-%m-%d'), 'note': NOTE, 'sources': sources(), 'counts': {}, 'bridges': records, 'footways': [footbridge(davis), underpass(measured['bridge-north'])] + [skywalk(r) for r in SKYWALKS], 'bayshore': bay}
    data['counts'] = count(data)
    write(data)
    print(data['counts'])
    print('No roof in the lidar for', missed)
    return data, measured


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'fetch':
        fetch()
    elif what == 'cut':
        cut(sys.argv[2:])
    elif what in ('', 'check'):
        everything, sections = build()
        if what == 'check':
            for one in everything['bridges']:
                for side_ in ('left', 'right'):
                    elevation(sections[one['id']], one, side_)
            for name_, box in {'south': (-660, -1770, -440, -1640), 'south-2': (-450, -1720, -230, -1590), 'south-3': (-240, -1650, -130, -1550), 'hospital': (-270, -1700, -60, -1600), 'north': (-470, -1850, -300, -1730), 'north-2': (-310, -1760, -130, -1620),
                               'davis': (-110, 130, 0, 260), 'riviera': (-215, 540, -140, 610), 'bay-1': (-910, -1640, -760, -1480), 'bay-2': (-800, -1740, -640, -1620), 'bay-3': (-660, -1800, -500, -1690), 'bay-4': (-520, -1880, -360, -1770), 'bay-5': (-400, -1990, -240, -1840), 'bay-6': (-270, -2180, -110, -1970)}.items():
                plan(everything, f'plan-{name_}', *box, 10)
    else:
        raise SystemExit(__doc__)
