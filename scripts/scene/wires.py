"""Utility poles, street lamps and the lines between them, found in the 2025 lidar.

  python scripts/scene/wires.py find              every square, into .local/wires (two workers)
  python scripts/scene/wires.py check x0 z0 x1 z1 out.png   lines and poles laid on the aerial
  python scripts/scene/wires.py                   write data/scene/wires-2026.json

A line in the air is a thin row of returns: seen from above it is straight, it hangs in a shallow
curve, and nothing stands beside it. Each return is asked which way its neighbours run; those that
agree are chained into spans, and a curve is fitted to each. Poles are where spans end or bend, and
where the City's lists put a lamp or a pole of the electric company. Lines that run inside a tree
crown are lost there, and are drawn on only where the two ends plainly belong together.
"""
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent))
import cloud  # noqa: E402
import common as C  # noqa: E402
import trees  # noqa: E402

WORK = Path('.local/wires')
SIDE, MARGIN = 100, 20
LOW, HIGH = 4.2, 22.0


def ground_under(p, x, z):
    """The height of the bare ground beside each place."""
    bare = p['c'] == 2
    if bare.sum() < 30:
        return None
    tree = cKDTree(np.column_stack([p['x'][bare], p['z'][bare]]))
    _, near = tree.query(np.column_stack([x, z]), k=5)
    return np.median(p['y'][bare][near], axis=1)


def strands(p, x0, z0, x1, z1):
    y = p['y']
    some = np.flatnonzero((p['c'] == 1) | (p['c'] == 6))
    base = ground_under(p, p['x'][some], p['z'][some])
    if base is None:
        return []
    h = y[some] - base
    ok = (h > LOW) & (h < HIGH)
    xyz = np.column_stack([p['x'][some], p['z'][some], h])[ok]
    if len(xyz) < 40:
        return []
    # Leaves and roofs crowd round their own; a line has the air to itself.
    xyz = xyz[trees.is_wire(xyz[:, 0] - x0, xyz[:, 1] - z0, xyz[:, 2])]
    if len(xyz) < 12:
        return []
    # The way the returns within 1.3 m of each run, and how thin they lie.
    far, near = cKDTree(xyz).query(xyz, k=20, distance_upper_bound=1.3)
    here = np.isfinite(far)
    count = here.sum(1)
    q = np.where(here[..., None], xyz[np.minimum(near, len(xyz) - 1)], 0.0)
    mean = q.sum(1) / count[:, None]
    q = np.where(here[..., None], q - mean[:, None], 0.0)
    val, vec = np.linalg.eigh(np.einsum('nki,nkj->nij', q, q) / count[:, None, None])
    way = vec[:, :, 2]
    keep = (count >= 4) & (val[:, 2] > 0.1) & (val[:, 1] < 0.02) & (np.abs(way[:, 2]) < 0.22)
    pts, dirs = xyz[keep], way[keep]
    if len(pts) < 12:
        return []
    # Neighbours are joined when each lies on the other's line.
    pairs = cKDTree(pts).query_pairs(2.6, output_type='ndarray')
    a, b = pairs[:, 0], pairs[:, 1]
    step = pts[b] - pts[a]
    long = np.linalg.norm(step, axis=1)
    off = lambda d: np.linalg.norm(step - (step * d).sum(1)[:, None] * d, axis=1)
    fit = (np.abs((dirs[a] * dirs[b]).sum(1)) > 0.985) & (off(dirs[a]) < 0.1 + 0.03 * long) & (off(dirs[b]) < 0.1 + 0.03 * long)
    n, label = connected_components(coo_matrix((np.ones(fit.sum()), (a[fit], b[fit])), shape=(len(pts), len(pts))), directed=False)
    out = []
    for k in np.flatnonzero(np.bincount(label) >= 10):
        q = pts[label == k]
        s = spanned(q)
        if s and s['long'] >= 5:
            out.append(s)
    return out


def spanned(q):
    """A straight run fitted to returns: its two ends, its hang, and how many returns it holds."""
    c = q[:, :2].mean(0)
    val, vec = np.linalg.eigh(np.cov((q[:, :2] - c).T))
    d = vec[:, 1]
    t = (q[:, :2] - c) @ d
    side = (q[:, :2] - c) @ np.array([-d[1], d[0]])
    if np.percentile(np.abs(side), 90) > 0.28:
        return None
    curve = np.polyfit(t, q[:, 2], 2 if np.ptp(t) > 9 else 1)
    if np.percentile(np.abs(np.polyval(curve, t) - q[:, 2]), 90) > 0.3:
        return None
    lo, hi = t.min(), t.max()
    end = lambda s: [*(c + d * s), float(np.polyval(curve, s))]
    return {'a': [float(v) for v in end(lo)], 'b': [float(v) for v in end(hi)], 'mid': float(np.polyval(curve, (lo + hi) / 2)), 'long': float(hi - lo), 'n': len(q)}


def square(key):
    x, z = key
    p = cloud.load(x - MARGIN, z - MARGIN, x + SIDE + MARGIN, z + SIDE + MARGIN)
    if len(p['x']) < 1000:
        return key, []
    # Only what has its middle in the square, so that no line is found twice.
    found = strands(p, x - MARGIN, z - MARGIN, x + SIDE + MARGIN, z + SIDE + MARGIN)
    return key, [s for s in found if x <= (s['a'][0] + s['b'][0]) / 2 < x + SIDE and z <= (s['a'][1] + s['b'][1]) / 2 < z + SIDE]


def find():
    """Every square that holds buildings or streets, two at a time."""
    WORK.mkdir(parents=True, exist_ok=True)
    done = WORK / 'spans.jsonl'
    had = {tuple(json.loads(r)['square']) for r in done.read_text().splitlines()} if done.exists() else set()
    keys = {(int(d.name[:5]), int(d.name[5:])) for d in Path('.local/scene/cloud').iterdir() if d.is_dir()}
    size = cloud.SIDE
    todo = sorted({(int(x * size // SIDE) * SIDE + a, int(z * size // SIDE) * SIDE + b) for x, z in keys for a in range(0, max(int(size), SIDE), SIDE) for b in range(0, max(int(size), SIDE), SIDE)} - had)
    print(len(todo), 'squares', flush=True)
    with Pool(2) as pool, done.open('a') as f:
        for n, (key, found) in enumerate(pool.imap_unordered(square, todo)):
            f.write(json.dumps({'square': key, 'spans': found}) + '\n')
            f.flush()
            if n % 40 == 0:
                print(n, key, len(found), flush=True)


if __name__ == '__main__':
    WORK.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] == ['find']:
        find()
    if sys.argv[1:2] == ['check']:
        import aerial
        from PIL import Image, ImageDraw

        x0, z0, x1, z1 = map(float, sys.argv[2:6])
        im = Image.fromarray(np.asarray(aerial.load(x0, z0, x1, z1)))
        k = im.width / (x1 - x0)
        d = ImageDraw.Draw(im)
        for i in range(int(x0 // SIDE), int(x1 // SIDE) + 1):
            for j in range(int(z0 // SIDE), int(z1 // SIDE) + 1):
                for s in square((i * SIDE, j * SIDE))[1]:
                    d.line([((s[e][0] - x0) * k, (s[e][1] - z0) * k) for e in 'ab'], fill=(255, 40, 40) if s['a'][2] > 7 else (40, 200, 255), width=3)
        for f in ('city-poles-teco', 'city-lights-teco', 'city-lights-city', 'city-lights-owned'):
            for g in json.loads(Path(f'.local/scene/{f}.geojson').read_text())['features']:
                if g.get('geometry'):
                    lon, lat = g['geometry']['coordinates'][:2]
                    x, z = (lon + 82.458) * C.KX if hasattr(C, 'KX') else (lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18
                    d.ellipse([(x - x0) * k - 8, (z - z0) * k - 8, (x - x0) * k + 8, (z - z0) * k + 8], outline=(255, 255, 0), width=3)
        im.save(sys.argv[6], quality=88)
