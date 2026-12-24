"""Street View wall colors into looks-2026.json, without rebuilding roofs or the County join.

  python3 scripts/scene/walls.py

Reads data/scene/wall-colors-street-2026.json. A sampled color is written only where the
building's wall is still a default. Hand-authored photographs, the Village survey, and any
other reading already on the wall stay as they are. looks.py calls the same rule when it
rebuilds the file.
"""
import json
from collections import Counter
from pathlib import Path

DATA = Path('data/scene')
STREET = DATA / 'wall-colors-street-2026.json'
LOOKS = DATA / 'looks-2026.json'
HAND = DATA / 'looks-by-hand-2026.json'
SOURCE = 'street-view-2026'
# The looks file uses measured, interpreted and estimated. A calibrated sample is interpreted
# when the grade is high or medium, and estimated when it is low.
LEVEL = {'high': 'interpreted', 'medium': 'interpreted', 'low': 'estimated'}
KEEP = {'default'}
# Phase 7 owns the airport. Sampled colors for those buildings stay in the source file and are not drawn yet.
SKIP = {
    'city-244640', 'city-336607', 'city-192496', 'city-330361', 'city-76403', 'city-273281',
    'city-176190', 'city-354037', 'city-270861', 'city-159443', 'city-318208',
    'city-355762', 'osm-522955264',
}


def load(path):
    return json.loads(path.read_text()) if path.exists() else None


def reading(sample, key):
    color = sample[key].lower()
    grade = sample['confidence']
    note = f"sampled from Street View, {grade}"
    if sample.get('panoDate'):
        note += f", view of {sample['panoDate']}"
    if sample.get('note'):
        note += f". {sample['note']}"
    return {
        'value': color,
        'source': SOURCE,
        'date': sample['date'],
        'confidence': LEVEL[grade],
        'note': note,
    }


def held(look, hand, field):
    """True when a higher reading already gives this field."""
    if hand and field in hand:
        return True
    current = (look or {}).get(field) or {}
    source = current.get('source')
    return bool(source) and source not in KEEP and source != SOURCE


def apply_to(looks, samples, by_hand):
    """Write sampled walls and trims into a looks building table. Returns how many walls were set."""
    n = 0
    for i, sample in samples.items():
        if i not in looks or i in SKIP:
            continue
        row = looks[i]
        hand = by_hand.get(i) or {}
        if not held(row, hand, 'wall'):
            row['wall'] = reading(sample, 'wallColor')
            n += 1
        if sample.get('trimColor') and not held(row, hand, 'trim'):
            row['trim'] = reading(sample, 'trimColor')
    return n


def recount(file):
    fields = file['counts']['fields']
    rows = file['buildings']
    names = list(fields)
    file['counts']['confidence'] = dict(Counter(f['confidence'] for o in rows.values() for f in o.values() if isinstance(f, dict) and 'confidence' in f))
    file['counts']['fields'] = {
        k: dict(Counter(f"{o[k]['source'].split(':')[0]} {o[k]['confidence']}" for o in rows.values() if k in o))
        for k in names
    }


def write_looks(file):
    def row(v):
        return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

    out = []
    for key, value in file.items():
        if isinstance(value, dict) and len(value) > 40:
            out.append(f' {json.dumps(key)}: {{\n' + ',\n'.join(f'  {json.dumps(k)}: {row(v)}' for k, v in value.items()) + '\n }')
        else:
            out.append(f' {json.dumps(key)}: ' + json.dumps(value, indent=1, ensure_ascii=False).replace('\n', '\n '))
    LOOKS.write_text('{\n' + ',\n'.join(out) + '\n}\n')


def apply():
    street = load(STREET)
    looks = load(LOOKS)
    hand = (load(HAND) or {}).get('buildings') or {}
    if not street or not looks:
        raise SystemExit('wall-colors-street-2026.json and looks-2026.json are both needed')
    n = apply_to(looks['buildings'], street['buildings'], hand)
    looks['sources'][SOURCE] = street['sources'][SOURCE]
    looks['built'] = street['built']
    recount(looks)
    write_looks(looks)
    print(f'Street View walls written for {n} buildings; looks-2026.json now {LOOKS.stat().st_size / 1e6:.2f} MB')
    return n


if __name__ == '__main__':
    apply()
