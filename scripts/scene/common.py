"""What the scripts that measure today's scene share: the buildings, one frame, one way to write.

Everything here is in the scene's own metres: x east and z south of [-82.458, 27.922]. Outlines
are read from data/scene/buildings-2026.json and island-2026.json, which between them hold every
building on the map, each once. cloud.py gives the lidar in this frame and aerial.py the photograph.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import lidar as L  # noqa: E402

CACHE = Path('.local/scene')
DATA = Path('data/scene')
LEVELS = ('measured', 'estimated', 'interpreted')


def metres(ring):
    """A ring of [longitude, latitude] as an open N by 2 array of x, z."""
    p = np.array(ring, float)
    if len(p) > 1 and (p[0] == p[-1]).all():
        p = p[:-1]
    return np.column_stack(L.scene(p[:, 0], p[:, 1]))


def lonlat(points, places=7):
    """Scene metres as a list of [longitude, latitude]. Seven places are a centimetre."""
    lon, lat = L.lonlat_of(np.asarray(points, float)[:, 0], np.asarray(points, float)[:, 1])
    return [[round(float(a), places), round(float(b), places)] for a, b in zip(lon, lat)]


def buildings():
    """Every building on the map: its id, its record, its ring and holes in scene metres, its box."""
    found = []
    for name in ('buildings-2026.json', 'island-2026.json'):
        for b in json.loads((DATA / name).read_text())['buildings']:
            ring = metres(b['footprint']['ring'])
            holes = [metres(h) for h in b['footprint'].get('holes') or []]
            found.append({'id': b['id'], 'record': b, 'ring': ring, 'holes': holes, 'village': name.startswith('buildings'), 'box': (*ring.min(axis=0), *ring.max(axis=0))})
    return found


def shape(b):
    """A building's outline as a shapely polygon, repaired where the source crosses itself."""
    from shapely.geometry import Polygon

    p = Polygon(b['ring'], [h for h in b['holes'] if len(h) >= 3])
    return p if p.is_valid else p.buffer(0)


def write(name, data):
    """One record per line, so a change to one building or tree is one line in a diff. A value that
    is a dict of records (keyed by id) is written one key a line."""
    def row(v):
        return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

    out = []
    for key, value in data.items():
        if isinstance(value, list):
            out.append(f' {json.dumps(key)}: [\n' + ',\n'.join('  ' + row(v) for v in value) + '\n ]')
        elif isinstance(value, dict) and len(value) > 40:
            out.append(f' {json.dumps(key)}: {{\n' + ',\n'.join(f'  {json.dumps(k)}: {row(v)}' for k, v in value.items()) + '\n }')
        else:
            out.append(f' {json.dumps(key)}: ' + json.dumps(value, indent=1, ensure_ascii=False).replace('\n', '\n '))
    (DATA / name).write_text('{\n' + ',\n'.join(out) + '\n}\n')
    print(DATA / name, f'{(DATA / name).stat().st_size / 1e6:.2f} MB')
