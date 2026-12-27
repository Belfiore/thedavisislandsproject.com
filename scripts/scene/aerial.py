"""The County's aerial photograph, resampled into the scene's own frame, for looking and measuring.

  python scripts/scene/aerial.py            every 100 m square of the island and its bridges, 2023
  python scripts/scene/aerial.py 2022       the year before, for a second reading of a colour

One JPEG a square in .local/scene/aerial/<year>, 8 cm to the pixel, north up, named by its
north-west corner like the lidar squares of cloud.py: x east and z south of [-82.458, 27.922], in
metres. `load(x0, z0, x1, z1)` reads any rectangle of it as an array.

Nothing here is committed or published. The photographs are the County's (2023: Pictometry for the
Property Appraiser, flown November 2, 2022 to January 6, 2023; src-3207) and their terms of reuse
are not stated, so only what is measured from them is kept: a colour, a position, an outline. The
service's own export answers with a checkerboard, so its public map tiles are read instead.
Pictures that go into the repository come from the public-domain National Map (`federal`).
"""
import json
import math
import subprocess
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import lidar as L  # noqa: E402

AERIAL = L.CACHE / 'aerial'
SERVICE = 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials_{year}_WGS/ImageServer/tile/11/{row}/{col}'
FEDERAL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage'
AGENT = 'village-scene-data/1.0'
SIDE, PX = 100, 12.5  # metres to a square, pixels to a metre
WORLD, CORNER, FINE = 20037508.342789244, (-20037700.0, 30241100.0), 0.07464553541190416
SPAN = 256 * FINE


def mercator(x, z):
    lon, lat = L.lonlat_of(np.asarray(x, float), np.asarray(z, float))
    return lon * WORLD / 180, np.log(np.tan((90 + lat) * math.pi / 360)) * WORLD / math.pi


def tile(year, row, col):
    path = AERIAL / 'tiles' / year / f'{row}-{col}.jpg'
    if not path.exists() or not path.stat().st_size:
        path.parent.mkdir(parents=True, exist_ok=True)
        for attempt in range(6):
            done = subprocess.run(['curl', '-sS', '--fail', '-m', '60', '-A', AGENT, '-o', str(path), SERVICE.format(year=year, row=row, col=col)], capture_output=True)
            if done.returncode == 0:
                break
            time.sleep(3 * (attempt + 1))
        else:
            return None
    return path


def square(year, bx, bz, pool):
    """One 100 m square, bilinear from the tiles under it."""
    from PIL import Image
    from scipy.ndimage import map_coordinates

    out = AERIAL / year / f'{bx:+05d}{bz:+05d}.jpg'
    if out.exists():
        return
    n = int(SIDE * PX)
    u = (np.arange(n) + 0.5) / PX
    mx, _ = mercator(bx * SIDE + u, np.zeros(n) + bz * SIDE)
    _, my = mercator(np.zeros(n), bz * SIDE + u)
    cols, rows = (mx - CORNER[0]) / FINE, (CORNER[1] - my) / FINE
    c0, c1, r0, r1 = int((cols[0] - 1) // 256), int((cols[-1] + 1) // 256), int((rows[0] - 1) // 256), int((rows[-1] + 1) // 256)
    wanted = [(r, c) for r in range(r0, r1 + 1) for c in range(c0, c1 + 1)]
    sheet = np.zeros(((r1 - r0 + 1) * 256, (c1 - c0 + 1) * 256, 3), np.uint8)
    for (r, c), path in zip(wanted, pool.map(lambda rc: tile(year, *rc), wanted)):
        if path:
            try:
                sheet[(r - r0) * 256 : (r - r0 + 1) * 256, (c - c0) * 256 : (c - c0 + 1) * 256] = np.asarray(Image.open(path).convert('RGB'))
            except OSError:
                path.unlink()
                raise
    grid = np.meshgrid(rows - r0 * 256 - 0.5, cols - c0 * 256 - 0.5, indexing='ij')
    image = np.stack([map_coordinates(sheet[:, :, k].astype(np.float32), grid, order=1, mode='nearest') for k in range(3)], axis=2)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(image + 0.5, 0, 255).astype(np.uint8)).save(out, quality=93, subsampling=0)
    for r, c in wanted:  # a tile on the seam is fetched again for the next square: cheaper than keeping all
        if c0 < c < c1 and r0 < r < r1:
            (AERIAL / 'tiles' / year / f'{r}-{c}.jpg').unlink(missing_ok=True)


def load(x0, z0, x1, z1, year='2023'):
    """Any rectangle of the photograph, 8 cm to the pixel. Black where nothing was fetched."""
    from PIL import Image

    h, w = int(round((z1 - z0) * PX)), int(round((x1 - x0) * PX))
    image = np.zeros((h, w, 3), np.uint8)
    n = int(SIDE * PX)
    for bx in range(math.floor(x0 / SIDE), math.floor((x1 - 1e-6) / SIDE) + 1):
        for bz in range(math.floor(z0 / SIDE), math.floor((z1 - 1e-6) / SIDE) + 1):
            path = AERIAL / year / f'{bx:+05d}{bz:+05d}.jpg'
            if not path.exists():
                continue
            part = np.asarray(Image.open(path).convert('RGB'))
            c, r = int(round((bx * SIDE - x0) * PX)), int(round((bz * SIDE - z0) * PX))
            a, b, e, f = max(r, 0), min(r + n, h), max(c, 0), min(c + n, w)
            if b > a and f > e:
                image[a:b, e:f] = part[a - r : b - r, e - c : f - c]
    return image


def federal(x0, z0, x1, z1, path, px=4):
    """The same rectangle from the public-domain federal aerial: what the repository may hold."""
    (west, north), (east, south) = L.lonlat_of(x0, z0), L.lonlat_of(x1, z1)
    query = {'bbox': f'{west},{south},{east},{north}', 'bboxSR': 4326, 'imageSR': 4326, 'size': f'{int((x1 - x0) * px)},{int((z1 - z0) * px)}', 'format': 'jpg', 'f': 'image', 'adjustAspectRatio': 'false'}
    for attempt in range(6):
        done = subprocess.run(['curl', '-sS', '--fail', '-m', '120', '-A', AGENT, '-o', str(path), FEDERAL + '?' + urllib.parse.urlencode(query)])
        if done.returncode == 0:
            return path
        time.sleep(10 * (attempt + 1))
    raise SystemExit('The federal aerial server did not answer.')


def squares(band=60):
    """The 100 m squares that touch the island or lie within `band` metres of it, and the squares
    between the two bridges and Bayshore Boulevard."""
    import cloud

    cloud.BAND = band
    near = cloud.Near()
    cloud.BAND = 280
    wide = cloud.Near()
    found = []
    for bx in range(-9, 16):
        for bz in range(-24, 20):
            gx, gz = np.meshgrid(bx * SIDE + np.arange(2, SIDE, 6.0), bz * SIDE + np.arange(2, SIDE, 6.0))
            x, z = gx.ravel(), gz.ravel()
            if near(x, z).any() or (wide(x, z).any() and z.min() < -1500):
                found.append((bx, bz))
    return found


if __name__ == '__main__':
    year = sys.argv[1] if len(sys.argv) > 1 else '2023'
    todo = squares()
    print(len(todo), 'squares', flush=True)
    with ThreadPoolExecutor(10) as pool:
        for n, (bx, bz) in enumerate(todo):
            for attempt in range(3):
                try:
                    square(year, bx, bz, pool)
                    break
                except OSError as error:
                    print('again', bx, bz, error, flush=True)
            if n % 20 == 0:
                print(n, 'of', len(todo), flush=True)
    print('done', flush=True)
