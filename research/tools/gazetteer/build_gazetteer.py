#!/usr/bin/env python3
"""Build research/datasets/gazetteer/places.json and places.geojson (batch 100xx).

Coordinates are looked up, never typed by hand:
  lm:<lm-id>      from research/datasets/landmarks/landmarks.json (precision kept)
  hcpa:<folio>    parcel centroid from research/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv
  bld:<bld-id>    centroid stored on a building record (HCPA parcel centroid)
  osm:<type><id>  node position or way centroid from the OSM map extract (scratch copy)
  gnis:<name>     USGS GNIS point (scratch copy)
"""
import csv, json, math, os, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
SCRATCH = Path(os.environ.get('GAZ_SCRATCH', '/workspace/davis-islands/work100'))
OUT = ROOT / 'research/datasets/gazetteer'

LM = {x['id']: x for x in json.load(open(ROOT/'research/datasets/landmarks/landmarks.json'))['landmarks']}
HC = {r['folio']: r for r in csv.DictReader(open(ROOT/'research/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv'))}
BL = {}
for f in ROOT.glob('research/**/catalog/buildings.json'):
    for b in json.load(open(f)): BL[b['id']] = b
OSM = {}
if (SCRATCH/'osm_map.xml').exists():
    import xml.etree.ElementTree as ET
    nodes, ways = {}, {}
    for ev, el in ET.iterparse(SCRATCH/'osm_map.xml'):
        if el.tag == 'node': nodes[el.get('id')] = (float(el.get('lon')), float(el.get('lat')))
        elif el.tag == 'way': ways[el.get('id')] = [nd.get('ref') for nd in el.findall('nd')]
    for k, v in nodes.items(): OSM['node'+k] = v
    for k, refs in ways.items():
        pts = [nodes[r] for r in refs if r in nodes]
        if pts: OSM['way'+k] = (round(sum(p[0] for p in pts)/len(pts), 6), round(sum(p[1] for p in pts)/len(pts), 6))
GNIS = {}
for f in SCRATCH.glob('gnis_*.json'):
    try: d = json.load(open(f))
    except Exception: continue
    for ft in d.get('features', []):
        g = ft.get('geometry') or {}
        if g.get('x') is not None: GNIS[ft['attributes'].get('gaz_name')] = (round(g['x'], 6), round(g['y'], 6))

COORD_CACHE = OUT/'coordinates-lookup.json'
cache = json.load(open(COORD_CACHE)) if COORD_CACHE.exists() else {}

def coord(spec):
    """Return (lon, lat, precision, method)."""
    if spec is None: return None, None, 'none', 'No sourced coordinate found.'
    kind, key = spec.split(':', 1)
    if kind == 'lm':
        x = LM[key]; return x['lon'], x['lat'], x.get('location_precision'), f"Reused from landmark pin {key} (research/datasets/landmarks/landmarks.json)."
    if kind == 'hcpa':
        r = HC[key]; return round(float(r['centroid_lon']), 6), round(float(r['centroid_lat']), 6), 'parcel_centroid', f'HCPA parcel centroid, folio {key} (src-10001).'
    if kind == 'bld':
        c = BL[key].get('centroid')
        if not c: raise SystemExit('no centroid on '+key)
        return c[0], c[1], 'parcel_centroid', f'HCPA parcel centroid stored on building record {key}.'
    if kind in ('osm', 'gnis'):
        src = OSM if kind == 'osm' else GNIS
        if key in src:
            cache[spec] = list(src[key])
        if spec not in cache: raise SystemExit(f'missing {spec}; rerun with scratch extracts')
        lon, lat = cache[spec]
        if kind == 'osm':
            return lon, lat, ('osm_node' if key.startswith('node') else 'osm_feature_centroid'), f'OpenStreetMap {key} (src-10003, ODbL).'
        return lon, lat, 'gnis_point', f'USGS GNIS point for {key} (src-10005).'
    raise SystemExit('bad spec ' + spec)

sys.path.insert(0, str(Path(__file__).parent))
from rows import R, CATS

# sources and claims lookup across all catalogs
SRC, CLM = {}, {}
for f in ROOT.glob('research/**/catalog/sources.json'):
    for s in json.load(open(f)): SRC[s['id']] = s
for f in ROOT.glob('research/**/catalog/claims.json'):
    for c in json.load(open(f)): CLM[c['id']] = c

recs = []
used_cache_before = dict(cache)
for i, r in enumerate(R, 1):
    lon, lat, prec, method = coord(r['coord'])
    if r.get('coord_override_precision') and lon is not None:
        prec = r['coord_override_precision']
    lost = r['status'] in ('lost', 'never_built')
    cats = [r['category']] + (['Lost places'] if lost and r['category'] != 'Lost places' else [])
    srcs = []
    for s in r['source_ids']:
        if s not in SRC: raise SystemExit(f"{r['name']}: missing source {s}")
        srcs.append({'id': s, 'title': SRC[s]['title'], 'url': SRC[s].get('url')})
    for c in r['claim_ids']:
        if c not in CLM: raise SystemExit(f"{r['name']}: missing claim {c}")
    ev = sorted({CLM[c]['evidence_class'] for c in r['claim_ids']})
    recs.append({
        'id': f'gaz-{i:03d}',
        'name': r['name'], 'alternate_names': r['alternate_names'],
        'kind': r['kind'], 'record_id': r['record_id'], 'record_refs': r['record_refs'],
        'category': r['category'], 'categories': cats,
        'status': r['status'], 'lost_note': r['lost_note'],
        'years': r['years'], 'address': r['address'],
        'lon': lon, 'lat': lat, 'coordinate_precision': prec, 'coordinate_method': method,
        'description': r['description'], 'claim_ids': r['claim_ids'],
        'evidence_classes': ev,
        'sources': srcs,
        'new_in_batch_100xx': r['new_in_batch_100xx'],
        'image': None,
        'notes': r['notes'],
    })
if cache != used_cache_before or not COORD_CACHE.exists():
    COORD_CACHE.write_text(json.dumps(cache, indent=1, sort_keys=True) + '\n')

groups = []
for c in CATS:
    ids = [x['id'] for x in recs if c in x['categories']]
    groups.append({'category': c, 'count': len(ids), 'record_ids': ids})
stats = {
    'records': len(recs),
    'new_in_batch_100xx': sum(x['new_in_batch_100xx'] for x in recs),
    'with_coordinates': sum(x['lon'] is not None for x in recs),
    'without_coordinates': sum(x['lon'] is None for x in recs),
    'by_status': {s: sum(x['status'] == s for x in recs) for s in sorted({x['status'] for x in recs})},
    'by_precision': {p: sum(x['coordinate_precision'] == p for x in recs) for p in sorted({x['coordinate_precision'] for x in recs})},
}
out = {
    'title': 'Davis Islands Gazetteer: places and businesses, past and present',
    'batch': '100xx', 'generated_by': 'research/tools/gazetteer/build_gazetteer.py', 'generated_on': '2026-12-18',
    'status_values': {'present': 'exists today', 'lost': 'gone (demolished, closed or converted)', 'never_built': 'planned but never completed', 'unknown': 'current existence not established'},
    'coordinate_precision_values': {
        'parcel_centroid': 'centroid of the HCPA parcel; inside the property, not a surveyed point',
        'basin_centroid': 'centre of a water basin',
        'block_approximate': 'approximate, block level',
        'bridge_midpoint': 'middle of the bridge',
        'faa_arp': 'FAA airport reference point',
        'osm_node': 'OpenStreetMap node position',
        'osm_feature_centroid': 'centroid of an OpenStreetMap area',
        'gnis_point': 'USGS GNIS feature point; representative point, not a boundary',
        'none': 'no sourced coordinate'},
    'stats': stats, 'categories': groups, 'records': recs,
}
OUT.mkdir(parents=True, exist_ok=True)
(OUT/'places.json').write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
fc = {'type': 'FeatureCollection', 'name': 'davis_islands_gazetteer',
      'attribution': 'Coordinates from HCPA parcel centroids, USGS GNIS, OpenStreetMap contributors (ODbL) and the project landmark dataset.',
      'features': [{'type': 'Feature', 'id': x['id'], 'geometry': {'type': 'Point', 'coordinates': [x['lon'], x['lat']]},
                    'properties': {k: x[k] for k in ('id', 'name', 'category', 'status', 'record_id', 'coordinate_precision')}} for x in recs if x['lon'] is not None]}
(OUT/'places.geojson').write_text(json.dumps(fc, indent=1, ensure_ascii=False) + '\n')
print(json.dumps(stats, indent=1))
for g in groups: print(g['category'], g['count'])
