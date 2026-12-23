"""What every building looks like today: roof colour and covering, walls, storeys, garages, porches, front.

  python scripts/scene/looks.py streets          the name of the street each lot is on (no number)
  python scripts/scene/looks.py read 2023        every roof cut from a photograph, laid on the lidar;
                                                 those cut already are kept, unless named after the year
  python scripts/scene/looks.py read 2022        the same from the year before
  python scripts/scene/looks.py read fed         the same from the federal photograph of January 2023
  python scripts/scene/looks.py tones            read colours and texture off the cut roofs
  python scripts/scene/looks.py walls            read the walls the federal photograph shows
  python scripts/scene/looks.py sheet NAME ids   a contact sheet of roofs, to check by eye
  python scripts/scene/looks.py                  join to the County's records, write looks-2026.json

Working files go in .local/looks, which Git ignores: crops of the County's photographs, the parcel
number of each building, the name of its street. Nothing of that kind is in looks-2026.json.
"""
import json
import math
import re
import sys
import time
import zlib
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
import shapely
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
import aerial as A  # noqa: E402
import cloud  # noqa: E402
import common as C  # noqa: E402

WORK = Path('.local/looks')
# One lidar cell is exactly three pixels of the photograph.
CELL, UP, PX = 0.24, 3, 12.5
# How much of brightness the eye takes from red, green and blue.
WEIGH = np.float32([0.3, 0.59, 0.11])
MARGIN = 12.0
WORKERS = 1
cv2.setNumThreads(1)
FEDERAL_SIDE, FEDERAL_PX = 200, 4

# ---------------------------------------------------------------- the lidar round a building


def plane(value, weight, size):
    """A plane fitted round every cell by weighted moments. Returns its height at the cell, its
    slope to the east and to the south, and how far the returns lie from it."""
    k = max(3, int(round(size / CELL)) | 1) * 2 + 1
    zz, xx = np.mgrid[: value.shape[0], : value.shape[1]].astype(np.float64) * CELL

    def mean(a):
        return cv2.GaussianBlur(a.astype(np.float64), (k, k), size / 2.2 / CELL, borderType=cv2.BORDER_CONSTANT)

    total = mean(weight)
    m = np.maximum(total, 1e-9)
    x, z, h = mean(weight * xx) / m, mean(weight * zz) / m, mean(weight * value) / m
    vxx, vzz, vxz = mean(weight * xx * xx) / m - x * x, mean(weight * zz * zz) / m - z * z, mean(weight * xx * zz) / m - x * z
    vxh, vzh, vhh = mean(weight * xx * value) / m - x * h, mean(weight * zz * value) / m - z * h, mean(weight * value * value) / m - h * h
    det = np.maximum(vxx * vzz - vxz * vxz, 1e-6)
    a, b = (vxh * vzz - vzh * vxz) / det, (vzh * vxx - vxh * vxz) / det
    out = [h + a * (xx - x) + b * (zz - z), a, b, np.sqrt(np.maximum(vhh - a * vxh - b * vzh, 0))]
    for q in out:
        q[total < 0.15] = np.nan
    return out


def cells(poly, x0, z0, nx, nz):
    gx, gz = np.meshgrid(x0 + (np.arange(nx) + 0.5) * CELL, z0 + (np.arange(nz) + 0.5) * CELL)
    return shapely.contains_xy(poly, gx.ravel(), gz.ravel()).reshape(nz, nx)


def surface(b):
    """The roof of one building as rasters of 0.24 m: height, slope, what is roof, what hangs over it.

    Most roofs are classed as building. Some whole roofs are not, so an unclassed surface that is
    smooth and returned each pulse once counts as roof too. A cell where something stands more than
    0.6 m over the roof is a tree crown or plant and is not read for colour."""
    x0, z0 = (math.floor((v - MARGIN) / CELL) * CELL for v in b['box'][:2])
    nx, nz = (math.ceil((hi + MARGIN - lo) / CELL) for lo, hi in ((x0, b['box'][2]), (z0, b['box'][3])))
    p = cloud.load(x0, z0, x0 + nx * CELL, z0 + nz * CELL)
    ok = (p['c'] != 7) & (p['c'] != 18)
    x, z, y, c, of, power = (p[k][ok] for k in ('x', 'z', 'y', 'c', 'of', 'i'))
    if len(x) < 400:
        return None
    floor = y[c == 2]
    ground = float(np.percentile(floor, 40)) if len(floor) > 50 else float(np.percentile(y, 2))
    n = nx * nz
    key = np.minimum(((z - z0) / CELL).astype(int), nz - 1) * nx + np.minimum(((x - x0) / CELL).astype(int), nx - 1)

    def grid(some, how, start):
        out = np.full(n, start, np.float32)
        how.at(out, key[some], y[some])
        out[~np.isfinite(out)] = np.nan
        return out.reshape(nz, nx)

    high = y > ground + 1.7
    top = grid(np.ones(len(y), bool), np.maximum, -np.inf)
    classed = grid((c == 6) & high, np.maximum, -np.inf)
    other = grid((c == 1) & high, np.minimum, np.inf)
    count = np.maximum(np.bincount(key, minlength=n), 1)
    single = (np.bincount(key[of == 1], minlength=n) / count).reshape(nz, nx)
    one = high & (of == 1)
    bright = (np.bincount(key[one], weights=power[one].astype(float), minlength=n) / np.maximum(np.bincount(key[one], minlength=n), 1)).reshape(nz, nx)
    h = np.where(np.isfinite(classed), classed, other)
    known = np.isfinite(h)
    fit, gx, gz, rough = plane(np.nan_to_num(h), known.astype(np.float32), 1.2)
    near = cells(C.shape(b).buffer(1.2), x0, z0, nx, nz)
    roof = (np.isfinite(classed) | ((rough < 0.09) & (single > 0.7) & np.isfinite(other))) & near
    roof = ndimage.binary_opening(ndimage.binary_closing(roof, np.ones((3, 3))), np.ones((3, 3))) & near
    labels, _ = ndimage.label(roof)
    big = np.bincount(labels.ravel()) * CELL * CELL > 2
    big[0] = False
    roof = big[labels]
    over = np.isfinite(top) & known & (top - np.nan_to_num(h) > 0.6)
    return {'x0': x0, 'z0': z0, 'ground': ground, 'roof': roof, 'over': over, 'h': np.where(roof, np.where(known, h, fit), np.nan).astype(np.float32),
            'gx': gx.astype(np.float32), 'gz': gz.astype(np.float32), 'rough': rough.astype(np.float32), 'top': np.where(np.isfinite(top), top, ground).astype(np.float32), 'power': bright.astype(np.float32)}


# ---------------------------------------------------------------- the photographs


@lru_cache(10)
def federal_square(bx, bz):
    from PIL import Image

    path = WORK / 'fed' / f'{bx:+04d}{bz:+04d}.jpg'
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        A.federal(bx * FEDERAL_SIDE, bz * FEDERAL_SIDE, (bx + 1) * FEDERAL_SIDE, (bz + 1) * FEDERAL_SIDE, path, FEDERAL_PX)
    return np.asarray(Image.open(path).convert('RGB'))


@lru_cache(12)
def county_square(year, bx, bz):
    return A.load(bx * A.SIDE, bz * A.SIDE, (bx + 1) * A.SIDE, (bz + 1) * A.SIDE, year)


def photo(which, x0, z0, nx, nz):
    """A photograph over nx by nz lidar cells, three pixels to the cell."""
    side, px, square = (FEDERAL_SIDE, FEDERAL_PX, federal_square) if which == 'fed' else (A.SIDE, PX, lambda bx, bz: county_square(which, bx, bz))
    x1, z1 = x0 + nx * CELL, z0 + nz * CELL
    bx0, bz0, bx1, bz1 = math.floor(x0 / side), math.floor(z0 / side), math.floor(x1 / side), math.floor(z1 / side)
    sheet = np.vstack([np.hstack([square(bx, bz) for bx in range(bx0, bx1 + 1)]) for bz in range(bz0, bz1 + 1)])
    scale = px / PX
    at = np.float32([[scale, 0, (x0 - bx0 * side) * px + (scale - 1) / 2], [0, scale, (z0 - bz0 * side) * px + (scale - 1) / 2]])
    return cv2.warpAffine(sheet, at, (nx * UP, nz * UP), flags=(cv2.INTER_CUBIC if which == 'fed' else cv2.INTER_LINEAR) | cv2.WARP_INVERSE_MAP)


def grey(image):
    return image.astype(np.float32) @ WEIGH


# ---------------------------------------------------------------- laying one on the other


def finer(a, how=cv2.INTER_LINEAR):
    return cv2.resize(np.asarray(a, np.float32), None, fx=UP, fy=UP, interpolation=how)


def lidar_edges(s):
    """Every edge the lidar has on a building, roof rim, steps and creases, as a strength in the
    direction it runs (the angle doubled, so that light to dark and dark to light count alike)."""
    h = cv2.GaussianBlur(finer(np.where(s['roof'], np.nan_to_num(s['h']), s['ground'])), (0, 0), 1.8)
    gx, gz = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8 * PX, cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8 * PX
    steep, turn = np.hypot(gx, gz), 2 * np.arctan2(gz, gx)
    steep = np.where(steep > 1.2, np.minimum(steep, 5) / 5, 0)
    ex, ez = steep * np.cos(turn), steep * np.sin(turn)
    firm = ndimage.binary_erosion(s['roof'], iterations=2) & (np.nan_to_num(s['rough'], nan=9) < 0.35)
    for q in (s['gx'], s['gz']):
        q = cv2.GaussianBlur(np.nan_to_num(q), (0, 0), 0.8)
        a, b = cv2.Sobel(q, cv2.CV_32F, 1, 0, ksize=3) / 8 / CELL, cv2.Sobel(q, cv2.CV_32F, 0, 1, ksize=3) / 8 / CELL
        k = np.where(firm, np.minimum(np.hypot(a, b), 0.5), 0)
        k[k < 0.12] = 0
        ex += finer(k * np.cos(2 * np.arctan2(b, a)))
        ez += finer(k * np.sin(2 * np.arctan2(b, a)))
    seen = finer(cv2.erode((~s['over']).astype(np.float32), np.ones((3, 3))), cv2.INTER_NEAREST)
    return ex * seen, ez * seen


def photo_edges(image):
    g = cv2.GaussianBlur(np.log(grey(image) + 15), (0, 0), 1.5)
    a, b = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    m = np.hypot(a, b)
    k = np.minimum(m / (np.sqrt(cv2.GaussianBlur(m * m, (0, 0), 20)) + 0.02), 2)
    return k * np.cos(2 * np.arctan2(b, a)), k * np.sin(2 * np.arctan2(b, a))


def register(s, image, reach=None, prior=None):
    """How far, in metres east and south, the photograph shows the roof from where the lidar has it,
    with the score of that place and how much better it is than any other. A roof that has been
    replaced since the photograph fits nowhere, which is how a changed building shows itself."""
    ex, ez = lidar_edges(s)
    fx, fz = photo_edges(image)
    r = int((reach or 2.0) * PX)

    def slide(a, e):
        return cv2.matchTemplate(cv2.copyMakeBorder(a.astype(np.float32), r, r, r, r, cv2.BORDER_CONSTANT), e.astype(np.float32), cv2.TM_CCORR)

    score = (slide(fx, ex) + slide(fz, ez)) / (np.hypot(ex, ez).sum() + 1e-6)
    dz, dx = np.mgrid[-r : r + 1, -r : r + 1] / PX
    pull = 0 if prior is None else 0.24 * ((dx - prior[0]) ** 2 + (dz - prior[1]) ** 2)
    j = np.unravel_index(np.argmax(score - pull), score.shape)
    far = np.hypot(dx - dx[j], dz - dz[j]) > 0.7
    return float(dx[j]), float(dz[j]), float(score[j]), float(score[j] - score[far].max())


def shade(top, base, bearing, height, reach=16.0, slack=0.25):
    """Which cells a taller thing keeps the sun off, the sun at this bearing and height."""
    a, rise = math.radians(bearing), math.tan(math.radians(height))
    dx, dz = math.sin(a), -math.cos(a)
    out = np.zeros(top.shape, bool)
    for k in np.arange(0.9, reach, 0.4):
        at = np.float32([[1, 0, dx * k / CELL], [0, 1, dz * k / CELL]])
        moved = cv2.warpAffine(top, at, top.shape[::-1], flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=-99)
        out |= moved > base + k * rise + slack
    return out


def sun(s, image, shift):
    """Where the sun stood: the bearing and height whose shadows best explain the dark ground."""
    at = np.float32([[1, 0, shift[0] * PX], [0, 1, shift[1] * PX]])
    g = cv2.warpAffine(grey(image), at, image.shape[1::-1], flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    g = cv2.resize(cv2.GaussianBlur(g, (0, 0), 2), s['top'].shape[::-1], interpolation=cv2.INTER_AREA)[::2, ::2]
    low = (s['top'] < s['ground'] + 0.6)[::2, ::2]
    if low.sum() < 200:
        return None
    best = (0, 0, 0)
    for bearing in range(110, 251, 10):
        for height in range(24, 53, 4):
            dark = shade(s['top'], s['top'], bearing, height)[::2, ::2]
            a, b = g[low & dark], g[low & ~dark]
            if min(len(a), len(b)) > 40:
                share = len(a) / (len(a) + len(b))
                best = max(best, (float((b.mean() - a.mean()) / (g[low].std() + 1e-6) * math.sqrt(share * (1 - share))), bearing, height))
    return best


def reach_of(which, tall):
    """How far off a roof may be, in metres. The County's photograph is nearly true at every height.
    The federal one is not: a roof there leans a third of its height away from the flight line."""
    return 1.4 + 0.42 * min(tall, 30) if which == 'fed' else 2.0 + 0.06 * min(tall, 40)


def first(job):
    """The first pass over one building: its shift on its own evidence, and the sun."""
    b, which, look_up = job
    s = surface(b)
    if s is None or s['roof'].sum() < 100:
        return b['id'], None
    nz, nx = s['roof'].shape
    image = photo(which, s['x0'], s['z0'], nx, nz)
    if (image.max(axis=2) == 0).mean() > 0.2:
        return b['id'], None
    tall = float(np.nanmedian(s['h']) - s['ground'])
    found = register(s, image, reach_of(which, tall))
    middle = b['ring'].mean(axis=0)
    light = sun(s, image, found) if look_up and found[2] > 0.3 else None
    return b['id'], [float(middle[0]), float(middle[1]), tall, *found, light]


def neighbours(first_pass, which):
    """The shift and the sun to expect at each building, from the well placed roofs about it.

    The photograph is a mosaic of level frames, so a roof is out by a small amount that is the same
    for its neighbours, and by its own height times the lean of that frame. Both are fitted to the
    twelve nearest good matches, the lean held near nought unless they show one."""
    good = 0.34 if which != 'fed' else 0.26
    ids = [i for i, r in first_pass.items() if r]
    at = np.array([first_pass[i][:2] for i in ids])
    row = np.array([first_pass[i][2:7] for i in ids])
    sure = np.flatnonzero((row[:, 3] > good) & (row[:, 4] > 0.05))
    lit = [k for k in range(len(ids)) if first_pass[ids[k]][7] and first_pass[ids[k]][7][0] > 0.4]
    out = {}
    for k, i in enumerate(ids):
        d = np.hypot(*(at[sure] - at[k]).T)
        near = sure[np.argsort(d)[:13]]
        near = near[near != k][:12]
        h, w = row[near, 0], 1 / (1 + (np.hypot(*(at[near] - at[k]).T) / 80) ** 2)
        want = np.zeros(4)
        for _ in range(4):
            m = np.column_stack([np.ones(len(h)), h - 4])
            normal = (m * w[:, None]).T @ m + np.diag([1e-6, (4 if which == 'fed' else 30) * w.mean()])
            want = np.linalg.solve(normal, (m * w[:, None]).T @ row[near, 1:3])
            off = np.hypot(*(row[near, 1:3] - m @ want).T)
            w = w / (1 + (off / (0.4 if which == 'fed' else 0.2)) ** 2)
        close = sorted(lit, key=lambda j: math.hypot(*(at[j] - at[k])))[:15]
        light = [float(np.median([first_pass[ids[j]][7][q] for j in close])) for q in (1, 2)] if close else [150.0, 36.0]
        own = row[k, 1:3].tolist() if row[k, 3] > good + 0.04 and row[k, 4] > 0.08 else None
        out[i] = {'shift': want[0].tolist(), 'lean': want[1].tolist(), 'sun': light, 'own': own}
    return out


def second(job):
    """The second pass: place the roof with its neighbours' help, and file the photograph as seen
    from straight above each lidar cell, with everything needed to read it."""
    b, which, hint = job
    s = surface(b)
    nz, nx = s['roof'].shape
    image = photo(which, s['x0'], s['z0'], nx, nz)
    tall = float(np.nanmedian(s['h']) - s['ground'])
    expect = hint['own'] or [hint['shift'][q] + hint['lean'][q] * (tall - 4) for q in (0, 1)]
    dx, dz, score, lead = register(s, image, max(abs(v) for v in expect) + 1.2, expect)
    if score < 0.2 or math.hypot(dx - expect[0], dz - expect[1]) > 1.0:
        dx, dz = expect
    over_ground = finer(np.where(s['roof'], np.nan_to_num(s['h']), s['ground'] + 0.0) - s['ground'], cv2.INTER_NEAREST)
    jj, ii = np.meshgrid(np.arange(nx * UP, dtype=np.float32), np.arange(nz * UP, dtype=np.float32))
    seen = cv2.remap(image, jj + np.float32(dx + hint['lean'][0] * (over_ground - tall)) * np.float32(PX), ii + (np.float32(dz) + hint['lean'][1] * (over_ground - tall)).astype(np.float32) * np.float32(PX), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    dark = shade(s['top'], np.where(s['roof'], np.nan_to_num(s['h']), s['top']), *hint['sun'])
    out = WORK / 'cut' / which
    out.mkdir(parents=True, exist_ok=True)
    half = np.float16
    part = out / f"{b['id']}.part.npz"
    np.savez_compressed(part, image=seen, roof=s['roof'], over=s['over'], dark=dark, h=(s['h'] - s['ground']).astype(half), top=(s['top'] - s['ground']).astype(half), gx=s['gx'].astype(half), gz=s['gz'].astype(half), rough=s['rough'].astype(half), power=s['power'].astype(half), at=[s['x0'], s['z0'], s['ground']], sun=hint['sun'], shift=[dx, dz], lean=hint['lean'], score=[score, lead])
    part.rename(out / f"{b['id']}.npz")
    return b['id'], [round(v, 3) for v in (dx, dz, score, lead, *expect)]


def read(which, again=()):
    """Both passes over every building that has not been cut yet, and over the ones named again. What
    is done is on file, so a run that was stopped goes on where it was."""
    from multiprocessing import Pool

    WORK.mkdir(parents=True, exist_ok=True)
    first_file, placed_file = WORK / f'first-{which}.json', WORK / f'placed-{which}.json'
    begun, placed = (json.loads(f.read_text()) if f.exists() else {} for f in (first_file, placed_file))
    every = C.buildings()
    started = time.time()
    with Pool(WORKERS) as pool:
        fresh = [b for b in every if begun.get(b['id']) is None or b['id'] in again]
        begun.update(pool.imap(first, [(b, which, k % 4 == 0) for k, b in enumerate(fresh)], chunksize=4))
        print('placed once', len(fresh), 'of', len(every), round(time.time() - started), 's', flush=True)
        first_file.write_text(json.dumps(begun))
        hints = neighbours(begun, which)
        uncut = [b for b in every if b['id'] in hints and (b['id'] in again or not (WORK / 'cut' / which / f"{b['id']}.npz").exists())]
        for n, (i, row) in enumerate(pool.imap(second, [(b, which, hints[b['id']]) for b in uncut], chunksize=4)):
            placed[i] = {'dx': row[0], 'dz': row[1], 'score': row[2], 'lead': row[3], 'expected': row[4:], **{k: [round(v, 4) for v in hints[i][k]] for k in ('lean', 'sun')}}
            if n % 100 == 0:
                print(n, 'of', len(uncut), 'cut', round(time.time() - started), 's', flush=True)
    placed_file.write_text(json.dumps(placed, indent=0))
    print('done', len(placed), flush=True)


# ---------------------------------------------------------------- colour

# What a photograph makes of a surface: value = 1 - exp(-GAIN x reflectance), in linear light, one
# gain a channel. It is fitted to sunlit level ground of known colour: old asphalt at 0.17, 0.165,
# 0.15 and weathered sidewalk concrete at 0.30, 0.285, 0.25 (red, green, blue), and checked against
# asphalt in open shade and against white roofs, which must come out white and not above it. The
# other two photographs were then set so that the same roofs come out the same: some 650 of them
# do so to within 4 units of CIE Lab for half and 6 for three quarters, though the sun stood in the
# south-east in one, in the south-west in another and in the south in the third.
GAIN = {'2023': (3.35, 3.05, 2.45), '2022': (3.75, 3.4, 2.85), 'fed': (3.0, 3.15, 3.1)}
# Sunlight on a surface square to it, and the light of a clear sky, as parts of what falls on level ground.
SKY = 0.16


def linear(v):
    v = np.asarray(v, np.float32) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def screen(a):
    a = np.clip(np.asarray(a, float), 0, 1)
    return 255 * np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def reflectance(values, which):
    # At the top of the scale the three channels run out one after the other, which would make a
    # white roof blue. No roof returns more than this, so there they all stop at the same white.
    a = np.minimum(-np.log(np.maximum(1 - linear(values), 0.004)) / np.float32(GAIN[which]), 0.85)
    # The federal photograph holds its highlights back further: matched to the County's by roofs in both.
    return a * (1 + 1.1 * np.maximum(a - 0.12, 0)) if which == 'fed' else a


def daylight(gx, gz, bearing, height):
    """How much light a slope gets, as a share of what level ground beside it gets."""
    a, e = math.radians(bearing), math.radians(height)
    up = 1 / np.sqrt(1 + gx * gx + gz * gz)
    square = (-gx * math.sin(a) * math.cos(e) + gz * math.cos(a) * math.cos(e) + math.sin(e)) * up
    beam = (1 - SKY) / math.sin(e)
    return beam * np.maximum(square, 0) + SKY * (1 + up) / 2


def cut_roof(i, which):
    path = WORK / 'cut' / which / f'{i}.npz'
    if not path.exists():
        return None
    with np.load(path) as f:
        d = {k: f[k] for k in f.files}
    for k in ('h', 'top', 'gx', 'gz', 'rough', 'power'):
        d[k] = d[k].astype(np.float32)
    return d


PITCHED, FLAT = math.tan(math.radians(8.5)), math.tan(math.radians(6.5))
SPAN = 32  # pixels to a side of the squares texture is read in: 2.56 m


def lab(a):
    """Reflectance to CIE L*a*b*, in which a distance is about what an eye sees."""
    return cv2.cvtColor(np.asarray(np.clip(a, 0, 1), np.float32).reshape(-1, 1, 3), cv2.COLOR_LRGB2LAB).reshape(-1, 3)


def middle(a):
    """The central colour of many: the median, then the mean of what is near it in brightness, so
    that a streak, a vent or a leaf counts for nothing."""
    keep = np.ones(len(a), bool)
    for _ in range(3):
        centre = np.median(a[keep], axis=0)
        light = a @ WEIGH / max(float(centre @ WEIGH), 1e-4)
        keep = (light > 0.72) & (light < 1.38)
        if keep.sum() < 20:
            return np.median(a, axis=0)
    return a[keep].mean(axis=0)


def same(a, centre):
    """Which samples can be the same covering as the central one, weathered: not a skylight, a
    streak of shadow, a tarpaulin or the ground beside."""
    light = a @ WEIGH / max(float(centre @ WEIGH), 1e-4)
    return (light > 0.55) & (light < 1.75) & (np.linalg.norm((lab(a) - lab(centre))[:, 1:], axis=1) < 16)


def shares(a, count=3):
    """The tones a roof is made of, dark to light, each with its share."""
    if len(a) < 60:
        return []
    some = a[:: max(1, len(a) // 4000)]
    points = lab(some)
    _, which, _ = cv2.kmeans(points, count, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.3), 3, cv2.KMEANS_PP_CENTERS)
    out = [(float((which[:, 0] == k).mean()), np.median(some[which[:, 0] == k], axis=0)) for k in range(count) if (which[:, 0] == k).mean() > 0.07]
    return [[round(share, 2), [round(float(v), 4) for v in tone]] for share, tone in sorted(out, key=lambda t: t[1].sum())]


def faces(d, usable):
    """The pitched faces big enough to read a texture on, each with the way it falls."""
    steep = np.hypot(d['gx'], d['gz'])
    fall = np.arctan2(-d['gz'], -d['gx'])
    pitched = usable & (steep > PITCHED) & (steep < 1.2)
    if pitched.sum() < 80:
        return
    # The four ways the roof falls most: turn the compass until the slopes sit on it best.
    turn = np.angle(np.exp(4j * fall[pitched]).mean()) / 4
    quarter = np.round(np.nan_to_num((fall - turn) / (math.pi / 2))).astype(int) % 4
    for q in range(4):
        labels, n = ndimage.label(ndimage.binary_erosion(pitched & (quarter == q)))
        for k, count in enumerate(np.bincount(labels.ravel())):
            if k and count * CELL * CELL > 5:
                here = labels == k
                yield here, math.atan2(-float(np.median(d['gz'][here])), -float(np.median(d['gx'][here])))


def lies(fall, d):
    """How a face lies to the sun. Courses of tile throw their shadow on a face that falls away
    from it, ribs and seams on one it shines across."""
    a = math.radians(float(d['sun'][0]))
    facing = math.cos(fall) * math.sin(a) - math.sin(fall) * math.cos(a)
    return 'away' if facing < -0.75 else 'toward' if facing > 0.75 else 'across'


LIES = ('away', 'across', 'toward')


def texture(d, usable):
    """How the brightness of the pitched faces varies, down the slope and along it, as the mean
    power of small squares turned so that every face falls the same way. Ribs of barrel tile and
    the seams of metal are waves along the face; courses of flat tile are waves down it."""
    image = np.log(grey(d['image']) + 12)
    window = np.outer(np.hanning(SPAN), np.hanning(SPAN)).astype(np.float32)
    shadow = finer(d['dark'], cv2.INTER_NEAREST)
    found = {name: [np.zeros((SPAN, SPAN // 2 + 1)), 0] for name in LIES}
    for here, fall in faces(d, usable):
        zz, xx = np.nonzero(here)
        cz, cx = zz.mean() * UP, xx.mean() * UP
        side = int(np.hypot(np.ptp(zz), np.ptp(xx)) * UP) + SPAN
        c, s = math.cos(fall - math.pi / 2), math.sin(fall - math.pi / 2)
        at = np.float32([[c, -s, cx - c * side / 2 + s * side / 2], [s, c, cz - s * side / 2 - c * side / 2]])

        def turned(a, how):
            return cv2.warpAffine(a, at, (side, side), flags=how | cv2.WARP_INVERSE_MAP)

        face, mask, edge = turned(image, cv2.INTER_CUBIC), turned(finer(here, cv2.INTER_NEAREST), cv2.INTER_NEAREST), turned(shadow, cv2.INTER_NEAREST)
        kept = found[lies(fall, d)]
        for z in range(0, side - SPAN, SPAN // 2):
            for x in range(0, side - SPAN, SPAN // 2):
                if mask[z : z + SPAN, x : x + SPAN].mean() > 0.97 and not 0.02 < edge[z : z + SPAN, x : x + SPAN].mean() < 0.98:
                    part = face[z : z + SPAN, x : x + SPAN]
                    kept[0] += np.abs(np.fft.rfft2((part - cv2.GaussianBlur(part, (0, 0), 6)) * window)) ** 2 / SPAN**2
                    kept[1] += 1
    return {name: {'squares': n, 'power': [float(f'{v:.4g}') for v in (total / n).ravel()]} for name, (total, n) in found.items() if n}


# What a surface in full shadow sends back, as a share of what it sends back in the sun, measured on
# the roofs that are half in shadow: a fifth of the light, and that from a blue sky.
SHADOW = np.float32([0.18, 0.205, 0.245])
# No covering on a roof here returns less than this: the blackest shingle.
BLACKEST = 0.035


def in_shadow(a, least):
    """Which of these samples lie in a shadow the lidar did not foresee: a branch that has grown or
    been cut, a crown the returns missed. The samples are parted in two by brightness. The darker
    ones are in shadow if they are half as bright or less and bluer by as much as a shadow is, or
    darker than any covering. `least` is how many samples the bright side needs to be believed."""
    dark = np.zeros(len(a), bool)
    light = np.log(np.maximum(a @ WEIGH, 0.002))
    blue = np.log(np.maximum(a[:, 2], 0.002) / np.maximum(a[:, 0], 0.002))
    for _ in range(3):
        left = np.flatnonzero(~dark)
        if len(left) < 2 * least:
            break
        y = light[left]
        cuts = np.quantile(y, np.linspace(0.02, 0.98, 49))
        # Otsu's cut: the one that leaves the two sides most alike within themselves.
        gain = [(y <= c).mean() * (y > c).mean() * (y[y > c].mean() - y[y <= c].mean()) ** 2 if (y <= c).any() and (y > c).any() else 0 for c in cuts]
        low = y <= cuts[int(np.argmax(gain))]
        if (~low).sum() < least or not low.any():
            break
        drop = float(np.median(y[~low]) - np.median(y[low]))
        shift = float(np.median(blue[left][low]) - np.median(blue[left][~low]))
        if not (drop > 0.65 and shift > 0.07 or drop > 0.45 and np.median(y[low]) < math.log(BLACKEST)):
            break
        # What is left in the half-light at a shadow's edge goes with it.
        dark[left[y < np.median(y[~low]) - 0.45]] = True
    return dark


def stray(a):
    """Which samples are leaves or water and not roof, by their colour, unless most of them are."""
    red, green, blue = a[:, 0], a[:, 1], a[:, 2]
    out = (green > 1.06 * red) & (green > 1.25 * blue) | (blue > 1.7 * red) & (green > 1.35 * red)
    return out if out.mean() < 0.5 else np.zeros(len(a), bool)


def tone(job):
    """Everything read off one roof in one photograph."""
    i, which = job
    d = cut_roof(i, which)
    if d is None:
        return i, None
    roof, cross = d['roof'], np.ones((3, 3))
    values = cv2.resize(d['image'], roof.shape[::-1], interpolation=cv2.INTER_AREA)
    clear = ndimage.binary_erosion(roof, cross, iterations=2) & ~ndimage.binary_dilation(d['over'], cross, iterations=2) & np.isfinite(d['gx'])
    usable = clear & (np.nan_to_num(d['rough'], nan=9) < 0.25)
    lit = usable & ~ndimage.binary_dilation(d['dark'], cross)
    light = daylight(np.nan_to_num(d['gx']), np.nan_to_num(d['gz']), *d['sun'])
    colour = reflectance(values, which) / np.maximum(light, 0.2)[..., None]
    steep = np.hypot(d['gx'], d['gz'])
    out = {'score': float(d['score'][0]), 'area': round(float(roof.sum()) * CELL * CELL, 1), 'clear': round(float(clear.sum()) * CELL * CELL, 1), 'parts': {}}
    for name, part in (('pitched', (steep > PITCHED) & (steep < 1.4)), ('flat', steep < FLAT)):
        whole = float((roof & part).sum()) * CELL * CELL
        row = {'area': round(whole, 1)}
        sunny = lit & part & (light > 0.5)
        row['lit'] = round(float(sunny.sum()) * CELL * CELL, 1)
        some = sunny
        if sunny.any():
            left = ~stray(colour[sunny])
            left[left] = ~in_shadow(colour[sunny][left], 3 / CELL**2)
            some = sunny.copy()
            some[sunny] = left
        few = some.sum() * CELL * CELL < 3 or some.sum() < 0.08 * sunny.sum() and np.median(colour[some] @ WEIGH) < 2 * BLACKEST
        if few or np.median(colour[some] @ WEIGH) < BLACKEST:
            some = usable & part & d['dark']
            some = some if some.sum() * CELL * CELL >= 3 else usable & part
            row['shade'] = True
        row['read'] = round(float(some.sum()) * CELL * CELL, 1)
        if some.sum() * CELL * CELL >= 2:
            a = reflectance(values[some], which) / SHADOW if row.get('shade') else colour[some]
            centre = middle(a)
            if row.get('shade') and float(centre @ WEIGH) < 1.3 * BLACKEST:
                # The shade of a dense crown is darker than open shade, by nobody knows how much.
                out['parts'][name] = row
                continue
            row['colour'] = [round(float(v), 4) for v in centre]
            row['blown'] = round(float((values[some].max(axis=1) >= 250).mean()), 2)
            row['tones'] = shares(a[same(a, centre)])
            row['power'] = round(float(np.median(d['power'][some])), 1)
            row['rough'] = round(float(np.median(d['rough'][some])), 4)
            row['slope'] = round(float(np.degrees(np.arctan(np.median(steep[some])))), 1)
            row['height'] = round(float(np.median(d['h'][some])), 2)
            points = lab(a)
            row['varied'] = [round(float(v), 2) for v in 1.48 * np.median(np.abs(points - np.median(points, axis=0)), axis=0)]
        out['parts'][name] = row
    out['texture'] = texture(d, usable)
    out['squares'] = sum(t['squares'] for t in out['texture'].values())
    return i, out


def tones(which):
    from multiprocessing import Pool

    ids = sorted(p.stem for p in (WORK / 'cut' / which).glob('*.npz') if '.' not in p.stem)
    with Pool(WORKERS) as pool:
        found = dict(pool.imap(tone, [(i, which) for i in ids], chunksize=16))
    (WORK / f'tones-{which}.json').write_text(json.dumps(found))
    print(which, len(found), 'read', flush=True)


# ---------------------------------------------------------------- the covering

# Waves to a 2.56 m square, grouped by what makes them: seams of metal are 0.40 to 0.85 m apart,
# ribs of barrel tile 0.21 to 0.37 m, courses of tile 0.32 to 0.43 m.
BANDS = ((3, 5), (5, 7), (7, 9), (9, 12), (12, 16))


def lifts(t):
    """How far the waves of each length stand above the unordered texture about them, down the slope
    ('courses') and along it ('ribs')."""
    power = np.array(t['power']).reshape(SPAN, SPAN // 2 + 1)
    down, along = np.abs(np.fft.fftfreq(SPAN, 1 / SPAN)).astype(int), np.arange(SPAN // 2 + 1)
    ring = np.hypot(down[:, None], along[None, :])
    ribs = power[np.ix_(down <= 1, along)].sum(axis=0)
    courses = np.array([power[np.ix_(down == k, along <= 1)].sum() / (2 if 0 < k < SPAN // 2 else 1) for k in along])
    rest = np.array([np.median(power[(np.abs(ring - k) < 1.2) & (down[:, None] > 2) & (along[None, :] > 2)]) if k > 3 else np.nan for k in along])
    return {'ribs': (ribs, ribs / rest / 3), 'courses': (courses, courses / rest / 2)}


def waves(row):
    """The strongest regular wave on the pitched faces: which way it runs ('ribs' down the slope or
    'courses' along it), how far apart its crests are in metres, how far it stands above the
    texture about it, and how the face it was read on lies to the sun."""
    best = None
    for name, t in (row.get('texture') or {}).items():
        if t['squares'] < 2:
            continue
        for kind, (line, lift) in lifts(t).items():
            for k in range(3, 14):
                if np.isfinite(lift[k]) and line[k] >= line[k - 1] and line[k] >= line[k + 1]:
                    a, b, c = np.log(line[k - 1 : k + 2] + 1e-12)
                    at = k + 0.5 * (a - c) / (a - 2 * b + c - 1e-9)
                    score = float(np.log(lift[k])) * min(1, t['squares'] / 5)
                    if best is None or score > best[2]:
                        best = (kind, round(float(SPAN / PX / at), 2), round(score, 2), name)
    return best


def traits(row):
    """What the covering is judged from, as one line of numbers."""
    out = []
    for name in LIES:
        t = (row.get('texture') or {}).get(name)
        if not t or t['squares'] < 2:
            out += [np.nan] * (6 * len(BANDS) + 1)
            continue
        lift = {kind: np.log(np.maximum(v[1], 1e-3)) for kind, v in lifts(t).items()}
        power = np.array(t['power']).reshape(SPAN, SPAN // 2 + 1)
        down = np.abs(np.fft.fftfreq(SPAN, 1 / SPAN))[:, None] * np.ones(SPAN // 2 + 1)
        along = np.arange(SPAN // 2 + 1)[None, :] * np.ones((SPAN, 1))
        ring = np.hypot(down, along)
        out.append(math.log(power[(ring > 2.5)].sum() + 1e-9))
        for lo, hi in BANDS:
            band = (ring >= lo) & (ring < hi)
            whole = power[band].sum() + 1e-9
            ribs, courses = power[band & (down <= 2)], power[band & (along <= 2)]
            out += [math.log(whole), ribs.sum() / whole, courses.sum() / whole, max(ribs.max(), courses.max()) / whole]
            out += [lift[kind][lo:hi].max() for kind in ('ribs', 'courses')]
    p = row['parts']['pitched']
    colour = lab(np.array([p.get('colour') or [np.nan] * 3]))[0].tolist() if p.get('colour') else [np.nan] * 3
    out += colour + (p.get('varied') or [np.nan] * 3) + [p.get('rough', np.nan), p.get('power', np.nan), p.get('slope', np.nan), p.get('blown', np.nan)]
    return out


# ---------------------------------------------------------------- solar panels


def panels(i, which='2023'):
    """Dark, bluish, sharp-edged oblongs in the sun on a lighter roof, the largest first: the four
    corners of each in scene metres and its area. Half of what this finds is shade or a dark flat
    roof, so it is only kept for the roofs in PANELS_SEEN, where the eye found panels."""
    d = cut_roof(i, which)
    if d is None:
        return []
    values = cv2.resize(d['image'], d['roof'].shape[::-1], interpolation=cv2.INTER_AREA)
    c = lab(linear(values)).reshape(*d['roof'].shape, 3)
    lit = d['roof'] & ~d['over'] & ~ndimage.binary_dilation(d['dark'], np.ones((3, 3)))
    if lit.sum() < 100:
        return []
    dark = lit & (c[..., 0] < np.median(c[lit][:, 0]) - 14) & (c[..., 0] < 46) & (c[..., 2] < 4) & (np.abs(c[..., 1]) < 6)
    dark = ndimage.binary_opening(ndimage.binary_closing(dark, np.ones((3, 3))), np.ones((4, 4)))
    labels, _ = ndimage.label(dark)
    found = []
    for k, count in enumerate(np.bincount(labels.ravel())):
        if k and count * CELL * CELL > 2.5:
            zz, xx = np.nonzero(labels == k)
            middle_, (w, h), turned = cv2.minAreaRect(np.column_stack([xx, zz]).astype(np.float32))
            if count / ((w + 1) * (h + 1)) > 0.62:
                corners = cv2.boxPoints((middle_, (w + 1, h + 1), turned)) + 0.5
                found.append((float(count) * CELL * CELL, corners * CELL + np.array(d['at'][:2])))
    return sorted(found, key=lambda f: -f[0])


# ---------------------------------------------------------------- the covering, decided

# Roofs whose covering was read by eye on enlarged views, the numbers of the ids (city- unless said).
# They teach the reading of all the others, and where a roof is in this list the eye wins.
SEEN = {
    'barrel-tile': (
        '4643 17283 18022 24974 29748 32508 41290 42975 43582 46443 47327 49295 50568 54528 55864 70670 81169 85239 91730 114276 119831 129716 139278 140570 '
        '141963 142683 147807 155064 161524 179188 181766 184340 187937 191046 192831 193675 197567 204400 207460 209803 210332 215052 215636 222288 226874 '
        '227662 228225 228543 228907 234153 241764 241808 250128 252146 256919 267571 272539 277485 282164 283992 289650 290270 290521 294528 297317 310501 '
        '316591 318549 319369 320472 323335 329365 331889 336093 338930 339346 339989 348384 356349 356724 359230 360945 361451 361574 365871 371668 377189 '
        '389856 420756 440449 440508 440516 440545 440553 440568 440571 440580 695303 695313 695388 695426 695429 695439 726619 742444 742446 742447 755121 '
        '755130 764252 764259 771861 771863 771872 771877 771884 771932 771950 771954 771958 771966 771969 '
    ),
    'flat-tile': (
        '47205 55115 58458 79777 82147 85788 90084 108157 141029 172439 175925 178856 190219 198881 230329 237115 246168 276393 294156 295801 300871 309089 '
        '316367 320964 343081 350402 356350 382474 385332 421407 440464 440511 695309 695316 695317 695343 695345 695347 695349 695373 695396 695412 771869 '
        '771874 771875 771945 771951 '
    ),
    'shingle': (
        '8753 9853 10849 12444 18392 19291 20648 28495 33356 34324 35426 51739 62758 78222 78802 82153 94005 95885 100180 101721 102817 103810 106865 113162 '
        '113652 116762 120704 123119 124880 126452 126961 137698 138985 146870 150852 159257 168746 178087 179084 190575 198902 199654 204061 205148 205850 '
        '217002 218990 227639 232113 232483 237212 257180 259766 266280 270886 275939 276504 278529 281356 282850 285908 294380 303663 319502 322689 338646 '
        '353749 358467 362917 371657 388982 401146 408941 440459 695323 695325 695352 695357 695358 695366 695383 695386 695409 695437 695440 695450 695454 '
        '695457 742448 771892 771896 771909 771914 771924 771927 771937 771938 771941 771965 osm-522955701 '
    ),
    'metal-seam': (
        '168 31566 33060 66008 111633 113799 133553 223856 227735 253794 315134 347441 374535 385892 396802 402007 440447 440474 440478 440519 440550 682280 '
        '695306 695318 695348 695369 695379 695382 695385 695401 695404 695406 695410 726620 737728 755127 764253 771853 771855 771856 771866 771868 771876 '
        '771879 771897 771901 771910 771912 771918 771920 771923 771925 771944 771947 771962 771963 771964 osm-477368821 '
    ),
}

TILES = ('barrel-tile', 'flat-tile')
PITCHED_KINDS = ('barrel-tile', 'flat-tile', 'shingle', 'metal-seam')


def seen_by_eye():
    return {n if '-' in n else f'city-{n}': kind for kind, listed in SEEN.items() for n in listed.split()}


def cover_of(j):
    """What the County says covers a building, as one of our own words, 'tile' not saying which."""
    card = (j or {}).get('card')
    if not card or j['role'] not in ('main', 'block'):
        return None
    return next((matched(COVERS, v, plain=False) for v in made(card, 'Roof Cover') if matched(COVERS, v, plain=False)), None)


def learnt(readings, joined):
    """How likely each pitched covering is on each roof: from the texture, colour and lidar return
    of the roofs read by eye, and from how often the County's word went with each of them."""
    from sklearn.ensemble import RandomForestClassifier

    eye = {i: k for i, k in seen_by_eye().items() if k in PITCHED_KINDS}
    whole = {i: 0.0 for i in joined}
    for which in ('2023', '2022'):
        rows = {i: r for i, r in readings[which].items() if r and r['squares'] > 0 and r['parts']['pitched'].get('colour')}
        known = [i for i in eye if i in rows]
        forest = RandomForestClassifier(400, class_weight='balanced_subsample', min_samples_leaf=2, random_state=1)
        forest.fit([traits(rows[i]) for i in known], [eye[i] for i in known])
        order = [list(forest.classes_).index(k) for k in PITCHED_KINDS]
        for i, p in zip(rows, forest.predict_proba([traits(r) for r in rows.values()])):
            # A photograph older than the roof under the lidar fits badly, and is not believed.
            weight = min(1, rows[i]['squares'] / 6) * (1 if rows[i]['score'] > 0.24 else 0.15)
            whole[i] = whole.get(i, 0.0) + weight * np.log(np.maximum(p[order], 0.02))
    words = ('tile', 'shingle', 'metal-seam', None)
    table = np.full((len(PITCHED_KINDS), len(words)), 1.0)
    for i, kind in eye.items():
        said = cover_of(joined.get(i))
        table[PITCHED_KINDS.index(kind), words.index(said if said in words else None)] += 1
    table /= table.sum(axis=1, keepdims=True)
    out = {}
    for i, j in joined.items():
        said = cover_of(j)
        picture = whole.get(i, 0.0) + np.zeros(4)
        county = np.log(table[:, words.index(said)]) if said in words and said else np.zeros(4)
        prior = np.log([0.24, 0.10, 0.52, 0.14])
        both, alone = (np.exp(v - v.max()) for v in (picture + county + prior, picture + prior))
        out[i] = {'kind': PITCHED_KINDS[int(both.argmax())], 'sure': float(both.max() / both.sum()), 'alone': PITCHED_KINDS[int(alone.argmax())], 'alone_sure': float(alone.max() / alone.sum()), 'seen': bool(np.ptp(picture) > 0), 'county': said}
    return out


# ---------------------------------------------------------------- walls the camera saw


def rim(roof, x0, z0):
    """The straight runs of a roof's edge, in scene metres, each with the way it faces."""
    lines, _ = cv2.findContours(roof.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for line in lines:
        ring = cv2.approxPolyDP(line, 1.6, True)[:, 0].astype(float)
        if len(ring) < 3:
            continue
        ring = np.column_stack([x0 + (ring[:, 0] + 0.5) * CELL, z0 + (ring[:, 1] + 0.5) * CELL])
        if shapely.LinearRing(ring).is_ccw is False:
            ring = ring[::-1]
        for a, b in zip(ring, np.roll(ring, -1, axis=0)):
            n = float(np.hypot(*(b - a)))
            if n > 2.4:
                d = (b - a) / n
                yield a, d, n, np.array([d[1], -d[0]])


def wall(job, spots=None):
    """The colour of any wall a photograph shows in the sun.

    A roof leans away from the camera by its height, which uncovers the wall below it on the side
    the camera was. The roof's edge there is found again in the photograph itself, to a few tenths
    of a metre. Where the strip past the eaves is wide enough, is lit, and stands clear above the
    shrubs and cars in front of it, its brighter part is read: windows and doors are darker."""
    i, which, eaves = job
    d = cut_roof(i, which)
    if d is None or d['score'][0] < 0.22 or np.nanpercentile(d['h'], 70) < (4.6 if which == 'fed' else 11):
        return i, None
    roof, lean, shift = d['roof'], d['lean'], d['shift']
    x0, z0, _ = d['at']
    nz, nx = roof.shape
    image = photo(which, x0, z0, nx, nz)
    tones_ = lab(linear(cv2.GaussianBlur(image, (0, 0), 1.5))).reshape(*image.shape)
    tall = float(np.nanmedian(np.where(roof, d['h'], np.nan)))
    toward, height = (math.radians(v) for v in d['sun'])
    ray = np.array([math.sin(toward), -math.cos(toward)]) * math.cos(height)
    beam = (1 - SKY) / math.sin(height)

    def at(field, points, scale):
        c = np.clip(((points[:, 0] - x0) * scale).astype(int), 0, field.shape[1] - 1)
        return field[np.clip(((points[:, 1] - z0) * scale).astype(int), 0, field.shape[0] - 1), c]

    found = []
    for a, along, n, out in rim(roof, x0, z0):
        lit, side = float(out @ ray), -float(out @ lean)
        if lit < 0.15 or side < 0.02:
            continue
        edge = a + along * np.arange(0.5, n - 0.4, 0.24)[:, None]
        eave = at(d['h'], edge - out * 0.5, 1 / CELL)
        front = np.max([at(d['top'], edge + out * m, 1 / CELL) for m in (0.6, 1.0, 1.5, 2.1)], axis=0)
        clear = np.isfinite(eave) & (side * (eave - front - 0.4) - eaves > 0.4) & ~at(d['dark'], edge + out * 1.0, 1 / CELL)
        if clear.sum() < 6:
            continue
        edge, eave, front = edge[clear], eave[clear], front[clear]
        seen = edge + shift + lean * (eave - tall)[:, None]
        steps = np.arange(-1.0, 1.21, 0.1)
        jump = [np.linalg.norm(np.median(at(tones_, seen + out * (e + 0.2), PX) - at(tones_, seen + out * (e - 0.2), PX), axis=0)) - 3 * abs(e) for e in steps]
        if max(jump) < 5:
            continue
        off = steps[int(np.argmax(jump))]
        last = off + side * (eave - np.maximum(front, 0) - 0.4) - eaves
        for m in np.arange(off + 0.35, float(last.max()), 0.12):
            here = seen[last > m] + out * m
            values = at(image, here, PX)
            found += [(*v, beam * lit + SKY / 2 + 0.12, k) for k, v in enumerate(values)]
            if spots is not None:
                spots += [tuple(((q - (x0, z0)) * PX).astype(int)) for q in here]
    if len(found) < 60:
        return i, None
    v = np.array(found, np.float32)
    light = grey(v[:, :3])
    green = (v[:, 1] > v[:, 0] * 1.03) & (v[:, 1] > v[:, 2] * 1.12)
    if green.mean() > 0.4:
        return i, None
    v, light = v[~green], light[~green]
    lo, hi = np.percentile(light, 55), np.percentile(light, 94)
    some = (light >= lo) & (light <= hi)
    a = reflectance(v[some, :3], which) / v[some, 3:4]
    return i, {'colour': [round(float(q), 4) for q in np.median(a, axis=0)], 'area': round(len(found) * 0.24 * 0.12, 1), 'spread': round(float(np.std(light[some])), 1), 'raw': [int(q) for q in np.median(v[some, :3], axis=0)]}


def eaves_of(b):
    """How far the roof stands out past the outline of the walls, as the island file measured it."""
    return min(max(float((b['record'].get('check') or {}).get('eaves') or 0.5), 0.15), 1.0)


def walls(which):
    from multiprocessing import Pool

    every = sorted(C.buildings(), key=lambda b: (b['box'][0] // 200, b['box'][1]))
    with Pool(WORKERS) as pool:
        found = dict(pool.imap(wall, [(b['id'], which, eaves_of(b)) for b in every], chunksize=16))
    found = {i: r for i, r in found.items() if r}
    (WORK / f'walls-{which}.json').write_text(json.dumps(found))
    print(which, len(found), 'walls read', flush=True)


# ---------------------------------------------------------------- the County's records

SQFT = 0.09290304
# How much of the ground each kind of sub-area covers. TWO is a floor counted twice.
ON_GROUND = {'BAS': 1, 'SFB': 1, 'APT': 1, 'AOF': 1, 'GOF': 1, 'BOF': 1, 'PGO': 1, 'FGR': 1, 'UGR': 1, 'FCP': 1, 'UCP': 1, 'FOP': 1, 'UOP': 1, 'FSP': 1, 'USP': 1, 'FEP': 1, 'UEP': 1, 'FST': 1, 'UST': 1, 'CAN': 1, 'TWO': 0.5}
APART = {'FDG': 'garage', 'UDG': 'garage', 'FDC': 'carport', 'UDC': 'carport', 'FDU': 'outbuilding', 'UDU': 'outbuilding', 'FDS': 'outbuilding', 'UDS': 'outbuilding', 'CNB': 'outbuilding'}
STANDS = {'GARAGE CB': 'garage', 'GARAGE BRICK': 'garage', 'GARAGE WOOD': 'garage', 'CARPORT': 'carport', 'ACCESSORY BUILDING': 'outbuilding', 'UTILITY CB': 'outbuilding', 'UTILITY WOOD': 'outbuilding', 'OPEN CABANA': 'outbuilding', 'GAZEBO': 'outbuilding', 'OPEN SHED': 'outbuilding', 'BOATPORT': 'outbuilding'}


def polygon(rings):
    whole = None
    for r in rings:
        if len(r) >= 3:
            p = shapely.Polygon(C.metres(r)).buffer(0)
            whole = p if whole is None else whole.symmetric_difference(p)
    return whole


def lots():
    """Every parcel's outline in scene metres, by its number."""
    listed = json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels']
    return {p['STRAP']: polygon(p['rings']) for p in listed if p['rings']}


def records():
    return {r['pin']: r for r in map(json.loads, (C.CACHE / 'county-records.jsonl').read_text().splitlines())}


def covers(card):
    """The ground a building record covers, in square metres: its ground-floor areas added up."""
    floor = sum((p[1] or 0) * ON_GROUND.get(p[0], 0) for p in card['parts'])
    if not floor:
        floor = (card['gross'] or 0) / max(1, card['storeys'] or 1)
    return floor * SQFT


def storeys_of(card):
    n = card['storeys'] or 1
    upper = any(p[0] in ('FUS', 'TWO', 'AUS') and (p[1] or 0) > 150 for p in card['parts'])
    return max(int(math.ceil(n - 0.01)), 2 if upper else 1)


def join(every, outlines, found):
    """Which parcel each building stands on, and which building record on that parcel is its own.

    A building belongs to the parcel that holds most of it. The records of a parcel go to its
    outlines so that the ground each covers and its storeys disagree least. An outline left over is
    another block of the same record if it is nearly as big, and otherwise an outbuilding."""
    from scipy.optimize import linear_sum_assignment

    pins = list(outlines)
    tree = shapely.STRtree([outlines[p] for p in pins])
    on, area = {}, {}
    for b in every:
        s = C.shape(b)
        area[b['id']] = s.area
        shares = sorted(((outlines[pins[k]].intersection(s).area / s.area, pins[k]) for k in tree.query(s)), reverse=True)
        if shares and shares[0][0] > 0.3:
            on[b['id']] = (shares[0][1], round(shares[0][0], 2))
    by_lot = defaultdict(list)
    for i, (pin, _) in on.items():
        by_lot[pin].append(i)
    tall = {b['id']: ((b['record'].get('height') or {}).get('eave') or 3) for b in every}
    out = {}
    for pin, ids in by_lot.items():
        r = found.get(pin)
        ids.sort(key=lambda i: -area[i])
        cards = [c for c in (r or {}).get('buildings', []) if c['type'] and c['type'] != 'NOT CALCULATING']
        if not cards:
            for i in ids:
                out[i] = {'pin': pin, 'lot': r, 'card': None, 'role': 'main' if i == ids[0] else 'other', 'rank': ids.index(i)}
            continue
        cost = np.array([[abs(math.log(max(covers(c), 5) / area[i])) + 0.35 * abs(storeys_of(c) - max(1, round(tall[i] / 3.2))) for c in cards] for i in ids])
        rows, cols = linear_sum_assignment(cost)
        mine = dict(zip(rows, cols))
        for k, i in enumerate(ids):
            if k in mine:
                out[i] = {'pin': pin, 'lot': r, 'card': cards[mine[k]], 'role': 'main', 'rank': k, 'fit': round(math.exp(-cost[k][mine[k]]), 2)}
        for k, i in enumerate(ids):
            if k in mine:
                continue
            twin = min(range(len(cards)), key=lambda c: cost[k][c])
            biggest = max((area[j] for n, j in enumerate(ids) if mine.get(n) == twin), default=area[ids[0]])
            block = area[i] > 0.45 * biggest and area[i] > 75
            out[i] = {'pin': pin, 'lot': r, 'card': cards[twin if block else 0], 'role': 'block' if block else 'outbuilding', 'rank': k}
    return out


def parts(card, *kinds):
    """The sub-areas of these kinds, in square metres."""
    return [round((p[1] or 0) * SQFT, 1) for p in card['parts'] if p[0] in kinds and p[1]]


def made(card, what):
    return [v for k, v in card['made'] if k == what]


# ---------------------------------------------------------------- streets, fronts and rows

SHORT = {'AVENUE': 'AVE', 'BOULEVARD': 'BLVD', 'STREET': 'ST', 'DRIVE': 'DR', 'PLACE': 'PL', 'CIRCLE': 'CIR', 'COURT': 'CT', 'LANE': 'LN', 'ROAD': 'RD', 'EAST': 'E', 'WEST': 'W', 'SOUTH': 'S', 'NORTH': 'N', 'ALBERMARLE': 'ALBEMARLE'}


def streets():
    """The name of the street each lot is addressed to, which says which side of a corner lot is
    its front. Only the name is asked for, not the number, and it stays in .local."""
    import fetch as F

    ids = [p['OBJECTID'] for p in json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels']]
    names = {}
    for k in range(0, len(ids), 200):
        for f in F.county({'objectIds': ','.join(map(str, ids[k : k + 200])), 'outFields': 'STRAP,str_pfx,str,str_sfx', 'returnGeometry': 'false'})['features']:
            a = f['attributes']
            names[a['STRAP']] = ' '.join(v.strip() for v in (a['str_pfx'], a['str'], a['str_sfx']) if v and v.strip())
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / 'streets.json').write_text(json.dumps(names))
    print(len(names), 'lots,', sum(1 for v in names.values() if v), 'on a named street')


def short(name):
    return ' '.join(SHORT.get(w, w) for w in name.upper().replace('.', '').split() if w not in ('E', 'W', 'S', 'N', 'EAST', 'WEST', 'SOUTH', 'NORTH')) if name else ''


def roads():
    """The streets of the OpenStreetMap extract, as lines in scene metres with their short names."""
    nodes, ways = {}, {}
    for path in sorted(Path('.local/osm').glob('map*.json')):
        for e in json.loads(path.read_text())['elements']:
            if e['type'] == 'node':
                nodes[e['id']] = (e['lon'], e['lat'])
            elif e['type'] == 'way' and (e.get('tags') or {}).get('highway') in ('residential', 'tertiary', 'secondary', 'primary', 'unclassified', 'service', 'pedestrian'):
                ways[e['id']] = e
    out = []
    for w in ways.values():
        ring = [nodes[n] for n in w['nodes'] if n in nodes]
        if len(ring) > 1:
            t = w['tags']
            line = shapely.LineString(np.column_stack(C.L.scene(np.array(ring)[:, 0], np.array(ring)[:, 1])))
            out.append({'line': line, 'name': short(t.get('name', '')), 'kind': t['highway']})
    return out


def bearing(dx, dz):
    return math.degrees(math.atan2(dx, -dz)) % 360


def turn(a, b):
    return abs((a - b + 180) % 360 - 180)


def walls_of(shape):
    """Each straight run of an outline: its middle, its length, and the bearing it faces."""
    p = shapely.get_exterior_ring(max(getattr(shape, 'geoms', [shape]), key=lambda g: g.area))
    q = np.array(p.coords)
    if not p.is_ccw:
        q = q[::-1]
    out = []
    for a, b in zip(q[:-1], q[1:]):
        d = b - a
        n = float(np.hypot(*d))
        if n > 0.3:
            out.append(((a + b) / 2, n, bearing(d[1], -d[0])))
    return out


def front(shape, lot, name, ways, tree):
    """The bearing of the side that faces its own street.

    The lot's street is the one it is addressed to where that street runs past it, and otherwise the
    nearest. The way to the street is taken from the lot's edge along it, and the answer is the
    building's own wall that faces most nearly that way. Returns the bearing, how it was found, and
    whether another street runs past the lot too."""
    around = lot if lot is not None and lot.distance(shape) < 1 else shape
    middle = shape.centroid
    near = [ways[k] for k in tree.query(around.buffer(45))]
    past = [w for w in near if w['kind'] not in ('service', 'pedestrian') and w['line'].distance(around) < 16]
    names = {w['name'] for w in past if w['name']}
    own = [w for w in past if w['name'] and w['name'] == short(name)]
    how = 'address' if own else 'nearest'
    if not own:
        pool = past or [w for w in near if w['kind'] not in ('service', 'pedestrian')] or near
        if not pool:
            return None
        own = [min(pool, key=lambda w: w['line'].distance(shape))]
    line = shapely.union_all([w['line'] for w in own])
    # The lot's edges that lie along the street, each weighted by its length and nearness.
    pull = np.zeros(2)
    least = line.distance(around)
    for at, n, faces_to in walls_of(around):
        there = shapely.Point(*at)
        spot = shapely.get_point(shapely.shortest_line(there, line), 1)
        way = bearing(spot.x - at[0], spot.y - at[1])
        if turn(way, faces_to) < 50 and line.distance(there) < least + 6:
            a = math.radians(faces_to)
            pull += n * np.array([math.sin(a), math.cos(a)])
    if np.hypot(*pull) < 1:
        spot = shapely.get_point(shapely.shortest_line(middle, line), 1)
        pull = np.array([spot.x - middle.x, -(spot.y - middle.y)])
    aim = math.degrees(math.atan2(*pull)) % 360
    sides = defaultdict(float)
    walls = walls_of(shape)
    for _, n, way in walls:
        sides[way] += sum(m for _, m, other in walls if turn(way, other) < 12) * (turn(way, aim) < 50) / (1 + (turn(way, aim) / 20) ** 2)
    best = max(sides, key=sides.get)
    if sides[best] > 0:
        close = [(n, way) for _, n, way in walls if turn(way, best) < 12]
        x, y = (sum(n * f(math.radians(way)) for n, way in close) for f in (math.sin, math.cos))
        aim = math.degrees(math.atan2(x, y)) % 360
    return round(aim), how, len(names) > 1


GAP = 2.6


def between(a, b, joint):
    """What the lidar has in the gap between two outlines: the share of it under a roof, the share
    where the ground was seen, and the height of what is there beside the two roofs."""
    near = a.buffer(joint / 2 + 0.35).intersection(b.buffer(joint / 2 + 0.35)).difference(a.buffer(0.1).union(b.buffer(0.1)))
    near = near.intersection(a.buffer(joint + 0.5, cap_style='flat')) if joint > 0.3 else near
    if near.area < 0.3:
        return None
    x0, z0, x1, z1 = near.bounds
    p = cloud.load(x0 - 3, z0 - 3, x1 + 3, z1 + 3)
    if len(p['x']) < 50:
        return None
    ok = p['c'] != 7
    x, z, y, c = (p[k][ok] for k in ('x', 'z', 'y', 'c'))
    ground = float(np.percentile(y[c == 2], 40)) if (c == 2).sum() > 15 else float(np.percentile(y, 3))
    here = shapely.contains_xy(near, x, z)
    if here.sum() < 8:
        return None
    key = np.floor(x[here] / 0.3).astype(int) * 100000 + np.floor(z[here] / 0.3).astype(int)
    roofed = floor = 0
    heights = []
    squares = np.unique(key)
    for k in squares:
        m = key == k
        top = y[here][m].max() - ground
        built = ((c[here][m] == 6) & (y[here][m] > ground + 1.9)).any()
        roofed += built
        floor += (y[here][m] < ground + 0.6).any() and not built
        if built:
            heights.append(top)
    return {'area': round(near.area, 1), 'roofed': round(roofed / len(squares), 2), 'open': round(floor / len(squares), 2), 'height': round(float(np.median(heights)), 1) if heights else None}


def pairs(every):
    """Every two buildings that stand less than GAP apart, with the gap and how far it runs."""
    shapes = [C.shape(b) for b in every]
    tree = shapely.STRtree(shapes)
    out = []
    for k, s in enumerate(shapes):
        for j in tree.query(s.buffer(GAP)):
            if j > k:
                gap = s.distance(shapes[j])
                if gap < GAP:
                    run = s.exterior.intersection(shapes[j].buffer(gap + 0.6)).length if s.geom_type == 'Polygon' else 0
                    out.append((k, int(j), round(gap, 2), round(run, 1)))
    return shapes, out


# ---------------------------------------------------------------- believable defaults

# Wall colours that belong to each kind of house on the island, most usual first. They are used only
# where nothing shows the real wall, and every one is written down as a default.
PALETTES = {
    'mediterranean-1920s': ('#ece2cc', '#f1ebdd', '#e6d3b0', '#ecd9bd', '#e8cdb0', '#f3f0e8', '#e2c79c', '#e9c9b4', '#dccbac', '#e4dcc8', '#e8d6a6', '#d9b795'),
    'prewar': ('#f1ede2', '#ebe3d0', '#e3dcc9', '#d9dccf', '#f3f1ea', '#e6dcc0', '#d3d9d6', '#e9d9bb', '#c9d1c4', '#dfd2bb'),
    'ranch-1950s': ('#efebe0', '#e6dfce', '#dcd3bf', '#e9e0c6', '#d5d8d0', '#f2f0ea', '#cfd4c4', '#e2d2b4', '#c8d0d2', '#d8c9b0', '#e8e4da', '#bfc7bb', '#e5cfb6'),
    'midcentury': ('#e4dccb', '#d8ccb6', '#ece7dc', '#cfc3ad', '#d9d6cc', '#c8c5ba', '#e0d2b8', '#ddd9d0', '#c2b49c'),
    'contemporary-1980s': ('#e6dac6', '#dccdb6', '#ecdfcd', '#e3cdb6', '#d6c8b2', '#e9e3d6', '#dbc3aa', '#cfc4b2', '#e6d5c3', '#d3cabb'),
    'contemporary-2000s': ('#dccaa8', '#e5d8bd', '#d2bd98', '#e9dfca', '#d8c6a6', '#c9b591', '#e2d0b0', '#ece6d8', '#d6c9b4', '#cbb89c'),
    'modern-2010s': ('#f3f2ee', '#efeee9', '#f5f4f1', '#e8e7e2', '#ecebe6', '#dddcd6', '#f1efe8', '#d2d1cb', '#e4e0d6', '#c7c6c1'),
    'commercial': ('#e9e4d8', '#ded6c5', '#efece4', '#d3cab8', '#dcdad3', '#c9bfac'),
    'institutional': ('#e6e0d2', '#dcd3c0', '#ebe8df', '#d2c8b5', '#d8d6ce'),
}
BRICK = {'early': ('#9a5a47', '#a3654f', '#8c4f3f', '#a87058'), 'late': ('#a9795f', '#b58a6c', '#9c6550', '#c0a184', '#a87f66', '#b7947a')}
SIDING = ('#eef0ee', '#e3e6e4', '#d5dbdd', '#c9d3d6', '#dfe0d5', '#ece6d4', '#c2cac4', '#d9d3c5', '#b9c4cb')
STONE = ('#d3c8b4', '#cbbfa9', '#d9d0c0')
CONCRETE = ('#d5d1c7', '#cbc7bd', '#dcd8cf')
TRIMS = {
    'mediterranean-1920s': ('#f3efe4', '#5b4334', '#f6f4ee', '#6a4f3c', '#e9e2d2', '#3f5148'),
    'prewar': ('#f6f5f0', '#f3f0e6', '#5a6a5e', '#f7f6f2', '#7a5f4b'),
    'ranch-1950s': ('#f7f6f2', '#f2efe6', '#e9e5da', '#8b7f70', '#f5f5f3', '#6f7a78'),
    'midcentury': ('#f3f1ea', '#6a5848', '#e7e2d6', '#4f463d', '#f6f5f1'),
    'contemporary-1980s': ('#f6f4ee', '#efe9dd', '#f8f7f3', '#e2d8c6'),
    'contemporary-2000s': ('#f1eadb', '#f7f4ec', '#5c4a3b', '#e6dcc8', '#f5f2ea'),
    'modern-2010s': ('#2e2f31', '#f7f7f5', '#3a3633', '#26282a', '#4a4845', '#f4f4f1'),
    'commercial': ('#f3f1eb', '#3b342e', '#dcd7cc', '#55504a'),
    'institutional': ('#f2efe7', '#4a453f', '#dcd6c9'),
}
# Roof colours for a covering no photograph shows: what that covering looks like elsewhere here.
ROOFS = {
    'barrel-tile': ('#a9704f', '#b07d5e', '#9a6a50', '#b58a6a'),
    'flat-tile': ('#75706a', '#857a6c', '#6a6863', '#8d8478'),
    'shingle': ('#6f6b64', '#5f5d5a', '#7a7268', '#686b69', '#7c746a'),
    'metal-seam': ('#c9cbc9', '#b7bab8', '#dfe0dc', '#a4a8a7'),
    'membrane': ('#e6e5e0', '#dcdbd5', '#eceae5'),
    'gravel': ('#b5afa3', '#a8a398', '#bfb9ad'),
    'slate': ('#6c6f72', '#5f6367'),
    'concrete': ('#bab6ac', '#aeaaa0'),
}


def stable(i, salt=''):
    """A number from an id that is the same in every run."""
    return zlib.crc32(f'{salt}{i}'.encode())


def hexed(a):
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in np.clip(a, 0, 255))


def unhex(h):
    return np.array([int(h[k : k + 2], 16) for k in (1, 3, 5)], float)


def to_lab(h):
    return lab(linear(unhex(h)).reshape(1, 3))[0]


def nudged(h, i):
    """A palette colour moved a hair, the same way each time for one building."""
    n = stable(i, 'shade')
    move = np.array([(n % 7) - 3, (n // 7 % 5) - 2, (n // 35 % 5) - 2], float) * (1.1, 0.8, 1.1)
    return hexed(np.clip(unhex(h) + move, 0, 252))


def era_of(built, use, roof, material, storeys):
    if use in ('shop', 'office'):
        return 'commercial'
    if use in ('civic', 'hospital', 'hangar', 'garage'):
        return 'institutional'
    if not built:
        return None
    if built <= 1938:
        return 'mediterranean-1920s' if material in ('stucco', 'block', None) and (built <= 1930 or roof in ('barrel-tile', 'membrane', 'gravel')) else 'prewar'
    for last, name in ((1945, 'prewar'), (1964, 'ranch-1950s'), (1979, 'midcentury'), (1996, 'contemporary-1980s'), (2009, 'contemporary-2000s')):
        if built <= last:
            return name
    return 'modern-2010s'


def wall_choices(i, era, material, roof_hex, roof_material, built):
    """The default wall colours for one building, best first, in an order fixed by its id."""
    if material == 'brick':
        base = BRICK['early' if (built or 1960) < 1946 else 'late']
    elif material == 'siding':
        base = SIDING
    elif material == 'stone':
        base = STONE
    elif material in ('concrete', 'metal', 'glass'):
        base = CONCRETE
    else:
        base = PALETTES[era]
    light = to_lab(roof_hex) if roof_hex else (60, 0, 0)
    warm = light[1] > 8 and light[2] > 8

    def fits(h, rank):
        c = to_lab(h)
        score = rank * 0.55
        # A red or brown tile roof sits over warm walls, a grey or white one over paler, cooler ones.
        score += (max(0, 5 - c[2]) if warm else max(0, c[2] - 9) * 0.35) * 0.5
        if era == 'modern-2010s' and light[0] > 80:
            score += max(0, 93 - c[0]) * 0.8
        return score + (stable(i, h) % 1000) / 1000 * 3.2

    return sorted(base, key=lambda h: fits(h, base.index(h)))


# ---------------------------------------------------------------- putting it together

COUNTY, LIDAR, AIR, FED, NONE = 'county-record-2026', 'usgs-lidar-2025', 'county-aerial-2023', 'naip-2023', 'default'
DATES = {COUNTY: '2026-12', LIDAR: '2025-01', AIR: '2023-01', FED: '2023-01-11', NONE: '2026-12', 'village-survey': '2026-07', 'owner-2026-12': '2026-12', 'osm': '2026-12'}
SURE = {'m': 'measured', 'e': 'estimated', 'i': 'interpreted'}


def field(value, source, how, **more):
    return {'value': value, 'source': source, 'date': DATES[source], 'confidence': SURE[how], **{k: v for k, v in more.items() if v is not None}}


USES = (
    ('SINGLE FAMILY', 'house'), ('DUPLEX', 'duplex'), ('TOWNHOUSE', 'townhouse'), ('CONDO', 'condo'), ('APARTMENT', 'apartments'), ('MULTI', 'apartments'), ('MFR', 'apartments'),
    ('RETAIL', 'shop'), ('STORE', 'shop'), ('RESTAURANT', 'shop'), ('REST FAST', 'shop'), ('SUPERMARKET', 'shop'), ('AUTO SERVICE', 'shop'), ('SERVICE STATION', 'shop'),
    ('MEDICAL OFFICE', 'office'), ('OFFICE', 'office'), ('BANK', 'office'), ('HOSPITAL', 'hospital'), ('PARKING GARAGE', 'garage'), ('HANGAR', 'hangar'), ('AIRCRAFT', 'hangar'),
    ('SCHOOL', 'civic'), ('DAY CARE', 'civic'), ('CLUBHOUSE', 'civic'), ('CLB', 'civic'), ('CHURCH', 'civic'), ('ASSISTED', 'civic'), ('DORMITORY', 'civic'), ('MUNICIPAL', 'civic'), ('MUNICPAL', 'civic'), ('NON-PROFIT', 'civic'), ('LIBRARY', 'civic'), ('FIRE', 'civic'),
)
WALLS = (('STUCCO', 'stucco'), ('BRICK', 'brick'), ('CONCRETE BLOCK', 'block'), ('SIDING', 'siding'), ('STONE', 'stone'), ('PRECAST', 'concrete'), ('REINFORCED CONCRETE', 'concrete'), ('GLASS', 'glass'), ('METAL', 'metal'), ('CORRUG', 'metal'))
COVERS = (('Tile', 'tile'), ('Shingle', 'shingle'), ('Asbestos', 'shingle'), ('Metal', 'metal-seam'), ('Rubber', 'membrane'), ('Blt.Up', 'gravel'), ('Rolled', 'membrane'), ('Slate', 'slate'))
FORMS = {'Gable Or Hip': 'hip', 'Flat': 'flat', 'Mansard': 'mansard', 'Truss (Wood/Metal)': 'gable', 'Sawtooth': 'sawtooth'}


def matched(table, text, plain=True):
    return next((v for k, v in table if (k in text.upper() if plain else k in text)), None)


def use_of(j):
    card, lot = j.get('card'), j.get('lot') or {}
    if j['role'] == 'outbuilding':
        return None
    return matched(USES, card['type']) if card else matched(USES, lot.get('use') or '')


def cars(area):
    return 1 if area < 32 else 2 if area < 62 else 3 if area < 90 else 4


def blend(readings):
    """One colour from several readings, the later County photograph first."""
    main = readings[0]
    points = [(lab(np.array([c]))[0], w) for c, w in readings]
    kept = [(p, w) for p, w in points if np.hypot(*(p - points[0][0])[1:]) < 9 and abs(p[0] - points[0][0][0]) < 11]
    centre = sum(p * w for p, w in kept) / sum(w for _, w in kept)
    back = cv2.cvtColor(np.float32([[centre]]), cv2.COLOR_LAB2LRGB)[0, 0]
    return np.clip(back, 0.004, 0.95) if len(kept) > 1 else np.array(main[0])


# The grey of weathered roofing, the three channels weighing one in brightness.
PLAIN = np.array([1.02, 1.0, 0.95]) / float(np.array([1.02, 1.0, 0.95]) @ WEIGH)


def own_hue(a, dim):
    """A reading without the blue that is the sky's and not the roof's. A pale metal or membrane
    throws the sky back, and what was read in shade, or off a last scrap of sun (`dim`), is lit by
    little else. There a blue reading is taken for a plain grey of the same brightness."""
    a = np.array(a, float)
    bright = float(a @ WEIGH)
    if a[2] <= a[0]:
        return a
    part = 1 if dim else 0.7 * min(1, max(0, (bright - 0.3) / 0.25))
    return (1 - part) * a + part * bright * PLAIN


def true(a):
    """A reflectance no paint or membrane passes: aged white roofs return about four fifths."""
    a = np.array(a, float)
    return a * min(1, 0.80 / a.max())


def roof_colours(readings):
    """The colours of the pitched and the flat part from every photograph that shows them in the
    sun, with how many square metres were read."""
    out = {}
    best_fit = max((r['score'] for r in readings.values() if r), default=0)
    for part in ('pitched', 'flat'):
        rows = []
        for which, weight in (('2023', 1.0), ('2022', 0.7), ('fed', 0.3)):
            r = (readings.get(which) or {}).get('parts', {}).get(part) or {}
            # A photograph the roof fits far worse than another shows the roof before it, or is badly placed.
            if r.get('colour') and (readings[which]['score'] > 0.2 or readings[which]['score'] > 0.45 * best_fit):
                # A few square metres that are dark and blue are most likely the last of a shadow.
                last = r['read'] < 15 and r['colour'][2] > 1.2 * r['colour'][0] and r['colour'][1] < 0.2
                doubt = 0.15 if r.get('shade') else 0.3 if last else 1
                rows.append((own_hue(r['colour'], r.get('shade') or last), weight * min(1, (r['read'] + 0.5) / 14) * doubt * (1 - 0.7 * r.get('blown', 0)), r, which))
        if rows:
            rows.sort(key=lambda q: -q[1])
            best = rows[0]
            out[part] = {'colour': true(blend([(q[0], q[1]) for q in rows])), 'read': best[2]['read'], 'shade': bool(best[2].get('shade')), 'which': best[3], 'tones': [true(own_hue(t[1], best[2].get('shade'))) for t in best[2].get('tones') or []], 'shares': [t[0] for t in best[2].get('tones') or []], 'area': best[2]['area'], 'photos': len(rows)}
    return out


# Pairs settled by looking, where the numbers alone would say otherwise: True for a shared wall.
SEEN_PAIRS = {('city-374119', 'lid-+129+055'): False, ('city-388606', 'lid-+129+055'): False}


def decide(a, b, gap, run, ja, jb, seen):
    """Whether two buildings that stand close share a wall, and why. A record of the pair is the
    lot line, the years, the kind of building and what the lidar saw in the gap."""
    key = tuple(sorted((a, b)))
    ca, cb = (ja or {}).get('card') or {}, (jb or {}).get('card') or {}
    same_lot = bool(ja and jb and ja['pin'] == jb['pin'])
    row = 'TOWNHOUSE' in ca.get('type', '') and 'TOWNHOUSE' in cb.get('type', '') or 'CONDO' in ca.get('type', '') and 'CONDO' in cb.get('type', '')
    same_year = bool(ca.get('built') and cb.get('built')) and abs(ca['built'] - cb['built']) <= 1
    houses = not same_lot and 'house' in ((use_of(j) if j and j['role'] != 'outbuilding' else 'house') for j in (ja, jb))
    said = f"gap {gap} m over {run} m, {'same lot' if same_lot else 'a lot line between'}, built {ca.get('built') or 'unknown'} and {cb.get('built') or 'unknown'}"
    if seen:
        said += f", roof over {round(seen['roofed'] * 100)}% of the gap and open ground in {round(seen['open'] * 100)}%"
    if key in SEEN_PAIRS:
        return SEEN_PAIRS[key], said + ', settled by eye on the aerial'
    if houses:
        return False, said + ', a house on its own lot'
    if gap < 0.15 and run > 1.5:
        return True, said + ', the outlines touch'
    if not seen:
        return bool(row and same_year and gap < 2.3), said + ', nothing read in the gap'
    if row and same_year and not same_lot:
        return seen['roofed'] >= 0.35 or seen['open'] < 0.3, said
    # Two roofs' own eaves can cover 1.8 m between them, so a wide gap must be covered whole.
    covered = seen['roofed'] >= 0.62 and seen['open'] <= 0.2 if gap < 1.5 else seen['roofed'] > 0.85 and seen['open'] <= 0.05
    return covered and run > (1.5 if seen['roofed'] > 0.9 else 2.5), said


def rows(every, joined, by_hand):
    """Groups of buildings under GAP apart: for each its pairs and its attached rows."""
    import networkx

    shapes, close = pairs(every)
    ids = [b['id'] for b in every]
    survey = {}
    for b in every:
        for w in b['record'].get('walls') or []:
            survey[tuple(sorted((b['id'], w['with'])))] = w['status']
    near, joint, listed = networkx.Graph(), networkx.Graph(), []
    index = {i: k for k, i in enumerate(ids)}
    known = {(ids[a], ids[b]) for a, b, _, _ in close}
    for (a, b), status in survey.items():
        if status == 'touching' and (a, b) not in known and (b, a) not in known:
            k, j = index[a], index[b]
            close.append((k, j, round(shapes[k].distance(shapes[j]), 2), 0.0))
    for k, j, gap, run in close:
        a, b = ids[k], ids[j]
        seen = between(shapes[k], shapes[j], gap)
        status = survey.get(tuple(sorted((a, b))))
        hand = [by_hand.get(i, {}).get('attached', {}).get('value') or [] for i in (a, b)]
        if status:
            same, why = status == 'touching', f'gap {gap} m, {status} in the street survey of the Village'
        elif b in hand[0] or a in hand[1]:
            same, why = True, f'gap {gap} m, one row of 1997: owner, December 2026'
        else:
            same, why = decide(a, b, gap, run, joined.get(a), joined.get(b), seen)
        near.add_edge(a, b)
        if same:
            joint.add_edge(a, b)
        listed.append({'pair': [a, b], 'attached': bool(same), 'why': why, 'survey': bool(status), 'gap': gap})
    groups = sorted((sorted(g) for g in networkx.connected_components(near)), key=lambda g: (-len(g), g[0]))
    return groups, [sorted(g) for g in networkx.connected_components(joint)], {i: sorted(joint[i]) for i in joint}, listed


# ---------------------------------------------------------------- one building's fields

HAND = C.DATA / 'looks-by-hand-2026.json'
VILLAGE_SURVEY = Path('research/datasets/streetscape/village-colours-materials-2026.csv')
TILE_WORDS = {'tile': 'tile', 'shingle': 'asphalt shingle', 'metal-seam': 'metal', 'membrane': 'a rubber or rolled roof', 'gravel': 'built-up tar and gravel', 'slate': 'slate'}


def standing(record):
    """The storeys the lidar allows: from the height of the walls and of the whole roof."""
    h = record['height']
    eave, top = h.get('eave') or h['value'], h.get('top') or h['value']
    return max(1, round(eave / 3.2)), max(1, round((max(h['value'], eave) + 0.2) / 3.2)), top


def storeys_field(b, j):
    low, high, top = standing(b['record'])
    card = (j or {}).get('card')
    if not card or j['role'] not in ('main', 'block'):
        return field(low, LIDAR, 'e')
    said = storeys_of(card)
    if said == 1 and high >= 2 and b['record']['height'].get('eave', 0) > 4.7:
        return field(low if low > 1 else 2, LIDAR, 'e', note='the County has 1; the walls stand two storeys high')
    if said >= 2 and top < 5.2:
        return field(1, LIDAR, 'e', note=f'the County has {said}; the roof is too low for it')
    if said >= 3 and high < said - 1:
        return field(high, LIDAR, 'e', note=f'the County has {said}; the lidar is lower')
    if said >= 2 and high > said + 1:
        return field(high, LIDAR, 'e', note=f'the County has {said}; the lidar is higher')
    return field(said, COUNTY, 'm')


def additions(j, b):
    """Garage, carport, porch, balconies, canopies and chimneys, from the parts of the County's
    record that are this building's own, with their areas in square metres."""
    out = {}
    card = j['card']
    share = 1 / max(1, j.get('blocks', 1))
    inside, apart = parts(card, 'FGR', 'UGR'), parts(card, 'FDG', 'UDG')
    extras = [x for x in (j['lot'] or {}).get('extras', []) if j['rank'] == 0]
    sheds = [x for x in extras if x['what'].startswith('GARAGE')]
    if inside:
        out['garage'] = field({'cars': cars(sum(inside) * share), 'attached': True}, COUNTY, 'm', area=round(sum(inside) * share, 1))
    elif apart or sheds:
        area = sum(apart) or 36.0
        out['garage'] = field({'cars': cars(area), 'attached': False}, COUNTY, 'm' if apart else 'e', area=round(area, 1) if apart else None)
    cover = parts(card, 'FCP', 'UCP', 'FDC', 'UDC')
    if cover or any(x['what'] == 'CARPORT' for x in extras):
        out['carport'] = field(True, COUNTY, 'm', area=round(sum(cover) * share, 1) if cover else None)
    kinds = {'open': parts(card, 'FOP', 'UOP'), 'screened': parts(card, 'FSP', 'USP'), 'enclosed': parts(card, 'FEP', 'UEP')}
    if any(kinds.values()):
        out['porch'] = field(True, COUNTY, 'm', parts={k: sorted(v, reverse=True) for k, v in kinds.items() if v})
    balconies = parts(card, 'BAL')
    if balconies:
        out['balconies'] = field(True, COUNTY, 'm', parts=sorted(balconies, reverse=True))
    canopies = parts(card, 'CAN')
    if canopies:
        out['awnings'] = field(True, COUNTY, 'm', parts=sorted(canopies, reverse=True))
    fires = sum(int(float(x.get('units') or 1)) for x in extras if x['what'] == 'FIREPLACE')
    if fires:
        out['chimneys'] = field(min(fires, 4), COUNTY, 'e', note='fireplaces in the record; one may have no chimney')
    return out


def survey():
    """The Village fronts as the research's street survey has them: wall, trim, awning, material."""
    import csv

    words = (('brick', 'brick'), ('siding', 'siding'), ('stone', 'stone'), ('ribbed', 'metal'), ('stucco', 'stucco'))
    out = {}
    for r in csv.DictReader(VILLAGE_SURVEY.open()):
        first_hex = {k: (re.findall(r'#[0-9A-Fa-f]{6}', r[k] or '') or [None])[0] for k in ('facade', 'trim', 'awning')}
        out[r['building_ref']] = {**{k: v.lower() if v else None for k, v in first_hex.items()}, 'says': r['facade'], 'material': next((m for w, m in words if w in r['facade']), None), 'image': r['image_date']}
    return out


def flat_cover(j, colour, area, use):
    """The covering of a flat roof. The picture tells white from grey; the County tells the rest."""
    said = cover_of(j)
    bright = to_lab(hexed(screen(colour)))[0] if colour is not None else None
    if use == 'garage':
        return 'concrete', NONE, 'e', None
    if said in ('membrane', 'gravel'):
        if said == 'gravel' and bright is not None and bright > 86:
            return 'membrane', AIR, 'e', 'the County has built-up tar and gravel; the photograph shows a white membrane'
        return said, COUNTY, 'm', None
    if bright is None:
        return 'membrane', NONE, 'e', None
    return ('membrane', AIR, 'e', None) if bright > 74 or area < 40 else ('gravel', AIR, 'e', None)


def mottles(tone, own):
    """Whether a second tone is worth showing on a roof, and is the covering's own: near its hue, and
    not the darker, bluer look of a roof in half shade."""
    apart = tone - own
    return 5 < np.linalg.norm(apart) < 24 and np.hypot(*apart[1:]) < 7 + 0.35 * np.hypot(*own[1:]) and not (apart[0] < 0 and apart[2] < -3)


def roof_fields(b, j, colours, decided, use, tiles):
    """Colour and covering of the roof, the larger part first, a flat part apart from a pitched one."""
    i, out = b['id'], {}
    form = b['record']['roof']['type']
    pitched, flat = colours.get('pitched'), colours.get('flat')
    areas = tiles['areas']
    whole = max(areas['pitched'] + areas['flat'], 1)
    share = areas['pitched'] / whole if areas['pitched'] + areas['flat'] > 4 else (0.0 if form in ('flat', 'parapet') else 1.0)
    first_part, other = ('pitched', 'flat') if share >= 0.35 else ('flat', 'pitched')
    kinds = {}
    if decided and (share >= 0.08):
        d, said, note = decided, decided['county'], None
        if d['by_eye']:
            kind, source, how = d['by_eye'], AIR, 'm'
        elif not d['seen']:
            kind = {'tile': tiles['guess']}.get(said, said if said in ('shingle', 'metal-seam', 'slate') else None)
            source, how = (COUNTY, 'e' if said == 'tile' else 'm') if kind else (NONE, 'e')
            kind = kind or 'shingle'
            note = 'the County says tile, not which' if said == 'tile' else None
        else:
            kind = d['kind']
            same = said and (kind == said or said == 'tile' and kind in TILES)
            source, how = (COUNTY, 'm') if same and kind not in TILES else (AIR, 'm' if same and d['sure'] > 0.8 or d['sure'] > 0.93 else 'e')
        if said and kind != said and not (said == 'tile' and kind in TILES) and d['seen'] and said in ('tile', 'shingle', 'metal-seam', 'slate') and share >= 0.35:
            note = f'the County has {TILE_WORDS[said]}; the photograph shows otherwise'
            how = 'm' if d['by_eye'] else 'e'
        kinds['pitched'] = (kind, source, how, note)
    if share < 0.92:
        kinds['flat'] = flat_cover(j, flat['colour'] if flat else None, areas['flat'], use)
    main = kinds.get(first_part) or kinds.get(other)
    if main:
        out['roofMaterial'] = field(main[0], main[1], main[2], note=main[3])
    second_share = 1 - share if first_part == 'pitched' else share
    second_area = areas[other]
    if other in kinds and first_part in kinds and second_share >= 0.1 and second_area > 6:
        out['roof2Material'] = field(kinds[other][0], kinds[other][1], kinds[other][2], note=kinds[other][3])

    def colour(part, kind):
        c = colours.get(part)
        if c is None or tiles['replaced']:
            why = tiles['replaced'] or 'no photograph shows this roof'
            return field(ROOFS[kind][stable(i, part) % len(ROOFS[kind])], NONE, 'e', note=why)
        sure = 'm' if not c['shade'] and c['read'] >= 6 and tiles['score'] > 0.22 else 'e'
        return field(hexed(screen(c['colour'])), FED if c['which'] == 'fed' else AIR, sure, note='read in the shade' if c['shade'] else None)

    if main:
        out['roof'] = colour(first_part if first_part in kinds else other, main[0])
    if 'roof2Material' in out:
        two = colour(other, kinds[other][0])
        if two['source'] != NONE and np.linalg.norm(to_lab(two['value']) - to_lab(out['roof']['value'])) > 5:
            out['roof2'] = two
            out['roof2On'] = field(other, LIDAR, 'm')
        else:
            out.pop('roof2Material')
    c = colours.get(first_part)
    if c and not c['shade'] and not tiles['replaced'] and out['roof']['source'] != NONE:
        tones_ = [hexed(screen(t)) for t, n in zip(c['tones'], c['shares']) if n >= 0.12 and mottles(lab(np.array([t]))[0], to_lab(out['roof']['value']))]
        if tones_:
            out['roofSpread'] = field(tones_[:3], out['roof']['source'], 'e')
    return out


# ---------------------------------------------------------------- pictures, to check by eye


def turned_face(d, usable, how, side=78):
    """The clearest face that lies this way to the sun, its fall down the page."""
    best = None
    for here, fall in faces(d, usable):
        if lies(fall, d) == how:
            good = cv2.blur((here & ~d['dark']).astype(np.float32) + 0.3 * here, (25, 25))
            k = np.unravel_index(np.argmax(good), good.shape)
            if best is None or good[k] > best[0]:
                best = (good[k], k, fall)
    if best is None:
        return None
    _, k, fall = best
    c, s = math.cos(fall - math.pi / 2), math.sin(fall - math.pi / 2)
    at = np.float32([[c, -s, k[1] * UP - c * side / 2 + s * side / 2], [s, c, k[0] * UP - s * side / 2 - c * side / 2]])
    face = cv2.warpAffine(d['image'], at, (side, side), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP).astype(np.float32)
    # Stretched, so that a texture shows on a black roof and a white one alike.
    lo, hi = np.percentile(grey(face), 2), np.percentile(grey(face), 98)
    return np.clip((face - (lo + hi) / 2) * min(140 / max(hi - lo, 20), 2.6) + 128, 0, 255).astype(np.uint8)


def sheet(name, ids, which='2023', labels=None, across=6):
    """Roofs side by side, to judge by eye: the whole of each, and close views of a face that
    falls away from the sun and one it shines across, both laid so that the roof falls down the
    page. Ribs then stand upright and courses lie flat. Stays in .local."""
    from PIL import Image, ImageDraw

    wide, tall = 408, 172
    page = Image.new('RGB', (across * wide, math.ceil(len(ids) / across) * tall), (30, 30, 30))
    pen = ImageDraw.Draw(page)
    for n, i in enumerate(ids):
        d = cut_roof(i, which)
        x, y = n % across * wide, n // across * tall
        pen.text((x + 3, y + 1), f"{n + 1}  {i.split('-', 1)[1]}  {(labels or {}).get(i, '')}", fill=(255, 235, 120))
        if d is None:
            continue
        roof = d['roof']
        zz, xx = np.nonzero(roof)
        z0, z1, x0, x1 = (max(0, v) for v in (zz.min() - 4, zz.max() + 5, xx.min() - 4, xx.max() + 5))
        whole = Image.fromarray(d['image'][z0 * UP : z1 * UP, x0 * UP : x1 * UP])
        whole.thumbnail((132, 156), Image.LANCZOS)
        page.paste(whole, (x + 2, y + 14))
        usable = roof & ~d['over'] & (np.nan_to_num(d['rough'], nan=9) < 0.25)
        for k, how in enumerate(('away', 'across')):
            face = turned_face(d, usable, how)
            if face is not None:
                page.paste(Image.fromarray(face).resize((133, 133), Image.LANCZOS), (x + 136 + k * 135, y + 14))
    out = WORK / 'check' / f'{name}.jpg'
    out.parent.mkdir(parents=True, exist_ok=True)
    page.save(out, quality=94)
    print(out, page.size)

# ---------------------------------------------------------------- the file

# Buildings whose panels were seen by eye on enlarged views, and walls read off the federal
# photograph where the sample was seen to lie on the wall.
# Roofs on which the eye found solar panels, among the 260 where dark oblongs were found.
PANELS_SEEN = (
    '9125 16069 17283 26202 27665 31566 40869 42805 65101 95885 120704 128793 159257 163257 186421 225419 234590 '
    '235497 253794 358466 377189 398372 440510 440713 695319 695371 695374 695386 695406 695433 695474 695480 '
    '695493 695544 695556 726619 771859 771892 771893 771912 771937 771939 771941 772046 '
)
WALLS_SEEN = ''''''


def named(listed):
    return {n if '-' in n else f'city-{n}' for n in listed.split()}


def roof_areas(readings, record):
    """How many square metres of the roof are pitched and how many flat, from the lidar."""
    r = readings['2023'] or readings['2022'] or readings['fed']
    if r:
        return {k: r['parts'][k]['area'] for k in ('pitched', 'flat')}
    pitched = (record['roof'].get('pitched') or 0) if record['roof']['type'] not in ('flat', 'parapet') else 0
    return {'pitched': 100 * pitched, 'flat': 100 * (1 - pitched)}


def about(b, j, front_found, colours, decided, readings, sources_of_wall):
    """Every field of one building except the wall's default colour, which waits for its neighbours."""
    i, out = b['id'], {}
    card = (j or {}).get('card') if (j or {}).get('role') in ('main', 'block') else None
    use = use_of(j) if j else None
    area = C.shape(b).area
    if j and j['role'] == 'outbuilding' or not card and area < 60:
        out['use'] = field('outbuilding', COUNTY if j and j['role'] == 'outbuilding' else NONE, 'i' if j and j['role'] == 'outbuilding' else 'e')
    elif use:
        out['use'] = field(use, COUNTY, 'm')
    else:
        out['use'] = field('house' if 'RESIDENTIAL' in (((j or {}).get('lot') or {}).get('use') or '') else 'other', NONE, 'e')
    use = out['use']['value']
    if card and card.get('built'):
        out['built'] = field(card['built'], COUNTY, 'm')
    out['storeys'] = storeys_field(b, j)
    form = b['record']['roof']['type']
    listed = next((FORMS.get(v) for v in made(card, 'Roof Structure') if v in FORMS), None) if card else None
    if form != 'unknown':
        out['roofForm'] = field(form, LIDAR, {'high': 'm', 'medium': 'e'}.get(b['record']['roof']['confidence'], 'i'))
    elif listed:
        out['roofForm'] = field(listed, COUNTY, 'e')
    changed = replaced(readings, (out.get('built') or {}).get('value'))
    tiles = {'areas': roof_areas(readings, b['record']), 'replaced': changed, 'score': max(r['score'] for r in readings.values() if r) if any(readings.values()) else 0, 'guess': 'barrel-tile' if (card or {}).get('built', 0) and card['built'] < 2005 else 'flat-tile'}
    if changed and decided:
        decided = {**decided, 'seen': False, 'by_eye': None}
    out.update(roof_fields(b, j, colours, decided, use, tiles))
    if card:
        kinds = [k for k in (matched(WALLS, v) for v in made(card, 'Exterior Wall')) if k]
        if kinds:
            out['wallMaterial'] = field(kinds[0], COUNTY, 'm')
            other = next((k for k in kinds[1:] if k != kinds[0]), None)
            if other:
                out['wallMaterial2'] = field(other, COUNTY, 'm')
        out.update(additions(j, b))
    if front_found and use != 'outbuilding':
        out['front'] = field(front_found[0], COUNTY if front_found[1] == 'address' else 'osm', 'e' if front_found[2] or front_found[1] != 'address' else 'm', note='on a corner: the side of the street it is addressed to' if front_found[2] and front_found[1] == 'address' else 'the nearest street' if front_found[1] != 'address' else None)
    if changed:
        out['newer'] = field(True, COUNTY if 'built' in out and out['built']['value'] >= 2023 else LIDAR, 'e', note=changed)
    return out


def replaced(readings, built):
    """Why no photograph can show today's roof, or None. A building of 2025 or later stands where the
    lidar and the photographs have the one before it. One of 2023 or 2024 is judged by whether the
    roof fits the later photograph, and an older one only where it fits neither in plain view."""
    fits = [r['score'] for r in (readings['2023'], readings['2022']) if r]
    if built and built >= 2025:
        return 'built since the lidar and the photographs'
    if built and built >= 2023:
        return 'newer than the photographs of 2023' if not readings['2023'] or readings['2023']['score'] < 0.24 else None
    clear = all(r and r['clear'] > 0.6 * r['area'] and r['clear'] > 30 for r in (readings['2023'], readings['2022']))
    return 'newer than the photographs of 2023' if clear and max(fits) < 0.085 else None


def build():
    """Join everything and write looks-2026.json and the list of close pairs."""
    every = C.buildings()
    by_id = {b['id']: b for b in every}
    outlines, found = lots(), records()
    joined = join(every, outlines, found)
    for i, j in joined.items():
        if j['role'] in ('main', 'block') and j['card']:
            j['blocks'] = sum(1 for o in joined.values() if o['pin'] == j['pin'] and o['card'] is j['card'] and o['role'] in ('main', 'block'))
    readings = {which: json.loads((WORK / f'tones-{which}.json').read_text()) for which in GAIN}
    each = {i: {which: readings[which].get(i) for which in GAIN} for i in by_id}
    colours = {i: roof_colours(each[i]) for i in by_id}
    print('roofs read', len(colours), flush=True)
    decided = learnt(readings, joined)
    eye = seen_by_eye()
    for i in decided:
        decided[i]['by_eye'] = eye.get(i)
    hand = json.loads(HAND.read_text())['buildings'] if HAND.exists() else {}
    names = json.loads((WORK / 'streets.json').read_text())
    ways = roads()
    tree = shapely.STRtree([w['line'] for w in ways])
    fronts = {i: front(C.shape(b), outlines.get((joined.get(i) or {}).get('pin')), names.get((joined.get(i) or {}).get('pin'), ''), ways, tree) for i, b in by_id.items()}
    out = {i: about(b, joined.get(i), fronts[i], colours[i], decided.get(i), each[i], None) for i, b in by_id.items()}
    eras(every, out, joined)
    print('fields joined', flush=True)
    groups, attached, beside, listed = rows(every, joined, hand)
    for row in attached:
        for i in row:
            sources = [p for p in listed if p['attached'] and i in p['pair']]
            owner, village = any('owner' in p['why'] for p in sources), any(p['survey'] for p in sources)
            source = 'owner-2026-12' if owner else 'village-survey' if village else LIDAR
            out[i]['attached'] = field(beside[i], source, 'm' if owner else 'i')
            out[i]['group'] = field(f'row-{row[0]}', source, 'm' if owner else 'i')
    for i in named(PANELS_SEEN):
        found_ = [f for f in panels(i) if f[0] > 3]
        out[i]['solar'] = field(True, AIR, 'm', panels=[[[round(float(v), 7) for v in q] for q in C.lonlat(ring)] for _, ring in found_] or None)
    paint(every, out, joined, attached)
    for i, fields_ in hand.items():
        if i in out:
            out[i].update({k: v for k, v in fields_.items() if k in FIELDS})
            agree(out[i], fields_)
    save(out, hand)
    pairs_note(groups, attached, listed, joined, out)


def agree(row, hand):
    """Take out what was measured and does not go with a roof colour given by hand."""
    if 'roof' not in hand:
        return
    own = to_lab(row['roof']['value'])
    if 'roofSpread' in row:
        kept = [t for t in row['roofSpread']['value'] if mottles(to_lab(t), own)]
        row['roofSpread'] = {**row['roofSpread'], 'value': kept}
        if not kept:
            row.pop('roofSpread')
    if 'roof2' in row and 'roof2' not in hand and np.linalg.norm(to_lab(row['roof2']['value']) - own) < 8:
        for k in ('roof2', 'roof2Material', 'roof2On'):
            row.pop(k, None)


def eras(every, out, joined):
    """The age a building looks: from its year and material, and for one with no year from the
    building it stands behind or the houses round it."""
    centre = {b['id']: b['ring'].mean(axis=0) for b in every}
    dated = []
    for b in every:
        o = out[b['id']]
        era = era_of((o.get('built') or {}).get('value'), o['use']['value'], (o.get('roofMaterial') or {}).get('value'), (o.get('wallMaterial') or {}).get('value'), o['storeys']['value'])
        if era:
            o['era'] = field(era, COUNTY, 'i')
            if o['use']['value'] in ('house', 'duplex', 'townhouse', 'condo', 'apartments'):
                dated.append(b['id'])
    places = np.array([centre[i] for i in dated])
    mains = {j['pin']: i for i, j in joined.items() if j['role'] == 'main' and j['rank'] == 0}
    for b in every:
        o = out[b['id']]
        if 'era' in o:
            continue
        main = mains.get((joined.get(b['id']) or {}).get('pin'))
        if main and main != b['id'] and 'era' in out[main]:
            o['era'] = field(out[main]['era']['value'], NONE, 'e', note='as the main building on its lot')
        elif 'newer' in o:
            o['era'] = field('modern-2010s', NONE, 'e', note=o['newer']['note'])
        else:
            near = np.argsort(np.hypot(*(places - centre[b['id']]).T))[:9]
            o['era'] = field(Counter(out[dated[k]]['era']['value'] for k in near).most_common(1)[0][0], NONE, 'e', note='as most houses round it')


def paint(every, out, joined, attached):
    """Wall and trim colours: what a source has first, then a default that suits the era, the
    material and the roof, never the same as a neighbour's, one colour for one attached row."""
    village, seen = survey(), named(WALLS_SEEN)
    read_off = json.loads((WORK / 'walls-fed.json').read_text())
    order = sorted(every, key=lambda b: stable(b['id']))
    centre = {b['id']: b['ring'].mean(axis=0) for b in every}
    ids = [b['id'] for b in order]
    tree = shapely.STRtree([shapely.Point(*centre[i]) for i in ids])
    row_of = {i: row for row in attached for i in row}
    mains = {j['pin']: i for i, j in joined.items() if j['role'] == 'main' and j['rank'] == 0}

    def known(i):
        if village.get(i, {}).get('facade'):
            return field(village[i]['facade'], 'village-survey', 'e', note=re.sub(r' ?\(#[0-9A-Fa-f]{6}\)', '', village[i]['says']))
        if i in seen:
            return field(hexed(screen(true(read_off[i]['colour']))), FED, 'e', note='a sunlit wall the photograph shows below the roof edge')
        return None

    done = {i: found for i in ids if (found := known(i))}
    for i in ids:
        if village.get(i, {}).get('trim'):
            out[i]['trim'] = field(village[i]['trim'], 'village-survey', 'e')
        if village.get(i, {}).get('material') and 'wallMaterial' not in out[i]:
            out[i]['wallMaterial'] = field(village[i]['material'], 'village-survey', 'e')

    def choose(i):
        o = out[i]
        kind = (o.get('wallMaterial') or {}).get('value') or 'stucco'
        options = wall_choices(i, o['era']['value'], kind, o.get('roof', {}).get('value'), (o.get('roofMaterial') or {}).get('value'), (o.get('built') or {}).get('value'))
        beside = [to_lab(done[ids[k]]['value']) for k in tree.query(shapely.Point(*centre[i]), predicate='dwithin', distance=60) if ids[k] in done and ids[k] != i and joined.get(ids[k], {}).get('pin') != joined.get(i, {}).get('pin')]
        tried = [nudged(h, f'{i}{n}') for h in options for n in range(3)]
        apart = [min((np.linalg.norm(to_lab(h) - c) for c in beside), default=99) for h in tried]
        for least in (4.5, 3.0, 2.0, 1.2):
            if max(apart) >= least:
                return next(h for h, d in zip(tried, apart) if d >= least)
        return tried[int(np.argmax(apart))]

    for main_first in (True, False):
        for i in ids:
            j = joined.get(i) or {}
            back = j.get('role') in ('outbuilding', 'other') or j.get('role') == 'block'
            if i in done or main_first == back:
                continue
            main = mains.get(j.get('pin'))
            mates = [m for m in row_of.get(i, []) if m in done and same_row(out[m], out[i])]
            if mates:
                done[i] = field(done[mates[0]]['value'], NONE, 'e', note='as the row it is part of')
            elif back and main in done:
                done[i] = field(done[main]['value'], NONE, 'e', note='as the main building on its lot')
            else:
                done[i] = field(choose(i), NONE, 'e')
    trims = {}
    for i in ids:
        out[i]['wall'] = done[i]
        if 'trim' not in out[i]:
            key = next((m for m in row_of.get(i, []) if same_row(out[m], out[i])), None) or (mains.get((joined.get(i) or {}).get('pin')) if (joined.get(i) or {}).get('role') != 'main' else None) or i
            if key not in trims:
                options = TRIMS[out[key]['era']['value']]
                trims[key] = options[stable(key, 'trim') % len(options)]
            out[i]['trim'] = field(trims[key], NONE, 'e')


def same_row(a, b):
    """Whether two attached buildings are one design: built in one year as homes of one kind."""
    return a['use']['value'] == b['use']['value'] and a['use']['value'] in ('townhouse', 'condo', 'apartments', 'duplex') and (a.get('built') or {}).get('value') == (b.get('built') or {}).get('value')


FIELDS = ('built', 'era', 'use', 'storeys', 'wall', 'trim', 'wallMaterial', 'wallMaterial2', 'roof', 'roof2', 'roof2On', 'roofSpread', 'roofMaterial', 'roof2Material', 'roofForm', 'garage', 'carport', 'porch', 'balconies', 'awnings', 'chimneys', 'solar', 'front', 'attached', 'group', 'newer')


def sources(hand):
    listed = {
        COUNTY: {'title': 'Hillsborough County Property Appraiser, building records', 'url': 'https://www.hcpafl.org/', 'fetched': '2026-12-23', 'date': '2026-12', 'rights': 'Public record', 'method': 'Joined to each building through the parcel that holds most of its outline, and to the record on that parcel whose ground area and storeys fit it best. Year, kind, storeys, walls, roof cover, garages, porches, balconies, canopies and fireplaces only.'},
        LIDAR: {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'url': 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/FL_HillsboroughPinellas_1_B24/LAZ/', 'fetched': '2026-12-23', 'date': '2025-01', 'rights': 'Public domain (U.S. Geological Survey)', 'method': 'Which parts of a roof are pitched or flat, how high the walls stand, what shades or covers the roof, and whether a roof runs across the gap between two buildings.'},
        AIR: {'title': 'Hillsborough County aerial photographs of 2022 and 2023, 7.5 cm a pixel', 'url': 'https://maps.hillsboroughcounty.org/', 'fetched': '2026-12-23', 'date': '2023-01', 'rights': 'For looking and measuring only. No picture of it is kept or shown.', 'method': 'Each roof laid on its lidar shape to correct for lean. Shade, tree crowns, plant and blown highlights left out. The light a slope got divided out, and the colours set so that old asphalt and sidewalk concrete come out as they are. Colours are what the roof reflects in plain daylight, in sRGB.'},
        FED: {'title': 'USDA NAIP aerial photograph of Florida, January 11, 2023', 'url': 'https://imagery.nationalmap.gov/', 'fetched': '2026-12-23', 'date': '2023-01-11', 'rights': 'Public domain (U.S. Department of Agriculture)', 'method': 'A third reading of roof colour, and of a sunlit wall where a tall roof leans away from it.'},
        'osm': {'title': 'OpenStreetMap', 'url': 'https://www.openstreetmap.org/copyright', 'fetched': '2026-12-23', 'date': '2026-12', 'rights': 'ODbL, OpenStreetMap contributors', 'method': 'The line of each street, for the side a building fronts.'},
        'village-survey': {'title': 'Street survey of the Village (research)', 'fetched': '2026-12-23', 'date': '2022-04 to 2025-12', 'rights': 'Research of this project', 'method': 'Wall and trim colours of the 18 Village fronts and which of them share a wall, as the research recorded them by eye from street-level pictures. Estimates.'},
        'owner-2026-12': {'title': 'What the owner of this project said about the island, December 2026', 'fetched': '2026-12-23', 'date': '2026-12', 'rights': 'Said for use in this project', 'method': 'The eight townhomes east of the Village are one attached row of 1997.'},
        NONE: {'title': 'A believable default', 'fetched': '2026-12-23', 'date': '2026-12', 'rights': 'None', 'method': 'Nothing shows the real one. Chosen for the era, the material and the roof, in an order fixed by the id, and never the same as a neighbour.'},
    }
    return {**listed, **{k: v for k, v in hand.items() if k not in listed}}


def save(out, hand):
    """Write the file, one building a line, with counts by field, source and confidence."""
    listed = json.loads(HAND.read_text())['sources'] if hand else {}
    rows_ = {i: {k: o[k] for k in FIELDS if k in o} for i, o in out.items()}
    used = {f['source'] for o in rows_.values() for f in o.values()} | {s for o in rows_.values() for f in o.values() for s in ([f['by']] if isinstance(f.get('by'), str) else [])}
    counts = {'buildings': len(rows_), 'confidence': dict(Counter(f['confidence'] for o in rows_.values() for f in o.values())), 'fields': {k: dict(Counter(f"{o[k]['source'].split(':')[0]} {o[k]['confidence']}" for o in rows_.values() if k in o)) for k in FIELDS}, 'roofMaterial': dict(Counter(o['roofMaterial']['value'] for o in rows_.values() if 'roofMaterial' in o)), 'byHand': len(hand)}
    C.write('looks-2026.json', {
        'period': 'present', 'built': time.strftime('%Y-%m-%d'),
        'note': 'What every building looks like today. Keyed by building id; every field has its value, source, date and confidence. `roof` is the colour of the larger part of the roof and `roof2` of the other part; `roof2On` says whether that is the flat or the pitched part; `roofSpread` lists other tones found on the main part. Colours are what a surface reflects in plain daylight, in sRGB. `newer` marks a roof that no photograph shows. Areas are square metres. Fields read by hand from looks-by-hand-2026.json replace the measured ones.',
        'sources': {k: v for k, v in sources(listed).items() if k in used}, 'counts': counts, 'buildings': rows_})


def pairs_note(groups, attached, listed, joined, out):
    """The close pairs, with the decision on each and its evidence, for whoever checks them."""
    in_row = {i: row[0] for row in attached for i in row}
    lines = ['# Buildings less than 2.6 m apart', '', f'{len(groups)} groups, {len(listed)} pairs, {sum(p["attached"] for p in listed)} of them attached. Every group was also looked at on the aerial.', '']
    for n, g in enumerate(groups, 1):
        near = [p for p in listed if p['pair'][0] in g]
        joint = sum(p['attached'] for p in near)
        o = out[g[0]]
        lines += [f'## {n}. {len(g)} buildings, {"all attached" if joint and len({in_row.get(i) for i in g}) == 1 and in_row.get(g[0]) else "some attached" if joint else "none attached"}', '', f'{", ".join(g)}. {o["use"]["value"].capitalize()}, built {(o.get("built") or {}).get("value", "unknown")}.', '']
        lines += [f'- {p["pair"][0]} and {p["pair"][1]}: **{"attached" if p["attached"] else "apart"}**. {p["why"][0].upper() + p["why"][1:]}.' for p in near] + ['']
    (WORK / 'attached.md').write_text('\n'.join(lines))



def main():
    asked = sys.argv[1:]
    if asked and asked[0] == 'read':
        read(asked[1], set(asked[2:]))
    elif asked and asked[0] == 'tones':
        for which in asked[1:] or GAIN:
            tones(which)
    elif asked and asked[0] == 'walls':
        walls(asked[1] if len(asked) > 1 else 'fed')
    elif asked and asked[0] == 'streets':
        streets()
    elif asked and asked[0] == 'sheet':
        sheet(asked[1], asked[2:])
    else:
        build()


if __name__ == '__main__':
    main()
