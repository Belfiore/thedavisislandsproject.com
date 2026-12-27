"""How high everything on the far shores stands, a meter to the cell, from the 2025 lidar.

  python scripts/scene/heights.py           fetches what is wanted of each tile into .local/scene/far/heights.npz
  python scripts/scene/heights.py 471202    only the tiles named

The twelve tiles round the island are 9 GB together, and the ground on them was flown over four or five times. One pass is
enough for the setting of a map, and a tile is written flight by flight in pieces of 50,000 returns, each a patch of some 60 by
100 meters: the first return of every piece says where it lies, and only the pieces of one flight over each place are asked
for, about 3 GB. Nothing is kept of them but the grid, which Git ignores: far.py reads the heights of the roofs, the crowns
of the trees and the edge of the water from it.

Source: USGS 3DEP, FL_HillsboroughPinellas_B24 (src-3205), public domain. Heights are NAVD88 meters.
"""
import io
import json
import re
import struct
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import fetch as F  # noqa: E402
import lidar as L  # noqa: E402

FAR = L.CACHE / 'far'
OUT = FAR / 'heights.npz'
# The grid: its north-west corner, how many cells across and down, a meter each.
WEST, NORTH, ACROSS, DOWN = -2800, -3200, 5900, 5400
TILES = ('471202', '471201', '471203', '471501', '471502', '471503', '471803', '471504', '471804', '472103', '472104', '471204')
RETURN = np.dtype([('x', '<i4'), ('y', '<i4'), ('z', '<i4'), ('i', '<u2'), ('r', 'u1'), ('f', 'u1'), ('c', 'u1'), ('u', 'u1'), ('a', '<i2'), ('line', '<u2'), ('t', '<f8')])
EACH = 50000
NONE = -32000


def ask(name, ranges, tries=12):
    """Some byte ranges of a tile, one after the other."""
    url = L.LIDAR_URL + f'USGS_LPC_FL_HillsboroughPinellas_B24_LID2025_{name}_W.laz'
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, headers={**F.AGENT, 'Range': 'bytes=' + ','.join(f'{a}-{b - 1}' for a, b in ranges)})
            with urllib.request.urlopen(request, timeout=300) as response:
                kind, size, body = response.headers['Content-Type'], response.headers['Content-Range'], response.read()
            if len(ranges) > 1:
                edge = re.search('boundary="?([^";]+)', kind).group(1).encode()
                parts = [p.split(b'\r\n\r\n', 1)[1] for p in body.split(b'--' + edge)[1:-1]]
                body = b''.join(p[: b - a] for p, (a, b) in zip(parts, ranges))
            if len(body) != sum(b - a for a, b in ranges):
                raise IOError('short read')
            return body, int(size.split('/')[1]) if size else 0
        except Exception as error:  # noqa: BLE001
            last = error
            time.sleep(5 * (attempt + 1))
    raise SystemExit(f'{name}: {last}')


def opened(name):
    """The pieces a tile is written in: where each begins, how long it is, and its first return."""
    import lazrs

    kept = FAR / f'pieces-{name}.npz'
    if kept.exists():
        q = np.load(kept)
        return q['vlr'].tobytes(), q['start'], q['long'], q['first']
    head, size = ask(name, [(0, 2000)])
    points = struct.unpack_from('<I', head, 96)[0]
    at, vlr = struct.unpack_from('<H', head, 94)[0], None
    for _ in range(struct.unpack_from('<I', head, 100)[0]):
        kind, long = struct.unpack_from('<HH', head, at + 18)
        if kind == 22204:
            vlr = head[at + 54 : at + 54 + long]
        at += 54 + long
    table = lazrs.read_chunk_table_only(io.BytesIO(ask(name, [(struct.unpack_from('<q', head, points)[0], size)])[0]), lazrs.LazVlr(vlr))
    long = np.array([t[1] for t in table])
    start = points + 8 + np.concatenate([[0], np.cumsum(long)[:-1]])
    with ThreadPoolExecutor(4) as pool:
        first = b''.join(pool.map(lambda k: ask(name, [(int(a), int(a) + 30) for a in start[k : k + 100]])[0], range(0, len(start), 100)))
    first = np.frombuffer(first, RETURN)
    np.savez(kept, vlr=np.frombuffer(vlr, np.uint8), start=start, long=long, first=first)
    return vlr, start, long, first


def placed(p):
    return L.scene(*L.to_lonlat(p['x'] * 0.01 * L.FTUS, p['y'] * 0.01 * L.FTUS))


def wanted():
    """The ground that is asked for, in cells of 40 m: the land of the chart and of Bayshore past it, but not the island and
    what cloud.py has of its surroundings."""
    import far
    from shapely.geometry import box

    lands, _, _, island, _ = far.chart()
    m = far.Mask(WEST, NORTH, 40, ACROSS // 40 + 1, DOWN // 40)
    return (m([lands.buffer(30)]) & ~m([island.buffer(-60)]) & ~m([box(-1000, -1600, -300, -1000)])) | m([box(-2760, -600, -2150, 300)])


def picked(first, want):
    """Of every piece, whether it is fetched: over each place those of the one flight that covers most round about."""
    from scipy import ndimage as N

    x, z = placed(first)
    line = first['line'].astype(int)
    nx, nz = np.r_[x[1:], x[-1]], np.r_[z[1:], z[-1]]
    on = np.r_[line[1:] == line[:-1], False] & (np.hypot(nx - x, nz - z) < 260)
    nx, nz = np.where(on, nx, x), np.where(on, nz, z)
    cell = lambda v, o, n: np.clip((v - o) // 40, 0, n - 1).astype(int)  # noqa: E731
    i0, i1 = cell(np.minimum(x, nx) - 25, WEST, want.shape[1]), cell(np.maximum(x, nx) + 25, WEST, want.shape[1])
    j0, j1 = cell(np.minimum(z, nz) - 25, NORTH, want.shape[0]), cell(np.maximum(z, nz) + 25, NORTH, want.shape[0])
    lines = np.unique(line)
    count = np.zeros((len(lines), *want.shape), np.float32)
    for k in range(len(x)):
        count[np.searchsorted(lines, line[k]), j0[k] : j1[k] + 1, i0[k] : i1[k] + 1] += 1
    broad = np.stack([N.uniform_filter((c > 0).astype(float), 9) for c in count])
    most = np.array([(c > 0).sum() for c in count]) / ((count > 0).any(axis=0).sum() + 1)
    score = np.where(count > 0, broad + most[:, None, None] * 0.6, -1)
    best = np.where(score.max(axis=0) > 0, lines[score.argmax(axis=0)], -1)
    return np.array([(want[j0[k] : j1[k] + 1, i0[k] : i1[k] + 1] & (best[j0[k] : j1[k] + 1, i0[k] : i1[k] + 1] == line[k])).any() for k in range(len(x))])


class Grid:
    """`top` the highest first return, `ground` the lowest that is ground, `roof` the mean of what is classed a building,
    and how many returns were of water and of roofs."""

    def __init__(self):
        n = ACROSS * DOWN
        if OUT.exists():
            q = np.load(OUT)
            self.top, self.ground, self.roof, self.water, self.roofs = (q[k].ravel().copy() for k in ('top', 'ground', 'roof', 'water', 'roofs'))
            self.done = set(q['done'].tolist())
            self.roof = np.where(self.roofs > 0, self.roof / 100.0 * self.roofs, 0).astype(np.float32)
            return
        self.top, self.ground = np.full(n, NONE, np.int16), np.full(n, 32000, np.int16)
        self.roof, self.water, self.roofs = np.zeros(n, np.float32), np.zeros(n, np.uint16), np.zeros(n, np.uint16)
        self.done = set()

    def add(self, p):
        x, z = placed(p)
        x, z = x + L.DATUM[0] - WEST, z - L.DATUM[1] - NORTH
        ok = (x >= 0) & (z >= 0) & (x < ACROSS) & (z < DOWN) & ~np.isin(p['c'], (7, 18))
        at = z[ok].astype(np.int64) * ACROSS + x[ok].astype(np.int64)
        y = np.clip(p['z'][ok] * L.FTUS, -31000, 31000).astype(np.int16)
        kind, nth = p['c'][ok], p['r'][ok] & 15
        np.maximum.at(self.top, at[nth == 1], y[nth == 1])
        np.minimum.at(self.ground, at[kind == 2], y[kind == 2])
        np.add.at(self.water, at[kind == 9], 1)
        k = kind == 6
        np.add.at(self.roof, at[k], y[k] / 100.0)
        np.add.at(self.roofs, at[k], 1)

    def save(self):
        shape = lambda a: a.reshape(DOWN, ACROSS)  # noqa: E731
        roof = np.where(self.roofs > 0, self.roof / np.maximum(self.roofs, 1) * 100, NONE).astype(np.int16)
        part = OUT.with_suffix('.part.npz')
        np.savez_compressed(part, top=shape(self.top), ground=shape(self.ground), roof=shape(roof), water=shape(self.water), roofs=shape(self.roofs), done=np.array(sorted(self.done)))
        part.rename(OUT)


def main():
    import lazrs

    FAR.mkdir(parents=True, exist_ok=True)
    grid, want = Grid(), wanted()
    for name in [t for t in TILES if t not in grid.done and (not sys.argv[1:] or t in sys.argv[1:])]:
        begun = time.time()
        vlr, start, long, first = opened(name)
        keep = np.flatnonzero(picked(first, want))
        # Pieces that follow one another are asked for together, up to 12 of them, which is some 4 MB.
        runs = []
        for k in keep:
            if runs and runs[-1][-1] == k - 1 and len(runs[-1]) < 12:
                runs[-1].append(int(k))
            else:
                runs.append([int(k)])

        def one(run):
            body, _ = ask(name, [(int(start[run[0]]), int(start[run[-1]] + long[run[-1]]))])
            out = np.zeros(len(run) * EACH, RETURN)
            # The last piece of a tile is short, and is left where it is not whole.
            run_ = [k for k in run if k < len(start) - 1]
            if not run_:
                return out[:0]
            lazrs.decompress_points_with_chunk_table(np.frombuffer(body, np.uint8)[: int(long[run_].sum())], vlr, out[: len(run_) * EACH].view(np.uint8), [(EACH, int(long[k])) for k in run_])
            return out[: len(run_) * EACH]

        print(name, len(keep), 'of', len(start), 'pieces', round(long[keep].sum() / 1e6), 'MB', flush=True)
        with ThreadPoolExecutor(8) as pool:
            for n, p in enumerate(pool.map(one, runs)):
                grid.add(p)
                if n % 40 == 0:
                    print(name, f'{n * 100 // len(runs)}%', flush=True)
        grid.done.add(name)
        grid.save()
        print(name, f'{time.time() - begun:.0f} s', flush=True)


if __name__ == '__main__':
    main()
