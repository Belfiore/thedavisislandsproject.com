"""Mends the ground where a hand has traced it: the script's own pieces are cut back to the line of what was traced.

  python scripts/scene/mend.py          rewrite grounds-2026.json and streets-2026.json, and say how much was cut

grounds.py reads one lot after another off a raster, and where cars, shade and crowns lie over a frontage it has one sheet of
concrete for the lot, the walk, the garden and the drive together. Such a place is traced again by hand in data/scene/places/:
each of its `cuts` is an outline inside which nothing of the script's is left of the kinds it is `of`, and under a bed there is
no paving either. Here every piece that
reaches in is cut at that outline, so that what was traced meets it edge to edge, and what falls away is counted. What is a line
(a curb, a walk, a stroke of paint) is cut where it crosses.

Then the tones of the streets are made to agree. streets.py cuts the carriageways at the corners and shade.py reads every piece by
itself, so one street changed its gray along a straight seam at each corner, and a piece that lies wholly under oaks came out as a
dark slab. A piece much darker than all it meets takes the tone of its neighbors, but for the few that the photograph shows to be new
asphalt, and what differs little from what it meets is brought nearer to it. What was read stays in the row as `read`.

Running it twice changes nothing. To be run after grounds.py,
settle.py, streets.py, shade.py, lots.py and lanes.py, each of which writes the rows anew.
"""
import json
from collections import Counter

import numpy as np
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Point, Polygon

from common import DATA, lonlat, metres

LINES = ('sidewalks', 'paths', 'kerbs', 'paint', 'stalls')
SHAPES = ('paving', 'roads', 'arrows')
PLACES = ('bays', 'cars')


def polygons(g):
    return [p for q in getattr(g, 'geoms', [g]) for p in getattr(q, 'geoms', [q]) if p.geom_type == 'Polygon']


def lines(g):
    return [p for q in getattr(g, 'geoms', [g]) for p in getattr(q, 'geoms', [q]) if p.geom_type == 'LineString']


def places():
    out = []
    for file in sorted((DATA / 'places').glob('*.json')):
        for row in json.loads(file.read_text()).get('grounds', {}).get('cuts', []):
            assert row['why'] and row['of'], row['id']
            out.append((Polygon(metres(row['ring'])), set(row['of']), row['id']))
        # Nor is there paving under a bed: it would hide the soil, and the shrubs would stand on the slabs. An island is a hole in its lot already.
        ground = json.loads(file.read_text()).get('grounds', {})
        isles = [make_valid(Polygon(metres(row['ring']))).buffer(0.5) for row in ground.get('islands', [])]
        for row in ground.get('beds', []):
            bed = make_valid(Polygon(metres(row['ring']), [metres(h) for h in row.get('holes', []) if len(h) > 2]))
            if not any(isle.intersection(bed).area > bed.area * 0.5 for isle in isles):
                out.append((bed, {'paving'}, row['id']))
    return out


def ring(p):
    return lonlat(p[:-1])


def cut(rows, kind, cuts, tally):
    cuts = [g for g, of, _ in cuts if kind in of]
    if not cuts:
        return rows
    tree = STRtree(cuts)
    out = []
    names = {row.get('id') for row in rows}
    for row in rows:
        if kind in SHAPES:
            g = make_valid(Polygon(metres(row['ring']), [metres(h) for h in row.get('holes', []) if len(h) > 2]))
        elif kind in LINES:
            g = LineString(metres(row['line']))
        else:
            g = Point(metres([row['at']])[0])
        hit = [cuts[k] for k in tree.query(g) if cuts[k].buffer(-0.02).intersects(g)]
        if not hit:
            out.append(row)
            continue
        left = g
        for one in hit:
            left = left.difference(one)
        was = g.area if kind in SHAPES else g.length if kind in LINES else 1
        now = left.area if kind in SHAPES else left.length if kind in LINES else 0 if left.is_empty else 1
        if was - now < 0.05:
            out.append(row)
            continue
        tally[kind] = tally.get(kind, 0) + was - now
        # An arrow, a bay or a car is there or it is not.
        if kind in PLACES or kind == 'arrows':
            if now > was / 2:
                out.append(row)
            continue
        if kind in LINES:
            for part in lines(left):
                if part.length > (0.3 if kind == 'paint' else 0.8):
                    out.append({**row, 'line': [*lonlat(part.simplify(0.02).coords)]})
            continue
        # What is narrower than a foot after the cut was the ragged edge of what the hand traced.
        parts = sorted((p for g in polygons(make_valid(left)) for p in polygons(g.buffer(-0.15, join_style=2).buffer(0.15, join_style=2, mitre_limit=2).intersection(g))), key=lambda p: -p.area)
        for n, part in enumerate(p for p in parts if p.area > 1.5):
            part = part.simplify(0.05)
            new = {**row, 'ring': ring(list(part.exterior.coords))}
            new.pop('holes', None)
            holes = [ring(list(r.coords)) for r in part.interiors if Polygon(r).area > 0.3]
            if holes:
                new['holes'] = holes
            if 'area' in row:
                new['area'] = round(part.area, 1)
            if 'id' in row and n:
                # A piece that is cut a second time already has a piece called b.
                letters = (f'{letter}{again}' for again in ('', *range(1, 99)) for letter in 'bcdefghijklmnopqrstuvwxyz')
                new['id'] = next(name for name in (f"{row['id']}-{one}" for one in letters) if name not in names)
                names.add(new['id'])
            out.append(new)
    return out


# Pieces much darker than the streets they meet that are so in the sun too: laid anew. By a place in each.
LAID_ANEW = ((-278, -1998), (594, -632), (370, -665), (892, -19), (-72, -1602), (96, -1584), (-125, -1651), (7, -1100))
# And two that lie in the shade of oaks by a look, though they are not so much darker.
SHADED = ((-17, 1077), (-267, 579))
CHANNELS = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
GRAY = np.array([0.3, 0.59, 0.11])


def even(rows):
    """The streets' tones without the slabs and the seams: what each piece shows, brought nearer to what it meets."""
    rows = [{**row, **({'color': row['read'], 'tone': row['was']} if 'read' in row else {})} for row in rows]
    for row in rows:
        row.pop('read', None), row.pop('was', None)
    shapes = [make_valid(Polygon(metres(r['ring']), [metres(h) for h in r.get('holes', []) if len(h) > 2])) for r in rows]
    tree = STRtree(shapes)
    beside = [{} for _ in rows]
    for i, p in enumerate(shapes):
        for j in tree.query(p.buffer(0.4)):
            if j > i and rows[i].get('surface') == rows[j].get('surface'):
                shared = p.buffer(0.4).intersection(shapes[j].buffer(0.4)).area
                if shared > 2:
                    beside[i][j] = beside[j][i] = shared
    was = np.array([CHANNELS(r['color']) for r in rows])
    tone = was.copy()
    at = lambda places, p: any(p.distance(Point(q)) < 1 for q in places)
    for i, p in enumerate(shapes):
        if rows[i].get('surface') != 'asphalt' or not beside[i] or at(LAID_ANEW, p):
            continue
        near = np.average([was[j] for j in beside[i]], axis=0, weights=[shapes[j].area for j in beside[i]])
        if at(SHADED, p) or (near - was[i]) @ GRAY > 44 and all(was[j] @ GRAY > was[i] @ GRAY + 9 for j in beside[i]):
            tone[i] = near
            rows[i]['shade'] = True
    read = tone.copy()
    # A long street read in the sun is as it is: two that were laid at different times do differ. The small pieces at the corners give way.
    give = np.array([[np.interp(p.area, (300, 1000), (11, 3))] for p in shapes])
    for _ in range(14):
        new = tone.copy()
        for i, near in enumerate(beside):
            near = {j: w for j, w in near.items() if abs((read[j] - read[i]) @ GRAY) < 28}
            if near and rows[i].get('surface') == 'asphalt':
                new[i] = (tone[i] + np.average([tone[j] for j in near], axis=0, weights=list(near.values()))) / 2
        tone = read + np.clip(new - read, -give, give)
    for i, row in enumerate(rows):
        color = '#' + ''.join(f'{round(v):02x}' for v in tone[i])
        if color != row['color']:
            row.update(read=row['color'], was=row.get('tone'), color=color)
            if row.pop('shade', None):
                row['tone'] = 'beside'
        row.pop('shade', None)
    return rows


def counted(body):
    """The text of a file with the numbers at its head as many as the rows below: they are what a reader sees first."""
    data = json.loads(body)
    rows = lambda v: v if isinstance(v, list) else v.get('rows', [])
    counts = dict(data['counts'])
    for key, was in counts.items():
        if key in ('use', 'surface'):
            tally = Counter(r.get(key) for r in rows(data['paving']) if r.get(key))
        elif key in data and isinstance(was, dict):
            tally = Counter(r.get('confidence') for r in rows(data[key]))
            tally = {k: tally.get(k, 0) for k in [*was, *(k for k in tally if k and k not in was)]}
        else:
            tally = len(rows(data[key])) if key in data else was
        counts[key] = dict(sorted(tally.items(), key=lambda kv: -kv[1])) if isinstance(tally, Counter) else tally
    at = body.index('{', body.index('"counts": '))
    end = json.JSONDecoder().raw_decode(body, at)[1]
    wide = '\n' in body[at:end]
    text = json.dumps(counts, ensure_ascii=False, indent=1 if wide else None)
    return body[:at] + (text.replace('\n', '\n ') if wide else text) + body[end:]


def main():
    cuts = places()
    tally = {}
    for name, kinds in (('grounds-2026.json', ('paving', 'stalls', 'bays', 'cars')), ('streets-2026.json', ('roads', 'kerbs', 'sidewalks', 'paths', 'paint', 'arrows'))):
        path = DATA / name
        text = path.read_text().split('\n')
        # Every row stands in a line of its own, under the line that names its list: only the lines of the rows that change are written anew.
        for kind in kinds:
            start = next((n for n, line in enumerate(text) if line.lstrip().startswith(f'"{kind}": ') and line.endswith('[')), None)
            if start is None:
                continue
            end = next(n for n in range(start + 1, len(text)) if text[n].lstrip().startswith(']'))
            lines_ = text[start + 1:end]
            pad = lines_[0][: len(lines_[0]) - len(lines_[0].lstrip())]
            tight = '","' in lines_[0] or '":[' in lines_[0]
            rows = [json.loads(line.rstrip(',')) for line in lines_]
            kept = {id(row): line.rstrip(',') for row, line in zip(rows, lines_)}
            new = cut(rows, kind, cuts, tally)
            if kind == 'roads':
                new = even(new)
            text[start + 1:end] = [line + (',' if n + 1 < len(new) else '') for n, line in enumerate(kept.get(id(row)) or pad + json.dumps(row, ensure_ascii=False, separators=(',', ':') if tight else (', ', ': ')) for row in new)]
        body = '\n'.join(text)
        path.write_text(counted(body))
    print(f'{len(cuts)} places and beds traced by hand, cut away: ' + ', '.join(f'{v:.0f} {"m2" if k in SHAPES else "m" if k in LINES else ""} of {k}' for k, v in tally.items()))


if __name__ == '__main__':
    main()
