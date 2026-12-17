"""Fetch the public layers the 2026 scene is measured from, into .local/scene (never committed).

  python scripts/scene/fetch.py footprints   City of Tampa building footprints around the Village
  python scripts/scene/fetch.py street       City on-street parking spaces and sidewalk lines
  python scripts/scene/fetch.py lidar        the two USGS 3DEP 2025 lidar tiles (about 1.7 GB)
  python scripts/scene/fetch.py storeys      County storey counts, only for outlines the lidar could not measure

For the rest of the island, outside the Village blocks:

  python scripts/scene/fetch.py footprints island   City footprints for all of Davis Islands
  python scripts/scene/fetch.py lidar island        the other tiles the island lies on (ask the owner first)
  python scripts/scene/fetch.py storeys island      County storey counts for the island's outlines, for those not measured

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
# All of Davis Islands, from the bridges to the airport. Outlines across the water are dropped later.
ISLAND = (-82.4630, 27.9068, -82.4447, 27.9402)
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
# The other tiles Davis Islands lies on, north to south, about 3.0 GB together: the hospital end
# (471202, which also covers Hyde Park and is 1.95 GB by itself), the southern half (471802,
# 471803) and the airport's tip (472102, 472103). Tile 471203 has no island building on it.
ISLAND_TILES = [f'USGS_LPC_FL_HillsboroughPinellas_B24_LID2025_{n}_W.laz' for n in (471202, 471802, 471803, 472102, 472103)]
AGENT = {'User-Agent': 'village-scene-data/1.0'}


def get(url, headers=None, timeout=120):
    request = urllib.request.Request(url, headers={**AGENT, **(headers or {})})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read(), response.headers


def layer(url, fields, name, box=BOX, page=None):
    """One layer inside a box. With `page`, the ids inside the box are listed first and the rows
    are then asked for by id, that many at a time, so a large box is never cut short. (The City
    server returns one row fewer than a page asks for, so paging by offset loses rows.)"""
    where = {
        'where': '1=1',
        'geometry': ','.join(map(str, box)),
        'geometryType': 'esriGeometryEnvelope',
        'inSR': 4326,
        'spatialRel': 'esriSpatialRelIntersects',
    }
    rows = {'outFields': fields, 'outSR': 4326, 'f': 'geojson'}
    if page:
        listed = json.loads(get(url + '/query?' + urllib.parse.urlencode({**where, 'returnIdsOnly': 'true', 'f': 'json'}))[0])
        ids = sorted(listed['objectIds'] or [])
        data = None
        for start in range(0, len(ids), page):
            some = ','.join(map(str, ids[start : start + page]))
            part = json.loads(get(url + '/query?' + urllib.parse.urlencode({'objectIds': some, **rows}))[0])
            if data is None:
                data = part
            else:
                data['features'] += part['features']
            print(f"\r{name}: {len(data['features'])} of {len(ids)}", end='', flush=True)
        print()
        data.pop('properties', None)
        if sorted(f['properties']['OBJECTID'] for f in data['features']) != ids:
            raise SystemExit(f'The {name} rows do not match the ids listed. Fetch again.')
    else:
        body, _ = get(url + '/query?' + urllib.parse.urlencode({**where, **rows}))
        data = json.loads(body)
        if data.get('exceededTransferLimit') or data.get('properties', {}).get('exceededTransferLimit'):
            raise SystemExit(f'The {name} query was truncated. Narrow the box.')
    about = json.loads(get(url + '?f=json')[0])
    data['fetched'] = {'layer': url, 'copyright': about.get('copyrightText', '').strip(), 'box': box, 'on': time.strftime('%Y-%m-%d')}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f'city-{name}.geojson').write_text(json.dumps(data))
    print(len(data['features']), f'City {name} saved')


def footprints(island=False):
    # No owner, folio or address fields are requested: the scene needs the outline and its date.
    fields = 'OBJECTID,FEATURECODE,LASTUPDATE,ROOFFORM,FLOORCOUNT'
    if island:
        layer(FOOTPRINTS, fields, 'footprints-island', ISLAND, page=150)
    else:
        layer(FOOTPRINTS, fields, 'footprints')


def street():
    layer(PARKING, 'OBJECTID,SPACETYPE,LASTUPDATE', 'parking')
    layer(SIDEWALKS, 'OBJECTID,WIDTH,SURFTYPE,STATUS,LASTUPDATE', 'sidewalks')


PARCELS = 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0'


def storeys(island=False):
    """The fallback for a City outline with no roof in the lidar: the County Property Appraiser's
    storey count and year built for the parcel under it. Only those two numbers and the count of
    buildings are asked for. No owner, address or folio is requested or kept."""
    import subprocess

    if island:
        return island_storeys()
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


def county(query):
    """One question to the County parcel layer. curl uses the system's certificates, which the
    County's server needs."""
    import subprocess

    done = subprocess.run(['curl', '-sS', '--fail', '-m', '120', '-A', AGENT['User-Agent'], '--data', urllib.parse.urlencode({**query, 'f': 'json'}), PARCELS + '/query'], capture_output=True, text=True, check=True)
    data = json.loads(done.stdout)
    if 'error' in data:
        raise SystemExit(f"The County parcel layer refused the query: {data['error'].get('message')}")
    return data


def island_storeys(page=200):
    """The same fallback for the rest of the island, where there are too many outlines to ask about
    one at a time. Every parcel in the island box is read once: its shape, storey count, year built
    and count of buildings, and nothing else. The shapes are used here to find the parcel under each
    outline and are not written anywhere. No owner, address or folio is requested or kept.

    The roll's storey count is a total for the parcel: a lot with a five-storey block and a
    two-storey one is listed as two buildings and seven storeys. So each outline also gets its
    `rank` by area among the outlines on its parcel, and the build step shares the storeys among
    as many of the largest outlines as the roll counts buildings. A shed is not given a storey of
    the house."""
    sys.path.insert(0, str(Path(__file__).parent))
    import lidar as L  # for the parts of a City outline; run with the same environment as lidar.py

    measured = json.loads((OUT / 'island-heights.json').read_text())['buildings']
    city = {f['properties']['OBJECTID']: f for f in json.loads((OUT / 'city-footprints-island.geojson').read_text())['features']}
    mapped = {b['id']: b for b in json.loads(Path('public/atlas.json').read_text())['buildings']}
    where = {'where': '1=1', 'geometry': ','.join(map(str, ISLAND)), 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects'}
    ids = sorted(county({**where, 'returnIdsOnly': 'true'})['objectIds'] or [])
    lots = []
    for start in range(0, len(ids), page):
        some = ids[start : start + page]
        rows = county({'objectIds': ','.join(map(str, some)), 'outFields': 'tSTORIES,ACT,tBLDGS', 'outSR': 4326, 'returnGeometry': 'true'})['features']
        if len(rows) != len(some):
            raise SystemExit('The County parcel rows do not match the ids listed. Fetch again.')
        for row in rows:
            rings = (row.get('geometry') or {}).get('rings') or []
            if not rings:
                continue
            xs = [p[0] for ring in rings for p in ring]
            ys = [p[1] for ring in rings for p in ring]
            lots.append({'rings': rings, 'box': (min(xs), min(ys), max(xs), max(ys)), **row['attributes']})
        print(f'\rparcels: {len(lots)} of {len(ids)}', end='', flush=True)
    print()

    def within(x, y, lot):
        if not (lot['box'][0] <= x <= lot['box'][2] and lot['box'][1] <= y <= lot['box'][3]):
            return False
        hit = False
        for ring in lot['rings']:
            for (a, b), (c, e) in zip(ring, ring[1:]):
                if (b > y) != (e > y) and x < (c - a) * (y - b) / (e - b) + a:
                    hit = not hit
        return hit

    found, on = {}, {}
    for key, m in measured.items():
        if m['area'] < 4:
            continue
        if m.get('city'):
            ring = L.city_parts(city[m['city']])[int(key.split('-')[2]) - 1 if key.count('-') == 2 else 0][0]
        else:
            ring = mapped[m['osm']]['p']
        ring = ring[:-1] if list(ring[0]) == list(ring[-1]) else ring
        lon = sum(p[0] for p in ring) / len(ring)
        lat = sum(p[1] for p in ring) / len(ring)
        # Condominium parcels lie one on another: take the one that records the most storeys.
        under = [n for n, lot in enumerate(lots) if within(lon, lat, lot)]
        under.sort(key=lambda n: (not (lots[n].get('tBLDGS') or 0) > 0, -(lots[n].get('tSTORIES') or 0)))
        if not under:
            found[key] = {'storeys': None, 'built': None, 'buildings': None, 'rank': None}
            continue
        lot = lots[under[0]]
        found[key] = {'storeys': lot.get('tSTORIES'), 'built': lot.get('ACT'), 'buildings': lot.get('tBLDGS'), 'rank': None}
        on.setdefault(under[0], []).append((-m['area'], key))
    for keys in on.values():
        for rank, (_, key) in enumerate(sorted(keys)):
            found[key]['rank'] = rank + 1
    (OUT / 'hcpa-storeys-island.json').write_text(json.dumps({'layer': PARCELS, 'on': time.strftime('%Y-%m-%d'), 'buildings': found}, indent=1))
    known = sum(1 for f in found.values() if f['storeys'] and f['buildings'] and f['rank'] <= f['buildings'])
    print(len(found), 'island outlines ·', known, 'are among the buildings the roll counts on a parcel with storeys')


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
    island = sys.argv[2:3] == ['island']
    if what == 'footprints':
        footprints(island)
    elif what == 'street':
        street()
    elif what == 'storeys':
        storeys(island)
    elif what == 'lidar':
        # `lidar island 471802 471803` fetches only the tiles named.
        named = [n for n in ISLAND_TILES if any(k in n for k in sys.argv[3:])] if sys.argv[3:] else ISLAND_TILES
        for name in named if island else TILES:
            tile(name)
    else:
        raise SystemExit(__doc__)
