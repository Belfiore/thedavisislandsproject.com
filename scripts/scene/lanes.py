"""Hard ground that no file has: the alleys behind the lots, the yards and lots the reading of a parcel broke off at its line.

  python scripts/scene/lanes.py find      what lies bare and paved and is in no record, square by square, as candidates
  python scripts/scene/lanes.py alleys    each alley along its mapped middle, as wide as it is paved, into data/scene/grounds-2026.json
  python scripts/scene/lanes.py add       the rest that were looked at and are paving, into the same file, after the alleys
  python scripts/scene/lanes.py           alleys and then add

grounds.py read the island parcel by parcel and streets.py read the public streets. A lane that runs between two rows of
lots belonged to neither once it was found to be no street, and grass was drawn on it. This goes the other way round: it
takes what the map draws now (src/content/grounds.generated.json) from what the lidar and the photograph show as asphalt or
concrete, and what is left over in pieces of 24 square meters or more is a candidate. Each was looked at on the photograph
at 10 pixels a meter; TRUE lists the paving, with its covering where that is not what the layers say.
"""
import json
import pickle
import sys
from pathlib import Path

import cv2
import numpy as np
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import common as C  # noqa: E402
import grounds as G  # noqa: E402
import shade as S  # noqa: E402

HERE = Path(__file__).resolve().parents[2]
C.DATA = HERE / 'data/scene'
FOUND = G.WORK / 'lanes.pickle'
CELL, SQUARE, MARGIN = G.CELL, 200, 6
LEAST = 24


def flat(points):
    return [(points[i] / 10, points[i + 1] / 10) for i in range(0, len(points), 2)]


def solid(ring, holes=()):
    g = Polygon(flat(ring), [flat(h) for h in holes or () if len(h) > 5])
    return g if g.is_valid else g.buffer(0)


def drawn(own=False):
    """All that the map has already where a lane could lie, without what an earlier run of this added unless `own` is set."""
    data = json.loads((HERE / 'src/content/grounds.generated.json').read_text())
    out = [solid(p['r'], p.get('h')) for kind in ('paving', 'roads') for p in data[kind] if len(p['r']) > 5]
    mine = [] if own else [Polygon(C.metres(r['ring'])).buffer(0) for r in json.loads((C.DATA / 'grounds-2026.json').read_text())['paving'] if r['id'].startswith('lan-')]
    out = [g for g in out if not any(g.intersection(m).area > 0.8 * max(g.area, 0.01) for m in mine if m.intersects(g))]
    out += [solid(p['r']) for kind in ('pools', 'beds') for p in data[kind] if len(p['r']) > 5] + [solid(r) for r in data.get('traced', [])]
    out += [LineString(flat(w['p'])).buffer(w['w'] / 20 + 0.1) for w in data['walks'] if len(w['p']) > 3]
    for name in ('island', 'scene'):
        out += [Polygon(C.metres(b['ring'])).buffer(0.6) for b in json.loads((HERE / f'src/content/{name}.generated.json').read_text())['buildings'] if len(b['ring']) > 3]
    return out


def find():
    have = drawn(own=True)
    tree = STRtree(have)
    # The airfield is a place of its own, and so are the beaches.
    field = unary_union([p['ground'] for p in G.parcels() if p['ground'].area > 200000])
    near = G.island().buffer(-1).difference(field.buffer(2))
    paving = [r for r in json.loads((C.DATA / 'grounds-2026.json').read_text())['paving'] if r['use'] not in ('pool-deck', 'court')]
    pieces = [Polygon(C.metres(r['ring']), [C.metres(h) for h in r.get('holes') or [] if len(h) > 3]).buffer(0) for r in paving]
    laid, grassy = STRtree(pieces), np.zeros((len(pieces), 2))
    sun = S.suns()
    found = []
    for x, z in S.squares():
        core = box(x, z, x + SQUARE, z + SQUARE)
        w = G.Window(x - MARGIN - 20, z - MARGIN - 20, x + SQUARE + MARGIN + 20, z + SQUARE + MARGIN + 20)
        # Only what the camera saw in the sun: under a crown and in a shadow the layers guess, and guessed wrong too often.
        under = cv2.dilate(((w.top > 0.6) | (w.roof > 0.3)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        dark = cv2.dilate(S.shade(w.top, *sun[x, z, '2023'], CELL).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        hard = np.clip(w.paved + w.asphalt, 0, 1)
        c = w.rgb.astype(np.float32)
        green = (w.grass > 0.5) & (c[:, :, 1] > c[:, :, 0] * 1.02) & (c[:, :, 1] > c[:, :, 2] * 1.25)
        seen = ~under & ~dark & (w.sea < 0.3) & (w.pool < 0.3)
        inner = w.draw(core)
        for k in laid.query(core, 'intersects'):
            m = w.draw(pieces[k].buffer(-0.4)) & inner & seen
            grassy[k] += m.sum(), (m & green).sum()
        m = seen & (G.smooth(hard, 1) > 0.6) & ~green & w.draw(near)
        for j in tree.query(core.buffer(MARGIN), 'intersects'):
            m &= ~w.draw(have[j])
        m = G.opened(m, 0.7)
        # The cars and the shadows on it cut a lot in pieces: what lies within a meter and a half is one.
        whole = G.closed(m, 1.5) & (w.roof < 0.3) & ~green
        for j in tree.query(core.buffer(MARGIN), 'intersects'):
            whole &= ~w.draw(have[j])
        n, label = cv2.connectedComponents(whole.astype(np.uint8))
        for k in range(1, n):
            q = label == k
            if (q & m).sum() * CELL**2 < LEAST:
                continue
            for g in G.shapes(q, w.x0, w.z0, least=LEAST, hole=3):
                if g.area < LEAST or not core.contains(g.representative_point()):
                    continue
                on = w.draw(g) & m
                v = w.strength[on]
                tone = S.middle(c[on]) if on.any() else None
                found.append({'ground': g, 'tar': float((w.asphalt[on] > w.paved[on]).mean()) if on.any() else 0, 'strength': float(np.median(v[v > 0])) if (v > 0).any() else None, 'color': None if tone is None else G.hexed(tone), 'sure': float(on.sum() * CELL**2 / g.area)})
        print(x, z, len(found), flush=True)
    with open(FOUND, 'wb') as f:
        pickle.dump((found, [(r['id'], *v) for r, v in zip(paving, grassy.tolist())]), f)


# The four ways behind the lots that OpenStreetMap has and no parcel holds: three alleys of the business streets and Blanca Lane.
ALLEYS = ('way/28926520', 'way/28926554', 'way/28926925', 'way/10990650')


def alleys():
    """Each alley as a ribbon along its mapped middle, set over to the middle of the paving where that shows and as wide, block by block."""
    have = [g for g in drawn() if g.is_valid]
    tree = STRtree(have)
    out = []
    for f, at in G.mapped('road'):
        if f['id'] not in ALLEYS:
            continue
        line = LineString(at)
        q = G.stations(line, 1.0)
        n = G.across(q)
        b = line.buffer(12).bounds
        w = G.Window(*b)
        hard = G.smooth(np.clip(w.paved + w.asphalt, 0, 1), 1.2) > 0.45
        open_ = (w.top < 2.5) & (w.roof < 0.3)
        # How far the paving reaches to either side of the mapped line, where the camera sees the ground: the middle of 21 meters.
        sides = []
        for side in (-1, 1):
            far = np.full(len(q), np.nan)
            for k in range(len(q)):
                cells = [w.cells(q[k:k + 1] + side * d * n[k:k + 1]) for d in np.arange(-1.2, 4.2, 0.2)]
                seen = [bool(open_[c][0]) for c in cells]
                on = [bool(hard[c][0]) for c in cells]
                if sum(seen[:8]) < 5 or not any(on[:8]):
                    continue
                first = next(i for i, v in enumerate(on) if v)
                last = next((i for i in range(first, len(on)) if not on[i]), len(on))
                far[k] = -1.2 + 0.2 * last if last < len(on) else np.nan
            sides.append(np.array([np.nanmedian(far[max(0, k - 10):k + 11]) if np.isfinite(far[max(0, k - 10):k + 11]).sum() > 3 else np.nan for k in range(len(q))]))
        whole = [np.nanmedian(s) for s in sides]
        left, right = (np.where(np.isfinite(s), s, m).clip(1.2, 2.6) for s, m in zip(sides, whole))
        print(f['id'], 'half widths', [round(float(v), 2) for v in whole], 'read at', [round(float(np.isfinite(s).mean()), 2) for s in sides])
        left, right = (np.convolve(np.pad(s, 5, 'edge'), np.ones(11) / 11, 'valid') for s in (left, right))
        ring = np.vstack([q - left[:, None] * n, (q + right[:, None] * n)[::-1]])
        g = G.whole(Polygon(ring).buffer(0).simplify(0.12))
        # Every piece of paving that meets it keeps its place, the street and the houses too.
        g = g.difference(unary_union([have[j] for j in tree.query(g, 'intersects')]))
        for part in G.parts_of(g.buffer(-0.5).buffer(0.5)):
            if part.area < 12:
                continue
            on = w.draw(part)
            tar = float((w.asphalt[on] > w.paved[on]).mean())
            c = G.sunlit(w, on)
            out.append({'ground': part, 'ref': f['id'], 'tar': tar, 'color': None if c is None else G.hexed(c)})
    path = C.DATA / 'grounds-2026.json'
    data = json.loads(path.read_text())
    usual = '#c4bca6'
    rows = []
    for one in out:
        x, z = one['ground'].representative_point().coords[0]
        g = one['ground']
        rows.append({'id': f'lan-{round(x * 10)}-{round(z * 10)}', 'ring': C.lonlat(list(g.exterior.coords)[:-1]), 'use': 'service', 'surface': 'asphalt', 'color': one['color'] or usual, 'tone': 'sunlit' if one['color'] else 'usual', 'ref': one['ref'],
                     'source': 'county-aerial-2023', 'date': '2022-12', 'confidence': 'measured' if one['color'] else 'interpreted'})
        print(rows[-1]['id'], round(g.area), rows[-1]['color'], round(one['tar'], 2))
    data['paving'] = [r for r in data['paving'] if not (r['id'].startswith('lan-') and r.get('ref'))] + rows
    C.write('grounds-2026.json', data)


# Looked at on the photograph: which of the candidates are paving, by a place in each, with their use and covering. The rest
# are lawns gone to sand, houses torn down since the photograph, rock along the shore, and verges.
TRUE = {
    'edge': [(299, -678), (487, -339), (453, -407), (450, -404), (615, -293), (367, -748), (410, -498), (308, -663), (279, -822), (368, -586), (336, -775), (319, -789), (465, -610), (280, -687), (366, -579)],
    ('parking', 'asphalt'): [(115, -1397), (559, -700), (54, -1328), (78, -1339), (385, -266)],
    ('parking', 'concrete'): [(494, -816), (-194, -1682), (141, -1407)],
    ('driveway', 'concrete'): [(-351, -79), (-354, 276), (-361, 277), (-117, 692), (-352, 1264)],
    ('walk', 'concrete'): [(185, -1083), (425, -399), (68, 1418)],
}


def add():
    """Puts those that are paving among the rest. What runs along an alley widens the alley, so that it is one piece."""
    with open(FOUND, 'rb') as f:
        found, _ = pickle.load(f)
    path = C.DATA / 'grounds-2026.json'
    data = json.loads(path.read_text())
    rows = [r for r in data['paving'] if not r['id'].startswith('lan-') or r.get('ref')]
    ways = [k for k, r in enumerate(rows) if r['id'].startswith('lan-')]
    others = [g for g in drawn() if g.is_valid]
    tree = STRtree(others)
    for what, places in TRUE.items():
        for at in places:
            one = min(found, key=lambda f: f['ground'].distance(Point(at)))
            assert one['ground'].distance(Point(at)) < 1.5, f'no candidate at {at}'
            g = one['ground']
            if what == 'edge':
                k = min(ways, key=lambda k: Polygon(C.metres(rows[k]['ring'])).distance(g))
                way = Polygon(C.metres(rows[k]['ring'])).buffer(0)
                assert way.distance(g) < 2.5, f'{at} is {way.distance(g):.1f} m from the alley'
                reach = way.union(g).buffer(2)
                both = unary_union([way, g]).buffer(1, join_style='mitre').buffer(-1, join_style='mitre').difference(unary_union([h for h in (others[j] for j in tree.query(reach)) if h.intersects(reach) and h.intersection(way).area < 0.5 * h.area]))
                both = max(getattr(both, 'geoms', [both]), key=lambda q: q.area).simplify(0.1)
                rows[k]['ring'] = C.lonlat(list(both.exterior.coords)[:-1])
                holes = [C.lonlat(list(h.coords)[:-1]) for h in both.interiors if Polygon(h).area > 1.5]
                rows[k].pop('holes', None)
                rows[k].update({'holes': holes} if holes else {})
                continue
            use, surface = what
            x, z = g.representative_point().coords[0]
            rows.append({'id': f'lan-{round(x * 10)}-{round(z * 10)}', 'ring': C.lonlat(list(g.exterior.coords)[:-1]), **({'holes': [C.lonlat(list(h.coords)[:-1]) for h in g.interiors]} if g.interiors else {}), 'use': use, 'surface': surface,
                         'color': one['color'], 'tone': 'sunlit', 'source': 'county-aerial-2023', 'date': '2022-12', 'confidence': 'measured'})
    # Between an alley and the lots that open onto it is no curb and no grass. Where the reading left a strip of up to three
    # meters there, for the cars and the crowns over it, the alley runs on to the lot, unless the camera saw grass in it.
    lots = [Polygon(C.metres(r['ring'])).buffer(0) for r in rows if r['use'] in ('parking', 'service') and not r['id'].startswith('lan-')]
    beside, gained = STRtree(lots), 0
    for k in ways:
        way = Polygon(C.metres(rows[k]['ring']), [C.metres(h) for h in rows[k].get('holes', [])]).buffer(0)
        near = [lots[j] for j in beside.query(way, 'dwithin', distance=3)]
        if not near:
            continue
        both = unary_union([way, *near])
        gap = both.buffer(1.5, join_style='mitre').buffer(-1.5, join_style='mitre').difference(both)
        gap = gap.difference(unary_union([h for h in (others[j] for j in tree.query(gap)) if h.intersection(way).area < 0.5 * h.area]))
        w = G.Window(*gap.buffer(8).bounds)
        c = w.rgb.astype(np.float32)
        green = (w.grass > 0.5) & (c[:, :, 1] > c[:, :, 0] * 1.02) & (c[:, :, 1] > c[:, :, 2] * 1.25)
        kept = []
        for part in G.parts_of(gap):
            on = w.draw(part) & (w.top < 2.5)
            if part.area > 0.5 and part.distance(way) < 0.1 and (on & green).sum() < max(1, on.sum()) * 0.25:
                kept.append(part)
        if not kept:
            continue
        # A finger over the seam, so that the two are one outline.
        whole = unary_union([way, *[q.buffer(0.03) for q in kept]]).buffer(0.01).difference(unary_union(near))
        whole = max(getattr(whole, 'geoms', [whole]), key=lambda q: q.area).simplify(0.05)
        gained += whole.area - way.area
        rows[k]['ring'] = C.lonlat(list(whole.exterior.coords)[:-1])
        holes = [C.lonlat(list(h.coords)[:-1]) for h in whole.interiors if Polygon(h).area > 1.5]
        rows[k].pop('holes', None)
        rows[k].update({'holes': holes} if holes else {})
    print('strips between an alley and its lots:', round(gained), 'square meters')
    data['paving'] = rows
    print(sum(r['id'].startswith('lan-') for r in rows), 'lanes and lots,', round(sum(Polygon(C.metres(r['ring'])).area for r in rows if r['id'].startswith('lan-'))), 'square meters')
    C.write('grounds-2026.json', data)


if __name__ == '__main__':
    steps = {'find': [find], 'alleys': [alleys], 'add': [add], '': [alleys, add]}
    for step in steps[''.join(sys.argv[1:2])]:
        step()
