"""Measure the 2026 scene from the USGS 3DEP 2025 lidar tiles cached in .local/scene/lidar.

  python scripts/scene/lidar.py crop        cut both tiles to the scene and cache the points
  python scripts/scene/lidar.py measure     heights, roof forms, kerbs and outline checks

Needs laspy with a LAZ backend and numpy (a local environment under .local/lidar is enough).
Everything it writes stays in .local/scene, which Git ignores. No raster or point file is committed.

The tiles are in NAD83(2011) Florida West, US survey feet, heights NAVD88 in US survey feet
(EPSG:6443). The City layers and the scene are WGS84. Here the two datums differ by 0.66 m, so
every lidar return is moved by DATUM before it is compared with an outline. The scene's own
frame is x east and z south of [-82.458, 27.922], in metres.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

CACHE = Path('.local/scene')
TILES = sorted((CACHE / 'lidar').glob('*.laz'))
FTUS = 1200 / 3937
ORIGIN = (-82.458, 27.922)
KX, KZ = 98432.57, 110818.18
# East Davis Boulevard: the scene's street line, north and south ends.
NORTH = (-82.45390082429645, 27.927589028218136)
SOUTH = (-82.45237269881456, 27.92477859285446)
# Bosphorous to Chippewa, Como to Channel: the Village blocks and one block beyond on every side.
SCOPE = {'s': (-250.0, 517.0), 'd': (-176.0, 176.0)}
MARGIN = 25.0
# NAD83(2011) to the City's WGS84, metres east and north. Read from the City server's own
# reprojection of three outlines (EPSG:6443 against EPSG:4326), which agree to the millimetre.
# Without it the outlines fit the lidar roofs best when slid 0.5 to 0.75 m along the street.
DATUM = (-0.335, 0.572)
LIDAR_URL = 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/FL_HillsboroughPinellas_1_B24/LAZ/'

# GRS80, and the Florida West zone: a transverse Mercator on 82°W.
A, F = 6378137.0, 1 / 298.257222101
LON0, LAT0, K0, X0, Y0 = math.radians(-82.0), math.radians(24 + 1 / 3), 0.999941177, 200000.0, 0.0
N = F / (2 - F)
RECT = A / (1 + N) * (1 + N**2 / 4 + N**4 / 64)
ALPHA = [N / 2 - 2 * N**2 / 3 + 5 * N**3 / 16, 13 * N**2 / 48 - 3 * N**3 / 5, 61 * N**3 / 240]
BETA = [N / 2 - 2 * N**2 / 3 + 37 * N**3 / 96, N**2 / 48 + N**3 / 15, 17 * N**3 / 480]
DELTA = [2 * N - 2 * N**2 / 3 - 2 * N**3, 7 * N**2 / 3 - 8 * N**3 / 5, 56 * N**3 / 15]
E2 = F * (2 - F)


def meridian(lat):
    """Northing of a latitude on the central meridian, before the false origin is taken off."""
    t = math.sinh(math.atanh(math.sin(lat)) - math.sqrt(E2) * math.atanh(math.sqrt(E2) * math.sin(lat)))
    xi = math.atan(t)
    return K0 * RECT * (xi + sum(a * math.sin(2 * (j + 1) * xi) for j, a in enumerate(ALPHA)))


M0 = meridian(LAT0)


def to_plane(lon, lat):
    """Longitude and latitude in degrees to zone easting and northing in metres."""
    lam, phi = math.radians(lon) - LON0, math.radians(lat)
    e = math.sqrt(E2)
    t = math.sinh(math.atanh(math.sin(phi)) - e * math.atanh(e * math.sin(phi)))
    xi = math.atan2(t, math.cos(lam))
    eta = math.atanh(math.sin(lam) / math.sqrt(1 + t * t))
    x = eta + sum(a * math.cos(2 * (j + 1) * xi) * math.sinh(2 * (j + 1) * eta) for j, a in enumerate(ALPHA))
    y = xi + sum(a * math.sin(2 * (j + 1) * xi) * math.cosh(2 * (j + 1) * eta) for j, a in enumerate(ALPHA))
    return X0 + K0 * RECT * x, Y0 + K0 * RECT * y - M0


def to_lonlat(east, north):
    """Zone easting and northing in metres to longitude and latitude in degrees. Works on arrays."""
    xi = (north - Y0 + M0) / (K0 * RECT)
    eta = (east - X0) / (K0 * RECT)
    xi1, eta1 = xi.copy(), eta.copy()
    for j, b in enumerate(BETA):
        xi1 -= b * np.sin(2 * (j + 1) * xi) * np.cosh(2 * (j + 1) * eta)
        eta1 -= b * np.cos(2 * (j + 1) * xi) * np.sinh(2 * (j + 1) * eta)
    chi = np.arcsin(np.sin(xi1) / np.cosh(eta1))
    lat = chi + sum(d * np.sin(2 * (j + 1) * chi) for j, d in enumerate(DELTA))
    lon = LON0 + np.arctan2(np.sinh(eta1), np.cos(xi1))
    return np.degrees(lon), np.degrees(lat)


def scene(lon, lat):
    return (lon - ORIGIN[0]) * KX, (ORIGIN[1] - lat) * KZ


X_N, Z_N = scene(*NORTH)
X_S, Z_S = scene(*SOUTH)
LENGTH = math.hypot(X_S - X_N, Z_S - Z_N)
SIN, COS = (X_S - X_N) / LENGTH, (Z_S - Z_N) / LENGTH


def street(x, z):
    """Scene metres to station along the boulevard and offset toward the odd side."""
    return (x - X_N) * SIN + (z - Z_N) * COS, (x - X_N) * COS - (z - Z_N) * SIN


def unstreet(s, d):
    return X_N + SIN * s + COS * d, Z_N + COS * s - SIN * d


def lonlat_of(x, z):
    return ORIGIN[0] + x / KX, ORIGIN[1] - z / KZ


def crop():
    import laspy

    if not TILES:
        raise SystemExit('No tiles in .local/scene/lidar. Run scripts/scene/fetch.py lidar first.')
    # The scene's corners in zone feet, to drop most points before any trigonometry.
    corners = [
        to_plane(*lonlat_of(*unstreet(s, d)))
        for s in (SCOPE['s'][0] - MARGIN, SCOPE['s'][1] + MARGIN)
        for d in (SCOPE['d'][0] - MARGIN, SCOPE['d'][1] + MARGIN)
    ]
    e0, e1 = min(c[0] for c in corners) / FTUS, max(c[0] for c in corners) / FTUS
    n0, n1 = min(c[1] for c in corners) / FTUS, max(c[1] for c in corners) / FTUS
    kept = {k: [] for k in ('s', 'd', 'h', 'cls', 'ret', 'of', 'i')}
    for path in TILES:
        if path.with_suffix('.parts').exists():
            if '--partial' not in sys.argv:
                raise SystemExit(f'{path.name} is still downloading. Pass --partial to work with the tiles that are complete.')
            print(path.name, 'is still downloading, skipped')
            continue
        with laspy.open(path) as reader:
            header = reader.header
            print(path.name, f'{header.point_count / 1e6:.1f} M points', 'crs', (header.parse_crs().to_epsg() if _has_pyproj() else 'not read'))
            if header.maxs[0] < e0 or header.mins[0] > e1 or header.maxs[1] < n0 or header.mins[1] > n1:
                print('  outside the scene, skipped')
                continue
            seen = 0
            for chunk in reader.chunk_iterator(4_000_000):
                seen += len(chunk)
                east, north = np.asarray(chunk.x), np.asarray(chunk.y)
                near = (east >= e0) & (east <= e1) & (north >= n0) & (north <= n1)
                if near.any():
                    lon, lat = to_lonlat(east[near] * FTUS, north[near] * FTUS)
                    x, z = scene(lon, lat)
                    s, d = street(x + DATUM[0], z - DATUM[1])
                    inside = (s >= SCOPE['s'][0] - MARGIN) & (s <= SCOPE['s'][1] + MARGIN) & (d >= SCOPE['d'][0] - MARGIN) & (d <= SCOPE['d'][1] + MARGIN)
                    kept['s'].append(s[inside].astype(np.float32))
                    kept['d'].append(d[inside].astype(np.float32))
                    kept['h'].append((np.asarray(chunk.z)[near][inside] * FTUS).astype(np.float32))
                    kept['cls'].append(np.asarray(chunk.classification)[near][inside].astype(np.uint8))
                    kept['ret'].append(np.asarray(chunk.return_number)[near][inside].astype(np.uint8))
                    kept['of'].append(np.asarray(chunk.number_of_returns)[near][inside].astype(np.uint8))
                    kept['i'].append(np.asarray(chunk.intensity)[near][inside].astype(np.uint16))
                print(f'\r  {seen * 100 // header.point_count:3d}%  kept {sum(len(a) for a in kept["s"]) / 1e6:.1f} M', end='', flush=True)
            print()
    points = {k: np.concatenate(v) for k, v in kept.items()}
    np.savez(CACHE / 'lidar-scope.npz', **points)
    classes = dict(zip(*np.unique(points['cls'], return_counts=True)))
    print(f"{len(points['s']) / 1e6:.1f} M points in the scene · classes {({int(k): int(v) for k, v in classes.items()})}")
    area = (SCOPE['s'][1] - SCOPE['s'][0] + 2 * MARGIN) * (SCOPE['d'][1] - SCOPE['d'][0] + 2 * MARGIN)
    print(f"about {len(points['s']) / area:.0f} points per square metre")


def ring_street(ring):
    """A GeoJSON ring to station and offset, without the closing point."""
    pts = np.array(ring[:-1] if ring[0] == ring[-1] else ring, dtype=float)
    x, z = scene(pts[:, 0], pts[:, 1])
    s, d = street(x, z)
    return np.column_stack([s, d])


def within(points, ring):
    """Which points lie inside a ring. Even-odd rule, one pass per edge."""
    x, y = points[:, 0], points[:, 1]
    hit = np.zeros(len(points), dtype=bool)
    for (a, b), (c, e) in zip(ring, np.roll(ring, -1, axis=0)):
        if b == e:
            continue
        cross = (b > y) != (e > y)
        hit ^= cross & (x < (c - a) * (y - b) / (e - b) + a)
    return hit


def edge_distance(points, ring):
    """Distance from each point to the nearest edge of a ring."""
    best = np.full(len(points), np.inf)
    for a, b in zip(ring, np.roll(ring, -1, axis=0)):
        ab = b - a
        t = np.clip(((points - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        best = np.minimum(best, np.hypot(*(points - (a + t[:, None] * ab)).T))
    return best


def footprints():
    """Every outline in the scene: the research Village outlines first, then the City layer.
    OpenStreetMap outlines are added only where neither has a building, to be confirmed or
    dropped by the lidar."""
    research = json.loads(Path('research/datasets/architecture/village-footprints-city-2026.geojson').read_text())
    city = json.loads((CACHE / 'city-footprints.geojson').read_text())
    taken = {f['properties']['city_objectid'] for f in research['features']}
    found = []
    for f in research['features']:
        found.append({'id': f['properties']['building_ref'], 'city': f['properties']['city_objectid'], 'rings': f['geometry']['coordinates'], 'village': True})
    for f in city['features']:
        if f['properties']['OBJECTID'] not in taken:
            found.append({'id': f"city-{f['properties']['OBJECTID']}", 'city': f['properties']['OBJECTID'], 'rings': f['geometry']['coordinates'], 'village': False})
    kept = []
    for b in found:
        b['ring'] = ring_street(b['rings'][0])
        b['holes'] = [ring_street(r) for r in b['rings'][1:]]
        s, d = b['ring'].mean(axis=0)
        if SCOPE['s'][0] <= s <= SCOPE['s'][1] and SCOPE['d'][0] <= d <= SCOPE['d'][1]:
            kept.append(b)
    atlas = Path('public/atlas.json')
    if atlas.exists():
        cell = 0.5
        s_min, d_min = SCOPE['s'][0] - MARGIN, SCOPE['d'][0] - MARGIN
        shape = (int((SCOPE['s'][1] - SCOPE['s'][0] + 2 * MARGIN) / cell) + 1, int((SCOPE['d'][1] - SCOPE['d'][0] + 2 * MARGIN) / cell) + 1)
        real = [b for b in kept if area_of(b['ring']) >= 4]
        covered = raster(real, cell, shape, s_min, d_min) >= 0
        for way in json.loads(atlas.read_text())['buildings']:
            ring = ring_street(way['p'])
            s, d = ring.mean(axis=0)
            if not (SCOPE['s'][0] <= s <= SCOPE['s'][1] and SCOPE['d'][0] <= d <= SCOPE['d'][1]) or area_of(ring) < 12:
                continue
            mine = raster([{'ring': ring, 'holes': []}], cell, shape, s_min, d_min) >= 0
            if mine.sum() and (mine & covered).sum() / mine.sum() < 0.25:
                kept.append({'id': f"osm-{way['id']}", 'city': None, 'osm': way['id'], 'rings': [way['p']], 'ring': ring, 'holes': [], 'village': False})
    return kept


def area_of(ring):
    x, y = ring[:, 0], ring[:, 1]
    return abs(float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))) / 2


def long_axis(ring):
    """Direction of the longest side of the smallest rectangle around a ring."""
    best = None
    for a, b in zip(ring, np.roll(ring, -1, axis=0)):
        e = b - a
        if np.hypot(*e) < 0.5:
            continue
        u = e / np.hypot(*e)
        v = np.array([-u[1], u[0]])
        w, h = np.ptp(ring @ u), np.ptp(ring @ v)
        if best is None or w * h < best[0]:
            best = (w * h, u if w >= h else v, v if w >= h else -u, max(w, h), min(w, h))
    return best[1], best[2], best[3], best[4]


def planes(points, heights, cell=1.5):
    """A plane through the roof returns of each small square: slope in degrees, the downhill
    direction and the middle height. Squares whose returns do not lie on one plane are left out."""
    i = np.floor(points[:, 0] / cell).astype(np.int64)
    j = np.floor(points[:, 1] / cell).astype(np.int64)
    key = i * 100003 + j
    order = np.argsort(key, kind='stable')
    key, pts, h = key[order], points[order], heights[order]
    starts = np.flatnonzero(np.r_[True, key[1:] != key[:-1], True])
    found, broken = [], 0
    for a, b in zip(starts[:-1], starts[1:]):
        if b - a < 8:
            continue
        local = pts[a:b] - pts[a:b].mean(axis=0)
        design = np.column_stack([np.ones(b - a), local])
        coef, *_ = np.linalg.lstsq(design, h[a:b], rcond=None)
        if float(np.sqrt(np.mean((h[a:b] - design @ coef) ** 2))) > 0.12:
            broken += 1
            continue
        grade = float(np.hypot(coef[1], coef[2]))
        down = (-coef[1] / grade, -coef[2] / grade) if grade > 1e-6 else (0.0, 0.0)
        found.append((math.degrees(math.atan(grade)), down[0], down[1], float(coef[0]), b - a))
    return np.array(found).reshape(-1, 5), broken


def roof_form(points, heights, edge, ring, lip=None):
    """Flat, parapet, hip, gable or shed, from the slope of small squares of roof.
    Heights are above ground. `lip` is how far returns along the outline stand above the deck."""
    p05, p10, p50, p90, p98 = (float(v) for v in np.percentile(heights, [5, 10, 50, 90, 98]))
    squares, broken = planes(points, heights)
    result = {'p10': p10, 'p50': p50, 'p90': p90, 'p98': p98, 'eave': p05, 'lip': lip, 'squares': int(len(squares))}
    if len(squares) < 4:
        # Too small a roof to read its slope. The spread of heights is all there is.
        flat = p90 - p10 < 0.6
        return {**result, 'type': 'flat' if flat else 'unknown', 'confidence': 'low', 'pitched': None, 'deck': p50, 'note': 'Too small to read a roof form.'}
    weight = squares[:, 4]
    steep = squares[:, 0] >= 9.0
    pitched = float(weight[steep].sum() / weight.sum())
    level = squares[squares[:, 0] < 5.0]
    result['pitched'] = round(pitched, 2)
    result['slope'] = round(float(np.median(squares[steep, 0])), 1) if steep.any() else 0.0
    if pitched < 0.4:
        # A flat roof, perhaps on more than one level. The deck is the level with the most roof on it.
        bins = np.round(level[:, 3] / 0.3).astype(int) if len(level) else np.array([round(p50 / 0.3)])
        values, counts = np.unique(bins, return_counts=True)
        deck = float(values[counts.argmax()] * 0.3)
        near = np.abs(heights - deck) <= 0.3
        deck = float(np.median(heights[near])) if near.sum() >= 10 else p50
        share = float(near.mean())
        raised = lip is not None and 0.2 <= lip <= 1.8
        notes = []
        if share < 0.7:
            notes.append('More than one level: the deck height is that of the largest level.')
        if pitched >= 0.15:
            notes.append('Part of the roof slopes.')
        sure = 'high' if pitched < 0.15 and share >= 0.7 else 'medium' if pitched < 0.3 else 'low'
        return {**result, 'type': 'parapet' if raised else 'flat', 'confidence': sure, 'deck': deck, 'level': round(share, 2), 'note': ' '.join(notes) or None}
    # Pitched. The slopes of a gable face two opposite ways; a hip also slopes toward its ends.
    u, v, _, _ = long_axis(ring)
    faces = squares[steep]
    along = np.abs(faces[:, 1] * u[0] + faces[:, 2] * u[1])
    across = np.abs(faces[:, 1] * v[0] + faces[:, 2] * v[1])
    ends = float(faces[along > across, 4].sum() / faces[:, 4].sum())
    one_way = float(np.hypot((faces[:, 1] * faces[:, 4]).sum(), (faces[:, 2] * faces[:, 4]).sum()) / faces[:, 4].sum())
    result.update({'ends': round(ends, 2), 'one_way': round(one_way, 2), 'deck': p50})
    if one_way > 0.8:
        kind, clear = 'shed', one_way > 0.9
    elif ends < 0.12:
        kind, clear = 'gable', ends < 0.07
    else:
        kind, clear = 'hip', ends >= 0.2
    sure = 'high' if clear and pitched >= 0.7 else 'medium' if pitched >= 0.55 else 'low'
    note = None if pitched >= 0.55 else 'Part of the roof is flat.'
    return {**result, 'type': kind, 'confidence': sure, 'note': note}


def blobs(mask):
    """Connected groups of true cells in a small grid, as lists of (row, column)."""
    seen = np.zeros_like(mask, dtype=bool)
    groups = []
    for start in zip(*np.nonzero(mask)):
        if seen[start]:
            continue
        stack, group = [start], []
        seen[start] = True
        while stack:
            i, j = stack.pop()
            group.append((i, j))
            for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                if 0 <= a < mask.shape[0] and 0 <= b < mask.shape[1] and mask[a, b] and not seen[a, b]:
                    seen[a, b] = True
                    stack.append((a, b))
        groups.append(group)
    return groups


def rooftop(points, high, edge, cls, last, form):
    """Boxes standing on a flat roof: plant, hoods and the like. Station, offset, size and height."""
    if form['type'] not in ('flat', 'parapet'):
        return []
    deck = form['deck']
    on = (cls != 2) & (cls != 7) & (cls != 18) & last & (edge >= 1.5) & (high > deck + 0.45) & (high < deck + 3)
    if on.sum() < 12:
        return []
    cell = 0.5
    s0, d0 = points[:, 0].min(), points[:, 1].min()
    shape = (int(np.ptp(points[:, 0]) / cell) + 2, int(np.ptp(points[:, 1]) / cell) + 2)
    grid = np.zeros(shape, dtype=np.int32)
    top = np.zeros(shape, dtype=np.float32)
    i, j = ((points[on, 0] - s0) / cell).astype(int), ((points[on, 1] - d0) / cell).astype(int)
    np.add.at(grid, (i, j), 1)
    np.maximum.at(top, (i, j), high[on].astype(np.float32))
    units = []
    for group in blobs(grid >= 3):
        rows, cols = np.array(group).T
        w, d = (np.ptp(rows) + 1) * cell, (np.ptp(cols) + 1) * cell
        # A unit is compact: between half a metre and six metres a side, and mostly filled.
        if not (0.5 <= w <= 6 and 0.5 <= d <= 6) or len(group) * cell * cell < 0.45 * w * d or len(group) < 3:
            continue
        height = float(np.percentile(top[rows, cols], 75)) - deck
        units.append({'s': round(float(s0 + (rows.mean() + 0.5) * cell), 2), 'd': round(float(d0 + (cols.mean() + 0.5) * cell), 2), 'along': w, 'across': d, 'height': round(height, 2)})
    return units


def raster(found, cell, shape, s_min, d_min, grow=0.0):
    """Which grid cells lie inside any outline, and which outline. `grow` widens each outline."""
    owner = np.full(shape, -1, dtype=np.int32)
    for n, b in enumerate(found):
        ring = b['ring']
        (s0, d0), (s1, d1) = ring.min(axis=0) - grow - cell, ring.max(axis=0) + grow + cell
        a0, a1 = max(0, int((s0 - s_min) / cell)), min(shape[0], int((s1 - s_min) / cell) + 1)
        c0, c1 = max(0, int((d0 - d_min) / cell)), min(shape[1], int((d1 - d_min) / cell) + 1)
        if a0 >= a1 or c0 >= c1:
            continue
        gs, gd = np.meshgrid(s_min + (np.arange(a0, a1) + 0.5) * cell, d_min + (np.arange(c0, c1) + 0.5) * cell, indexing='ij')
        centres = np.column_stack([gs.ravel(), gd.ravel()])
        mask = within(centres, ring)
        for hole in b['holes']:
            mask &= ~within(centres, hole)
        if grow:
            mask |= edge_distance(centres, ring) <= grow
        block = owner[a0:a1, c0:c1]
        block[mask.reshape(gs.shape) & (block < 0)] = n
    return owner


def trace(cells, cell, s_min, d_min, tolerance=0.7):
    """The outer edge of a group of grid cells as a ring in station and offset, with the
    staircase of the grid smoothed out."""
    group = set(map(tuple, cells))
    edges = {}
    for r, c in group:
        # Clockwise edges of the cell that face a cell outside the group.
        for (dr, dc), a, b in (((-1, 0), (r, c), (r, c + 1)), ((0, 1), (r, c + 1), (r + 1, c + 1)), ((1, 0), (r + 1, c + 1), (r + 1, c)), ((0, -1), (r + 1, c), (r, c))):
            if (r + dr, c + dc) not in group:
                edges.setdefault(a, []).append(b)
    loops = []
    while edges:
        start = next(iter(edges))
        loop, at = [start], start
        while True:
            options = edges.get(at)
            if not options:
                break
            nxt = options.pop()
            if not options:
                del edges[at]
            if nxt == start:
                break
            loop.append(nxt)
            at = nxt
        loops.append(loop)
    ring = np.array(max(loops, key=len), dtype=float)

    def simplify(points):
        if len(points) < 3:
            return points
        a, b = points[0], points[-1]
        run = b - a
        length = np.hypot(*run) or 1.0
        dist = np.abs(run[0] * (points[:, 1] - a[1]) - run[1] * (points[:, 0] - a[0])) / length
        k = int(dist.argmax())
        if dist[k] * cell <= tolerance:
            return np.array([a, b])
        return np.vstack([simplify(points[: k + 1])[:-1], simplify(points[k:])])

    far = int(np.hypot(*(ring - ring[0]).T).argmax())
    ring = np.vstack([simplify(ring[: far + 1])[:-1], simplify(np.vstack([ring[far:], ring[:1]]))[:-1]])
    return np.column_stack([s_min + ring[:, 0] * cell, d_min + ring[:, 1] * cell])


def registration(found, results, S, D, CLS):
    """How well each outline sits on the lidar building returns, and building returns with no outline.

    Along every wall that faces open ground, the edge of the roof is found in the lidar and its
    distance from the outline is noted. A building drawn in the wrong place shows opposite signs on
    opposite walls; eaves and canopies show the same sign all round. The two are separated by
    least squares: `shift` is how far the roof lies from the outline, `eaves` how far it overhangs."""
    cell = 0.25
    s_min, d_min = SCOPE['s'][0] - MARGIN, SCOPE['d'][0] - MARGIN
    shape = (int((SCOPE['s'][1] - SCOPE['s'][0] + 2 * MARGIN) / cell) + 1, int((SCOPE['d'][1] - SCOPE['d'][0] + 2 * MARGIN) / cell) + 1)
    occ = np.zeros(shape, dtype=bool)
    b6 = CLS == 6
    i, j = ((S[b6] - s_min) / cell).astype(int), ((D[b6] - d_min) / cell).astype(int)
    ok = (i >= 0) & (i < shape[0]) & (j >= 0) & (j < shape[1])
    occ[i[ok], j[ok]] = True
    # Close pinholes: a cell counts as roof when it or a neighbour holds a building return.
    pad = np.pad(occ, 1)
    roofed = sum(pad[1 + a : 1 + a + shape[0], 1 + b : 1 + b + shape[1]] for a in (-1, 0, 1) for b in (-1, 0, 1)) >= 2
    real = [b for b in found if results[b['id']]['area'] >= 4]
    owner = raster(real, cell, shape, s_min, d_min)

    def at(grid, s, d):
        r, c = ((s - s_min) / cell).astype(int), ((d - d_min) / cell).astype(int)
        good = (r >= 0) & (r < shape[0]) & (c >= 0) & (c < shape[1])
        out = np.zeros(len(r), dtype=grid.dtype)
        out[good] = grid[r[good], c[good]]
        return out

    steps = np.arange(-3.0, 3.01, cell)
    for n, b in enumerate(real):
        out = results[b['id']]
        if out.get('status') != 'measured':
            continue
        ring = b['ring']
        mine = owner == n
        cells = int(mine.sum())
        if cells:
            out['cover'] = round(int((occ & mine).sum()) / cells, 2)
        turn = 1.0 if (ring[:, 0] * np.roll(ring[:, 1], -1) - np.roll(ring[:, 0], -1) * ring[:, 1]).sum() > 0 else -1.0
        normals, offsets = [], []
        for a, c in zip(ring, np.roll(ring, -1, axis=0)):
            run = c - a
            length = float(np.hypot(*run))
            if length < 2.5:
                continue
            along = run / length
            normal = np.array([along[1], -along[0]]) * turn
            for t in np.arange(1.0, length - 0.99, 0.5):
                p = a + along * t
                line_s, line_d = p[0] + normal[0] * steps, p[1] + normal[1] * steps
                # Only where the wall faces open ground: no other outline within 3 m outside it.
                owners = at(owner, line_s[steps > 0.3], line_d[steps > 0.3])
                if ((owners >= 0) & (owners != n)).any():
                    continue
                roof = at(roofed, line_s, line_d).astype(float)
                best, where = 0.0, None
                for k in range(4, len(steps) - 4):
                    contrast = roof[k - 4 : k].mean() - roof[k : k + 4].mean()
                    if contrast > best:
                        best, where = contrast, steps[k]
                if where is not None and best >= 0.75:
                    normals.append(normal)
                    offsets.append(where)
        out['edge_samples'] = len(offsets)
        if len(offsets) < 12:
            continue
        normals, target = np.array(normals), np.array(offsets)
        design = np.column_stack([normals, np.ones(len(target))])
        # Ridge: with walls facing one way only, a shift cannot be told from an overhang, and the
        # answer then stays near no shift and a usual eave of half a metre.
        prior = np.array([0.0, 0.0, 0.5])
        keep = np.ones(len(target), dtype=bool)
        for _ in range(3):
            weight = 0.08 * keep.sum()
            lhs = design[keep].T @ design[keep] + weight * np.eye(3)
            coef = np.linalg.solve(lhs, design[keep].T @ target[keep] + weight * prior)
            resid = target - design @ coef
            keep = np.abs(resid) <= max(0.5, 2 * float(np.std(resid[keep])))
            if keep.sum() < 12:
                break
        shift = coef[:2]
        size = float(np.hypot(*shift))
        # The shift counts only when walls on both sides of the building were read along its direction.
        facing = normals[keep] @ (shift / size) if size > 1e-6 else np.zeros(int(keep.sum()))
        both = int((facing > 0.5).sum()) >= 4 and int((facing < -0.5).sum()) >= 4
        out['eaves'] = round(float(coef[2]), 2)
        out['edge_rms'] = round(float(np.sqrt(np.mean(resid[keep] ** 2))), 2)
        out['edge_both_sides'] = bool(both)
        if both:
            out['shift'] = [round(float(shift[0]), 2), round(float(shift[1]), 2)]
            out['off'] = round(size, 2)
    # Building returns outside every outline: a building the outline layers do not have.
    covered = raster(real, cell, shape, s_min, d_min, grow=1.5) >= 0
    coarse = occ & ~covered
    half = coarse[: shape[0] // 2 * 2, : shape[1] // 2 * 2].reshape(shape[0] // 2, 2, shape[1] // 2, 2).sum(axis=(1, 3)) >= 2
    missing = []
    for group in blobs(half):
        area = len(group) * (2 * cell) ** 2
        if area < 30:
            continue
        rows, cols = np.array(group).T
        s, d = s_min + (rows.mean() + 0.5) * 2 * cell, d_min + (cols.mean() + 0.5) * 2 * cell
        if not (SCOPE['s'][0] <= s <= SCOPE['s'][1] and SCOPE['d'][0] <= d <= SCOPE['d'][1]):
            continue
        lon, lat = lonlat_of(*unstreet(s, d))
        missing.append({'at': [round(lon, 7), round(lat, 7)], 's': round(float(s), 1), 'd': round(float(d), 1), 'area': round(area, 1), 'cells': [[int(r), int(c)] for r, c in group] if area >= 60 else None})
    print(len(missing), 'groups of building returns lie outside every outline')
    return {'missing': missing, 'missing_grid': {'cell': 2 * cell, 's': s_min, 'd': d_min}}


def canopy(found, results, S, D, H, CLS, OF):
    """Tree crowns from the returns above the ground that are not buildings: where each crown tops
    out, how tall it stands and how wide it spreads. One-metre squares."""
    cell = 1.0
    s_min, d_min = SCOPE['s'][0] - MARGIN, SCOPE['d'][0] - MARGIN
    shape = (int((SCOPE['s'][1] - SCOPE['s'][0] + 2 * MARGIN) / cell) + 1, int((SCOPE['d'][1] - SCOPE['d'][0] + 2 * MARGIN) / cell) + 1)
    i, j = ((S - s_min) / cell).astype(int), ((D - d_min) / cell).astype(int)
    ok = (i >= 0) & (i < shape[0]) & (j >= 0) & (j < shape[1])
    # Ground level in 4 m squares, spread into the squares that have no ground return.
    coarse = 4
    gshape = (shape[0] // coarse + 1, shape[1] // coarse + 1)
    g = ok & (CLS == 2)
    total, n = np.zeros(gshape), np.zeros(gshape)
    np.add.at(total, (i[g] // coarse, j[g] // coarse), H[g])
    np.add.at(n, (i[g] // coarse, j[g] // coarse), 1)
    ground = np.where(n > 0, total / np.maximum(n, 1), np.nan)
    for _ in range(40):
        gaps = np.isnan(ground)
        if not gaps.any():
            break
        pad = np.pad(ground, 1, constant_values=np.nan)
        around = np.stack([pad[1:-1, :-2], pad[1:-1, 2:], pad[:-2, 1:-1], pad[2:, 1:-1]])
        with np.errstate(all='ignore'):
            fill = np.nanmean(around, axis=0)
        ground[gaps] = fill[gaps]
    ground = np.nan_to_num(ground, nan=float(np.nanmedian(ground)))
    above = H - ground[np.clip(i // coarse, 0, gshape[0] - 1), np.clip(j // coarse, 0, gshape[1] - 1)]
    # Leaves and branches give more than one return. Roofs, cars and poles mostly give one.
    green = ok & (CLS == 1) & (OF >= 2) & (above >= 2.5) & (above < 35)
    top = np.zeros(shape, dtype=np.float32)
    hits = np.zeros(shape, dtype=np.int32)
    np.maximum.at(top, (i[green], j[green]), above[green].astype(np.float32))
    np.add.at(hits, (i[green], j[green]), 1)
    real = [b for b in found if results[b['id']]['area'] >= 4]
    roofs = raster(real, cell, shape, s_min, d_min) >= 0
    crown = (hits >= 3) & (top >= 3.0)
    # A crown over a roof counts only where it stands well clear of that roof.
    height = np.where(crown, top, 0.0)
    pad = np.pad(height, 1)
    smooth = sum(pad[1 + a : 1 + a + shape[0], 1 + b : 1 + b + shape[1]] for a in (-1, 0, 1) for b in (-1, 0, 1)) / 9
    r = 3
    pad = np.pad(smooth, r)
    peak = np.ones(shape, dtype=bool)
    for a in range(-r, r + 1):
        for b in range(-r, r + 1):
            if (a or b) and a * a + b * b <= r * r:
                peak &= smooth >= pad[r + a : r + a + shape[0], r + b : r + b + shape[1]]
    peak &= crown & (smooth >= 2.5) & ~roofs
    tops = sorted(zip(*np.nonzero(peak)), key=lambda t: -top[t])
    kept = []
    for t in tops:
        if all((t[0] - k[0]) ** 2 + (t[1] - k[1]) ** 2 >= 9 for k in kept):
            kept.append(t)
    if not kept:
        return []
    centres = np.array(kept, dtype=float)
    cells = np.column_stack(np.nonzero(crown & ~roofs)).astype(float)
    spread = np.zeros(len(kept))
    for start in range(0, len(cells), 20000):
        part = cells[start : start + 20000]
        dist = np.hypot(part[:, None, 0] - centres[None, :, 0], part[:, None, 1] - centres[None, :, 1])
        nearest = dist.argmin(axis=1)
        close = dist[np.arange(len(part)), nearest] <= 9
        np.add.at(spread, nearest[close], 1)
    trees = []
    for (a, b), cells_of in zip(kept, spread):
        s, d = s_min + (a + 0.5) * cell, d_min + (b + 0.5) * cell
        if not (SCOPE['s'][0] <= s <= SCOPE['s'][1] and SCOPE['d'][0] <= d <= SCOPE['d'][1]):
            continue
        lon, lat = lonlat_of(*unstreet(s, d))
        trees.append({'at': [round(lon, 7), round(lat, 7)], 's': round(float(s), 1), 'd': round(float(d), 1), 'height': round(float(top[a, b]), 1), 'radius': round(float(min(9.0, max(1.0, math.sqrt(max(cells_of, 1) / math.pi)))), 1)})
    print(len(trees), 'tree crowns')
    return trees


def section(S, D, H, CLS, I):
    """The boulevard's cross-section from ground returns, every 5 m: where the asphalt ends at
    the gutter, and where the kerb stands behind the parking bays."""
    ground = (CLS == 2) & (np.abs(D) <= 30)
    S, D, H, I = S[ground], D[ground], H[ground], I[ground]
    edges = np.arange(-30, 30.01, 0.25)
    mid = (edges[:-1] + edges[1:]) / 2
    rows = []
    for station in np.arange(10, LENGTH - 5, 5.0):
        a, b = np.searchsorted(S, [station - 2.5, station + 2.5])
        which = np.digitize(D[a:b], edges) - 1
        order = np.argsort(which, kind='stable')
        which, hh = which[order], H[a:b][order]
        lo, hi = np.searchsorted(which, np.arange(len(mid))), np.searchsorted(which, np.arange(len(mid)), side='right')
        h = np.array([np.median(hh[i:j]) if j - i >= 5 else np.nan for i, j in zip(lo, hi)])
        row = {'s': float(station)}
        for side, name in ((-1, 'west'), (1, 'east')):
            cells = sorted((k for k in range(len(mid)) if side * mid[k] > 5), key=lambda k: side * mid[k])
            low = [k for k in cells if 6 <= side * mid[k] <= 11 and np.isfinite(h[k])]
            if len(low) < 12:
                row[name] = None
                continue
            gutter = side * mid[min(low, key=lambda k: h[k])]
            kerb, rise = None, 0.055
            for n in range(len(cells) - 2):
                k0, k2 = cells[n], cells[n + 2]
                at = side * mid[cells[n + 1]]
                if gutter <= at <= gutter + 8 and np.isfinite(h[k0]) and np.isfinite(h[k2]) and h[k2] - h[k0] > rise:
                    rise, kerb = float(h[k2] - h[k0]), float(at)
            row[name] = {'gutter': round(float(gutter), 2), 'kerb': None if kerb is None else round(kerb, 2), 'rise': round(rise, 2) if kerb else None}
        rows.append(row)

    def typical(name, key, a, b):
        values = [r[name][key] for r in rows if r[name] and r[name][key] is not None and a <= r['s'] < b]
        return round(float(np.median(values)), 2) if values else None

    blocks = (('200', 40, 150), ('300', 200, 330))
    summary = {f'{name}_{label}_{key}': typical(name, key, a, b) for name in ('west', 'east') for label, a, b in blocks for key in ('gutter', 'kerb')}
    out = {
        'source': {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'url': LIDAR_URL, 'rights': 'Public domain (U.S. Geological Survey).', 'research': 'src-3205'},
        'section': {
            'method': 'Median ground-return height in 0.25 m strips across the street, in 5 m lengths. The gutter is the lowest strip 6 to 11 m from the centreline. The kerb is the largest rise of more than 5.5 cm over half a metre within 8 m behind the gutter; where there is none, the parking apron is flush with the walk.',
            'date': '2025',
            'confidence': 'estimated',
            'summary': summary,
            'stations': rows,
        },
    }
    (CACHE / 'street-section.json').write_text(json.dumps(out))
    print('street section (m from the centreline):', summary)


def measure():
    path = CACHE / 'lidar-scope.npz'
    if not path.exists():
        raise SystemExit('Run `scripts/scene/lidar.py crop` first.')
    data = np.load(path)
    order = np.argsort(data['s'], kind='stable')
    S, D, H = data['s'][order], data['d'][order], data['h'][order]
    CLS, RET, OF = data['cls'][order], data['ret'][order], data['of'][order]

    def near(s0, s1, d0, d1):
        a, b = np.searchsorted(S, [s0, s1])
        return np.nonzero((D[a:b] >= d0) & (D[a:b] <= d1))[0] + a

    found = footprints()
    results = {}

    def one(b):
        ring = b['ring']
        (s0, d0), (s1, d1) = ring.min(axis=0), ring.max(axis=0)
        idx = near(s0 - 20, s1 + 20, d0 - 20, d1 + 20)
        pts = np.column_stack([S[idx], D[idx]]).astype(float)
        out = {'id': b['id'], 'city': b['city'], 'area': round(area_of(ring), 1), 'points': 0}
        if b.get('osm'):
            out['osm'] = b['osm']
        results[b['id']] = out
        if out['area'] < 4:
            out['status'] = 'not a building: under 4 square metres'
            return
        if not len(idx):
            out['status'] = 'no lidar returns'
            return
        box = (pts[:, 0] >= s0) & (pts[:, 0] <= s1) & (pts[:, 1] >= d0) & (pts[:, 1] <= d1)
        inside = np.zeros(len(idx), dtype=bool)
        inside[box] = within(pts[box], ring)
        for hole in b['holes']:
            inside[box] &= ~within(pts[box], hole)
        # Ground: class 2 returns 2 to 20 m outside the outline.
        ground = CLS[idx] == 2
        gpts = pts[ground & ~inside]
        around = np.array([])
        if len(gpts):
            gd = edge_distance(gpts, ring)
            around = H[idx][ground & ~inside][(gd >= 2) & (gd <= 20)]
        if len(around) < 30:
            out['status'] = 'no ground returns around the outline'
            return
        base = float(np.median(around))
        out['ground'] = round(base, 2)
        out['ground_points'] = int(len(around))
        ins = np.nonzero(inside)[0]
        edge = edge_distance(pts[ins], ring)
        cls = CLS[idx][ins]
        high = H[idx][ins] - base
        last = RET[idx][ins] == OF[idx][ins]
        # Roof: building-class returns inside the outline. Small outlines keep those nearer the edge.
        inset = 0.75 if out['area'] >= 40 else 0.3
        roof = (cls == 6) & (edge >= inset)
        method = 'building-class returns'
        need = max(20, 0.5 * out['area'])
        if roof.sum() < need:
            # Not classed as a building, often under trees: last returns well above the ground.
            roof = (cls != 2) & (cls != 7) & (cls != 9) & (cls != 18) & last & (edge >= inset) & (high > 2)
            method = 'last returns above 2 m'
            need = max(20, 0.25 * out['area'])
        out['points'] = int(roof.sum())
        out['density'] = round(float(roof.sum()) / max(out['area'], 1), 1)
        out['method'] = method
        if roof.sum() < need or (method != 'building-class returns' and out['density'] < 8):
            # A few scattered returns over an outline are branches, not a roof.
            out['status'] = 'no roof in the lidar'
            return
        deck_zone = roof & (edge >= 2.25)
        deck = float(np.median(high[deck_zone])) if deck_zone.sum() >= 20 else float(np.median(high[roof]))
        # A parapet: a fair share of the returns along the outline stand 0.2 to 1.8 m above the deck.
        # Higher returns there belong to a taller neighbour on a shared wall.
        rim = (cls == 6) & (edge < 1.0) & (high > 1.5) & (high < deck + 1.8)
        raised = rim & (high >= deck + 0.2)
        lip = None
        if rim.sum() >= 20:
            lip = float(np.median(high[raised])) - deck if raised.sum() >= 0.25 * rim.sum() else 0.0
        form = roof_form(pts[ins][roof], high[roof], edge[roof], ring, lip)
        out.update({k: (round(v, 2) if isinstance(v, float) else v) for k, v in form.items()})
        out['status'] = 'measured'
        if b['village']:
            out['units'] = rooftop(pts[ins], high, edge, cls, last, form)

    for b in found:
        one(b)
    # Roofs that no outline layer has: trace them from the lidar itself and measure them too.
    first = registration(found, results, S, D, CLS)
    grid = first['missing_grid']
    for group in first['missing']:
        if not group.get('cells'):
            continue
        ring = trace(group['cells'], grid['cell'], grid['s'], grid['d'])
        if len(ring) < 3 or area_of(ring) < 40:
            continue
        name = f"lid-{int(round(group['s'])):+04d}{int(round(group['d'])):+04d}"
        lon, lat = lonlat_of(*unstreet(ring[:, 0], ring[:, 1]))
        closed = [[round(float(x), 7), round(float(y), 7)] for x, y in zip(lon, lat)]
        b = {'id': name, 'city': None, 'lidar': True, 'rings': [closed + closed[:1]], 'ring': ring, 'holes': [], 'village': False}
        found.append(b)
        one(b)
        results[name]['traced'] = closed + closed[:1]
    extra = registration(found, results, S, D, CLS)
    trees = canopy(found, results, S, D, H, CLS, OF)
    section(S, D, H, CLS, data['i'][order])
    atlas = Path('public/atlas.json')
    osm_date = json.loads(atlas.read_text())['sources'][0]['timestamp'][:10] if atlas.exists() else None
    for group in extra['missing']:
        group.pop('cells', None)
    (CACHE / 'lidar-heights.json').write_text(json.dumps({'epoch': '2025', 'tiles': [t.name for t in TILES], 'source': LIDAR_URL, 'osm_date': osm_date, 'buildings': results, **extra}, indent=1))
    (CACHE / 'lidar-canopy.json').write_text(json.dumps({'epoch': '2025', 'trees': trees}))
    kinds = {}
    for r in results.values():
        key = r.get('type', r.get('status'))
        kinds[key] = kinds.get(key, 0) + 1
    print(len(results), 'outlines ·', kinds)


def _has_pyproj():
    try:
        import pyproj  # noqa: F401

        return True
    except ImportError:
        return False


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'crop':
        crop()
    elif what == 'measure':
        measure()
    elif what == 'check':
        # Round trip of the projection on the boulevard's north end.
        e, n = to_plane(*NORTH)
        lon, lat = to_lonlat(np.array([e]), np.array([n]))
        print('plane', round(e / FTUS, 2), round(n / FTUS, 2), 'ftUS · back', lon[0], lat[0], 'error', abs(lon[0] - NORTH[0]) * KX, abs(lat[0] - NORTH[1]) * KZ)
    else:
        raise SystemExit(__doc__)
