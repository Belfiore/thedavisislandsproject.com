"""Build the data files the 2026 scene reads, from the layers cached in .local/scene.

  python scripts/scene/build.py street      data/scene/street-2026.json
  python scripts/scene/build.py buildings   data/scene/buildings-2026.json
  python scripts/scene/build.py island      data/scene/island-2026.json, the island outside the Village blocks
  python scripts/scene/build.py tagged      docs/island-tagged-heights.md, the mapped heights that were wrong

Run scripts/scene/fetch.py first, and scripts/scene/lidar.py before `buildings` and `island`.
Every record keeps its source, the date of that source and a confidence: measured, estimated
or interpreted. Present day only. Nothing here is used for an earlier year.
"""
import json
import sys
import time
from pathlib import Path

CACHE = Path('.local/scene')
OUT = Path('data/scene')
FOOT = 0.3048


def cached(name):
    path = CACHE / name
    if not path.exists():
        raise SystemExit(f'{path} is missing. Run scripts/scene/fetch.py first.')
    return json.loads(path.read_text())


def day(ms):
    return time.strftime('%Y-%m-%d', time.gmtime(ms / 1000)) if ms else None


def point(p):
    return [round(p[0], 7), round(p[1], 7)]


def write(name, data):
    """One record per line, so a change to one building or space is one line in a diff."""
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for key, value in data.items():
        if isinstance(value, list):
            body = ',\n'.join('  ' + json.dumps(v, ensure_ascii=False, separators=(', ', ': ')) for v in value)
            rows.append(f' {json.dumps(key)}: [\n{body}\n ]')
        else:
            rows.append(f' {json.dumps(key)}: ' + json.dumps(value, indent=1, ensure_ascii=False).replace('\n', '\n '))
    (OUT / name).write_text('{\n' + ',\n'.join(rows) + '\n}\n')


def street():
    parking = cached('city-parking.geojson')
    walks = cached('city-sidewalks.geojson')
    spaces = [
        {
            'id': f"prk-{f['properties']['OBJECTID']}",
            'at': point(f['geometry']['coordinates']),
            'type': 'disabled' if f['properties']['SPACETYPE'] == 'Disabled' else 'open',
            'source': 'city-parking',
            'date': day(f['properties']['LASTUPDATE']),
            'confidence': 'measured',
        }
        for f in parking['features']
    ]
    lines = []
    for f in walks['features']:
        g = f['geometry']
        if f['properties'].get('STATUS') not in (None, 'Existing'):
            continue
        for i, line in enumerate([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
            lines.append(
                {
                    'id': f"swk-{f['properties']['OBJECTID']}" + (f'-{i}' if i else ''),
                    'line': [point(p) for p in line],
                    # The City records a nominal width in feet. It is not a survey of the paved area.
                    'width': round((f['properties']['WIDTH'] or 0) * FOOT, 2) or None,
                    'surface': f['properties']['SURFTYPE'],
                    'source': 'city-sidewalks',
                    'date': day(f['properties']['LASTUPDATE']),
                    'confidence': 'estimated',
                }
            )
    data = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'Positions are GeoJSON WGS84 [longitude, latitude]. Lengths are metres.',
        'sources': {
            'city-parking': {
                'title': 'City of Tampa GIS, On Street Parking (one point per marked space)',
                'url': parking['fetched']['layer'],
                'fetched': parking['fetched']['on'],
                'rights': 'Public record.',
                'research': 'src-6205',
            },
            'city-sidewalks': {
                'title': 'City of Tampa GIS, Sidewalks',
                'url': walks['fetched']['layer'],
                'fetched': walks['fetched']['on'],
                'rights': 'Public record.',
                'research': 'src-6204',
            },
        },
        'parking': sorted(spaces, key=lambda s: s['id']),
        'sidewalks': sorted(lines, key=lambda s: s['id']),
    }
    # A cross-section measured from lidar is added by scripts/scene/lidar.py when it has run.
    section = CACHE / 'street-section.json'
    if section.exists():
        measured = json.loads(section.read_text())
        data['sources']['usgs-lidar-2025'] = measured['source']
        data['section'] = measured['section']
        if measured.get('paint'):
            data['paint'] = measured['paint']
    write('street-2026.json', data)
    print(len(spaces), 'parking spaces,', len(lines), 'sidewalk lines', '· section' if section.exists() else '· no lidar section yet')


STOREY = 3.2
# The mapped forms of the Roy Jenkins Pool landmark (src/atlas/pool.ts).
POOL = (775139314, 775139316, 775139317)
CITY_USE = {'1': 'general', '2': 'government', '6': 'commercial', '8': 'recreation'}


def table(path):
    import csv

    with open(path, newline='') as f:
        return list(csv.DictReader(f))


def closed(ring):
    ring = [point(p) for p in ring]
    return ring if ring[0] == ring[-1] else ring + ring[:1]


def storeys_of(roll):
    """The storey count the County roll supports for one outline, or 0 where it supports none.
    The Village rows hold the roll's figure for a parcel with a building on it. The island rows
    also hold the outline's rank by area on its parcel: the roll's storeys are a total for the
    parcel, so they are shared among as many of the largest outlines as the roll counts buildings,
    and a smaller outline (a garage, a shed) gets none."""
    if not roll.get('buildings') or not roll.get('storeys'):
        return 0
    if 'rank' not in roll:
        return int(roll['storeys'])
    if roll['rank'] is None or roll['rank'] > roll['buildings']:
        return 0
    return max(1, round(roll['storeys'] / roll['buildings']))


def measured_into(record, m, outline, flags, parcels, removed, h=None):
    """Adds what the lidar measured of one outline to its record: height, storeys, roof form and
    the outline checks. `h` is the research row for a Village building. Where no roof stands in
    the lidar the County roll's storey count stands in, marked as an estimate; where the roll
    lists no building either, the outline is listed in `removed` and False is returned."""
    key = record['id']
    standing = m.get('status') == 'measured'
    if h and h['roof_p50_m']:
        # The Village heights are the research figures, not this script's own.
        record['height'] = {
            'value': float(h['roof_p50_m']),
            'eave': float(h['roof_p10_m']),
            'top': float(h['roof_p98_m']),
            'ground': float(h['ground_navd88_m']),
            'method': 'lidar-median',
            'source': 'research-village-lidar',
            'date': '2025',
            'confidence': 'measured',
            'points': int(h['roof_points']),
        }
        record['storeys'] = {'value': int(h['storey_estimate']), 'source': 'research-village-lidar', 'confidence': 'estimated'}
    elif standing:
        last = m['method'] != 'building-class returns'
        record['height'] = {
            'value': m['p50'],
            'eave': m['eave'],
            'top': m['p98'],
            'ground': m['ground'],
            'method': 'lidar-median',
            'source': 'usgs-lidar-2025',
            'date': '2025',
            'confidence': 'measured',
            'points': m['points'],
        }
        if last:
            record['height']['returns'] = 'last returns'
            flags.append('Height from last returns: the lidar does not class this roof as a building.')
        walls_top = m['eave'] if m['type'] in ('hip', 'gable', 'shed') else m.get('deck', m['p50'])
        record['storeys'] = {'value': max(1, round(walls_top / STOREY)), 'source': 'usgs-lidar-2025', 'confidence': 'estimated', 'basis': f'Wall height at {STOREY} m a storey.'}
    else:
        roll = parcels['buildings'].get(key) or {}
        floors = storeys_of(roll)
        if m.get('status') == 'lidar tile not fetched':
            # Nothing has been read of this ground yet, which is not the same as bare ground: the
            # outline is the evidence that a building stands here.
            if floors:
                flags.append('Not yet measured: the 2025 lidar survey of this part of the island has not been read yet. Drawn at the County roll\'s storey count.')
            else:
                record['height'] = {'value': STOREY, 'eave': STOREY, 'top': STOREY, 'ground': None, 'method': 'assumed', 'source': outline['source'], 'date': outline['date'], 'confidence': 'interpreted'}
                record['storeys'] = {'value': 1, 'source': None, 'confidence': 'interpreted', 'basis': 'One storey assumed.'}
                flags.append('Not yet measured: the 2025 lidar survey of this part of the island has not been read yet, and the County roll gives no storey count for this building. Plain massing, one storey assumed.')
        elif not floors or ('rank' in roll and roll['buildings'] > 1):
            # With no roof in the lidar, only a roll that lists one building on the parcel says
            # that this one stands. A count of several cannot say which of them is left.
            reason = 'No roof stands inside this outline in the 2025 lidar'
            if 'rank' not in roll:
                reason += ', and the County roll lists no building on the parcel.' if key in parcels['buildings'] else '.'
            elif not roll.get('buildings'):
                reason += ', and the County roll lists no building on the parcel.'
            elif floors:
                reason += f", and the County roll counts {roll['buildings']:g} buildings on the parcel without saying which stand."
            else:
                reason += ', and it is not among the buildings the County roll counts on the parcel.'
            removed.append({'id': key, 'source': outline['source'], 'ref': outline['ref'], 'area': m['area'], 'reason': reason})
            return False
        else:
            if 'rank' not in roll:
                flags.append('No roof returns in the 2025 lidar. The County roll lists one building here, so it is drawn at its storey count; it may have been cleared.')
            elif (roll.get('built') or 0) >= 2024:
                # The lidar was flown in January 2025: a building the roll dates to 2024 or later was unfinished or not begun.
                flags.append(f"No roof returns in the 2025 lidar. The County roll dates the building here to {roll['built']}, about when the lidar was flown or later, so it is drawn at the roll's storey count.")
            else:
                flags.append('No roof returns in the 2025 lidar. The County roll lists a building here, so it is drawn at its storey count; it may have been cleared.')
        if floors:
            record['height'] = {'value': round(floors * STOREY, 1), 'eave': round(floors * STOREY, 1), 'top': round(floors * STOREY, 1), 'ground': m.get('ground'), 'method': 'storeys-estimate', 'source': 'hcpa-parcels', 'date': parcels['on'], 'confidence': 'estimated'}
            record['storeys'] = {'value': floors, 'source': 'hcpa-parcels', 'confidence': 'estimated'}
            if (roll.get('buildings') or 0) > 1 and 'rank' in roll:
                record['storeys']['basis'] = f"The roll counts {roll['storeys']:g} storeys in {roll['buildings']:g} buildings on this parcel: the average."
                flags.append(f"The County roll counts {roll['storeys']:g} storeys in {roll['buildings']:g} buildings on this parcel. Each is drawn at the average.")
    if standing:
        record['roof'] = {'type': m['type'], 'confidence': m['confidence'], 'source': 'usgs-lidar-2025', 'date': '2025'}
        for name in ('deck', 'lip', 'pitched', 'slope', 'ends'):
            if m.get(name) is not None:
                record['roof'][name] = m[name]
        if m.get('note'):
            record['roof']['note'] = m['note']
        if h and h.get('roof_form_interpretation'):
            record['roof']['research'] = h['roof_form_interpretation']
        if m['confidence'] == 'low' or m['type'] == 'unknown':
            flags.append('Roof form unclear in the lidar.')
        check = {k: m[k] for k in ('cover', 'off', 'shift', 'eaves') if m.get(k) is not None}
        if check:
            record['check'] = check
        if (m.get('off') or 0) > 1:
            flags.append(f"Outline lies {m['off']} m from the roof edges in the lidar.")
        if m.get('cover') is not None and m['cover'] < 0.6 and not last_returns(m):
            flags.append('Under tree cover: fewer than six tenths of the outline shows roof returns.')
        if m.get('units'):
            record['roof']['units'] = m['units']
    else:
        record['roof'] = {'type': 'unknown', 'confidence': 'low', 'source': None, 'date': None}
    return True


def buildings():
    """One record per building in the scene: outline, height, roof, storeys, where each came
    from and how sure it is. Outlines: the research Village file, then the City layer, then
    OpenStreetMap and the lidar itself only where neither has a building, flagged."""
    import lidar as L  # needs numpy: run with the same environment as scripts/scene/lidar.py

    research = cached_path('research/datasets/architecture/village-footprints-city-2026.geojson')
    city = cached('city-footprints.geojson')
    measured = cached('lidar-heights.json')
    parcels = json.loads((CACHE / 'hcpa-storeys.json').read_text()) if (CACHE / 'hcpa-storeys.json').exists() else {'buildings': {}}
    atlas = {b['id']: b for b in json.loads(Path('public/atlas.json').read_text())['buildings']}
    heights = {r['building_ref']: r for r in table('research/datasets/architecture/village-lidar-heights.csv') if r['lidar_epoch'] == '2025'}
    # The research catalog's commercial units, joined to their building.
    units = {}
    for path in ('research/catalog/commercial-units.json', 'research/architecture/catalog/commercial-units.json'):
        rows = cached_path(path)
        for r in rows if isinstance(rows, list) else rows.get('commercial_units', []):
            units.setdefault(r['building_ref'], []).append(r['id'])
    walls = {}
    for r in table('research/datasets/streetscape/village-adjacency.csv'):
        a, b = r['pair'].split('|')
        for one, other in ((a, b), (b, a)):
            walls.setdefault(one, []).append(
                {
                    'with': other,
                    'status': r['status'],
                    'research': r['adj_id'],
                    'city_gap': float(r['city_footprint_gap_m']) if r['city_footprint_gap_m'] else None,
                    # The City outline is kept as drawn. A wall the scene closes on the lot line is its
                    # reading of the survey, so it is marked interpreted.
                    'closed': r['status'] == 'touching',
                    'confidence': 'interpreted' if r['status'] == 'touching' else None,
                }
            )
    village = {f['properties']['building_ref']: f for f in research['features']}
    by_city = {f['properties']['OBJECTID']: f for f in city['features']}
    out, removed = [], []
    import numpy as np

    street_ring = lambda ring: np.column_stack(L.street(*L.scene(np.array(ring)[:, 0], np.array(ring)[:, 1])))
    rings = {f['properties']['building_ref']: street_ring(f['geometry']['coordinates'][0][:-1]) for f in research['features']}
    for m in measured['buildings'].values():
        if m.get('city') and m['area'] >= 4 and m['id'] not in rings:
            rings[m['id']] = street_ring(by_city[m['city']]['geometry']['coordinates'][0][:-1])
    mapped = {b['id']: b for b in json.loads(Path('public/atlas.json').read_text())['buildings']}
    pool = [street_ring(mapped[way]['p']) for way in POOL if way in mapped]
    # A roof traced from the lidar that wraps round or leans on a known building is part of that
    # building, missed by its outline. It is noted on the building and not drawn as one of its own.
    attached = {}
    for key, m in measured['buildings'].items():
        if not m.get('traced'):
            continue
        trace = street_ring(m['traced'][:-1])
        mid = trace.mean(axis=0, keepdims=True)
        host = next((k for k, ring in rings.items() if L.within(mid, ring)[0]), None)
        if host is None:
            host = next((k for k in village if float(L.edge_distance(trace, rings[k]).min()) < 2.0), None)
        if host:
            attached.setdefault(host, []).append(m['area'])
            m['attached'] = host
    for key, m in measured['buildings'].items():
        if m['area'] < 4 or m.get('attached'):
            continue
        flags = []
        for extra in attached.get(key, []):
            flags.append(f'The lidar shows about {round(extra)} square metres of roof beyond this outline.')
        if key in village:
            f = village[key]
            p = f['properties']
            outline = {'ring': closed(f['geometry']['coordinates'][0]), 'area': p['area_m2'], 'source': 'research-village-footprints', 'ref': f"city:{p['city_objectid']}", 'date': p['city_lastupdate'], 'confidence': 'estimated'}
            holes = f['geometry']['coordinates'][1:]
            use = 'commercial'
        elif m.get('city'):
            f = by_city[m['city']]
            outline = {'ring': closed(f['geometry']['coordinates'][0]), 'area': m['area'], 'source': 'city-footprints', 'ref': f"city:{m['city']}", 'date': day(f['properties']['LASTUPDATE']), 'confidence': 'estimated'}
            holes = f['geometry']['coordinates'][1:]
            use = CITY_USE.get(f['properties']['FEATURECODE'], 'general')
        elif m.get('osm'):
            outline = {'ring': closed(atlas[m['osm']]['p']), 'area': m['area'], 'source': 'osm', 'ref': f"way:{m['osm']}", 'date': measured.get('osm_date'), 'confidence': 'estimated'}
            holes, use = [], 'general'
            flags.append('Outline from OpenStreetMap: the City layer has no building here.')
        else:
            outline = {'ring': closed(m['traced']), 'area': m['area'], 'source': 'usgs-lidar-2025', 'ref': None, 'date': '2025', 'confidence': 'interpreted'}
            holes, use = [], 'general'
            flags.append('Outline traced from lidar roof returns: no outline layer has this building.')
        if holes:
            outline['holes'] = [closed(h) for h in holes]
        record = {'id': key, 'village': key in village, 'use': use, 'footprint': outline}
        if key in village:
            record['research'] = {'building': key, 'units': sorted(units.get(key, []))}
            record['address'] = village[key]['properties']['site_address']
        if m.get('osm') and not key.startswith('osm-'):
            record['osm'] = m['osm']
        if not measured_into(record, m, outline, flags, parcels, removed, heights.get(key)):
            continue
        if key in walls:
            record['walls'] = sorted(walls[key], key=lambda w: w['with'])
        s, d = centre(L, outline['ring'])
        record['lod'] = 0 if key in village else 1 if abs(d) <= 100 and -60 <= s <= L.LENGTH + 60 else 2
        record['source'] = outline['source']
        record['date'] = outline['date']
        record['confidence'] = 'measured' if record['height']['confidence'] == 'measured' and outline['source'] in ('research-village-footprints', 'city-footprints') and (m.get('off') or 0) <= 1 and 'returns' not in record['height'] else 'interpreted' if outline['confidence'] == 'interpreted' else 'estimated'
        # The pool keeps its own landmark model in the app, drawn from these mapped forms
        # (src/atlas/pool.ts). A building that stands on one of them is kept in the data and
        # left to that model, so it is not drawn twice.
        mine = street_ring(outline['ring'][:-1])
        if any(L.within(mine, form).any() or L.within(form, mine).any() for form in pool):
            record['landmark'] = 'roy-jenkins-pool'
        if flags:
            record['flags'] = flags
        out.append(record)
    order = {'research-village-footprints': 0, 'city-footprints': 1, 'osm': 2, 'usgs-lidar-2025': 3}
    out.sort(key=lambda b: (order[b['source']], b['id']))
    gaps = [{'at': g['at'], 'area': g['area']} for g in measured.get('missing', [])]
    corners = [list(map(lambda v: round(v, 7), L.lonlat_of(*L.unstreet(s, d)))) for s, d in ((L.SCOPE['s'][0], L.SCOPE['d'][0]), (L.SCOPE['s'][0], L.SCOPE['d'][1]), (L.SCOPE['s'][1], L.SCOPE['d'][1]), (L.SCOPE['s'][1], L.SCOPE['d'][0]))]
    counts = {}
    for b in out:
        key = b['source'] + ' / ' + b['height']['method'] + (' (last returns)' if 'returns' in b['height'] else '')
        counts[key] = counts.get(key, 0) + 1
    data = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'Present day only: never shown for an earlier year (research ADR-3202). Positions are GeoJSON WGS84 [longitude, latitude]. Lengths are metres; heights are above the ground beside the building. `footprint` is the outline as its source drew it: walls the scene closes between neighbours are listed under `walls` and are interpreted. `confidence` is measured, estimated or interpreted; a roof form has its own high, medium or low.',
        'scope': {'about': 'East Davis Boulevard, the 200 and 300 blocks, and one block beyond on every side: Bosphorous to Chippewa, Como to Channel.', 'corners': corners},
        'sources': {
            'research-village-footprints': {'title': 'Village outlines, research/datasets/architecture/village-footprints-city-2026.geojson (City of Tampa outlines joined to research buildings)', 'research': 'src-3201', 'rights': 'City of Tampa public GIS data.'},
            'research-village-lidar': {'title': 'Village roof heights, research/datasets/architecture/village-lidar-heights.csv (2025 lidar)', 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.'},
            'city-footprints': {'title': 'City of Tampa GIS, building footprints', 'url': city['fetched']['layer'], 'fetched': city['fetched'].get('on'), 'research': 'src-3201', 'rights': 'City of Tampa public GIS data.'},
            'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025), tiles 471502_W and 471503_W', 'url': measured['source'], 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.', 'method': 'Ground: median of ground returns 2 to 20 m outside the outline. Roof: building-class returns inside it, 0.75 m in from the edge. Height: median roof return above ground. Roof form: the slope of 1.5 m squares of roof. Returns are moved 0.66 m from NAD83(2011) to the WGS84 of the outlines.'},
            'osm': {'title': 'OpenStreetMap, building outlines (gaps only)', 'url': 'https://www.openstreetmap.org', 'rights': 'Open Database Licence 1.0, © OpenStreetMap contributors.'},
            'hcpa-parcels': {'title': 'Hillsborough County Property Appraiser parcels: storey count and year built only', 'url': parcels.get('layer'), 'fetched': parcels.get('on'), 'research': 'src-3216', 'rights': 'Public record. No owner, address or folio is kept.'},
        },
        'counts': dict(sorted(counts.items())),
        'buildings': out,
        'removed': sorted(removed, key=lambda r: r['id']),
        'gaps': gaps,
    }
    write('buildings-2026.json', data)
    print(len(out), 'buildings ·', counts)
    print(len(removed), 'outlines left out ·', len(gaps), 'roofs with no outline (30 to 60 square metres)')
    low = [b['id'] for b in out if b.get('flags')]
    print(len(low), 'flagged')
    canopy(L)


def island():
    """One record per building on Davis Islands outside the Village blocks, made the same way as
    the Village's: the City outline, or OpenStreetMap's where the City has no building, with the
    lidar height, roof form and outline checks."""
    import lidar as L  # needs numpy: run with the same environment as scripts/scene/lidar.py

    city = cached('city-footprints-island.geojson')
    measured = cached('island-heights.json')
    parcels = json.loads((CACHE / 'hcpa-storeys-island.json').read_text()) if (CACHE / 'hcpa-storeys-island.json').exists() else {'buildings': {}}
    atlas = {b['id']: b for b in json.loads(Path('public/atlas.json').read_text())['buildings']}
    by_city = {f['properties']['OBJECTID']: f for f in city['features']}
    out, removed, waiting = [], [], []
    for key, m in measured['buildings'].items():
        if m['area'] < 4:
            continue
        flags = []
        if m.get('city'):
            f = by_city[m['city']]
            rings = L.city_parts(f)[int(key.split('-')[2]) - 1 if key.count('-') == 2 else 0]
            outline = {'ring': closed(rings[0]), 'area': m['area'], 'source': 'city-footprints', 'ref': f"city:{m['city']}", 'date': day(f['properties']['LASTUPDATE']), 'confidence': 'estimated'}
            holes = rings[1:]
            use = CITY_USE.get(f['properties']['FEATURECODE'], 'general')
        else:
            outline = {'ring': closed(atlas[m['osm']]['p']), 'area': m['area'], 'source': 'osm', 'ref': f"way:{m['osm']}", 'date': measured.get('osm_date'), 'confidence': 'estimated'}
            holes, use = [], 'general'
            flags.append('Outline from OpenStreetMap: the City layer has no building here.')
        if holes:
            outline['holes'] = [closed(h) for h in holes]
        if m.get('beyond'):
            flags.append(f"The lidar shows about {m['beyond']} square metres of roof beyond this outline.")
        record = {'id': key, 'village': False, 'use': use, 'footprint': outline}
        # The mapped OpenStreetMap block this building takes the place of, when there is one.
        if m.get('mapped'):
            record['mapped'] = m['mapped']['way']
        if m.get('status') not in ('measured', 'no roof in the lidar', 'lidar tile not fetched'):
            # The lidar could not be read here at all, which is not the same as showing bare ground.
            removed.append({'id': key, 'source': outline['source'], 'ref': outline['ref'], 'area': m['area'], 'reason': f"Not measured: {m.get('status')}. Nothing is drawn until it can be."})
            continue
        if m.get('status') == 'no roof in the lidar' and outline['source'] == 'osm':
            # Neither the City nor the lidar has a building here. Where the roll lists one, it is
            # a new one, and this outline is of the building that stood before it.
            roll = parcels['buildings'].get(key) or {}
            reason = 'No roof stands inside this outline in the 2025 lidar, and the City layer has no building here.'
            if storeys_of(roll):
                reason += f" The County roll lists a building{' of ' + str(roll['built']) if roll.get('built') else ''} on the parcel, but no layer has its outline yet."
            removed.append({'id': key, 'source': outline['source'], 'ref': outline['ref'], 'area': m['area'], 'reason': reason})
            continue
        if not measured_into(record, m, outline, flags, parcels, removed):
            continue
        if m.get('status') == 'lidar tile not fetched':
            waiting.append(key)
        record['lod'] = 3
        record['source'] = outline['source']
        record['date'] = outline['date']
        if record['height']['confidence'] == 'interpreted':
            record['confidence'] = 'interpreted'
        else:
            record['confidence'] = 'measured' if record['height']['confidence'] == 'measured' and outline['source'] == 'city-footprints' and (m.get('off') or 0) <= 1 and 'returns' not in record['height'] else 'estimated'
        if flags:
            record['flags'] = flags
        out.append(record)
    order = {'city-footprints': 1, 'osm': 2}
    out.sort(key=lambda b: (order[b['source']], b['id']))
    gaps = [{'at': g['at'], 'area': g['area']} for g in measured.get('missing', [])]
    counts = {}
    for b in out:
        key = b['source'] + ' / ' + b['height']['method'] + (' (last returns)' if 'returns' in b['height'] else '')
        counts[key] = counts.get(key, 0) + 1
    tiles = ', '.join(sorted(t.split('LID2025_')[1].split('.')[0] for t in measured['tiles']))
    # What became of every mapped OpenStreetMap block the island map used to draw: the height it
    # was drawn at, where that height came from, and the building that now stands in its place.
    held = {b['id'] for b in cached_path('data/scene/buildings-2026.json')['buildings']}
    drawn = {b['id'] for b in out} | held
    gone = {r['id']: r for r in removed}
    takes = {}
    for b in sorted(out, key=lambda b: -b['footprint']['area']):
        if 'mapped' in b:
            takes.setdefault(b['mapped'], b['id'])
    blocks = []
    for way, join in measured['ways'].items():
        w = atlas[int(way)]
        if w['height'] and w['height'] > 0:
            was, basis = w['height'], 'height tag'
        elif w['levels']:
            was, basis = w['levels'] * 3.3, 'level count'
        else:
            was, basis = 5, 'default'
        block = {'way': int(way), 'at': [round(join['s']), round(join['d'])], 'was': round(was, 1), 'from': basis, 'now': None}
        inside = join.get('in') if join.get('share', 0) >= 1 / 3 else None
        if int(way) in takes:
            block['now'] = takes[int(way)]
        elif inside in drawn:
            # It lies on a larger outline that takes the place of another mapped block as well.
            block['now'] = inside
        elif inside in gone or f'osm-{way}' in gone:
            block['why'] = gone.get(inside, gone.get(f'osm-{way}'))['reason']
        elif inside:
            block['why'] = 'The outline here is under 4 square metres: not a building.'
        else:
            block['why'] = 'No City outline stands here, and the block is too small to be taken as a building from OpenStreetMap alone.'
        blocks.append(block)
    blocks.sort(key=lambda b: (b['at'][0], b['at'][1], b['way']))
    data = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'Present day only: never shown for an earlier year (research ADR-3202). The buildings of Davis Islands outside the Village blocks, which are in buildings-2026.json. Positions are GeoJSON WGS84 [longitude, latitude]. Lengths are metres; heights are above the ground beside the building. `footprint` is the outline as its source drew it. `mapped` is the OpenStreetMap way the building takes the place of on the island map. `confidence` is measured, estimated or interpreted; a roof form has its own high, medium or low.',
        'scope': {'about': 'Davis Islands outside the Village blocks: every City of Tampa building outline on the island, and OpenStreetMap outlines where the City has none.'},
        'sources': {
            'city-footprints': {'title': 'City of Tampa GIS, building footprints', 'url': city['fetched']['layer'], 'fetched': city['fetched'].get('on'), 'research': 'src-3201', 'rights': 'City of Tampa public GIS data.'},
            'usgs-lidar-2025': {'title': f'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025), tiles {tiles}', 'url': measured['source'], 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.', 'method': 'Ground: median of ground returns 2 to 20 m outside the outline. Roof: building-class returns inside it, 0.75 m in from the edge. Height: median roof return above ground. Roof form: the slope of 1.5 m squares of roof. Returns are moved 0.66 m from NAD83(2011) to the WGS84 of the outlines.'},
            'osm': {'title': 'OpenStreetMap, building outlines (gaps only)', 'url': 'https://www.openstreetmap.org', 'rights': 'Open Database Licence 1.0, © OpenStreetMap contributors.'},
            'hcpa-parcels': {'title': 'Hillsborough County Property Appraiser parcels: storey count and year built only', 'url': parcels.get('layer'), 'fetched': parcels.get('on'), 'research': 'src-3216', 'rights': 'Public record. No owner, address or folio is kept.', 'method': 'A parcel\'s storeys divided by its count of buildings, times 3.2 m, for as many of the largest outlines on it as the roll counts buildings.'},
        },
        'counts': dict(sorted(counts.items())),
        'buildings': out,
        'removed': sorted(removed, key=lambda r: r['id']),
        'gaps': gaps,
        # Buildings on a lidar tile that has not been fetched: drawn at an estimate until it has.
        'waiting': sorted(waiting),
        # The mapped blocks that gave way. `at` is station and offset in metres on the East Davis line.
        'blocks': blocks,
    }
    write('island-2026.json', data)
    print(len(out), 'buildings ·', counts)
    print(len(removed), 'outlines left out ·', len(gaps), 'roofs with no outline ·', len(waiting), 'drawn at an estimate until their lidar tile is fetched')
    print(sum(1 for b in out if b.get('flags')), 'flagged')


def tagged():
    """The list for the record: every mapped block on the island outside the Village blocks whose
    drawn height was more than 2 m from what the lidar measured, and those with nothing standing."""
    data = cached_path('data/scene/island-2026.json')
    heights = {b['id']: b['height'] for b in data['buildings']}
    heights.update({b['id']: b['height'] for b in cached_path('data/scene/buildings-2026.json')['buildings']})
    rows, fine, empty, unmeasured = [], 0, [], []
    for block in data['blocks']:
        if not block['now']:
            empty.append(block)
            continue
        h = heights[block['now']]
        if h['method'] != 'lidar-median':
            # An estimate is no measure of what the tag was worth.
            unmeasured.append((block, h))
        elif abs(block['was'] - h['value']) > 2:
            rows.append((block, h))
        else:
            fine += 1
    matched = len(rows) + fine
    tall = [r for r in rows if r[0]['was'] > r[1]['value']]
    was = sorted(b['was'] for b, _ in rows)
    now = sorted(h['value'] for _, h in rows)
    basis = {'height tag': 'height tag', 'level count': 'levels at 3.3 m', 'default': 'default 5 m'}
    worst = max(rows, key=lambda r: abs(r[0]['was'] - r[1]['value']))
    waits = sum(1 for block, _ in unmeasured if block['now'] in data['waiting'])
    summary = f"{len(data['blocks'])} mapped blocks gave way. {matched} have a measured building standing in their place, and {len(rows)} of those were drawn more than 2 m from its measured height: {len(tall)} too tall and {len(rows) - len(tall)} too short. Among those {len(rows)}, the median drawn height was {was[len(was) // 2]} m and the median measured height is {now[len(now) // 2]} m. The largest difference is way {worst[0]['way']}: drawn at {worst[0]['was']} m, measured at {worst[1]['value']} m."
    if unmeasured:
        summary += f" {len(unmeasured)} more stand on a building whose height is an estimate, so their tags cannot be judged"
        summary += f" yet: {waits} of them wait for a lidar tile that has not been fetched." if waits else '.'
    summary += f" {len(empty)} blocks have nothing in their place; they are listed at the end with the reason."
    lines = [
        '# Mapped heights that were more than 2 m off',
        '',
        f"Built by `scripts/scene/build.py tagged` from `data/scene/island-2026.json` ({data['built']}). Do not edit by hand.",
        '',
        'Until this pass the island map drew every building outside the Village blocks from OpenStreetMap: the mapped outline, raised to its `height` tag, to its level count at 3.3 m a storey, or to 5 m when it had neither. None of those heights was measured. The map now draws the buildings in `data/scene/island-2026.json` instead: City of Tampa outlines, or OpenStreetMap outlines where the City has none, at the median roof return of the 2025 USGS lidar above the ground beside the building. The same list for the Village blocks is `docs/scene-removed-blocks.md`.',
        '',
        summary,
        '',
        'Station is metres south along the East Davis line from Bosphorous Avenue (negative is north of it); offset is metres from that line, east positive. Only heights measured from the lidar are compared.',
        '',
        '| OSM way | Station | Offset | Was drawn at | From | Now | Measured height | Difference |',
        '|---|---|---|---|---|---|---|---|',
    ]
    for block, h in rows:
        lines.append(f"| {block['way']} | {block['at'][0]} | {block['at'][1]} | {block['was']} m | {basis[block['from']]} | `{block['now']}` | {h['value']} m | {block['was'] - h['value']:+.1f} m |")
    lines += ['', '## Mapped blocks with nothing in their place', '', '| OSM way | Station | Offset | Was drawn at | From | Why nothing is drawn |', '|---|---|---|---|---|---|']
    for block in empty:
        lines.append(f"| {block['way']} | {block['at'][0]} | {block['at'][1]} | {block['was']} m | {basis[block['from']]} | {block['why']} |")
    Path('docs/island-tagged-heights.md').write_text('\n'.join(lines) + '\n')
    print(len(rows), 'of', matched, 'mapped blocks were more than 2 m off ·', len(unmeasured), 'stand on an estimate ·', len(empty), 'have nothing in their place')


def last_returns(m):
    return m.get('method') != 'building-class returns'


def centre(L, ring):
    import numpy as np

    pts = np.array(ring[:-1])
    s, d = L.street(*L.scene(pts[:, 0], pts[:, 1]))
    return float(s.mean()), float(d.mean())


def cached_path(path):
    return json.loads(Path(path).read_text())


def canopy(L):
    """Tree crowns around the Village, from the lidar. The boulevard itself is left to the street
    survey, which names each tree there."""
    trees = cached('lidar-canopy.json')['trees']
    kept = [t for t in trees if not (abs(t['d']) <= 30 and -15 <= t['s'] <= L.LENGTH + 15)]
    kept.sort(key=lambda t: (t['s'], t['d']))
    data = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'Crowns found in the 2025 lidar: the highest point of each, its height above the ground and the radius of a circle of the same area. Species are not known. Present day only.',
        'sources': {'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.'}},
        'trees': [{'id': f'cnp-{n + 1:04d}', 'at': t['at'], 'height': t['height'], 'radius': t['radius'], 'source': 'usgs-lidar-2025', 'date': '2025', 'confidence': 'estimated'} for n, t in enumerate(kept)],
    }
    write('canopy-2026.json', data)
    print(len(kept), 'tree crowns outside the boulevard')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'street':
        street()
    elif what == 'buildings':
        sys.path.insert(0, str(Path(__file__).parent))
        buildings()
    elif what == 'island':
        sys.path.insert(0, str(Path(__file__).parent))
        island()
    elif what == 'tagged':
        tagged()
    else:
        raise SystemExit(__doc__)
