"""Gives the paving round the houses the edges a mason lays: the drives, the walks, the terraces and the decks round the pools.

  python scripts/scene/plain.py                    remake the rows of data/scene/grounds-2026.json that it can better, and say how many
  python scripts/scene/plain.py x0 z0 x1 z1 out    only those with their middle in that box, into the file `out`, to look at

grounds.py reads these cell by cell off a photograph that crowns, cars and shade half cover, so what it drew of them has tongues,
bites, thin points and zigzags that nobody ever laid. A slab has few sides, most of them square to each other and in line with
the house, a drive has two that run side by side, and a walk is as wide at its end as where it begins.

For every piece some outlines are made and the plainest that still covers what was read is taken. One is put together from whole
fields between a few long straight lines: the lines are where the outline ran for a while, turned to the one or two directions the
piece and its house have, and a field belongs to the slab where most of it was read as paved (a cut through the graph of the
fields, in which every meter of edge has its price). One is what was read with its teeth taken off, corner by corner, its long curves
left alone. One is a walk drawn anew as a band of one width along its own middle. What an outline costs is the ground on which
it differs from the reading, weighed by how sure the photograph and the strength of the lidar are there, and a price for every turn it
takes that a plain slab does not. Under a roof, a street, a pool and the paving beside it nothing costs anything, so a slab meets
those edge to edge, and is cut there. A piece keeps the outline that was read where no other is plainly better, where the ground agrees
less with the new one by more than five parts in a hundred, or where it would break in two or no longer meet what it met. Nor is one
taken that lays paving round a trunk or over a hedge that stood beside it, or over a patch of lawn that the photograph shows in the sun, nor
one that gives back a patch of paving seen as plainly (`faults`).

What gaps.py found is gone over last, in the same way. Pieces of one drive that meet, and what it found beside one, are made one shape first (`of` says of how many pieces it is, and `with` names those that went into it). What a hand has
traced, named or left out in data/scene/places/ is not touched. A row that was remade says `edges`: `plain`, and one that was looked at
and left says `read`; both are passed over the next time, so running it twice changes nothing. To be run after mend.py and gaps.py.
"""
import json
import math
import re
import subprocess
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.csgraph import breadth_first_order, maximum_flow
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

sys.path.insert(0, str(Path(__file__).parent))
import common as C  # noqa: E402
import grounds as G  # noqa: E402
import mend  # noqa: E402

HOME = Path(__file__).resolve().parents[2]
USES = ('driveway', 'walk', 'pool-deck', 'patio', 'gap')      # the first laid takes its ground first, and what lies beside it meets it
EDGE = 0.3                                             # what a meter of edge costs, in square meters of ground
BORDER = 2.6                                           # how far round a piece is looked
WORSE = 0.05                                           # how much less the ground may agree with a new outline
LAWN, BARE = 2, 5                                      # the largest patch of plain lawn it may take, and of plain paving it may give back, in square meters
TRUNKS = """import { readFileSync } from 'node:fs'
import { trunksOf } from './scripts/trunks.mjs'
const read = (name) => JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8'))
console.log(JSON.stringify([read('trees'), read('scene').canopy].flatMap(trunksOf).filter((t) => t.base >= 4).map((t) => [t.x / 10, t.z / 10])))"""

SAYS = ' The edges of the drives, walks, patios and pool decks were made plain by scripts/scene/plain.py, as a mason lays them: a row it remade says `edges` `plain`, one it looked at and left `read`, and `with` names the pieces that were made one with it.'


def parts(g, least=0.01):
    return [p for q in getattr(g, 'geoms', [g]) for p in getattr(q, 'geoms', [q]) if p.geom_type == 'Polygon' and p.area > least]


def ground(row):
    g = make_valid(Polygon(C.metres(row['ring']), [C.metres(h) for h in row.get('holes', []) if len(h) > 2]))
    return max(parts(g), key=lambda p: p.area, default=Polygon())


def use_of(row):
    """What a piece is here: what gaps.py found is called a gap, whatever its use."""
    return 'gap' if row['id'].startswith('gap-') else row['use']


def gray(row):
    return sum(int(row['color'][i:i + 2], 16) * w for i, w in ((1, 0.3), (3, 0.59), (5, 0.11)))


# ---------------------------------------------------------------- outlines


def cross(p, u, q, v):
    """Where two lines meet, or nothing where they run nearly the same way."""
    d = u[0] * v[1] - u[1] * v[0]
    if abs(d) < 0.12:
        return None
    k = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d
    return p + k * u


class Place:
    """The ground round one piece: what each cell is worth to it, and what an outline costs there."""

    def __init__(self, own, world, k):
        b = own.bounds
        self.x0, self.z0 = b[0] - BORDER, b[1] - BORDER
        wide, tall = b[2] - b[0] + 2 * BORDER, b[3] - b[1] + 2 * BORDER
        self.c = c = 0.1 if wide * tall < 900 else 0.2
        self.size = int(math.ceil(tall / c)), int(math.ceil(wide / c))
        here = box(self.x0, self.z0, self.x0 + wide, self.z0 + tall)
        w = G.Window(self.x0 - 0.4, self.z0 - 0.4, self.x0 + wide + 0.4, self.z0 + tall + 0.4)
        says = np.clip((w.hard - 0.5) * 2.4, -1, 1)
        says[world.gray[w.at] > 0] = np.maximum(says[world.gray[w.at] > 0], 0.8)
        says[world.green[w.at] > 0] = np.minimum(says[world.green[w.at] > 0], -0.8)
        plain = (world.gray[w.at] > 0).astype(np.float32) - (world.green[w.at] > 0)
        j, i = [((np.arange(n) + 0.5) * c + a - o) / G.CELL - 0.5 for n, a, o in ((self.size[0], self.z0, w.z0), (self.size[1], self.x0, w.x0))]
        self.says, plain = says, plain = [cv2.remap(m.astype(np.float32), *np.meshgrid(i.astype(np.float32), j.astype(np.float32)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for m in (says, plain)]
        self.was = was = self.fill(own) > 0
        worth = np.where(was, np.maximum(0.45 + 0.55 * says, 0.08), np.minimum(-0.45 + 0.55 * says, 0.06)).astype(np.float32)
        self.lawn, self.bare = (plain < -0.5) & ~was, (plain > 0.5) & was
        worth[self.lawn] = -2
        near = self.fill(own.buffer(1.0, join_style=2)) > 0
        # Beside the lots it lies in there is the neighbor's.
        lots = [world.lots[n] for n in world.lot_tree.query(here)]
        theirs = [g for g in lots if g.intersection(own).area < max(1.5, 0.08 * own.area)]
        if theirs:
            worth[(self.fill(unary_union(theirs)) > 0) & ~was] = -1.2
        # Paving beside it that is still to be laid keeps its ground, unless a straight side runs through it.
        later = [world.shapes[n] for n in world.tree.query(here) if n != k and world.alive[n] and not world.laid[n]]
        if later:
            worth[(self.fill(unary_union(later)) > 0) & ~was] = -0.3
        self.others = [world.shapes[n] for n in world.tree.query(here) if n != k and world.alive[n]]
        laid = [world.shapes[n] for n in world.tree.query(here) if n != k and world.alive[n] and world.laid[n]] + [world.hand[n] for n in world.hand_tree.query(here)]
        self.houses = [world.houses[n] for n in world.house_tree.query(here)]
        roads, pools = ([some[n] for n in tree.query(here)] for some, tree in ((world.roads, world.road_tree), (world.pools, world.pool_tree)))
        beds = [world.beds[n] for n in world.bed_tree.query(here)]
        free = np.zeros(self.size, bool)
        for things, deep in ((laid, 0.9), (self.houses, 1.1), (roads, 0.7), (pools, 9)):
            if not things:
                continue
            g = unary_union(things)
            m = self.fill(g) > 0
            inner = self.fill(g.buffer(-deep)) > 0 if deep < 9 else np.zeros(self.size, bool)
            worth[m] = np.where((inner | ~near)[m], -0.4 if things is not pools else 0, 0)
            free |= m
        if beds:
            worth[self.fill(unary_union(beds)) > 0] = -2
        # Nor is what grows beside it paved over: a hedge, or the foot of a tree.
        self.hedges, self.trunks = ([some[n] for n in tree.query(here)] for some, tree in ((world.hedges, world.hedge_tree), (world.trunks, world.trunk_tree)))
        self.trunks = [t for t in self.trunks if not own.contains(t)]
        planted = [h.buffer(0.45) for h in self.hedges] + [t.buffer(0.6) for t in self.trunks]
        if planted:
            worth[(self.fill(unary_union(planted)) > 0) & ~was] = -2
        # A drive runs on under the sidewalk to the curb, and a walk to a door ends at it: the sidewalk is drawn over both.
        walks = [world.walks[n] for n in world.walk_tree.query(here)]
        if walks:
            m = (self.fill(unary_union(walks)) > 0) & ~was & (worth > -1)
            worth[m] = 0
            free |= m
        # A tongue that leads to a street or to other paving is a way there, and is worth more than its ground.
        for thing in (*self.others, *laid, *roads, *walks):
            if thing.distance(own) < 0.35:
                m = (self.fill(own.intersection(thing.buffer(0.7))) > 0) & ~free
                if m.sum() * c * c > 0.5:
                    worth[m] = np.maximum(worth[m], 2)
        self.worth, self.free, self.under, self.sides = worth, free, free.astype(np.uint8).tobytes(), {}
        self.summed = np.pad(np.cumsum(worth, 1, dtype=np.float64), ((0, 0), (1, 1)), mode='constant') * c * c
        self.summed[:, -1] = self.summed[:, -2]
        # What it is cut at in the end: it runs on a little way under the eaves.
        self.cut = unary_union([h.buffer(-1.0, join_style=2) for h in self.houses] + [g.buffer(0.01) for g in roads] + [g.buffer(0.005) for g in (*laid, *pools, *beds)])
        self.roads, self.pools, self.laid, self.walks = roads, pools, laid, walks
        self.grid = directions(own, self)
        area = own.area
        self.turn = 1.15 * min(1.9, max(0.65, math.sqrt(area / 45)))

    def cells(self, ring):
        return np.round((np.asarray(ring, float) - [self.x0, self.z0]) / self.c * 16 - 8).astype(np.int32)

    def fill(self, g):
        m = np.zeros(self.size, np.uint8)
        for p in parts(g) if not isinstance(g, np.ndarray) else ():
            cv2.fillPoly(m, [self.cells(np.array(p.exterior.coords)[:-1])], 1, shift=4)
            for h in p.interiors:
                cv2.fillPoly(m, [self.cells(np.array(h.coords)[:-1])], 0, shift=4)
        return m

    def open(self, x, z):
        """Whether a place lies in the open, not under a roof, in a street or on what is laid already."""
        j, i = int((z - self.z0) / self.c), int((x - self.x0) / self.c)
        tall, wide = self.size
        return not self.under[min(max(j, 0), tall - 1) * wide + min(max(i, 0), wide - 1)]

    def side(self, a, b):
        """What is asked of a side again and again: which way it runs, how long it is and how much of that in the open, and how far it is out of line."""
        found = self.sides.get((a, b))
        if found is None:
            dx, dz = b[0] - a[0], b[1] - a[1]
            long, angle = math.hypot(dx, dz), math.atan2(dz, dx)
            n = max(1, math.ceil(long / 0.6))
            seen = sum(self.open(a[0] + dx * (k + 0.5) / n, a[1] + dz * (k + 0.5) / n) for k in range(n)) * long / n
            off = min((abs((math.degrees(angle) - g + 45) % 90 - 45) for g in self.grid), default=0)
            slant = (1 if self.open(a[0] + dx / 2, a[1] + dz / 2) else 0.3) * min(1, max(0, (off - 2.5) / 5)) * min(1, long / 1.5)
            # The ground to the west of it, row by row: added up round an outline that is the ground within.
            low, high = (np.array([a[1], b[1]]) - self.z0) / self.c - 0.5
            rows = np.arange(max(0, math.ceil(min(low, high))), min(self.size[0], math.ceil(max(low, high))))
            west = 0
            if len(rows):
                at = np.clip((a[0] + dx * (rows - low) / (high - low) - self.x0) / self.c, 0, self.size[1] - 0.001)
                i = at.astype(int)
                west = float((self.summed[rows, i] * (1 - at + i) + self.summed[rows, i + 1] * (at - i)).sum()) * (1 if dz > 0 else -1)
            found = self.sides[a, b] = angle, long, seen, slant, west, a[0] * b[1] - b[0] * a[1]
        return found

    def form(self, v):
        """What the form of an outline costs: its edge in the open, and every turn that a plain slab has not."""
        v = [tuple(p) for p in np.asarray(v).tolist()]
        n = len(v)
        sides = [self.side(v[k], v[(k + 1) % n]) for k in range(n)]
        turn = [(sides[k][0] - sides[k - 1][0] + math.pi) % (2 * math.pi) - math.pi for k in range(n)]
        price = more = whole_ = 0
        least = 1
        for k in range(n):
            t, after = turn[k], turn[(k + 1) % n]
            far, near = abs(t), min(abs(t), abs(after))
            seen = 1 if self.open(*v[k]) else 0.3
            least = min(least, seen)
            whole_ += seen
            # Every tooth turns the outline once more to and fro. A slab and a circle both turn once round.
            more += seen * far
            if far > 0.49:
                price += seen * (0.12 + 0.85 * min(1, max(0, (abs(far - math.pi / 2) - 0.07) / 0.2)) + (far > 2.3))
            elif far > 0.14:
                price += 0.05 * seen
            if near > 0.7 and sides[k][1] < 0.8:
                price += 0.5 * seen
            # A side that runs in none of the directions of the piece and its house is a cut across a corner, unless it is a stretch of a curve.
            if not (t * after > 0 and 0.05 < near < 0.49):
                price += 0.85 * sides[k][3]
        round_ = 2 * math.pi * (1 if least == 1 else whole_ / n)
        return EDGE * sum(side[2] for side in sides) + self.turn * (max(0, more - round_) / (math.pi / 2) * 0.8 + price)

    def covers(self, v):
        """What the ground within an outline is worth."""
        v = [tuple(p) for p in np.asarray(v).tolist()]
        sides = [self.side(p, v[(k + 1) % len(v)]) for k, p in enumerate(v)]
        return sum(side[4] for side in sides) * (1 if sum(side[5] for side in sides) > 0 else -1)

    def cost(self, v, way=1):
        """What an outline costs in all; `way` -1 for the outline of a hole."""
        return self.form(v) - way * self.covers(v)

    def costs(self, g):
        return sum(self.cost(np.array(p.exterior.coords)[:-1]) + sum(self.cost(np.array(h.coords)[:-1], -1) for h in p.interiors) for p in parts(g)) + 1.5 * (len(parts(g)) - 1)

    def agrees(self, g, zone):
        m, sure = self.fill(g) > 0, np.abs(self.says) * zone
        return float((sure * (m == (self.says > 0))).sum() / max(1e-6, sure.sum()))


def moves(v, k, grid):
    """Every way to make an outline plainer by one step at its corner `k`, or the side that begins there."""
    n = len(v)
    a, b, c, e = v[k - 1], v[k], v[(k + 1) % n], v[(k + 2) % n]
    before, after = v[k - 2], v[(k + 3) % n]
    way = lambda s, t: (t - s) / (math.hypot(*(t - s)) + 1e-9)
    p, u, q, r, s_ = way(a, b), way(b, c), way(c, e), way(before, a), way(e, after)
    long = math.hypot(*(c - b))
    next_ = (k + 1) % n
    if n > 3:
        yield np.delete(v, k, 0)
    if n > 4:
        yield np.delete(v, [k, next_], 0)
        if long < 6:
            m = cross(b, p, c, q)
            if m is not None:
                if math.hypot(*(m - (b + c) / 2)) < 3.5:
                    w = v.copy()
                    w[k] = m
                    yield np.delete(w, next_, 0)
            elif p @ q > 0:
                # A step between two sides that run the same way: they are laid in one line.
                x, y = math.hypot(*(b - a)), math.hypot(*(e - c))
                on_ = way(np.zeros(2), p * x + q * y)
                for on in (b, c, ((a + b) / 2 * x + (c + e) / 2 * y) / (x + y)):
                    s, t = cross(on, on_, before, r), cross(on, on_, e, s_)
                    s = on + (a - on) @ on_ * on_ if s is None or math.hypot(*(s - a)) > 2.5 else s
                    t = on + (e - on) @ on_ * on_ if t is None or math.hypot(*(t - e)) > 2.5 else t
                    w = v.copy()
                    w[k - 1], w[(k + 2) % n] = s, t
                    yield np.delete(w, [k, next_], 0)
    if long > 0.8 and n > 3:
        across = np.array([u[1], -u[0]])
        lies = [(0.15 * across, u), (-0.15 * across, u), (0.4 * across, u), (-0.4 * across, u)]
        for g in grid:
            far = G.off(G.bearing(u), g, 90)
            if 0.4 < abs(far) < (12 if long < 4 else 6):
                t = math.radians(-far)
                lies.append((0 * across, np.array([u[0] * math.cos(t) - u[1] * math.sin(t), u[0] * math.sin(t) + u[1] * math.cos(t)])))
        for by, line in lies:
            on = (b + c) / 2 + by
            s, t = cross(on, line, a, p), cross(on, line, e, q)
            if s is None or t is None or math.hypot(*(s - b)) > 1.5 or math.hypot(*(t - c)) > 1.5:
                continue
            w = v.copy()
            w[k], w[next_] = s, t
            yield w


def whole(v):
    if len(v) < 3:
        return False
    p = Polygon(v)
    return p.is_valid and p.area > 0.3


def calmed(place, v, grid, way=1, rounds=60):
    """An outline made plainer, step by step, as long as a step saves more than it costs."""
    v = np.asarray(v, float)
    if len(v) > 90:
        v = np.array(Polygon(v).simplify(0.25).exterior.coords)[:-1]
    now = place.cost(v, way)
    # What a step saves depends on the corners near it only, so it is worked out once for as long as these stay.
    known = {}
    for _ in range(rounds):
        n, found = len(v), []
        for k in range(n):
            key = np.take(v, range(k - 3, k + 6), 0, mode='wrap').tobytes()
            if key not in known:
                known[key] = [place.cost(w, way) - now for w in moves(v, k, grid)]
            found += [(saves, k, m) for m, saves in enumerate(known[key]) if saves < -0.02]
        for saves, k, m in sorted(found)[:12]:
            w = next(w for n_, w in enumerate(moves(v, k, grid)) if n_ == m)
            cost = place.cost(w, way)
            if cost < now - 0.02 and whole(w):
                v, now = w, cost
                break
        else:
            return v
    return v


def tidied(place, g, own):
    """Some outlines made plainer. The planted places in the piece stay in it, made plainer too, unless the ground there is as paved as the rest."""
    grid, out = place.grid, []
    beds = [Polygon(h) for h in own.interiors if Polygon(h).area > 1.2]
    for p in parts(g, 1):
        v = calmed(place, np.array(p.exterior.coords)[:-1], grid)
        if not whole(v):
            continue
        q = Polygon(v)
        for h in beds + [h for h in map(Polygon, p.interiors) if h.area > 3 and all(h.intersection(b).area < 0.2 * h.area for b in beds)]:
            w = calmed(place, np.array(h.exterior.coords)[:-1], grid, -1)
            if not whole(w) or Polygon(w).intersection(h).area < 0.5 * h.area:
                w = np.array(h.exterior.coords)[:-1]
            m = place.fill(Polygon(w)) > 0
            green = h.area > 2.5 and m.any() and place.says[m].mean() < -0.15
            if whole(w) and (green or place.cost(w, -1) < 0):
                q = max(parts(q.difference(Polygon(w))), key=lambda p: p.area, default=q)
        out.append(q)
    return unary_union(out)


def directions(own, place):
    """The one to three directions that the sides of a piece have, a right angle counting as the same one. Short ragged sides take the one of the house."""
    v = np.array(own.simplify(0.25).exterior.coords)
    mine = [(G.bearing(b - a), math.hypot(*(b - a))) for a, b in zip(v[:-1], v[1:])]
    near = own.buffer(4)
    theirs = []
    for house in place.houses:
        w = np.array(house.exterior.coords)
        theirs += [(G.bearing(b - a), min(8, math.hypot(*(b - a)))) for a, b in zip(w[:-1], w[1:]) if math.hypot(*(b - a)) > 1.5 and LineString([a, b]).intersects(near)]
    house = G.grid_of(theirs)[:1]
    sides = [(a, w ** 1.3) for a, w in mine if w > 0.8]
    found = []
    whole_ = sum(w for _, w in sides) or 1
    if sides:
        a, w = np.array([s[0] % 90 for s in sides]), np.array([s[1] for s in sides])
        for _ in range(3):
            tries = np.arange(0, 90, 1.0)
            votes = [(w * np.exp(-0.5 * (G.off(a, t, 90) / 2.2) ** 2)).sum() for t in tries]
            best = tries[int(np.argmax(votes))]
            d = G.off(a, best, 90)
            m = np.abs(d) < 5.5
            if w[m].sum() < max(2.2, 0.22 * whole_) or found and w[m].max() < 5:
                break
            at = (best + (d[m] * w[m]).sum() / w[m].sum()) % 90
            # A side of a few meters is not read to the degree, and a slab before a house is in line with it.
            if house and abs(G.off(at, house[0], 90)) < (5 if w[m].max() < 9 else 1.5):
                at = house[0]
            if all(abs(G.off(at, g, 90)) > 8 for g in found):
                found.append(at)
            w = np.where(np.abs(d) < 5.5, 0, w)
    if house and all(abs(G.off(house[0], g, 90)) > 7 for g in found):
        found.append(house[0])
    return found[:4]


def fields(place, own, grid):
    """The piece put together from the whole fields between a few straight lines."""
    v = np.array(own.simplify(0.2).exterior.coords)
    sides = [(a, b, math.hypot(*(b - a))) for r in [v, *[np.array(h.simplify(0.2).coords) for h in own.interiors]] for a, b in zip(r[:-1], r[1:])]
    lines = []
    used = set()
    every = np.array(own.exterior.coords)
    for g in grid:
        for q in (g, g + 90):
            r = math.radians(q)
            along, normal = np.array([math.cos(r), math.sin(r)]), np.array([-math.sin(r), math.cos(r)])
            at = []
            for n, (a, b, long) in enumerate(sides):
                far = abs(G.off(G.bearing(b - a), q))
                if long > 0.5 and far < (6 if long > 4 else 13 if long > 1.5 else 22):
                    at.append((float((a + b) @ normal / 2), long))
                    used.add(n)
            lie = every @ normal
            at += [(lie.min() + 0.15, 0.2), (lie.max() - 0.15, 0.2)]
            at.sort()
            # What lies closer together than half a meter was one line.
            groups = [[at[0]]]
            for one in at[1:]:
                mean = sum(o * w for o, w in groups[-1]) / sum(w for _, w in groups[-1])
                groups[-1].append(one) if one[0] - mean < 0.5 else groups.append([one])
            placed = sorted(((sum(w for _, w in s), sum(o * w for o, w in s) / sum(w for _, w in s)) for s in groups), reverse=True)[:8]
            lines += [(o * normal, along) for _, o in placed]
    for n, (a, b, long) in enumerate(sides):
        if n not in used and long > 3 and len(lines) < 60:
            lines.append(((a + b) / 2, (b - a) / long))
    if not lines:
        return None
    tall, wide = place.size
    x, z = (np.arange(wide) + 0.5) * place.c + place.x0, (np.arange(tall) + 0.5) * place.c + place.z0
    number = np.zeros(place.size, np.int64)
    for p, u in lines:
        above = (x[None] - p[0]) * u[1] - (z[:, None] - p[1]) * u[0] > 0
        number = np.unique(number * 2 + above, return_inverse=True)[1].reshape(place.size)
    many = int(number.max()) + 1
    worth = np.bincount(number.ravel(), place.worth.ravel(), many) * place.c ** 2
    inside = np.bincount(number.ravel(), place.was.ravel(), many)
    pairs = {}
    rim = np.zeros(many, bool)
    rim[np.unique(np.concatenate([number[0], number[-1], number[:, 0], number[:, -1]]))] = True
    for axis in (0, 1):
        a, b = (number[:-1], number[1:]) if axis == 0 else (number[:, :-1], number[:, 1:])
        f = 1 - 0.97 * ((place.free[:-1] | place.free[1:]) if axis == 0 else (place.free[:, :-1] | place.free[:, 1:]))
        m = a != b
        lo, hi = np.minimum(a[m], b[m]), np.maximum(a[m], b[m])
        key, back = np.unique(lo * many + hi, return_inverse=True)
        for k, n in zip(key, np.bincount(back, f[m])):
            pairs.setdefault(int(k), [0, 0])[axis] += n
    s, t, scale = many, many + 1, 2000
    rows, cols, caps = [], [], []
    for key, (h, w) in pairs.items():
        a, b = divmod(key, many)
        cap = int(1.4 * EDGE * math.hypot(h, w) * place.c * scale) + 1
        rows += [a, b]
        cols += [b, a]
        caps += [cap, cap]
    for n in range(many):
        value = int(worth[n] * scale)
        if value > 0 and not rim[n]:
            rows.append(s), cols.append(n), caps.append(value)
        elif value < 0 or rim[n]:
            rows.append(n), cols.append(t), caps.append(-value if not rim[n] else 10 ** 7)
    graph = coo_matrix((np.array(caps, np.int32), (rows, cols)), shape=(many + 2, many + 2)).tocsr()
    flow = maximum_flow(graph, s, t).flow
    left = csr_matrix(graph - flow)
    left.data = np.where(left.data > 0, left.data, 0)
    left.eliminate_zeros()
    mine = np.zeros(many + 2, bool)
    mine[breadth_first_order(left, s, return_predecessors=False)] = True
    b = box(place.x0, place.z0, place.x0 + wide * place.c, place.z0 + tall * place.c)
    reach = wide * place.c + tall * place.c
    noded = unary_union([b.exterior, *[LineString([p + u * ((np.array(b.centroid.coords[0]) - p) @ u - reach), p + u * ((np.array(b.centroid.coords[0]) - p) @ u + reach)]).intersection(b) for p, u in lines]])
    chosen = []
    for cell in polygonize(noded):
        at = cell.representative_point()
        j, i = int((at.y - place.z0) / place.c), int((at.x - place.x0) / place.c)
        if 0 <= j < tall and 0 <= i < wide and mine[number[j, i]]:
            chosen.append(cell)
    if not chosen:
        return None
    g = unary_union(chosen).buffer(0.004, join_style=2).buffer(-0.004, join_style=2).simplify(0.02)
    keep = [p for p in parts(g, 1.5) if p.intersection(own).area > 0.4 * p.area]
    return unary_union(keep) if keep else None


def band(place, own):
    """A walk as a band of one width along its own middle."""
    c = 0.1
    b = own.bounds
    x0, z0 = b[0] - 0.5, b[1] - 0.5
    m = np.zeros((int((b[3] - z0 + 0.5) / c), int((b[2] - x0 + 0.5) / c)), np.uint8)
    for p in parts(own):
        cv2.fillPoly(m, [np.round((np.array(p.exterior.coords) - [x0, z0]) / c * 16 - 8).astype(np.int32)], 1, shift=4)
        for h in p.interiors:
            cv2.fillPoly(m, [np.round((np.array(h.coords) - [x0, z0]) / c * 16 - 8).astype(np.int32)], 0, shift=4)
    middle = G.skeletonize(m > 0)
    cells = np.argwhere(middle)
    if len(cells) < 6 or len(cells) > 2500:
        return None
    # The longest way through the skeleton: from anywhere to the farthest cell, and from there to the farthest again.
    index = {tuple(q): n for n, q in enumerate(cells)}
    rows, cols, far = [], [], []
    for (j, i), n in index.items():
        for a, b_, d in ((0, 1, 1), (1, 0, 1), (1, 1, 1.42), (1, -1, 1.42)):
            o = index.get((j + a, i + b_))
            if o is not None:
                rows.append(n), cols.append(o), far.append(d)
    from scipy.sparse.csgraph import dijkstra
    graph = coo_matrix((far, (rows, cols)), shape=(len(cells),) * 2).tocsr()
    d = dijkstra(graph, False, 0)
    first = int(np.argmax(np.where(np.isfinite(d), d, -1)))
    d, before = dijkstra(graph, False, first, return_predecessors=True)
    last = int(np.argmax(np.where(np.isfinite(d), d, -1)))
    way = [last]
    while before[way[-1]] >= 0:
        way.append(int(before[way[-1]]))
    line = cells[way][:, ::-1] * c + [x0 + c / 2, z0 + c / 2]
    half = cv2.distanceTransform(np.pad(m, 1), cv2.DIST_L2, 5)[1:-1, 1:-1] * c
    wide = 2 * float(np.median(half[tuple(cells[way].T)])) - 0.05
    if not 0.5 < wide < 2.6 or len(line) * c < 2 * wide:
        return None
    # Its ends: a skeleton stops half a width before the end, or runs out into a corner there.
    n = int(wide / 2 / c)
    core = line[n:-n] if len(line) > 3 * n + 8 else line
    k = np.exp(-0.5 * (np.arange(-14, 15) / 6) ** 2)
    k /= k.sum()
    if len(core) > 34:
        pad = np.vstack([2 * core[0] - core[14:0:-1], core, 2 * core[-1] - core[-2:-16:-1]])
        core = np.column_stack([np.convolve(pad[:, q], k, 'valid') for q in (0, 1)])
    line = np.array(LineString(core).simplify(0.14).coords)
    out = []
    ring = own.buffer(0.05)
    for a, b_ in ((line[0], line[1]), (line[-1], line[-2])):
        u = (a - b_) / (math.hypot(*(a - b_)) + 1e-9)
        ray = LineString([a, a + u * (wide * 1.6)]).intersection(ring)
        long = max((p.length for p in getattr(ray, 'geoms', [ray]) if p.distance(LineString([a, a + u * 0.01])) < 0.05), default=0)
        out.append(a + u * long)
    line = np.vstack([out[0], line[1:-1], out[1]])
    return LineString(line).buffer(wide / 2, cap_style=2, join_style=2, mitre_limit=2.5)


def closed(g, place, own):
    """A piece without the slits and the slivers of lawn that no mower would reach, which the cuts at its neighbors left."""
    g = unary_union(parts(g.buffer(0.25, join_style=2, mitre_limit=2).buffer(-0.25, join_style=2, mitre_limit=2))).union(g)
    slivers = [left for p in parts(g) for left in [Polygon(h).difference(place.cut) for h in p.interiors] if left.area < 1.2 or left.buffer(-0.35).is_empty]
    return unary_union([g, *[left.buffer(0.02) for left in slivers]]).difference(place.cut)


def curves(own):
    """The long even curves of an outline, as places along them: where it turns the same way five times and more, a little each time, for a quarter of a circle and more."""
    v = np.array(own.simplify(0.06).exterior.coords)[:-1]
    n = len(v)
    d = np.roll(v, -1, 0) - v
    a, long = np.arctan2(d[:, 1], d[:, 0]), np.hypot(d[:, 0], d[:, 1])
    t = (a - np.roll(a, 1) + math.pi) % (2 * math.pi) - math.pi
    even = [k for k in range(n) if 0.06 < abs(t[k]) < 0.62 and long[k] < 5]
    found = []
    seen = set()
    for k in even:
        if k in seen or (k - 1) % n in even and t[k - 1] * t[k] > 0:
            continue
        run = [k]
        while (run[-1] + 1) % n in even and t[(run[-1] + 1) % n] * t[k] > 0 and len(run) < n:
            run.append((run[-1] + 1) % n)
        seen.update(run)
        if len(run) > 4 and abs(sum(t[j] for j in run)) > 1.5 and sum(long[j] for j in run) > 4:
            found.append(v[run])
    return found


def patches(m, c):
    """How large the largest patch in a map of cells is, in square meters, not counting what is only a rim along an edge."""
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((round(0.4 / c), round(0.4 / c)), np.uint8))
    return cv2.connectedComponentsWithStats(m, connectivity=4)[2][1:, 4].max(initial=0) * c * c


def faults(place, own, g):
    """What an outline would lay over that was plainly none of the paving, or give back that plainly was."""
    m = place.fill(g) > 0
    if patches(m & place.lawn & ~place.free, place.c) > LAWN:
        yield 'lawn'
    if patches(~m & place.bare & ~place.free, place.c) > BARE:
        yield 'bare'
    inner = g.buffer(-0.3)
    if any(inner.contains(t) for t in place.trunks):
        yield 'trunk'
    if any(h.intersection(inner).length > max(1, h.intersection(own).length + 1) for h in place.hedges):
        yield 'hedge'


def met(g, things, by=0.35):
    return [n for n, one in enumerate(things) if g.distance(one) < by]


def remade(k, world):
    """The best outline of piece `k`, as one or more polygons, or nothing where what was read stays."""
    own = world.shapes[k]
    place = Place(own, world, k)
    use = use_of(world.rows[k])
    outline = np.array(own.simplify(0.06).exterior.coords)[:-1]
    if not own.interiors and len(outline) < 9 and place.form(outline) < EDGE * own.length + place.turn:
        return None
    a = fields(place, own, place.grid) if own.area > 3 else None
    b = band(place, own) if use == 'walk' or use in ('patio', 'driveway') and own.area / own.length < 0.75 else None
    price = place.turn
    # Where too much was taken off or filled in, only what is plainly a tooth or a crumb goes.
    for part in (1, 0.6, 0.35):
        place.turn = price * part
        found = [tidied(place, g, own) for g in (a, own.simplify(0.16 if part == 1 else 0.1)) if g is not None and not g.is_empty]
        best = chosen(place, own, found + ([b] if b is not None else []))
        if best is not None:
            return best
    return None


def chosen(place, own, found):
    """The cheapest of some outlines, cut at what lies beside it, if it may stand for what was read."""
    zone = place.fill(own.buffer(0.8)) > 0
    zone &= ~place.free
    was, agreed = place.costs(own.simplify(0.06)), place.agrees(own, zone)
    # A round bed with a drive about it was seen as one: an outline that cuts across it has to be much the plainer.
    round_ = curves(own)
    across = lambda g: sum(2.5 * place.turn for run in round_ if np.mean([g.boundary.distance(Point(q)) < 0.45 for q in run]) < 0.6)
    things = place.others + place.laid + place.houses + place.roads + place.pools + place.walks
    left = own.difference(place.cut)
    touched, one = met(left, things), len(parts(left.buffer(0.02), 1))
    for cost, _, g in sorted(((place.costs(g) + across(g), n, g) for n, g in enumerate(found) if not g.is_empty), key=lambda f: f[:2]):
        if cost > was - 0.35:
            break
        g = closed(make_valid(g).difference(place.cut), place, own)
        # What is left thinner than two feet where it was cut is no slab, nor a walk that is thinner than one.
        thin = 0.16 if own.area / own.length < 0.6 else 0.3
        g = unary_union([p for q in parts(g) for p in parts(q.buffer(-thin, join_style=2).buffer(thin, join_style=2, mitre_limit=2.5).intersection(q))])
        some = sorted(parts(g, 1.5), key=lambda p: -p.area)
        some = [p for n, p in enumerate(some) if n == 0 or p.area > max(3, 0.06 * some[0].area)]
        if not some or not 0.6 < sum(p.area for p in some) / own.difference(place.cut).area < 1.6:
            continue
        g = unary_union(some)
        if place.agrees(g, zone) < agreed - WORSE:
            continue
        now = set(met(g, things))
        # To have met another for less than a step was no meeting, but a walk meets a door or a drive with its own width.
        lost = [own.buffer(0.3).intersection(things[n]).area for n in touched if n not in now]
        if any(area > 0.25 * min(1.6, 2 * own.area / own.length) for area in lost):
            continue
        if any(faults(place, own, g)):
            continue
        # A drive that ran through from the street to the house still does: no piece is broken in two where it was read as narrow.
        if len(parts(g.buffer(0.3), 1)) > one:
            continue
        return [p.simplify(0.03) for p in some]
    return None


# ---------------------------------------------------------------- the island


class World:
    """Everything that lies on the ground, each kind in a tree."""

    def __init__(self, rows):
        read = lambda name: json.loads((C.DATA / name).read_text())
        files = [read('grounds-by-hand-2026.json'), *(json.loads(f.read_text()).get('grounds', {}) for f in sorted((C.DATA / 'places').glob('*.json')))]
        text = (C.DATA / 'grounds-by-hand-2026.json').read_text() + ''.join(f.read_text() for f in sorted((C.DATA / 'places').glob('*.json')))
        self.named = set(re.findall(r'"((?:pav|gap|lan)-[-0-9a-z]+)"', text))
        gone = {name for f in files for name in [*(r['id'] for r in f.get('misread', [])), *(n for r in f.get('paving', []) for n in r.get('instead', []))]}
        areas = [Polygon(C.metres(a['ring'])).buffer(0) for f in files for a in f.get('areas', [])]
        self.rows = rows
        self.shapes = [ground(r) for r in rows]
        inside = STRtree(areas or [Polygon()])
        self.traced = [any(areas[n].contains(g.centroid) for n in inside.query(g)) for g in self.shapes]
        self.alive = [r['id'] not in gone and not t and not g.is_empty for r, g, t in zip(rows, self.shapes, self.traced)]
        self.mine = [a and use_of(r) in USES and r['id'] not in self.named and not r['id'].startswith('lan-') and 'joints' not in r and 'edges' not in r for r, a in zip(rows, self.alive)]
        self.laid = [not m for m in self.mine]
        self.tree = STRtree(self.shapes)
        self.hand = [g for f in files for r in f.get('paving', []) for g in parts(ground(r))] or [Polygon()]
        self.houses = [p for b in C.buildings() for p in parts(C.shape(b))]
        made = json.loads((HOME / 'src/content/grounds.generated.json').read_text())
        f = lambda r: np.array(r, float).reshape(-1, 2) / 10
        drawn = lambda some: [p for r in some for p in parts(make_valid(Polygon(f(r['r']), [f(h) for h in r.get('h', [])])))] or [Polygon()]
        self.roads, self.pools, self.beds = drawn(made['roads']), drawn(made['pools']), drawn(made.get('beds', []))
        self.beds += [make_valid(Polygon(C.metres(c['ring']))) for f_ in files for c in f_.get('cuts', []) if 'paving' in c['of']]
        self.walks = [p for w in made['walks'] if len(w['p']) > 2 for p in parts(LineString(f(w['p'])).buffer(w['w'] / 20, cap_style=2))]
        self.lots = [lot['ground'] for lot in G.parcels()]
        self.hedges = [LineString(f(b['p'])) for b in made['barriers'] if b['k'] == 'hedge' and len(b['p']) > 3] or [LineString()]
        self.trunks = [Point(at) for at in json.loads(subprocess.run(['node', '--input-type=module', '-e', TRUNKS], cwd=HOME, check=True, capture_output=True, text=True).stdout)]
        self.hand_tree, self.house_tree, self.road_tree, self.pool_tree, self.bed_tree, self.walk_tree, self.lot_tree, self.hedge_tree, self.trunk_tree = (STRtree(some) for some in (self.hand, self.houses, self.roads, self.pools, self.beds, self.walks, self.lots, self.hedges, self.trunks))
        seen = np.load(G.WORK / 'bare.npz')
        self.gray, self.green = seen['gray'], seen['green']

    def join(self, within):
        """Pieces of one drive or one terrace that meet, and the gaps that were found beside one, made one shape under the name of the largest."""
        parent = list(range(len(self.rows)))

        def root(n):
            while parent[n] != n:
                n = parent[n]
            return n

        patch = lambda n: self.alive[n] and self.rows[n]['id'].startswith('gap-') and self.rows[n]['id'] not in self.named and 'edges' not in self.rows[n]
        for a, r in enumerate(self.rows):
            if not self.mine[a] or use_of(r) == 'gap' or not within(self.shapes[a]):
                continue
            near = self.shapes[a].buffer(0.25)
            for b in self.tree.query(near):
                other = self.rows[b]
                if b == a or not (self.mine[b] and use_of(other) == r['use'] and r['use'] != 'walk' or patch(b)) or other['surface'] != r['surface'] or abs(gray(other) - gray(r)) > 14:
                    continue
                # Side by side for more than a step, not corner to corner.
                if near.intersection(self.shapes[b].buffer(0.25)).area > 0.5 * min(1.6, 0.6 * math.sqrt(self.shapes[b].area)):
                    x, y = root(a), root(b)
                    if patch(y) or not patch(x) and self.shapes[y].area < self.shapes[x].area:
                        x, y = y, x
                    if x != y and not patch(y):
                        parent[x] = y
        groups = {}
        for n in range(len(self.rows)):
            if root(n) != n:
                groups.setdefault(root(n), []).append(n)
        joined = 0
        for top, some in groups.items():
            some.sort(key=lambda n: -self.shapes[n].area)
            for _ in range(2):
                for n in list(some):
                    one = unary_union([self.shapes[top].buffer(0.2, join_style=2), self.shapes[n].buffer(0.2, join_style=2)]).buffer(-0.2, join_style=2)
                    kept = parts(one, 0.5)
                    if len(kept) != 1:
                        continue
                    taken = unary_union([self.shapes[m] for m in self.tree.query(kept[0]) if m not in (top, n) and self.alive[m]])
                    kept = parts(kept[0].difference(taken), 0.5)
                    if len(kept) != 1:
                        continue
                    self.shapes[top] = kept[0]
                    self.rows[top] = {**self.rows[top], 'of': self.rows[top].get('of', 1) + self.rows[n].get('of', 1), 'with': [*self.rows[top].get('with', []), self.rows[n]['id'], *self.rows[n].get('with', [])]}
                    self.alive[n], self.mine[n], self.laid[n] = False, False, False
                    some.remove(n)
                    joined += 1
        self.tree = STRtree(self.shapes)
        return joined


def record(row, g, names, first):
    new = {**row, 'ring': C.lonlat(list(g.exterior.coords)[:-1])}
    new.pop('holes', None)
    holes = [C.lonlat(list(h.coords)[:-1]) for h in g.interiors if Polygon(h).area > 0.6]
    if holes:
        new['holes'] = holes
    if 'area' in row:
        new['area'] = round(g.area, 1)
    if not first:
        new['id'] = next(name for name in (f"{row['id']}-{one}{again}" for again in ('', *range(1, 99)) for one in 'bcdefghijklmnopqrstuvwxyz') if name not in names)
        names.add(new['id'])
    new['edges'] = 'plain'
    return new


def main(area=None, out_=None):
    path = C.DATA / 'grounds-2026.json'
    text = path.read_text().split('\n')
    start = next(n for n, line in enumerate(text) if line.startswith(' "paving": ['))
    end = next(n for n in range(start + 1, len(text)) if text[n].startswith(' ]'))
    lines = [line.rstrip(',') for line in text[start + 1:end]]
    rows = [json.loads(line) for line in lines]
    within = (lambda g: area.contains(g.centroid)) if area else lambda g: True
    began = time.time()
    world = World(rows)
    before = {n for n, a in enumerate(world.alive) if a}
    joined = world.join(within)
    gone = {n for n in before if not world.alive[n]}
    names = {r['id'] for r in rows}
    out = {n: None for n in gone}
    tally = {use: [0, 0] for use in USES}
    todo = sorted((n for n, m in enumerate(world.mine) if m and within(world.shapes[n])), key=lambda n: (USES.index(use_of(world.rows[n])), -world.shapes[n].area))
    print(f'{len(todo)} pieces to look at, {joined} joined to one beside them, {time.time() - began:.0f} s', flush=True)
    for count, n in enumerate(todo):
        row = world.rows[n]
        new = remade(n, world)
        world.laid[n] = True
        tally[use_of(row)][0] += 1
        if new:
            tally[use_of(row)][1] += 1
            out[n] = [record(row, g, names, not k) for k, g in enumerate(new)]
            world.shapes[n] = unary_union(new)
        else:
            out[n] = [{**(record(row, world.shapes[n], names, True) if row is not rows[n] else row), 'edges': 'read'}]
        if count % 200 == 199:
            print(count + 1, f'{time.time() - began:.0f} s', flush=True)
    # What is left as a crumb that meets nothing was none of the paving.
    world.tree = STRtree(world.shapes)
    crumbs = 0
    for n in todo:
        g = world.shapes[n]
        for p in parts(g) if g.area < 40 else ():
            if p.area > 4 or use_of(rows[n]) == 'gap' or g.area > p.area and len(out[n]) < 2:
                continue
            near = p.buffer(0.45)
            if any(tree.query(near, 'intersects').size for tree in (world.hand_tree, world.house_tree, world.road_tree, world.pool_tree, world.walk_tree)) or any(world.alive[k] and k != n for k in world.tree.query(near, 'intersects')):
                continue
            left = parts(g.difference(p.buffer(0.01)), 0.5)
            keep = [r for r in out[n] if ground(r).distance(p.centroid) > 0.3]
            out[n], world.shapes[n], crumbs = keep, unary_union(left), crumbs + 1
            world.alive[n] = bool(keep)
    body = []
    for n, line in enumerate(lines):
        if n not in out:
            body.append(line)
        elif out[n]:
            body += ['  ' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out[n]]
    at = next(n for n, line in enumerate(text) if line.startswith(' "note": '))
    if SAYS not in text[at]:
        text[at] = text[at].rstrip().rstrip(',').rstrip('"') + SAYS + '",'
    text[start + 1:end] = [line + (',' if n + 1 < len(body) else '') for n, line in enumerate(body)]
    Path(out_ or path).write_text(mend.counted('\n'.join(text)))
    print(f'{joined} pieces made one with what they met, {crumbs} crumbs left out; edges made plain: ' + ', '.join(f'{b} of {a} {use}' for use, (a, b) in tally.items()) + f'; {time.time() - began:.0f} s')


if __name__ == '__main__':
    words = sys.argv[1:]
    main(box(*map(float, words[:4])), words[4]) if len(words) > 4 else main()
