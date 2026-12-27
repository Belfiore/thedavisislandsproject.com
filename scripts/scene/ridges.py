"""Ridges that are not laid in the tone of their roof, read off the County's photograph.

  python scripts/scene/ridges.py [worktree]    write roof-ridges-2026.json for the map compiled in that worktree

A roof of shingle often ends in a vent of white metal along its ridge, and dark tile in caps set in pale mortar. From the air
it is a bright line that a neighbor knows the house by. Every line of 3 m or more where two slopes of the map meet and both fall
away is laid over the photograph. The photograph lies up to 0.6 m beside the lidar, so the line is looked for that far to
either side. It counts where it is at least 11 steps of lightness brighter than both slopes beside it, and brighter by 7 along
three quarters of its length. On shingle only a white line is taken, one by one. Tile is capped all in one, so there a roof is
taken whole, and only where at least a third of all its ridges and hips show it.

Run from the folder that holds the photograph and the lidar (.local), which Git ignores.
"""
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import coverings as C  # noqa: E402
import looks as L  # noqa: E402

LEAST, OVER, SURE, SHARE = 3.0, 11.0, 7.0, 0.75
TILE = ('barrel-tile', 'flat-tile')


def lines(b):
    """Where two slopes meet at the top and both fall away: the ends, in scene meters."""
    planes = []
    for rings in C.drawn(b):
        a = rings[0]
        fall, *_ = np.linalg.lstsq(np.column_stack([a[:, :2] - a[:, :2].mean(axis=0), np.ones(len(a))]), a[:, 2], rcond=None)
        planes.append((a, fall[:2]))
    for i, (a, falls) in enumerate(planes):
        for c, others in planes[:i]:
            if min(np.hypot(*falls), np.hypot(*others)) < C.PITCHED:
                continue
            for p, q in zip(a, np.roll(a, -1, axis=0)):
                long = np.hypot(*(q - p)[:2])
                if long < LEAST:
                    continue
                u = (q - p)[:2] / long
                n = np.array([-u[1], u[0]])
                # Both have to fall away from the line: else it is a valley, or the foot of one roof on another.
                if falls @ (a[:, :2].mean(axis=0) - p[:2]) >= 0 or others @ (c[:, :2].mean(axis=0) - p[:2]) >= 0:
                    continue
                for r, s in zip(c, np.roll(c, -1, axis=0)):
                    if np.hypot(*(s - r)[:2]) < LEAST or max(abs((r - p)[:2] @ n), abs((s - p)[:2] @ n)) > 0.3:
                        continue
                    lo, hi = sorted([(r - p)[:2] @ u, (s - p)[:2] @ u])
                    lo, hi = max(0, lo), min(long, hi)
                    if hi - lo >= LEAST:
                        yield p[:2] + u * lo, p[:2] + u * hi


def seen_at(p, q):
    """How the photograph shows the line: whether it stands out, and its color there."""
    x0, z0 = np.minimum(p, q) - 1.6
    x1, z1 = np.maximum(p, q) + 1.6
    image = aerial.load(x0, z0, x1, z1)[:, :, :3]
    light = cv2.cvtColor(image, cv2.COLOR_RGB2LAB)[:, :, 0].astype(np.float32) / 2.55
    scale = image.shape[1] / (x1 - x0)
    u = (q - p) / np.hypot(*(q - p))
    along, aside = np.arange(0.3, np.hypot(*(q - p)) - 0.3, 0.12), np.arange(-1.2, 1.21, 0.08)
    at = p + along[:, None, None] * u + aside[None, :, None] * np.array([-u[1], u[0]])
    x, y = ((at[:, :, 0] - x0) * scale - 0.5).astype(np.float32), ((at[:, :, 1] - z0) * scale - 0.5).astype(np.float32)
    values = cv2.remap(light, x, y, cv2.INTER_LINEAR)
    best = (0.0, 0.0, 0, None)
    for k in range(7, len(aside) - 7):
        # 24 cm of line, and 24 cm of roof beside it on either hand, with a gap of 16 cm for the blur.
        over = values[:, k - 1 : k + 2].mean(axis=1) - np.maximum(values[:, k - 6 : k - 3].mean(axis=1), values[:, k + 4 : k + 7].mean(axis=1))
        best = max(best, (float((over > SURE).mean()), float(np.median(over)), k, over), key=lambda one: one[:2])
    share, over, k, values = best
    if share < SHARE or over < OVER:
        return False, np.zeros(3), (0, 1)
    # A vent stops short of the gables: it is drawn from where it begins to where it ends.
    shown = np.flatnonzero(np.convolve(values > SURE, np.ones(5), 'same') >= 4)
    ends = (along[shown[0]] - 0.3, along[shown[-1]] + 0.3) if len(shown) else (0, np.hypot(*(q - p)))
    raw = np.median(cv2.remap(image, x[:, k : k + 1], y[:, k : k + 1], cv2.INTER_LINEAR).reshape(-1, 3), axis=0)
    return True, raw, ends


def read(b):
    cover = (b.get('look') or {}).get('cover')
    found = [(p, q, *seen_at(p, q)) for p, q in lines(b)] if cover in ('shingle', *TILE) else []
    if cover in TILE:
        shown = [f for f in found if f[2]]
        far = lambda some: sum(np.hypot(*(f[1] - f[0])) for f in some)
        if not shown or far(shown) < max(6, far(found) / 3):
            return b['id'], None
        raw = np.average([f[3] for f in shown], axis=0, weights=[np.hypot(*(f[1] - f[0])) for f in shown])
        return b['id'], tone(raw)
    # White, and not the lit edge of a gray shingle.
    rows = []
    for p, q, seen, raw, (start, end) in found:
        if seen and raw.min() >= 185 and end - start >= 2:
            u = (q - p) / np.hypot(*(q - p))
            rows.append([*where(p + u * start), *where(p + u * end), tone(raw)])
    return b['id'], rows or None


def tone(raw):
    return C.hexed(L.lab(L.reflectance(np.float32([raw]), '2023'))[0])


def where(p):
    return [round(float(p[0]) / C.EAST - 82.458, 7), round(27.922 - float(p[1]) / C.SOUTH, 7)]


def main():
    every = []
    for name in ('island', 'scene'):
        every += json.loads((C.ROOT / f'src/content/{name}.generated.json').read_text())['buildings']
    looks = json.loads((C.DATA / 'looks-2026.json').read_text())['buildings']
    known = lambda i: not (looks.get(i, {}).get('newer') or {}).get('value') and (looks.get(i, {}).get('roof') or {}).get('confidence') != 'estimated'
    out = {}
    with Pool(3) as pool:
        for i, rows in pool.imap_unordered(read, [b for b in every if (b.get('shape') or {}).get('f') and known(b['id'])], chunksize=8):
            if rows:
                out[i] = rows
    vents = [r for rows in out.values() if isinstance(rows, list) for r in rows]
    capped = sum(isinstance(rows, str) for rows in out.values())
    print(len(vents), 'white ridges on', len(out) - capped, 'roofs of shingle,', capped, 'roofs of tile with pale caps')
    record = {
        'period': 'present',
        'built': '2026-12-25',
        'note': 'Ridges brighter than the roof on both their sides, read by scripts/scene/ridges.py. On shingle, the white vent along the top: each row is where it begins and ends (longitude, latitude, longitude, latitude) and what it reflects. On tile, the one tone of the caps of the whole roof, laid in pale mortar over darker tile.',
        'sources': {'county-aerial-2023': {'title': 'Hillsborough County aerial photography, winter 2022/23'}, 'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, January 2025'}},
        'source': ['county-aerial-2023', 'usgs-lidar-2025'],
        'date': '2023-01',
        'confidence': 'interpreted',
        'counts': {'vents': len(vents), 'capped': capped},
    }
    body = ',\n'.join(f'    {json.dumps(i)}: {json.dumps(out[i])}' for i in sorted(out))
    (C.DATA / 'roof-ridges-2026.json').write_text(json.dumps(record, indent=2)[:-2] + ',\n  "buildings": {\n' + body + '\n  }\n}\n')


if __name__ == '__main__':
    main()
