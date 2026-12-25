"""Which of its two coverings lies on each plane of a roof, read off the County's photograph.

  python scripts/scene/coverings.py        write roof-coverings-2026.json, from the roofs that looks.py has cut

A building has one covering on its slopes and one on its flats (looks-2026.json), and as a rule a plane takes the one
that goes with its steepness. Many low slopes are white membrane like the deck beside them, and some flats among the
slopes are laid in the tile or shingle round them. Where the photograph is plain about it, the plane is listed here.
Working files are read from .local/looks, which Git ignores.
"""
import json
import math
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
import looks as L  # noqa: E402

DATA = Path(sys.argv[1] if len(sys.argv) > 1 else '.') / 'data/scene'
PITCHED = 6.3  # degrees; the drawing calls a plane sloped from tan 0.11 on (pitchedFrom, src/atlas/street/roof.ts)
EAST, SOUTH = 98432.57, 110818.18
LEAST = 3.0  # square meters in the sun that must be seen of a plane
APART = 14.0  # how far the two coverings lie from each other, and how much nearer the plane lies to the other one, in Lab


def mask(face, at, shape):
    ring = np.array([((x + 82.458) * EAST, (27.922 - y) * SOUTH) for x, y in face['ring']])
    out = np.zeros(shape, np.uint8)
    cv2.fillPoly(out, [np.round((ring - at[:2]) / L.CELL * 16 - 8).astype(np.int32)], 1, shift=4)
    return ndimage.binary_erosion(out > 0)


def read(job):
    i, faces = job
    d = L.cut_roof(i, '2023')
    if d is None or d['score'][0] <= 0.12:
        return i, None
    roof = d['roof']
    values = cv2.resize(d['image'], roof.shape[::-1], interpolation=cv2.INTER_AREA)
    clear = ndimage.binary_erosion(roof) & ~ndimage.binary_dilation(d['over'], np.ones((3, 3)), iterations=2) & np.isfinite(d['gx']) & (np.nan_to_num(d['rough'], nan=9) < 0.25)
    light = L.daylight(np.nan_to_num(d['gx']), np.nan_to_num(d['gz']), *d['sun'])
    lit = clear & ~ndimage.binary_dilation(d['dark'], np.ones((3, 3))) & (light > 0.45)
    colour = L.reflectance(values, '2023') / np.maximum(light, 0.2)[..., None]
    rows = []
    for face in faces:
        here = mask(face, d['at'], roof.shape) & lit
        if here.sum() * L.CELL**2 < LEAST:
            rows.append(None)
            continue
        a = colour[here]
        a = a[~L.stray(a)]
        if len(a) * L.CELL**2 < LEAST:
            rows.append(None)
            continue
        c = L.lab(a)
        rows.append([round(float(v), 1) for v in np.median(c, axis=0)] + [round(len(a) * L.CELL**2, 1)])
    return i, rows


def main():
    roofs = json.loads((DATA / 'roofs-2026.json').read_text())['buildings']
    jobs = [(i, r['faces']) for i, r in roofs.items() if len(r.get('faces') or []) > 1]
    with Pool(3) as pool:
        seen = {i: rows for i, rows in pool.imap_unordered(read, jobs, chunksize=16) if rows}
    out, total = {}, 0
    for i, rows in sorted(seen.items()):
        faces = roofs[i]['faces']
        kinds = {}
        for kind in (True, False):
            some = [(r, f) for r, f in zip(rows, faces) if r and (f['slope'] >= PITCHED) == kind]
            if some:
                # The covering of a kind is that of most of its area.
                at = np.array([r[:3] for r, _ in some])
                size = np.array([r[3] for r, _ in some])
                near = np.linalg.norm(at[:, None] - at[None], axis=2)
                kinds[kind] = at[np.argmin((near * size).sum(axis=1))]
        if len(kinds) < 2 or np.linalg.norm(kinds[True] - kinds[False]) < APART:
            continue
        swap = []
        for n, (r, f) in enumerate(zip(rows, faces)):
            if not r:
                continue
            steep = f['slope'] >= PITCHED
            own, other = (float(np.linalg.norm(np.array(r[:3]) - kinds[k])) for k in (steep, not steep))
            if own - other > APART * 0.6 and other < 10:
                swap.append(n)
                total += f['area']
        if swap:
            out[i] = swap
    planes = sum(map(len, out.values()))
    print(len(seen), 'roofs read,', len(out), 'have a plane under the other covering,', planes, 'planes,', round(total), 'square meters')
    rows = {i: [{'at': inner(roofs[i]['faces'][n]), 'as': 'flats' if roofs[i]['faces'][n]['slope'] >= PITCHED else 'slopes', 'area': roofs[i]['faces'][n]['area']} for n in swap] for i, swap in out.items()}
    record = {
        'period': 'present',
        'built': '2026-12-24',
        'note': 'Planes of a roof that lie under the covering of the other kind: a slope laid like the flats of the same building, or a flat laid like its slopes. Read by scripts/scene/coverings.py: the middle tone of the plane in the sun, corrected for light and haze, lies clearly nearer to that of the other kind. A plane in the shade, under a tree or smaller than 3 square meters is not judged.',
        'sources': {'county-aerial-2023': {'title': 'Hillsborough County aerial photography, winter 2022/23'}, 'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, January 2025'}},
        'source': 'county-aerial-2023',
        'date': '2023-01',
        'confidence': 'measured',
        'counts': {'read': len(seen), 'buildings': len(out), 'planes': planes},
    }
    body = ',\n'.join(f'    {json.dumps(i)}: {json.dumps(r)}' for i, r in rows.items())
    (DATA / 'roof-coverings-2026.json').write_text(json.dumps(record, indent=2)[:-2] + ',\n  "buildings": {\n' + body + '\n  }\n}\n')


def inner(face):
    """A place well inside the plane, by which it is found again."""
    ring = np.array([((x + 82.458) * EAST, (27.922 - y) * SOUTH) for x, y in face['ring']])
    low, high = ring.min(axis=0), ring.max(axis=0)
    side = 0.1
    out = np.zeros(np.ceil((high - low) / side).astype(int)[::-1] + 3, np.uint8)
    cv2.fillPoly(out, [np.round((ring - low) / side + 1).astype(np.int32)], 1)
    y, x = np.unravel_index(np.argmax(cv2.distanceTransform(out, cv2.DIST_L2, 5)), out.shape)
    e, s = low + (np.array([x, y]) - 1) * side
    return [round(float(e / EAST - 82.458), 7), round(float(27.922 - s / SOUTH), 7)]


if __name__ == '__main__':
    main()
