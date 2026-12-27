"""The paved ground of the airfield: runways, taxiways, ramps, tie-downs, helipads and the throats before the hangars.

  python scripts/scene/airfield.py        data/scene/airfield-2026.json

There is no tree on the field and hardly any shade, so what the photograph shows is the ground itself: grass is far warmer
there than asphalt or concrete of any age (the share by which its red outweighs its blue), and the two do not meet. The
edge between them is followed at 0.25 m and smoothed by a hand. Yellow paint is as warm as grass: the bars at which an
aircraft holds short would cut the taxiway in two, and are closed by the list of where they are.

The field was paved at different times. Where one pavement is lighter or darker than the most of it over more than 200 square
meters it is a piece of its own: five tones in all, each the middle of its own cells. No two pieces overlap.

The map has long drawn the runways and the taxiways from OpenStreetMap, as strips of one width. What is written here lies over
those. The paint is not read by the machine: the T of each tie-down, the lane that service cars keep to, the line where the
ramp ends for those on foot and the circles of the helipads were set down by eye on the photograph at 7 pixels a meter.
"""
import json
import math
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt
from shapely.geometry import Polygon
from shapely.ops import unary_union
from skimage.measure import find_contours

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import lidar as L  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'data/scene/airfield-2026.json'
X0, Z0, X1, Z1, CELL = 330, 200, 1210, 1310, 0.25
# Inside the fence, clear of the shore, of the terminal's garden and of the hangars' back yards.
FIELD = [(903, 222), (1010, 205), (1040, 330), (1078, 352), (1100, 410), (1108, 440), (1135, 570), (1195, 590), (1198, 625), (1206, 700), (1206, 735), (1122, 748), (1140, 1000), (1125, 1032),
         (1090, 1036), (1038, 1046), (1036, 1062), (1008, 1062), (1007.5, 1081), (1000.5, 1081), (998.5, 1046), (985, 1046), (976, 1062), (972, 1060), (898, 1054), (899, 1060), (905, 1062), (898, 1082), (862, 1078),
         (864, 1062), (845, 1060), (828, 1046), (822, 1050), (806, 1034.5), (795, 1036), (786, 1040), (765, 1040), (764, 1034), (741, 1034), (731, 1037), (716, 1026), (700, 1020), (640, 1034),
         (612, 1050), (585, 1075), (520, 1155), (460, 1235), (430, 1275), (400, 1300), (335, 1305), (335, 1200), (400, 1130), (560, 890), (630, 800), (780, 600), (905, 440), (935, 400)]
# Where a holding line is painted across.
HELD = [(934, 228, 942, 252), (942, 405, 958, 418), (1060, 374, 1078, 392), (1026, 436, 1044, 488), (954, 526, 976, 542), (802, 706, 822, 740), (990, 728, 1003, 758), (1028, 1022, 1040, 1046), (1094, 1012, 1112, 1036), (575, 1022, 592, 1036), (450, 1160, 482, 1182), (396, 1225, 424, 1256)]
# The paint, by eye. The lane of the service cars, a pair of short dashes at every place; the edge of the ground where only
# aircraft go, one line whole and one broken; and the T of each tie-down: where its bar lies, and where its stem ends.
LANES = [
    [(742, 990.2), (754.5, 988.7), (767, 987), (779, 985.6), (791.3, 984.2), (802.5, 982.8)],
    [(696, 991), (707, 997), (718.5, 1001), (731, 1002.7), (743.5, 1002), (756, 1000.6), (768, 999), (780, 997.5), (792, 996), (804.5, 995.4), (816, 997.5), (827.5, 1002), (837.5, 1008.8), (847.3, 1016), (857, 1023.5), (867, 1030.4), (877, 1036.5),
     (888, 1042), (899, 1046.5), (911, 1049.8), (923, 1052), (935, 1053.3), (947.5, 1053), (959.5, 1052), (971.5, 1050.7)],
    [(931.5, 1041.2), (942.5, 1041.4), (955, 1040.6), (967, 1039.3), (979, 1037.9), (991, 1036.5)],
]
EDGE = [(720, 1010.4), (731, 1011.3), (745, 1010.3), (760, 1008.2), (780, 1005.6), (797, 1003.9), (806, 1004), (813, 1005.2), (820, 1008), (828, 1012.4), (840, 1020.4), (852, 1029.4), (865, 1038.6), (878, 1046), (890, 1051.5)]
TIES = [((751, 977.2), (750.6, 971.8)), ((764.5, 975.6), (764, 970.5)), ((778.2, 973.9), (777.6, 968.8)), ((791.8, 972.2), (791.2, 967)),
        ((739.5, 881.5), (740.3, 886.3)), ((753.3, 880.6), (754, 885.5)), ((780, 875.7), (780.8, 880.8)), ((794, 874.4), (794.7, 879.4)), ((821, 871), (821.8, 876.2)),
        ((760.5, 892.8), (760, 887.6)), ((774.5, 891.3), (774, 886.2)), ((788, 889.6), (787.4, 884.5)),
        ((730.4, 935.6), (729.8, 930)), ((742.5, 934.3), (742, 928.6)), ((792.4, 930.4), (791.8, 924.8)), ((773.2, 916.6), (774, 921.8)), ((718, 916), (718.8, 921)),
        ((944.6, 1030.2), (944, 1025.6)), ((958.2, 1028.4), (957.6, 1023.6)), ((985.6, 1025.2), (985, 1020.4))]
PADS = [((647, 1005.4), 6.9), ((658.9, 989.5), 6.9), ((674.8, 1001.3), 6.9)]
LINES = [((938, 1034), (992, 1027.6), 0.2, 'white'), ((736, 963.4), (802, 955.6), 0.15, 'white'), ((734, 893.6), (828, 883), 0.18, 'white'), ((734, 869.6), (826, 859.4), 0.18, 'white')]
FROM = {'source': 'county-aerial-2023', 'date': '2022-12', 'confidence': 'measured'}


def place(p):
    lon, lat = L.lonlat_of(np.array([p[0]]), np.array([p[1]]))
    return [round(float(lon[0]), 7), round(float(lat[0]), 7)]


def disc(r):
    k = int(round(r / CELL))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))


def cells(x, z):
    return int((z - Z0) / CELL), int((x - X0) / CELL)


def drop(m, least, value):
    """Sets the patches of a mask smaller than `least` square meters to `value`."""
    n, label, stats, _ = cv2.connectedComponentsWithStats((m if value == 0 else 1 - m).astype(np.uint8), connectivity=4)
    small = [i for i in range(1, n) if stats[i, 4] * CELL * CELL < least]
    m[np.isin(label, small)] = value
    return m


def paved(picture):
    inside = np.zeros(picture.shape[:2], np.uint8)
    cv2.fillPoly(inside, [np.array([((x - X0) / CELL, (z - Z0) / CELL) for x, z in FIELD]).astype(np.int32)], 1)
    f = cv2.GaussianBlur(picture, (0, 0), 1.2).astype(np.float32) + 2
    whole = f.sum(2)
    green, warm = (2 * f[..., 1] - f[..., 0] - f[..., 2]) / whole, (f[..., 0] - f[..., 2]) / whole
    m = ((warm < 0.088) & (green < 0.075) & (inside > 0)).astype(np.uint8)
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, disc(0.75)), cv2.MORPH_OPEN, disc(1))
    for x0, z0, x1, z1 in HELD:
        (j0, i0), (j1, i1) = cells(x0 - 6, z0 - 6), cells(x1 + 6, z1 + 6)
        part = cv2.morphologyEx(m[j0:j1, i0:i1], cv2.MORPH_CLOSE, disc(2.5))
        k = int(4 / CELL)
        m[j0 + k:j1 - k, i0 + k:i1 - k] = part[k:-k, k:-k]
    return drop(drop(m, 60, 0), 14, 1)


def shapes(m, least, by=0.16, soft=1.6):
    """The outlines of a mask, smoothed: polygons with their holes."""
    f = cv2.GaussianBlur(np.pad(m.astype(np.float32), 3), (0, 0), soft)
    rings = [Polygon([(X0 + (c[1] - 2.5) * CELL, Z0 + (c[0] - 2.5) * CELL) for c in line]) for line in find_contours(f, 0.5) if len(line) > 12]
    rings = sorted((r.buffer(0) for r in rings), key=lambda r: -r.area)
    out = []
    for r in rings:
        within = [k for k, o in enumerate(out) if o[0].contains(r.representative_point()) and not any(h.contains(r.representative_point()) for h in o[1])]
        if within:
            out[within[-1]][1].append(r)
        elif r.area >= least:
            out.append((r, []))
    done = []
    for outer, holes in out:
        p = Polygon(outer.exterior, [h.exterior for h in holes if h.geom_type == 'Polygon' and h.area > 3]).simplify(by)
        p = p if p.is_valid else p.buffer(0)
        done += [q for q in getattr(p, 'geoms', [p]) if q.area >= least]
    return done


def roofs():
    """The cells under and just round a roof."""
    out = np.zeros((round((Z1 - Z0) / CELL), round((X1 - X0) / CELL)), np.uint8)
    for b in json.loads((OUT.parent / 'island-2026.json').read_text())['buildings']:
        x, z = L.scene(*np.array(b['footprint']['ring'], float).T)
        if x.max() > X0 and x.min() < X1 and z.max() > Z0 and z.min() < Z1:
            cv2.fillPoly(out, [np.column_stack([(x - X0) / CELL, (z - Z0) / CELL]).astype(np.int32)], 1)
    return cv2.dilate(out, disc(1))


def tones(picture, m, over):
    """The tone round every cell, with what is not the ground in the sun left out: roofs, paint, aircraft, and the shade, which is far darker than any pavement here."""
    f = picture.astype(np.float32)
    light, warm = f.mean(2), (f[..., 0] - f[..., 2]) / (f.sum(2) + 6)
    use = ((m > 0) & (over == 0) & (light > 128) & (light < 212) & (warm < 0.085)).astype(np.float32)
    weight = cv2.GaussianBlur(use, (0, 0), 7)
    tone = cv2.GaussianBlur(f * use[..., None], (0, 0), 7) / np.maximum(weight, 1e-3)[..., None]
    # What lies in the shade of a hangar goes on as it is beside it.
    near = distance_transform_edt(weight < 0.15, return_distances=False, return_indices=True)
    return tone[near[0], near[1]], use


def main():
    big = aerial.load(X0, Z0, X1, Z1)
    picture = cv2.resize(big, (round((X1 - X0) / CELL), round((Z1 - Z0) / CELL)), interpolation=cv2.INTER_AREA)
    m = paved(picture)
    tone, use = tones(picture, m, roofs())
    light = tone.mean(2)
    on = m > 0
    # The five tones: the middles that most of the cells lie near.
    steps = 5
    sample = light[on][:: max(1, on.sum() // 40000)].astype(np.float32).reshape(-1, 1)
    _, _, middles = cv2.kmeans(sample, steps, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 60, 0.1), 6, cv2.KMEANS_PP_CENTERS)
    label = np.abs(light[..., None] - np.sort(middles.ravel())).argmin(2)
    share = np.stack([cv2.GaussianBlur(((label == k) & on).astype(np.float32), (0, 0), 9) for k in range(steps)])
    label = np.where(on, share.argmax(0), -1)
    # A stain in a pavement is no pavement of its own: it takes the tone of what is round it.
    for _ in range(2):
        kept = np.zeros(m.shape, np.uint8)
        for k in range(steps):
            kept |= drop((label == k).astype(np.uint8), 200, 0)
        near = distance_transform_edt(kept == 0, return_distances=False, return_indices=True)
        label = np.where(on, label[near[0], near[1]], -1)
    usual = int(np.bincount(label[on]).argmax())
    rows = []

    def hexed(mask):
        read = picture[mask & (use > 0)]
        if len(read) < 100:
            return None
        return '#%02x%02x%02x' % tuple(int(round(v)) for v in np.median(read, 0))

    def add(p, color, kind):
        # The two runways stand a hand higher than the rest of the field, as the map has always drawn them.
        for q, where in ((p.difference(strips), kind), (p.intersection(strips), 'runway')):
            for one in getattr(q, 'geoms', [q]):
                if one.geom_type == 'Polygon' and one.area > 0.5:
                    write(one, color, where)

    def write(p, color, kind):
        # A splinter between two slabs whose corners fall together once they are written down.
        told = Polygon([place(c) for c in p.exterior.coords[:-1]])
        if p.area < 4.5 and (not told.is_valid or told.minimum_clearance < 4e-8):
            return
        x, z = p.representative_point().coords[0]
        rows.append({'id': f'air-{kind}-{round(x * 10)}-{round(z * 10)}', 'ring': [place(c) for c in p.exterior.coords[:-1]], **({'holes': [[place(c) for c in h.coords[:-1]] for h in p.interiors]} if p.interiors else {}),
                     'use': 'service', 'surface': 'concrete' if sum(int(color[i:i + 2], 16) for i in (1, 3, 5)) > 540 else 'asphalt', 'color': color, 'lies': kind, 'area': round(p.area, 1), **FROM})

    atlas = json.loads((OUT.parents[2] / 'public/atlas.json').read_text())
    strips = unary_union([Polygon(np.column_stack(L.scene(*np.array(a['p'], float).T))) for a in atlas['areas'] if a['kind'] == 'runway'])
    whole = shapes(m, 40)
    ground, apart = unary_union(whole), []
    for k in range(steps):
        if k == usual:
            continue
        for p in shapes(drop((label == k).astype(np.uint8), 200, 0), 200, 0.3, 3):
            p = p.intersection(ground).difference(unary_union(apart))
            for q in getattr(p, 'geoms', [p]):
                if q.geom_type == 'Polygon' and q.area > 60:
                    one = np.zeros(m.shape, np.uint8)
                    cv2.fillPoly(one, [np.array([((x - X0) / CELL, (z - Z0) / CELL) for x, z in q.exterior.coords]).astype(np.int32)], 1)
                    color = hexed((one > 0) & (label == k))
                    if color:
                        add(q, color, 'field')
                        apart.append(q)
    # The white squares that the helicopters come down on.
    for (x, z), _ in PADS:
        c, s = math.cos(math.radians(38)), math.sin(math.radians(38))
        pad = Polygon([(x + c * u - s * v, z + s * u + c * v) for u, v in ((-3.2, -2.9), (3.2, -2.9), (3.2, 2.9), (-3.2, 2.9))])
        add(pad, '#dcd6ca', 'field')
        apart.append(pad)
    rest = ground.difference(unary_union(apart))
    for p in getattr(rest, 'geoms', [rest]):
        if p.area > 0.5:
            add(p, hexed(label == usual), 'field')
    total = sum(p.area for p in whole)
    paint = []

    def stroke(a, b, wide=0.16, color='yellow'):
        paint.append({'line': [place(a), place(b)], 'width': wide, 'color': color})

    def along(line, step, each):
        """Calls `each` with a place on a line and the way it runs there, every `step` meters."""
        left = 0.0
        for (ax, az), (bx, bz) in zip(line, line[1:]):
            long = math.hypot(bx - ax, bz - az)
            c, s = (bx - ax) / long, (bz - az) / long
            while left < long:
                each((ax + c * left, az + s * left), (c, s))
                left += step
            left -= long

    for lane in LANES:
        for k, (x, z) in enumerate(lane):
            (ax, az), (bx, bz) = lane[max(0, k - 1)], lane[min(len(lane) - 1, k + 1)]
            c, s = ((bx - ax) / math.hypot(bx - ax, bz - az), (bz - az) / math.hypot(bx - ax, bz - az))
            for side in (-0.3, 0.3):
                stroke((x - c * 2.4 - s * side, z - s * 2.4 + c * side), (x + c * 2.4 - s * side, z + s * 2.4 + c * side))
    for a, b in zip(EDGE, EDGE[1:]):
        stroke(a, b, 0.17)
    along(EDGE, 2.0, lambda p, w: stroke((p[0] + w[1] * 0.45, p[1] - w[0] * 0.45), (p[0] + w[1] * 0.45 + w[0], p[1] - w[0] * 0.45 + w[1]), 0.17))
    for (x, z), (u, v) in TIES:
        long = math.hypot(u - x, v - z)
        c, s = (u - x) / long, (v - z) / long
        stroke((x + s * 3.4, z - c * 3.4), (x - s * 3.4, z + c * 3.4))
        stroke((x, z), (u, v))
    for (x, z), r in PADS:
        n = 28
        ring = [(x + r * math.cos(2 * math.pi * k / n), z + r * math.sin(2 * math.pi * k / n)) for k in range(n + 1)]
        for a, b in zip(ring, ring[1:]):
            stroke(a, b, 0.2)
    for a, b, wide, color in LINES:
        stroke(a, b, wide, color)
    head = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'The paved ground of the airfield today, by scripts/scene/airfield.py. `lies` is `field`, or `runway` on the two runways, which stand a hand higher. What other files say is paved inside `outline` is the same ground read a second time. Positions are GeoJSON WGS84 [longitude, latitude], widths in meters.',
        'sources': {'county-aerial-2023': {'title': 'Hillsborough County aerial photograph, 2023 service (flown November 2022 to January 2023)', 'url': 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials_2023_WGS/ImageServer', 'date': '2022-12', 'research': 'src-3207',
                                           'rights': 'Terms of reuse not stated: only positions and colors measured from it are kept.', 'method': 'Grass and pavement told apart by how far red outweighs blue, at 0.25 m; each tone is the middle of its own cells in the sun.'}},
    }
    row = lambda r: json.dumps(r, separators=(', ', ': '))
    text = json.dumps(head, indent=1)[:-2] + ',\n "outline": ' + json.dumps([place(p) for p in FIELD]) + ',\n "paving": [\n' + ',\n'.join('  ' + row(r) for r in rows) + '\n ],\n "paint": ' + json.dumps({**FROM, 'note': 'Set down by eye.'}, indent=1)[:-2].replace('\n', '\n ') + ',\n  "rows": [\n' + ',\n'.join('   ' + row(r) for r in paint) + '\n  ]\n }\n}\n'
    json.loads(text)
    OUT.write_text(text)
    print(len(rows), 'pieces', len(whole), 'of them whole', round(total), 'm2', sum(len(r['ring']) + sum(len(h) for h in r.get('holes', [])) for r in rows), 'corners')


if __name__ == '__main__':
    main()
