"""Assemble the dated land of Davis Islands into one reviewed file: data/geography/land-states.geojson.

Inputs, all read-only:
- research/geography/predevelopment/natural-islands.geojson (Hattie's 1879 and 1921 traces)
- research/geography/plans/young-1927-plan-outline.geojson (the planned layout, index grade)
- data/geography/quads/*.geojson (outlines traced from dated USGS quads by trace_quads.py)
- public/atlas.json (the G01 OpenStreetMap coast of 15 December 2026)

Every feature keeps its sources, the dates it depicts, its positional uncertainty, its evidence class
and how it was made. Four kinds of feature:

- `land`: an outline as one source shows it, for the dates that source depicts.
- `plan`: the 1927 planned outline. A plan, never land.
- `transition`: the dredging, October 1924 to 1928. No outline of the fill in progress is known, so it
  has no geometry: it names the outline to show muted, the plan, and the land being made.
- `inferred`: land shown for 1928 to 1941, when no map is known. It is the 1942 outline where it
  lies within 25 m of the 1927 plan; the rest of the 1942 land is the `zone` below.
- `zone`: land on the 1942 map that the 1927 plan does not have, mostly at the south end where
  airport work from 1934 closed the southeast entrance of Currituck Channel (clm-0049, clm-0088).
- `change`: land gained or lost between two dated outlines, where the difference is wider than the
  two outlines' combined uncertainty. When it happened between the two dates is not known.
- `bridge`: the Davis Islands bridges, with the source of each line.

Nothing is fitted, stretched or moved to agree with another outline. Areas are in EPSG:3087.
"""
import json, math
from pathlib import Path
import shapely
from shapely.geometry import shape, mapping, Polygon, MultiPolygon, LineString, Point
from shapely.ops import unary_union, transform as shp_transform
import pyproj

ROOT = Path(__file__).resolve().parents[2]
RESEARCH = ROOT / 'research'
OUT = ROOT / 'data' / 'geography' / 'land-states.geojson'
to_m = pyproj.Transformer.from_crs('EPSG:4326', 'EPSG:3087', always_xy=True)
to_deg = pyproj.Transformer.from_crs('EPSG:3087', 'EPSG:4326', always_xy=True)
ACRE = 4046.8564224


def metric(g):
    return shp_transform(to_m.transform, g)


def degrees(g):
    return shp_transform(to_deg.transform, g)


def multi(g):
    g = shapely.make_valid(g)
    if isinstance(g, Polygon):
        return MultiPolygon([g])
    if isinstance(g, MultiPolygon):
        return g
    return MultiPolygon([p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)])


def rounded(obj):
    if isinstance(obj, (list, tuple)):
        if obj and isinstance(obj[0], float):
            return [round(obj[0], 6), round(obj[1], 6)]
        return [rounded(o) for o in obj]
    return obj


def feature(props, geom_deg):
    # Snap to a 1e-6 degree grid (about 0.1 m) keeping the outline valid, then write six decimals.
    geom_deg = shapely.set_precision(geom_deg, 1e-6)
    assert geom_deg.is_valid and not geom_deg.is_empty, props['id']
    g = mapping(geom_deg)
    return {'type': 'Feature', 'properties': props, 'geometry': {'type': g['type'], 'coordinates': rounded(g['coordinates'])}}


def acres(g_m):
    return round(g_m.area / ACRE, 1)


def research_land(ids):
    fc = json.loads((RESEARCH / 'geography/predevelopment/natural-islands.geojson').read_text())
    feats = [f for f in fc['features'] if f['properties']['feature_id'] in ids]
    return feats, unary_union([shape(f['geometry']) for f in feats])


def main():
    features = []
    # 1. The natural islands, as research traced them.
    natural = [
        ('land-1879', ['depot-key-1879', 'grassy-island-1879'], 'Natural islands as charted 1874 to 1879', 'Coast Survey chart T-177'),
        ('land-1921', ['depot-key-1921', 'north-island-1921'], 'Natural islands as mapped 1912 to 1921', 'USGS Tampa 1:62,500 quadrangle, 1921'),
    ]
    states = {}
    for sid, ids, title, short in natural:
        feats, geom = research_land(ids)
        p0 = feats[0]['properties']
        g_m = metric(geom)
        states[sid] = (geom, g_m, max(f['properties']['positional_uncertainty_m'] for f in feats))
        features.append(feature({
            'id': sid, 'role': 'land', 'title': title, 'short_source': short, 'stop': int(sid[5:]),
            'depicted_start': p0['depicted_start'], 'depicted_end_exclusive': p0['depicted_end_exclusive'],
            'source_refs': sorted({s for f in feats for s in f['properties']['source_refs']}),
            'research_features': ids,
            'positional_uncertainty_m': states[sid][2],
            'shoreline_definition': p0['shoreline_definition'],
            'evidence_class': p0['evidence_class'], 'geometry_class': 'approximate_shoreline',
            'method': 'Research trace (Hattie the Historian): ' + p0['method'],
            'area_acres': acres(g_m),
            'parts': [{'name': f['properties']['name'], 'area_acres': f['properties']['area_acres']} for f in feats],
        }, geom))

    # 2. The 1927 plan.
    plan_fc = json.loads((RESEARCH / 'geography/plans/young-1927-plan-outline.geojson').read_text())
    pf = plan_fc['features'][0]
    plan = shape(pf['geometry'])
    plan_m = metric(plan)
    pp = pf['properties']
    features.append(feature({
        'id': 'plan-1927', 'role': 'plan', 'title': 'Planned outline on the G. F. Young map, 1927',
        'short_source': 'G. F. Young map, 1927 (planned layout)',
        'depicted_start': pp['depicted_start'], 'depicted_end_exclusive': pp['depicted_end_exclusive'],
        'source_refs': pp['source_refs'], 'research_features': [pp['feature_id']],
        'positional_uncertainty_m': pp['positional_uncertainty_m'],
        'shoreline_definition': 'Planned outer outline; canals under about 20 m wide are not resolved.',
        'evidence_class': pp['evidence_class'], 'geometry_class': 'georeferenced_map',
        'method': 'Research georeference (index grade): ' + pp['method'],
        'area_acres': acres(plan_m), 'claims': ['clm-0109', 'clm-0110'],
        'note': 'A plan is not proof that land was made. Shown as a dashed outline only.',
    }, plan))

    # 3. The dated quads.
    sources = {s['id']: s for s in json.loads((ROOT / 'data/geography/sources.json').read_text())}
    quads = [('land-1942', 'usgs-1944-31680'), ('land-1954', 'usgs-1956-24000'), ('land-1969', 'usgs-1969-24000'),
             ('land-1981', 'usgs-1981-24000'), ('land-1995', 'usgs-1995-24000')]
    for sid, qid in quads:
        f = json.loads((ROOT / 'data/geography/quads' / (qid + '.geojson')).read_text())['features'][0]
        geom = shape(f['geometry'])
        g_m = metric(geom)
        p = f['properties']
        states[sid] = (geom, g_m, p['positional_uncertainty_m'])
        src = sources[qid]
        features.append(feature({
            'id': sid, 'role': 'land', 'title': 'Davis Islands on the ' + src['title'],
            'short_source': src['title'], 'source_url': src['url'], 'source_sha256': src['sha256'],
            'map_date': src['map_date'], 'depicted_start': p['depicted_start'], 'depicted_end_exclusive': p['depicted_end_exclusive'],
            'depicted_basis': p['depicted_basis'], 'source_refs': ['geo-' + qid],
            'positional_uncertainty_m': p['positional_uncertainty_m'], 'positional_uncertainty_note': p['positional_uncertainty_note'],
            'shoreline_definition': p['shoreline_definition'], 'evidence_class': 'verified_primary_fact',
            'geometry_class': 'georeferenced_map', 'method': p['method'], 'area_acres': acres(g_m),
            'basins_filled_as_land': p.get('basins_filled_as_land', []), 'rights': p['rights'],
        }, geom))

    # 4. Today: the G01 coast.
    atlas = json.loads((ROOT / 'public/atlas.json').read_text())
    modern = multi(unary_union([Polygon(r) for r in atlas['land']]))
    modern_m = metric(modern)
    states['land-2026'] = (modern, modern_m, 5)
    features.append(feature({
        'id': 'land-2026', 'role': 'land', 'title': 'Davis Islands today (OpenStreetMap coastline)',
        'short_source': 'OpenStreetMap coastline, extract of 15 December 2026 (G01)',
        'depicted_start': '2026-12-15', 'depicted_end_exclusive': None,
        'source_refs': ['geo-g01'], 'positional_uncertainty_m': 5,
        'positional_uncertainty_note': 'OpenStreetMap coastline traced from recent imagery; not a survey. About 5 m.',
        'shoreline_definition': 'OpenStreetMap natural=coastline (seawall or mean high water as traced).',
        'evidence_class': 'verified_primary_fact', 'geometry_class': 'approximate_shoreline',
        'method': 'The two G01 coastline rings in public/atlas.json, unchanged.', 'area_acres': acres(modern_m),
    }, modern))

    # 5. 1929 to 1941: the 1942 land where it agrees with the 1927 plan, and the rest as a zone.
    l42, l42_m, u42 = states['land-1942']
    # A piece of 1942 land outside the plan is airport-era land when it reaches more than 25 m beyond
    # the plan (the registration tolerance, clm-0109), or when plan land encloses it: the plan's
    # channel entrance, filled by 1942, has almost none of its edge on open water. The thin strips
    # left are the two outlines disagreeing within their uncertainty, and stay with the inferred land.
    zone_pieces = []
    for piece in multi(l42_m.difference(plan_m)).geoms:
        if piece.area < 2000:
            continue
        beyond = piece.difference(plan_m.buffer(25)).area
        open_edge = piece.boundary.intersection(l42_m.boundary.buffer(3)).length / piece.boundary.length
        if beyond >= 2000 or open_edge < 0.25:
            zone_pieces.append((piece, beyond, open_edge))
    zone_m = multi(unary_union([z[0] for z in zone_pieces]))
    inferred_m = multi(l42_m.difference(zone_m).buffer(-0.5).buffer(0.5))
    features.append({'type': 'Feature', 'geometry': None, 'properties': {
        'id': 'dredging-1924', 'role': 'transition', 'title': 'Dredging and filling the islands',
        'depicted_start': '1924-10-06', 'depicted_end_exclusive': '1928',
        'ghost': 'land-1921', 'plan': 'plan-1927', 'making': 'inferred-1928',
        'claims': ['clm-0044', 'clm-9915', 'clm-0107', 'clm-0108', 'clm-9332', 'clm-9314'],
        'evidence_class': 'corroborated_fact', 'geometry_class': 'none',
        'method': 'Dates from the claims. Dredging began 6 October 1924 (clm-0044), proceeded north to south and finished in late 1927 (clm-9915). No outline of a fill stage is known.',
        'note': 'The land being made is drawn hatched with the outline it reached by 1928; the natural islands are drawn muted beneath it.',
    }})
    features.append(feature({
        'id': 'inferred-1928', 'role': 'inferred', 'title': 'Land shown for 1928 to 1941 (inferred)',
        'short_source': 'USGS 1944 map (1942 photographs) where it agrees with the 1927 plan',
        'depicted_start': '1928', 'depicted_end_exclusive': '1942',
        'source_refs': ['geo-usgs-1944-31680', 'src-0023'], 'claims': ['clm-9915', 'clm-0108', 'clm-0109', 'clm-9512', 'clm-9926'],
        'positional_uncertainty_m': 25,
        'shoreline_definition': 'The 1942 mapped shoreline, kept only where it lies within 25 m of the 1927 planned outline.',
        'evidence_class': 'interpretation', 'geometry_class': 'inferred',
        'method': 'The 1942 outline less the airport-era pieces (zone-airport). Thin strips where the 1942 outline and the 1927 plan disagree by less than 25 m, the plan registration tolerance (clm-0109), are kept. No map of 1929 to 1941 is known.',
        'area_acres': acres(inferred_m),
        'note': 'Why from 1928: dredging was still under way at the south end in June 1927 (clm-0108) and finished in late 1927 (clm-9915); Davis Islands, Inc. completed the improvements by mid 1928 (clm-9926); the golf course with its Grand Canal crossing opened 31 December 1928 (clm-9512).',
    }, degrees(inferred_m)))
    features.append(feature({
        'id': 'zone-airport', 'role': 'zone', 'title': 'Land on the 1942 map that the 1927 plan does not show',
        'short_source': 'USGS 1944 map (1942 photographs) compared with the 1927 plan',
        'depicted_start': '1934-06', 'depicted_end_exclusive': '1942',
        'source_refs': ['geo-usgs-1944-31680', 'src-0023'], 'claims': ['clm-0049', 'clm-0088'],
        'positional_uncertainty_m': 25,
        'evidence_class': 'interpretation', 'geometry_class': 'inferred',
        'method': 'Pieces of the 1942 outline outside the 1927 plan, 2,000 m2 or more, that reach more than 25 m beyond the plan or are enclosed by plan land (under a quarter of their edge on open water).',
        'area_acres': acres(zone_m),
        'note': 'Most of it is at the south end, where airport work from June 1934 closed the southeast entrance of Currituck Channel (clm-0049, clm-0088). When each piece was made between 1928 and 1942 is not known.',
        'pieces': [{'centre': [round(c, 5) for c in degrees(z[0]).centroid.coords[0]], 'area_acres': acres(z[0]),
                    'beyond_plan_m2': round(z[1]), 'open_water_edge': round(z[2], 2),
                    'name': 'Seaplane Basin arm and airport shore' if z[2] >= 0.25 else 'Southeast entrance of the channel in the 1927 plan, filled'}
                   for z in zone_pieces],
    }, degrees(zone_m)))

    # 6. Change between successive dated outlines, beyond their combined uncertainty.
    # Made land since 1921 is `made_acres` on each outline; it is not drawn as a change.
    pairs = [('land-1942', 'land-1954'), ('land-1954', 'land-1969'),
             ('land-1969', 'land-1981'), ('land-1981', 'land-1995'), ('land-1995', 'land-2026')]
    for a, b in pairs:
        _, am, ua = states[a]
        _, bm, ub = states[b]
        u = max(ua, ub)
        pieces = {}
        for kind, (x, y) in {'gained': (bm, am), 'lost': (am, bm)}.items():
            raw = multi(x.difference(y))
            core = multi(x.difference(y.buffer(u)).buffer(-2).buffer(2))
            core = [p for p in core.geoms if p.area >= 1500]
            keep = [p for p in raw.geoms if any(p.intersects(c) for c in core)]
            pieces[kind] = multi(unary_union(keep)) if keep else MultiPolygon([])
        for kind, g in pieces.items():
            if g.is_empty:
                continue
            features.append(feature({
                'id': f'change-{a[5:]}-{b[5:]}-{kind}', 'role': 'change', 'kind': kind, 'from': a, 'to': b,
                'title': ('Land made' if kind == 'gained' else 'Land removed or turned to water') + f' between the {a[5:]} and {b[5:]} outlines',
                'evidence_class': 'interpretation', 'geometry_class': 'inferred',
                'positional_uncertainty_m': u,
                'method': f'Difference of the two outlines; a piece is kept only where some of it lies more than {u} m (the larger uncertainty) beyond the other outline and covers 1,500 m2 or more.',
                'area_acres': acres(g),
                'pieces': [{'centre': [round(c, 5) for c in degrees(p).centroid.coords[0]], 'area_acres': acres(p)} for p in g.geoms],
                'note': 'When this happened between the two dates is not known.',
            }, degrees(g)))

    # 7. The bridges.
    roads = json.loads((RESEARCH / 'datasets/timeline/geometry/roads-2026-wgs84.geojson').read_text())
    spans = []
    for f in roads['features']:
        if f['properties'].get('name') in ('Davis Is Bridge-Off Ramp', 'Davis Is-Davis Blvd Ramp'):
            spans.append(LineString(f['geometry']['coordinates']))
    bridge_1928 = LineString([(-82.46200, 27.93840), (-82.46031, 27.93703)])
    bridges = [
        ({'id': 'bridge-1924', 'role': 'bridge', 'title': 'Temporary wooden bridge from De Leon Street',
          'start': '1924-11-08', 'end_exclusive': '1928-05-16', 'start_precision': 'day', 'end_precision': 'day',
          'claims': ['clm-0050', 'clm-9922', 'clm-9514'], 'evidence_class': 'corroborated_fact', 'geometry_class': 'location_marker',
          'positional_uncertainty_m': 60,
          'method': 'Line from the foot of De Leon Street on Bayshore Boulevard to the north tip of the islands. The sources name the street; the alignment is not mapped.'},
         LineString([(-82.46245, 27.93860), (-82.46060, 27.93712)])),
        ({'id': 'bridge-1928', 'role': 'bridge', 'title': 'Davis Islands Bridge (concrete, dedicated 16 May 1928)',
          'start': '1928-05-16', 'end_exclusive': '1966', 'start_precision': 'day', 'end_precision': 'year',
          'claims': ['clm-0086', 'clm-9514', 'clm-9922'], 'date_note': 'One secondary essay gives 1929 for the dedication (noted in clm-9514); the 1928 date is kept.', 'evidence_class': 'corroborated_fact', 'geometry_class': 'georeferenced_map',
          'positional_uncertainty_m': 20, 'source_refs': ['geo-usgs-1944-31680'],
          'method': 'Centre line read from the 1944 USGS map (1942 photographs) between the Bayshore junction and the island shore.'},
         bridge_1928),
        ({'id': 'bridge-1966', 'role': 'bridge', 'title': 'Davis Islands Bridges (twin spans, 1966)',
          'start': '1966', 'end_exclusive': None, 'start_precision': 'year', 'end_precision': None,
          'claims': ['clm-9514'], 'evidence_class': 'corroborated_fact', 'geometry_class': 'modern_centreline',
          'positional_uncertainty_m': 3, 'source_refs': ['research/datasets/timeline/geometry/roads-2026-wgs84.geojson'],
          'method': 'The two bridge ramp centre lines of the research roads file (street centre lines, likely City of Tampa; research has the origin to confirm).'},
         unary_union(spans)),
    ]
    for props, line in bridges:
        features.append(feature(props, line))

    natural_m = states['land-1921'][1]
    for f in features:
        p = f['properties']
        if p['role'] in ('land', 'inferred') and p['id'] not in ('land-1879', 'land-1921'):
            g_m = metric(shape(f['geometry']))
            p['made_acres'] = acres(g_m.difference(natural_m))
            p['natural_acres'] = acres(g_m.intersection(natural_m))
    fc = {'type': 'FeatureCollection', 'name': 'davis-islands-land-states',
          'generated_by': 'scripts/geography/build_states.py', 'crs_note': 'WGS84 longitude, latitude; areas in EPSG:3087',
          'features': features}
    OUT.write_text(json.dumps(fc, separators=(',', ':')) + '\n')
    for f in features:
        p = f['properties']
        print(p['id'], p['role'], p.get('area_acres', ''), len(p.get('pieces', [])) or '')


if __name__ == '__main__':
    main()
