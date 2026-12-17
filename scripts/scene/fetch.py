"""Fetch the public layers the 2026 scene is measured from, into .local/scene (never committed).

  python scripts/scene/fetch.py footprints   City of Tampa building footprints around the Village
  python scripts/scene/fetch.py street       City on-street parking spaces and sidewalk lines
  python scripts/scene/fetch.py lidar        the two USGS 3DEP 2025 lidar tiles (about 1.7 GB)
  python scripts/scene/fetch.py storeys      County storey counts, only for outlines the lidar could not measure

Sources are the ones the research catalog cites: src-3201 (City of Tampa GIS, BuildingFootprint)
and src-3205 (USGS 3DEP, FL_HillsboroughPinellas_B24). Nothing here needs a login or a key.
"""
import json
import sys
import threading
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path('.local/scene')
# A box in WGS84 that holds the Village blocks and one block beyond them on every side.
BOX = (-82.4580, 27.9215, -82.4485, 27.9305)
CITY = 'https://arcgis.tampagov.net/arcgis/rest/services/'
FOOTPRINTS = CITY + 'BaseMaps/BuildingFootprint/FeatureServer/0'
# One point per marked on-street space, and the City's sidewalk lines with their nominal width.
PARKING = CITY + 'Parking/TampaParking/FeatureServer/2'
SIDEWALKS = CITY + 'Transportation/Sidewalks/FeatureServer/0'
LIDAR = (
    'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/'
    'FL_HillsboroughPinellas_B24/FL_HillsboroughPinellas_1_B24/LAZ/'
)
TILES = ['USGS_LPC_FL_HillsboroughPinellas_B24_LID2025_471502_W.laz', 'USGS_LPC_FL_HillsboroughPinellas_B24_LID2025_471503_W.laz']
AGENT = {'User-Agent': 'village-scene-data/1.0'}


def get(url, headers=None, timeout=120):
    request = urllib.request.Request(url, headers={**AGENT, **(headers or {})})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read(), response.headers


def layer(url, fields, name):
    query = {
        'where': '1=1',
        'geometry': ','.join(map(str, BOX)),
        'geometryType': 'esriGeometryEnvelope',
        'inSR': 4326,
        'spatialRel': 'esriSpatialRelIntersects',
        'outFields': fields,
        'outSR': 4326,
        'f': 'geojson',
    }
    body, _ = get(url + '/query?' + urllib.parse.urlencode(query))
    data = json.loads(body)
    if data.get('exceededTransferLimit') or data.get('properties', {}).get('exceededTransferLimit'):
        raise SystemExit(f'The {name} query was truncated. Narrow the box.')
    about = json.loads(get(url + '?f=json')[0])
    data['fetched'] = {'layer': url, 'copyright': about.get('copyrightText', '').strip(), 'box': BOX, 'on': time.strftime('%Y-%m-%d')}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f'city-{name}.geojson').write_text(json.dumps(data))
    print(len(data['features']), f'City {name} saved')


def footprints():
    # No owner, folio or address fields are requested: the scene needs the outline and its date.
    layer(FOOTPRINTS, 'OBJECTID,FEATURECODE,LASTUPDATE,ROOFFORM,FLOORCOUNT', 'footprints')


def street():
    layer(PARKING, 'OBJECTID,SPACETYPE,LASTUPDATE', 'parking')
    layer(SIDEWALKS, 'OBJECTID,WIDTH,SURFTYPE,STATUS,LASTUPDATE', 'sidewalks')


PARCELS = 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0'


def storeys():
    """The fallback for a City outline with no roof in the lidar: the County Property Appraiser's
    storey count and year built for the parcel under it. Only those two numbers are asked for.
    No owner, address or folio is requested or kept."""
    import subprocess

    measured = json.loads((OUT / 'lidar-heights.json').read_text())['buildings']
    city = {f['properties']['OBJECTID']: f for f in json.loads((OUT / 'city-footprints.geojson').read_text())['features']}
    found = {}
    for b in measured.values():
        if b.get('status') != 'no roof in the lidar' or not b.get('city') or b['city'] not in city:
            continue
        ring = city[b['city']]['geometry']['coordinates'][0]
        lon = sum(p[0] for p in ring[:-1]) / (len(ring) - 1)
        lat = sum(p[1] for p in ring[:-1]) / (len(ring) - 1)
        query = {'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'tSTORIES,ACT,tBLDGS', 'returnGeometry': 'false', 'f': 'json'}
        # curl uses the system's certificates, which the County's server needs.
        done = subprocess.run(['curl', '-sS', '--fail', '-m', '60', '-A', AGENT['User-Agent'], PARCELS + '/query?' + urllib.parse.urlencode(query)], capture_output=True, text=True, check=True)
        rows = json.loads(done.stdout).get('features', [])
        a = rows[0]['attributes'] if rows else {}
        found[b['id']] = {'storeys': a.get('tSTORIES'), 'built': a.get('ACT'), 'buildings': a.get('tBLDGS')}
        print(b['id'], found[b['id']])
    (OUT / 'hcpa-storeys.json').write_text(json.dumps({'layer': PARCELS, 'on': time.strftime('%Y-%m-%d'), 'buildings': found}, indent=1))


def tile(name, workers=6, part=4 << 20):
    """The server limits each connection, so the tile is fetched as a few byte ranges side by side.
    More than about ten connections are refused (HTTP 429), so this stays well under that and waits
    before every retry."""
    target = OUT / 'lidar' / name
    target.parent.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(LIDAR + name, method='HEAD', headers=AGENT)
    size = int(urllib.request.urlopen(request, timeout=60).headers['Content-Length'])
    done = target.with_suffix('.parts')
    # A whole file with no list of parts beside it is a finished download. Leave it alone.
    if target.exists() and target.stat().st_size == size and not done.exists():
        print(f'{name} already complete')
        return
    have = set(json.loads(done.read_text())) if done.exists() and target.exists() else set()
    if not target.exists():
        with open(target, 'wb') as f:
            f.truncate(size)
    lock = threading.Lock()

    def fetch(start):
        end = min(start + part, size) - 1
        for attempt in range(14):
            try:
                body, _ = get(LIDAR + name, {'Range': f'bytes={start}-{end}'}, timeout=600)
                if len(body) != end - start + 1:
                    raise IOError('short read')
                with lock:
                    with open(target, 'r+b') as f:
                        f.seek(start)
                        f.write(body)
                    have.add(start)
                    done.write_text(json.dumps(sorted(have)))
                    print(f'\r{name[-20:]} {len(have) * part * 100 // size:3d}%', end='', flush=True)
                return
            except Exception as error:  # noqa: BLE001
                last = error
                time.sleep(30 * (attempt + 1))
        raise SystemExit(f'{name}: range {start} failed: {last}')

    with ThreadPoolExecutor(workers) as pool:
        list(pool.map(fetch, [s for s in range(0, size, part) if s not in have]))
    done.unlink(missing_ok=True)
    print(f'\n{name} complete, {size / 1e6:.0f} MB')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'footprints':
        footprints()
    elif what == 'street':
        street()
    elif what == 'storeys':
        storeys()
    elif what == 'lidar':
        for name in TILES:
            tile(name)
    else:
        raise SystemExit(__doc__)
