"""Utility poles, street lamps and the lines between them, found in the 2025 lidar.

  python scripts/scene/wires.py find              every square, into .local/wires (two workers)
  python scripts/scene/wires.py check x0 z0 x1 z1 out.png   lines and poles laid on the aerial
  python scripts/scene/wires.py                   write data/scene/wires-2026.json

A line in the air is a thin row of returns: seen from above it is straight, it hangs in a shallow
curve, and nothing stands beside it. Each return is asked which way its neighbours run; those that
agree are chained into spans, and a curve is fitted to each. Poles are where spans end or bend, and
where the City's lists put a lamp or a pole of the electric company. Lines that run inside a tree
crown are lost there, and are drawn on only where the two ends plainly belong together.
"""
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent))
import cloud  # noqa: E402
import common as C  # noqa: E402
import trees  # noqa: E402

WORK = Path('.local/wires')
SIDE, MARGIN = 100, 20
LOW, HIGH = 4.2, 22.0


def ground_under(p, x, z):
    """The height of the bare ground beside each place."""
    bare = p['c'] == 2
    if bare.sum() < 30:
        return None
    tree = cKDTree(np.column_stack([p['x'][bare], p['z'][bare]]))
    _, near = tree.query(np.column_stack([x, z]), k=5)
    return np.median(p['y'][bare][near], axis=1)


def strands(p, x0, z0, x1, z1):
    y = p['y']
    some = np.flatnonzero((p['c'] == 1) | (p['c'] == 6))
    base = ground_under(p, p['x'][some], p['z'][some])
    if base is None:
        return []
    h = y[some] - base
    ok = (h > LOW) & (h < HIGH)
    xyz = np.column_stack([p['x'][some], p['z'][some], h])[ok]
    if len(xyz) < 40:
        return []
    # Leaves and roofs crowd round their own; a line has the air to itself.
    xyz = xyz[trees.is_wire(xyz[:, 0] - x0, xyz[:, 1] - z0, xyz[:, 2])]
    if len(xyz) < 12:
        return []
    # The way the returns within 1.3 m of each run, and how thin they lie.
    far, near = cKDTree(xyz).query(xyz, k=20, distance_upper_bound=1.3)
    here = np.isfinite(far)
    count = here.sum(1)
    q = np.where(here[..., None], xyz[np.minimum(near, len(xyz) - 1)], 0.0)
    mean = q.sum(1) / count[:, None]
    q = np.where(here[..., None], q - mean[:, None], 0.0)
    val, vec = np.linalg.eigh(np.einsum('nki,nkj->nij', q, q) / count[:, None, None])
    way = vec[:, :, 2]
    keep = (count >= 4) & (val[:, 2] > 0.1) & (val[:, 1] < 0.02) & (np.abs(way[:, 2]) < 0.22)
    pts, dirs = xyz[keep], way[keep]
    if len(pts) < 12:
        return []
    # Neighbours are joined when each lies on the other's line.
    pairs = cKDTree(pts).query_pairs(2.6, output_type='ndarray')
    a, b = pairs[:, 0], pairs[:, 1]
    step = pts[b] - pts[a]
    long = np.linalg.norm(step, axis=1)
    off = lambda d: np.linalg.norm(step - (step * d).sum(1)[:, None] * d, axis=1)
    fit = (np.abs((dirs[a] * dirs[b]).sum(1)) > 0.985) & (off(dirs[a]) < 0.1 + 0.03 * long) & (off(dirs[b]) < 0.1 + 0.03 * long)
    n, label = connected_components(coo_matrix((np.ones(fit.sum()), (a[fit], b[fit])), shape=(len(pts), len(pts))), directed=False)
    out = []
    for k in np.flatnonzero(np.bincount(label) >= 10):
        q = pts[label == k]
        s = spanned(q)
        if s and s['long'] >= 5:
            out.append(s)
    return out


def spanned(q):
    """A straight run fitted to returns: its two ends, its hang, and how many returns it holds."""
    c = q[:, :2].mean(0)
    val, vec = np.linalg.eigh(np.cov((q[:, :2] - c).T))
    d = vec[:, 1]
    t = (q[:, :2] - c) @ d
    side = (q[:, :2] - c) @ np.array([-d[1], d[0]])
    if np.percentile(np.abs(side), 90) > 0.28:
        return None
    curve = np.polyfit(t, q[:, 2], 2 if np.ptp(t) > 9 else 1)
    if np.percentile(np.abs(np.polyval(curve, t) - q[:, 2]), 90) > 0.3:
        return None
    lo, hi = t.min(), t.max()
    end = lambda s: [*(c + d * s), float(np.polyval(curve, s))]
    return {'a': [float(v) for v in end(lo)], 'b': [float(v) for v in end(hi)], 'mid': float(np.polyval(curve, (lo + hi) / 2)), 'long': float(hi - lo), 'n': len(q)}


def square(key):
    x, z = key
    p = cloud.load(x - MARGIN, z - MARGIN, x + SIDE + MARGIN, z + SIDE + MARGIN)
    if len(p['x']) < 1000:
        return key, []
    # Only what has its middle in the square, so that no line is found twice.
    found = strands(p, x - MARGIN, z - MARGIN, x + SIDE + MARGIN, z + SIDE + MARGIN)
    return key, [s for s in found if x <= (s['a'][0] + s['b'][0]) / 2 < x + SIDE and z <= (s['a'][1] + s['b'][1]) / 2 < z + SIDE]


def find():
    """Every square that holds buildings or streets, two at a time."""
    WORK.mkdir(parents=True, exist_ok=True)
    done = WORK / 'spans.jsonl'
    had = {tuple(json.loads(r)['square']) for r in done.read_text().splitlines()} if done.exists() else set()
    keys = {(int(d.name[:5]), int(d.name[5:])) for d in Path('.local/scene/cloud').iterdir() if d.is_dir()}
    size = cloud.SIDE
    todo = sorted({(int(x * size // SIDE) * SIDE + a, int(z * size // SIDE) * SIDE + b) for x, z in keys for a in range(0, max(int(size), SIDE), SIDE) for b in range(0, max(int(size), SIDE), SIDE)} - had)
    print(len(todo), 'squares', flush=True)
    with Pool(2) as pool, done.open('a') as f:
        for n, (key, found) in enumerate(pool.imap_unordered(square, todo)):
            f.write(json.dumps({'square': key, 'spans': found}) + '\n')
            f.flush()
            if n % 40 == 0:
                print(n, key, len(found), flush=True)


# What a lamp stands on, by the words of the electric company's own list.
STEMS = (('Granville', 'globe'), ('Salem', 'globe'), ('Classic', 'globe'), ('Charleston', 'globe'), ('Victorian', 'globe'), ('Waterford', 'globe'), ('Wood', 'wood'), ('Conc', 'concrete'), ('AL', 'al'))
# Pole tops read by eye on the County aerial of winter 2022 to 2023, in the block that is finished
# by hand: east and south of the scene's corner in metres, and whether a transformer hangs there.
BY_EYE_IN = (-400, 200, -160, 440)
BY_EYE = [(-373.3, 204.5, 0), (-371.4, 245, 1), (-371.4, 263.8, 0), (-371.6, 290.8, 0), (-370, 317.5, 1), (-359.3, 353.3, 1), (-349.8, 372.8, 0), (-339, 391.5, 0), (-321, 408.7, 1), (-301.8, 421.7, 0), (-275.1, 430.2, 1),
          (-251.8, 250.8, 1), (-249, 311.8, 0), (-242, 342.6, 1), (-234, 371.4, 1), (-215, 415, 1), (-192.5, 201.2, 0), (-190, 339, 0), (-175, 375.8, 1)]
# The runs of line between those poles, by their places in the list; the photograph shows them, in and out of the crowns.
RUNS = [range(0, 11), range(11, 16), range(17, 19)]
SEEN = {'source': 'county-aerial-2023', 'date': '2022-12', 'confidence': 'measured'}
CITY = {'source': 'city-lights-2026', 'date': '2026-12', 'confidence': 'measured'}
LIDAR = {'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'measured'}


def listed(name):
    rows = json.loads(Path(f'.local/scene/{name}.geojson').read_text())['features']
    rows = [r for r in rows if r.get('geometry')]
    at = np.array([r['geometry']['coordinates'][:2] for r in rows])
    return [r['properties'] for r in rows], np.column_stack([(at[:, 0] + 82.458) * 98432.57, (27.922 - at[:, 1]) * 110818.18])


def on_island():
    from shapely.geometry import Polygon
    from shapely.ops import unary_union

    atlas = json.loads(Path('public/atlas.json').read_text())
    return unary_union([Polygon([((lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18) for lon, lat in ring]).buffer(0) for ring in atlas['land']])


def joined(pieces):
    """Pieces of one line put end to end: the same way, on each other's course, at heights that fit."""
    n = len(pieces)
    a, b = np.array([p['a'] for p in pieces]), np.array([p['b'] for p in pieces])
    mid, way = (a + b)[:, :2] / 2, (b - a)[:, :2]
    long = np.linalg.norm(way, axis=1)
    way = way / long[:, None]
    rows, cols = [], []
    ends = cKDTree(np.vstack([a[:, :2], b[:, :2]]))
    for i, j in ends.query_pairs(40, output_type='ndarray'):
        p, q = i % n, j % n
        if p == q or abs(way[p] @ way[q]) < 0.9985:
            continue
        ep, eq = (a if i < n else b)[p], (a if j < n else b)[q]
        gap = eq[:2] - ep[:2]
        far = np.hypot(*gap)
        # The gap leads out of both pieces, and does not lie along either.
        if gap @ (ep[:2] - mid[p]) < 0 or gap @ (eq[:2] - mid[q]) > 0:
            continue
        aside = max(abs(gap[0] * way[p][1] - gap[1] * way[p][0]), abs(gap[0] * way[q][1] - gap[1] * way[q][0]))
        if aside < 0.35 + 0.012 * far and abs(ep[2] - eq[2]) < 0.4 + 0.04 * far:
            rows.append(p), cols.append(q)
    _, label = connected_components(coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(n, n)), directed=False)
    return [[pieces[k] for k in np.flatnonzero(label == v)] for v in range(label.max() + 1)]


def write():
    from shapely import STRtree
    from shapely.geometry import LineString, Point, Polygon
    import streets

    land = on_island()
    roofs = [Polygon(r) if not hasattr(r, 'exterior') else r for r in (C.shape(b) for b in C.buildings())]
    index = STRtree(roofs)
    under = lambda x, z, m=0.0: any(roofs[k].buffer(m).contains(Point(x, z)) for k in index.query(Point(x, z).buffer(m + 0.01)))
    ways = [LineString(w['line']) for w in streets.centre_lines()]
    roads = STRtree(ways)

    # The lamps, each on the pole its owner lists beside it. One with none stands on a line pole.
    stems, stem_at = listed('city-poles-teco')
    lamps, lamp_at = listed('city-lights-teco')
    more, more_at = listed('city-lights-city')
    near = cKDTree(stem_at)
    out_lamps, hung = [], []

    def toward(x, z):
        line = ways[int(roads.nearest(Point(x, z)))]
        p = line.interpolate(line.project(Point(x, z)))
        return float(np.degrees(np.arctan2(p.x - x, -(p.y - z))) % 360), float(np.hypot(p.x - x, p.y - z))

    for row, (x, z) in zip(lamps, lamp_at):
        if not land.contains(Point(x, z)):
            continue
        far, k = near.query([x, z])
        text = stems[k]['Description'] if far < 2.5 else ''
        kind = next((v for word, v in STEMS if word in text), None)
        if ' PT' in (row['Description'] or ''):
            kind = 'globe'
        feet = next((int(w) for w in text.replace('ft', ' ').split() if w.isdigit()), None)
        bearing, off = toward(x, z)
        spot = {'at': C.lonlat([[x, z]])[0], 'arm': round(bearing), **CITY}
        if kind and kind != 'wood':
            # The list gives the pole's whole length; a tenth and two feet of it are in the ground.
            out_lamps.append({'kind': kind, 'height': round((feet or 28) * 0.3048 * (0.9 if kind == 'concrete' else 1), 1), **spot})
        else:
            hung.append(np.array([x, z]))
    for row, (x, z) in zip(more, more_at):
        if not land.contains(Point(x, z)) or row.get('MOUNTTYPE') != 'Pole':
            continue
        high = {'10': 3.0, '10ft': 3.0, '15': 4.6, '28': 8.5, '40': 12.2}.get(row.get('MOUNTHEIGHT') or '', 4.6)
        out_lamps.append({'kind': 'globe' if high < 6 else 'al', 'height': high, 'at': C.lonlat([[x, z]])[0], 'arm': round(toward(x, z)[0]), **CITY})

    # The lines: thin runs in the air that are over no roof and at the height such lines hang.
    pieces = [s for r in (WORK / 'spans.jsonl').read_text().splitlines() for s in json.loads(r)['spans']]
    fair = lambda s: 5.0 < s['mid'] < 13.5 and abs(s['a'][2] - s['b'][2]) < 0.12 * s['long'] + 0.5
    clear = lambda s: not any(under(s['a'][0] + (s['b'][0] - s['a'][0]) * t, s['a'][1] + (s['b'][1] - s['a'][1]) * t, 0.6) for t in (0.1, 0.5, 0.9))
    pieces = [s for s in pieces if fair(s) and clear(s) and land.contains(Point(*s['a'][:2]))]
    chains = []
    for group in joined(pieces):
        q = np.array([p[e] for p in group for e in 'ab'])
        c = q[:, :2].mean(0)
        d = np.linalg.svd(q[:, :2] - c)[2][0]
        t = (q[:, :2] - c) @ d
        order = np.argsort(t)
        runs = []
        for p in group:
            ends = sorted([(float((np.array(p[e][:2]) - c) @ d), p[e][2]) for e in 'ab'])
            runs.append({'t': [ends[0][0], ends[1][0]], 'h': [ends[0][1], ends[1][1]]})
        chains.append({'c': c, 'd': d, 't': t[order], 'h': q[order, 2], 'seen': sum(p['long'] for p in group), 'runs': sorted(runs, key=lambda r: r['t'][0])})
    chains = [k for k in chains if k['seen'] >= 9]

    posts = [np.array(p[:2]) for p in BY_EYE]
    found = []  # poles the lines themselves give
    inside = lambda p: BY_EYE_IN[0] < p[0] < BY_EYE_IN[2] and BY_EYE_IN[1] < p[1] < BY_EYE_IN[3]
    # Where a line climbs to a break from both sides, it is fixed to a pole in the break.
    for k in chains:
        for (p, q) in zip(k['runs'], k['runs'][1:]):
            gap = q['t'][0] - p['t'][1]
            up = (p['h'][1] - p['h'][0]) / (p['t'][1] - p['t'][0]), (q['h'][0] - q['h'][1]) / (q['t'][1] - q['t'][0])
            at = k['c'] + k['d'] * (q['t'][0] + p['t'][1]) / 2
            if gap < 8 and min(up) > 0.004 and not inside(at) and not under(*at, 0.3) and (not found or np.linalg.norm(np.array(found) - at, axis=1).min() > 6):
                found.append(at)

    def pole_by(p, reach):
        every = posts + found
        if not every:
            return None
        far = np.linalg.norm(np.array(every) - p, axis=1)
        k = int(far.argmin())
        return every[k] if far[k] < reach else None

    def beyond(chain, end):
        """The pole a line runs to past its last return, or a place for one."""
        p = chain['c'] + chain['d'] * chain['t'][end]
        out = chain['d'] * (1 if end else -1)
        best = None
        for q in posts + found:
            along, aside = (q - p) @ out, abs((q - p) @ np.array([-out[1], out[0]]))
            if -3 < along < 24 and aside < 0.9 + 0.03 * max(along, 0) and (best is None or along < best[0]):
                best = (along, q)
        if best:
            return best[1]
        return None

    chains.sort(key=lambda k: -k['seen'])
    spans = []
    for k in chains:
        ends = []
        for end in (0, -1):
            q = beyond(k, end)
            if q is None:
                p = k['c'] + k['d'] * k['t'][end] + k['d'] * (0.4 if end else -0.4)
                if k['seen'] < 14 or inside(p) or under(*p, 0.3) or np.array([w.distance(Point(*p)) for w in ways]).min() < 2.5:
                    # A drop to a house ends at its wall; so does a line whose pole we cannot place.
                    q = p
                    ends.append((q, False))
                    continue
                found.append(p)
                q = p
            ends.append((q, True))
        if not ends[0][1] and not ends[1][1]:
            continue
        # Poles the line passes on its way.
        a, b = ends[0][0], ends[1][0]
        w = b - a
        far = np.hypot(*w)
        if far < 6:
            continue
        w = w / far
        stops = [(0.0, a)] + sorted(((float((q - a) @ w), q) for q in posts + found if 5 < (q - a) @ w < far - 5 and abs((q - a) @ np.array([-w[1], w[0]])) < 1.3), key=lambda s: s[0]) + [(far, b)]
        high = lambda p: float(np.interp((p - k['c']) @ k['d'], k['t'], k['h']))
        for (s0, p), (s1, q) in zip(stops, stops[1:]):
            if s1 - s0 < 5:
                continue
            m = high((p + q) / 2)
            hp, hq = high(p), high(q)
            sag = float(np.clip((hp + hq) / 2 - m, 0.012 * (s1 - s0), 0.035 * (s1 - s0)))
            # Lines enter a pole beside its middle, where the row of returns ran.
            side = np.array([-k['d'][1], k['d'][0]])
            lay = lambda r: r + side * float(np.clip((k['c'] - r) @ side, -1.1, 1.1))
            spans.append({'a': lay(p), 'b': lay(q), 'heights': [round(hp, 1), round(hq, 1)], 'sag': round(sag, 1), 'far': s1 - s0, 'own': (p, q)})
    # A line may end at a house or go into a crown, and nowhere else in the air.
    crowns = json.loads((C.DATA / 'trees-2026.json').read_text())['trees']
    shade = cKDTree(C.metres([t['at'] for t in crowns]))
    wide_of = np.array([t['radius'] for t in crowns])

    def ends_well(p):
        far, k = shade.query(p, k=6)
        return under(*p, 3.2) or bool((far < wide_of[k] + 1).any())

    held = lambda p: min((float(np.hypot(*(q - p))) for q in posts + found), default=99) < 1.6
    spans = [s for s in spans if all(held(p) or ends_well(p) for p in s['own'])]
    # Between poles seen by eye the line is drawn whole, at the height the lidar gives it where it gave one.
    for run in RUNS:
        for i, j in zip(run, run[1:]):
            a, b = posts[i], posts[j]
            seg = LineString([a, b])
            mine = [s for s in spans if seg.distance(Point(*((s['a'] + s['b']) / 2))) < 2.2 and max(seg.distance(Point(*s['a'])), seg.distance(Point(*s['b']))) < 4]
            gone = {id(s) for s in mine}
            spans = [s for s in spans if id(s) not in gone]
            high = float(np.median([h for s in mine for h in s['heights']])) if mine else 8.8
            far = float(np.hypot(*(b - a)))
            side = np.array([-(b - a)[1], (b - a)[0]]) / far
            for d in (-0.9, 0, 0.9):
                spans.append({'a': a + side * d, 'b': b + side * d, 'heights': [round(high, 1)] * 2, 'sag': round(0.014 * far, 1), 'far': far, 'own': (a, b), 'told': SEEN})
    # The City's points for these lamps lie up to 15 m from the poles they hang on, more one way in one
    # street and another in the next, so each lamp goes to the pole or the line nearest its point.
    taken, extra = set(), []
    runs = [LineString([s['a'], s['b']]) for s in spans]
    lines = STRtree(runs) if runs else None
    every = posts + found
    for p in sorted(hung, key=lambda p: min(np.hypot(*(q - p)) for q in every)):
        free = [(float(np.hypot(*(q - p))), i) for i, q in enumerate(every) if i not in taken]
        far, i = min(free, default=(99, -1))
        if far < 16:
            taken.add(i)
            q = every[i]
        else:
            line = ways[int(roads.nearest(Point(*p)))]
            on = line.interpolate(line.project(Point(*p)))
            wire = runs[int(lines.nearest(Point(*p)))] if lines else None
            if wire is not None and wire.distance(Point(*p)) < 14:
                r = wire.interpolate(wire.project(Point(*p)))
                q = np.array([r.x, r.y])
            else:
                # No line near it was seen: on the verge, on the side of the street the City has it.
                off = p - np.array([on.x, on.y])
                off = off / (np.hypot(*off) or 1)
                q = np.array([on.x, on.y]) + off * float(np.clip(np.hypot(*(p - np.array([on.x, on.y]))), 5.2, 9))
            if under(*q, 0.4) or not land.contains(Point(*q)):
                q = p
            if under(*q, 0.2) or any(np.hypot(*(q - e)) < 7 for e in every):
                continue
            extra.append(q)
        out_lamps.append({'kind': 'wood', 'height': 8.6, 'at': C.lonlat([q])[0], 'arm': round(toward(*q)[0]), **CITY, 'confidence': 'interpreted'})
    found = found + extra
    # A pole is as tall as the highest line it carries, with the crossarm's room above it.
    out_poles = []
    by_lamp = {id(q) for q in extra}
    for n, p in enumerate(posts + found):
        on = [(s, e) for s in spans for e in (0, 1) if np.hypot(*(s['own'][e] - p)) < 0.6]
        if n >= len(posts) and not on and id(p) not in by_lamp:
            continue
        tops = [s['heights'][e] for s, e in on]
        course = [np.arctan2(*(s['b'] - s['a'])[[0, 1]] * [1, -1]) for s, _ in on if s['far'] > 18]
        if course:
            turn = np.degrees(0.5 * np.angle(np.exp(2j * np.array(course)).mean()))
        else:
            turn = toward(*p)[0] + 90
        high = min(max(tops, default=9.4) + 0.5, 13.5)
        wide = sum(1 for s, _ in on if s['far'] > 18)
        out_poles.append({'at': C.lonlat([p])[0], 'height': round(float(max(high, 8.9)), 1), 'turn': round(float(turn) % 180), 'crossarm': wide >= 3, 'transformer': bool(BY_EYE[n][2]) if n < len(posts) else n % 4 == 0 and wide >= 2, **(SEEN if n < len(posts) else {**CITY, 'confidence': 'interpreted'} if id(p) in by_lamp else {**LIDAR, 'confidence': 'interpreted'})})
    rows = [{'line': C.lonlat([s['a'], s['b']]), 'heights': s['heights'], 'sag': s['sag'], **s.get('told', LIDAR)} for s in spans]
    C.write('wires-2026.json', {
        'period': 'present',
        'built': '2026-12-23',
        'note': 'Street lamps where the City of Tampa lists them, with the kind and length of pole the electric company lists beside each; a lamp with no such record hangs on a wooden line pole, and as the points in that list lie up to 15 m from those poles it is put on the pole or line nearest its point, or on the verge where none was seen (interpreted). Lines are thin rows of returns in the 2025 lidar, with their height above the ground at both ends. Poles stand where the found lines end or are held up, and in one block where the County aerial shows them. Which pole carries a transformer is dressing. Lines hidden by trees are missing.',
        'sources': {
            'city-lights-2026': {'title': 'City of Tampa, street lights and light poles (GIS)', 'url': 'https://arcgis.tampagov.net/arcgis/rest/services', 'fetched': '2026-12-23', 'date': '2026-12', 'rights': 'Public data of the City of Tampa'},
            'county-aerial-2023': {'title': 'Hillsborough County aerial photograph, 2023 service (flown November 2022 to January 2023)', 'url': 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials_2023_WGS/ImageServer', 'fetched': '2026-12-23', 'date': '2022-12', 'rights': 'Terms of reuse not stated: only positions read from it are kept'},
            'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'url': 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/', 'fetched': '2026-12-23', 'date': '2025-01', 'rights': 'Public domain (U.S. Geological Survey)'},
        },
        'counts': {'lamps': len(out_lamps), 'poles': len(out_poles), 'spans': len(rows)},
        'lamps': out_lamps,
        'poles': out_poles,
        'spans': rows,
    })
    print(len(out_lamps), 'lamps', len(out_poles), 'poles', len(rows), 'spans,', round(sum(s['far'] for s in spans)), 'm of line')


if __name__ == '__main__':
    WORK.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] == ['find']:
        find()
    if sys.argv[1:2] == ['check']:
        import aerial
        from PIL import Image, ImageDraw

        x0, z0, x1, z1 = map(float, sys.argv[2:6])
        im = Image.fromarray(np.asarray(aerial.load(x0, z0, x1, z1)))
        k = im.width / (x1 - x0)
        d = ImageDraw.Draw(im)
        for i in range(int(x0 // SIDE), int(x1 // SIDE) + 1):
            for j in range(int(z0 // SIDE), int(z1 // SIDE) + 1):
                for s in square((i * SIDE, j * SIDE))[1]:
                    d.line([((s[e][0] - x0) * k, (s[e][1] - z0) * k) for e in 'ab'], fill=(255, 40, 40) if s['a'][2] > 7 else (40, 200, 255), width=3)
        for f in ('city-poles-teco', 'city-lights-teco', 'city-lights-city', 'city-lights-owned'):
            for g in json.loads(Path(f'.local/scene/{f}.geojson').read_text())['features']:
                if g.get('geometry'):
                    lon, lat = g['geometry']['coordinates'][:2]
                    x, z = (lon + 82.458) * C.KX if hasattr(C, 'KX') else (lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18
                    d.ellipse([(x - x0) * k - 8, (z - z0) * k - 8, (x - x0) * k + 8, (z - z0) * k + 8], outline=(255, 255, 0), width=3)
        im.save(sys.argv[6], quality=88)
    if len(sys.argv) == 1:
        write()
