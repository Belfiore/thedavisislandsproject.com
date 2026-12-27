"""How the bay looks from the air: where the bottom shows through, and where the water is dark.

  python scripts/scene/water.py      writes data/scene/water-2026.json

Read from the overview tiles of the County's aerials of two winters (2021/22 and 2022/23; 2.4 m to the
pixel), the same photographs aerial.py reads up close. The depth of the bay is not surveyed here and
none is claimed: a cell says only how the water looked, on both flights, relative to the open bay
that day. The two agree on every bank and every channel, which is why it is kept.

  shoal   0 to 31: no bottom seen, to bare sand or olive grass showing through
  dark    0 to 31: as light as the open bay, to the near black of the dredged channels and canals
  green   0 to 31: as blue as the open bay, to the olive of the quiet water in the basins

One character a cell in base 32, 24 m to the cell, rows from north to south. The land is filled from
the water beside it, so that a reader may interpolate up to the wall. The photographs themselves are
not kept in the repository (see aerial.py).
"""
import io
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud  # noqa: E402
import lidar as L  # noqa: E402

WEST, NORTH, EAST, SOUTH, CELL = -2700, -2700, 2100, 2892, 24
LEVEL, YEARS = 6, ('2022', '2023')
# For each flight: how light the darkest water is and how light the open bay, as the mean of its three colors.
SPAN = {'2022': (50, 105), '2023': (32, 78)}
CACHE = L.CACHE / 'aerial' / 'overview'


def overview(year):
    """The whole window as one picture, with the pixel each scene position falls on."""
    res = aerial.FINE * 2 ** (11 - LEVEL)
    span = 256 * res
    (ax, ay), (bx, by) = (tuple(map(float, aerial.mercator(*p))) for p in ((WEST, NORTH), (EAST, SOUTH)))
    first, last = int((ax - aerial.CORNER[0]) // span), int((bx - aerial.CORNER[0]) // span)
    top, low = int((aerial.CORNER[1] - ay) // span), int((aerial.CORNER[1] - by) // span)
    sheet = Image.new('RGB', ((last - first + 1) * 256, (low - top + 1) * 256), (255, 255, 255))
    for row in range(top, low + 1):
        for col in range(first, last + 1):
            path = CACHE / year / f'{LEVEL}-{row}-{col}.jpg'
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                url = aerial.SERVICE.replace('/tile/11/', f'/tile/{LEVEL}/').format(year=year, row=row, col=col)
                subprocess.run(['curl', '-sS', '--fail', '-m', '60', '--retry', '4', '-A', aerial.AGENT, '-o', str(path), url], check=True)
            sheet.paste(Image.open(io.BytesIO(path.read_bytes())).convert('RGB'), ((col - first) * 256, (row - top) * 256))

    def pixel(x, z):
        mx, my = aerial.mercator(x, z)
        return ((mx - aerial.CORNER[0]) / res - first * 256).astype(int), ((aerial.CORNER[1] - my) / res - top * 256).astype(int)

    return np.asarray(sheet).astype(float), pixel


def main():
    fine = 2.0  # metres to a sample
    many = int(CELL / fine)
    wide, high = (EAST - WEST) // CELL, (SOUTH - NORTH) // CELL
    gx, gz = np.meshgrid(WEST + (np.arange(wide * many) + 0.5) * fine, NORTH + (np.arange(high * many) + 0.5) * fine)
    points = np.column_stack([gx.ravel(), gz.ravel()])
    land = np.zeros(len(points), bool)
    port = json.loads(Path('data/port/port.json').read_text())
    rings = [np.column_stack(L.scene(np.array(r)[:, 0], np.array(r)[:, 1])) for s in port['shores'] for r in s['rings'][:1]]
    for ring in [*cloud.shore(), *rings]:
        land |= L.within(points, ring[:-1])
    # The chart's land is cut off at the west of its window, and past that the bay's shore runs on south-west.
    past = (gx < -2160) & (gz < -500 + (-2160 - gx) * 0.62 + 60)
    wet = ~land.reshape(gx.shape) & ~past
    # Two samples back from every wall, clear of its shadow, its docks and what is moored there.
    calm = wet.copy()
    for axis in (0, 1):
        for step in (-2, -1, 1, 2):
            calm &= np.roll(wet, step, axis)

    readings = []
    for year in YEARS:
        sheet, pixel = overview(year)
        col, row = pixel(gx, gz)
        rgb = sheet[np.clip(row, 0, sheet.shape[0] - 1), np.clip(col, 0, sheet.shape[1] - 1)]
        light = rgb.mean(axis=2)
        # White is a sheet the flight does not cover, a hull or a wake.
        seen = calm & (light < 215)
        dark, pale = SPAN[year]
        # Sand and grass seen through the water turn it from blue to tan. Trees mirrored in a canal do that as
        # well, but stay dark.
        tan = np.clip((rgb[..., 0] - 0.92 * rgb[..., 2]) / 45, 0, 1) * np.clip((light - pale * 0.82) / (pale * 0.3), 0, 1)
        gloom = 1 - np.clip((light - dark) / (pale - dark), 0, 1)
        # Over the open bay the blue is a little stronger than the green, on both flights, and in a quiet basin weaker.
        olive = np.clip((rgb[..., 1] - rgb[..., 2] + 6) / 24, 0, 1)
        cells = []
        for value, part in ((tan, 50), (gloom, 60), (olive, 50)):
            block = np.where(seen, value, np.nan).reshape(high, many, wide, many).swapaxes(1, 2).reshape(high, wide, -1)
            with np.errstate(all='ignore'):
                cells.append(np.where(np.isfinite(block).sum(axis=2) >= 8, np.nanpercentile(block, part, axis=2), np.nan))
        readings.append(cells)

    def settle(layer, blur):
        """Fills what was not seen from its neighbours, and takes out what is one cell large."""
        known = np.isfinite(layer)
        out, weight, sigma = np.where(known, layer, 0.0), known.astype(float), 0.7
        full = np.where(known, layer, np.nan)
        while not np.isfinite(full).all():
            w = gaussian_filter(weight, sigma)
            fill = gaussian_filter(out, sigma) / np.maximum(w, 1e-9)
            full = np.where(np.isfinite(full), full, np.where(w > 0.02, fill, np.nan))
            sigma *= 1.6
        return gaussian_filter(median_filter(full, 3), blur)

    with np.errstate(all='ignore'):
        import warnings

        warnings.simplefilter('ignore')
        # A bank lies there on both flights. What shows on one alone is mud behind a boat, or a cloud.
        shoal = np.nanmean([r[0] for r in readings], axis=0) * 0.25 + np.nanmin([r[0] for r in readings], axis=0) * 0.75
        gloom = np.nanmean([r[1] for r in readings], axis=0)
        olive = np.nanmean([r[2] for r in readings], axis=0)
        apart = np.nanmean(np.abs(readings[0][0] - readings[1][0]) > 0.5)
    shoal, gloom, olive = settle(shoal, 0.9), settle(gloom, 1.0), settle(olive, 1.2)
    digits = '0123456789abcdefghijklmnopqrstuv'
    rows = lambda layer: [''.join(digits[int(round(v))] for v in line) for line in np.clip(layer, 0, 1) * 31]  # noqa: E731
    data = {
        'about': 'How the bay looks from the air, 24 m to the cell: where the bottom shows (shoal) where the water is dark (dark) and where it is olive (green), 0 to 31 in base 32. No depth is measured or claimed. scripts/scene/water.py',
        'source': 'src-3207',
        'title': 'Hillsborough County aerial photographs, winters 2021/22 and 2022/23, read at 2.4 m to the pixel',
        'date': '2023-01-06',
        'confidence': 'moderate',
        'west': WEST,
        'north': NORTH,
        'cell': CELL,
        'width': wide,
        'height': high,
        'shoal': rows(shoal),
        'dark': rows(gloom),
        'green': rows(olive),
    }
    Path('data/scene/water-2026.json').write_text(json.dumps(data, indent=1) + '\n')
    print(f'{wide} by {high} cells; the two flights differ by more than half on {apart:.1%} of the cells')


main()
