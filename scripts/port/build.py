"""Build data/port/port.json: the far shores, the ship channel and the berths, from NOAA's chart.

    python scripts/port/build.py <US5TPAHI.000> <US5TPAGI.000> public/atlas.json data/port/port.json \
        --zip <US5TPAHI.zip> --zip <US5TPAGI.zip> --acquired 2026-12-21

`npm run catalog` (scripts/compile-port.mjs) checks it and writes the ignored public/port.json.

The two inputs are NOAA electronic navigational chart cells (S-57), downloaded from
https://charts.noaa.gov/ENCs/ and kept out of Git. The output is WGS84 [longitude, latitude]
and is small enough to publish. It is a derived picture of the port and is NOT FOR NAVIGATION.

The far shores are the chart's land, not OpenStreetMap's coastline: Overpass could not be reached
from the machine this was built on (every connection was reset), so no OpenStreetMap coastline
beyond Davis Islands was read. The chart's own warning applies: its shoreline may be more than
twenty years old.

What is taken from the chart:
  LNDARE   land, for Harbour Island and the mainland and port shores (Davis Islands' own land is
           the atlas's, from OpenStreetMap, and is left out here)
  DRGARE   the dredged areas of Cut C, Cut D, Sparkman Channel, its turning basin and Ybor
           Channel, where ships go; and of Seddon and Garrison Channels, where they do not
  LIGHTS   the lit marks

What is worked out here and is the atlas's own:
  the line a ship keeps to   the boundary between the chart's two inner quarters of each channel
  where a ship is turned     the point of the turning basin's dredged water farthest from the
                             land and from the ships at the cruise berths
  the berths                 placed against the charted wall where the channel passes it
                             (see BERTHS below); the chart does not give them

Needs shapely and pyogrio (with GDAL's S57 driver).
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path

os.environ['OGR_S57_OPTIONS'] = 'RETURN_PRIMITIVES=OFF,RETURN_LINKAGES=OFF,LNAM_REFS=ON,UPDATES=APPLY'

import shapely
from pyogrio.raw import read
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, unary_union

# West, south, east, north. The east edge is the edge of the chart cell.
WINDOW = (-82.4800, 27.8920, -82.4250, 27.9580)
# Metres to a degree at the scene's origin: the same numbers as src/atlas/geo.ts.
MX, MZ = 98432.57, 110818.18

# The channels a ship goes up, south to north, by the chart's own names.
ROUTE = ['Hillsborough Bay, Cut C Channel', 'Hillsborough Bay, Cut D Channel', 'Lower Sparkman Channel', 'Upper Sparkman Channel', 'Ybor Channel']
# Dredged water a ship may be in, beside those.
BASIN = ['Upper Sparkman Channel Turning Basin', 'Upper Sparkman Channel Turning Channel', 'Ybor / Upper Sparkman Channel Turning Basin Widener']
POCKETS = ['Tampa Harbor, Cut D channel, Berth 219', 'Tampa Harbor, Sparkman Channel, East Side Port', 'Ybor Turning Basin Port Dock']
# Dredged water no ship is ever given: the owner's brief rules out Seddon Channel.
BARRED = ['Seddon Channel', 'Seddon Channel Turning Basin', 'Garrison Channel']
QUARTERS = ('LOQ', 'LIQ', 'RIQ', 'ROQ')

# How long and how wide what lies at a berth is, in metres: src/atlas/life/models.ts and shipping.ts.
SIZE = {'cruise': (280, 32), 'freighter': (180, 28), 'tanker': (183, 32), 'tow': (107, 16)}
# Where the berths are put: the kind, a name, the chart's dredged channel it lies on, how far
# along that channel's line its middle is (0 at the line's southern end, 1 at its northern), and
# the bank, to the left or the right of someone looking along the line from its southern end.
# A ship lies with her bow toward the line's southern end, the way out, unless `bow` says 'up'.
#
# The cruise berths are on the west wall of Ybor Channel and on the north wall of the turning
# channel beside the basin, the walls along Channelside Drive where the port's cruise terminals
# stand. The working berths are on Hookers Point: one on Sparkman Channel, one at the two charted
# bulk liquid dolphins on Cut D, and one north of them. The chart gives none of these places as
# berths. They are the atlas's placement against the charted wall, and no survey of the terminals.
BERTHS = [
    dict(id='cruise-1', kind='cruise', name='Cruise berth, Ybor Channel (south)', channel='Ybor Channel', along=0.258, bank='left'),
    dict(id='cruise-2', kind='cruise', name='Cruise berth, Ybor Channel (north)', channel='Ybor Channel', along=0.496, bank='left'),
    dict(id='cruise-3', kind='cruise', name='Cruise berth, turning basin', channel='Upper Sparkman Channel Turning Channel', along=0.253, bank='left', bow='up', out=(190, 380)),
    dict(id='freighter-1', kind='freighter', name='Hookers Point, Sparkman Channel', channel='Lower Sparkman Channel', along=0.52, bank='right'),
    dict(id='tanker-1', kind='tanker', name='Hookers Point, Cut D (the bulk liquid dolphins)', channel='Hillsborough Bay, Cut D Channel', along=0.425, bank='right'),
    dict(id='tow-1', kind='tow', name='Hookers Point, Cut D (north)', channel='Hillsborough Bay, Cut D Channel', along=0.6, bank='right'),
]
# How far off the wall a ship's side lies, in metres.
FENDER = 5


def layer(path, name):
    try:
        meta, _, geom, fields = read(path, layer=name)
    except Exception:
        return []
    names = list(meta['fields'])
    shapes = shapely.from_wkb(geom)
    return [(shapes[i], {n: fields[k][i] for k, n in enumerate(names)}) for i in range(len(shapes))]


def text(value):
    return None if value is None or (isinstance(value, float) and math.isnan(value)) else str(value)


def metres(geometry):
    """A geometry in degrees as scene metres, x east and y NORTH (so areas and lengths are true)."""
    return shapely.transform(geometry, lambda c: c * [MX, MZ])


def degrees(geometry):
    return shapely.transform(geometry, lambda c: c / [MX, MZ])


def ring(coords, places=6):
    out = [[round(x, places), round(y, places)] for x, y in coords]
    return [p for i, p in enumerate(out) if i == 0 or p != out[i - 1]]


def polygons(geometry):
    if geometry.is_empty:
        return []
    if geometry.geom_type == 'Polygon':
        return [geometry]
    return [g for g in getattr(geometry, 'geoms', []) for g in polygons(g)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cells', nargs=2)
    ap.add_argument('atlas')
    ap.add_argument('out')
    ap.add_argument('--zip', action='append', default=[])
    ap.add_argument('--acquired', required=True)
    args = ap.parse_args()
    window = box(*WINDOW)

    # ---------------------------------------------------------------------------------------
    # Sources.
    # ---------------------------------------------------------------------------------------
    sources = []
    for i, cell in enumerate(args.cells):
        meta, _, _, fields = read(cell, layer='DSID')
        d = {n: fields[k][0] for k, n in enumerate(meta['fields'])}
        name = str(d['DSID_DSNM']).split('.')[0]
        record = dict(
            cell=name,
            title='NOAA electronic navigational chart ' + name + ' (Tampa), 1:' + str(int(d['DSPM_CSCL'])),
            edition=int(d['DSID_EDTN']),
            update=int(d['DSID_UPDN']),
            issued=f"{d['DSID_ISDT'][:4]}-{d['DSID_ISDT'][4:6]}-{d['DSID_ISDT'][6:]}",
            url=f'https://charts.noaa.gov/ENCs/{name}.zip',
            acquired=args.acquired,
        )
        if i < len(args.zip):
            record['sha256'] = hashlib.sha256(Path(args.zip[i]).read_bytes()).hexdigest()
        sources.append(record)

    # ---------------------------------------------------------------------------------------
    # The far shores.
    # ---------------------------------------------------------------------------------------
    atlas = json.loads(Path(args.atlas).read_text())
    island = unary_union([Polygon(r) for r in atlas['land']]).buffer(40 / MX)
    land = []
    for cell in args.cells:
        for g, f in layer(cell, 'LNDARE'):
            for p in polygons(g):
                land.append((p, text(f.get('OBJNAM'))))
    # The cells meet along a parallel: land that crosses it is one land.
    names = [(p.representative_point(), n) for p, n in land if n]
    fused = unary_union([p.buffer(2e-6) for p, _ in land]).buffer(-2e-6).intersection(window)
    shores = []
    for p in polygons(fused):
        # Davis Islands is the atlas's own, from OpenStreetMap: the chart's is left out.
        if p.intersection(island).area > 0.5 * p.area:
            continue
        m = metres(p)
        if m.area < 600:
            continue
        m = m.simplify(1.2)
        holes = [h for h in m.interiors if Polygon(h).area > 500]
        back = degrees(Polygon(m.exterior, holes))
        name = next((n for at, n in names if back.contains(at)), None)
        shores.append(dict(area=m.area, name=name, rings=[ring(back.exterior.coords)] + [ring(h.coords) for h in back.interiors], shape=back))
    shores.sort(key=lambda s: -s['area'])
    for i, s in enumerate(shores):
        s['id'] = 'mainland' if i == 0 else (s['name'] or f'land-{i}').lower().replace(' ', '-')
        if i == 0 and not s['name']:
            s['name'] = 'Tampa: the mainland and Hookers Point'
    dry = unary_union([s['shape'] for s in shores])

    # ---------------------------------------------------------------------------------------
    # The dredged water, and the line down the middle of it.
    # ---------------------------------------------------------------------------------------
    dredged = []
    for cell in args.cells:
        for g, f in layer(cell, 'DRGARE'):
            dredged.append((g, text(f.get('OBJNAM')) or '', f.get('DRVAL1')))

    def parts(base):
        found = {}
        for g, n, depth in dredged:
            if n == base:
                found.setdefault('', []).append((g, depth))
            elif n.startswith(base + ' ') and n[len(base) + 1:] in QUARTERS:
                found.setdefault(n[len(base) + 1:], []).append((g, depth))
        return found

    def area(base):
        found = parts(base)
        shapes = [g for group in found.values() for g, _ in group]
        depths = [d for group in found.values() for _, d in group if d is not None and not math.isnan(d)]
        whole = unary_union([s.buffer(1e-7) for s in shapes]).buffer(-1e-7).intersection(window)
        return whole, (round(min(depths), 1) if depths else None)

    def middle(base):
        found = parts(base)
        left = unary_union([g for g, _ in found['LIQ']])
        right = unary_union([g for g, _ in found['RIQ']])
        line = left.intersection(right)
        if line.geom_type != 'LineString':
            line = linemerge(line)
        if line.geom_type != 'LineString':
            raise SystemExit(f'The two inner quarters of {base} do not meet in one line')
        coords = list(line.coords)
        return coords if coords[0][1] < coords[-1][1] else coords[::-1]

    lines = {base: middle(base) for base in ROUTE + [b['channel'] for b in BERTHS if b['channel'] not in ROUTE]}
    chain = []
    for base in ROUTE:
        for c in lines[base]:
            if not chain or math.hypot((c[0] - chain[-1][0]) * MX, (c[1] - chain[-1][1]) * MZ) > 15:
                chain.append(c)
    route = LineString(chain).intersection(window)
    if route.geom_type != 'LineString':
        raise SystemExit('The channel line leaves the window more than once')
    # It stops short of the head of Ybor Channel: no ship's middle goes to the wall.
    rm = metres(route)
    rm = LineString([rm.interpolate(d) for d in [0] + [rm.project(Point(c)) for c in rm.coords[1:-1]] + [rm.length - 170]])
    route = degrees(rm)

    def pieces(bases):
        out = []
        for base in bases:
            whole, depth = area(base)
            for p in polygons(whole):
                m = metres(p).simplify(0.5)
                # Merging the chart's quarters leaves slivers along their seams: they are no water a ship is in.
                if m.area < 50 or m.geom_type != 'Polygon':
                    continue
                out.append(dict(name=base, depth=depth, ring=ring(degrees(m).exterior.coords)))
        return out

    areas = pieces(ROUTE + BASIN + POCKETS)
    barred = pieces(BARRED)

    # ---------------------------------------------------------------------------------------
    # The berths: against the charted wall, on the bank named, where the channel passes it.
    # ---------------------------------------------------------------------------------------
    dry_m = metres(dry)
    berths, hulls = [], []
    for b in BERTHS:
        long, beam = SIZE[b['kind']]
        line = metres(LineString(lines[b['channel']]))
        d = b['along'] * line.length

        def wall(at):
            """The wall abeam of a point of the line: the first land met going out from it on the berth's bank."""
            p, q = line.interpolate(max(0, at - 5)), line.interpolate(min(line.length, at + 5))
            ux, uy = q.x - p.x, q.y - p.y
            n = math.hypot(ux, uy)
            ux, uy = ux / n, uy / n
            sx, sy = (uy, -ux) if b['bank'] == 'right' else (-uy, ux)
            o = line.interpolate(at)
            for step in range(10, 4000):
                r = step / 10
                if dry_m.contains(Point(o.x + sx * r, o.y + sy * r)):
                    return (o.x + sx * r, o.y + sy * r), (sx, sy)
            raise SystemExit(f"No wall found for {b['id']}")

        fore, _ = wall(d - long * 0.4)
        aft, _ = wall(d + long * 0.4)
        mid, (sx, sy) = wall(d)
        # She lies along the wall, her bow the way she will leave.
        wx, wy = (fore[0] - aft[0], fore[1] - aft[1]) if b.get('bow') != 'up' else (aft[0] - fore[0], aft[1] - fore[1])
        n = math.hypot(wx, wy)
        wx, wy = wx / n, wy / n
        bearing = (math.degrees(math.atan2(wx, wy)) + 360) % 360
        # Off the wall by half her beam and a fender, and farther if any of her would be ashore.
        off = beam / 2 + FENDER
        while True:
            cx, cy = (fore[0] + aft[0]) / 2 - sx * off, (fore[1] + aft[1]) / 2 - sy * off
            hull = Polygon([
                (cx + wx * long / 2 + wy * beam / 2, cy + wy * long / 2 - wx * beam / 2),
                (cx + wx * long / 2 - wy * beam / 2, cy + wy * long / 2 + wx * beam / 2),
                (cx - wx * long / 2 - wy * beam / 2, cy - wy * long / 2 + wx * beam / 2),
                (cx - wx * long / 2 + wy * beam / 2, cy - wy * long / 2 - wx * beam / 2),
            ])
            if hull.distance(dry_m) >= FENDER - 1.5 or off > 120:
                break
            off += 1
        berth = dict(id=b['id'], name=b['name'], kind=b['kind'], ship=[round(cx / MX, 6), round(cy / MZ, 6)], bearing=round(bearing, 1))
        if 'out' in b:
            # A berth that is not beside the ships' line: she goes ahead along her wall, then across to the line this far short of where it is nearest.
            ahead, short = b['out']
            join = rm.interpolate(rm.project(Point(cx, cy)) - short)
            berth['out'] = [[round((cx + wx * ahead) / MX, 6), round((cy + wy * ahead) / MZ, 6)], [round(join.x / MX, 6), round(join.y / MZ, 6)]]
        berths.append(berth)
        hulls.append(hull)
        print(f"{b['id']}: {berth['ship']} bearing {berth['bearing']} off the wall {off:.0f} m, {hull.distance(dry_m):.1f} m clear")

    # Where a cruise ship is turned: the dredged water of the basin that is farthest from the land
    # and from the ships at the cruise berths.
    basin = metres(unary_union([area(base)[0] for base in BASIN + ['Upper Sparkman Channel']]))
    hard = unary_union([dry_m] + [h for h, b in zip(hulls, BERTHS) if b['kind'] == 'cruise'])
    best, swing_radius = None, 0
    x0, y0, x1, y1 = basin.bounds
    for i in range(int((x1 - x0) / 4)):
        for j in range(int((y1 - y0) / 4)):
            at = Point(x0 + i * 4, y0 + j * 4)
            if basin.contains(at):
                clear = at.distance(hard)
                if clear > swing_radius:
                    best, swing_radius = at, clear
    swing = [round(best.x / MX, 6), round(best.y / MZ, 6)]

    # ---------------------------------------------------------------------------------------
    # The lit marks: over the water or at its edge, red, green or white.
    # ---------------------------------------------------------------------------------------
    marks, seen = [], set()
    colours = {'1': 'white', '3': 'red', '4': 'green'}
    inland = dry.buffer(-30 / MX)
    for cell in args.cells:
        for g, f in layer(cell, 'LIGHTS'):
            code = f.get('COLOUR')
            code = [str(c) for c in code] if code is not None and not isinstance(code, str) else [str(code)]
            colour = next((colours[c] for c in code if c in colours), None)
            key = (round(g.x, 5), round(g.y, 5))
            if not colour or key in seen or not window.contains(g) or inland.contains(g) or island.buffer(-60 / MX).contains(g):
                continue
            seen.add(key)
            height = f.get('HEIGHT')
            mark = dict(at=[round(g.x, 6), round(g.y, 6)], colour=colour)
            if height is not None and not math.isnan(height):
                mark['height'] = round(float(height), 1)
            marks.append(mark)
    marks.sort(key=lambda m: (m['at'][1], m['at'][0]))

    out = dict(
        license='Derived from NOAA electronic navigational charts, a work of the United States Government, free to use and redistribute. Not an official NOAA product, not for navigation, and no substitute for the charts at https://charts.noaa.gov. The berths, the line ships keep to and where they turn are the atlas’s own.',
        sources=sources,
        window=list(WINDOW),
        shores=[dict(id=s['id'], **({'name': s['name']} if s['name'] else {}), rings=s['rings']) for s in shores],
        channel=dict(areas=areas, barred=barred, line=ring(route.coords), swing=swing),
        berths=berths,
        marks=marks,
    )
    Path(args.out).write_text(json.dumps(out, separators=(',', ':')) + '\n')
    points = sum(len(r) for s in out['shores'] for r in s['rings'])
    print(f"{len(shores)} shores with {points} points; {len(areas)} dredged areas; line of {len(out['channel']['line'])} points, {rm.length:.0f} m; {swing_radius:.0f} m clear all round where a cruise ship turns, at {swing}; {len(marks)} lights; {Path(args.out).stat().st_size} bytes")
    for s in out['shores']:
        print('  ', s['id'], s.get('name'), [len(r) for r in s['rings']])


if __name__ == '__main__':
    main()
