"""Pictures for checking the 2026 scene data by eye. Everything is written to .local/scene/check.

  python scripts/scene/check.py lidar       outlines, roof forms and tree crowns over the lidar
  python scripts/scene/check.py aerial      outlines over a recent public aerial photograph

Station runs down the picture and offset to the right, so the boulevard is a vertical line and
east is on the right. Two pixels to the metre.
"""
import json
import struct
import sys
import time
import zlib
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import lidar as L  # noqa: E402

OUT = L.CACHE / 'check'
PX = 2  # pixels per metre
S0, D0 = L.SCOPE['s'][0] - L.MARGIN, L.SCOPE['d'][0] - L.MARGIN
ROWS = int((L.SCOPE['s'][1] - L.SCOPE['s'][0] + 2 * L.MARGIN) * PX)
COLS = int((L.SCOPE['d'][1] - L.SCOPE['d'][0] + 2 * L.MARGIN) * PX)
TYPES = {'flat': (40, 120, 255), 'parapet': (0, 220, 255), 'hip': (255, 60, 60), 'gable': (255, 170, 0), 'shed': (255, 0, 255), 'unknown': (255, 255, 255)}


def png(path, image):
    """Write an RGB array as a PNG file."""
    h, w, _ = image.shape
    raw = b''.join(b'\x00' + image[y].astype(np.uint8).tobytes() for y in range(h))

    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xFFFFFFFF)

    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def pixel(s, d):
    return (np.asarray(s) - S0) * PX, (np.asarray(d) - D0) * PX


def line(image, a, b, colour, width=1):
    (r0, c0), (r1, c1) = pixel(*a), pixel(*b)
    n = int(max(abs(r1 - r0), abs(c1 - c0)) * 2) + 2
    rows, cols = np.linspace(r0, r1, n), np.linspace(c0, c1, n)
    for dr in range(width):
        for dc in range(width):
            r, c = (rows + dr).astype(int), (cols + dc).astype(int)
            ok = (r >= 0) & (r < image.shape[0]) & (c >= 0) & (c < image.shape[1])
            image[r[ok], c[ok]] = colour


def ring(image, points, colour, width=1):
    for a, b in zip(points, np.roll(points, -1, axis=0)):
        line(image, a, b, colour, width)


def disc(image, s, d, radius, colour):
    r0, c0 = pixel(s, d)
    for t in np.linspace(0, 2 * np.pi, max(12, int(radius * PX * 4))):
        r, c = int(r0 + np.cos(t) * radius * PX), int(c0 + np.sin(t) * radius * PX)
        if 0 <= r < image.shape[0] and 0 <= c < image.shape[1]:
            image[r, c] = colour


def lidar_base():
    data = np.load(L.CACHE / 'lidar-scope.npz')
    S, D, H, C = data['s'], data['d'], data['h'], data['cls']
    r, c = ((S - S0) * PX).astype(int), ((D - D0) * PX).astype(int)
    ok = (r >= 0) & (r < ROWS) & (c >= 0) & (c < COLS)
    image = np.full((ROWS, COLS, 3), 20, dtype=np.uint8)
    top = np.full((ROWS, COLS), -99, dtype=np.float32)
    g = ok & (C == 2)
    shade = np.clip(data['i'][g] / 256, 0, 255).astype(np.uint8)
    image[r[g], c[g]] = np.column_stack([shade, shade, shade]) // 2 + 30
    v = ok & (C == 1) & (H > 4.5)
    image[r[v], c[v]] = (30, 90, 40)
    b = ok & (C == 6)
    np.maximum.at(top, (r[b], c[b]), H[b])
    roof = top > -50
    tone = np.clip((top[roof] - 3) * 22, 40, 255).astype(np.uint8)
    image[roof] = np.column_stack([tone, (tone * 0.8).astype(np.uint8), (tone * 0.55).astype(np.uint8)])
    return image


def draw_outlines(image, heights=None, width=1):
    for b in L.footprints():
        kind = (heights or {}).get(b['id'], {}).get('type')
        colour = TYPES.get(kind, (255, 255, 0)) if heights is not None else (255, 230, 0)
        if L.area_of(b['ring']) < 4:
            continue
        ring(image, b['ring'], colour, width)
        for hole in b['holes']:
            ring(image, hole, colour, width)


def crop(image, s0, s1, d0, d1, scale=1):
    (r0, c0), (r1, c1) = pixel(s0, d0), pixel(s1, d1)
    part = image[int(r0) : int(r1), int(c0) : int(c1)]
    return np.repeat(np.repeat(part, scale, axis=0), scale, axis=1)


def lidar():
    image = lidar_base()
    measured = json.loads((L.CACHE / 'lidar-heights.json').read_text())
    draw_outlines(image, measured['buildings'])
    for m in measured.get('missing', []):
        disc(image, m['s'], m['d'], 4, (255, 0, 255))
    trees = json.loads((L.CACHE / 'lidar-canopy.json').read_text())['trees']
    for t in trees:
        disc(image, t['s'], t['d'], t['radius'], (120, 255, 120))
    png(OUT / 'lidar-scope.png', image)
    png(OUT / 'lidar-village.png', crop(image, -20, 366, -70, 70, 3))
    print('wrote', OUT / 'lidar-scope.png', image.shape)


# The County's 2022 and 2023 orthoimagery is sharper, but its server answers an export with a
# placeholder pattern, so the public-domain federal imagery is used: 0.3 m to the pixel.
AERIAL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer'
AERIAL_CREDIT = 'USGS and USDA, The National Map: NAIP Plus orthoimagery (public domain)'


def bmp(path):
    """Read an uncompressed 24 or 32 bit BMP file as an RGB array."""
    raw = path.read_bytes()
    offset = struct.unpack_from('<I', raw, 10)[0]
    w, h, _, bits = struct.unpack_from('<iiHH', raw, 18)
    step = bits // 8
    row = (w * step + 3) // 4 * 4
    grid = np.frombuffer(raw, dtype=np.uint8, count=row * abs(h), offset=offset).reshape(abs(h), row)[:, : w * step].reshape(abs(h), w, step)
    return (grid[::-1] if h > 0 else grid)[:, :, 2::-1]


def aerial_base(px=4):
    """The latest federal aerial, resampled into the street frame. Kept in .local only."""
    import subprocess
    import urllib.parse

    corners = [L.lonlat_of(*L.unstreet(s, d)) for s in (S0, S0 + ROWS / PX) for d in (D0, D0 + COLS / PX)]
    west, east = min(c[0] for c in corners), max(c[0] for c in corners)
    south, north = min(c[1] for c in corners), max(c[1] for c in corners)
    # The server keeps pixels square in degrees and widens the box to fit, so the picture is
    # asked for with exactly that shape: 0.3 m to the pixel north-south, a little finer east-west.
    bands = 3
    degree = 0.3 / L.KZ
    high = int(round((north - south) / bands / degree))
    north = south + high * bands * degree
    width = int(round((east - west) / degree))
    east = west + width * degree
    height = high * bands
    tiles = []
    OUT.mkdir(parents=True, exist_ok=True)
    for n in range(bands):
        top, bottom = north - (north - south) * n / bands, north - (north - south) * (n + 1) / bands
        jpg, out = OUT / f'aerial-naip-square-{n}.jpg', OUT / f'aerial-naip-square-{n}.bmp'
        if not out.exists():
            query = {'bbox': f'{west},{bottom},{east},{top}', 'bboxSR': 4326, 'imageSR': 4326, 'size': f'{width},{height // bands}', 'format': 'jpg', 'f': 'image'}
            # curl uses the system's certificates, which the County's server needs.
            for attempt in range(6):
                done = subprocess.run(['curl', '-sS', '--fail', '-m', '240', '-A', 'scene-check/1.0', '-o', str(jpg), AERIAL + '/exportImage?' + urllib.parse.urlencode(query)])
                if done.returncode == 0:
                    break
                time.sleep(30 * (attempt + 1))
            else:
                raise SystemExit('The aerial server did not answer. Try again later.')
            subprocess.run(['sips', '-s', 'format', 'bmp', str(jpg), '--out', str(out)], check=True, capture_output=True)
            jpg.unlink()
        tiles.append(bmp(out))
    source = np.vstack(tiles)
    rows, cols = int(ROWS / PX * px), int(COLS / PX * px)
    s, d = np.meshgrid(S0 + (np.arange(rows) + 0.5) / px, D0 + (np.arange(cols) + 0.5) / px, indexing='ij')
    x, z = L.unstreet(s, d)
    lon, lat = L.lonlat_of(x, z)
    c = np.clip(((lon - west) / (east - west) * source.shape[1]).astype(int), 0, source.shape[1] - 1)
    r = np.clip(((north - lat) / (north - south) * source.shape[0]).astype(int), 0, source.shape[0] - 1)
    return source[r, c].copy()


def aerial():
    global PX
    measured = json.loads((L.CACHE / 'lidar-heights.json').read_text())['buildings']
    image = aerial_base(4)
    PX = 4
    for b in L.footprints():
        if L.area_of(b['ring']) < 4:
            continue
        m = measured.get(b['id'], {})
        off = m.get('off') or 0
        colour = (255, 40, 40) if off > 1 else (255, 230, 0)
        ring(image, b['ring'], colour, 2)
        for hole in b['holes']:
            ring(image, hole, colour, 2)
    png(OUT / 'aerial-outlines.png', image)
    png(OUT / 'aerial-village-north.png', crop(image, -10, 180, -75, 75, 2))
    png(OUT / 'aerial-village-south.png', crop(image, 170, 360, -75, 75, 2))
    print('wrote', OUT / 'aerial-outlines.png', image.shape, '·', AERIAL_CREDIT)


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'lidar':
        lidar()
    elif what == 'aerial':
        aerial()
    else:
        raise SystemExit(__doc__)
