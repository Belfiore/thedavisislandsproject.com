"""The far shores as they look from the air: what stands round Davis Islands, quieter than the island itself.

  python scripts/scene/far.py fetch      the photographs, outlines and streets it reads, into .local/scene/far
  python scripts/scene/heights.py        how high everything there stands, from the lidar, into the same place
  python scripts/scene/far.py            writes data/scene/far-2026.json

Harbour Island, downtown, Hyde Park, Ybor, the port at Hookers Point and what goes on past them. It is the setting of the map
and no survey: the ground as flat pieces of one tone each, the streets as plain ribbons, the buildings as plain blocks, the
tanks of the port, and the crowns of the larger trees.

  ground   the County's aerials of the winters of 2021/22 and 2022/23 (src-3207) at 1.2 m to the pixel, gathered into flat
           patches (far_ground.py): lawns, yards, roads, ponds. No picture is kept: only the outline of each patch in a few
           corners, and a tone for it out of a small palette. Past them there is one quiet tone, a little lighter or darker by
           the same photographs at 10 m to the pixel.
  coast    past the window of the chart (data/port/port.json) the shore of Tampa Bay as OpenStreetMap draws it, and the river
           above downtown from the photographs. Inside the window the chart is kept, but for one stretch of Harbour Island
           where it follows the ends of the docks and not the seawall: that is read from the photograph.
  blocks   the City's building outlines (src-3201), simplified to a few corners. Their heights: the 2025 lidar (src-3205)
           where heights.py reached, and there a large building is as many blocks as it has levels; else what OpenStreetMap
           gives a building that somebody measured, or its count of storeys, the City's or the County roll's; else the height
           OpenStreetMap has from an import, less the 6.3 m by which 1,887 of those heights stand above the lidar on the
           island; else an ordinary height for that size, marked estimated.
  streets  OpenStreetMap, motorway to residential, at an ordinary width for the kind; past its box the City's lines of the
           main roads. Rails, courts, pools and the docks it has are its lines too. The private docks no map has, and the
           small boats at them, are what the lidar shows over the water close to a shore.
  tanks    OpenStreetMap's storage tanks of the port, as high as the lidar has them, and the rest by their breadth.
  basins   the open basins of the treatment plant, by eye from the photograph (BASINS), as high as the lidar has them.
  trees    crowns the lidar shows over three meters high where the photograph is green, the small ones left out.

What is written has no owner, folio, address or name in it. scripts/compile-far.mjs packs it for the map.
"""
import io
import json
import math
import subprocess
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as N

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud  # noqa: E402
import far_ground as G  # noqa: E402
import heights as H  # noqa: E402
import lidar as L  # noqa: E402

FAR = L.CACHE / 'far'
OUT = Path('data/scene/far-2026.json')
# What the streets, the buildings and the tones are wanted for: the window of the chart and a little more.
BOX = (-82.4860, 27.8900, -82.4220, 27.9610)
YEARS = ('2023', '2022')
# Where the ground is drawn in patches: the window of the chart, and to the west and east what a view of it still shows.
DETAIL = {'west': -2760, 'north': -4000, 'size': 2, 'across': 3560, 'down': 3500}
# And the wide sheet of tones, for what goes on past it until the haze takes it.
WIDE = {'west': -7200, 'north': -8400, 'size': 90, 'across': 160, 'down': 160}
# How far the coast is read.
REACH = 16000
CITY = 'https://arcgis.tampagov.net/arcgis/rest/services/BaseMaps/BuildingFootprint/FeatureServer/0'
COUNTY = 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0'
ROADS = 'https://arcgis.tampagov.net/arcgis/rest/services/Roads/RoadsCenterline/FeatureServer/0'
OSM = 'https://api.openstreetmap.org/api/0.6/map.json?bbox='


# ---------------------------------------------------------------- fetching


def curl(*more):
    return subprocess.run(['curl', '-sS', '-m', '120', '--retry', '3', '-A', aerial.AGENT, *more], capture_output=True)


def rows_of(url, name, where, fields, page, box=BOX):
    """One layer inside a box, by the ids listed first, so that nothing is cut short."""
    path = FAR / name
    if path.exists():
        return
    ask = lambda **k: json.loads(curl('--data', urllib.parse.urlencode({'f': 'json', **k}), url + '/query').stdout)  # noqa: E731
    ids = sorted(ask(where=where, geometry=','.join(map(str, box)), geometryType='esriGeometryEnvelope', inSR=4326, spatialRel='esriSpatialRelIntersects', returnIdsOnly='true')['objectIds'] or [])
    rows = []
    for start in range(0, len(ids), page):
        some = ids[start : start + page]
        got = ask(objectIds=','.join(map(str, some)), outFields=fields, outSR=4326, returnGeometry='true')['features']
        if len(got) != len(some):
            raise SystemExit(f'{name}: the rows do not match the ids listed. Fetch again.')
        rows += got
    path.write_text(json.dumps({'layer': url, 'on': time.strftime('%Y-%m-%d'), 'rows': rows}))
    print(len(rows), name)


def streets_of(box, deep=0):
    """OpenStreetMap inside a box, in quarters where the box holds more than the server gives at once."""
    path = FAR / ('osm-' + '_'.join(f'{v:.4f}' for v in box) + '.json')
    if path.exists():
        return
    part = Path(str(path) + '.part')
    code = curl('-w', '%{http_code}', '-o', str(part), OSM + ','.join(f'{v:.4f}' for v in box)).stdout.decode()
    if code == '200':
        part.rename(path)
        return time.sleep(1)
    part.unlink(missing_ok=True)
    if code != '400' or deep > 3:
        raise SystemExit(f'OpenStreetMap answered {code}')
    w, s, e, n = box
    x, y = round((w + e) / 2, 4), round((s + n) / 2, 4)
    for quarter in ((w, s, x, y), (x, s, e, y), (w, y, x, n), (x, y, e, n)):
        streets_of(quarter, deep + 1)


def tiles_of(level, x0, z0, x1, z1):
    span = 256 * aerial.FINE * 2 ** (11 - level)
    (ax, ay), (bx, by) = (tuple(map(float, aerial.mercator(*p))) for p in ((x0, z0), (x1, z1)))
    return [(r, c) for r in range(int((aerial.CORNER[1] - ay) // span), int((aerial.CORNER[1] - by) // span) + 1) for c in range(int((ax - aerial.CORNER[0]) // span), int((bx - aerial.CORNER[0]) // span) + 1)]


def photographs(level, year, x0, z0, x1, z1):
    folder = aerial.AERIAL / 'overview' / year
    folder.mkdir(parents=True, exist_ok=True)

    def one(at):
        path = folder / f'{level}-{at[0]}-{at[1]}.jpg'
        if not (path.exists() and path.stat().st_size) and curl('--fail', '-o', str(path), aerial.SERVICE.replace('/tile/11/', f'/tile/{level}/').format(year=year, row=at[0], col=at[1])).returncode:
            path.unlink(missing_ok=True)

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(one, tiles_of(level, x0, z0, x1, z1)))


def fetch():
    FAR.mkdir(parents=True, exist_ok=True)
    # No owner, folio or address is asked for: the outline, the storeys and the date.
    rows_of(CITY, 'city-footprints.json', 'Shape__Area>646', 'OBJECTID,FEATURECODE,FLOORCOUNT,LASTUPDATE', 400)
    rows_of(COUNTY, 'county-storeys.json', 'tSTORIES>=3', 'tSTORIES,ACT,tBLDGS', 200)
    # The main roads that go on past BOX, for which OpenStreetMap would have to be asked for every tree on the way.
    rows_of(ROADS, 'main-roads.json', "ROADCLASS IN ('Freeway','Principal Arterial','Minor Arterial','Major Collector')", 'ROADCLASS,OneWay', 400, (-82.5450, 27.8450, -82.3750, 28.0100))
    w, s, e, n = BOX
    for i in range(3):
        for j in range(4):
            streets_of(tuple(round(v, 4) for v in (w + (e - w) * i / 3, s + (n - s) * j / 4, w + (e - w) * (i + 1) / 3, s + (n - s) * (j + 1) / 4)))
    for year in YEARS:
        photographs(7, year, DETAIL['west'] - 10, DETAIL['north'] - 10, DETAIL['west'] + DETAIL['across'] * 2 + 10, DETAIL['north'] + DETAIL['down'] * 2 + 10)
        photographs(3, year, -20000, -20000, 20000, 20000)
    photographs(4, '2023', -REACH, -REACH, REACH, REACH)
    coastline()


def coastline():
    """The shore of the bay as OpenStreetMap has it, followed from one stretch to the next as far as it is wanted."""
    path = FAR / 'coastline.json'
    if path.exists():
        return
    ask = lambda what: json.loads(curl('--fail', 'https://api.openstreetmap.org/api/0.6/' + what).stdout or '{"elements": []}')['elements']  # noqa: E731
    nodes, ways, asked = {}, {}, set()
    todo = [w['id'] for w in Map().ways.values() if w.get('tags', {}).get('natural') == 'coastline']
    while todo:
        number = todo.pop(0)
        if number in ways:
            continue
        for e in ask(f'way/{number}/full.json'):
            (nodes if e['type'] == 'node' else ways)[e['id']] = e
        time.sleep(0.6)
        for n in {ways[number]['nodes'][0], ways[number]['nodes'][-1]} - asked:
            asked.add(n)
            x, z = L.scene(np.array([nodes[n]['lon']]), np.array([nodes[n]['lat']]))
            if max(abs(x[0]), abs(z[0])) < REACH + 1000:
                todo += [w['id'] for w in ask(f'node/{n}/ways.json') if w.get('tags', {}).get('natural') == 'coastline']
                time.sleep(0.6)
    path.write_text(json.dumps({'elements': [*nodes.values(), *ways.values()]}))


# ---------------------------------------------------------------- reading


def sheet(level, year, x0, z0, x1, z1, res):
    """The photograph on the scene's own frame, `res` meters to the pixel. White where the flight has nothing."""
    r = aerial.FINE * 2 ** (11 - level)
    w, h = int(round((x1 - x0) / res)), int(round((z1 - z0) / res))
    x, z = x0 + (np.arange(w) + 0.5) * res, z0 + (np.arange(h) + 0.5) * res
    # The frame is square to the photograph's, so a column has one place across and a row one down.
    c = (aerial.mercator(x, np.zeros(w))[0] - aerial.CORNER[0]) / r
    q = (aerial.CORNER[1] - aerial.mercator(np.zeros(h), z)[1]) / r
    c0, c1, q0, q1 = int(c.min() // 256), int(c.max() // 256), int(q.min() // 256), int(q.max() // 256)
    whole = np.full(((q1 - q0 + 1) * 256, (c1 - c0 + 1) * 256, 3), 255, np.uint8)
    for a in range(q0, q1 + 1):
        for b in range(c0, c1 + 1):
            path = aerial.AERIAL / 'overview' / year / f'{level}-{a}-{b}.jpg'
            if path.exists() and path.stat().st_size:
                whole[(a - q0) * 256 : (a - q0 + 1) * 256, (b - c0) * 256 : (b - c0 + 1) * 256] = np.asarray(Image.open(io.BytesIO(path.read_bytes())).convert('RGB'))
    return whole[np.clip((q - q0 * 256).astype(int), 0, whole.shape[0] - 1)][:, np.clip((c - c0 * 256).astype(int), 0, whole.shape[1] - 1)]


def scene(ring):
    p = np.array(ring, float)
    return np.column_stack(L.scene(p[:, 0], p[:, 1]))


def solid(ring, holes=()):
    from shapely.geometry import Polygon

    p = Polygon(ring, [h for h in holes if len(h) >= 4])
    return p if p.is_valid else p.buffer(0)


def pieces(shape):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'Polygon' and not g.is_empty]


class Mask:
    """Shapes drawn onto a grid."""

    def __init__(self, x0, z0, res, across, down):
        self.x0, self.z0, self.res, self.size = x0, z0, res, (across, down)

    def __call__(self, shapes):
        from PIL import ImageDraw

        picture = Image.new('1', self.size)
        pen = ImageDraw.Draw(picture)
        for shape in shapes:
            for p in pieces(shape):
                pen.polygon([((x - self.x0) / self.res - 0.5, (z - self.z0) / self.res - 0.5) for x, z in p.exterior.coords], fill=1)
                for hole in p.interiors:
                    pen.polygon([((x - self.x0) / self.res - 0.5, (z - self.z0) / self.res - 0.5) for x, z in hole.coords], fill=0)
        return np.asarray(picture)


def contours(mask, x0, z0, res, ease):
    """The outlines of a mask as shapes, each corner eased between the cells."""
    import contourpy
    from shapely.geometry import Polygon
    from shapely.ops import unary_union

    soft = N.gaussian_filter(np.pad(mask.astype(float), 2), 0.9)
    made = contourpy.contour_generator(x0 + (np.arange(soft.shape[1]) - 1.5) * res, z0 + (np.arange(soft.shape[0]) - 1.5) * res, soft, fill_type='OuterOffset').filled(0.5, 9)
    out = []
    for points, offsets in zip(*made):
        rings = [points[a:b] for a, b in zip(offsets, offsets[1:])]
        if len(rings[0]) >= 4:
            out.append(Polygon(rings[0], [r for r in rings[1:] if len(r) >= 4]).buffer(0))
    return unary_union(out).simplify(ease)


# ---------------------------------------------------------------- the coast


# Along the west shore of Harbour Island the chart's line follows the outer edge of a deck for one stretch of 75 m. The seawall
# goes straight on behind it, 12 m farther in, and there is water between the two: these two corners are none of the land's.
LEDGE = [(706, -798), (739, -731)]


def chart():
    """The land of the chart with Bayshore's own cut out of it, the island, the ground of the landing, and the window."""
    from shapely.geometry import box
    from shapely.ops import unary_union

    port = json.loads(Path('data/port/port.json').read_text())
    west, south, east, north = port['window']
    (x0, x1), (z1, z0) = L.scene(np.array([west, east]), np.array([south, north]))
    its = lambda ring: [p for p in scene(ring) if min(math.dist(p, q) for q in LEDGE) > 2.5]  # noqa: E731
    lands = unary_union([solid(its(s['rings'][0]), [its(r) for r in s['rings'][1:]]) for s in port['shores']])
    landing = json.loads(Path('public/bridges.json').read_text())
    flat = lambda r: np.array(r, float).reshape(-1, 2)  # noqa: E731
    region = unary_union([solid(flat(r)) for r in landing['landing']['region']])
    stands = [solid(flat(b['ring'])) for m in landing['bayshore']['massing'] for b in m['blocks']]
    island = unary_union([solid(r) for r in cloud.shore()])
    return lands, region, stands, island, box(float(x0), float(z0), float(x1), float(z1))


def river():
    """The Hillsborough River above the chart, for which OpenStreetMap has no shore of the bay: the darkest thing on the photographs there."""
    res = 10
    x0, z0, x1, z1 = -2700, -6900, -450, -3900
    im = sheet(4, '2023', x0, z0, x1, z1, res).astype(np.float32)
    dark = N.binary_opening((N.gaussian_filter(im.mean(axis=2), 1.2) < 72) & (im[..., 2] > im[..., 0] - 2))
    named, many = N.label(dark)
    sizes = N.sum(dark, named, np.arange(1, many + 1)) if many else np.zeros(0)
    return contours(N.binary_closing(np.isin(named, 1 + np.flatnonzero(sizes > 400)), iterations=3), x0, z0, res, 8)


def coast(window):
    """The land beyond the chart's window: Tampa Bay's shore as OpenStreetMap has it, in fewer corners the farther off."""
    from shapely.geometry import LineString, box
    from shapely.ops import polygonize, unary_union

    found = json.loads((FAR / 'coastline.json').read_text())['elements']
    at = {e['id']: (e['lon'], e['lat']) for e in found if e['type'] == 'node'}
    whole = box(-REACH, -REACH, REACH, REACH)
    lines = [LineString(scene([at[n] for n in e['nodes'] if n in at])).intersection(whole) for e in found if e['type'] == 'way']
    parts = [p for p in polygonize(unary_union([whole.exterior, *lines]))]
    # Which side is the land: the bay is the one piece that holds the middle of it, and an islet lies in the bay.
    from shapely.geometry import Point

    bay = next(p for p in parts if p.contains(Point(0, 6000)))
    land = whole.difference(unary_union([solid(bay.exterior.coords, [h.coords for h in bay.interiors])]))
    land = land.difference(river())
    rings = []
    for reach, ease in ((3600, 2.0), (6500, 7), (REACH + 1, 18)):
        ring = box(-reach, -reach, reach, reach)
        inner = rings[-1][0] if rings else None
        rings.append((ring, (land.intersection(ring) if inner is None else land.intersection(ring).difference(inner)).simplify(ease)))
    # The three lap a little, for each is simplified on its own.
    return [p for ring, shape in rings for p in pieces(shape.buffer(0)) if p.area > 3000]


# ---------------------------------------------------------------- the tones

# How a tone of the photograph becomes one of the map's. The island's own ground was measured against these flights: its lawns are
# drawn as light as they are there and a little greener, its pavement as light and less yellow. The far side is then a little
# grayer and paler than that, since it is the setting.
LIGHTER, GRAYER, PALER, PALE = 1.02, 0.1, 0.09, 196.0
COOLER = {'g': (0.955, 1.01, 0.96), 'a': (0.985, 1.005, 1.045)}
GRAY = np.array([0.33, 0.45, 0.22])


def daylight(rgb, kind='a'):
    tone = rgb * LIGHTER * np.array(COOLER.get(kind, COOLER['a']))
    gray = tone @ GRAY
    tone = tone + (gray[..., None] - tone) * GRAYER
    # Its darks are lifted more than its lights, so that woods and shade do not read as holes.
    return quiet(tone + (PALE - tone) * PALER)


def quiet(tone, most=184):
    """The lightest concrete and sand brought down, so that the far side is no brighter than the island."""
    gray = tone @ GRAY
    down = np.where(gray > 156, 156 + (gray - 156) * (most - 156) / 80, gray)
    return tone * (down / np.maximum(gray, 1))[..., None]


# From afar, where the trees and roofs are part of the tone of the ground, the far shores lie in a little of the air between.
AIR, AIRY = np.array([185.0, 180.0, 161.0]), 0.25


def airy(tone):
    return tone + (AIR - tone) * AIRY


def flights():
    """Both winters' photographs over DETAIL, two meters to the cell."""
    out = []
    for year in YEARS:
        x0, z0 = DETAIL['west'], DETAIL['north']
        rgb = sheet(7, year, x0, z0, x0 + DETAIL['across'] * 2, z0 + DETAIL['down'] * 2, 1.0).astype(np.float32)
        out.append(rgb.reshape(DETAIL['down'], 2, DETAIL['across'], 2, 3).mean(axis=(1, 3)))
    return out


def shaded(rgb):
    return (rgb.mean(axis=2) < 62) & (rgb[..., 2] > rgb[..., 1] - 7)


# ---------------------------------------------------------------- OpenStreetMap


class Map:
    """What OpenStreetMap has in the boxes that were fetched."""

    def __init__(self):
        self.nodes, self.ways, self.relations = {}, {}, {}
        for path in sorted(FAR.glob('osm-*.json')):
            for e in json.loads(path.read_text())['elements']:
                {'node': self.nodes, 'way': self.ways, 'relation': self.relations}[e['type']][e['id']] = e
        ids = list(self.nodes)
        x, z = L.scene(np.array([self.nodes[i]['lon'] for i in ids]), np.array([self.nodes[i]['lat'] for i in ids]))
        self.at = dict(zip(ids, zip(x.tolist(), z.tolist())))

    def line(self, way):
        return [self.at[n] for n in way['nodes'] if n in self.at]

    def shapes(self, wanted):
        """Closed ways and multipolygons whose tags are wanted, as (id, tags, shape)."""
        from shapely.ops import polygonize, unary_union

        for w in self.ways.values():
            t = w.get('tags', {})
            if wanted(t) and len(w['nodes']) > 3 and w['nodes'][0] == w['nodes'][-1]:
                ring = self.line(w)
                if len(ring) >= 4:
                    yield f"w{w['id']}", t, solid(ring)
        for r in self.relations.values():
            t = r.get('tags', {})
            if not wanted(t) or t.get('type') not in ('multipolygon', 'building'):
                continue
            lines = {'outer': [], 'inner': []}
            for m in r['members']:
                if m['type'] == 'way' and m['ref'] in self.ways:
                    ring = self.line(self.ways[m['ref']])
                    if len(ring) > 1:
                        lines['inner' if m['role'] == 'inner' else 'outer'].append(ring)
            shape = unary_union(list(polygonize(lines['outer'])))
            if lines['inner'] and not shape.is_empty:
                shape = shape.difference(unary_union(list(polygonize(lines['inner']))))
            if not shape.is_empty:
                yield f"r{r['id']}", t, shape


def meters(text):
    try:
        value = str(text).split(';')[0].replace('m', '').strip()
        return float(value[:-1]) * 0.3048 if value.endswith("'") else float(value)
    except ValueError:
        return None


# How high a storey is taken to be where only a count is given, and the ordinary height of what gives none, by its area.
STOREY = 3.4


def ordinary(area):
    if area < 260:
        return 4.6
    if area < 700:
        return 6.0
    if area < 3000:
        return 7.5
    return 9.0


# ---------------------------------------------------------------- the lidar


class Heights:
    """The grid of heights.py: how high the top of each square meter stands over the ground beside it."""

    def __init__(self):
        q = np.load(H.OUT)
        ground = q['ground'].astype(np.float32) / 100
        bare = ground < 300
        # The ground under a building or a tree is that beside it, and one stray low return is no pit.
        low = np.where(bare, ground, np.nan)
        self.known = N.uniform_filter((q['top'] > H.NONE).astype(np.float32), 9) > 0.45
        coarse = low[: H.DOWN // 4 * 4, : H.ACROSS // 4 * 4].reshape(H.DOWN // 4, 4, H.ACROSS // 4, 4)
        with np.errstate(all='ignore'):
            import warnings

            warnings.simplefilter('ignore')
            coarse = np.nanmedian(coarse, axis=(1, 3))
        at = N.distance_transform_edt(~np.isfinite(coarse), return_indices=True, return_distances=False)
        coarse = N.gaussian_filter(N.median_filter(coarse[tuple(at)], 5), 1.5)
        self.ground = np.pad(np.kron(coarse, np.ones((4, 4), np.float32)), ((0, H.DOWN % 4), (0, H.ACROSS % 4)), mode='edge')
        top = np.where(q['top'] > H.NONE, q['top'] / 100, np.nan)
        self.over = (top - self.ground).astype(np.float32)
        self.roofs = q['roofs'] > 0
        self.water = q['water'] > 0

    def window(self, shape, more=0):
        """The part of the grid round a shape: its corner, and slices of it. Nothing where the shape lies off the grid."""
        x0, z0, x1, z1 = shape.bounds
        i0, j0 = int(math.floor(x0 - H.WEST - more)), int(math.floor(z0 - H.NORTH - more))
        i1, j1 = int(math.ceil(x1 - H.WEST + more)), int(math.ceil(z1 - H.NORTH + more))
        if i0 < 0 or j0 < 0 or i1 > H.ACROSS or j1 > H.DOWN:
            return None
        return i0 + H.WEST, j0 + H.NORTH, (slice(j0, j1), slice(i0, i1))

    def over_a(self, shape, inset=1.0):
        """Every height inside a shape, clear of its edge, or nothing where too little of it was seen."""
        at = self.window(shape, 1)
        if not at:
            return None
        x, z, part = at
        over = self.over[part]
        m = Mask(x, z, 1.0, over.shape[1], over.shape[0])
        inside = m([shape.buffer(-inset)])
        if inside.sum() < 8:
            inside = m([shape])
        seen = over[inside & np.isfinite(over)]
        return seen if inside.sum() and len(seen) > 0.55 * inside.sum() and self.known[part][inside].mean() > 0.8 else None

    def on(self, x, z):
        i, j = int(x - H.WEST), int(z - H.NORTH)
        return 0 <= i < H.ACROSS and 0 <= j < H.DOWN and bool(self.known[j, i])


# A step in a roof lower than this is not drawn, and no level smaller than this many square meters.
STEP, LEVEL = 3.2, 70


def levels(shape, grid):
    """A large building as its levels: (height, shape) from the lowest, each standing in the one under it."""
    at = grid.window(shape, 2)
    if not at:
        return []
    x, z, part = at
    over = grid.over[part]
    m = Mask(x, z, 1.0, over.shape[1], over.shape[0])
    inside = m([shape])
    if not grid.known[part][inside].mean() > 0.8:
        return []
    near = N.distance_transform_edt(~(np.isfinite(over) & inside), return_indices=True, return_distances=False)
    high = N.median_filter(over[tuple(near)], 5)
    out = []

    def split(mask, its, deep):
        values = high[mask]
        if len(values) < LEVEL:
            return
        # The lowest height that a fair part of it has.
        bins = np.arange(0, values.max() + 3, 1.0)
        share = N.uniform_filter1d(np.histogram(values, bins)[0].astype(float), 3) * 3 / len(values)
        low = bins[int(np.argmax(share > 0.1))] + 0.5 if (share > 0.1).any() else float(np.median(values))
        above = N.binary_opening(mask & (high > low + STEP), iterations=2)
        named, many = N.label(above)
        sizes = np.bincount(named.ravel())
        up = [k for k in range(1, many + 1) if sizes[k] >= max(LEVEL, 0.03 * mask.sum())]
        rest = mask & ~np.isin(named, up)
        level = float(np.median(high[rest])) if rest.sum() > 25 else low
        if level > 2.2:
            out.append((level, its))
        if deep > 4:
            return
        for k in sorted(up, key=lambda k: -sizes[k])[:7]:
            body = N.binary_fill_holes(N.binary_dilation(named == k, iterations=1) & mask)
            if level > 2.2 and body.sum() > 0.93 * mask.sum():
                # All of it but a parapet's width.
                out[-1] = (float(np.median(high[body])), its)
                continue
            outline = max(pieces(contours(body, x, z, 1.0, 1.4)) or [None], key=lambda p: p.area if p else 0)
            if outline is not None and outline.area > LEVEL * 0.8:
                split(body, outline, deep + 1)

    split(inside, shape, 0)
    return out


# ---------------------------------------------------------------- the blocks


def few(shape, pitched=False):
    """A building in a few corners: a rectangle where it nearly is one, else its outline without its small steps."""
    box = shape.minimum_rotated_rectangle
    area = shape.area
    filled_ = area / max(box.area, 1)
    if pitched or filled_ > (0.72 if area < 300 else 0.8 if area < 900 else 0.93):
        # As large as the building is, not as the box round it.
        (ax, az), (bx, bz), (cx, cz) = list(box.exterior.coords)[:3]
        w, d = math.hypot(bx - ax, bz - az), math.hypot(cx - bx, cz - bz)
        k = math.sqrt(filled_)
        c = shape.centroid if pitched else box.centroid
        return ('box', c.x, c.y, w * k, d * k, math.atan2(bz - az, bx - ax))
    ease = 1.6 if area < 900 else 2.6 if area < 4000 else 3.6
    p = max(pieces(shape.simplify(ease).buffer(0)) or [shape], key=lambda q: q.area)
    while len(p.exterior.coords) > 15 and ease < 10:
        ease *= 1.4
        p = max(pieces(shape.simplify(ease).buffer(0)) or [p], key=lambda q: q.area)
    ring = list(p.exterior.coords)[:-1]
    # A courtyard is joined to the outside by a cut with no width, so that a building is always one ring.
    for hole in sorted((h for h in p.interiors if solid(h.coords).area > 160), key=lambda h: -solid(h.coords).area)[:3]:
        inner = list(solid(hole.coords).simplify(ease * 1.3).exterior.coords)[:-1] if solid(hole.coords).geom_type == 'Polygon' else []
        if len(inner) < 3:
            continue
        i, j = min(((i, j) for i in range(len(ring)) for j in range(len(inner))), key=lambda ij: math.dist(ring[ij[0]], inner[ij[1]]))
        way = lambda r: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))  # noqa: E731
        turn = inner[j:] + inner[:j]
        if way(ring) * way(inner) > 0:
            turn = [turn[0]] + turn[1:][::-1]
        ring = ring[: i + 1] + turn + [turn[0]] + ring[i:]
    return ('ring', ring)


def thinned(x, z, inside):
    """Whether a thing this far inside the edge of what is known is left out: the more of them the nearer the edge, by a
    chance that is the same every time."""
    return inside < 420 and (abs(math.sin(x * 12.9898 + z * 78.233)) * 43758.5453) % 1 > (max(0, inside) / 420) ** 1.3


# What has no rows of windows: sheds, stores, garages, stages and halls.
BLIND = {'industrial', 'warehouse', 'storage_tank', 'silo', 'hangar', 'shed', 'roof', 'service', 'grandstand', 'stadium', 'greenhouse', 'parking', 'garage', 'garages', 'carport', 'transportation', 'storage', 'ship', 'barn'}
# By how much the heights OpenStreetMap has from an import stand above the roofs the lidar shows, and how low none of them goes.
OVER, LEAST = 6.3, 3.4


def blocks(land, keep_off, island, osm, grid, stores):
    """Every building as blocks: (id, how its height is known, height, the kind of it, shape in few corners, its whole shape).
    The kinds are g with a pitched roof, w with rows of windows and a flat one, h the halls of the public, with tall glass, and p with neither."""
    import shapely
    from shapely.geometry import Point
    from shapely.strtree import STRtree

    city = []
    for row in json.loads((FAR / 'city-footprints.json').read_text())['rows']:
        rings = [scene(r) for r in row['geometry']['rings'] if len(r) >= 4]
        if not rings:
            continue
        # The outer rings of an Esri shape run the other way from its holes.
        turned = [sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:])) for r in rings]
        way = turned[int(np.argmax(np.abs(turned)))] > 0
        for r, t in zip(rings, turned):
            if (t > 0) == way:
                shape = solid(r)
                holes = [solid(h) for h, u in zip(rings, turned) if (u > 0) != way]
                for h in holes:
                    if shape.contains(h.representative_point()):
                        shape = shape.difference(h)
                for p in pieces(shape):
                    city.append((f"c{row['attributes']['OBJECTID']}", row['attributes'], p))
    drawn = [(k, t, p) for k, t, s in osm.shapes(lambda t: ('building' in t or 'building:part' in t) and t.get('building') not in ('no', 'roof', 'construction')) for p in pieces(s)]
    whole = [d for d in drawn if 'building:part' not in d[1]]
    parts = [d for d in drawn if 'building:part' in d[1] and ((meters(d[1].get('height')) or 0) > 2 or meters(d[1].get('building:levels')))]
    tree = STRtree([d[2] for d in whole])
    halls = [s for _, _, s in osm.shapes(lambda t: t.get('leisure') in ('stadium',) or t.get('amenity') in ('conference_centre', 'events_venue', 'exhibition_centre') or t.get('building') in ('stadium', 'arena'))]
    county = []
    for row in json.loads((FAR / 'county-storeys.json').read_text())['rows']:
        rings = [scene(r) for r in (row.get('geometry') or {}).get('rings', []) if len(r) >= 4]
        if rings and 3 <= (row['attributes']['tSTORIES'] or 0) <= 60 and (row['attributes']['tBLDGS'] or 0) <= 1:
            county.append((row['attributes']['tSTORIES'], solid(max(rings, key=len))))
    lots = STRtree([c[1] for c in county])

    def imported(tags):
        """Whether nothing is said of a building but a height to the centimeter: it is from an import, and nobody looked."""
        return not (set(tags) - {'building', 'height', 'source', 'start_date', 'building:levels'}) and tags.get('building') in ('yes', 'house', 'residential', 'apartments', 'industrial', 'commercial')

    def tall(tags):
        high = meters(tags.get('height'))
        if high and high > 2:
            return (max(LEAST, high - OVER), 'corrected') if imported(tags) else (high, 'given')
        storeys = meters(tags.get('building:levels'))
        if storeys:
            return storeys * STOREY + 1, 'storeys'
        return None

    def of(shape):
        """What OpenStreetMap says of the building that stands there."""
        best, most = None, 0.35 * shape.area
        for k in tree.query(shape):
            common = whole[k][2].intersection(shape).area
            if common > most:
                best, most = whole[k][1], common
        return best or {}

    def height(shape, attributes, tags):
        if tall(tags):
            return tall(tags)
        if attributes.get('FLOORCOUNT'):
            return attributes['FLOORCOUNT'] * STOREY + 1, 'storeys'
        for k in lots.query(shape.representative_point(), predicate='within'):
            # The roll counts a parcel's storeys together: only a building that is most of what stands there takes them.
            if shape.area > 350:
                return county[k][0] * STOREY + 1, 'storeys'
        return ordinary(shape.area), 'estimated'

    def kind(shape, tags, high, spread=None):
        c = shape.centroid
        side = min(math.dist(a, b) for a, b in zip(list(shape.minimum_rotated_rectangle.exterior.coords)[:2], list(shape.minimum_rotated_rectangle.exterior.coords)[1:3]))
        port = c.x > 1150 and c.y > -3000
        if tags.get('building') in BLIND or 'man_made' in tags or (port and tags.get('building') not in ('office', 'apartments', 'hotel')):
            return 'p'
        if any(h.contains(c) for h in halls):
            return 'h'
        # A roof whose heights are spread is a pitched one. Where nobody measured it a house has one and a store has none.
        if shape.area / max(shape.minimum_rotated_rectangle.area, 1) > 0.5 and side < 24 and high < 15 and (spread > 1.25 if spread is not None else shape.area < 420):
            return 'g'
        return 'w'

    shapely.prepare(land)
    away = lambda s: s.distance(island)  # noqa: E731
    out, taken = [], []
    edge = shapely.geometry.box(DETAIL['west'], DETAIL['north'], DETAIL['west'] + DETAIL['across'] * 2, 9999)

    def wanted(shape):
        far = away(shape)
        # Small houses are left to the tone of the ground the farther off they are, so that the blocks thin out and end nowhere.
        least = 70 if far < 1500 else 70 + (far - 1500) * 0.14 if far < 2300 else 182 + (far - 2300) * 0.5
        # And where the outlines end in a straight line, they thin out toward it.
        c = shape.centroid
        inside = min(c.x - DETAIL['west'], (c.y - DETAIL['north']))
        if thinned(c.x, c.y, inside):
            return False
        return far > 25 and shape.area >= least and land.contains(shape.representative_point()) and shape.intersection(land).area > 0.5 * shape.area and not keep_off.intersects(shape.representative_point()) and shape.intersection(keep_off).area < 0.25 * shape.area

    def measured(key, shape, tags):
        """The building as the lidar has it, or nothing where it was not reached."""
        seen = grid.over_a(shape)
        if seen is None:
            return None
        # What stands no higher than a car is a basin, a slab or a lot whose building is gone.
        if np.percentile(seen, 75) < 2.4:
            return []
        spread = float(np.percentile(seen, 88) - np.percentile(seen, 14))
        high = float(np.percentile(seen, 60))
        kind_ = kind(shape, tags, high, spread)
        if kind_ == 'g':
            return [(key, 'measured', max(LEAST, high), 'g', few(shape, True), shape)]
        made = levels(shape, grid) if shape.area > 420 else []
        if not made:
            return [(key, 'measured', max(2.6, float(np.percentile(seen, 70))), kind_, few(shape), shape)]
        return [(key + ('+' if k else ''), 'measured', max(2.6, high), kind_, few(its), its) for k, (high, its) in enumerate(made)]

    def add(key, shape, attributes, tags):
        found = measured(key, shape, tags)
        if found is None:
            high, how = height(shape, attributes, tags)
            kind_ = kind(shape, tags, high)
            found = [(key, how, high, kind_, few(shape, kind_ == 'g'), shape)]
        out.extend(found)

    # The towers the lidar did not reach first, in the parts they are drawn in.
    part_tree, done = STRtree([p[2] for p in parts]), set()
    for key, tags, shape in whole:
        its = [k for k in part_tree.query(shape) if parts[k][2].intersection(shape).area > 0.7 * parts[k][2].area]
        if len(its) < 2 or not wanted(shape) or grid.over_a(shape) is not None:
            continue
        heights = [(tall(parts[k][1]), parts[k]) for k in its]
        if max(h[0][0] for h in heights) < 24:
            continue
        seen = []
        crown = max(heights, key=lambda h: h[0][0])
        if tall(tags) and tall(tags)[0] > crown[0][0] + 6:
            # The building is given higher than its highest part: a pointed crown that nobody has drawn. It is stood on that part as a narrower block.
            from shapely.affinity import scale

            top = scale(crown[1][2], 0.52, 0.52)
            out.append((key + '+', 'storeys', tall(tags)[0], 'w', few(top), top))
        for (high, how), (part, _, p) in sorted(heights, key=lambda h: -h[0][0]):
            # What lies under a higher part is not seen, and a part of a part is not worth drawing.
            if p.area < 45 or any(q.buffer(0.8).contains(p) for q in seen):
                continue
            seen.append(p)
            if part not in done:
                out.append((part, how, high, 'w', few(p), p))
            done.add(part)
        covered = shapely.unary_union(seen)
        if tall(tags) and shape.difference(covered.buffer(1)).area > 0.12 * shape.area:
            low = min(h[0][0] for h in heights)
            out.append((key, tall(tags)[1], min(low, tall(tags)[0]), 'w', few(shape), shape))
        taken.append(shape)
    stood = STRtree(taken) if taken else None
    free = lambda s: not taken or not any(taken[k].intersection(s).area > 0.3 * s.area for k in stood.query(s))  # noqa: E731
    placed = []
    stores_ = [k[6] for k in stores]
    tank_tree = STRtree(stores_)
    for key, attributes, shape in city:
        if not wanted(shape) or not free(shape) or any(stores_[k].intersection(shape).area > 0.4 * shape.area for k in tank_tree.query(shape)):
            continue
        add(key, shape, attributes, of(shape))
        placed.append(shape)
    # And what OpenStreetMap has and the City's sheet does not.
    after = STRtree(placed)
    for key, tags, shape in whole:
        if shape.area < 120 or tags.get('man_made') or not wanted(shape) or not free(shape) or any(placed[k].intersection(shape).area > 0.12 * shape.area for k in after.query(shape)):
            continue
        add(key, shape, {}, tags)
    return out


# ---------------------------------------------------------------- the streets and the tanks

# How wide a street of each kind is drawn, in meters: an ordinary one, not measured. The two roads of a motorway are two ribbons.
WIDTH = {'motorway': 13, 'motorway_link': 7, 'trunk': 12, 'trunk_link': 7, 'primary': 14, 'primary_link': 7, 'secondary': 12, 'secondary_link': 6.5, 'tertiary': 10.5, 'tertiary_link': 6.5, 'residential': 7.5, 'unclassified': 8, 'living_street': 6}
ONEWAY = {'primary': 10.5, 'secondary': 9.5, 'tertiary': 8}


def ways(land, keep_off, island, osm):
    """The streets as (width, line), and those that cross water as bridges."""
    from shapely.geometry import LineString
    from shapely.ops import linemerge, unary_union

    kinds = {}
    for w in osm.ways.values():
        t = w.get('tags', {})
        kind = t.get('highway')
        if kind not in WIDTH or t.get('area') == 'yes' or t.get('tunnel') == 'yes':
            continue
        line = osm.line(w)
        if len(line) < 2:
            continue
        wide = WIDTH[kind]
        if t.get('oneway') == 'yes':
            wide = ONEWAY.get(kind, wide)
        line = LineString(line)
        if kind in ('residential', 'unclassified', 'living_street') and line.distance(island) > 2100:
            continue
        kinds.setdefault((wide, 'link' in kind or 'motorway' in kind), []).append(line)
    streets, bridges = [], []
    from shapely.geometry import box as square

    corner = scene([(BOX[0], BOX[1]), (BOX[2], BOX[3])])
    near = square(corner[0][0], corner[1][1], corner[1][0], corner[0][1])
    # Past the box the City's own lines of the main roads go on.
    for row in json.loads((FAR / 'main-roads.json').read_text())['rows']:
        a = row['attributes']
        wide = {'Freeway': 13, 'Principal Arterial': 14, 'Minor Arterial': 12, 'Major Collector': 10}[a['ROADCLASS']]
        if a['OneWay'] in ('FT', 'TF') and wide == 14:
            wide = 10.5
        for path in row['geometry'].get('paths', []):
            path = scene(path)
            if len(path) > 1:
                line = LineString(path).difference(near)
                if not line.is_empty and (wide > 10 or line.distance(island) < 4500):
                    kinds.setdefault((wide, None), []).extend(lines_of(line))
    kinds = {k: v if k[1] is None else [p for line in v for p in lines_of(line.intersection(near))] for k, v in kinds.items()}
    ground = land.buffer(1).difference(keep_off)
    clear = island.buffer(12)
    for (wide, _), lines in sorted(kinds.items(), key=lambda k: (k[0][0], str(k[0][1]))):
        merged = linemerge(unary_union(lines))
        for line in getattr(merged, 'geoms', [merged]):
            for piece in lines_of(line.difference(clear).difference(keep_off)):
                over = [p for p in lines_of(piece.difference(land)) if p.length > 25]
                for p in lines_of(piece.intersection(ground)):
                    p = p.simplify(2 if _ is not None else 6)
                    if p.length > 24:
                        streets.append((wide, list(p.coords)))
                for p in over:
                    # A bridge from bank to bank. What ends in the middle of the water is none.
                    if all(land.distance(end) < 12 for end in ends(p)) and p.length < 900:
                        bridges.append((wide, list(p.simplify(1.2).coords)))
    return streets, bridges


def lines_of(shape):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'LineString' and not g.is_empty]


def ends(line):
    from shapely.geometry import Point

    return Point(line.coords[0]), Point(line.coords[-1])


def tanks(land, island, osm, grid):
    """The storage tanks as (id, how, x, z, radius, height). Tanks of fuel are much of a height: what breadth changes is that small ones are lower."""
    out = []
    for key, tags, shape in osm.shapes(lambda t: t.get('man_made') in ('storage_tank', 'silo')):
        c, radius = shape.centroid, math.sqrt(shape.area / math.pi)
        if radius < 3 or not land.contains(c) or c.distance(island) < 25:
            continue
        seen = grid.over_a(shape, 0.5)
        given = meters(tags.get('height'))
        # The roof of a tank floats on what is in it: it is as high as its rim.
        if seen is not None and np.percentile(seen, 90) > 2:
            high, how = float(np.percentile(seen, 92)), 'measured'
        elif seen is not None:
            continue
        elif given and given > 2:
            high, how = given, 'given'
        else:
            high, how = min(14.5, 6 + radius * 0.6), 'estimated'
        out.append((key, how, c.x, c.y, radius, high, shape))
    return out


# The basins of the treatment plant, which the City's outlines hold for buildings: open tanks of concrete with the walks between their
# bays. Read by eye from the photograph (src-3207): the middle, the length and depth, how many degrees it is turned, how many bays
# long and rows deep it is, and what stands in it.
BASINS = [
    (2101, -111, 266, 84, -2.9, 26, 2, (76, 78, 68)),
    (2063, 136, 187, 78, -1.8, 18, 2, (66, 68, 62)),
    (1972, 32, 102, 78, -2, 8, 6, (112, 100, 86)),
    (2199, 28, 50, 70, 88.5, 10, 2, (92, 92, 84)),
    (2203, 114, 34, 73, 88.5, 7, 2, (84, 86, 80)),
    (2109, 28, 88, 56, -2, 5, 3, (92, 90, 72)),
    (1914, -128, 52, 53, 88, 7, 1, (88, 92, 84)),
]


def basins(grid):
    """[(how, height, shape, the row of BASINS)], as high as the lidar has their rims and walks."""
    from shapely import affinity
    from shapely.geometry import box

    out = []
    for row in BASINS:
        x, z, long, deep, turn = row[:5]
        shape = affinity.rotate(box(x - long / 2, z - deep / 2, x + long / 2, z + deep / 2), turn)
        seen = grid.over_a(shape, 0)
        out.append((*(('measured', float(np.clip(np.percentile(seen, 88), 1.2, 7))) if seen is not None else ('estimated', 3.0)), shape, row))
    return out


def paved(line, wide, seen):
    """The tone of a street: the middle one of what the photographs show down it, clear of the trees over it and their shade."""
    from shapely.geometry import LineString

    d = DETAIL
    g = LineString(line)
    at = np.array([g.interpolate(t).coords[0] for t in np.arange(2, max(3, g.length), 4)])
    i, j = ((at - [d['west'], d['north']]) // 2).astype(int).T
    ok = (i >= 0) & (j >= 0) & (i < d['across']) & (j < d['down'])
    some = np.concatenate([p[j[ok], i[ok]] for p in seen])
    light = some.mean(axis=1)
    some = some[(light > 80) & (light < 235) & (some[:, 1] < some[:, 0] * 1.0)]
    return np.median(some, axis=0) if len(some) > 5 else None


def lined(osm, wanted, land=None, least=20, ease=0.8):
    """Lines of OpenStreetMap joined end to end, in whole corners."""
    from shapely.geometry import LineString
    from shapely.ops import linemerge, unary_union

    lines = [LineString(osm.line(w)) for w in osm.ways.values() if wanted(w.get('tags', {})) and len(osm.line(w)) > 1]
    merged = linemerge(unary_union(lines)) if lines else LineString()
    out = []
    for line in getattr(merged, 'geoms', [merged]):
        for piece in lines_of(line.intersection(land) if land is not None else line):
            if piece.length > least:
                out.append(list(piece.simplify(ease).coords))
    return out


def courts(osm, land, keep_off, seen):
    """The courts and the pools, each as its width and the line down its middle, and the usual tone of either in the photograph."""
    d = DETAIL
    out, tones = [], {'court': [], 'pool': []}
    for _, tags, shape in osm.shapes(lambda t: t.get('sport') in ('tennis', 'basketball', 'pickleball') or t.get('leisure') == 'swimming_pool'):
        a, b, c = list(shape.minimum_rotated_rectangle.exterior.coords)[:3]
        if math.dist(a, b) < math.dist(b, c):
            a, b, c = b, c, (a[0] + c[0] - b[0], a[1] + c[1] - b[1])
        wide, long = math.dist(b, c), math.dist(a, b)
        # Under eight meters it is a dot, and what is much longer than wide is several in a row.
        if wide < 5.5 or long < 9 or shape.area < 75 or not land.contains(shape.centroid) or keep_off.intersects(shape):
            continue
        off = ((c[0] - b[0]) / 2, (c[1] - b[1]) / 2)
        what = 'pool' if tags.get('leisure') == 'swimming_pool' else 'court'
        x, z = shape.centroid.x, shape.centroid.y
        i, j = int((x - d['west']) / 2), int((z - d['north']) / 2)
        if not (1 < i < d['across'] - 2 and 1 < j < d['down'] - 2):
            continue
        tones[what].append(np.median(seen[0][j - 1 : j + 2, i - 1 : i + 2].reshape(-1, 3), axis=0))
        out.append((what, wide * (0.82 if what == 'pool' else 1), [(a[0] + off[0], a[1] + off[1]), (b[0] + off[0], b[1] + off[1])]))
    return out, {k: np.median(v, axis=0) for k, v in tones.items()}


def docks(osm, lands, island):
    """The docks of the far shores as (width, line): what stands over the water of the piers OpenStreetMap has."""
    from shapely.geometry import LineString

    out = []
    for w in osm.ways.values():
        t = w.get('tags', {})
        if t.get('man_made') not in ('pier', 'breakwater') or t.get('floating') == 'no':
            continue
        line = osm.line(w)
        if len(line) < 2 or LineString(line).distance(island) < 60:
            continue
        if w['nodes'][0] == w['nodes'][-1] and len(line) > 3:
            # One that is drawn round its edge: the line along its middle.
            box = solid(line).minimum_rotated_rectangle
            if box.is_empty or box.geom_type != 'Polygon':
                continue
            p = list(box.exterior.coords)
            sides = sorted(((math.dist(p[i], p[i + 1]), i) for i in range(2)))
            (wide, i), (long, _) = sides
            if wide > 14 or solid(line).area < 0.55 * box.area:
                continue
            mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)  # noqa: E731
            line = [mid(p[i], p[i + 1]), mid(p[(i + 2) % 4], p[(i + 3) % 4])]
        else:
            wide = 2.2
        over = LineString(line).difference(lands.buffer(-1))
        for piece in lines_of(over):
            if piece.length > 4:
                out.append((max(1.6, min(12, wide)), list(piece.simplify(0.5).coords)))
    return out


def moored(grid, lands, island, window, drawn):
    """The private docks and the boats at them, which no map has: what the lidar shows standing over the water close to a shore.
    ([(width, line)], [(x, z, length, width, which way the bow lies in degrees)])"""
    from shapely.geometry import LineString, Point
    from shapely.ops import nearest_points, unary_union

    m = Mask(H.WEST, H.NORTH, 1, H.ACROSS, H.DOWN)
    where = lands.buffer(42).intersection(window)
    near = m([where]) & ~m([lands.buffer(0.7)]) & ~m([island.buffer(70)]) & ~m([unary_union([LineString(line).buffer(wide / 2 + 1.5) for wide, line in drawn])])
    harbor = PORT.buffer(60)
    # The water lies at the height of the ground read beside it, so what stands over it is told by its own height.
    top = np.nan_to_num(grid.over + grid.ground, nan=-9)
    on = near & (top > 0.7) & (top < 9)
    named, many = N.label(on, np.ones((3, 3)))
    size = np.bincount(named.ravel())
    piers, boats = [], []
    for k, at in enumerate(N.find_objects(named), 1):
        # A ship at its berth is none of these, and neither is a post.
        if not 9 <= size[k] <= 420:
            continue
        j, i = np.nonzero(named[at] == k)
        x, z = i + at[1].start + H.WEST + 0.5, j + at[0].start + H.NORTH + 0.5
        away = np.array([lands.distance(Point(p)) for p in zip(x, z)])
        out = int(np.argmax(away))
        end = Point(x[out], z[out])
        foot = nearest_points(lands, end)[0]
        if away.min() > 6 or not 5 < away[out] < 40:
            continue
        piers.append((1.9, [(foot.x, foot.y), (end.x, end.y)]))
        high = np.zeros((at[0].stop - at[0].start + 2, at[1].stop - at[1].start + 2), bool)
        high[j + 1, i + 1] = top[at][j, i] > 1.75
        hulls, some = N.label(N.binary_opening(high, iterations=1))
        # What stands at the wharves of the port is posts and platforms: no small boats lie there.
        for h in range(1, some + 1 if not harbor.contains(end) else 1):
            b, a = np.nonzero(hulls == h)
            if not 12 <= len(a) <= 110:
                continue
            c = np.array([a.mean(), b.mean()])
            along = np.linalg.eigh(np.cov(np.stack([a - c[0], b - c[1]])) + np.eye(2) * 0.01)[1][:, 1]
            t = np.stack([a, b], 1) @ along
            long = np.clip(np.ptp(t) + 1, 5.5, 20)
            wide = np.clip(len(a) / long * 1.15, 2.2, min(5.2, long * 0.45))
            cx, cz = c[0] - 1 + at[1].start + H.WEST + 0.5, c[1] - 1 + at[0].start + H.NORTH + 0.5
            # The bow to the water, as most of them lie.
            if lands.distance(Point(cx + along[0] * 3, cz + along[1] * 3)) < lands.distance(Point(cx - along[0] * 3, cz - along[1] * 3)):
                along = -along
            boats.append((cx, cz, float(long), float(wide), math.degrees(math.atan2(along[1], along[0])) % 360))
    return piers, boats


# ---------------------------------------------------------------- the trees

# The least crown that is drawn, in meters from its middle to its edge, and how tall anything has to be to be one.
CROWN, TALL = 2.9, 3.2


def crowns(grid, green, land, off, port):
    """The crowns of the trees as (x, z, radius, height), from the lidar: whatever stands over the ground and is no building, each
    crown the ground of its own peak. In the port, where cranes, ships and stacks stand too, only where the photograph is green.
    `green` is that photograph and the masks are its cells of two meters, `off` what is no ground for a tree."""
    from skimage.segmentation import watershed

    d = DETAIL
    over = np.nan_to_num(grid.over, nan=0.0)
    i = np.clip((np.arange(H.ACROSS) + H.WEST - d['west']) // 2, 0, d['across'] - 1)
    j = np.clip((np.arange(H.DOWN) + H.NORTH - d['north']) // 2, 0, d['down'] - 1)
    leafy = N.uniform_filter(((green[..., 1] > green[..., 2] * 1.05) & (green[..., 1] > green[..., 0] * 0.9) & (green.mean(axis=2) < 128)).astype(np.float32), 3) > 0.45
    pick = lambda a: a[j[:, None], i[None, :]]  # noqa: E731
    on = (over > TALL) & (over < 30) & grid.known & pick(land & ~off & (leafy | ~port)) & ~grid.roofs
    on = N.binary_opening(on, iterations=1)
    high = N.gaussian_filter(np.where(on, over, 0), 1.7)
    peak = (N.maximum_filter(high, 9) == high) & on & (high > TALL * 0.7)
    named, many = N.label(peak)
    own = watershed(-high, named, mask=on)
    each = np.arange(1, many + 1)
    count = np.bincount(own.ravel(), minlength=many + 1)
    spot = N.center_of_mass(on, own, each)
    top = N.maximum(np.where(on, over, 0), own, each)
    print(many, 'peaks', round(on.sum() / 1e4), 'ha of crowns')
    # Crowns grow into one another, so each is drawn a little wider than its own ground.
    return [(b + 0.5 + H.WEST, a + 0.5 + H.NORTH, min(math.sqrt(n / math.pi) * 1.3, 12), float(t)) for (a, b), n, t in zip(spot, count[1:], top)]


# ---------------------------------------------------------------- writing

LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}'
EMPTY = '~'


def palette(tones, many, signed=False):
    """A few tones that stand for all of these, and which of them each is nearest to."""
    from sklearn.cluster import KMeans

    fit = KMeans(many, n_init=2, random_state=7, max_iter=80).fit(tones[:: max(1, len(tones) // 60000)])
    order = np.argsort(fit.cluster_centers_[:, 0] if signed else fit.cluster_centers_ @ GRAY)
    rank = np.empty(many, int)
    rank[order] = np.arange(many)
    return np.clip(np.round(fit.cluster_centers_[order]), -128 if signed else 0, 255).astype(int), rank[fit.predict(tones)]


def lettered(grid, tone, land, lights, hues):
    """A sheet of tones as two sheets of letters: how light each cell is, in even steps, and for every four cells together which
    of a few casts the gray has. A run of cells with no land is a tilde, its length in base 36, and a tilde."""
    gray = tone @ GRAY
    low, high = np.percentile(gray[land], [0.4, 99.6])
    step = np.clip(np.round((gray - low) / (high - low) * (lights - 1)), 0, lights - 1).astype(int)
    fold = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, *a.shape[2:]).sum(axis=(1, 3))  # noqa: E731
    half = fold(land.astype(float))
    cast = fold((tone - gray[..., None]) * land[..., None]) / np.maximum(half, 1)[..., None]
    casts, which = palette(cast[half > 0], hues, True)
    hue = np.full(half.shape, -1)
    hue[half > 0] = which

    def rows(cells):
        out = []
        for row in cells:
            text, i = [], 0
            while i < len(row):
                if row[i] >= 0:
                    text.append(LETTERS[row[i]])
                    i += 1
                    continue
                j = i
                while j < len(row) and row[j] < 0:
                    j += 1
                text.append(EMPTY + np.base_repr(j - i, 36).lower() + EMPTY)
                i = j
            out.append(''.join(text))
        return out

    return {**grid, 'low': round(float(low), 1), 'high': round(float(high), 1), 'steps': lights, 'casts': casts.tolist(), 'light': rows(np.where(land, step, -1)), 'cast': rows(hue)}


def filled_(tone, seen):
    return G.filled(tone, ~seen)


def written(numbers):
    """Whole numbers as letters: one where it lies within 44 of nothing, a tilde and two up to 3,960, and two tildes and three past that."""
    n = len(LETTERS)
    out = []
    for v in numbers:
        v = int(v)
        if abs(v) <= n // 2:
            out.append(LETTERS[v + n // 2])
        elif abs(v) <= n * n // 2:
            v += n * n // 2
            out.append(EMPTY + LETTERS[v // n] + LETTERS[v % n])
        else:
            v += n**3 // 2
            out.append(EMPTY * 2 + LETTERS[v // n // n] + LETTERS[v // n % n] + LETTERS[v % n])
    return ''.join(out)


def faced(faces, runs):
    """The pieces of ground as text: what each is of and its two tones, a letter each, and then the lines round it and round the
    holes in it, a space between. A tilde is the next line that no piece had yet. Two letters say how many lines back lies one
    that the piece on its other side had: that is gone along the other way."""
    out, last = [], 0
    for kd, a, b, at, n in faces:
        text = []
        for run in runs[at : at + n]:
            some = ''
            for line in run:
                if line == last + 1:
                    last += 1
                    some += EMPTY
                else:
                    assert line < 0 and last + line >= 0
                    some += LETTERS[(last + line) // len(LETTERS)] + LETTERS[(last + line) % len(LETTERS)]
            text.append(some)
        out.append(kd + LETTERS[a] + LETTERS[b] + ' '.join(text))
    return out


def roof(shape, seen):
    """The tone of a roof: the middle one of what the photographs show on it, clear of its edges."""
    x0, z0, x1, z1 = shape.bounds
    d = DETAIL
    i0, j0 = max(0, int((x0 - d['west']) / 2)), max(0, int((z0 - d['north']) / 2))
    i1, j1 = int((x1 - d['west']) / 2) + 1, int((z1 - d['north']) / 2) + 1
    part = [p[j0:j1, i0:i1] for p in seen]
    if not part[0].size:
        return None
    m = Mask(d['west'] + i0 * 2, d['north'] + j0 * 2, 2, part[0].shape[1], part[0].shape[0])
    on = m([shape.buffer(-1.6)])
    if on.sum() < 5:
        on = m([shape])
    # In the shade of a tower a roof is as dark as a street: the lighter of the flights is nearer to what it is.
    return np.max([np.percentile(p[on], 58, axis=0) for p in part], axis=0) if on.any() else None


# What a patch of ground is made of, as the map draws it: the number is told by its letter (far-city.ts, `made`).
MADE = {'a': 'asphalt', 'c': 'concrete', 'g': 'grass', 's': 'sand or bare earth', 'w': 'water', 't': 'town, going over into the tone of what lies past it'}


def ground(seen, land, island, region, osm, grid, made, stores, streets):
    """The ground as flat patches: [(what it is of, its tone near by, its tone from afar with what grows on it, shape)]."""
    import shapely
    from shapely.geometry import LineString

    d = DETAIL
    size, shape = d['size'], (d['down'], d['across'])
    m = Mask(d['west'], d['north'], size, d['across'], d['down'])
    dry = m([land.buffer(1)]) & ~m([region])
    a, b = seen
    # The later flight, and the one before it where that lay in the shade.
    rgb = np.where((shaded(a) & ~shaded(b))[..., None], b, a)
    light = rgb.mean(axis=2)
    high = np.zeros(shape, np.float32)
    part = np.nan_to_num(grid.over, nan=0.0)[: H.DOWN // 2 * 2, : H.ACROSS // 2 * 2].reshape(H.DOWN // 2, 2, H.ACROSS // 2, 2).max(axis=(1, 3))
    i0, j0 = (H.WEST - d['west']) // 2, (H.NORTH - d['north']) // 2
    known = np.zeros(shape, bool)
    seen_ = grid.known[: H.DOWN // 2 * 2 : 2, : H.ACROSS // 2 * 2 : 2]
    a0, b0 = max(0, -i0), max(0, -j0)
    h, w = min(shape[0] - max(0, j0), part.shape[0] - b0), min(shape[1] - max(0, i0), part.shape[1] - a0)
    high[max(0, j0) : max(0, j0) + h, max(0, i0) : max(0, i0) + w] = part[b0 : b0 + h, a0 : a0 + w]
    known[max(0, j0) : max(0, j0) + h, max(0, i0) : max(0, i0) + w] = seen_[b0 : b0 + h, a0 : a0 + w]
    built = m([k[5].buffer(2.5) for k in made] + [k[6].buffer(3) for k in stores])
    road = m([LineString(line).buffer(wide / 2 + 0.7) for wide, line in streets])
    stands = known & (high > 2.2)
    leafy = N.uniform_filter(((rgb[..., 1] > rgb[..., 2] * 1.1) & (rgb[..., 1] > rgb[..., 0] * 0.93) & (light < 112)).astype(np.float32), 3) > 0.5
    dark = shaded(rgb) | (N.binary_dilation(G.shadows(np.where(built & ~known, 6, high), size)) & (light < np.maximum(84, 0.8 * N.median_filter(light[::4, ::4], 15).repeat(4, 0).repeat(4, 1)[: shape[0], : shape[1]])))
    # Ponds and basins lie still, dark and low, and are no shade.
    level = N.uniform_filter(light, 3)
    even = np.sqrt(np.maximum(N.uniform_filter(light * light, 3) - level * level, 0)) < 7
    wet = N.binary_opening(dry & (light < 66) & even & ~stands & ~N.binary_dilation(G.shadows(high, size)), iterations=2)
    for _ in range(4):
        wet |= N.binary_dilation(wet) & (light < 70) & ~stands & dry
    pond = m([s for _, t, s in osm.shapes(lambda t: t.get('natural') == 'water' or t.get('landuse') in ('basin', 'reservoir'))]) & dry
    wet |= pond & (light < 105)
    wood = (stands | ~known) & leafy & ~built
    cover = built | road | stands | (leafy & ~known) | (dark & ~wet) | ~dry
    open_ = dry & ~cover
    laid = G.filled(rgb, cover & ~wet)
    laid[wet] = (30, 40, 44)
    named = G.patches(laid, dry, open_ | wet, size, 330, 8.5)
    # Courts lie together on one floor, which is a piece of its own whatever the yards round it are.
    floors = [s.buffer(8) for _, _, s in osm.shapes(lambda t: t.get('sport') in ('tennis', 'basketball', 'pickleball')) if s.area > 200]
    floor, many = N.label(m([s.buffer(-4) for s in pieces(shapely.unary_union(floors)) if s.area > 1500]) & dry & ~wet & ~road)
    first = int(named.max())
    named = np.where(floor > 0, floor + first, named)
    count = int(named.max())
    print(count, 'patches of ground')
    every = np.arange(1, count + 1)
    share = lambda where, of: N.sum(where & of, named, every) / np.maximum(N.sum(of, named, every), 1)  # noqa: E731

    def median(of, where):
        inside = np.where(where, named, 0)
        return np.stack([N.median(of[..., k], inside, every) for k in range(3)], axis=1), np.bincount(inside.ravel(), minlength=count + 1)[1:]

    all_, cells = median(laid, dry)
    free, many = median(rgb, open_)
    tone = np.where((many > 0.04 * cells)[:, None] & (many > 5)[:, None], np.nan_to_num(free), all_)
    # A yard is lawn with a drive and a walk across it: where a third of what is seen of a patch is green, it is of the lawn's tone.
    r, g, b_ = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = (g > r * 0.955) & (g > b_ * 1.13) & (light < 165)
    lawn, some = median(rgb, open_ & green)
    leaves = N.sum(wood & dry, named, every) / np.maximum(N.sum(dry & ~built & ~road, named, every), 1)
    garden = (share(green, open_) + 0.5 * leaves > 0.34) & (some > 8)
    tone = np.where(garden[:, None], np.nan_to_num(lawn), tone)
    # From afar the trees on it are part of its tone, and the shade between them.
    mean = lambda where: np.stack([N.sum(rgb[..., k] * where, named, every) for k in range(3)], axis=1) / np.maximum(N.sum(where, named, every), 1)[:, None]  # noqa: E731
    afar = tone + (mean(wood & dry & (light > 40)) * 1.12 - tone) * np.clip(leaves, 0, 0.85)[:, None]
    afar = np.where((leaves > 0.02)[:, None], afar, tone)
    r, g, b_ = tone.T
    gray = tone.mean(axis=1)
    water = N.mean(wet, named, every) > 0.5
    court = every > first
    kinds = np.where(water, 'w', np.where(court, 'a', np.where(garden | ((g > r * 0.955) & (g > b_ * 1.14)), 'g', np.where((r > b_ * 1.2) & (gray > 95), 's', np.where(gray > 138, 'c', 'a')))))
    # A yard darker than old asphalt in the sun lay in the shade on both flights: it is lifted to that, and loses the blue of the sky.
    dim = (np.isin(kinds, ['a', 'c', 's']) & (gray < 96))[:, None]
    tone, afar = (np.where(dim & (t.mean(axis=1) < 96)[:, None], np.array([98, 97, 93]) + (t - t.mean(axis=1)[:, None]) * [0.4, 0.4, 0.2], t) for t in (tone, afar))
    green = (kinds == 'g')[:, None]
    tone, afar = (np.where(green, daylight(t, 'g'), daylight(t)) for t in (tone, afar))
    tone[water] = afar[water] = POND
    return named, kinds, tone, afar


# The water of a pond, as the map draws that of the bay.
POND = (70, 92, 96)


def outlined(named, kinds, near, far, dry):
    """The patches that look alike become one, what is too small for where it lies goes to its neighbor, and every one is cut out
    in few corners. [(which patch it was, its shape)]"""
    import shapely
    from skimage.measure import label

    d = DETAIL
    look = np.unique(np.stack([[ord(k) for k in kinds], near, far]), axis=1, return_inverse=True)[1].reshape(-1) + 1
    looks = np.concatenate([[0], look])[named]
    m = Mask(d['west'], d['north'], d['size'], d['across'], d['down'])
    fine = m([PORT, FINE])
    one = label(np.where(dry, looks, 0), connectivity=1, background=0)
    for _ in range(2):
        count = np.bincount(one.ravel())
        inside = N.mean(fine, one, np.arange(len(count))) > 0.5
        gone = (count * d['size'] ** 2 < np.where(inside, 300, 1100))[one] & (one > 0)
        at = N.distance_transform_edt(gone | ~dry, return_indices=True, return_distances=False)
        looks = np.where(gone, looks[tuple(at)], looks)
        one = label(np.where(dry, looks, 0), connectivity=1, background=0)
    first = np.zeros(looks.max() + 1, int)
    first[look[::-1]] = np.arange(len(look))[::-1]
    shapes = G.shapes(one, d['west'], d['north'], d['size'])
    which = np.zeros(one.max() + 1, int)
    which[one.ravel()] = looks.ravel()
    cut = shapely.coverage_simplify(np.array([p for _, p in shapes], object), 10, simplify_boundary=True)
    return [(int(first[which[v]]), p) for (v, _), p in zip(shapes, cut)]


def build():
    import shapely
    from shapely.geometry import LineString, Point, box
    from shapely.ops import linemerge, unary_union

    d = DETAIL
    lands, region, stands, island, window = chart()
    beyond = coast(window)
    outside = unary_union(beyond).difference(window.buffer(-3))
    land = unary_union([lands, outside]).difference(island.buffer(5))
    detail = box(d['west'], d['north'], d['west'] + d['across'] * 2, d['north'] + d['down'] * 2)
    close = land.intersection(detail)
    keep_off = unary_union([region, *[s.buffer(3) for s in stands]])
    osm, grid, seen = Map(), Heights(), flights()
    stores = tanks(land, island, osm, grid)
    open_tanks = basins(grid)
    pool = unary_union([b[2] for b in open_tanks])
    made = [b for b in blocks(land, keep_off, island, osm, grid, stores) if b[5].intersection(pool).area < 0.4 * b[5].area]
    streets, bridges = ways(land, keep_off, island, osm)
    # The port has few streets and many private roads, which are what its yards are laid out by.
    streets += [(6, line) for line in lined(osm, lambda t: t.get('highway') == 'service' and t.get('service') not in ('driveway', 'parking_aisle'), close.intersection(unary_union([PORT, FINE])).difference(keep_off), 80, 1.6)]
    # Toward the edge of what is known the lesser streets thin out with the houses along them.
    middle_ = lambda line: LineString(line).interpolate(0.5, normalized=True)  # noqa: E731
    streets = [s for s in streets if s[0] >= 10 or not thinned(middle_(s[1]).x, middle_(s[1]).y, min(middle_(s[1]).x - d['west'], middle_(s[1]).y - d['north']))]
    print(len(made), 'blocks', len(streets), 'streets', len(bridges), 'bridges', len(stores), 'tanks')

    named, kinds, tone, afar = ground(seen, close, island, region, osm, grid, [*made, *[(None,) * 5 + (b[2],) for b in open_tanks]], stores, streets)
    m = Mask(d['west'], d['north'], 2, d['across'], d['down'])
    # Past them one quiet tone, a little lighter or darker by a wider look at the same photographs.
    w, many = WIDE, 5
    x0, z0, x1, z1 = w['west'], w['north'], w['west'] + w['across'] * w['size'], w['north'] + w['down'] * w['size']
    broad = Mask(x0, z0, w['size'] / many, w['across'] * many, w['down'] * many)
    dry = broad([land.buffer(30)])
    rgb = np.mean([sheet(3, year, x0, z0, x1, z1, w['size'] / many) for year in YEARS], axis=0).astype(np.float32)
    good = dry & (rgb.mean(axis=2) > 50) & (rgb.mean(axis=2) < 225)
    fold = lambda a: a.reshape(w['down'], many, w['across'], many, *a.shape[2:]).sum(axis=(1, 3))  # noqa: E731
    count = fold(good.astype(np.float32))
    wide = daylight(G.filled(fold(rgb * good[..., None]) / np.maximum(count, 1)[..., None], count <= 4))
    # The same places as the patches have them say by how much the wider look is darker, with its roofs and trees and shade in it.
    j, i = np.nonzero(named[::20, ::20])
    seen_ = np.vstack([[0, 0, 0], afar])[named[::20, ::20][j, i]]
    place = lambda x, z: [(z - w['north']) / w['size'] - 0.5, (x - w['west']) / w['size'] - 0.5]  # noqa: E731
    under = lambda x, z: np.stack([N.map_coordinates(wide[..., c], place(x, z), order=1, mode='nearest') for c in range(3)], axis=1)  # noqa: E731
    wide = wide * (np.median(seen_, axis=0) / np.median(under(d['west'] + i * 40 + 1, d['north'] + j * 40 + 1), axis=0))
    wide_land = N.binary_dilation(fold(dry.astype(np.float32)) > 0, iterations=1)
    wide = np.stack([N.gaussian_filter(wide[..., k], 1.8) for k in range(3)], axis=2)
    i, j = np.meshgrid(np.arange(w['across']) + 0.5, np.arange(w['down']) + 0.5)
    k = np.clip(np.minimum(np.minimum(i, w['across'] - i), np.minimum(j, w['down'] - j)) / 34 - 0.05, 0, 1)[..., None]
    past = np.median(wide[wide_land], axis=0)
    wide = past + (wide - past) * 0.6 * (k * k * (3 - 2 * k))

    # Toward the edge of what is known the patches are cut small, and go over one by one into the tone of what lies past them.
    near_edge = 520
    j, i = np.nonzero(named)
    x, z = d['west'] + i * 2 + 1, d['north'] + j * 2 + 1
    inside = np.min([x - d['west'], d['west'] + d['across'] * 2 - x, z - d['north'], d['north'] + d['down'] * 2 - z], axis=0)
    band = inside < near_edge
    chance = np.random.default_rng(5)
    a, b = np.meshgrid(np.arange(d['west'], d['west'] + d['across'] * 2, 92), np.arange(d['north'], d['north'] + d['down'] * 2, 92))
    spots = np.column_stack([a.ravel(), b.ravel()]) + chance.uniform(0, 92, (a.size, 2))
    from scipy.spatial import cKDTree

    own = cKDTree(spots).query(np.column_stack([x[band], z[band]]), workers=2)[1]
    pairs, parts = np.unique(named[j[band], i[band]].astype(np.int64) * len(spots) + own, return_inverse=True)
    was, spot = pairs // len(spots) - 1, pairs % len(spots)
    named = named.copy()
    named[j[band], i[band]] = len(kinds) + 1 + parts
    center = spots[spot]
    ease = np.clip((np.min([center[:, 0] - d['west'], d['west'] + d['across'] * 2 - center[:, 0], center[:, 1] - d['north'], d['north'] + d['down'] * 2 - center[:, 1]], axis=0) - 30) / (near_edge - 90) + chance.uniform(-0.12, 0.12, len(spot)), 0, 1)[:, None]
    below = under(center[:, 0], center[:, 1])
    tone, afar = (np.vstack([t, np.where((kinds[was] == 'w')[:, None], POND, edge + (t[was] - edge) * ease * ease * (3 - 2 * ease))]) for t, edge in ((tone, airy(below)), (afar, below)))
    # So far out it is the town as a whole that has a tone, and no longer a lawn of its own.
    kinds = np.concatenate([kinds, np.where((ease[:, 0] < 0.4) & (kinds[was] != 'w'), 't', kinds[was])])
    afar = np.where((kinds == 'w')[:, None], afar, airy(afar))
    wide, past = airy(wide), airy(past)

    colors, which = palette(np.concatenate([tone, afar]), 48)
    near_, far_ = which[: len(kinds)], which[len(kinds) :]
    cut = outlined(named, kinds, near_, far_, named > 0)
    # Beside the landing its ground goes over into the tone of the lawns there (bayshore.ts).
    by = [(p.area, colors[near_[k]]) for k, p in cut if kinds[k] == 'g' and p.distance(region) < 60]
    plain = sum(a * c for a, c in by) / sum(a for a, _ in by)
    clear = close.difference(region.buffer(0.4)).buffer(-0.6)
    shapely.prepare(clear)
    rings, faces = [], []
    for k, p in cut:
        kd, a, b = kinds[k], near_[k], far_[k]
        if not clear.contains(p):
            p = p.intersection(clear)
        for q in pieces(p):
            mine = []
            # All outlines one way round and all holes the other, so that a line two pieces share is always gone along both ways.
            q = shapely.geometry.polygon.orient(q)
            for ring in [q.exterior, *q.interiors]:
                line = [(int(round(x)), int(round(z))) for x, z in list(ring.coords)[:-1]]
                line = [v for n, v in enumerate(line) if v != line[n - 1]]
                if len(line) > 2:
                    mine.append(line)
            if q.area > 40 and mine and len(mine[0]) > 2:
                faces.append((kd, a, b, mine))
    # By squares of 500 m, to and fro, so that a line begins near the one before it.
    where = lambda ring: [sum(c) / 2 // 500 for c in ((min(p[0] for p in ring), max(p[0] for p in ring)), (min(p[1] for p in ring), max(p[1] for p in ring)))]  # noqa: E731
    faces = sorted(faces, key=lambda f: (where(f[3][0])[1], where(f[3][0])[0] * (1 if where(f[3][0])[1] % 2 else -1)))
    at = np.cumsum([0] + [len(f[3]) for f in faces])
    rings = [ring for f in faces for ring in f[3]]
    faces = [(*f[:3], int(n), len(f[3])) for f, n in zip(faces, at)]
    kept, runs = G.arcs(rings)
    print(len(faces), 'pieces of ground,', len(kept), 'lines between them,', sum(len(a) for a in kept), 'corners')

    lit = [daylight(f) for f in seen]
    roofs = [roof(b[5], lit) for b in made]
    usual = np.median([r for r in roofs if r is not None], axis=0)
    # The brightest whites are held to what the light of the scene can bear, and the far side is no brighter than the island.
    held = lambda t: np.where(t > 168, 168 + (t - 168) * 0.42, t)  # noqa: E731
    roof_colors, roof_which = palette(held(np.array([usual if r is None or not np.isfinite(r).all() else r for r in roofs])), 40)
    store_which = [int(np.argmin(((roof_colors - held(usual if t is None else t)) ** 2).sum(axis=1))) for t in (roof(k[6], lit) for k in stores)]

    # The trees: the larger crowns first, as many as a phone is asked for.
    off = m([pool] + [b[5].buffer(-1) for b in made] + [k[6].buffer(1) for k in stores] + [keep_off, island.buffer(20)]) | m([LineString(line).buffer(wide / 2 + 1) for wide, line in [*streets, *bridges] if wide >= 13 and wide != 14])
    leaves = np.where((shaded(seen[0]) & ~shaded(seen[1]))[..., None], seen[1], seen[0])
    found = crowns(grid, leaves, m([close.buffer(-1)]), off, m([PORT]))
    shapely.prepare(island)
    ranked = []
    for x, z, r, high in found:
        away = island.distance(Point(x, z))
        if r >= CROWN and high >= TALL and not thinned(x, z, x - d['west']):
            ranked.append((r * (1 if away < 700 else (700 / away) ** 0.35), x, z, r, high))
    ranked = sorted(ranked, reverse=True)
    print(len(found), 'crowns,', len(ranked), 'of them large enough')
    ranked = ranked[:MANY]
    greens = []
    for _, x, z, r, _ in ranked:
        i, j, n = int((x - d['west']) / 2), int((z - d['north']) / 2), max(1, int(r / 2 * 0.8))
        some = leaves[max(0, j - n) : j + n + 1, max(0, i - n) : i + n + 1].reshape(-1, 3)
        light = some.mean(axis=1)
        greens.append(some[light >= np.percentile(light, 70)].mean(axis=0))
    greens = np.array(greens)
    # The greens of the island's trees are of the sunlit quarter of a crown at 8 cm. These are read coarser, so they are laid round the usual one.
    usual_green = np.array([0x8C, 0x8B, 0x66], float)
    greens = usual_green * 1.05 + (greens - np.median(greens, axis=0)) * 0.5
    green_colors, green_which = palette(greens, len(GREENS))
    sizes = np.array([p[3] for p in ranked])
    # Mangroves: low crowns along a shore with no seawall.
    marsh = unary_union([s for _, t, s in osm.shapes(lambda t: t.get('natural') == 'wetland')] + [solid(MANGROVE)])
    shapely.prepare(marsh)
    rows = {}
    for (_, x, z, r, high), g in zip(ranked, green_which):
        look = int(np.argmin(np.abs(RADII - r))) * len(GREENS) + int(g) + (len(RADII) * len(GREENS) if marsh.contains(Point(x, z)) else 0)
        rows.setdefault(int(round((z - d['north']) / 2)), []).append((int(round((x - d['west']) / 2)), look, min(len(TALLS) - 1, int(np.argmin(np.abs(TALLS - high))))))
    planted = [[], [], []]
    last = 0
    for row in sorted(rows):
        # Every row begins with how many rows it lies below the one before.
        line = sorted(rows[row])
        while row - last > 88:
            planted[0].append(LETTERS[88] + EMPTY)
            last += 88
        planted[0].append(LETTERS[row - last])
        last = row
        x_ = 0
        for x, look, tall in line:
            while x - x_ > 87:
                planted[0].append(LETTERS[88])
                x_ += 88
            planted[0].append(LETTERS[x - x_])
            planted[1].append(LETTERS[look])
            planted[2].append(LETTERS[tall])
            x_ = x
        planted[0].append(EMPTY)

    whole = lambda v: int(round(v * 2))  # noqa: E731  half meters
    letter = {'measured': 'm', 'given': 'g', 'storeys': 's', 'corrected': 'c', 'estimated': 'e'}
    lines = []
    for (key, how, high, kind, form, _), tone_ in sorted(zip(made, roof_which), key=lambda p: (round(p[0][5].centroid.y / 150), p[0][5].centroid.x)):
        # The kind of source, then its own number in base 36: c the City's, w and r OpenStreetMap's ways and relations. A plus is a level of the one before.
        number = key[1:].rstrip('+')
        head = f"{key[0]}{np.base_repr(int(number), 36).lower()}{'+' if key.endswith('+') else ''} {letter[how]} {round(high, 1):g} {LETTERS[tone_]} {kind}"
        if form[0] == 'box':
            _, x, z, w_, d_, turn = form
            lines.append(head + f'b {whole(x)} {whole(z)} {whole(w_)} {whole(d_)} {round(math.degrees(turn)) % 180}')
        else:
            ring = [(whole(x), whole(z)) for x, z in form[1]]
            lines.append(head + 'r ' + ' '.join(f'{x} {z}' for x, z in [ring[0]] + [(b[0] - a[0], b[1] - a[1]) for a, b in zip(ring, ring[1:])]))
    flat = lambda ring: [int(round(v)) for p in ring for v in p]  # noqa: E731
    coastline_ = []
    for p in pieces(outside):
        if p.area > 9000:
            coastline_.append([flat(list(r.coords)[:-1]) for r in [p.exterior, *[h for h in p.interiors if solid(h.coords).area > 9000]]])
    # The tones of what is laid along a line: six of the streets', and one each for a railway's ballast and a dock's boards.
    middle = [paved(line, wide, seen) for wide, line in [*streets, *bridges]]
    every = np.median([t for t in middle if t is not None], axis=0)
    # A motorway's two roads are often read beside the road for one of them: all of it has the one tone of its concrete.
    fast = [k for k, (wide, _) in enumerate([*streets, *bridges]) if wide == 13]
    concrete = np.percentile([middle[k] for k in fast if middle[k] is not None], 60, axis=0)
    middle = [concrete if k in set(fast) else t for k, t in enumerate(middle)]
    ribbons, tread = palette(np.array([daylight(every if t is None else t) for t in middle]), 6)
    ribbons = [*ribbons.tolist(), (135, 130, 122), (169, 159, 140)]
    played, shown = courts(osm, land, keep_off, seen)
    ribbons += [tuple(int(round(v)) for v in t) for t in (daylight(shown['court'], 'g'), daylight(shown['pool']))]
    strung = lambda pairs, tones: [f'{a:g} {t} ' + ' '.join(str(int(round(v))) for p in line for v in p) for (a, line), t in zip(pairs, tones)]  # noqa: E731
    # Bayshore's balustrade runs on along the seawall past the ground of the landing, as far as the boulevard does.
    shore = land.boundary.intersection(box(-3700, -1700, -880, 3000)).difference(region.buffer(1.5))
    rails = [list(p.simplify(0.8).coords) for p in lines_of(linemerge(shore) if shore.geom_type != 'LineString' else shore) if p.length > 150]
    tracks = lined(osm, lambda t: t.get('railway') == 'rail' and t.get('tunnel') != 'yes', close.difference(keep_off), 30)
    piers = docks(osm, land, island)
    private, boats = moored(grid, lands, island, window, piers)
    piers += private
    print(len(rails), 'balustrades', len(tracks), 'tracks', len(piers), 'docks', len(boats), 'boats')
    today = time.strftime('%Y-%m-%d')
    data = {
        'about': 'The far shores round Davis Islands as they look from the air, for the setting of the map and not as a survey: scripts/scene/far.py says how each part was read. Present day only. Meters of the scene, x east and z south of [-82.458, 27.922]; blocks and tanks in half meters.',
        'sources': {
            'ground': {'source': 'src-3207', 'title': 'Hillsborough County aerial photographs, winters 2021/22 and 2022/23, overview tiles, gathered into flat patches; what stands on the ground taken out by the lidar of 2025 (src-3205)', 'date': '2023-01-06', 'confidence': 'interpreted'},
            'coast': {'source': 'OpenStreetMap contributors (ODbL); src-3207 for the river above downtown', 'title': "The shore of Tampa Bay past the window of the chart, and one stretch of Harbour Island's seawall (ledge)", 'date': today, 'confidence': 'interpreted'},
            'blocks': {'source': 'src-3201', 'title': 'City of Tampa GIS, building footprints; heights and levels USGS 3DEP lidar 2025 (src-3205); past it parts of the towers and heights from OpenStreetMap contributors (ODbL); storeys Hillsborough County', 'date': today, 'confidence': 'by the letter of each block: m measured by lidar, g the height OpenStreetMap gives (interpreted), c the height of its import less the 6.3 m by which those stand above the lidar on the island (interpreted), s from a count of storeys (interpreted), e an ordinary height for its size (estimated). Which walls have windows is estimated'},
            'streets': {'source': 'OpenStreetMap contributors (ODbL); src-3201 past their box', 'title': 'Lines of the streets and rails, their tones from the photographs, and past them the City of Tampa GIS lines of the main roads; the widths are ordinary ones for the kind', 'date': today, 'confidence': 'interpreted'},
            'docks': {'source': 'OpenStreetMap contributors (ODbL); src-3205', 'title': "The larger docks, and by the lidar the private ones along Harbour Island and the boats at them on the day it was flown", 'date': today, 'confidence': 'interpreted'},
            'tanks': {'source': 'OpenStreetMap contributors (ODbL); heights src-3205', 'title': 'Storage tanks of the port', 'date': today, 'confidence': 'by the letter of each tank, as for the blocks'},
            'courts': {'source': 'OpenStreetMap contributors (ODbL); src-3207', 'title': 'Courts and pools, in the usual tone of either in the photographs', 'date': today, 'confidence': 'interpreted'},
            'basins': {'source': 'src-3207; heights src-3205', 'title': 'The open basins of the treatment plant, their bays and rows counted from above', 'date': '2023-01-06', 'confidence': 'interpreted; heights by the letter of each'},
            'trees': {'source': 'src-3205', 'title': 'Crowns the lidar shows where the photographs are green, the larger ones; their greens from the photographs (src-3207), laid round the usual green of the oaks on the island', 'date': '2025', 'confidence': 'measured; what kind of tree each is, estimated'},
        },
        'plain': '#%02x%02x%02x' % tuple(int(round(v)) for v in plain),
        'beyond': '#%02x%02x%02x' % tuple(int(round(v)) for v in past),
        'wide': lettered(WIDE, wide, wide_land, 24, 6),
        'coast': coastline_,
        'ledge': LEDGE,
        'made': MADE,
        'tones': ['#%02x%02x%02x' % tuple(c) for c in colors],
        'lines': [written([v for a, b in zip([before, *line], line) for v in (b[0] - a[0], b[1] - a[1])]) for before, line in zip([(0, 0), *[line[0] for line in kept]], kept)],
        'ground': faced(faces, runs),
        'roofs': ['#%02x%02x%02x' % tuple(c) for c in roof_colors],
        'blocks': lines,
        'ribbons': ['#%02x%02x%02x' % tuple(c) for c in ribbons],
        'streets': strung(streets, tread),
        'bridges': strung(bridges, tread[len(streets) :]),
        'rails': strung([(3, line) for line in tracks], [6] * len(tracks)),
        'docks': strung(piers, [7] * len(piers)),
        'boats': [' '.join(str(int(round(v))) for v in (x * 2, z * 2, long * 2, wide * 2, turn)) for x, z, long, wide, turn in boats],
        'courts': strung([(round(wide), line) for _, wide, line in played], [8 if what == 'court' else 9 for what, _, _ in played]),
        'balustrades': strung([(0.4, line) for line in rails], [0] * len(rails)),
        'tanks': [f'{k} {letter[how]} {round(high, 1):g} {LETTERS[t]} {whole(x)} {whole(z)} {whole(r)}' for (k, how, x, z, r, high, _), t in zip(stores, store_which)],
        'basins': [f"{letter[how]} {round(high, 1):g} {whole(b[0])} {whole(b[1])} {whole(b[2])} {whole(b[3])} {b[4]:g} {b[5]} {b[6]} #{'%02x%02x%02x' % tuple(int(round(v)) for v in b[7])}" for how, high, _, b in open_tanks],
        'greens': ['#%02x%02x%02x' % tuple(c) for c in green_colors],
        'crowns': {'from': [d['west'], d['north']], 'radii': RADII.tolist(), 'heights': TALLS.tolist()},
        'trees': [''.join(t) for t in planted],
    }
    row = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))  # noqa: E731
    text = []
    for key, value in data.items():
        if isinstance(value, list) and key not in ('roofs', 'tones', 'greens', 'ribbons', 'ledge'):
            text.append(f'{row(key)}: [\n' + ',\n'.join(row(v) for v in value) + '\n]')
        elif key == 'wide':
            sheets = ''.join(f',{row(k)}:[\n' + ',\n'.join(row(v) for v in value[k]) + '\n]' for k in ('light', 'cast'))
            text.append(f'{row(key)}: ' + row({k: v for k, v in value.items() if k not in ('light', 'cast')})[:-1] + sheets + '}')
        else:
            text.append(f'{row(key)}: ' + (json.dumps(value, indent=1) if key == 'sources' else row(value)))
    OUT.write_text('{\n' + ',\n'.join(text) + '\n}\n')
    print(OUT, f'{OUT.stat().st_size / 1000:.0f} KB')
    import gzip

    print({k: len(gzip.compress(row(v).encode(), 9)) for k, v in data.items()})


# The port, whose yards are drawn finer than the blocks of the city, and Harbour Island.
PORT = solid([(1150, -3000), (4400, -3000), (4400, 3000), (700, 3000), (1150, 0)])
FINE = solid([(300, -2350), (1230, -2150), (1180, -1400), (900, 100), (600, -900), (300, -1700)])
# How many trees a phone is asked for, how many greens they come in, and the steps their crowns and heights are kept in, in meters.
MANY = 12500
GREENS = range(6)
RADII = np.array([3.2, 4, 5, 6.2, 7.6, 9.2, 11.2])
TALLS = np.array([3.5, 5, 7, 9, 11, 13, 15.5, 18, 21, 25])
# The northeast shore of Harbour Island, where mangroves stand along the whole bank.
MANGROVE = [(1010, -2090), (1180, -2060), (1230, -1800), (1160, -1500), (1010, -1330), (930, -1330), (1000, -1500), (1080, -1750), (1050, -1980)]


if __name__ == '__main__':
    fetch() if sys.argv[1:2] == ['fetch'] else build()
