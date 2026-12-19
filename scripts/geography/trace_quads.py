"""Trace the land of Davis Islands from the warped USGS quads (warp_quads.py).

For each quad listed in data/geography/sources.json with a `trace` block:

1. Water is the map's blue or cyan tint: a pixel is water where green exceeds red by
   `green_over_red` and blue is not more than `blue_over_red` below red. Blue ink in the water (soundings, contours, channel labels) is water
   too. Black lettering on the water is closed over by a 7 m closing. A map can list `water_lines`:
   bridge decks it draws over open water, digitised from that map and stopped short of the island
   shore. They are painted as water first, so a deck and the lettering along it do not become land.
2. Land is the rest. The bridges are drawn as land across the water, so the land is opened with a
   disc of `cut_m` metres, which severs them, and the island is the opened component under the
   seed point. It is grown back into the unopened land by at most `cut_m` + 2 metres, which restores
   the island's edges without crossing a bridge.
3. Holes under 1,500 and land fragments under 400 square metres are dropped: they are lettering, symbols and
   moored boats, not canals or islets. A compact hole under 3,000 square metres is a pool drawn in
   blue, so the ground round it is land; it is listed in `basins_filled_as_land`.
4. The outline is vectorised at the pixel edges, simplified by 1.5 m and written with six decimals.

The result is a derived public-domain outline (the quads are US Government works). It keeps the
source, the date the map depicts, its stated accuracy and the method, and nothing is fitted to the
modern coast. data/geography/quads/<id>.geojson is committed; the rasters are not.
"""
import json, math, sys
from pathlib import Path
import numpy as np
import rasterio
from rasterio import features
from scipy import ndimage
from shapely.geometry import shape, mapping, Point, MultiPolygon, Polygon, LineString
from shapely.ops import unary_union, transform as shp_transform
import pyproj

ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT / '.local' / 'geo'
OUT = ROOT / 'data' / 'geography' / 'quads'
SEED = (-82.4560, 27.9250)
# West of the middle of Seddon Channel and of the Davis Islands Bridge approach, in the window.
CHANNEL = [(-82.4700, 27.8990), (-82.4350, 27.8990), (-82.4350, 27.9050), (-82.4395, 27.9140),
           (-82.4445, 27.9240), (-82.4505, 27.9330), (-82.4560, 27.9405), (-82.4590, 27.9425),
           (-82.4700, 27.9425)]
albers = pyproj.Transformer.from_crs('EPSG:4326', 'EPSG:3087', always_xy=True)
to_degrees = pyproj.Transformer.from_crs('EPSG:3087', 'EPSG:4326', always_xy=True)


def disc(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def area_m2(geom):
    return shp_transform(albers.transform, geom).area


def trace(src):
    cfg = src['trace']
    with rasterio.open(LOCAL / 'warped' / (src['id'] + '.tif')) as d:
        r, g, b = [d.read(i).astype(np.int16) for i in (1, 2, 3)]
        tf = d.transform
    # Water is cyan to blue: greener than it is red, and not much less blue than red. Paper, the
    # pink and grey built-up tints and black ink all fail the first test.
    water = (g - r >= cfg.get('green_over_red', 6)) & (b - r >= cfg.get('blue_over_red', -6)) & (b >= g - 30)
    # Lettering and thin black symbols on the water are closed over.
    for line in cfg.get('water_lines', []):
        deck = shp_transform(albers.transform, LineString(line['coords'])).buffer(line['width_m'] / 2)
        deck = shp_transform(to_degrees.transform, deck)
        water |= features.rasterize([deck], out_shape=water.shape, transform=tf, fill=0, default_value=1).astype(bool)
    water = ndimage.binary_closing(water, structure=disc(cfg.get('close_px', 4)))
    land = ~water
    cut = cfg.get('cut_px', 9)
    opened = ndimage.binary_opening(land, structure=disc(cut))
    labels, count = ndimage.label(opened)
    col, row = ~tf * SEED
    if not labels[int(row), int(col)]:
        sys.exit(src['id'] + ': the seed point is not on land')
    # Davis Islands is every opened piece that lies west of the middle of Seddon Channel and does not
    # reach the edge of the window (the mainland does). That keeps the western islands, joined to the
    # main island only by a bridge, and leaves out Seddon (Harbour) Island and the mainland.
    channel = Polygon(CHANNEL)
    edge = np.zeros_like(labels, dtype=bool)
    edge[0, :] = edge[-1, :] = edge[:, 0] = edge[:, -1] = True
    touching = set(np.unique(labels[edge & (labels > 0)]))
    keep = []
    centres = ndimage.center_of_mass(opened, labels, index=np.arange(1, count + 1))
    sizes = ndimage.sum(opened, labels, index=np.arange(1, count + 1))
    for k, ((cy, cx), size) in enumerate(zip(centres, sizes), start=1):
        if k in touching or size < cfg.get('min_island_px', 2000):
            continue
        if channel.contains(Point(*(tf * (cx, cy)))):
            keep.append(k)
    island = np.isin(labels, keep)
    # Grow back into the land the opening removed, a step at a time, never past the cut width.
    for _ in range(cut + 2):
        island = ndimage.binary_dilation(island, structure=disc(1)) & land
    # Small holes are lettering or symbols; small islets are boats or noise.
    filled = ndimage.binary_fill_holes(island)
    holes, n = ndimage.label(filled & ~island)
    if n:
        sizes = ndimage.sum(np.ones_like(holes), holes, index=np.arange(1, n + 1))
        small = np.isin(holes, np.nonzero(sizes < cfg.get('min_hole_px', 1500))[0] + 1)
        island = island | small
    shapes = [shape(geom) for geom, value in features.shapes(island.astype(np.uint8), mask=island, transform=tf) if value == 1]
    geom = unary_union(shapes)
    tol = cfg.get('simplify_deg', 1.4e-5)
    geom = geom.simplify(tol, preserve_topology=True)
    if isinstance(geom, Polygon):
        geom = MultiPolygon([geom])
    keep = []
    filled_basins = []
    for p in geom.geoms:
        if area_m2(p) < 400:
            continue
        rings = []
        for h in p.interiors:
            hole = Polygon(h)
            a = area_m2(hole)
            # A small compact hole is a pool or a fountain drawn in blue (Roy Jenkins Pool on the
            # 1969 and 1981 sheets), not bay water: the ground round it is land. Canal reaches shut
            # in by bridges are long and thin, and stay water.
            compact = 4 * math.pi * hole.area / (hole.length ** 2)
            if a < 3000 and compact > 0.4:
                filled_basins.append([round(hole.centroid.x, 5), round(hole.centroid.y, 5), round(a)])
                continue
            rings.append(h)
        keep.append(Polygon(p.exterior, rings))
    geom = MultiPolygon(keep)
    if not geom.is_valid:
        geom = geom.buffer(0)
    return geom, filled_basins


def round_coords(obj):
    if isinstance(obj, (list, tuple)):
        if obj and isinstance(obj[0], float):
            return [round(obj[0], 6), round(obj[1], 6)]
        return [round_coords(o) for o in obj]
    return obj


def main():
    sources = json.loads((ROOT / 'data' / 'geography' / 'sources.json').read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    only = set(sys.argv[1:])
    for src in sources:
        if 'trace' not in src or (only and src['id'] not in only):
            continue
        geom, basins = trace(src)
        area = area_m2(geom)
        holes = sum(len(p.interiors) for p in geom.geoms)
        props = {
            'feature_id': src['id'] + '-land',
            'source_ref': src['id'],
            'source_title': src['title'],
            'source_url': src['url'],
            'source_sha256': src.get('sha256'),
            'map_date': src['map_date'],
            'depicted_start': src['depicted_start'],
            'depicted_end_exclusive': src['depicted_end_exclusive'],
            'depicted_basis': src['depicted_basis'],
            'scale': src['scale'],
            'positional_uncertainty_m': src['positional_uncertainty_m'],
            'positional_uncertainty_note': src['positional_uncertainty_note'],
            'shoreline_definition': src['shoreline_definition'],
            'evidence_class': 'verified_primary_fact',
            'geometry_class': 'georeferenced_map',
            'method': 'Warped to WGS84 with NADCON (scripts/geography/warp_quads.py), water read from the map tint, '
                      'land traced and simplified at about 1.5 m (scripts/geography/trace_quads.py). Not fitted to the modern coast.',
            'area_m2': round(area),
            'area_acres': round(area / 4046.8564224, 1),
            'area_crs': 'EPSG:3087',
            'water_bodies_inside': holes,
            'basins_filled_as_land': basins,
            'rights': 'Public domain (US Government work, USGS Historical Topographic Map Collection).',
        }
        fc = {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': props, 'geometry': round_coords(mapping(geom))}]}
        (OUT / (src['id'] + '.geojson')).write_text(json.dumps(fc, separators=(',', ':')) + '\n')
        print(src['id'], round(area / 4046.8564224, 1), 'acres', len(geom.geoms), 'parts', holes, 'holes')


if __name__ == '__main__':
    main()
