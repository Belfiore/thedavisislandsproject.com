"""Build the data files the 2026 scene reads, from the layers cached in .local/scene.

  python scripts/scene/build.py street      data/scene/street-2026.json
  python scripts/scene/build.py buildings   data/scene/buildings-2026.json

Run scripts/scene/fetch.py first, and scripts/scene/lidar.py before `buildings`.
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
    write('street-2026.json', data)
    print(len(spaces), 'parking spaces,', len(lines), 'sidewalk lines', '· section' if section.exists() else '· no lidar section yet')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'street':
        street()
    else:
        raise SystemExit(__doc__)
