"""The private docks of Davis Islands: decks, floats, boat lifts, and the boats that lay at them.

  cd <the checkout that holds .local/scene>
  python <this checkout>/scripts/scene/docks.py                        measure, and write data/scene/docks-2026.json
  python <this checkout>/scripts/scene/docks.py meet                   only fit what is on file to the wall, after shore-2026.json changed
  python <this checkout>/scripts/scene/docks.py sheet out.jpg x0,z0,x1,z1 ...   what is on file, over the aerial

The water gives the lidar of January 2025 almost nothing back, so whatever stands over it stands out by itself:

  1. `tops` keeps the highest and the lowest return of every fifth of a meter, a tile of 100 m at a time.
  2. A deck is a patch as even as a table 0.8 to 2.5 m over the datum, a float one at 0.4 to 0.8. `squared` gives it the straight
     sides and the square corners that docks have, in the direction most of its own edge runs.
  3. `landed` takes away the cap of the seawall, which lies as even beside it, and draws what is left up to the wall. What touches
     neither the land nor another deck was a barge or a boat, and goes.
  4. A boat is a solid shape 1.5 to 4.4 m wide and up to 14 m long, off the decks: her place, her length, her beam and which end is
     the bow show in the lidar as in a photograph, and by her height she hangs in a lift or lies in the water. An empty lift is
     seen as posts and beams round a gap 2.5 to 5 m wide beside a deck.
  5. Under each roof over the water (outbuildings-2026.json) the deck is as the lidar saw it from the side. Where it saw none, a
     boathouse still has a way in: a landing along the wall and a walk down one side, marked estimated.

The City's marina, the yacht club, the docks of the Mirasol, the hospital's shore (src/atlas/marina.ts) and the north dock of the
condominium by the bridge (src/atlas/street/blocks.ts) are drawn piece by piece elsewhere and left out.
"""
import json
import os
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapely
import shapely.ops
from scipy import ndimage as nd
from shapely import affinity
from shapely.geometry import Polygon

HERE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud as K  # noqa: E402

DATA = HERE / 'data/scene'
CELL = 0.2
TILE, CORE, ROUND = 100, 100, 50
#: The level of the lawns over the datum along these shores, and of the water when the lidar was flown.
LAWN, WATER = 1.8, 0.0
#: Drawn piece by piece elsewhere, or no private dock's water: x0, z0, x1, z1.
ELSEWHERE = [(225, -1050, 480, -835), (300, 1000, 1400, 2200), (520, 620, 1400, 1700), (-1000, -2300, 400, -1690), (-900, -2300, -345, -1500), (30, -1080, 90, -1012), (-285, -1626, -246, -1597), (-263.5, -1566, -250, -1553)]


def metres(ring):
    return [((x + 82.458) * 98432.57, (27.922 - z) * 110818.18) for x, z in ring]


def lonlat(p):
    return [round(-82.458 + p[0] / 98432.57, 7), round(27.922 - p[1] / 110818.18, 7)]


def land():
    rings = {}
    for q in json.loads((DATA / 'shore-2026.json').read_text())['stretches']:
        rings.setdefault(q['ring'], []).extend(metres(q['line']))
    return shapely.union_all([Polygon(r).buffer(0) for r in rings.values()])


@lru_cache(40)
def tile(i, j):
    """The highest and the lowest return of each cell of one tile, kept between runs."""
    path = Path('.local/docks/tiles') / f'{i}_{j}.npz'
    if path.exists():
        z = np.load(path)
        return z['top'], z['low']
    x0, z0, n = i * TILE, j * TILE, round(TILE / CELL)
    q = K.load(x0, z0, x0 + TILE, z0 + TILE)
    k = (q['c'] != 7) & (q['c'] != 18)
    x, z, y = q['x'][k], q['z'][k], q['y'][k]
    r, c = ((z - z0) / CELL).astype(int).clip(0, n - 1), ((x - x0) / CELL).astype(int).clip(0, n - 1)
    top, low = np.full((n, n), -9.0, np.float32), np.full((n, n), 99.0, np.float32)
    np.maximum.at(top, (r, c), y)
    np.minimum.at(low, (r, c), y)
    path.parent.mkdir(parents=True, exist_ok=True)
    # Two windows may read one tile at the same moment: each writes its own file, and the whole of it takes the name.
    part = path.with_name(f'{path.stem}.{os.getpid()}.npz')
    np.savez_compressed(part, top=top, low=low)
    part.replace(path)
    return top, low


def tops(x0, z0, x1, z1):
    """The same over any rectangle whose sides are whole meters."""
    w, d = round((x1 - x0) / CELL), round((z1 - z0) / CELL)
    top, low = np.full((d, w), -9.0, np.float32), np.full((d, w), 99.0, np.float32)
    per = round(1 / CELL)
    for i in range(int(x0 // TILE), int((x1 - 1) // TILE) + 1):
        for j in range(int(z0 // TILE), int((z1 - 1) // TILE) + 1):
            a, b = max(x0, i * TILE), min(x1, (i + 1) * TILE)
            c, e = max(z0, j * TILE), min(z1, (j + 1) * TILE)
            for to, of in zip((top, low), tile(i, j)):
                to[int(c - z0) * per : int(e - z0) * per, int(a - x0) * per : int(b - x0) * per] = of[int(c - j * TILE) * per : int(e - j * TILE) * per, int(a - i * TILE) * per : int(b - i * TILE) * per]
    return top, low


def frame(shape):
    """The way most of the edge of a shape runs, in radians, a quarter turn being the same way."""
    p = np.array(shapely.simplify(shape, 0.35).exterior.coords)
    d = np.diff(p, axis=0)
    long = np.hypot(*d.T)
    a = np.arctan2(d[:, 1], d[:, 0]) * 4
    return float(np.arctan2((long**2 * np.sin(a)).sum(), (long**2 * np.cos(a)).sum()) / 4)


def squared(mask, x0, z0):
    """The outline of a patch of cells with its corners square to the way it runs: rectangles, as docks are."""
    j = shapely.union_all([shapely.box(c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL) for r, c in zip(*np.nonzero(mask))])
    whole = max(getattr(j, 'geoms', [j]), key=lambda g: g.area)
    turn = frame(whole)
    c, s = np.cos(turn), np.sin(turn)
    r, k = np.nonzero(mask)
    # Four places to a cell, turned into the frame of the dock and counted there.
    ox, oz = (np.concatenate([(v + a) * CELL for a in o]) for v, o in ((k, (0.25, 0.75, 0.25, 0.75)), (r, (0.25, 0.25, 0.75, 0.75))))
    u, v = ox * c + oz * s, -ox * s + oz * c
    u0, v0 = u.min(), v.min()
    n, m = int((u.max() - u0) / CELL) + 3, int((v.max() - v0) / CELL) + 3
    grid = np.zeros((m, n))
    np.add.at(grid, (((v - v0) / CELL).astype(int) + 1, ((u - u0) / CELL).astype(int) + 1), 1)
    on = nd.binary_closing(np.pad(grid >= 1, 4), np.ones((3, 3)), iterations=2)
    on = nd.binary_opening(on, np.ones((4, 4)))[4:-4, 4:-4]
    if not on.any():
        return None
    # Lines where many cells of the edge lie are the sides, and every cell goes to the piece of the checkerboard between them.
    cuts = []
    for axis in (0, 1):
        edge = np.abs(np.diff(np.pad(on, 1).astype(int), axis=axis)).sum(axis=1 - axis)
        lines, wait = [], edge.astype(float)
        soft = nd.uniform_filter1d(wait, 3) * 3
        while True:
            at = int(np.argmax(soft))
            if soft[at] < 4:
                break
            near = slice(max(0, at - 1), at + 2)
            lines.append(float((np.arange(len(wait))[near] * wait[near]).sum() / max(wait[near].sum(), 1e-9)))
            soft[max(0, at - 3) : at + 4] = 0
        cuts.append(sorted(lines))
    rows, cols = cuts
    parts = []
    for a, b in zip(rows, rows[1:]):
        for p, q in zip(cols, cols[1:]):
            block = on[max(0, int(round(a)) - 0) : int(round(b)), int(round(p)) : int(round(q))]
            if block.size and block.mean() > 0.5:
                parts.append(shapely.box(p, a, q, b))
    if not parts:
        return None
    shape = shapely.union_all(parts)
    shape = max(getattr(shape, 'geoms', [shape]), key=lambda g: g.area)
    shape = Polygon(shape.exterior, [h for h in shape.interiors if Polygon(h).area * CELL**2 > 0.8])
    back = lambda p: np.column_stack([((p[:, 0] - 1) * CELL + u0) * c - ((p[:, 1] - 1) * CELL + v0) * s + x0, ((p[:, 0] - 1) * CELL + u0) * s + ((p[:, 1] - 1) * CELL + v0) * c + z0])
    return shapely.simplify(shapely.transform(shape, back), 0.05)


def turned(shape, turn, back=False):
    """A shape in the frame of a dock, or back in the scene's."""
    return affinity.rotate(shape, np.degrees(turn if back else -turn), origin=(0, 0))


def reached(part, ground, turn):
    """A deck drawn out to the wall it starts from, a little way off, and cut off there."""
    gap = part.distance(ground)
    near = part.intersection(ground.buffer(gap + 0.7))
    p, q = shapely.ops.nearest_points(part, ground)
    aim = np.arctan2(q.y - p.y, q.x - p.x) if gap > 0.05 else None
    for foot in getattr(near, 'geoms', [near]):
        if foot.geom_type != 'Polygon' or foot.area < 0.2 or aim is None:
            continue
        # Along the side of the deck that points most nearly at the land.
        way = turn + round((aim - turn) / (np.pi / 2)) * np.pi / 2
        ahead = affinity.translate(foot, np.cos(way) * (gap + 1.4), np.sin(way) * (gap + 1.4))
        part = part.union(foot.union(ahead).convex_hull)
    part = part.buffer(0.05, join_style='mitre').buffer(-0.05, join_style='mitre').difference(ground)
    return max(getattr(part, 'geoms', [part]), key=lambda g: g.area)


def landed(shape, ground):
    """A deck without the seawall's cap beside it, each piece drawn up to the wall it starts from."""
    turn = frame(shape)
    out = []
    # What is no more than a wall's cap: a strip along the land. Opened by a hand and a half, so that no shred of it stays.
    core = shape.difference(ground.buffer(1.5)).buffer(-0.38, join_style='mitre').buffer(0.38, join_style='mitre')
    for part in getattr(core, 'geoms', [core]):
        if part.geom_type != 'Polygon' or part.area < 2.4:
            continue
        if part.distance(ground) < 2.3:
            part = reached(part, ground, turn)
        out.append(shapely.simplify(Polygon(part.exterior, [h for h in part.interiors if Polygon(h).area > 0.8]), 0.06))
    return out


def pale(x0, z0, x1, z1, shape):
    """What is pale, and what is green, of the aerial, cell by cell."""
    from PIL import Image

    a = np.asarray(Image.fromarray(aerial.load(x0, z0, x1, z1)).convert('RGB').resize((shape[1], shape[0]), Image.BOX)).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (a.min(-1) > 138) & (a.max(-1) - a.min(-1) < 48), (g > r + 4) & (g > b + 14)


def found(x0, z0, x1, z1, ground, roofs):
    """Decks, floats, lifts and boats over the water of one window."""
    top, low = tops(x0, z0, x1, z1)
    d, w = top.shape
    gx, gz = np.meshgrid(x0 + (np.arange(w) + 0.5) * CELL, z0 + (np.arange(d) + 0.5) * CELL)
    here = shapely.box(x0, z0, x1, z1)
    ground = ground.intersection(here.buffer(5))
    dry = shapely.contains_xy(ground, gx, gz)
    wet = ~dry
    if not dry.any() or not wet.any():
        return []
    under = shapely.contains_xy(roofs.intersection(here), gx, gz)
    ones = np.ones((3, 3))

    def even(values, least, most, by):
        seen = (values > least) & (values < most)
        v = np.where(seen, values, 0).astype(float)
        n = nd.uniform_filter(seen.astype(float), 3)
        mean = nd.uniform_filter(v, 3) / np.maximum(n, 1e-6)
        spread = np.sqrt(np.maximum(nd.uniform_filter(v * v, 3) / np.maximum(n, 1e-6) - mean**2, 0))
        return seen & (n > 0.4) & (spread < by)

    def patches(mask, values):
        tags, count = nd.label(mask)
        for t, box in enumerate(nd.find_objects(tags), 1):
            m = tags[box] == t
            if m.sum() * CELL**2 < 2.2:
                continue
            shape = squared(m, x0 + box[1].start * CELL, z0 + box[0].start * CELL)
            if shape is not None and shape.area > 2:
                own = values[box][m & (values[box] > 0.3) & (values[box] < 3)]
                if len(own):
                    yield shape, float(np.median(own))

    _, green = pale(x0, z0, x1, z1, top.shape)
    near = ground.buffer(50)
    disk = np.hypot(*np.mgrid[-3:4, -3:4]) < 3.4
    clear = (top < 6.8) & wet & ~nd.binary_dilation(under, ones, iterations=2) & ~nd.binary_dilation(top > 7.5, np.ones((5, 5)))
    aboard = np.zeros_like(wet)

    def hulls(mask):
        """The boats of a mask: long, narrow, full and neither green nor flat. Their cells are marked in `aboard`."""
        out = []
        tags, count = nd.label(nd.binary_opening(nd.binary_closing(mask, ones), disk))
        for t, box in enumerate(nd.find_objects(tags), 1):
            m = tags[box] == t
            if not 7 < m.sum() * CELL**2 < 52:
                continue
            r, c = np.nonzero(m)
            p = np.column_stack([x0 + (c + box[1].start + 0.5) * CELL, z0 + (r + box[0].start + 0.5) * CELL])
            mid = p.mean(0)
            if not near.contains(shapely.Point(mid)):
                continue
            # Her length runs the way she is most spread out.
            _, _, vt = np.linalg.svd(p - mid, full_matrices=False)
            u, v = vt[0], np.array([-vt[0][1], vt[0][0]])
            s, o = (p - mid) @ u, (p - mid) @ v
            a, b = np.percentile(s, [0.5, 99.5])
            e, f = np.percentile(o, [3, 97])
            long, beam = b - a + CELL, f - e + CELL
            full = m.sum() * CELL**2 / (long * beam)
            if not (4.2 < long < 14.5 and 1.6 < beam < 5.1 and long / beam > 1.5 and full > 0.62):
                continue
            # Two side by side fall apart higher up, into two that are each as large as a boat.
            if m.sum() * CELL**2 < 0.76 * shapely.MultiPoint(p).convex_hull.buffer(CELL / 2).area:
                continue
            apart = False
            for over in (2.45, 2.9, 3.4):
                parts, many = nd.label(nd.binary_opening(m & (top[box] > over), disk))
                apart |= sum(n * CELL**2 > 5.5 for n in np.bincount(parts.ravel())[1:]) > 1
            if apart:
                continue
            ys = top[box][m]
            ys = ys[ys > 0.5]
            # A deck is flat; a tree over the water is green, and rough.
            flat = (np.abs(ys - np.median(ys)) < 0.12).mean()
            rough = np.nanmedian(np.abs(np.diff(np.where(m, top[box], np.nan), axis=1)))
            if flat > 0.6 or green[box][m].mean() > 0.3 or rough > 0.34:
                continue
            mid = mid + v * (e + f) / 2 + u * (a + b) / 2
            # The bow is the end that narrows.
            ends = [np.ptp(o[k < 0.16 * long]) if (k < 0.16 * long).sum() > 3 else 0 for k in (s - a, b - s)]
            if ends[0] < ends[1]:
                u = -u
            turn = float(np.arctan2(u[1], u[0]))
            hull = affinity.translate(affinity.rotate(shapely.box(-long / 2, -beam / 2, long / 2, beam / 2), np.degrees(turn), origin=(0, 0)), *mid)
            if hull.intersection(ground).area > 0.04 * hull.area:
                continue
            aboard[box] |= m
            out.append({'kind': 'boat', 'shape': hull, 'at': mid, 'turn': turn, 'long': float(long), 'beam': float(min(beam, 0.4 * long, 4.2)), 'raised': bool(np.median(ys) > 2.1), 'full': round(float(full), 2)})
        return out

    # The boats in lifts first: they hang above the decks, and their own decks must not be taken for those.
    # Two side by side stand apart only higher up, above their lifts and rails.
    boats = []
    for over in (2.05, 2.45, 2.9, 3.4):
        boats += hulls((top > over) & clear & ~nd.binary_dilation(aboard, ones))
    aboard = nd.binary_dilation(aboard, ones, iterations=2)
    deck = (even(np.where(low < 90, low, -9), 0.8, 2.5, 0.08) | even(top, 0.8, 2.5, 0.08)) & ~aboard
    deck = nd.binary_opening(nd.binary_closing(deck, ones, iterations=2), ones) & wet & ~aboard
    # The cap of the wall lies as even as a deck. Straight out from the land a dock goes on for more than three and a half meters:
    # what does not is the wall, but for a platform beside it, which is short for its depth.
    off = nd.distance_transform_edt(wet) * CELL
    soft = nd.gaussian_filter(off, 4)
    gz_, gx_ = np.gradient(soft)
    size = np.hypot(gx_, gz_) + 1e-6
    r, c = np.nonzero(deck & (off < 3.6))
    goes = np.zeros(len(r), bool)
    for far in (3.7, 4.0):
        step = (far - off[r, c]) / CELL
        goes |= deck[np.clip(np.round(r + gz_[r, c] / size[r, c] * step).astype(int), 0, d - 1), np.clip(np.round(c + gx_[r, c] / size[r, c] * step).astype(int), 0, w - 1)]
    cap = np.zeros_like(deck)
    cap[r[~goes], c[~goes]] = True
    tags, count = nd.label(nd.binary_opening(cap, ones, iterations=2))
    for t, box in enumerate(nd.find_objects(tags), 1):
        m = tags[box] == t
        deep = off[box][m].max()
        if deep > 1.9 and m.sum() * CELL**2 < 3.4 * deep**2:
            cap[box] &= ~nd.binary_dilation(m, ones, iterations=2)
    deck = nd.binary_opening(deck & ~cap, ones, iterations=1)
    floats = nd.binary_opening(nd.binary_closing(even(top, 0.42, 0.8, 0.05), ones), ones, iterations=2) & wet & ~deck
    rows = []
    for mask, kind, values in ((deck, 'deck', low), (floats, 'float', top)):
        for shape, y in patches(mask, values):
            rows += [{'kind': kind, 'shape': part, 'y': y} for part in landed(shape, ground)]

    # The boats afloat lie no higher than a deck: what stands solid over the water beside the decks, once the beams are opened away.
    big = [r['shape'] for r in rows if r['shape'].area > 11 or r['shape'].distance(ground) < 0.3]
    solid = shapely.contains_xy(shapely.union_all(big).buffer(0.2), gx, gz) if big else np.zeros_like(wet)
    boats += hulls((top > 0.9) & clear & ~solid & ~aboard)
    rows = [r for r in rows if not (r['shape'].area < 16 and any(b['shape'].buffer(0.4).intersection(r['shape']).area > 0.6 * r['shape'].area for b in boats))]

    # The lifts: posts and beams beside a deck, off the roofs and clear of the trees.
    level = np.zeros_like(wet)
    for r in rows:
        if r['kind'] == 'deck':
            level |= shapely.contains_xy(r['shape'].buffer(0.2), gx, gz)
    tall = nd.binary_dilation(top > 6.6, np.ones((7, 7)))
    rest = (top > 1.0) & wet & ~level & ~nd.binary_dilation(under, ones) & ~tall & ~green
    tags, count = nd.label(nd.binary_closing(rest, np.ones((7, 7))))
    solid = [r['shape'] for r in rows if r['kind'] == 'deck']
    for t, box in enumerate(nd.find_objects(tags), 1):
        m = (tags[box] == t) & rest[box]
        if m.sum() < 50:
            continue
        r, c = np.nonzero(m)
        p = np.column_stack([x0 + (c + box[1].start + 0.5) * CELL, z0 + (r + box[0].start + 0.5) * CELL])
        ys = top[box][m]
        mid = shapely.Point(p.mean(0))
        if not solid or ground.distance(mid) > 26:
            continue
        beside = min(solid, key=lambda g: g.distance(mid))
        if beside.distance(mid) > 5 or np.percentile(ys, 90) < 1.9:
            continue
        turn = frame(beside)
        q = np.column_stack([p[:, 0] * np.cos(turn) + p[:, 1] * np.sin(turn), -p[:, 0] * np.sin(turn) + p[:, 1] * np.cos(turn)])
        (a, b), (e, f) = np.percentile(q[:, 0], [2, 98]), np.percentile(q[:, 1], [2, 98])
        if f - e > b - a:
            turn, a, b, e, f = turn + np.pi / 2, e, f, -b, -a
        long, wide = b - a, f - e
        if not (2.3 < wide < 5.4 and 2.8 < long < 9) or m.sum() * CELL**2 / (long * wide) < 0.16 or ground.distance(mid) < 1.6:
            continue
        u, v = (a + b) / 2, (e + f) / 2
        at = np.array([u * np.cos(turn) - v * np.sin(turn), u * np.sin(turn) + v * np.cos(turn)])
        shape = affinity.translate(affinity.rotate(shapely.box(-long / 2, -wide / 2, long / 2, wide / 2), np.degrees(turn), origin=(0, 0)), *at)
        rows.append({'kind': 'lift', 'shape': shape, 'at': at, 'turn': float(turn), 'long': float(long), 'wide': float(wide), 'y': float(np.percentile(ys, 92))})
    return rows + boats


def roofed():
    return shapely.MultiPolygon([Polygon(metres(b['footprint']['ring'])).buffer(0) for b in json.loads((DATA / 'outbuildings-2026.json').read_text())['buildings'] if b['over'] == 'water'])


def one(box):
    ground, roofs = GROUND
    x0, z0 = box[0] * CORE, box[1] * CORE
    out = []
    for r in found(x0 - ROUND, z0 - ROUND, x0 + CORE + ROUND, z0 + CORE + ROUND, ground, roofs):
        p = r['shape'].representative_point() if r['kind'] in ('deck', 'float') else r['shape'].centroid
        if x0 <= p.x < x0 + CORE and z0 <= p.y < z0 + CORE and not any(a <= p.x < c and b <= p.y < d for a, b, c, d in ELSEWHERE):
            out.append(r)
    return out


def joined(rows, ground, roofs):
    """What hangs together with the land, a piece at a time: the rest was a barge, or a boat taken for a deck."""
    # A roof over the water that reaches the land hides the deck under it, and what lies round it hangs on that.
    ground = shapely.union_all([ground] + [g.buffer(0.3) for g in roofs.geoms if g.distance(ground) < 1.2])
    firm = [r for r in rows if r['kind'] in ('deck', 'float')]
    on = [r for r in firm if r['shape'].distance(ground) < 0.6]
    left = [r for r in firm if not any(r is o for o in on)]
    while True:
        # A deck with a step or a hand's gap to the next, or a float beside the pier it is tied to.
        more = [r for r in left if any(r['shape'].distance(o['shape']) < (1.0 if r['kind'] == 'deck' else 2.6) for o in on)]
        if not more:
            break
        on += more
        left = [r for r in left if not any(r is o for o in more)]
    held = shapely.union_all([r['shape'] for r in on] + [ground])
    return on + [r for r in rows if r['kind'] in ('lift', 'boat') and r['shape'].distance(held) < 2.6]


def berthed(rows, roofs):
    """Each raised boat on her lift, and no two things in one place."""
    decks = shapely.union_all([r['shape'] for r in rows if r['kind'] in ('deck', 'float')])
    boats, lifts, out = [], [], [r for r in rows if r['kind'] in ('deck', 'float')]
    for b in sorted((r for r in rows if r['kind'] == 'boat'), key=lambda r: -r['long']):
        if any(b['shape'].intersection(o['shape']).area > 0.15 * b['shape'].area for o in boats) or b['shape'].intersection(decks).area > 0.35 * b['shape'].area:
            continue
        boats.append(b)
    for l in sorted((r for r in rows if r['kind'] == 'lift'), key=lambda r: -r['shape'].area):
        if any(l['shape'].intersection(o['shape']).area > 0.2 * l['shape'].area for o in lifts) or l['shape'].intersection(decks).area > 0.4 * l['shape'].area or roofs.intersects(l['shape']) and l['shape'].intersection(shapely.union_all(list(roofs.geoms))).area > 0.3 * l['shape'].area:
            continue
        mine = [b for b in boats if b['shape'].centroid.distance(l['shape'].centroid) < 2.6]
        if mine:
            # The posts stand round her, not the other way about: the lift takes her place and heading.
            b = mine[0]
            b['raised'] = True
            continue
        lifts.append(l)
    for b in boats:
        if b['raised']:
            lifts.append({'kind': 'lift', 'shape': b['shape'], 'at': b['at'], 'turn': b['turn'], 'long': min(4.6, 0.55 * b['long']), 'wide': b['beam'] + 0.9, 'boat': True})
    return out + lifts + boats


def shade(shape):
    """The color of a deck in the sun: the middle of the lighter half of its pixels, without the boats and the white boxes on it. What is
    darker than any weathered board lay in the shade that day, and has none."""
    from PIL import Image

    x0, z0, x1, z1 = shape.bounds
    x0, z0, x1, z1 = np.floor(x0), np.floor(z0), np.ceil(x1), np.ceil(z1)
    size = (int((x1 - x0) * 8), int((z1 - z0) * 8))
    a = np.asarray(Image.fromarray(aerial.load(x0, z0, x1, z1)).convert('RGB').resize(size, Image.BOX)).astype(float)
    gx, gz = np.meshgrid(x0 + (np.arange(size[0]) + 0.5) / 8, z0 + (np.arange(size[1]) + 0.5) / 8)
    p = a[shapely.contains_xy(shape.buffer(-0.2), gx, gz)]
    if len(p) < 40:
        return None
    light = p @ [0.3, 0.59, 0.11]
    leaf = (p[:, 1] > p[:, 0] + 3) & (p[:, 1] > p[:, 2] + 12)
    keep = p[(light > np.percentile(light, 45)) & (light < np.percentile(light, 92)) & ~leaf]
    if len(keep) < 25 or np.median(keep @ [0.3, 0.59, 0.11]) < 118:
        return None
    r, g, b = np.median(keep, axis=0)
    # No boards are green or blue: what leans that way has the water, a tree or the sky in it.
    g, b = min(g, r), min(b, r)
    return '#%02x%02x%02x' % tuple(int(v) for v in (r, g, b))


def boathouses(rows, ground):
    """The deck inside a boathouse, where the lidar saw none: a landing along the wall and a walk down one side."""
    out = []
    for b in json.loads((DATA / 'outbuildings-2026.json').read_text())['buildings']:
        if b['over'] != 'water':
            continue
        roof = Polygon(metres(b['footprint']['ring'])).buffer(0)
        off = roof.difference(ground)
        if off.area < 8 or roof.distance(ground) > 7:
            continue
        round_ = [r for r in rows if r['kind'] in ('deck', 'float') and r['shape'].distance(roof) < 1.2]
        held = shapely.union_all([r['shape'] for r in round_]) if round_ else Polygon()
        if round_ and held.distance(ground) < 0.6 and held.intersection(roof.buffer(0.6)).area > 0.16 * roof.area:
            continue
        box = np.array(roof.minimum_rotated_rectangle.exterior.coords)[:4]
        side = min(range(4), key=lambda k: shapely.LineString([box[k], box[(k + 1) % 4]]).distance(ground) + 0.2 * shapely.Point((box[k] + box[(k + 1) % 4]) / 2).distance(ground))
        a, b_ = box[side], box[(side + 1) % 4]
        along = (b_ - a) / np.hypot(*(b_ - a))
        out_ = np.array(box[(side + 3) % 4]) - a
        deep = np.hypot(*out_)
        out_ = out_ / deep
        wide = np.hypot(*(b_ - a))
        reach = shapely.LineString([a, b_]).distance(ground) + 2.5
        at = lambda s, t: a + along * s + out_ * t
        landing = Polygon([at(0.15, -reach), at(wide - 0.15, -reach), at(wide - 0.15, 1.3), at(0.15, 1.3)])
        walk = Polygon([at(0.15, 0.5), at(1.25, 0.5), at(1.25, deep - 0.2), at(0.15, deep - 0.2)])
        shape = landing.union(walk).difference(ground).difference(held.buffer(0.05)).buffer(-0.2, join_style=2).buffer(0.2, join_style=2)
        if shape.is_empty:
            continue
        shape = max(getattr(shape, 'geoms', [shape]), key=lambda g: g.area)
        out.append({'kind': 'deck', 'shape': shapely.simplify(shape, 0.05), 'y': 1.55, 'why': 'under a roof over the water, where the lidar saw no deck'})
    return out


def measured():
    global GROUND
    from multiprocessing import Pool

    ground, roofs = land(), roofed()
    GROUND = (ground, roofs)
    shore, cells = ground.boundary, set()
    for g in getattr(shore, 'geoms', [shore]):
        for s in np.arange(0, g.length, 10):
            p = g.interpolate(s)
            cells |= {(int((p.x + a) // CORE), int((p.y + b) // CORE)) for a in (-60, 0, 60) for b in (-60, 0, 60)}
    cells = sorted(c for c in cells if not any(a <= c[0] * CORE and (c[0] + 1) * CORE <= x and b <= c[1] * CORE and (c[1] + 1) * CORE <= z for a, b, x, z in ELSEWHERE))
    with Pool(2) as pool:
        rows = [r for rs in pool.imap(one, cells, chunksize=3) for r in rs]
    rows = joined(rows, ground, roofs)
    rows += boathouses(rows, ground)
    return berthed(rows, roofs)


def write():
    rows, kept, names = measured(), [], set()
    for r in sorted(rows, key=lambda r: (['deck', 'float', 'lift', 'boat'].index(r['kind']), r['shape'].centroid.y, r['shape'].centroid.x)):
        c = r['shape'].centroid
        name = f"{r['kind'][:2]}k-{round(c.x)}-{round(c.y)}"
        while name in names:
            name += 'b'
        names.add(name)
        row = {'id': name, 'kind': r['kind']}
        if r['kind'] in ('deck', 'float'):
            row['ring'] = [lonlat(p) for p in r['shape'].exterior.coords[:-1]]
            if len(r['shape'].interiors):
                row['holes'] = [[lonlat(p) for p in h.coords[:-1]] for h in r['shape'].interiors]
            row['high'] = round(r['y'] - WATER, 2)
            tone = shade(r['shape'])
            if tone:
                row['color'] = tone
            told = {'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'estimated' if 'why' in r else 'measured'}
            if 'why' in r:
                told['basis'] = r['why']
        else:
            # Its bearing is the compass direction of the bow, or of the longer side of a lift.
            row |= {'at': lonlat(r['at']), 'bearing': round(float(np.degrees(np.pi / 2 + r['turn'])) % 360), 'long': round(r['long'], 1), 'wide': round(r.get('wide', r.get('beam')), 1)}
            if r['kind'] == 'boat':
                row['raised'] = bool(r['raised'])
                told = {'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'interpreted'}
            else:
                told = {'source': 'usgs-lidar-2025', 'date': '2025-01', 'confidence': 'interpreted'}
        kept.append(row | told)
    save(kept)
    meet()


def spans():
    """The decks of the bridges over the canals and the bay, from edge to edge (bridges-2026.json). A bridge over the water lies as
    level as a dock, and the cars and the rails on it pass for boats and lifts."""
    out = []
    for b in json.loads((DATA / 'bridges-2026.json').read_text())['bridges']:
        edge = [metres([s[side] for s in b['stations']]) for side in ('left', 'right')]
        out += [Polygon([edge[0][i], edge[0][i + 1], edge[1][i + 1], edge[1][i]]).convex_hull for i in range(len(edge[0]) - 1)]
    return shapely.union_all(out).buffer(1.2)


def meet():
    """The docks on file against the wall as shore-2026.json has it now: cut off at it, or drawn up to it, where it has been moved
    since they were read. What lies on the land by the new line goes."""
    ground, bridges, kept = land(), spans(), []
    rows = json.loads((DATA / 'docks-2026.json').read_text())['docks']
    place = lambda r: shapely.Point(metres([r['at']])[0])
    # What lies nearer to the wall than half its own width is no boat, but something that stands at the wall. The lift told from it goes too.
    aground = [place(r) for r in rows if r['kind'] == 'boat' and place(r).distance(ground) < max(1.25, r['wide'] / 2)]
    for r in rows:
        if 'at' in r and any(place(r).distance(q) < 0.3 for q in aground):
            continue
        p = Polygon(metres(r['ring'])).representative_point() if 'ring' in r else shapely.Point(metres([r['at']])[0])
        if any(a <= p.x < c and b <= p.y < d for a, b, c, d in ELSEWHERE):
            continue
        if bridges.contains(p):
            continue
        if r['kind'] in ('deck', 'float'):
            was = Polygon(metres(r['ring']), [metres(h) for h in r.get('holes', [])]).buffer(0)
            now = was.difference(ground)
            now = max(getattr(now, 'geoms', [now]), key=lambda g: g.area) if not now.is_empty else now
            # What is left over at the wall is its cap and no dock.
            if now.area < 2.4 or now.intersection(ground.buffer(1.5)).area > 0.93 * now.area:
                continue
            if 0.02 < now.distance(ground) < 1.2 and r['kind'] == 'deck':
                now = reached(now, ground, frame(now))
            if now.symmetric_difference(was).area > 0.02:
                now = shapely.simplify(now, 0.06)
                r['ring'] = [lonlat(p) for p in now.exterior.coords[:-1]]
                r.pop('holes', None)
                holes = [[lonlat(p) for p in h.coords[:-1]] for h in now.interiors if Polygon(h).area > 0.8]
                if holes:
                    r = {k: v for k, v in list(r.items())[:3]} | {'holes': holes} | {k: v for k, v in list(r.items())[3:]}
        else:
            turn = np.radians(r['bearing'] - 90)
            box = affinity.translate(affinity.rotate(shapely.box(-r['long'] / 2, -r['wide'] / 2, r['long'] / 2, r['wide'] / 2), np.degrees(turn), origin=(0, 0)), *metres([r['at']])[0])
            if box.intersection(ground).area > 0.08 * box.area:
                continue
        kept.append(r)
    print(len(rows) - len(kept), 'of', len(rows), 'lay on the land, or are drawn elsewhere')
    save(kept)


def save(kept):
    from collections import Counter

    note = 'The private docks of the island over the water: decks and floats with their height over the water that day, boat lifts, and the boats seen at them. Written by scripts/scene/docks.py, which says how each is read. `color` is that of the boards in the sun of the photograph, and is wanting where none was to be seen. The boats are those of that January; what kind a boat is is told from her length alone.'
    text = json.dumps({'period': '2026', 'name': 'docks-2026', 'note': note, 'sources': {'usgs-lidar-2025': 'USGS lidar of Hillsborough County, flown January 2025; public domain.', 'county-aerial-2023': 'Hillsborough County aerial photography, November 2022 to January 2023; measured from, not reproduced.'}, 'counts': dict(Counter(r['kind'] for r in kept)), 'docks': []}, indent=1)
    (DATA / 'docks-2026.json').write_text(text[: text.rindex('[]')] + '[\n' + ',\n'.join('  ' + json.dumps(r) for r in kept) + '\n ]\n}\n')
    print(Counter((r['kind'], r['confidence'], r.get('raised')) for r in kept))


def sheet(out, boxes, k=10):
    from PIL import Image, ImageDraw

    ground, roofs, ims = land(), roofed(), []
    rows = json.loads((DATA / 'docks-2026.json').read_text())['docks']
    for x0, z0, x1, z1 in boxes:
        size = (int((x1 - x0) * k), int((z1 - z0) * k))
        im = Image.fromarray(aerial.load(x0, z0, x1, z1)).convert('RGB').resize(size)
        pen = ImageDraw.Draw(im)
        put = lambda c: [((x - x0) * k, (z - z0) * k) for x, z in c]
        for g in getattr(ground, 'geoms', [ground]):
            pen.line(put(g.exterior.coords), fill='white')
        for g in roofs.geoms:
            pen.line(put(g.exterior.coords), fill='orange', width=2)
        for r in rows:
            tone = {'deck': (255, 60, 200), 'float': (60, 255, 90), 'boat': (255, 255, 60), 'lift': (60, 240, 255)}[r['kind']]
            if 'ring' in r:
                for ring in (r['ring'], *r.get('holes', [])):
                    p = put(metres(ring))
                    pen.line(p + p[:1], fill=tone if r['confidence'] == 'measured' else (255, 120, 60), width=2)
            else:
                t, (a, b) = np.radians(r['bearing'] - 90), metres([r['at']])[0]
                l, w = r['long'] / 2, r['wide'] / 2
                corners = [(l, w), (l, -w), (-l, -w), (-l, w)] if r['kind'] == 'lift' else [(l, 0), (l * 0.5, -w), (-l, -w), (-l, w), (l * 0.5, w)]
                p = put([(a + i * np.cos(t) - j * np.sin(t), b + i * np.sin(t) + j * np.cos(t)) for i, j in corners])
                pen.line(p + p[:1], fill=tone, width=2 if r['kind'] == 'lift' or not r['raised'] else 4)
        for v in range(int(x0) // 10 * 10 + 10, int(x1), 10):
            pen.text(((v - x0) * k, 0), str(v), fill='yellow')
        for v in range(int(z0) // 10 * 10 + 10, int(z1), 10):
            pen.text((0, (v - z0) * k), str(v), fill='yellow')
        ims.append(im)
    n = 2 if len(ims) > 1 else 1
    w, h = ims[0].size
    c = Image.new('RGB', (n * w, -(-len(ims) // n) * h))
    for i, im in enumerate(ims):
        c.paste(im, (i % n * w, i // n * h))
    c.save(out, quality=88)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'sheet':
        sheet(sys.argv[2], [tuple(map(float, a.split(','))) for a in sys.argv[3:]])
    elif sys.argv[1:] == ['meet']:
        meet()
    else:
        write()
