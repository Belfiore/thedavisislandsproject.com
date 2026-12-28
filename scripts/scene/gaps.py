"""Closes the gaps in the ground: where the sun shows paving or bare soil and the map has a lawn, and the other way round.

  python scripts/scene/gaps.py sun      what is paved or bare and what is grass in the sun, for the whole island (some minutes)
  python scripts/scene/gaps.py          the rows `gap-...` and `worn` of data/scene/grounds-2026.json, made anew

grounds.py reads every lot by itself and streets.py every street, and each keeps a hand's breadth off what the other has. So a
strip of lawn an arm wide lay between many a lot and its alley, a walk ended a step short of the curb, and the ramp at a corner
was grass. Here the whole island is one picture. What each flight saw in the sun is sorted into gray and green
(shade.py says where the sun reached the ground), then the map's own pieces are laid over it, and what is gray where the map has nothing is
a gap. One that lies against paving, a walk or a street along a fair part of its rim is paved: it takes the tone and the make
of what it lies against where the two are alike, else its own. One that lies by itself in a lawn is ground worn bare, which has no edge.
And where grass stands in the sun on what was drawn as paving, the paving is cut back to it.

What neither flight saw in the sun, under crowns and north of houses, is not judged here. To be run after mend.py, whose
traces come first, and before plain.py, which gives the paving its edges: it compiles the ground twice, once without its own rows to see where the gaps are.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import common  # noqa: E402
import grounds as G  # noqa: E402
import lidar as L  # noqa: E402
import mend  # noqa: E402
import shade as S  # noqa: E402

HOME = Path(__file__).resolve().parents[2]
SEEN = G.WORK / 'bare.npz'
C = G.CELL
ROUND = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
# What a look at the photograph has shown to be otherwise than the rules below have it, by a place in it and how far round it that
# holds. First what is neither paved nor bare: a house that the photograph still has and the lidar of January 2025 has not, with
# its yard; a bed; a median; a trampoline; a lawn in the shade of its house. Then what is dug up. Then what is paved, though it lies against little of what is drawn: a drive that ends
# at a gate, a walk across a verge.
NEITHER = ((456, 385, 14), (-248, -889, 20), (104, 1220, 18), (-195, -210, 18), (-323, 939, 16), (-143, -1403, 24), (-131, -1399, 16), (-209, -824, 14), (125, 1246, 9), (132, 1192, 6), (373, -669, 14), (134, -918, 7), (103, 1152, 7), (181, 580, 5), (-15, 1305, 5), (107, 1143, 5), (-208, -1275, 5), (697, 200, 5), (-134, -1409, 6), (-377, -531, 6), (308, 103, 8), (299, 114, 6), (-386, 923, 5), (-73, 1079, 5), (-210, -1654, 5), (804, 403, 5), (89, -818, 5), (368, 1110, 5), (-199, -264, 4), (-65, 1132, 6), (-136, 136, 6))
SOIL = ((33, 1040), (67, 46), (603, 51), (107, 412), (1127, 1333), (1117, 1359))
PAVED_TOO = ((632, 1050), (1007, 1092), (909, 1057), (1214, 714), (850, 1062), (834, 1053), (991, 1046), (125, -980), (21, -1500), (307, 351), (238, -329), (102, -277), (-240, -280), (-190, -728), (234, -588), (-36, -667), (-80, 894), (161, 1390), (343, -1052), (-191, -1624), (-119, -285), (142, 1175), (130, 57), (-271, 190))


def seen():
    """Gray in the sun, and green in the sun, a cell of 0.2 m each: one of either flights says so and none denies it."""
    sun_of = S.suns()
    gain = S.calibrated(sun_of)
    gray, green = np.zeros((G.TALL, G.WIDE), np.uint8), np.zeros((G.TALL, G.WIDE), np.uint8)
    for x, z in S.squares():
        a = S.Lit(x, z, sun_of, gain)
        w = a.w
        p, g = np.zeros(w.size, bool), np.zeros(w.size, bool)
        for year in S.FLIGHTS:
            c, ok, _ = a.sun[year]
            f = cv2.GaussianBlur(c, (0, 0), 0.8) + 2
            s = f.sum(2)
            warm, leaf, light = (f[..., 0] - f[..., 2]) / s, (2 * f[..., 1] - f[..., 0] - f[..., 2]) / s, f.mean(2)
            p |= ok & (((warm < 0.088) & (leaf < 0.04) & (light > 90)) | ((leaf < -0.03) & (light > 70)))
            g |= ok & (leaf > 0.055) & (warm > 0.075)
        j, i, n = round((z - w.z0) / C), round((x - w.x0) / C), round(S.SQUARE / C)
        q, k = round((z - G.NORTH) / C), round((x - G.WEST) / C)
        gray[q:q + n, k:k + n], green[q:q + n, k:k + n] = (p & ~g)[j:j + n, i:i + n], (g & ~p)[j:j + n, i:i + n]
    np.savez_compressed(SEEN, gray=gray, green=green)


def lay(picture, xy, value, holes=()):
    f = lambda r: np.round((np.asarray(r, float).reshape(-1, 2) - [G.WEST, G.NORTH]) / C * 16 - 8).astype(np.int32)
    cv2.fillPoly(picture, [f(r) for r in (xy, *holes)], value, shift=4)


def scene(ring):
    return np.column_stack(L.scene(*np.array(ring, float).T))


ROAD, PAVED, WALK, ELSE, HOUSE = 1, 2, 3, 4, 5


def drawn():
    """What the map draws, a cell of 0.2 m each, from the compiled file."""
    g = json.loads((HOME / 'src/content/grounds.generated.json').read_text())
    out = np.zeros((G.TALL, G.WIDE), np.uint8)
    half = lambda r: np.array(r, float) / 10
    for r in g['roads']:
        lay(out, half(r['r']), ROAD, [half(h) for h in r.get('h', ())])
    for r in g['paving']:
        if r['s'] != 'turf' and 'y' not in r:
            lay(out, half(r['r']), PAVED, [half(h) for h in r.get('h', ())])
    for w in g['walks']:
        p = half(w['p']).reshape(-1, 2)
        if len(p) > 1:
            for q in parts(LineString(p).buffer(w['w'] / 20, cap_style=2)):
                lay(out, q.exterior.coords, WALK, [h.coords for h in q.interiors])
    for r in [*g['pools'], *g.get('beds', []), *g['docks']]:
        lay(out, half(r['r']), ELSE)
    for name in ('scene', 'island'):
        for b in json.loads((HOME / f'src/content/{name}.generated.json').read_text())['buildings']:
            lay(out, scene(b['ring']), HOUSE)
    for b in json.loads((common.DATA / 'outbuildings-2026.json').read_text())['buildings']:
        lay(out, scene(b['footprint']['ring']), HOUSE)
    return out


def parts(g):
    return [p for q in getattr(g, 'geoms', [g]) for p in getattr(q, 'geoms', [q]) if p.geom_type == 'Polygon' and p.area > 0.01]


def mine():
    """The ground this script answers for: the island behind its shore, without the fields, the airfield, the beach and the cages, which have records of their own, and a step off every eave."""
    land = np.zeros((G.TALL, G.WIDE), np.uint8)
    for p in parts(G.island()):
        lay(land, p.exterior.coords, 1)
    land = cv2.erode(land, ROUND(27))
    read = lambda name: json.loads((common.DATA / name).read_text())
    for r in read('fields-2026.json')['grounds']:
        lay(land, scene(r['ring']), 0)
    lay(land, scene(read('airfield-2026.json')['outline']), 0)
    shore = read('shore-2026.json')
    for kind in ('washed', 'poured', 'slabs', 'mud'):
        for r in shore.get(kind, []):
            lay(land, scene(r['ring']), 0)
    for r in read('cages-2026.json')['cages']:
        lay(land, scene(r['ring']), 0)
    for file in sorted((common.DATA / 'places').glob('*.json')):
        # A place that was traced whole stays as it was traced.
        own = json.loads(file.read_text()).get('grounds', {})
        for area in [*own.get('areas', []), *(c for c in own.get('cuts', []) if 'paving' in c['of'])]:
            lay(land, scene(area['ring']), 0)
    for area in read('grounds-by-hand-2026.json').get('areas', []):
        lay(land, scene(area['ring']), 0)
    return land


def pieces(mask, least):
    """The connected pieces of a mask of `least` square meters and more: the label picture, and their boxes and areas."""
    n, label, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=4)
    return label, [(k, *stats[k][:4], stats[k][4] * C * C) for k in range(1, n) if stats[k][4] * C * C >= least]


def outline(mask, x0, z0):
    """A mask as one polygon in scene meters, its edges drawn straight: a plain box where it is one, else the outline without its steps."""
    big = cv2.resize(mask, None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST)
    big = (cv2.GaussianBlur(big.astype(np.float32), (0, 0), 4) > 0.5).astype(np.uint8)
    lines, _ = cv2.findContours(big, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not lines:
        return None
    line = max(lines, key=cv2.contourArea).reshape(-1, 2)
    if len(line) < 4:
        return None
    p = Polygon((line + 0.5) * C / 4 + [x0, z0]).buffer(0)
    p = max(parts(p), key=lambda q: q.area, default=None)
    if p is None:
        return None
    box = p.minimum_rotated_rectangle
    if p.area > 0.8 * box.area:
        return box.buffer(0.12, join_style=2)
    return p.simplify(0.16)


def tone(rgb):
    return '#' + ''.join(f'{int(round(v)):02x}' for v in np.clip(rgb, 0, 255))


def gray_of(hex_):
    return sum(int(hex_[i:i + 2], 16) * w for i, w in ((1, 0.3), (3, 0.59), (5, 0.11)))


def shapes_of(name, key):
    out = []
    data = json.loads((common.DATA / name).read_text())[key]
    for row in data if isinstance(data, list) else data['rows']:
        g = make_valid(Polygon(common.metres(row['ring']), [common.metres(h) for h in row.get('holes', []) if len(h) > 2]))
        out.append((g, row['color'], row.get('surface', 'asphalt')))
    return out


def rings_of(g):
    return [p[0] for p in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']])]


def gaps(bare, map_, land):
    need = ((bare['gray'] > 0) & (map_ == 0) & (land > 0) & (cv2.dilate((map_ == HOUSE).astype(np.uint8), np.ones((9, 9), np.uint8)) == 0)).astype(np.uint8)
    need = cv2.morphologyEx(cv2.morphologyEx(need, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), cv2.MORPH_OPEN, ROUND(5))
    label, found = pieces(need, 2.0)
    near = shapes_of('grounds-2026.json', 'paving') + shapes_of('streets-2026.json', 'roads')
    for file in sorted((common.DATA / 'places').glob('*.json')):
        for row in json.loads(file.read_text()).get('grounds', {}).get('paving', []):
            near.append((make_valid(Polygon(common.metres(row['ring']))), row['color'], row['surface']))
    tree = STRtree([g for g, *_ in near])
    shore = unary_union([p.exterior for p in parts(G.island())])
    old = [Polygon(scene(r)) for f in json.loads((common.CACHE / 'city-footprints-island.geojson').read_text())['features'] for r in rings_of(f['geometry'])]
    lost = unary_union([p.buffer(0) for p in old]).difference(unary_union([common.shape(b).buffer(1) for b in common.buildings()]))
    paved, worn = [], []
    for k, i, j, w, h, area in found:
        x0, z0 = G.WEST + (i - 3) * C, G.NORTH + (j - 3) * C
        own = (label[j - 3:j + h + 3, i - 3:i + w + 3] == k).astype(np.uint8)
        rim = (cv2.dilate(own, np.ones((5, 5), np.uint8)) > 0) & (own == 0)
        about = map_[j - 3:j + h + 3, i - 3:i + w + 3][rim]
        share = lambda *kinds: float(np.isin(about, kinds).mean())
        at = (round(float(np.median(np.nonzero(own)[1])) * C + x0, 1), round(float(np.median(np.nonzero(own)[0])) * C + z0, 1))
        if any(np.hypot(at[0] - a, at[1] - b) < r for a, b, r in NEITHER):
            continue
        shape = outline(own, x0, z0)
        if shape is None or shape.area < 1:
            continue
        a = aerial.load(x0, z0, x0 + own.shape[1] * C, z0 + own.shape[0] * C)
        a = cv2.resize(np.asarray(a)[..., :3], (own.shape[1], own.shape[0]), interpolation=cv2.INTER_AREA)[own > 0].astype(float)
        light = a.sum(1)
        rgb = np.median(a[light >= np.quantile(light, 0.4)], axis=0)
        inland = shore.distance(shape.centroid)
        # The beach and the rocks along the water are the shore's own (shore.py). And a house that the photograph still has and the
        # lidar of January 2025 has not is gone: what lies there now nobody saw.
        if inland < 10 or lost.intersection(shape).area > 0.25 * shape.area:
            continue
        touch = share(ROAD, PAVED, WALK)
        box, full = shape.area / shape.minimum_rotated_rectangle.area, shape.area / shape.convex_hull.area
        beside = [(near[n][0].buffer(0.5).intersection(shape).area, near[n]) for n in tree.query(shape.buffer(0.5))]
        beside = max(beside, key=lambda b: b[0], default=(0, None))
        one = dict(at=at, area=area, color=tone(rgb), touch=touch, shape=shape, bare=min(1, area / shape.area), beside=beside[1] if beside[0] > 0.2 else None)
        # Paving is gray and has straight edges. Bare soil is brown and frayed. What is darker than old asphalt lay in the shade after all.
        gray, brown = gray_of(tone(rgb)), (rgb[0] - rgb[2]) / rgb.sum()
        if gray < 92:
            continue
        hard = box > 0.78 or full > 0.9 and touch > 0.12 or brown < 0.12 and touch >= 0.22 and (touch >= 0.45 or full > 0.85 or box > 0.7)
        hard = (hard and (brown < 0.15 or box > 0.8 and area < 30) or any(shape.distance(Point(p)) < 1.5 for p in PAVED_TOO)) and not any(shape.distance(Point(p)) < 1.5 for p in SOIL)
        if hard:
            paved.append(one)
        elif inland > 22:
            worn.append(one)
    return paved, worn


def grass(bare, map_, land):
    """Where grass stands in the sun on what the scripts drew as paving: outlines to cut out of it. A yellow curb or a green car is smaller, and thinner."""
    over = cv2.morphologyEx(((bare['green'] > 0) & (map_ == PAVED) & (land > 0)).astype(np.uint8), cv2.MORPH_OPEN, ROUND(6))
    label, found = pieces(over, 5.0)
    out = []
    for k, i, j, w, h, area in found:
        shape = outline((label[j - 3:j + h + 3, i - 3:i + w + 3] == k).astype(np.uint8), G.WEST + (i - 3) * C, G.NORTH + (j - 3) * C)
        if shape is not None and area / shape.convex_hull.area > 0.45:
            out.append(shape)
    return out


def rows(paved, worn):
    """The records: a piece of paving takes the tone and the make of what it lies against where its own reading is close to it."""
    out, bare = [], []
    known = dict(source='county-aerial-2023', date='2022-12', confidence='measured')
    for one in paved:
        color, surface = one['color'], 'concrete' if gray_of(one['color']) > 178 else 'asphalt'
        if one['beside'] and abs(gray_of(one['beside'][1]) - gray_of(color)) < 26:
            color, surface = one['beside'][1:]
        x, z = one['shape'].representative_point().coords[0]
        out.append({'id': f'gap-{round(x * 10)}-{round(z * 10)}', 'ring': common.lonlat(list(one['shape'].exterior.coords)[:-1]), 'use': 'service', 'surface': surface, 'color': color, **known, 'tone': 'sunlit', 'area': round(one['shape'].area, 1)})
    for one in worn:
        shape = one['shape'].simplify(0.35)
        x, z = shape.representative_point().coords[0]
        bare.append({'id': f'wor-{round(x * 10)}-{round(z * 10)}', 'ring': common.lonlat(list(shape.exterior.coords)[:-1]), 'color': one['color'], 'bare': round(max(0.45, one['bare']), 2), **known, 'area': round(shape.area, 1)})
    return out, bare


def main():
    path = common.DATA / 'grounds-2026.json'
    # Without its own rows of an earlier run first.
    text = [line for line in path.read_text().split('\n') if '"id":"gap-' not in line and '"id":"wor-' not in line]
    if any(line.startswith(' "worn": [') for line in text):
        n = next(k for k, line in enumerate(text) if line.startswith(' "worn": ['))
        del text[n:n + 2]
    write(path, text)
    compile_()
    seen_ = np.load(SEEN)
    map_, land = drawn(), mine()
    out, bare = rows(*gaps(seen_, map_, land))
    green = [(shape, {'paving', 'stalls', 'bays'}, 'grass') for shape in grass(seen_, map_, land)]
    text = path.read_text().split('\n')
    tally = {}
    for kind in ('paving', 'stalls', 'bays'):
        start = next(k for k, line in enumerate(text) if line.startswith(f' "{kind}": ['))
        end = next(k for k in range(start + 1, len(text)) if text[k].startswith(' ]'))
        old = [json.loads(line.rstrip(',')) for line in text[start + 1:end]]
        kept = {id(row): line.rstrip(',') for row, line in zip(old, text[start + 1:end])}
        new = mend.cut(old, kind, green, tally)
        text[start + 1:end] = [(kept.get(id(row)) or '  ' + json.dumps(row, ensure_ascii=False, separators=(',', ':'))) + ',' for row in new]
    dump = lambda row: '  ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + ','
    end = next(k for k, line in enumerate(text) if line.startswith(' "paving": [')) + 1
    end = next(k for k in range(end, len(text)) if text[k].startswith(' ]'))
    text[end - 1] = text[end - 1].rstrip(',') + ','
    text[end:end] = [dump(r) for r in out]
    at = next(k for k, line in enumerate(text) if line.startswith(' "stalls": ['))
    text[at:at] = [' "worn": [', *[dump(r) for r in bare], ' ],']
    write(path, text)
    compile_()
    print(f'{len(out)} gaps paved, {sum(r["area"] for r in out):.0f} m2 · {len(bare)} places worn bare, {sum(r["area"] for r in bare):.0f} m2 · {len(green)} patches of grass in {tally.get("paving", 0):.0f} m2 of paving')


def write(path, text):
    # The last row of a list has no comma after it.
    body = re.sub(r'},(\n ?\])', r'}\1', '\n'.join(text))
    path.write_text(mend.counted(body))


def compile_():
    subprocess.run(['node', 'scripts/compile-grounds.mjs'], check=True, cwd=HOME, stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    seen() if 'sun' in sys.argv else main()
