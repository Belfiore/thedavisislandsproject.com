"""The ground of the Bayshore landing, as scripts/scene/landing.py wrote it. Only the file itself is read, and the two
it has to agree with: the photograph and the lidar it was measured from are not in Git."""
import json
import re
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / 'data/scene/landing-2026.json'


def metres(points):
    """In the metres of the scene, x east and z south."""
    return [((lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18) for lon, lat in points]


def inside(p, ring):
    odd = False
    for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
        if (az > p[1]) != (bz > p[1]) and p[0] < ax + (p[1] - az) / (bz - az) * (bx - ax):
            odd = not odd
    return odd


def size(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def off(p, ring):
    """How far a point lies from the edge of a ring."""
    best = 1e9
    for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
        dx, dz = bx - ax, bz - az
        k = max(0, min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / ((dx * dx + dz * dz) or 1)))
        best = min(best, ((ax + dx * k - p[0]) ** 2 + (az + dz * k - p[1]) ** 2) ** 0.5)
    return best


class LandingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(FILE.read_text())
        cls.bay = json.loads((ROOT / 'data/scene/bridges-2026.json').read_text())['bayshore']
        cls.region = metres(cls.data['region'][0])
        cls.far = [metres(r) for r in cls.data['mainland']]
        cls.pieces = [(p, metres(p['ring']), [metres(h) for h in p.get('holes', [])]) for p in cls.data['paved']]

    def height(self, x, z):
        """The ground between the middles of four cells."""
        g = self.data['ground']
        (west, north), = metres([(g['west'], g['north'])])
        u, v = (x - west) / g['size'] - 0.5, (z - north) / g['size'] - 0.5
        i, j = int(u // 1), int(v // 1)
        at = [g['navd88'][(j + b) * g['across'] + i + a] for b in (0, 1) for a in (0, 1)]
        self.assertNotIn(None, at, f'no ground at {x:.0f}, {z:.0f}')
        a, b = u - i, v - j
        return (at[0] * (1 - a) * (1 - b) + at[1] * a * (1 - b) + at[2] * (1 - a) * b + at[3] * a * b) / 10

    def test_is_small_and_of_today(self):
        self.assertLess(FILE.stat().st_size, 400_000)
        self.assertEqual(self.data['period'], 'present')
        for source in self.data['sources'].values():
            self.assertTrue(all(source.get(k) for k in ('title', 'url', 'fetched', 'rights', 'method')))

    def test_every_house_and_tree_stands_on_it(self):
        for m in self.bay['massing']:
            self.assertTrue(all(inside(p, self.region) for b in m['blocks'] for p in metres(b['ring'])), m['id'])
        self.assertEqual([t['id'] for t in self.bay['trees'] if not inside(*metres([t['at']]), self.region)], [])

    def test_the_far_land_meets_it_without_gap_or_overlap(self):
        corners = set(map(tuple, self.data['mainland'][0]))
        shared = [p for p in map(tuple, self.data['region'][0]) if p in corners]
        self.assertGreater(len(shared), 15)
        for ring in self.far:
            for p in ring:
                self.assertFalse(inside(p, self.region) and off(p, self.region) > 0.02, p)
        # Only bridge and water there: the chart draws a tongue of land.
        for ring in self.far + [self.region]:
            self.assertFalse(inside((-330, -1750), ring))

    def test_the_ground_is_a_whole_grid_with_a_color_wherever_it_has_a_height(self):
        g = self.data['ground']
        cells = g['across'] * g['down']
        self.assertEqual((g['size'], len(g['navd88']), len(g['tones'])), (5, cells, 3 * cells))
        known = [h for h in g['navd88'] if h is not None]
        self.assertTrue(all(isinstance(h, int) and 0 <= h <= 65 for h in known))
        for k, h in enumerate(g['navd88']):
            tone = g['tones'][3 * k:3 * k + 3]
            self.assertEqual(tone == '...', h is None)
            self.assertTrue(h is None or all(48 <= ord(c) <= 111 for c in tone))

    def test_the_curbs_of_the_boulevard_are_curbs(self):
        steps = []
        for road in self.bay['carriageways']:
            for s in road['stations']:
                for side, gutter, open_ in zip(('left', 'right'), s['gutters_navd88'], s['open']):
                    if not open_:
                        (x, z), = metres([s[side]])
                        steps.append(self.height(x, z) - gutter)
        self.assertGreater(len(steps), 500)
        self.assertGreater(sum(0.05 <= s <= 0.25 for s in steps) / len(steps), 0.99)
        self.assertTrue(all(0 < s < 0.3 for s in steps))

    def test_what_is_paved_is_clean(self):
        self.assertEqual(self.data['counts']['paved'], len(self.pieces))
        self.assertEqual({k: self.data['counts'][k] for k in ('measured', 'interpreted')}, dict(Counter(p['confidence'] for p, *_ in self.pieces)))
        for p, ring, holes in self.pieces:
            self.assertIn(p['surface'], ('asphalt', 'concrete', 'brick'))
            self.assertRegex(p['color'], re.compile('^#[0-9a-f]{6}$'))
            self.assertIn(p['source'], self.data['sources'])
            self.assertGreater(size(ring) - sum(map(size, holes)), 11, p['id'])
            self.assertTrue(all(inside(q, self.region) or off(q, self.region) < 0.05 for q in ring), p['id'])
            for other, theirs, gaps in self.pieces:
                if other is not p:
                    self.assertFalse(any(inside(q, theirs) and off(q, theirs) > 0.05 and not any(inside(q, h) or off(q, h) < 0.05 for h in gaps) for q in ring), f"{p['id']} lies over {other['id']}")

    def test_the_side_streets_reach_the_boulevard(self):
        for street in self.bay['streets']:
            a, b = metres(street['mouth'])
            middle = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            near = min(0 if inside(middle, ring) else off(middle, ring) for _, ring, _ in self.pieces)
            self.assertLess(near, 1.5, street['name'])


if __name__ == '__main__':
    unittest.main()
