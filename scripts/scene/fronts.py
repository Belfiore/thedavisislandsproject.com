"""Which walls of the houses stand bare: no bed is dressed where the lidar found nothing growing.

  python scripts/scene/fronts.py        data/scene/bare-fronts-2026.json, made anew (some minutes)

compile-grounds.mjs plants a bed along the fronts of the houses by rule (planted.mjs), because no survey names what grows
there. But the lidar of January 2025 does say where nothing does: over such a strip nearly every return lies on the ground.
Each strip the rule lays is read here, and those that are bare are kept as outlines, which the compiler leaves out. A strip with
too few returns to judge by keeps its bed. To be run after the houses and the paving are done; it compiles the ground once
without its own rows, to see where the beds would lie.
"""
import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy.ndimage import minimum_filter

sys.path.insert(0, str(Path(__file__).parent))
import cloud  # noqa: E402
import common  # noqa: E402

OUT = 'bare-fronts-2026.json'
# What grows in a bed stands at least this far over the ground, and no higher than a big shrub: a crown or an eave hangs above it.
LOW, HIGH = 0.22, 2.6
# So many returns are needed to say that a strip is bare, on so many of its square meters, and so few of them may stand.
ENOUGH, EACH, STANDING = 12, 2.0, 0.06


def write(rows):
    common.write(OUT, {
        'period': 'present', 'built': '2026-12-25',
        'note': 'Strips along the walls of houses where the lidar of January 2025 found nothing growing, so that no bed is dressed there by rule. Made by scripts/scene/fronts.py. Positions are GeoJSON WGS84 [longitude, latitude].',
        'sources': {'usgs-lidar-2025': 'USGS 3DEP lidar point cloud FL_HillsboroughPinellas_B24, January 2025 (src-3205), public domain'},
        'bare': rows,
    })


def main():
    write([])
    subprocess.run(['node', 'scripts/compile-grounds.mjs'], check=True, stdout=subprocess.DEVNULL)
    flat = json.loads(Path('src/content/grounds.generated.json').read_text())['planting']['strips']
    strips = np.array(flat, float).reshape(-1, 8) / 10
    squares = defaultdict(list)
    for s in strips:
        squares[int(s[::2].mean() // 100), int(s[1::2].mean() // 100)].append(s)
    rows, judged = [], 0
    for (i, j), those in sorted(squares.items()):
        x0, z0 = i * 100 - 8, j * 100 - 8
        p = cloud.load(x0, z0, x0 + 116, z0 + 116)
        ok = (p['c'] != 7) & (p['c'] != 18)
        x, z, y = p['x'][ok], p['z'][ok], p['y'][ok]
        del p
        if not len(x):
            continue
        low = np.full((116, 116), np.inf, np.float32)
        a, b = np.clip((x - x0).astype(int), 0, 115), np.clip((z - z0).astype(int), 0, 115)
        np.minimum.at(low, (b, a), y)
        up = y - minimum_filter(low, 5)[b, a]
        for s in those:
            # The near edge lies under the eave: from the wall outward, so that neither the wall nor the gutter is read as a shrub.
            near, far = (s[0:2], s[2:4]), (s[6:8], s[4:6])
            along = near[1] - near[0]
            long = np.hypot(*along)
            along = along / long
            out = (far[0] + far[1]) / 2 - (near[0] + near[1]) / 2
            deep = np.hypot(*out)
            out = out / deep
            dx, dz = x - near[0][0], z - near[0][1]
            u, v = dx * along[0] + dz * along[1], dx * out[0] + dz * out[1]
            on = (u > 0) & (u < long) & (v > 0.75) & (v < deep + 0.15) & (up < HIGH)
            standing, all_ = int((up[on] > LOW).sum()), int(on.sum())
            if all_ < max(ENOUGH, EACH * long * (deep - 0.6)):
                continue
            judged += 1
            if standing <= STANDING * all_:
                ring = [near[0], near[1], far[1], far[0]]
                middle = np.mean(ring, axis=0)
                rows.append({'id': f'fro-{round(middle[0] * 10)}-{round(middle[1] * 10)}', 'ring': common.lonlat(ring), 'returns': all_, 'standing': standing, 'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'measured'})
    write(rows)
    print(f'{len(strips)} strips along the walls of houses, {judged} of them with returns enough to judge by, {len(rows)} bare')


if __name__ == '__main__':
    main()
