"""The County Property Appraiser's building records for every parcel on Davis Islands.

  python scripts/scene/county.py parcels    parcel outlines, and which parcel each number is
  python scripts/scene/county.py records    one building record a parcel (about 2,000 requests)

What is kept of a record: the buildings (type, year, storeys, areas, wall, roof cover, roof form,
sub-areas such as porches, garages, balconies and screened enclosures) and the extra features
(pools, docks, seawalls, fences, paving). Owner, mailing address, sales, values, permits and the
street-view address are dropped as each record arrives and are never written to disk. The parcel
number is needed to ask the question and to join the answer to an outline. It stays in
.local/scene, which Git ignores: nothing in data/scene carries it. Source: src-3216, public records.
"""
import json
import subprocess
import sys
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import fetch as F  # noqa: E402

RECORD = 'https://gis.hcpafl.org/CommonServices/property/search/ParcelData?pin='


def ask(url):
    done = subprocess.run(['curl', '-sS', '--fail', '-m', '90', '-A', F.AGENT['User-Agent'], url], capture_output=True, text=True)
    return json.loads(done.stdout) if done.returncode == 0 else None


def parcels(page=200):
    where = {'where': '1=1', 'geometry': ','.join(map(str, F.ISLAND)), 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects'}
    ids = sorted(F.county({**where, 'returnIdsOnly': 'true'})['objectIds'] or [])
    rows = []
    for start in range(0, len(ids), page):
        some = ids[start : start + page]
        got = F.county({'objectIds': ','.join(map(str, some)), 'outFields': 'OBJECTID,STRAP,tSTORIES,tUNITS,tBLDGS,ACT,EFF,HEAT_AR,DOR_CODE', 'outSR': 4326, 'returnGeometry': 'true'})['features']
        if len(got) != len(some):
            raise SystemExit('The County parcel rows do not match the ids listed. Fetch again.')
        rows += [{**r['attributes'], 'rings': (r.get('geometry') or {}).get('rings') or []} for r in got]
        print(f'parcels {len(rows)} of {len(ids)}', flush=True)
    (F.OUT / 'county-parcels.json').write_text(json.dumps({'layer': F.PARCELS, 'on': time.strftime('%Y-%m-%d'), 'parcels': rows}))


def tidy(d):
    def text(v):
        return (v or '').strip()

    buildings = []
    for b in d.get('buildings') or []:
        buildings.append({
            'card': b.get('cardNumber'),
            'type': text((b.get('type') or {}).get('description')),
            'built': b.get('yearBuilt'),
            'effective': b.get('effectiveYear'),
            'storeys': b.get('stories'),
            'units': b.get('units'),
            'gross': b.get('grossArea'),
            'heated': b.get('heatedArea'),
            'made': [[text(c['element']['description']), text(c['constructionDetail']['description'])] for c in b.get('constructionInfo') or [] if c.get('element') and c.get('constructionDetail')],
            'parts': [[s.get('areaType'), s.get('grossArea'), s.get('heatedArea')] for s in b.get('subAreaInfo') or []],
        })
    extras = [{'what': text(e.get('description')), 'code': text(e.get('code')), 'size': [e.get('length'), e.get('width')], 'units': e.get('units'), 'year': e.get('year'), 'building': e.get('building')} for e in d.get('extraFeatures') or []]
    return {'use': text((d.get('landUse') or {}).get('description')), 'buildings': buildings, 'extras': extras}


def records():
    listed = json.loads((F.OUT / 'county-parcels.json').read_text())['parcels']
    # The island's own plats and nothing across the water: a parcel counts when its middle is near land.
    sys.path.insert(0, str(Path(__file__).parent))
    import cloud
    import lidar as L
    import numpy as np

    cloud.BAND = 40
    near = cloud.Near()
    pins = []
    for p in listed:
        if not p['rings'] or not p['STRAP']:
            continue
        ring = np.array(p['rings'][0])
        x, z = L.scene(ring[:, 0], ring[:, 1])
        if near(np.array([x.mean()]), np.array([z.mean()]))[0]:
            pins.append(p['STRAP'])
    pins = sorted(set(pins))
    path = F.OUT / 'county-records.jsonl'
    have = {json.loads(line)['pin'] for line in path.read_text().splitlines()} if path.exists() else set()
    todo = [p for p in pins if p not in have]
    print(len(pins), 'parcels on the island ·', len(todo), 'to ask for', flush=True)
    lock = threading.Lock()
    count = [0]

    def one(pin):
        for attempt in range(4):
            d = ask(RECORD + urllib.parse.quote(pin.strip()))
            if d is not None:
                break
            time.sleep(4 * (attempt + 1))
        else:
            return
        row = json.dumps({'pin': pin, **tidy(d)})
        with lock:
            with open(path, 'a') as f:
                f.write(row + '\n')
            count[0] += 1
            if count[0] % 200 == 0:
                print(count[0], 'of', len(todo), flush=True)

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(one, todo))
    print('done', count[0], flush=True)


if __name__ == '__main__':
    {'parcels': parcels, 'records': records}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: sys.exit(__doc__))()
