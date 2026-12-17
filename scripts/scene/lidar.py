"""Measure the 2026 scene from the USGS 3DEP 2025 lidar tiles cached in .local/scene/lidar.

  python scripts/scene/lidar.py crop        cut both tiles to the scene and cache the points
  python scripts/scene/lidar.py measure     heights, roof forms, kerbs and outline checks

For the rest of Davis Islands, outside the Village blocks:

  python scripts/scene/lidar.py crop island      file every tile's returns around the island's outlines
  python scripts/scene/lidar.py measure island   heights, roof forms and outline checks, block by block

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


def registration(found, results, S, D, CLS, frame=None, own=None, inside=None, cells_from=60):
    """How well each outline sits on the lidar building returns, and building returns with no outline.
    By default the ground is the Village blocks. For another piece of ground pass `frame` (its first
    station and offset and its size in quarter-metre cells), `own` (the outlines to check, by id; the
    rest only mark ground as taken) and `inside` (whether a station and offset belong to the piece).
    A roof with no outline comes with its grid cells when it covers `cells_from` square metres or more.

    Along every wall that faces open ground, the edge of the roof is found in the lidar and its
    distance from the outline is noted. A building drawn in the wrong place shows opposite signs on
    opposite walls; eaves and canopies show the same sign all round. The two are separated by
    least squares: `shift` is how far the roof lies from the outline, `eaves` how far it overhangs."""
    cell = 0.25
    if frame:
        s_min, d_min, shape = frame
    else:
        s_min, d_min = SCOPE['s'][0] - MARGIN, SCOPE['d'][0] - MARGIN
        shape = (int((SCOPE['s'][1] - SCOPE['s'][0] + 2 * MARGIN) / cell) + 1, int((SCOPE['d'][1] - SCOPE['d'][0] + 2 * MARGIN) / cell) + 1)
    if inside is None:
        inside = lambda s, d: SCOPE['s'][0] <= s <= SCOPE['s'][1] and SCOPE['d'][0] <= d <= SCOPE['d'][1]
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
        if out.get('status') != 'measured' or (own is not None and b['id'] not in own):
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
        if not inside(s, d):
            continue
        lon, lat = lonlat_of(*unstreet(s, d))
        missing.append({'at': [round(lon, 7), round(lat, 7)], 's': round(float(s), 1), 'd': round(float(d), 1), 'area': round(area, 1), 'cells': [[int(r), int(c)] for r, c in group] if area >= cells_from else None})
    if frame is None:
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


# The lengths of boulevard between the three brick crossings, where its section and paint are read.
BLOCKS = ((9.5, 164.6), (183.9, 337.1))


def section(S, D, H, CLS, I):
    """The boulevard's cross-section from ground returns, every 2 m: the gutter where the
    carriageway is lowest, and the kerb, if there is one, where the ground first steps up
    behind it. Returns the cleaned rows."""
    ground = (CLS == 2) & (np.abs(D) <= 22)
    S, D, H = S[ground], D[ground], H[ground]
    step = 0.25
    edges = np.arange(3.0, 20.01, step)
    mid = (edges[:-1] + edges[1:]) / 2
    stations = np.concatenate([np.arange(a + 0.5, b, 2.0) for a, b in BLOCKS])
    raw = {-1: [], 1: []}
    for station in stations:
        a, b = np.searchsorted(S, [station - 1.0, station + 1.0])
        for side in (-1, 1):
            d, h = side * D[a:b], H[a:b]
            which = np.digitize(d, edges) - 1
            hh = np.full(len(mid), np.nan)
            for j in range(len(mid)):
                mine = h[which == j]
                if len(mine) >= 4:
                    hh[j] = np.median(mine)
            seen = np.isfinite(hh[(mid > 4) & (mid < 14)]).mean()
            low = [j for j in range(len(mid)) if 7.5 <= mid[j] <= 10.5 and np.isfinite(hh[j])]
            if seen < 0.6 or len(low) < 6:
                raw[side].append(None)
                continue
            g = min(low, key=lambda j: hh[j])
            kerb = rise = None
            for j in range(max(1, g - 2), len(mid) - 2):
                if mid[j] > 14.5:
                    break
                if np.isfinite(hh[j - 1]) and np.isfinite(hh[j + 1]) and hh[j + 1] - hh[j - 1] > 0.06:
                    after = hh[j + 1 : j + 4]
                    kerb, rise = float(mid[j]), float(np.nanmax(after) - hh[j - 1])
                    break
            raw[side].append({'gutter': float(mid[g]), 'kerb': kerb, 'rise': rise})

    # Clean each side along the street: one stray reading between two that agree gives way, and
    # a run of like readings shares its median offset. Stations hidden by trees take their
    # neighbours' reading and are marked as not seen.
    def kind(r):
        return None if r is None else 0 if r['kerb'] is None else 1 if r['kerb'] <= 10.6 else 2

    rows = [{'s': round(float(st), 1)} for st in stations]
    for side, name in ((-1, 'west'), (1, 'east')):
        kinds = [kind(r) for r in raw[side]]
        for i in range(1, len(kinds) - 1):
            if kinds[i - 1] is not None and kinds[i - 1] == kinds[i + 1] and kinds[i] != kinds[i - 1] and abs(stations[i + 1] - stations[i - 1]) < 5:
                kinds[i] = kinds[i - 1]
                if raw[side][i] is not None and kinds[i] == 0:
                    raw[side][i]['kerb'] = raw[side][i]['rise'] = None
                elif raw[side][i] is None or raw[side][i]['kerb'] is None or kind(raw[side][i]) != kinds[i]:
                    raw[side][i] = None
        known = [i for i, k in enumerate(kinds) if k is not None]
        filled = [kinds[min(known, key=lambda j: abs(j - i))] if kinds[i] is None else kinds[i] for i in range(len(kinds))]
        i = 0
        while i < len(filled):
            j = i
            while j + 1 < len(filled) and filled[j + 1] == filled[i] and stations[j + 1] - stations[j] < 3:
                j += 1
            members = [raw[side][k] for k in range(i, j + 1) if raw[side][k] is not None and kind(raw[side][k]) == filled[i]]
            kerb = round(float(np.median([m['kerb'] for m in members])), 2) if filled[i] and members else None
            rise = round(float(np.median([m['rise'] for m in members])), 2) if filled[i] and members else None
            for k in range(i, j + 1):
                around = [raw[side][n]['gutter'] for n in range(max(0, k - 2), min(len(filled), k + 3)) if raw[side][n] is not None and abs(stations[n] - stations[k]) < 5]
                gutter = round(float(np.median(around)), 2) if around else 9.1
                # A kerb never stands inside the gutter line.
                rows[k][name] = {'gutter': min(gutter, kerb) if kerb else gutter, 'kerb': kerb, 'rise': rise, 'seen': raw[side][k] is not None}
            i = j + 1

    def typical(name, key, a, b):
        values = [r[name][key] for r in rows if r[name][key] is not None and a <= r['s'] < b]
        return round(float(np.median(values)), 2) if values else None

    def share(name, test, a, b):
        mine = [r[name] for r in rows if a <= r['s'] < b]
        return round(sum(1 for m in mine if test(m)) / len(mine), 2)

    blocks = (('200', 40, 150), ('300', 200, 330))
    summary = {f'{name}_{label}_{key}': typical(name, key, a, b) for name in ('west', 'east') for label, a, b in blocks for key in ('gutter', 'kerb')}
    summary.update({f'{name}_{label}_flush': share(name, lambda m: m['kerb'] is None, a, b) for name in ('west', 'east') for label, a, b in blocks})
    print('street section (m from the centreline):', summary)
    return {
        'method': 'Median ground-return height in 0.25 m strips across the street, in 2 m lengths between the brick crossings. The gutter is the lowest strip 7.5 to 10.5 m from the centreline. The kerb is the first rise of more than 6 cm over half a metre behind it; where there is none, the paving runs flush up to the walk. A lone reading between two that agree is dropped, and each run shares its median.',
        'date': '2025',
        'confidence': 'estimated',
        'summary': summary,
        'stations': rows,
    }


def paint(S, D, CLS, I):
    """Straight paint lines on the carriageway, read from lidar intensity: lane lines, stall
    stripes and hatching. Fresh paint returns far more light than asphalt. Each line is found
    with a Hough transform over the bright ground returns, fitted, and cut where bare asphalt
    shows it has stopped. Where trees hide the ground a line is carried across the gap."""
    bright_at, reach, res = 50000, 10.9, 0.15
    # A line is read in half-metre lengths: long enough that paint 10 cm wide is all but sure to be hit.
    CUT = 0.5
    thetas = np.radians(np.arange(0.0, 180.0, 1.0))
    cos, sin = np.cos(thetas), np.sin(thetas)
    every = np.arange(len(thetas))
    found = []
    for a, b in ((BLOCKS[0][0] + 2.5, BLOCKS[0][1] - 2.5), (BLOCKS[1][0] + 2.5, BLOCKS[1][1] - 2.5)):
        lo, hi = np.searchsorted(S, [a, b])
        ground = (CLS[lo:hi] == 2) & (np.abs(D[lo:hi]) <= reach)
        gs, gd, gi = S[lo:hi][ground], D[lo:hi][ground], I[lo:hi][ground]
        # Bright means bright for the ground it lies on: concrete returns more light than asphalt.
        # The ground's own level is the lower third of its cell, so a cell half full of paint still reads as asphalt.
        cell = np.floor((gs - a) / 2).astype(np.int64) * 64 + np.floor((gd + 12) / 2).astype(np.int64)
        order = np.argsort(cell, kind='stable')
        ground_level = np.empty(len(gi))
        for group in np.split(order, np.flatnonzero(np.diff(cell[order])) + 1):
            ground_level[group] = np.percentile(gi[group], 30)
        lit = gi >= np.maximum(bright_at, ground_level + 12000)
        x, y = gs[lit], gd[lit]
        rho = x[:, None] * cos + y[:, None] * sin
        base = rho.min()
        idx = ((rho - base) / res).astype(np.int64)
        width = int(idx.max()) + 2
        acc = np.zeros((len(thetas), width), np.int32)
        np.add.at(acc, (np.broadcast_to(every, idx.shape), idx), 1)
        alive = np.ones(len(x), bool)
        dead = np.zeros((len(thetas), width - 1), bool)
        for _ in range(4000):
            pair = acc[:, :-1] + acc[:, 1:]
            pair[dead] = 0
            t, j = np.unravel_index(int(pair.argmax()), pair.shape)
            if pair[t, j] < 9:
                break
            # The line through the peak, then fitted to the returns that lie on it.
            ux, uy = -sin[t], cos[t]
            cx, cy = (base + (j + 1) * res) * cos[t], (base + (j + 1) * res) * sin[t]
            for grip in (0.22, 0.16, 0.14):
                off = (x - cx) * -uy + (y - cy) * ux
                on = alive & (np.abs(off) <= grip)
                if on.sum() < 6:
                    break
                cx, cy = x[on].mean(), y[on].mean()
                _, _, v = np.linalg.svd(np.column_stack([x[on] - cx, y[on] - cy]), full_matrices=False)
                ux, uy = v[0]
            off = (x - cx) * -uy + (y - cy) * ux
            along = (x - cx) * ux + (y - cy) * uy
            on = alive & (np.abs(off) <= 0.14)
            took = np.zeros(len(x), bool)
            if on.sum() >= 6:
                goff = (gs - cx) * -uy + (gd - cy) * ux
                gall = (gs - cx) * ux + (gd - cy) * uy
                galong = gall[np.abs(goff) <= 0.14]
                t0 = along[on].min()
                n = int((along[on].max() - t0) / CUT) + 1
                marks = np.bincount(((along[on] - t0) / CUT).astype(int), minlength=n)
                inside = (galong >= t0) & (galong < t0 + n * CUT)
                shown = np.bincount(((galong[inside] - t0) / CUT).astype(int), minlength=n)
                # Along the street a line may pass under a whole tree; across it, only a branch.
                level = abs(uy) < 0.05
                bridge = 60 if level else 10
                k = 0
                while k < n:
                    if not marks[k]:
                        k += 1
                        continue
                    end, bare, hidden, m = k, 0, 0, k + 1
                    while m < n:
                        if marks[m]:
                            end, bare, hidden = m, 0, 0
                        elif shown[m] >= 2:
                            bare += 1
                            if bare > 1:
                                break
                        else:
                            hidden += 1
                            if hidden > bridge:
                                break
                        m += 1
                    span = on & (along >= t0 + k * CUT) & (along < t0 + (end + 1) * CUT)
                    length = float(along[span].max() - along[span].min()) if span.any() else 0.0
                    painted = int((marks[k : end + 1] > 0).sum())
                    seen = int(((marks[k : end + 1] > 0) | (shown[k : end + 1] >= 2)).sum())
                    # A true line is paint nearly all the way. One that only crosses other lines is not.
                    if length >= 1.5 and painted / max(seen, 1) >= 0.75 and span.sum() / length >= 4:
                        t1, t2 = float(along[span].min()), float(along[span].max())
                        # Paint stands out from the ground on both sides of it. The edge of a
                        # concrete apron is bright on one side only, and is not paint.
                        here = (gall >= t1) & (gall <= t2)
                        core = np.median(gi[here & (np.abs(goff) <= 0.1)]) if (here & (np.abs(goff) <= 0.1)).sum() >= 5 else 0
                        flanks = [gi[here & (side * goff >= 0.45) & (side * goff <= 0.95)] for side in (-1, 1)]
                        if any(len(f) >= 8 and core - np.median(f) < 8000 for f in flanks):
                            k = end + 1
                            continue
                        band = alive & (np.abs(off) <= 0.42) & (along >= t1) & (along <= t2)
                        wide = float(min(0.6, max(0.1, 3.46 * np.std(off[band]))))
                        take = alive & (np.abs(off) <= max(0.2, wide / 2 + 0.07)) & (along >= t1 - 0.1) & (along <= t2 + 0.1)
                        took |= take
                        shift = float(off[take].mean())
                        p1 = (cx + ux * t1 - uy * shift, cy + uy * t1 + ux * shift)
                        p2 = (cx + ux * t2 - uy * shift, cy + uy * t2 + ux * shift)
                        found.append({'a': p1, 'b': p2, 'width': round(wide, 2), 'hidden': round(1 - seen / (end - k + 1), 2)})
                    k = end + 1
            if took.any():
                alive &= ~took
                np.subtract.at(acc, (np.broadcast_to(every, idx[took].shape), idx[took]), 1)
            else:
                dead[t, j] = True
    # Lines that run with the street come out in pieces, because a long line is never quite
    # straight. Pieces on the same line, less than 6 m apart, are joined end to end.
    found = [dict(f, a=min(f['a'], f['b']), b=max(f['a'], f['b'])) for f in found]
    level = sorted((f for f in found if abs(f['b'][1] - f['a'][1]) < 0.035 * (f['b'][0] - f['a'][0])), key=lambda f: f['a'][0])
    for f in level:
        if f.get('gone'):
            continue
        while True:
            nxt = [g for g in level if g is not f and not g.get('gone') and -1.0 <= g['a'][0] - f['b'][0] <= 6.0 and abs(g['a'][1] - f['b'][1]) <= 0.3 and g['b'][0] > f['b'][0]]
            if not nxt:
                break
            g = min(nxt, key=lambda g: g['a'][0])
            if any(a <= f['b'][0] <= b for a, b in BLOCKS) != any(a <= g['a'][0] <= b for a, b in BLOCKS):
                break
            f['hidden'] = round(max(f['hidden'], g['hidden']), 2)
            f['width'] = round((f['width'] + g['width']) / 2, 2)
            f['b'] = g['b']
            g['gone'] = True
    found = [f for f in found if not f.get('gone') and np.hypot(f['b'][0] - f['a'][0], f['b'][1] - f['a'][1]) >= 1.5]
    lines = []
    for f in sorted(found, key=lambda f: (min(f['a'][0], f['b'][0]), f['a'][1])):
        (s1, d1), (s2, d2) = sorted((f['a'], f['b']))
        lines.append({
            # In double precision: a single-precision longitude is only good to 0.75 m.
            'line': [[round(float(v), 7) for v in lonlat_of(*unstreet(float(s), float(d)))] for s, d in ((s1, d1), (s2, d2))],
            'width': f['width'],
            'station': [round(float(s1), 2), round(float(s2), 2)],
            'offset': [round(float(d1), 2), round(float(d2), 2)],
            'hidden': f['hidden'],
        })
    slant = [np.degrees(np.arctan2(abs(l['offset'][1] - l['offset'][0]), abs(l['station'][1] - l['station'][0]))) for l in lines if 3.5 <= np.hypot(l['offset'][1] - l['offset'][0], l['station'][1] - l['station'][0]) <= 10]
    slant = [v for v in slant if 25 <= v <= 80]
    print(len(lines), 'paint lines ·', len(slant), 'stall stripes, median angle to the kerb', round(float(np.median(slant)), 1) if slant else None)
    return {
        'method': 'Bright ground returns (intensity of 50,000 or more out of 65,535, and 12,000 above the ground around them) within 10.9 m of the centreline, between the brick crossings. Lines found by a Hough transform, fitted to their returns, and cut where bare asphalt shows between marks. Only lines of 1.5 m or more that are brighter than the ground on both sides are kept. A line is carried across ground hidden by trees. Width from the spread of returns across the line. Curves, arrows and symbols are not traced.',
        'date': '2025',
        'confidence': 'measured',
        'stall_angle': round(float(np.median(slant)), 1) if slant else None,
        'lines': lines,
    }


def street_measure():
    """The street's own measurements: its section and its paint."""
    path = CACHE / 'lidar-scope.npz'
    if not path.exists():
        raise SystemExit('Run `scripts/scene/lidar.py crop` first.')
    data = np.load(path)
    order = np.argsort(data['s'], kind='stable')
    S, D, H, CLS, I = data['s'][order], data['d'][order], data['h'][order], data['cls'][order], data['i'][order]
    out = {
        'source': {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'url': LIDAR_URL, 'rights': 'Public domain (U.S. Geological Survey).', 'research': 'src-3205'},
        'section': section(S, D, H, CLS, I),
        'paint': paint(S, D, CLS, I),
    }
    (CACHE / 'street-section.json').write_text(json.dumps(out))


def survey(b, S, D, H, CLS, RET, OF):
    """One outline against the returns around it, which are sorted by station: the ground beside
    it, the roof inside it, its height and its roof form."""

    def near(s0, s1, d0, d1):
        a, b = np.searchsorted(S, [s0, s1])
        return np.nonzero((D[a:b] >= d0) & (D[a:b] <= d1))[0] + a

    ring = b['ring']
    (s0, d0), (s1, d1) = ring.min(axis=0), ring.max(axis=0)
    idx = near(s0 - 20, s1 + 20, d0 - 20, d1 + 20)
    pts = np.column_stack([S[idx], D[idx]]).astype(float)
    out = {'id': b['id'], 'city': b['city'], 'area': round(area_of(ring), 1), 'points': 0}
    if b.get('osm'):
        out['osm'] = b['osm']
    if out['area'] < 4:
        out['status'] = 'not a building: under 4 square metres'
        return out
    if not len(idx):
        out['status'] = 'no lidar returns'
        return out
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
        return out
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
        return out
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
    return out


def measure():
    path = CACHE / 'lidar-scope.npz'
    if not path.exists():
        raise SystemExit('Run `scripts/scene/lidar.py crop` first.')
    data = np.load(path)
    order = np.argsort(data['s'], kind='stable')
    S, D, H = data['s'][order], data['d'][order], data['h'][order]
    CLS, RET, OF = data['cls'][order], data['ret'][order], data['of'][order]
    found = footprints()
    results = {}
    for b in found:
        results[b['id']] = survey(b, S, D, H, CLS, RET, OF)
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
        results[name] = survey(b, S, D, H, CLS, RET, OF)
        results[name]['traced'] = closed + closed[:1]
    extra = registration(found, results, S, D, CLS)
    trees = canopy(found, results, S, D, H, CLS, OF)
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


# ── The rest of the island ──
# Outside the Village blocks, Davis Islands is measured the same way: the same outlines in the same
# order, the same ground and roof rules, the same checks. Its returns come from the tiles above and
# the others the island lies on. They are kept on disk in squares, one folder a tile, and read back
# a block at a time, so the whole island is never in memory at once.
ISLAND = CACHE / 'island'
# The squares the island's returns are filed in, and the blocks it is measured in, in metres. Both
# count from CORNER, a station and offset north-west of the whole island.
SQUARE, BLOCK = 200.0, 400.0
CORNER = (-1600.0, -1800.0)
EXTENT = (4000.0, 2200.0)
POINT = np.dtype([('s', '<f4'), ('d', '<f4'), ('h', '<f4'), ('cls', 'u1'), ('ret', 'u1'), ('of', 'u1')])


def in_village(s, d):
    """Whether a station and offset lie in the Village blocks, which have their own data file."""
    return SCOPE['s'][0] <= s <= SCOPE['s'][1] and SCOPE['d'][0] <= d <= SCOPE['d'][1]


def cells_of(ring, cell, s_min, d_min, shape, holes=()):
    """Rows and columns of the grid cells whose middles lie inside an outline."""
    (s0, d0), (s1, d1) = ring.min(axis=0) - cell, ring.max(axis=0) + cell
    a0, a1 = max(0, int((s0 - s_min) / cell)), min(shape[0], int((s1 - s_min) / cell) + 1)
    c0, c1 = max(0, int((d0 - d_min) / cell)), min(shape[1], int((d1 - d_min) / cell) + 1)
    if a0 >= a1 or c0 >= c1:
        return np.zeros(0, dtype=int), np.zeros(0, dtype=int)
    rows, cols = np.meshgrid(np.arange(a0, a1), np.arange(c0, c1), indexing='ij')
    centres = np.column_stack([s_min + (rows.ravel() + 0.5) * cell, d_min + (cols.ravel() + 0.5) * cell])
    mask = within(centres, ring)
    for hole in holes:
        mask &= ~within(centres, hole)
    return rows.ravel()[mask], cols.ravel()[mask]


def city_parts(feature):
    """The outlines in one City row, largest first. Nearly every row is a single outline."""
    g = feature['geometry']
    parts = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    return sorted(parts, key=lambda rings: -area_of(ring_street(rings[0])))


def island_footprints():
    """Every outline on Davis Islands outside the Village blocks: the City layer first, then
    OpenStreetMap where the City has no building, to be confirmed or dropped by the lidar.
    Returns them and, apart, the outlines the Village data file already holds, which only mark
    their ground as taken."""
    path = CACHE / 'city-footprints-island.geojson'
    if not path.exists():
        raise SystemExit('Run `scripts/scene/fetch.py footprints island` first.')
    city = json.loads(path.read_text())
    atlas = json.loads(Path('public/atlas.json').read_text())
    shores = [ring_street(r) for r in atlas['land']]
    on_land = lambda mid: any(within(mid[None, :], shore)[0] for shore in shores)
    held = []
    for b in json.loads(Path('data/scene/buildings-2026.json').read_text())['buildings']:
        held.append({'id': b['id'], 'held': True, 'ring': ring_street(b['footprint']['ring']), 'holes': [ring_street(h) for h in b['footprint'].get('holes', [])]})
    found = []
    for f in city['features']:
        # A few City rows are several outlines in one. Each part stands as a building of its own.
        for k, rings in enumerate(city_parts(f)):
            ring = ring_street(rings[0])
            mid = ring.mean(axis=0)
            # Outlines across the water (Harbour Island, Hyde Park) are in the box but not on the island.
            if in_village(*mid) or not on_land(mid):
                continue
            name = f"city-{f['properties']['OBJECTID']}" + (f'-{k + 1}' if k else '')
            found.append({'id': name, 'city': f['properties']['OBJECTID'], 'part': k, 'rings': rings, 'ring': ring, 'holes': [ring_street(r) for r in rings[1:]], 'village': False})
    cell = 0.5
    s_min, d_min = CORNER
    shape = (int(EXTENT[0] / cell), int(EXTENT[1] / cell))
    real = [b for b in found + held if area_of(b['ring']) >= 4]
    covered = raster(real, cell, shape, s_min, d_min) >= 0
    for way in atlas['buildings']:
        ring = ring_street(way['p'])
        if in_village(*ring.mean(axis=0)) or area_of(ring) < 12:
            continue
        rows, cols = cells_of(ring, cell, s_min, d_min, shape)
        if len(rows) and covered[rows, cols].mean() < 0.25:
            found.append({'id': f"osm-{way['id']}", 'city': None, 'osm': way['id'], 'rings': [way['p']], 'ring': ring, 'holes': [], 'village': False})
    for b in found + held:
        b['box'] = (*b['ring'].min(axis=0), *b['ring'].max(axis=0))
    return found, held


def crop_island():
    """Cut every tile to the ground around the island's outlines and file the returns in squares.
    A tile already filed is left alone, so tiles can be added as they arrive."""
    import laspy

    if not TILES:
        raise SystemExit('No tiles in .local/scene/lidar. Run scripts/scene/fetch.py lidar first.')
    found, _ = island_footprints()
    # Kept: every return within 30 m of an island outline, and every building-class return on
    # the island's land, which is how a roof that no outline layer has is found.
    grain = 10.0
    shape = (int(EXTENT[0] / grain), int(EXTENT[1] / grain))
    keep = np.zeros(shape, dtype=bool)
    for b in found:
        s0, d0, s1, d1 = b['box']
        keep[max(0, int((s0 - 30 - CORNER[0]) / grain)) : int((s1 + 30 - CORNER[0]) / grain) + 1, max(0, int((d0 - 30 - CORNER[1]) / grain)) : int((d1 + 30 - CORNER[1]) / grain) + 1] = True
    shores = [{'ring': ring_street(r), 'holes': []} for r in json.loads(Path('public/atlas.json').read_text())['land']]
    shore = raster(shores, grain, shape, *CORNER, grow=20.0) >= 0
    corners = [to_plane(*lonlat_of(*unstreet(s, d))) for s in (CORNER[0], CORNER[0] + EXTENT[0]) for d in (CORNER[1], CORNER[1] + EXTENT[1])]
    e0, e1 = min(c[0] for c in corners) / FTUS, max(c[0] for c in corners) / FTUS
    n0, n1 = min(c[1] for c in corners) / FTUS, max(c[1] for c in corners) / FTUS
    for path in TILES:
        folder = ISLAND / path.stem
        if (folder / 'done.json').exists() and '--again' not in sys.argv:
            print(path.name, 'already filed')
            continue
        if path.with_suffix('.parts').exists():
            print(path.name, 'is still downloading, skipped')
            continue
        if folder.exists():
            for old in folder.iterdir():
                old.unlink()
        folder.mkdir(parents=True, exist_ok=True)
        kept = 0
        with laspy.open(path) as reader:
            header = reader.header
            bounds = [float(header.mins[0]), float(header.mins[1]), float(header.maxs[0]), float(header.maxs[1])]
            seen = 0
            for chunk in reader.chunk_iterator(4_000_000):
                seen += len(chunk)
                east, north = np.asarray(chunk.x), np.asarray(chunk.y)
                near = (east >= e0) & (east <= e1) & (north >= n0) & (north <= n1)
                if near.any():
                    lon, lat = to_lonlat(east[near] * FTUS, north[near] * FTUS)
                    x, z = scene(lon, lat)
                    s, d = street(x + DATUM[0], z - DATUM[1])
                    cls = np.asarray(chunk.classification)[near]
                    i, j = np.floor((s - CORNER[0]) / grain).astype(int), np.floor((d - CORNER[1]) / grain).astype(int)
                    ok = (i >= 0) & (i < shape[0]) & (j >= 0) & (j < shape[1])
                    take = np.zeros(len(s), dtype=bool)
                    take[ok] = keep[i[ok], j[ok]] | ((cls[ok] == 6) & shore[i[ok], j[ok]])
                    rows = np.zeros(int(take.sum()), dtype=POINT)
                    rows['s'], rows['d'] = s[take], d[take]
                    rows['h'] = np.asarray(chunk.z)[near][take] * FTUS
                    rows['cls'] = cls[take]
                    rows['ret'] = np.asarray(chunk.return_number)[near][take]
                    rows['of'] = np.asarray(chunk.number_of_returns)[near][take]
                    square = np.floor((rows['s'] - CORNER[0]) / SQUARE).astype(np.int64) * 1000 + np.floor((rows['d'] - CORNER[1]) / SQUARE).astype(np.int64)
                    order = np.argsort(square, kind='stable')
                    rows, square = rows[order], square[order]
                    for part in np.split(np.arange(len(rows)), np.flatnonzero(np.diff(square)) + 1):
                        if len(part):
                            with open(folder / f'{square[part[0]] // 1000:02d}-{square[part[0]] % 1000:02d}.bin', 'ab') as f:
                                f.write(rows[part].tobytes())
                    kept += len(rows)
                print(f'\r{path.name[-13:]} {seen * 100 // header.point_count:3d}%  kept {kept / 1e6:.1f} M', end='', flush=True)
            print()
        (folder / 'done.json').write_text(json.dumps({'tile': path.name, 'points': kept, 'bounds_ftus': bounds}))


def island_tiles():
    """The tiles whose returns are filed, with the ground each covers in zone feet."""
    return [json.loads(done.read_text()) for done in sorted(ISLAND.glob('*/done.json'))]


SQUARES = {}


def island_cloud(s0, s1, d0, d1, tiles):
    """The returns filed for a piece of ground, sorted by station."""
    parts = []
    for i in range(int((s0 - CORNER[0]) // SQUARE), int((s1 - CORNER[0]) // SQUARE) + 1):
        for j in range(int((d0 - CORNER[1]) // SQUARE), int((d1 - CORNER[1]) // SQUARE) + 1):
            if (i, j) not in SQUARES:
                if len(SQUARES) >= 48:
                    SQUARES.pop(next(iter(SQUARES)))
                files = [ISLAND / Path(t['tile']).stem / f'{i:02d}-{j:02d}.bin' for t in tiles]
                files = [np.fromfile(f, dtype=POINT) for f in files if f.exists()]
                SQUARES[(i, j)] = np.concatenate(files) if files else np.zeros(0, dtype=POINT)
            parts.append(SQUARES[(i, j)])
    points = np.concatenate(parts) if parts else np.zeros(0, dtype=POINT)
    points = points[(points['s'] >= s0) & (points['s'] <= s1) & (points['d'] >= d0) & (points['d'] <= d1)]
    return points[np.argsort(points['s'], kind='stable')]


def measure_island():
    """Heights, roof forms and outline checks for every outline on the island outside the Village
    blocks, a block at a time, and the mapped OpenStreetMap block each one takes the place of."""
    tiles = island_tiles()
    if not tiles:
        raise SystemExit('Run `scripts/scene/lidar.py crop island` first.')
    found, held = island_footprints()
    everything = found + held
    atlas = json.loads(Path('public/atlas.json').read_text())
    shores = [ring_street(r) for r in atlas['land']]

    def flown(s0, d0, s1, d1):
        """Whether a piece of ground lies wholly on tiles that are filed."""
        for s, d in ((s0, d0), (s0, d1), (s1, d0), (s1, d1)):
            e, n = to_plane(*lonlat_of(*unstreet(s, d)))
            if not any(t['bounds_ftus'][0] <= e / FTUS <= t['bounds_ftus'][2] and t['bounds_ftus'][1] <= n / FTUS <= t['bounds_ftus'][3] for t in tiles):
                return False
        return True

    blocks = {}
    for b in found:
        s, d = b['ring'].mean(axis=0)
        blocks.setdefault((int((s - CORNER[0]) // BLOCK), int((d - CORNER[1]) // BLOCK)), []).append(b)
    results, missing, waiting, beyond = {}, [], 0, {}
    cell = 0.25
    for n, i in enumerate(range(int(EXTENT[0] // BLOCK))):
        for j in range(int(EXTENT[1] // BLOCK)):
            own = blocks.get((i, j), [])
            # The block itself, stretched to hold the whole of each of its own outlines.
            s0, d0 = CORNER[0] + i * BLOCK, CORNER[1] + j * BLOCK
            s1, d1 = s0 + BLOCK, d0 + BLOCK
            for b in own:
                s0, d0, s1, d1 = min(s0, b['box'][0]), min(d0, b['box'][1]), max(s1, b['box'][2]), max(d1, b['box'][3])
            s0, d0, s1, d1 = s0 - 30, d0 - 30, s1 + 30, d1 + 30
            cloud = island_cloud(s0, s1, d0, d1, tiles)
            if not len(cloud):
                for b in own:
                    results[b['id']] = {'id': b['id'], 'city': b['city'], 'area': round(area_of(b['ring']), 1), 'points': 0, 'status': 'lidar tile not fetched' if not flown(*b['box']) else 'no lidar returns', **({'osm': b['osm']} if b.get('osm') else {})}
                    waiting += results[b['id']]['status'] == 'lidar tile not fetched'
                continue
            S, D, H, CLS, RET, OF = (cloud[k] for k in ('s', 'd', 'h', 'cls', 'ret', 'of'))
            for b in own:
                box = (b['box'][0] - 20, b['box'][1] - 20, b['box'][2] + 20, b['box'][3] + 20)
                if not flown(*box):
                    # Part of its ground is on a tile that has not been fetched: not measured yet.
                    results[b['id']] = {'id': b['id'], 'city': b['city'], 'area': round(area_of(b['ring']), 1), 'points': 0, 'status': 'lidar tile not fetched', **({'osm': b['osm']} if b.get('osm') else {})}
                    waiting += 1
                else:
                    results[b['id']] = survey(b, S, D, H, CLS, RET, OF)
            around = [b for b in everything if b['box'][0] <= s1 and b['box'][2] >= s0 and b['box'][1] <= d1 and b['box'][3] >= d0]
            local = {b['id']: results.get(b['id']) or {'area': round(area_of(b['ring']), 1)} for b in around}
            shape = (int((s1 - s0) / cell) + 1, int((d1 - d0) / cell) + 1)

            def mine(s, d, i=i, j=j):
                here = int((s - CORNER[0]) // BLOCK) == i and int((d - CORNER[1]) // BLOCK) == j
                return here and not in_village(s, d) and any(within(np.array([[s, d]]), shore)[0] for shore in shores) and flown(s - 5, d - 5, s + 5, d + 5)

            extra = registration(around, local, S, D, CLS, frame=(s0, d0, shape), own={b['id'] for b in own}, inside=mine, cells_from=0)
            grid = extra['missing_grid']
            for group in extra['missing']:
                # A roof that leans on an outlined building is part of that building, missed by its
                # outline: often a house rebuilt larger since the outline was drawn. It is noted on
                # the building and not listed as a roof of its own.
                at = np.array(group.pop('cells'), dtype=float)
                at = np.column_stack([grid['s'] + (at[:, 0] + 0.5) * grid['cell'], grid['d'] + (at[:, 1] + 0.5) * grid['cell']])
                (a0, c0), (a1, c1) = at.min(axis=0) - 3, at.max(axis=0) + 3
                host, nearest = None, 2.25
                for b in around:
                    if b['box'][0] > a1 or b['box'][2] < a0 or b['box'][1] > c1 or b['box'][3] < c0 or local[b['id']]['area'] < 4:
                        continue
                    gap = float(edge_distance(at, b['ring']).min())
                    if gap < nearest:
                        host, nearest = b, gap
                if host is not None and not host.get('held'):
                    beyond[host['id']] = beyond.get(host['id'], 0.0) + group['area']
                else:
                    missing.append(group)
        print(f'\rblock row {n + 1} of {int(EXTENT[0] // BLOCK)} · {len(results)} outlines', end='', flush=True)
    print()
    for name, area in beyond.items():
        results[name]['beyond'] = round(area)
    # A roof on the line between two blocks is seen from both. The larger sighting is kept.
    missing.sort(key=lambda g: -g['area'])
    gaps = []
    for g in missing:
        if all(math.hypot(g['s'] - k['s'], g['d'] - k['d']) > 6 for k in gaps):
            gaps.append(g)
    gaps.sort(key=lambda g: (g['s'], g['d']))

    # The mapped block each outline takes the place of, and the outline that stands where each
    # mapped block was drawn: whichever shares the most ground, on half-metre squares.
    cell = 0.5
    s_min, d_min = CORNER
    shape = (int(EXTENT[0] / cell), int(EXTENT[1] / cell))
    ways = [{'id': w['id'], 'ring': ring_street(w['p']), 'holes': []} for w in atlas['buildings']]
    way_at = raster(ways, cell, shape, s_min, d_min)
    way_cells = np.bincount(way_at[way_at >= 0], minlength=len(ways))
    real = [b for b in everything if area_of(b['ring']) >= 4]
    mine_at = raster(real, cell, shape, s_min, d_min)
    for b in found:
        rows, cols = cells_of(b['ring'], cell, s_min, d_min, shape, b['holes'])
        over = way_at[rows, cols]
        over = over[over >= 0]
        if not len(over):
            continue
        which, shared = np.unique(over, return_counts=True)
        k = int(shared.argmax())
        share = float(shared[k]) / max(1, min(len(rows), int(way_cells[which[k]])))
        if share >= 1 / 3:
            results[b['id']]['mapped'] = {'way': ways[int(which[k])]['id'], 'share': round(share, 2)}
    joins = {}
    for n, w in enumerate(ways):
        s, d = w['ring'].mean(axis=0)
        if in_village(s, d):
            continue
        over = mine_at[way_at == n]
        if not len(over):
            continue
        inside = over[over >= 0]
        join = {'s': round(float(s), 1), 'd': round(float(d), 1), 'covered': round(len(inside) / len(over), 2)}
        if len(inside):
            which, shared = np.unique(inside, return_counts=True)
            k = int(shared.argmax())
            join.update({'in': real[int(which[k])]['id'], 'share': round(float(shared[k]) / len(over), 2)})
        joins[str(w['id'])] = join
    osm_date = atlas['sources'][0]['timestamp'][:10]
    (CACHE / 'island-heights.json').write_text(json.dumps({'epoch': '2025', 'tiles': [t['tile'] for t in tiles], 'source': LIDAR_URL, 'osm_date': osm_date, 'buildings': results, 'missing': gaps, 'ways': joins}, indent=1))
    kinds = {}
    for r in results.values():
        key = r.get('type', r.get('status'))
        kinds[key] = kinds.get(key, 0) + 1
    print(len(results), 'outlines ·', kinds)
    print(len(gaps), 'groups of building returns lie outside every outline ·', waiting, 'outlines wait for a tile')


def _has_pyproj():
    try:
        import pyproj  # noqa: F401

        return True
    except ImportError:
        return False


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    island = sys.argv[2:3] == ['island']
    if what == 'crop':
        crop_island() if island else crop()
    elif what == 'measure':
        measure_island() if island else measure()
    elif what == 'street':
        street_measure()
    elif what == 'check':
        # Round trip of the projection on the boulevard's north end.
        e, n = to_plane(*NORTH)
        lon, lat = to_lonlat(np.array([e]), np.array([n]))
        print('plane', round(e / FTUS, 2), round(n / FTUS, 2), 'ftUS · back', lon[0], lat[0], 'error', abs(lon[0] - NORTH[0]) * KX, abs(lat[0] - NORTH[1]) * KZ)
    else:
        raise SystemExit(__doc__)
