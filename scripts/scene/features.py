"""What OpenStreetMap maps on Davis Islands today, with the tags that say how it looks.

  python scripts/scene/features.py fetch    the official API's map call, one box at a time
  python scripts/scene/features.py build    data/scene/features-2026.json from those boxes
  python scripts/scene/features.py build .local/osm.json .local/detail.json   from Overpass instead

public/atlas.json comes from an earlier, narrower extract (scripts/extract.py) and every year of the
map reads it, so it stays as it is. This file is for the present day: roads with their bridge, layer,
lanes and surface, courts with their sport, barriers, parking, beaches, piers, runways and the rest.

The API's boxes overlap, so elements are merged by type and id, the newest version kept. A
multipolygon becomes an area with its holes. What is kept lies within 60 m of the island, or
between the island and Bayshore Boulevard, or within 150 m of the boulevard behind the two
bridges. Harbour Island, downtown and the port are left out. So are the island's plain building
outlines, which the City's own outlines have replaced: a building is here only where a mapper has
said more about it than its height and storeys.

`audit` on a record is what the County's aerial and the 2025 lidar showed when somebody looked
(SEEN below): `right` within a metre, `moved`, `redraw` where the shape is wrong, `gone`, or
`unseen` where trees or a roof hide it. A record with no `audit` was not looked at.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parent.parent))
import common as C  # noqa: E402
import extract as X  # noqa: E402

OSM = Path('.local/osm')
API = 'https://api.openstreetmap.org/api/0.6/map.json'
AGENT = 'village-scene-data/1.0'
# West, south, east, north. The API answers with at most 50,000 nodes, so the island is asked for
# in four pieces, south to north.
BOXES = {
    'map1': (-82.4665, 27.905, -82.4435, 27.918),
    'map2': (-82.4665, 27.918, -82.4435, 27.928),
    'map3': (-82.4665, 27.928, -82.4555, 27.944),
    'map4': (-82.4555, 27.928, -82.4435, 27.944),
}
ISLAND, BEHIND = 60, 150  # metres kept round the island, and behind Bayshore Boulevard
WIDE = 10000  # square metres; past this, as the river is, an area needs a quarter of itself on that ground
# The landing, in scene metres: west to the edge of what was fetched, north just past Platt Street,
# east to the bank of the river, south to where the boulevard has turned away from the bridges.
LANDING = (-836, -2230, -60, -1450)
PLAIN = {'building', 'height', 'building:levels'}

# What the eye found, from the notes in .local/features/osm-audit.md. Aerial of November 2022 to
# January 2023, lidar of 2025. w is a way and n a node.
SEEN = {
    'right': """
        w842385384 w842385385 w842385386 w842385387 w842385388 w842385389 w842385390 w842385391
        w522963480 w541414674 w541414676 w541414682 w563734930 w28938150 w28940097
        w477368746 w775139318 w775139319 w1029103157 w1077518576 w1077518577 w1077518579 w1077518580
        w1077518581 w1077518582 w1077518584 w1077518585 w1077518586 w1077518587 w1077518588 w1077518589
        w28937723 w28937861 w28940077 w1463801808 w1463801810 n318136855 n318157981
        w1020903521 w775139315 w775139320 w775139321 w32555805 w32958334
        n318132817 n4707358101 n5894453372 n5896642377 n5896642527 n8229666027 n4492486118
        w769482765 w769482766 w769489346 w467512569 w263659980 w263659981 w28938096
        w477368728 w477368729 w477368730 w111809316 w111809319 w112744130 w112744167 w112906436
        w155801604 w29030559 n1282774074
        w281708591 w281708593 w281708594 w281708598 w281708599 w281708601 w281708603 w281708604
        w281708606 w281708608 w281708609 w281708611 w281708612 w281708613 w281708615 w281708616
        w281708617 w281708618 w281708620 w281708621
        w477368764 w477368765 w477368766 w477368768 w477368769 w477368771 w477368773 w477368774
        w477368775 w477368777 w477369436 w477369437 w477369438 w477369439 w477369440 w477369441
        w624248555 w624248557 w624248559 w624248562 w624248563 w624248564 w624248565 w624249299
        w624249300 w624250525 w624250526 w624250527 w624250528 w624250529 w624250530 w624250531
        w624250532 w624251565 w624251566
        w231271157 w432119100 w432119101 w477368738 w477368739 w477368740
        w948831499 w948831500 w948831501 w948831502 w948831503 w28922626 w522962139
        w156339619 w156339625 w156076668 w156076681 w154193954 w154193961 w175883987 w175883994
        w402211405 w402713199""",
    'moved': 'w1463801811 w1463801812 n2692797946',
    'redraw': 'w541414679 w541414684 w624248556 w1463801807 w1463801813 w156365888',
    'gone': 'w624251703 w624251704',
    'unseen': 'n8229666034 n7926832343 w1122149410 w174331333 w175883996',
}
NOTES = {
    'way/28938096': 'One paved loop round two grass islands. No painted stalls can be seen.',
    'way/28938150': 'The 2025 lidar shows the fences and many trees gone after the storms of 2024; the map was edited since.',
    'way/156365888': 'Bare pale ground with no painted stalls. It runs on over the notch in the south-east of this outline. The north-west part lay outside the photograph looked at.',
    'way/174331333': 'Under trees.',
    'way/175883996': 'Pale paving, mostly under trees.',
    'way/541414674': 'Bare concrete with faint white lines. The tops of the two boards are 3.8 m high.',
    'way/541414676': 'The outfield fence is 3.7 m high, with a net to 6.1 m on the north-east.',
    'way/541414679': 'A small bare training infield about (510, -777) in scene meters; the outline laps over the next field.',
    'way/541414682': 'The outfield fence is screened to 1.7 m, with netting to about 4.8 m.',
    'way/541414684': 'The outfield fence stands up to 12 m further out than this. It is 6.3 m high on the north-west and 3.05 m beyond.',
    'way/624248556': 'The pier runs 9 m further north than this.',
    'way/624251703': 'Only pilings are left.',
    'way/624251704': 'A ruin: pilings and broken decking.',
    'way/769489346': 'Outdoor tables take up the south end.',
    'way/775139315': 'The deck inside stands 3.3 m above the street. This wall runs from the ground to 4.4 m above the street and 1.1 m above the deck.',
    'way/775139318': 'On a deck 3.3 m above the street.',
    'way/775139319': 'On a deck 3.3 m above the street.',
    'way/775139320': 'The deck inside stands 3.3 m above the street. This wall runs from the ground to 4.4 m above the street and 1.1 m above the deck.',
    'way/775139321': 'The deck inside stands 3.3 m above the street. This wall runs from the ground to 4.4 m above the street and 1.1 m above the deck.',
    'way/1020903521': '1.3 m high.',
    'way/1122149410': 'A line across the end of the lifting span and along the timbers in the water. What it stands for is not clear from above.',
    'way/1463801807': 'Too long and a meter off. The gate stands on the line (983.1, 1543.6) to (993.9, 1560.6) in scene meters, 2.5 m high.',
    'way/1463801811': 'One to two meters off, and a line only: a truss gangway and floating decks 2.2 to 2.4 m wide.',
    'way/1463801812': 'One to two meters off, and a line only: a gangway and a floating deck 2.4 m wide.',
    'way/1463801813': 'A mound of rubble 6 by 20 m rather than a line.',
    'node/318157981': 'The older ramp, between two ruined piers.',
    'node/2692797946': 'The two housings of the gate stand 3 m from here, at (129.5, -1387) and (133.5, -1389) in scene meters.',
    'node/7926832343': 'Under trees.',
    'node/8229666034': 'An open lot, with no gate to be seen.',
}
AUDIT = {{'w': 'way/', 'n': 'node/'}[i[0]] + i[1:]: state for state, ids in SEEN.items() for i in ids.split()}


def fetch():
    OSM.mkdir(parents=True, exist_ok=True)
    for name, box in BOXES.items():
        path = OSM / f'{name}.json'
        for attempt in range(6):
            done = subprocess.run(['curl', '-sS', '--fail', '-m', '180', '-A', AGENT, '-o', str(path), f"{API}?bbox={','.join(map(str, box))}"])
            if done.returncode == 0:
                break
            time.sleep(10 * (attempt + 1))
        else:
            raise SystemExit(f'OpenStreetMap did not answer for {name}.')
        print(name, len(json.loads(path.read_text())['elements']), 'elements', flush=True)
        time.sleep(2)


def elements(paths):
    """Every element once, the newest version of each, with a way's points written on it as Overpass
    writes them. The day the files were fetched comes back too."""
    found = {}
    for path in paths:
        for e in json.loads(Path(path).read_text())['elements']:
            key = (e['type'], e['id'])
            if key not in found or e.get('version', 0) > found[key].get('version', 0):
                found[key] = e
    for (kind, _), e in found.items():
        if kind == 'way' and 'geometry' not in e:
            nodes = [found.get(('node', n)) for n in e['nodes']]
            e['geometry'] = [{'lat': n['lat'], 'lon': n['lon']} for n in nodes if n]
    day = max(time.strftime('%Y-%m-%d', time.gmtime(Path(p).stat().st_mtime)) for p in paths)
    return list(found.values()), day


def geometry(f):
    from shapely.geometry import LineString, Point, Polygon

    if f['shape'] == 'point':
        return Point(C.metres([f['at']])[0])
    if f['shape'] == 'line':
        p = np.array(f['at'])
        return LineString(np.column_stack(C.L.scene(p[:, 0], p[:, 1])))
    p = Polygon(C.metres(f['at']), [C.metres(h) for h in f.get('holes', [])])
    return p if p.is_valid else p.buffer(0)


def region(found):
    """The ground this file covers, in scene metres, and the island by itself."""
    from shapely.geometry import LineString, Polygon, box
    from shapely.ops import unary_union

    rings = json.loads(Path('public/atlas.json').read_text())['land']
    island = unary_union([Polygon(C.metres(r)) for r in rings])
    boulevard = [geometry(f) for f in found if f['kind'] == 'road' and f['tags'].get('name') == 'Bayshore Boulevard']
    landing = unary_union(boulevard).buffer(BEHIND).intersection(box(*LANDING))
    west = [g for g in boulevard if g.intersects(box(*LANDING))]
    # The water between, so that both spans and the walks beside them are held along their whole length.
    spans = [geometry(f).buffer(25) for f in found if f['tags'].get('bridge') == 'yes' and f['shape'] == 'line' and geometry(f).distance(island) < 5]
    assert west and spans and isinstance(west[0], LineString)
    return unary_union([island.buffer(ISLAND), landing, *spans]), island


def build(paths):
    from collections import Counter

    raw, day = elements(paths)
    found = X.features(raw)
    keep, island = region(found)
    out = []
    for f in found:
        g = geometry(f)
        if not g.intersects(keep) or g.area > WIDE and g.intersection(keep).area < g.area / 4:
            continue
        if set(f['tags']) <= PLAIN and f['tags'].get('building') == 'yes' and g.intersects(island):
            continue
        f['at'] = rounded(f['at'])
        if 'holes' in f:
            f['holes'] = rounded(f['holes'])
        f |= {'source': 'osm', 'confidence': 'interpreted'}
        if f['id'] in AUDIT:
            f['audit'] = AUDIT[f['id']]
        if f['id'] in NOTES:
            f['note'] = NOTES[f['id']]
        out.append(f)
    lost = (set(AUDIT) | set(NOTES)) - {f['id'] for f in out}
    if lost:
        raise SystemExit(f'Audited, but not in the extract: {sorted(lost)}')
    out.sort(key=lambda f: (f['kind'], f['id']))
    C.write('features-2026.json', {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'What OpenStreetMap maps on Davis Islands, its bridges and the Bayshore landing. © OpenStreetMap contributors, available under the Open Database License (ODbL) 1.0; this file is an adapted database under the same license. `date` is the day a thing was last edited on OpenStreetMap, not the day it was built. A closed ring repeats its first corner. Plain building outlines on the island are left out: the City outlines in buildings-2026.json and island-2026.json have replaced them. `audit` is what the aerial and the lidar showed where somebody looked. Do not take the `height` of a building from here: against the 2025 lidar the ones on the airport are 1.2 to 2.8 times too tall.',
        'license': '© OpenStreetMap contributors, ODbL 1.0',
        'sources': {'osm': {
            'title': 'OpenStreetMap',
            'url': 'https://www.openstreetmap.org/copyright',
            'fetched': day,
            'date': max(f['date'] for f in out),
            'rights': 'Open Database License (ODbL) 1.0, © OpenStreetMap contributors',
            'method': 'The official API map call for four boxes, merged by type and id, multipolygons assembled, cut to the island and the Bayshore landing, tags reduced to those that say how a thing looks, moves or is used.',
        }},
        'counts': dict(sorted(Counter(f['kind'] for f in out).items())),
        'features': out,
    })
    print(len(out), 'features', dict(Counter(f['kind'] for f in out)))


def rounded(at):
    return [rounded(p) for p in at] if isinstance(at[0], list) else [round(v, 7) for v in at]


if __name__ == '__main__':
    if sys.argv[1:2] == ['fetch']:
        fetch()
    elif sys.argv[1:2] == ['build']:
        build(sys.argv[2:] or [OSM / f'{name}.json' for name in BOXES])
    else:
        raise SystemExit(__doc__)
