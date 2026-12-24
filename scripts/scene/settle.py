"""Takes the saw teeth off the large pieces of paving in data/scene/grounds-2026.json.

  python scripts/scene/settle.py          rewrite the rows it can better, and say how many

grounds.py reads paving off a raster and cleans it at the scale of a driveway. On a large lot the cars, the
boats and the shadows along its edge leave teeth a few meters wide that no lot has. Here every lot, plaza and
service yard of 300 square meters or more loses the teeth and nicks narrower than 3.6 m. A nick is only
filled where nothing else is known to lie: not over a street, a building, a pool or another piece. The holes
of 6 square meters or more stay, for these are the planted beds. A piece that would fall in two is left as
it was. What this cannot better is an outline that is wrong by more than a tooth, as under trees: those are
to be traced by hand. Running it twice changes next to nothing.
"""
import json

from shapely import STRtree, make_valid
from shapely.geometry import Polygon
from shapely.ops import unary_union

from common import DATA, buildings, lonlat, metres, shape

WIDE, LEAST, BED = 1.8, 300, 6


def flat(g):
    return unary_union([p for p in getattr(g, 'geoms', [g]) if p.geom_type in ('Polygon', 'MultiPolygon')])


def ground(row):
    return flat(make_valid(Polygon(metres(row['ring']), [metres(h) for h in row.get('holes', []) if len(h) > 2])))


def settled(body, others):
    """The outline alone, without what is narrower than twice WIDE. None if it falls in two or barely changes."""
    outer = Polygon(max(getattr(body, 'geoms', [body]), key=lambda p: p.area).exterior)
    mitre = dict(join_style=2, mitre_limit=1.5)
    calm = outer.buffer(WIDE, **mitre).buffer(-WIDE, **mitre).buffer(-WIDE, **mitre).buffer(WIDE, **mitre)
    new = flat(calm.intersection(outer).union(flat(calm.difference(outer)).difference(others)).buffer(0.02).buffer(-0.02))
    parts = sorted(getattr(new, 'geoms', [new]), key=lambda p: -p.area)
    if not parts or parts[0].area < 0.985 * new.area:
        return None
    edge = Polygon(parts[0].exterior).simplify(0.35)
    return edge if edge.is_valid and edge.symmetric_difference(outer).area > 4 else None


def main():
    path = DATA / 'grounds-2026.json'
    text = path.read_text()
    rows = json.loads(text)
    streets = [ground(r) for r in json.loads((DATA / 'streets-2026.json').read_text())['roads']['rows']]
    known = [ground(r) for r in rows['paving'] + rows['pools']] + streets + [shape(b) for b in buildings()]
    tree = STRtree(known)
    done = teeth = 0
    for n, row in enumerate(rows['paving']):
        if row['use'] not in ('parking', 'plaza', 'service') or row.get('over') or row.get('lift') or known[n].area < LEAST:
            continue
        near = unary_union([known[k] for k in tree.query(known[n].buffer(4)) if k != n])
        edge = settled(known[n], near)
        if edge is None:
            continue
        line = json.dumps(row, ensure_ascii=False, separators=(',', ':'))
        assert text.count(line) == 1, row['id']
        beds = [h for h in row.get('holes', []) if len(h) > 2 and Polygon(metres(h)).area >= BED and edge.contains(Polygon(metres(h)).buffer(-0.3))]
        fresh = {**row, 'ring': lonlat(list(edge.exterior.coords)[:-1])}
        fresh.pop('holes', None)
        if beds:
            fresh['holes'] = beds
        text = text.replace(line, json.dumps(fresh, ensure_ascii=False, separators=(',', ':')))
        done += 1
        teeth += len(row['ring']) - len(fresh['ring'])
    json.loads(text)
    path.write_text(text)
    print(f'{done} large pieces of paving settled, {teeth} corners fewer')


if __name__ == '__main__':
    main()
