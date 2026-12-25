"""The outlines of the swimming pools, taken again from the lidar of January 2025.

  cd <the checkout that holds .local/scene>
  python <this checkout>/scripts/scene/basins.py          writes data/scene/basins-2026.json

grounds-2026.json found the pools by the blue of their water in the photograph, which gives each its place but often half its shape:
a pool in the shade, under a crown or with a dark finish came out as a rounded piece of itself. The pulses of the lidar are
swallowed by still water, and the deck round it sends all of them back, so a pool is a clean hole in the returns near the ground.
Where that hole is closed and compact and differs from the outline on file, it is written here, and scripts/compile-grounds.mjs lays
it over the other. The place, the color and the deck stay those of grounds-2026.json. Pools traced by hand are left alone.
"""
import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np
import shapely
from scipy.ndimage import gaussian_filter1d
from shapely.geometry import Polygon

sys.path.insert(0, str(Path(__file__).parent))
import barriers as BR  # noqa: E402

DATA = Path(__file__).resolve().parents[2] / 'data/scene'
CELL = 0.15
"""Pools whose hole is only a part of them, or runs on under a crown that let no pulse through: each was looked at on the photograph."""
PARTLY = {(-312.4, 460.2), (-310.0, -1080.5), (-277.9, -1267.8), (-247.4, -254.1), (-151.4, 1492.0), (-112.0, -1010.6), (-110.2, 1386.6), (-99.4, -1121.5), (-84.6, -1131.9),
          (41.9, 378.3), (187.0, 917.7), (197.7, 1348.9), (469.6, 237.9), (584.6, -149.3), (619.5, -268.6), (84.9, 1492.0), (-404.0, 986.0), (302.4, 305.4)}


def round_(k):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))


def hole(ring):
    """The hole in the returns near the ground that a pool on file lies in, or None where there is no closed one."""
    P = Polygon(ring).buffer(0)
    x0, z0, x1, z1 = P.bounds
    west, north, n = x0 - 9, z0 - 9, max(x1 - x0, z1 - z0) + 18
    s = BR.Square(west, north, west + n, north + n)
    N = int(n / CELL)
    seen = np.zeros((N, N), np.uint8)
    i, j = ((s.x - west) / CELL).astype(int), ((s.z - north) / CELL).astype(int)
    k = (i >= 0) & (i < N) & (j >= 0) & (j < N) & (s.h < 1.6)
    seen[j[k], i[k]] = 1
    none = (cv2.dilate(seen, round_(5)) == 0).astype(np.uint8)
    # Stray echoes from the water are filled, and thin leaks to the shaded ground beside it are cut.
    none = cv2.morphologyEx(cv2.morphologyEx(none, cv2.MORPH_CLOSE, round_(7)), cv2.MORPH_OPEN, round_(9))
    count, label = cv2.connectedComponents(none, connectivity=4)
    v, u = np.mgrid[0:N, 0:N]
    hit = np.bincount(label[shapely.contains_xy(P, west + (u + 0.5) * CELL, north + (v + 0.5) * CELL)], minlength=count)
    hit[0] = 0
    if hit.max() * CELL**2 < 0.3 * P.area:
        return None
    q = (label == hit.argmax()).astype(np.uint8)
    if q[0].any() or q[-1].any() or q[:, 0].any() or q[:, -1].any():
        return None
    line = max(cv2.findContours(cv2.dilate(q, round_(5)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea).reshape(-1, 2)
    if len(line) < 20:
        return None
    # The steps of the cells are evened out along the line.
    line = gaussian_filter1d(np.column_stack([west + (line[:, 0] + 0.5) * CELL, north + (line[:, 1] + 0.5) * CELL]), 2.2, axis=0, mode='wrap')
    H = Polygon(line).buffer(0)
    return H if H.geom_type == 'Polygon' and 5 < H.area < 140 else None


def main():
    rows = json.loads((DATA / 'grounds-2026.json').read_text())['pools']
    hand = set()
    for f in [DATA / 'grounds-by-hand-2026.json', *(DATA / 'places').glob('*.json')]:
        g = json.loads(f.read_text())
        g = g.get('grounds', g)
        hand |= {p['id'] for key in ('pools', 'misread') for p in g.get(key, [])}
    out, clean = [], 0
    for p in rows:
        ring = np.array(p['ring'], float)
        ring = np.column_stack([(ring[:, 0] + 82.458) * 98432.57, (27.922 - ring[:, 1]) * 110818.18])
        P = Polygon(ring).buffer(0)
        if p['id'] in hand or P.area < 4:
            continue
        if any(abs(P.centroid.x - x) < 1.5 and abs(P.centroid.y - z) < 1.5 for x, z in PARTLY):
            continue
        H = hole(ring)
        if H is None:
            continue
        clean += 1
        same = H.intersection(P).area / H.union(P).area
        if same >= 0.8 or H.area / H.convex_hull.area < 0.88 or H.area < 0.6 * P.area:
            continue
        # The corners of a pool with four sides are square: the evened line has rounded them off.
        box = H.minimum_rotated_rectangle
        corners = np.array((box if H.area > 0.925 * box.area else shapely.simplify(H, 0.07)).exterior.coords)[:-1]
        out.append({'pool': p['id'], 'ring': [[round(-82.458 + x / 98432.57, 7), round(27.922 - z / 110818.18, 7)] for x, z in corners], 'area': round(H.area, 1), 'was': round(P.area, 1), 'shared': round(same, 2), 'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'measured'})
    file = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'Outlines of swimming pools measured again as the holes that still water leaves in the lidar of January 2025, for the pools of grounds-2026.json whose outline there differs from it. Present day only: never shown for an earlier year (research ADR-3202). Positions are GeoJSON WGS84 [longitude, latitude], areas are square meters. `was` is the area of the older outline and `shared` the part of both outlines together that both cover.',
        'sources': {'usgs-lidar-2025': json.loads((DATA / 'cages-2026.json').read_text())['sources']['usgs-lidar-2025'] | {'method': 'A closed and compact place with no return under 1.6 meters, by scripts/scene/basins.py.'}},
        'counts': {'basins': len(out), 'clean': clean, 'pools': len(rows)},
        'basins': out,
    }
    (DATA / 'basins-2026.json').write_text(json.dumps(file, ensure_ascii=False, separators=(',', ':')).replace('{"pool"', '\n{"pool"') + '\n')
    print(file['counts'])


if __name__ == '__main__':
    main()
