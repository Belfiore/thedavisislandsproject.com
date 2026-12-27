"""The sheets a pull request shows: a place as it was drawn, as it is drawn, and the aerial of it.

  node scripts/atlas-audit.mjs --places --url <before> --out .local/places/before --size 900x900 --scale 1
  node scripts/atlas-audit.mjs --places --url <after> --out .local/places/after --size 900x900 --scale 1
  python scripts/scene/places.py .local/places/before .local/places/after docs/pull-requests/atlas-fidelity-2/phase-2

The reference is the public-domain aerial of the National Map (January 2023, 60 cm to the pixel),
because the sharper photographs state no terms of reuse and may not be kept in Git. Both pictures
from above show the same square of ground, north up.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402

SIDE, GAP, HEAD = 560, 10, 34
FONT = ImageFont.load_default(20)


def main(before, after, out, only):
    out.mkdir(parents=True, exist_ok=True)
    held = Path('.local/places/aerial')
    held.mkdir(parents=True, exist_ok=True)
    places = [p for p in json.loads(Path('scripts/atlas-places.json').read_text()) if not only or p['key'] in only]

    def fetch(place):
        (x, z), half, photo = place['at'], place['side'] / 2, held / f"{place['key']}.jpg"
        if not photo.exists():
            aerial.federal(x - half, z - half, x + half, z + half, photo, 1200 / place['side'])

    with ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, places))
    for place in places:
        key, side = place['key'], place['side']
        photo = held / f'{key}.jpg'
        rows = [[('Aerial, January 2023', photo), ('Before, from above', before / f'{key}-top.jpg'), ('After, from above', after / f'{key}-top.jpg')]]
        rows.append([None, ('Before, close to', before / f'{key}-near.jpg'), ('After, close to', after / f'{key}-near.jpg')])
        sheet = Image.new('RGB', (3 * SIDE + 2 * GAP, 2 * (SIDE + HEAD) + GAP), '#f7f3ea')
        pen = ImageDraw.Draw(sheet)
        for j, row in enumerate(rows):
            for i, cell in enumerate(row):
                left, top = i * (SIDE + GAP), j * (SIDE + HEAD + GAP)
                if cell is None:
                    lines = [place['name'], '', f'{side} m from side to side,', 'north up in the pictures from above.', '', 'Aerial: USDA NAIP, public domain.', 'It is seen a little from the side, so', 'tall things lean in it.']
                    pen.multiline_text((left + 14, top + HEAD + 14), '\n'.join(lines), fill='#1f3b2d', font=FONT, spacing=8)
                    continue
                pen.text((left + 4, top + 6), cell[0], fill='#1f3b2d', font=FONT)
                sheet.paste(Image.open(cell[1]).convert('RGB').resize((SIDE, SIDE), Image.LANCZOS), (left, top + HEAD))
        sheet.save(out / f'{key}.jpg', quality=80, optimize=True, progressive=True)
        print(key, round((out / f'{key}.jpg').stat().st_size / 1000), 'KB', flush=True)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:4]), set(sys.argv[4:]))
