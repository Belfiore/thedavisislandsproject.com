"""Every 2025 lidar return on Davis Islands and its bridges, filed in 100 m squares.

  python scripts/scene/cloud.py             fetch each tile, keep the island, delete the tile
  python scripts/scene/cloud.py 471802      only the tiles named

The seven tiles are about 4.7 GB together. One is fetched, cut to the island and a band of water
and shore around it (wide enough to hold both bridges and Bayshore Boulevard), filed, and deleted
before the next. What is kept is about 3 GB in .local/scene/cloud, which Git ignores.

A square is named by its south-west corner in the scene's own frame: x east and z south of
[-82.458, 27.922], in metres. `load(x0, z0, x1, z1)` reads any rectangle of it. Heights are
NAVD88 metres. Source: USGS 3DEP, FL_HillsboroughPinellas_B24 (src-3205), public domain.
"""
import json
import sys
import threading
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import fetch as F  # noqa: E402
import lidar as L  # noqa: E402

CLOUD = L.CACHE / 'cloud'
SIDE = 100
# How far beyond the island's shore returns are kept, in metres. The boulevard across the water is
# about 200 m off at the bridges.
BAND = 280
KIND = np.dtype([('x', '<u2'), ('z', '<u2'), ('y', '<i2'), ('c', 'u1'), ('r', 'u1'), ('i', 'u1')])
TILES = [f'USGS_LPC_FL_HillsboroughPinellas_B24_LID2025_{n}_W.laz' for n in (472102, 472103, 471803, 471802, 471503, 471502, 471202)]


def shore():
    """The island's outlines in scene metres, from the compiled map."""
    rings = json.loads(Path('public/atlas.json').read_text())['land']
    return [np.column_stack(L.scene(np.array(r)[:, 0], np.array(r)[:, 1])) for r in rings]


class Near:
    """Whether a point is on the island or within BAND of it, looked up on a 4 m raster."""

    cell = 4.0

    def __init__(self):
        from scipy.ndimage import distance_transform_edt

        rings = shore()
        whole = np.vstack(rings)
        self.x0, self.z0 = whole.min(axis=0) - BAND - 8
        x1, z1 = whole.max(axis=0) + BAND + 8
        nx, nz = int((x1 - self.x0) / self.cell) + 1, int((z1 - self.z0) / self.cell) + 1
        gx, gz = np.meshgrid(self.x0 + (np.arange(nx) + 0.5) * self.cell, self.z0 + (np.arange(nz) + 0.5) * self.cell)
        points = np.column_stack([gx.ravel(), gz.ravel()])
        land = np.zeros(len(points), bool)
        for ring in rings:
            land |= L.within(points, ring[:-1])
        self.mask = distance_transform_edt(~land.reshape(nz, nx)) * self.cell <= BAND

    def __call__(self, x, z):
        i = np.floor((x - self.x0) / self.cell).astype(np.int64)
        j = np.floor((z - self.z0) / self.cell).astype(np.int64)
        ok = (i >= 0) & (j >= 0) & (i < self.mask.shape[1]) & (j < self.mask.shape[0])
        out = np.zeros(len(x), bool)
        out[ok] = self.mask[j[ok], i[ok]]
        return out


def bend(header):
    """Zone feet to scene metres as a cubic in both, fitted to the exact conversion over one tile.
    It is good to under a millimetre and spares the trigonometry for a billion returns."""
    lo, hi = np.array(header.mins[:2]), np.array(header.maxs[:2])
    mid, half = (lo + hi) / 2, (hi - lo) / 2
    u, v = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(-1, 1, 15))
    u, v = u.ravel(), v.ravel()

    def terms(u, v):
        return np.column_stack([np.ones_like(u), u, v, u * u, u * v, v * v, u**3, u * u * v, u * v * v, v**3])

    lon, lat = L.to_lonlat((mid[0] + u * half[0]) * L.FTUS, (mid[1] + v * half[1]) * L.FTUS)
    x, z = L.scene(lon, lat)
    want = np.column_stack([x + L.DATUM[0], z - L.DATUM[1]])
    coef, *_ = np.linalg.lstsq(terms(u, v), want, rcond=None)
    worst = np.abs(terms(u, v) @ coef - want).max()
    if worst > 0.002:
        raise SystemExit(f'The quick conversion is {worst * 1000:.1f} mm out.')
    return lambda e, n: (terms((e - mid[0]) / half[0], (n - mid[1]) / half[1]) @ coef).T


def cut(path, near):
    import laspy

    name = path.stem.split('_')[-2]
    kept, classes = 0, {}
    parts = {}

    def flush():
        for key, rows in parts.items():
            folder = CLOUD / f'{key[0]:+05d}{key[1]:+05d}'
            folder.mkdir(parents=True, exist_ok=True)
            with open(folder / f'{name}.bin', 'ab') as f:
                for r in rows:
                    f.write(r.tobytes())
        parts.clear()

    for old in CLOUD.glob(f'*/{name}.bin'):
        old.unlink()
    with laspy.open(path) as reader:
        move = bend(reader.header)
        total, seen = reader.header.point_count, 0
        for chunk in reader.chunk_iterator(6_000_000):
            seen += len(chunk)
            x, z = move(np.asarray(chunk.x), np.asarray(chunk.y))
            keep = near(x, z)
            if keep.any():
                x, z = x[keep], z[keep]
                bx, bz = np.floor(x / SIDE).astype(np.int64), np.floor(z / SIDE).astype(np.int64)
                rows = np.empty(len(x), KIND)
                rows['x'] = np.clip(np.round((x - bx * SIDE) * 100), 0, 9999)
                rows['z'] = np.clip(np.round((z - bz * SIDE) * 100), 0, 9999)
                rows['y'] = np.clip(np.round(np.asarray(chunk.z)[keep] * L.FTUS * 100), -32000, 32000)
                rows['c'] = np.asarray(chunk.classification)[keep]
                rows['r'] = np.asarray(chunk.return_number)[keep] * 16 + np.minimum(np.asarray(chunk.number_of_returns)[keep], 15)
                rows['i'] = np.clip(np.asarray(chunk.intensity)[keep] / 256, 0, 255)
                key = bx * 100000 + bz
                order = np.argsort(key, kind='stable')
                edges = np.flatnonzero(np.diff(key[order])) + 1
                for some in np.split(order, edges):
                    parts.setdefault((int(bx[some[0]]), int(bz[some[0]])), []).append(rows[some])
                kept += len(rows)
                for c, n in zip(*np.unique(rows['c'], return_counts=True)):
                    classes[int(c)] = classes.get(int(c), 0) + int(n)
                if sum(len(r) for r in parts.values()) > 40:
                    flush()
            print(f'{name} {seen * 100 // total:3d}%  kept {kept / 1e6:.1f} M', flush=True)
    flush()
    return {'returns': int(total), 'kept': kept, 'classes': classes}


def load(x0, z0, x1, z1):
    """Every return in a rectangle of the scene, as arrays: x, z, y (NAVD88), c class, n which
    return, of how many, i intensity."""
    out = []
    for bx in range(int(np.floor(x0 / SIDE)), int(np.floor((x1 - 1e-6) / SIDE)) + 1):
        for bz in range(int(np.floor(z0 / SIDE)), int(np.floor((z1 - 1e-6) / SIDE)) + 1):
            for path in sorted((CLOUD / f'{bx:+05d}{bz:+05d}').glob('*.bin')):
                rows = np.fromfile(path, KIND)
                x, z = rows['x'] / 100 + bx * SIDE, rows['z'] / 100 + bz * SIDE
                ok = (x >= x0) & (x < x1) & (z >= z0) & (z < z1)
                out.append((x[ok].astype(np.float32), z[ok].astype(np.float32), (rows['y'][ok] / 100).astype(np.float32), rows['c'][ok], rows['r'][ok] >> 4, rows['r'][ok] & 15, rows['i'][ok]))
    if not out:
        return {k: np.zeros(0, np.float32) for k in ('x', 'z', 'y', 'c', 'n', 'of', 'i')}
    return dict(zip(('x', 'z', 'y', 'c', 'n', 'of', 'i'), (np.concatenate(c) for c in zip(*out))))


def main():
    CLOUD.mkdir(parents=True, exist_ok=True)
    log = CLOUD / 'tiles.json'
    done = json.loads(log.read_text()) if log.exists() else {}
    near = Near()
    wanted = [t for t in TILES if not sys.argv[1:] or any(a in t for a in sys.argv[1:])]
    lock = threading.Lock()
    for name in wanted:
        short = name.split('_')[-2]
        if short in done:
            print(short, 'already filed')
            continue
        started = time.time()
        F.tile(name, workers=9)
        path = F.OUT / 'lidar' / name
        summary = cut(path, near)
        path.unlink()
        with lock:
            done[short] = {**summary, 'on': time.strftime('%Y-%m-%d'), 'seconds': round(time.time() - started)}
            log.write_text(json.dumps(done, indent=1))
        print(short, 'filed', done[short], flush=True)


if __name__ == '__main__':
    main()
