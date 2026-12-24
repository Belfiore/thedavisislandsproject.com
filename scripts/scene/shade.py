"""What the ground's colors are out of the shade: the paving, the lawns and the bare places in them.

  python scripts/scene/shade.py sun        where the sun stood in each flight, square by square
  python scripts/scene/shade.py settle     the tones again from the cells that were read last
  python scripts/scene/shade.py            the tones of data/scene/grounds-2026.json, read again in the sun
  python scripts/scene/shade.py streets    the same for the carriageways of streets-2026.json

A drive under an oak and a walk along the north wall of a house are dark in the photograph, and were written down as dark
concrete. Shade is told from dark paving by where it falls and not by how it looks. The lidar has the height of everything
that throws a shadow, so with the sun's place in the sky the shadow can be laid out on the ground; and the sun's place is the
one whose shadows fit the dark of the photograph best (`sun`), found for each square of 200 m and each of two flights. In
the winter of 2022/23 the sun stood in the south-south-east and the shade falls to the north-north-west, in the winter before in the
south-south-west: most of what lies in the shade of a wall in one picture lies in the sun in the other.

A tone is then read only from cells that neither flight's shade nor a crown covers, the older flight brought to the colors of
the newer over the streets, where nothing changed. A tree that a storm took before the lidar was flown still throws its
shade in the photographs: shade is lit by the sky alone and is bluer than anything here is in the sun, so dark cells that are not warm
are left out too. A piece of paving with half a square meter in the sun has its own tone (measured). One that has none
takes that of the piece it runs on into, of the same make (interpreted), and where there is none the middle of all such
paving in the sun (estimated); `tone` in the row says which. What the lidar's pulse says is tar stays tar.

Then the pieces of one drive that the reading had cut at the line of a shadow are joined, and what is no paving is left out.

The lawns are read the same way, and with them how much of each has gone to straw or bare soil.
"""
import json
import math
import pickle
import re
import sys
from collections import Counter
from pathlib import Path

import cv2
import numpy as np
from shapely import STRtree, union_all
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import common as C  # noqa: E402
import grounds as G  # noqa: E402

FLIGHTS = ('2023', '2022')
SQUARE, MARGIN = 200, 30
SUNS, LIT, ROADS = G.WORK / 'suns.json', G.WORK / 'lit.pickle', G.WORK / 'roads.pickle'
# The records beside this script: the pictures and the lidar in .local may be those of another checkout.
C.DATA = Path(__file__).resolve().parents[2] / 'data/scene'
CELL = G.CELL
ENOUGH = 15     # cells of 0.2 m in the sun that make a tone
PATCH = 8       # the side of a cell for how much of the grass is dry, meters


def shade(top, azimuth, height, step, reach=24, over=0.4):
    """What lies in the shadow of the heights in `top` (meters, a cell every `step`) with the sun there: a mask."""
    way, slope = math.radians(azimuth), math.tan(math.radians(height))
    dx, dz = math.sin(way), -math.cos(way)
    out = np.zeros(top.shape, bool)
    far, gap = reach / slope, 1.5 * step
    for k in range(1, int(far / gap) + 1):
        d = k * gap
        move = np.float32([[1, 0, -dx * d / step], [0, 1, -dz * d / step]])
        out |= cv2.warpAffine(top, move, top.shape[::-1], flags=cv2.INTER_NEAREST, borderValue=0) > d * slope + over
    return out


def photo(w, year):
    """The photograph of one flight on the cells of a window."""
    h, n = w.size
    if year == '2023':
        return w.rgb
    return cv2.resize(aerial.load(w.x0, w.z0, w.x0 + n * CELL, w.z0 + h * CELL, year), (n, h), interpolation=cv2.INTER_AREA)


def squares():
    near = G.island().buffer(5)
    return [(x, z) for x in range(G.WEST, G.EAST, SQUARE) for z in range(G.NORTH, G.SOUTH, SQUARE) if near.intersection(box(x, z, x + SQUARE, z + SQUARE)).area > 0]


def sun():
    """Where the sun stood over every square in each flight: the place whose shadows agree best with the dark cells."""
    found = {}
    for x, z in squares():
        w = G.Window(x, z, x + SQUARE, z + SQUARE)
        small = tuple(v // 2 for v in w.size[::-1])
        top = cv2.resize(w.top, small, interpolation=cv2.INTER_NEAREST)
        ground = cv2.resize(((w.asphalt + w.paved + w.grass) > 0.6).astype(np.uint8), small, interpolation=cv2.INTER_NEAREST) > 0
        for year in FLIGHTS:
            light = cv2.resize(photo(w, year), small, interpolation=cv2.INTER_AREA).astype(np.float32).mean(2)
            use = ground & (top < 0.5) & (light > 0)
            if use.sum() < 3000:
                continue
            dark = -np.log(light[use] + 8)

            def fit(a, e):
                s = shade(top, a, e, 2 * CELL)[use]
                return float(np.corrcoef(s, dark)[0, 1]) if 0.01 < s.mean() < 0.99 else 0.0

            best = max((fit(a, e), a, e) for a in range(110, 251, 14) for e in range(26, 56, 7))
            for da, de in ((7, 3.5), (3.5, 2), (2, 1)):
                _, a, e = best
                best = max([best] + [(fit(a + i * da, e + j * de), a + i * da, e + j * de) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j])
            found[f'{x} {z} {year}'] = [round(v, 3) for v in best]
        print(x, z, flush=True)
    SUNS.write_text(json.dumps(found))


def suns():
    """The sun of each square and flight, steadied by the squares round it: it moved little between two of them."""
    raw = {tuple(int(v) for v in k.split()): v for k, v in json.loads(SUNS.read_text()).items()}
    out = {}
    for x, z in squares():
        for year in FLIGHTS:
            near = [v for (a, b, y), v in raw.items() if y == int(year) and v[0] > 0.35 and abs(a - x) <= 400 and abs(b - z) <= 400]
            near = near or [v for (a, b, y), v in raw.items() if y == int(year) and v[0] > 0.35]
            out[x, z, year] = float(np.median([v[1] for v in near])), float(np.median([v[2] for v in near]))
    return out


# Looked at by eye at 23 to 27 pixels a meter, among the pieces whose sunlit cells were warmer than concrete or that stand
# alone. What each is covered with; `none` is no paving but bare soil, mulch, riprap or a crown; `alone` are the small pieces
# that touch no other paving, walk, street or house and are paving all the same (a slab, a terrace, a stretch of a path). The
# rest of those, nearly all read under crowns or along the dark side of a house, turned out to be nothing and are left out.
EYE = {k: v.split() for k, v in {
    'paver': '''
    pav-1991-13216 pav--2212--11081 pav-5402-879 pav-4566-6179 pav--175--8368 pav-5538-4472 pav-3257-5755 pav-864--8045 pav-1276-8640 pav--24--1644
    pav-7359-2451 pav-3281-10704 pav-911--2417 pav--426--2120 pav-331--3062 pav-1307--8352 pav-551-3129 pav-5483-2771 pav-7878-2833 pav-6762-1355
    pav-3224-7199 pav-174-908 pav--3715-7454 pav-4307-4186 pav-3339-499 pav--1060-9700 pav--2299-8777 pav-3057-3825 pav--2877--8462 pav--1713--1475
    pav-4563-1950 pav-5981-1804 pav-533--3106 pav-2324-8094 pav-5761-3839 pav-6544-2758 pav--718--10584 pav-4350-1794 pav--1647-4128 pav--2243--13526
    pav-6613-2786 pav-5191-4604 pav-1958--1086 pav-2800-1592 pav-935-3808 pav-464--3961 pav--111--3305 pav--1497--6006
    ''',
    'brick': '''
    pav-6294-4891 pav--1862--11525 pav--2480--11668 pav-1123-3481 pav-351--12069 pav--694--9385 pav-4082-6775 pav--3987-7091
    ''',
    'asphalt': '''
    pav-9338-8806 pav-9569-8390 pav-9380-8421 pav-8842-8867 pav-8873-8639 pav-9089-8835 pav-8749-8653 pav-8964-8853
    ''',
    'none': '''
    pav-6821--4663 pav-8174--1870 pav-6349--5644
    pav-2889-7240 pav--879--3115 pav-5077--7989 pav-9025--143 pav-473-10922 pav-8984-9838 pav-2202-3104 pav-12273-9203 pav-8229-10624 pav-8571-3408
    pav-9079--24 pav--1014--3165 pav--411-12428 pav-59-14118 pav--3188-9939 pav-5968-1430
    ''',
    'alone': '''
    pav-2537-9726 pav-3878-15029 pav-12256-7434 pav--4321--2218 pav-1876-2147 pav-6004--1645 pav-5902--1880 pav--2052--2292 pav-4747--8400
    pav-7516--226 pav--976-2683 pav-4204--2055 pav-3203-1538 pav--2172-11379 pav-9768-10726 pav-4264--2075 pav--3027-7325 pav-6522--2407
    pav--2567--14750 pav--1203--8914 pav-4196-1016 pav-5150-5341 pav--1940-767 pav--1193--1451 pav-9794-10974 pav--1873--3340 pav-5409--5970
    pav--512-13391 pav-226-10125 pav-10077-10105 pav-3992-9143 pav-4623-3578 pav-1921--7168
    ''',
}.items()}
READ = G.WORK / 'paving-read.json'


def level(c):
    return c @ np.array([0.3, 0.59, 0.11])


def hexed(c):
    return G.hexed(c)


def shapes_of(rows):
    out = []
    for r in rows:
        g = Polygon(C.metres(r['ring']), [C.metres(h) for h in r.get('holes') or [] if len(h) > 3])
        out.append(g if g.is_valid else g.buffer(0))
    return out


class Lit:
    """One square with its margin: each flight's picture, and which of its cells lie open in the sun."""

    def __init__(self, x, z, sun_of, gain):
        self.w = w = G.Window(x - MARGIN, z - MARGIN, x + SQUARE + MARGIN, z + SQUARE + MARGIN)
        under = cv2.dilate(((w.top > 1.0) | (w.roof > 0.3)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        self.sun, self.open = {}, ~under
        for year in FLIGHTS:
            c = photo(w, year).astype(np.float32)
            if year != '2023':
                c = c * gain
            dark = cv2.dilate(shade(w.top, *sun_of[x, z, year], CELL).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
            # Lit by the sky alone: dark, and with as much blue in it as red. Paving in the sun is warm. Fresh tar in the
            # sun is as dark and quite gray, and in the shade a fifth bluer than that: it has a line of its own.
            open_ = ~under & ~dark & (level(c) > 20)
            self.sun[year] = c, open_ & ~((level(c) < 118) & (c[:, :, 2] > c[:, :, 0] * 0.97)), open_ & ~((level(c) < 118) & (c[:, :, 2] > c[:, :, 0] * 1.09))

    def cells(self, m, years=FLIGHTS, tar=False):
        return np.concatenate([self.sun[y][0][m & self.sun[y][2 if tar else 1]] for y in years])


def calibrated(sun_of):
    """How much the older flight has to be brightened in each color to match the newer, over tar in the sun in both."""
    ratios = []
    for x, z in squares()[::3]:
        a = Lit(x, z, sun_of, np.ones(3, np.float32))
        m = a.sun['2023'][1] & a.sun['2022'][1] & (a.w.asphalt > 0.8)
        if m.sum() > 2000:
            ratios.append(np.median(a.sun['2023'][0][m], 0) / np.median(a.sun['2022'][0][m], 0))
    gain = np.median(ratios, 0)
    print('gain of 2022', gain.round(3), 'from', len(ratios), 'squares', flush=True)
    return gain.astype(np.float32)


def middle(c):
    """The tone of a slab from its cells in the sun: the middle of its brighter ones, for wet spots, joints and stains are dark."""
    light = level(c)
    c = c[(light > 0.72 * np.percentile(light, 85)) & (light < 252)] if len(c) > 12 else c
    return np.median(c, 0) if len(c) else None


def common(c):
    """The tone most of a dark lot has: its pale lines, the walks along it and the white cars on it would draw the middle of the brighter cells up."""
    light = level(c)
    many = np.convolve(np.histogram(light, np.arange(20, 260, 4))[0].astype(float), [1, 2, 3, 2, 1], 'same')
    return np.median(c[np.abs(light - 22 - 4 * np.argmax(many)) < 16], 0)


def tones():
    path = C.DATA / 'grounds-2026.json'
    data = json.loads(path.read_text())
    sun_of = suns()
    gain = calibrated(sun_of)
    rows = base(data)
    paving, lawns = shapes_of(rows), shapes_of(data['lawns'])
    lots = [k for k, r in enumerate(data['lawns']) if not r.get('turf')]
    paved, plots = STRtree(paving), STRtree([lawns[k] for k in lots])
    slab, grass = [[] for _ in paving], [[] for _ in lawns]
    strong, tar, black = [[] for _ in paving], [[] for _ in paving], np.zeros((len(paving), 2))
    wide, tall = (G.EAST - G.WEST) // PATCH, (G.SOUTH - G.NORTH) // PATCH
    seen, worn = np.zeros((tall, wide)), np.zeros((tall, wide))
    for x, z in squares():
        a = Lit(x, z, sun_of, gain)
        w = a.w
        core = box(x, z, x + SQUARE, z + SQUARE)
        for k in paved.query(core, 'intersects'):
            m = w.draw(paving[k].buffer(-0.25) if paving[k].buffer(-0.25).area > 1 else paving[k]) & w.draw(core)
            v = w.strength[m]
            slab[k].append(a.cells(m).astype(np.uint8))
            tar[k].append(a.cells(m, tar=True).astype(np.uint8))
            strong[k].append(v[v > 0])
            # What no height near it explains and is dark in both flights is dark paving, and not the shade of something that is gone.
            (c, _, one), (d, _, two) = (a.sun[y] for y in FLIGHTS)
            both = m & one & two
            black[k] += both.sum(), (both & (level(c) < 122) & (level(d) < 122)).sum()
        turf = (w.grass > 0.5) & (w.paved < 0.3) & (w.asphalt < 0.3)
        for j in plots.query(core, 'intersects'):
            m = w.draw(lawns[lots[j]]) & w.draw(core) & turf
            grass[lots[j]].append(a.cells(m))
        # Straw and bare soil among the grass: redder than it is green, as mown grass never is.
        c, ok, _ = a.sun['2023']
        soft = ok & (w.paved < 0.35) & (w.asphalt < 0.35) & (w.pool < 0.2) & (w.wood < 0.2) & (w.sea < 0.2) & (w.turf < 0.3) & (w.top < 0.4)
        dry = soft & ((w.bare > 0.5) | (c[:, :, 0] > c[:, :, 1] * 1.03)) & (level(c) > 70) & (c[:, :, 2] < c[:, :, 0] * 0.95)
        n, many = round(PATCH / CELL), SQUARE // PATCH
        j, i = round((z - w.z0) / CELL), round((x - w.x0) / CELL)
        for m, into in ((soft, seen), (dry, worn)):
            into[(z - G.NORTH) // PATCH:, (x - G.WEST) // PATCH:][:many, :many] += m[j:j + many * n, i:i + many * n].reshape(many, n, many, n).sum((1, 3))
        print(x, z, flush=True)
    slab, tar, grass = ([np.concatenate(v) if v else np.zeros((0, 3), np.uint8) for v in some] for some in (slab, tar, grass))
    strong = [np.concatenate(v) if v else np.zeros(0) for v in strong]
    with open(LIT, 'wb') as f:
        pickle.dump((slab, tar, black, strong, [g.astype(np.uint8) for g in grass], seen, worn), f)
    settle()


def settle():
    """Gives every piece of paving and every lawn its tone from its cells in the sun."""
    path = C.DATA / 'grounds-2026.json'
    data = json.loads(path.read_text())
    with open(LIT, 'rb') as f:
        slab, tar, black, strong, grass, seen_cells, worn = pickle.load(f)
    rows = base(data)
    shapes = shapes_of(rows)
    assert len(rows) == len(slab) and len(data['lawns']) == len(grass), 'the records have changed since their cells were read'
    count = dict.fromkeys(('sunlit', 'beside', 'usual', 'tar', 'black'), 0)
    for k, (r, v, (n, dark)) in enumerate(zip(rows, strong, black)):
        # Dark in both flights where nothing shades it: tar, whatever the first reading called it.
        if r['surface'] == 'concrete' and r['use'] in ('driveway', 'patio', 'parking', 'service') and n > 150 and dark > n * 0.55:
            r['surface'], r['confidence'], count['black'] = 'asphalt', 'interpreted', count['black'] + 1
        if r['surface'] == 'asphalt' or (r['surface'] == 'concrete' and len(v) and np.median(v) < 125):
            slab[k] = tar[k]
    seen = [None if len(c) < ENOUGH else (common if r['surface'] == 'asphalt' and len(c) > 500 else middle)(c.astype(np.float32)) for r, c in zip(rows, slab)]
    for r, c, v in zip(rows, seen, strong):
        # Gray in the sun, and it swallows the pulse as tar does: the first reading called it concrete.
        if c is not None and r['surface'] == 'concrete' and r['use'] in ('driveway', 'patio', 'parking', 'service', 'walk') and level(c) < 146 and len(v) and np.median(v) < 125:
            r['surface'], r['confidence'], count['tar'] = 'asphalt', 'interpreted', count['tar'] + 1
    # The usual tone of each covering and use, from all that was seen in the sun.
    usual = {}
    for r, c in zip(rows, seen):
        if c is not None:
            usual.setdefault(r['surface'], []).append(c)
            usual.setdefault((r['surface'], r['use']), []).append(c)
    tree = STRtree(shapes)
    for k, (r, g) in enumerate(zip(rows, shapes)):
        r.pop('colorFrom', None)
        c, how = seen[k], 'sunlit'
        if c is None:
            near = [j for j in tree.query(g.buffer(0.7), 'intersects') if j != k and seen[j] is not None and rows[j]['surface'] == r['surface']]
            if near:
                c, how = seen[max(near, key=lambda j: (rows[j]['use'] == r['use'], len(slab[j])))], 'beside'
            else:
                same = usual.get((r['surface'], r['use']), [])
                same = same if len(same) >= 8 else usual.get(r['surface'], [])
                c, how = (np.median(same, 0), 'usual') if same else (None, 'usual')
        if c is not None:
            r['color'] = hexed(c)
        r['tone'] = how
        count[how] += 1
    print('paving', count)
    # The alleys and the yards that lanes.py added are no part of that reading.
    data['paving'] = joined(rows) + [r for r in data['paving'] if r['id'].startswith('lan-')]
    data['joined'] = True
    # A lawn: the middle of its grass in the sun, and how much of that grass has gone from green to straw or to bare soil.
    count = dict.fromkeys(('sunlit', 'usual'), 0)
    known = [np.median(c, 0) for r, c in zip(data['lawns'], grass) if len(c) >= 200]
    for r, c in zip(data['lawns'], grass):
        if r.get('turf'):
            continue
        r['tone'] = 'sunlit' if len(c) >= 200 else 'usual'
        r['color'] = hexed(np.median(c if len(c) >= 200 else known, 0))
        if len(c) >= 200:
            r['dry'] = round(float(np.mean((c[:, 0] > c[:, 1] * 1.05) & (level(c) > 90))), 2)
        count[r['tone']] += 1
    print('lawns', count)
    rows = [''.join('.' if n < 60 else chr(48 + round(63 * d / n)) for n, d in zip(*line)) for line in zip(seen_cells, worn)]
    data['cover'] = {'west': G.WEST, 'north': G.NORTH, 'size': PATCH, 'source': 'county-aerial-2023', 'date': '2022-12', 'confidence': 'measured', 'rows': rows}
    note = ' The tones of paving and lawns were read again by scripts/scene/shade.py from what lay in the sun in one flight or the other: `tone` says whether a piece was seen in the sun (`sunlit`), has the tone of the piece it runs on into (`beside`, interpreted) or the middle of all of its make (`usual`, estimated). `dry` is the share of a lawn in the sun that is straw or bare soil, and `cover` has the same for every cell of 8 m, east and then south, in 64 steps from "0", or a dot where too little was seen.'
    data['note'] = data['note'].split(' The tones of paving and lawns were read again')[0] + note
    C.write('grounds-2026.json', data)


def base(data):
    """The paving as it was read, before its pieces were joined: joining takes names away, so what was read is kept beside."""
    if 'joined' in data:
        return json.loads(READ.read_text())
    READ.write_text(json.dumps(data['paving']))
    return data['paving']


def joined(rows):
    """One drive is one piece. The reading cut a drive or a terrace where its tone changed, mostly at the line of a shadow, and
    left a hand of grass in the cut. Pieces of one use, one covering and nearly one tone that all but touch are drawn as one,
    and a cut between two that differ is closed."""
    names = lambda key: set(EYE[key])
    left = names('none')
    for surface in ('paver', 'brick', 'asphalt'):
        for r in rows:
            if r['id'] in names(surface):
                r['surface'], r['confidence'] = surface, 'interpreted'
    shapes, cut = shapes_of(rows), set()
    # Rows that a place finished by hand calls by name keep it.
    by_hand = set(re.findall(r'"(pav-[0-9-]+)"', ''.join(f.read_text() for f in [*C.DATA.glob('places/*.json'), *C.DATA.glob('*by-hand*.json')])))
    streets = json.loads((C.DATA / 'streets-2026.json').read_text())
    listed = lambda name: streets[name] if isinstance(streets[name], list) else streets[name]['rows']
    roads = shapes_of(listed('roads'))
    # What lies in the carriageway is the street's own. A piece that reaches over the curb ends there.
    ways = STRtree(roads)
    for k, g in enumerate(shapes):
        hit = [roads[j] for j in ways.query(g, 'intersects')]
        if not hit or rows[k]['id'] in by_hand:
            continue
        rest = g.difference(unary_union(hit).buffer(-0.25))
        rest = max(getattr(rest, 'geoms', [rest]), key=lambda q: q.area)
        if rest.area < max(4, g.area * 0.4):
            left.add(rows[k]['id'])
        elif rest.area < g.area - 0.5:
            shapes[k] = rest
            cut.add(k)
    round_ = roads + [LineString(C.metres(r['line'])).buffer(0.75) for name in ('sidewalks', 'paths') for r in listed(name)]
    for name in ('island', 'scene'):
        round_ += [Polygon(C.metres(b['ring'])).buffer(0) for b in json.loads((C.DATA.parents[1] / f'src/content/{name}.generated.json').read_text())['buildings'] if len(b['ring']) > 3]
    tree = STRtree(shapes + round_)
    for k, (r, g) in enumerate(zip(rows, shapes)):
        if r['use'] != 'pool-deck' and g.area < 30 and r['id'] not in names('alone') and r['id'] not in by_hand and not any(j != k for j in tree.query(g, 'dwithin', distance=0.8)):
            left.add(r['id'])
    tone = lambda r: np.array([int(r['color'][i:i + 2], 16) for i in (1, 3, 5)], float)
    whole = [k for k, r in enumerate(rows) if r['id'] not in left]
    part = {k: k for k in whole}

    def head(k):
        while part[k] != k:
            k = part[k]
        return k

    plain = lambda r: not any(key in r for key in ('joints', 'lift', 'climb', 'edge', 'wood', 'ref'))
    tree = STRtree([shapes[k] for k in whole])
    pairs = sorted({(min(k, whole[j]), max(k, whole[j])) for k in whole for j in tree.query(shapes[k], 'dwithin', distance=0.6) if whole[j] != k}, key=lambda p: shapes[p[0]].distance(shapes[p[1]]))
    for a, b in pairs:
        r, q = rows[a], rows[b]
        a, b = head(a), head(b)
        if a == b or r['surface'] != q['surface'] or r['use'] != q['use'] or r['use'] == 'court' or not plain(r) or not plain(q) or np.abs(tone(r) - tone(q)).max() > 34:
            continue
        named = [k for k in part if head(k) in (a, b) and rows[k]['id'] in by_hand]
        if len(named) > 1:
            continue
        both = [k for k in part if head(k) in (a, b)]
        if unary_union([shapes[k] for k in both]).buffer(0.32, join_style='mitre').buffer(-0.32, join_style='mitre').geom_type != 'Polygon':
            continue
        # The one with a name of its own, or else the larger, gives the piece its name.
        first = named[0] if named else max((a, b), key=lambda k: shapes[k].area)
        part[a] = part[b] = part[first] = first
    out, sizes = [], Counter()
    for k in whole:
        if head(k) != k:
            continue
        mine = [j for j in whole if head(j) == k]
        g = unary_union([shapes[j] for j in mine])
        r = dict(rows[k])
        if len(mine) > 1:
            sizes[len(mine)] += 1
            g = g.buffer(0.32, join_style='mitre').buffer(-0.32, join_style='mitre').simplify(0.06)
            weight = np.array([shapes[j].area * (3 if rows[j]['tone'] == 'sunlit' else 1) for j in mine])
            r['color'] = hexed(np.sum([tone(rows[j]) * w for j, w in zip(mine, weight)], 0) / weight.sum())
            r['tone'] = next((t for t in ('sunlit', 'beside') if any(rows[j]['tone'] == t for j in mine)), 'usual')
            r['of'] = len(mine)
        out.append([r, g, len(mine) > 1 or k in cut])
    # A cut of up to half a meter between two pieces that stay apart: the lower of the two runs on to the other.
    order = ['walk', 'patio', 'pool-deck', 'driveway', 'service', 'parking', 'plaza', 'court']
    tree = STRtree([g for _, g, _ in out])
    closed = 0
    for a, (r, g, _) in enumerate(out):
        for b in tree.query(g, 'dwithin', distance=0.5):
            q, h, _ = out[b]
            if b == a or order.index(r['use']) > order.index(q['use']) or (r['use'] == q['use'] and a > b) or not plain(r) or not 0.02 < g.distance(h):
                continue
            two = union_all([out[a][1], h], grid_size=0.001)
            gap = two.buffer(0.26, join_style='mitre').buffer(-0.26, join_style='mitre').difference(two, grid_size=0.001)
            grown = union_all([out[a][1], gap.buffer(0.02).difference(h, grid_size=0.001)], grid_size=0.001).buffer(0)
            if grown.geom_type == 'Polygon' and grown.area < out[a][1].area * 1.15 + 1:
                out[a][1], out[a][2] = grown, True
                closed += 1
    # A bed that was traced by hand stays open in what was closed or joined over it.
    hands = [json.loads(f.read_text()) for f in [*C.DATA.glob('places/*.json'), *C.DATA.glob('grounds-by-hand*.json')]]
    beds = shapes_of([b for f in hands for b in f.get('grounds', f).get('beds', [])])
    open_ = STRtree(beds)
    for a, (r, g, _) in enumerate(list(out)):
        over = [beds[j] for j in open_.query(g, 'intersects') if beds[j].intersection(g).area > 0.05]
        if not over:
            continue
        rest = g.difference(unary_union(over).buffer(0.03, join_style='mitre'))
        parts = sorted((q for q in getattr(rest, 'geoms', [rest]) if q.area > 1), key=lambda q: -q.area)
        out[a][1:] = [parts[0] if parts else g, bool(parts)]
        out += [[{**r, 'id': f"{r['id']}-{n + 2}"}, q, True] for n, q in enumerate(parts[1:])]
    rows = []
    for r, g, changed in out:
        if changed:
            r['ring'] = C.lonlat(list(g.exterior.coords)[:-1])
            holes = [C.lonlat(list(h.coords)[:-1]) for h in g.interiors if Polygon(h).area > 0.8]
            r.pop('holes', None)
            if holes:
                r['holes'] = holes
        rows.append(r)
    print(len(left), 'pieces left out;', len(cut), 'cut off at the curb;', sum(n * k for n, k in sizes.items()), 'joined into', sum(sizes.values()), ';', closed, 'cuts closed;', len(rows), 'pieces of paving')
    return rows


def streets():
    """The tone of every piece of street from its cells in the sun. The first reading was evened from piece to piece until no
    two that meet differed by more than three steps, which made the dark new asphalt of the boulevard and the pale old side
    streets one gray. Only what the camera's own strips can make, some six steps, is evened now."""
    path = C.DATA / 'streets-2026.json'
    data = json.loads(path.read_text())
    sun_of = suns()
    gain = calibrated(sun_of)
    rows = data['roads']['rows']
    shapes = shapes_of(rows)
    tree = STRtree(shapes)
    cells = [[] for _ in rows]
    for x, z in squares():
        core = box(x, z, x + SQUARE, z + SQUARE)
        hit = tree.query(core, 'intersects')
        if not len(hit):
            continue
        a = Lit(x, z, sun_of, gain)
        for k in hit:
            inner = shapes[k].buffer(-0.8)
            if not inner.is_empty:
                # The newest flight alone, as long as it shows enough: a street may have been laid again between the two.
                m = a.w.draw(inner) & a.w.draw(core)
                cells[k].append(np.concatenate([a.cells(m, ('2023',), tar=rows[k]['surface'] == 'asphalt')[::3], np.empty((0, 3), np.float32)]))
        print(x, z, flush=True)
    seen = []
    for c in cells:
        c = np.concatenate(c) if c else np.empty((0, 3), np.float32)
        # The paint and the cars on it are not the street: the middle of the darker three quarters.
        seen.append(np.median(c[level(c) <= np.percentile(level(c), 85)], 0) if len(c) >= 80 else None)
    with open(ROADS, 'wb') as f:
        pickle.dump(seen, f)
    paved()


def paved():
    """Writes what `streets` read."""
    data = json.loads((C.DATA / 'streets-2026.json').read_text())
    with open(ROADS, 'rb') as f:
        seen = pickle.load(f)
    rows = data['roads']['rows']
    for r in rows:
        # Called paving stones on the shared map, and blacktop in the photograph (see streets.py).
        r['surface'] = 'asphalt' if r['surface'] == 'paver' else r['surface']
    for r, c in zip(rows, seen):
        # Two ends of side streets that count as brick with their crossings there are plain gray in the sun. Brick is not.
        if r['surface'] == 'brick' and c is not None and np.ptp(c) < 28:
            r['surface'] = 'asphalt'
    shapes = shapes_of(rows)
    assert len(rows) == len(seen), 'the streets have changed since they were read'
    tree = STRtree(shapes)
    near = [[j for j in tree.query(g, 'dwithin', distance=0.3) if j != k and rows[j]['surface'] == rows[k]['surface']] for k, g in enumerate(shapes)]
    tone = [None if c is None else c.astype(float) for c in seen]
    count = dict.fromkeys(('sunlit', 'beside', 'usual'), 0)
    usual = {s: np.median([c for c, r in zip(tone, rows) if c is not None and r['surface'] == s], 0) for s in {r['surface'] for r in rows}}
    how = ['sunlit' if c is not None else None for c in tone]
    while True:
        more = {k: np.mean([tone[j] for j in near[k] if tone[j] is not None], 0) for k in range(len(rows)) if tone[k] is None and any(tone[j] is not None for j in near[k])}
        if not more:
            break
        for k, c in more.items():
            tone[k], how[k] = c, 'beside'
    for k in range(len(rows)):
        if tone[k] is None:
            tone[k], how[k] = usual[rows[k]['surface']], 'usual'
    # Six steps are the camera's: neighbors closer than that go half way toward one another.
    for _ in range(3):
        tone = [np.mean([c, *[tone[j] for j in near[k] if abs(level(tone[j]) - level(c)) < 6]], 0) if near[k] else c for k, c in enumerate(tone)]
    for r, c, h in zip(rows, tone, how):
        r['color'], r['tone'] = hexed(c), h
        count[h] += 1
    print('streets', count, np.percentile([level(c) for c in tone], [5, 25, 50, 75, 95]).round())
    data['roads']['note'] = data['roads']['note'].split(' The color is')[0] + ' The color is that of the street in the sun, from the photograph of 2022-11 to 2023-01 (scripts/scene/shade.py): `tone` says whether the piece was seen there (`sunlit`), has the tone of the pieces it meets (`beside`) or the middle of its make (`usual`). Neighbors closer than six steps of 255 are evened.'
    import streets as written   # noqa: PLC0415 (it takes the whole toolbox of the streets with it)
    written.save(data)


if __name__ == '__main__':
    {'sun': sun, 'settle': settle, 'streets': streets, 'paved': paved}.get(sys.argv[1] if len(sys.argv) > 1 else '', tones)()
