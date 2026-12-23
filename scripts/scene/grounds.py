"""What lies on the ground of every lot: pools and their cages, paving, parking lines, docks, lawns.

  python scripts/scene/grounds.py layers         the lidar and the photograph as rasters, a square at a time
  python scripts/scene/grounds.py learn          train the ground-cover classifier on the patches below
  python scripts/scene/grounds.py classes        the class map of the island at 0.2 m
  python scripts/scene/grounds.py streets        curbs, carriageways and sidewalks along every mapped street
  python scripts/scene/grounds.py lots           pools, paving and lawns, lot by lot
  python scripts/scene/grounds.py stalls         painted parking lines
  python scripts/scene/grounds.py docks          what stands in the water
  python scripts/scene/grounds.py                put it together, write data/scene/grounds-2026.json
  python scripts/scene/grounds.py look x0 z0 x1 z1 scale name     draw the result over photograph and lidar

`layers`, `classes` and `lots` share the work between two processes. Everything on the way is kept in
.local/grounds, which Git ignores.

How it is read. A cell of 0.2 m gets a class (grass, artificial turf, bare earth, concrete or pavers,
asphalt, pool, open water, planking) from the color and texture of the County's photograph (8 cm,
November 2022 to January 2023) and from the lidar (January 2025): the strength of single returns within
15 cm of the ground, which is dark for asphalt, middling for concrete and bright for grass and carries on
under the trees, and the lack of any return from still water. The classifier is a small neural net trained
on a few hundred patches picked by eye (`PATCHES`) and on the blocks traced by hand (`BY_HAND`). Under a
crown the strength alone decides (`sharpened`). A curb is where the hard ground of a street ends, and the sidewalk
is the steadiest paved band beyond it. An apron must cross the whole verge from the curb to the
sidewalk. The County's record says how many pools a lot has, and no more are believed unless they cannot
be mistaken. A pool under a screen is a hole in the returns from below the screen.

The cells of a lot are then turned into shapes: a pool is fitted with a rectangle, a rectangle with round ends, an
angular or a free form, whichever covers it best, and paving becomes a polygon with few corners whose
sides are straight and square to each other where they nearly are. Where the photograph and the lidar
disagree the lidar is the newer by two years and two hurricanes, and it is followed: a lot that was
cleared since has no drive here, though the photograph shows one.
"""
import json
import math
import multiprocessing
import pickle
import sys
import time
import warnings
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage as nd
from scipy.interpolate import splev, splprep
from scipy.spatial import cKDTree
from shapely import STRtree, affinity, clip_by_rect, contains_xy, distance, points
from shapely.geometry import LineString, Point, Polygon, box, shape as shape_of
from shapely.ops import linemerge, nearest_points, unary_union
from skimage.measure import find_contours, label
from skimage.morphology import skeletonize

sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud as K  # noqa: E402
import common as C  # noqa: E402

WORK = Path('.local/grounds')
LAYERS, MOSAIC, READ = WORK / 'layers', WORK / 'mosaic', WORK / 'read'
CELL, PAD, SIDE = 0.2, 8, 100                       # metres: a cell, the margin round a square, a square
N, RIM, SPAN = int((SIDE + 2 * PAD) / CELL), int(PAD / CELL), int(SIDE / CELL)
WEST, NORTH, EAST, SOUTH = -900, -2400, 1600, 2000  # the mosaic's reach
WIDE, TALL = int((EAST - WEST) / CELL), int((SOUTH - NORTH) / CELL)
CLASSES = ('asphalt', 'bare', 'grass', 'paved', 'pool', 'sea', 'turf', 'wood')
LAWN, STONE, TAR = 223, 180, 160                    # how strongly grass and concrete usually send the pulse back; asphalt is weaker
BANDS = (*CLASSES, 'roof', 'cage', 'top', 'strength', 'echo', 'rgb')


# ---------------------------------------------------------------- the rasters of a square


def smooth(a, sigma):
    k = 2 * int(4 * sigma + 0.5) + 1
    return cv2.GaussianBlur(np.ascontiguousarray(a, np.float32), (k, k), sigma, borderType=cv2.BORDER_REFLECT)


def filled(a):
    """The cells with no value take the nearest one that has."""
    bad = np.isnan(a)
    if bad.all():
        return np.zeros_like(a)
    return a[tuple(nd.distance_transform_edt(bad, return_distances=False, return_indices=True))] if bad.any() else a


def ratio(total, count, sigma, least=1e-3):
    a, b = smooth(total, sigma), smooth(count, sigma)
    return np.where(b > least, a / np.maximum(b, least), np.nan)


def layers(bx, bz, again=False):
    """Lidar and photograph of one square and its margin on the 0.2 m raster, kept on disk."""
    path = LAYERS / f'{bx:+05d}{bz:+05d}.npz'
    if path.exists() and not again:
        return dict(np.load(path))
    x0, z0 = bx * SIDE - PAD, bz * SIDE - PAD
    p = K.load(x0, z0, x0 + N * CELL, z0 + N * CELL)
    p = {k: v[p['c'] != 7] for k, v in p.items()}
    k = ((p['z'] - z0) / CELL).astype(int).clip(0, N - 1) * N + ((p['x'] - x0) / CELL).astype(int).clip(0, N - 1)

    def count(m, v=None):
        return np.bincount(k[m], weights=None if v is None else v[m].astype(float), minlength=N * N).astype(np.float32).reshape(N, N)

    floor = p['c'] == 2
    dtm = filled(ratio(count(floor, p['y']), count(floor), 1.5))
    up = p['y'] - dtm.ravel()[k]
    low, single = (np.abs(up) < 0.15) & (p['c'] != 9), p['of'] == 1
    top = np.zeros(N * N, np.float32)
    np.maximum.at(top, k, up)
    out = {
        's1': count(low & single, p['i']), 'n1': count(low & single), 's2': count(low & ~single, p['i']), 'n2': count(low & ~single),
        'all': count(np.ones(len(k), bool)), 'mid': count((up > 1.2) & (up < 7) & (p['c'] != 6)), 'knee': count((up > 0.15) & (up < 1.2)),
        'roof': count(p['c'] == 6), 'water': count(p['c'] == 9), 'top': np.clip(top, 0, 60).reshape(N, N)}
    picture = aerial.load(x0, z0, x0 + N * CELL, z0 + N * CELL)
    grey = cv2.cvtColor(picture, cv2.COLOR_RGB2GRAY).astype(np.float32)
    spread = cv2.resize(grey * grey, (N, N), interpolation=cv2.INTER_AREA) - cv2.resize(grey, (N, N), interpolation=cv2.INTER_AREA) ** 2
    out['rough'] = np.sqrt(np.maximum(spread, 0)).astype(np.float32)
    out = {name: a.astype(np.float16) for name, a in out.items()}
    out['dtm'], out['rgb'] = dtm.astype(np.float32), cv2.resize(picture, (N, N), interpolation=cv2.INTER_AREA)
    LAYERS.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix('.part.npz')
    np.savez_compressed(part, **out)
    part.replace(path)
    return out


def strength(a, sigma):
    """How strongly the ground sends the pulse back, 0 to 255. Shared pulses count for little."""
    one, shared = a['s1'].astype(np.float32), np.minimum(a['s2'].astype(np.float32) * 1.6, 240 * a['n2'].astype(np.float32))
    return ratio(one + 0.04 * shared, a['n1'].astype(np.float32) + 0.04 * a['n2'].astype(np.float32), sigma, 2e-3)


def ground_strength(a):
    """The strength of the ground itself, from pulses that hit nothing else on the way. Under a crown few
    get through, so there it is read from a wider circle, and stays 0 where none does."""
    one, n = a['s1'].astype(np.float32), a['n1'].astype(np.float32)
    fine, wide = ratio(one, n, 0.9, 0.03), ratio(one, n, 2.0, 0.025)
    return np.nan_to_num(np.where(np.isnan(fine) & (a['top'] > 2.5), wide, fine))


def features(a):
    """What the classifier sees of every cell: color, texture, strength, what stands on it, relief."""
    found, names = [], []

    def add(name, v):
        names.append(name)
        found.append(v.astype(np.float32))

    rgb = a['rgb'].astype(np.float32)
    for s in (0, 1.2, 3, 8):
        c = rgb if s == 0 else np.dstack([smooth(rgb[:, :, k], s) for k in range(3)])
        t = c.sum(2) + 15
        add(f'lum{s}', t / 3)
        add(f'gr{s}', (c[:, :, 1] - c[:, :, 0]) / t)
        add(f'gb{s}', (c[:, :, 1] - c[:, :, 2]) / t)
        add(f'br{s}', (c[:, :, 2] - c[:, :, 0]) / t)
    for s in (1, 3):
        add(f'rough{s}', smooth(a['rough'], s))
    light = rgb.sum(2) / 3
    for s in (2, 6):
        add(f'std{s}', np.sqrt(np.maximum(smooth(light * light, s) - smooth(light, s) ** 2, 0)))
    for s in (0.9, 2, 5):
        add(f'int{s}', strength(a, s))
    for s in (1, 3):
        b = smooth(a['all'], s) + 1e-3
        for name, key in (('low1', 'n1'), ('low2', 'n2'), ('mid', 'mid'), ('knee', 'knee'), ('roof', 'roof'), ('water', 'water')):
            add(f'{name}{s}', smooth(a[key], s) / b)
        add(f'all{s}', b)
    top = a['top'].astype(np.float32)
    add('top', cv2.medianBlur(top, 3))
    add('topmax', nd.maximum_filter(top, 7))
    d = a['dtm']
    for s in (5, 15, 40):
        add(f'rel{s}', d - smooth(d, s))
    dz, dx = np.gradient(smooth(d, 1.5))
    add('slope', np.hypot(dx, dz) / CELL)
    return found, names


# ---------------------------------------------------------------- the classifier


# Ground picked by eye on the photograph and the lidar: x, z and radius of a disc, in scene metres.
PATCHES = {
    'grass': '''555,75,2 541,94,1.3 546,108,1.2 545,117,2 562,92,2 583,122,1 556,133,2 560,137,3 534,75,1.5 600,68,2 553,120,1.5 627,77.5,1 636,98,.8 640,104,1
        667,133,1.2 641,135,1.3 615,103,1.3 657,137,1.2 665,141,.8 622,114.5,.7 648,88,.8 684,98,1.2 606,224,1.4 612,222,.9 628,235,1 652,269,1.3 656,267,.8
        621,240,.8 655,215,1.2 663,220,.8 606,270,1.1 665,284,.8 720,550,6 760,480,6 700,500,3 543,-39,1.4 573,-17,.9 550,-17,1.4 557,-13,.7 775,327,1.4
        776,341,.9 748,330,1 747,357,1.2 721,343,1.1 710,318,.9 784,354,.9 602,396,1.2 588,411,1.4 620,410,1.8 568,428,1.4 624,453,1 -402,813,1.5
        -356.7,826.5,1 -364,822,.9 405.5,254.4,1 416.7,305.5,1.3 1145,1222.5,4 1078.7,1220,1.8 -295,289,1.2 -283.5,321,1.4 -252.7,300.4,.7 -327.3,385.8,1.5
        -308,395.8,1.2 -224.2,345,.9 -212.7,381,1 -320,285,4 -255,317.3,1.3 -235,297,1 -233,307,.9 -398.3,677.2,.4 -381.7,705.5,.7 -379.5,710.5,.5
        -404,713.3,.8 -402.8,737.8,.8 -376,736.7,.7 -368.3,713.3,.9 -367,726.7,.8 -369.4,686.7,1.3 -347,672,2 -350.5,663,1.2 -350.5,691,.9 -346,691,.7
        -340.6,727.8,1.2 -329.4,734.4,.6 -407,688,1.8 -362.8,683.3,.6 -303.3,742.2,1.7 -270,694.4,.7 -264.4,695.5,.5 -308.9,712.2,.7 -254.4,712.2,.8
        -246.7,705.5,1.4 -323.3,671.7,.9 -304.4,703.3,.7 -276.7,721,1.2 -267.8,721,.7 -258.9,675.5,.7 -304.4,670,1.3 -277.8,736.7,1.8 -302.2,686.7,1.3
        151.4,-1074.3,2 62.9,-1014.3,1.5 140,-1074.3,.8 11.4,-868.6,1.5 17.9,-872.9,.7 70,-840,3 5.7,-851.4,1 37.1,-880,1 67.1,-825.7,2 20.7,-831.4,1
        -250,-1505,3 -186.5,-1495,.7 -156,-1521,.8 -252,-1488,1''',
    'paved': '''540,86,1.2 533,90,1 547,99,1.3 540,103,1.1 537,105,.8 543,109.9,.35 547,109.4,.35 532.5,121.7,1.3 538,141,1.3 598,75.5,.8 592,70,.4 563,98,.5
        570,108,.5 648,71,1.3 645,109.5,1 621,111.5,1 626,109,.5 627,118.5,1 653,142,1.3 622,78,.35 681,73.5,.5 672,89,.6 648,262,1.2 660,280,1.4 630,249,1
        626.4,238.6,.4 653.6,266.4,.4 595.5,261.8,.7 602,268,.6 617.7,276.8,.7 661.8,223.2,.6 652.7,237.3,.5 655.5,246.4,.8 740,-116,.9 579,-89.5,1.1
        560,-42,1.1 584,-66,.9 547,-79.5,.35 714,306,1.4 706,309,.6 732,341,.9 766,298.5,.7 774,334.5,.5 776,351.5,.5 764,369,.9 745.5,293,.6 575,384,1.4
        596.5,390,.8 577,418,1.3 584,423,.9 571,425,.35 612.5,400,.7 592.5,431,.7 596,409,.35 601,405,.35 -401.6,849,1.2 -371,845.5,1.1 -360,803.5,.6
        -369,792,.9 752.5,1551,1.8 1125,1202,1.8 -255,298,.35 -251.5,320.4,.35 -378,653.3,.7 -382.8,662.8,.7 -370.5,676.7,.7 -373.9,684.4,.5 -368.3,696.7,.9
        -406,695.6,.35 -394.4,698.9,.7 -344,699,.7 -346,712,.9 -365,722.2,1.1 -373.9,743.3,1.8 -342.8,744.4,.9 -346,722,.35 -360.5,750,.35 -408.3,726.7,.5
        -293.3,666.7,.5 -264.4,677.8,.9 -267.8,690,.7 -273.3,711,.7 -277.8,715.5,.6 -247.8,742.2,1.6 -276.7,755.5,.7 -252.2,698.9,.7 -302.8,732.8,.9
        -266.7,696.7,.3 151,-1049,1.5 75.7,-1066.4,1.2 90.7,-1069.3,1 81.4,-1062.6,1.2 120.7,-1067.1,.7 37.1,-867.9,1 7.1,-858.6,1 25.7,-839.3,.8
        44.3,-827.9,.8''',
    'asphalt': '''531,104,1.2 537,113,2 543,123,2 550,135,2 604,63,1.3 606,70,1 609,78,1 622,92,2 631,93,2 655,73,2 645,78,2 635,108,1.4 643,120,1.8 652,135,1.8
        628,105,1.5 665,65,1.3 625,221.8,1.8 640,241.8,1.5 655.5,257,1.5 615.5,214.5,1.3 751,-106,1.4 763.6,-83.6,1.8 534,-75,2 550,-55,2 562,-10,1.8
        755,319,1.4 720,333,1.4 783,325,1.4 783,345,1 597,420,1.4 590,426,.9 617,402,1.1 631,389,1.4 -351.5,800,.9 706,1545,1.4 730,1549,1.4 766,1553.8,1.3
        1090,1253.7,1.8 1070,1221,1.4 -248,285.8,1.4 -244.6,308.8,1.4 -237.3,345.8,1.4 -358,694,1.6 -355,716.7,1.4 -352,750,1.4 -253.3,674.4,1.3
        -257.8,694.4,1.3 -261,725.5,1.4 -264.4,745.5,1.4 131.4,-1071.4,1.5 137.1,-1040,1.5 128.6,-1091.4,1.5 102.9,-1021.4,2 88.6,-1022.1,1.5 120,-1021.4,1.5
        140,-1052.9,1 30,-890,2 21.4,-872.9,1.5 11.4,-840,3 14.3,-825.7,2 -150,-1530,2 -125,-1505,1.5 -188,-1500,1.5 -111,-1430,1.5 -110,-1410,1.5 -95,-1470,2
        -78,-1512,2''',
    'pool': '''567,106,.7 581,96,1 583,101,.8 561,62,1 674,81,1.3 676,87,.8 684,77,1.5 600,263.6,1.4 618.2,282.7,1 632.7,291.8,1.2 582,-92,1.2 594,-60,.9 599,-46,1.4
        613,-57,.9 721.5,290,1.4 743.5,293.5,1.1 734,281.5,.9 568,392,1.3 647,444,.9 588,474,.7 -392.5,806,1.1 -400,839,1.1 -392,877,.6 468.9,238.3,.9
        411,314,.9 -411.7,655.5,1.2 -403.3,725.5,.9 -296.7,667.8,.7 -316,691,1.1 -312.2,742.2,.9 -300,695.5,.7 77.1,-1073.6,1.5''',
    'sea': '''-430,800,4 -420,825,3 -432,860,4 440,250,5 450,290,6 425,245,4 700,1490,5 750,1500,3 760,1470,5 690,1465,5 68.6,-1038.6,3 64.3,-1064.3,1.5
        -262,-1540,2 -262,-1470,1''',
    'wood': '''-415.5,845.5,1.1 -414,877,.9 425,306.7,1 423.3,273.3,1.1 465.5,253.3,.8 473.3,274.4,.9 733,1477.5,.5 727,1510,.5 769.4,1510,.5 753,1530,.6''',
    'bare': '''1093.7,1196,2.5 1074,1194,1.3 603,208,.8''',
    'turf': '''-412.5,668,1.6 -309.5,311,1.8 -316,300.5,1.2 -309,320,1.2''',
}

# Traced by hand at 14 to 30 pixels a metre, over the photograph and over the strength of the lidar's
# ground returns side by side, each shape drawn back over both and corrected: how it is made, use,
# surface, points in scene metres, more. `learn` marks what the photograph and the lidar show alike, so
# that it can teach the classifier. The lot of the Villa's neighborhood that was cleared after the
# photograph is empty here but for its two aprons, and the drives and artificial turf laid after it
# are drawn from the lidar alone.
BY_HAND = [
    # The round drive at the avenue, east of the residential block.
    ('poly', 'driveway', 'concrete', '-122.2,262.8 -121.2,260.1 -125.9,257.8 -128.7,258.4 -130.6,257.3 -135,259.7 -139,258.8 -145.3,259.7 -147.5,263.4 -149,266 -147.5,271.1 -146,270.6 -139.4,280 -137.2,281 -136.2,283 -130.7,284.5 -130.1,281.2 -135,279.9 -136.5,278.8 -137.2,276.6 -140.6,272.2 -141.9,268.8 -141.9,265.3 -140.1,263.1 -135,261.6 -129,261.4 -127.5,260.5', {}),
    # The way into the garage across the avenue from Villa de Leon.
    ('poly', 'driveway', 'concrete', '-135.6,-1527.6 -131.6,-1529 -123.4,-1521.4 -126.2,-1517.2', {}),
    # The residential block, x -330 to -190, z 262 to 402.
    ('poly', 'driveway', 'concrete', '-270.3,286.1 -256.4,284.9 -251.3,283.7 -250.8,289.2 -254.6,288.7 -256.2,288.8 -260,289.6 -258.3,305.5 -254.3,306.1 -249.3,304.4 -248.4,310.6 -252.8,310 -255.6,311.5 -263.1,312.1 -263.6,305 -265,297 -265.7,290.2 -270,290.5', {'joints': ('#5d5c55', 0.25, '-268.6,286.5 -268.25,289.75|-264.15,286 -263.75,289.4|-260.25,285.65 -260,288.9|-265,291.25 -260.1,290.9|-264.75,294.6 -260.2,294.25|-264.25,298.1 -259.75,297.6|-263.75,301.5 -259.25,301.1|-263.4,304.85 -258.6,304.5|-261.6,306.65 -261.25,309.75|-258,306.25 -257.4,311'), 'learn': True}),
    ('poly', 'walk', 'concrete', '-268,297.5 -264.9,297.3 -264.8,299.8 -267.8,299.9', {'learn': True}),
    ('poly', 'service', 'concrete', '-281.5,283.15 -272.1,282.6 -271.8,285.4 -280.15,286.5 -279.85,290.4 -282.75,291.1 -283.2,287 -281.4,286.6', {'learn': True}),
    ('poly', 'patio', 'gravel', '-298.7,294.3 -293.6,294 -293.4,299.5 -298.4,299.8', {'learn': True}),
    ('poly', 'pool-deck', 'tile', '-301,262 -290,262 -290,275.4 -282.8,275.4 -282.8,279.5 -288.6,279.5 -288.6,276.3 -301,276.4', {'learn': True}),
    ('poly', 'driveway', 'brick', '-277.4,247.7 -274.5,248.9 -257.4,252.9 -255.9,254 -251.8,253.9 -251.7,257.4 -255.9,257.5 -257.1,258 -256.9,276.4 -251.4,276.6 -251.4,279.1 -256.5,280.7 -256.8,281.4 -273.3,281.9 -273.4,280.3 -267.4,280.1 -267.6,262.2 -270.4,262 -274.6,259.2 -274.7,254.5 -277.4,254.5', {'learn': True}),
    ('poly', 'patio', 'paver', '-284.3,331.4 -275.6,329.4 -274.6,337.2 -276.9,337.7 -275.6,344.4 -281.6,345.8', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-257,333.2 -250,332.3 -244.9,330.7 -243,337.7 -247.5,338.4 -255.9,339.6', {'learn': True}),
    ('line', 'walk', 'concrete', '-251.5,324.2 -258.4,325.3', {'width': 1.05, 'learn': True}),
    ('line', 'walk', 'concrete', '-258.4,325.3 -257.4,333', {'width': 0.85, 'learn': True}),
    ('poly', 'driveway', 'concrete', '-270.3,349 -265,347.6 -249,345 -247,345 -241.5,343.7 -240,349.6 -250.4,350.6 -250.9,352 -260,354.3 -269.7,356', {'learn': True}),
    ('poly', 'pool-deck', 'paver', '-275.1,365.7 -267.6,364.3 -264.9,373.4 -262.6,373.8 -261.3,376.6 -270.3,379.6', {'learn': True}),
    ('poly', 'pool-deck', 'paver', '-281.5,370.8 -279.6,371.2 -273.6,380.8 -273.4,385.8 -287,380.3', {'learn': True}),
    ('poly', 'pool-deck', 'paver', '-268,384.2 -262.2,383.4 -261.6,388.2 -258.2,389.4 -258.2,393.2 -261.9,393.8 -262,397.3 -267,398', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-240.4,390.6 -237.4,389.4 -231.2,388.5 -227.6,386.5 -225,392.1 -229.1,392.9 -230.9,395 -232.2,397 -236.8,398.2 -239.4,398.5', {'learn': True}),
    ('line', 'walk', 'concrete', '-242.6,385.9 -240,385.9 -238,387.5 -237.2,390.2', {'width': 1.6, 'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-307.9,362.2 -304.8,359.4 -300.4,357.9 -296.2,359.6 -291.8,364 -289.8,368.2 -291,371.9 -295.3,374.6 -298.6,374 -305.5,365', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-309.4,382.3 -320,390.9 -321,391.9 -325.4,393.4 -319.1,399.3 -317.2,395.6 -315.8,395.1 -312,391.5 -304.5,392 -302.2,390', {'joints': ('#ded7c6', 0.75, '-309.4,383.2 -319.1,391.3|-308.2,384.3 -318.1,392.7|-307.3,385.4 -316.9,393.5'), 'learn': True}),
    ('line', 'walk', 'concrete', '-313.1,384.9 -314.3,382.8 -314.75,379.25 -316.5,376.75 -319,374.75 -320.25,371.5 -321.25,368.5', {'width': 1.1, 'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-316.8,334.9 -309.5,332.1 -305.2,344.2 -311.5,346.2 -313.8,344.8', {'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-324,316.3 -312.5,315 -312.1,324.2 -323.6,325.2', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-244.35,267.3 -239.5,269.7 -228.6,273.9 -231.2,279.7 -233.2,278.9 -239.7,276.2 -244.2,275.7', {'learn': True}),
    ('line', 'walk', 'concrete', '-228,274.8 -210.5,281', {'width': 1.2, 'learn': True}),
    ('poly', 'walk', 'concrete', '-230.4,292 -219.9,296.7 -219.6,298.3 -230.6,294.6', {'learn': True}),
    ('disc', 'patio', 'brick', '-213.9,293.7', {'radius': 2.05, 'learn': True}),
    ('poly', 'patio', 'paver', '-214.9,286.4 -213.2,281.3 -209,281.5 -208.6,286.6 -211,287.2', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-241.6,305.7 -240,304.7 -236.2,303.9 -236.1,302.0 -239.4,301.8 -242.6,301.6', {'learn': True}),
    ('line', 'driveway', 'concrete', '-237,302.2 -228.2,300.9', {'width': 0.5, 'learn': True}),
    ('line', 'driveway', 'concrete', '-237,303.5 -228.2,302.3', {'width': 0.6, 'learn': True}),
    ('poly', 'patio', 'concrete', '-228.6,296.2 -225.6,297 -225.5,299.8 -228.6,300.3', {'learn': True}),
    ('line', 'walk', 'concrete', '-235.6,310.6 -227.5,309.8', {'width': 1.2, 'learn': True}),
    ('poly', 'driveway', 'concrete', '-238.4,327 -235,325.6 -230.5,325.3 -227.3,326.7 -225.2,329.8 -216.9,328.4 -215.3,334.2 -218.4,335.8 -218.2,341 -222.6,341.6 -223.4,339.7 -227.9,339.9 -233.8,342.7 -235.7,337.4 -234.3,337.5 -230.9,337.4 -228.4,335 -227.9,332.3 -228.9,330.2 -231,328.5 -234.4,328.8 -236.6,330.9', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-231,354.7 -226.3,354.1 -219.6,352.6 -218.2,351.6 -215.7,361.6 -219.6,359.1 -228,360.5 -229.2,360', {'joints': ('#4f5048', 0.3, '-228.6,354.85 -227.5,360.25|-227,354.65 -225.9,360|-224.25,354 -223.1,359.4|-222.75,353.75 -221.6,359|-221.25,353.4 -220.1,358.75|-219.75,353 -218,360.3|-218.25,352.75 -216.4,360.8'), 'learn': True}),
    ('poly', 'driveway', 'concrete', '-226.3,369.7 -222.2,369 -217.5,367 -212.6,365.5 -209.7,370 -218.5,373.2 -223.3,375.4 -224.8,375.4', {'learn': True}),
    ('line', 'walk', 'concrete', '-217.1,376.8 -208.6,373.8', {'width': 1.25, 'learn': True}),
    ('poly', 'walk', 'concrete', '-210,370 -208.6,369.8 -206.6,376.2 -207.9,377', {'learn': True}),
    ('line', 'walk', 'concrete', '-204.4,382.4 -189.7,376.8', {'width': 1.1, 'learn': True}),
    ('poly', 'patio', 'paver', '-193.2,371.4 -187.9,370.6 -186.8,375.3 -191.5,376.6', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-216.9,392.4 -211.5,391.8 -206,391.5 -203.9,390.5 -200.9,396.3 -204,397.9 -214.2,397.6', {'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-204.75,351 -197.8,349.6 -196.7,354.8 -203.2,356.8', {'learn': True}),
    # Round Villa de Leon, x -265 to -60, z -1625 to -1372.
    ('poly', 'driveway', 'concrete', '-221.4,-1474.1 -218.1,-1474.9 -202.6,-1474.1 -197.4,-1474.2 -198.3,-1469.2 -199.1,-1468.6 -201.2,-1470.1 -202.1,-1464.4 -199.4,-1465.9 -200.3,-1459.9 -202.5,-1461.1 -204.7,-1461.5 -210.2,-1462.1 -219.9,-1461.8 -223.3,-1461.8 -224.0,-1462.9 -223.8,-1466.1 -222.0,-1466.2 -221.6,-1472.1', {'holes': ['-210.4,-1470.7 -203.2,-1470.4 -203.9,-1464.6 -208.8,-1464.7 -211.2,-1466.1 -212.3,-1468.4 -211.5,-1470.0'], 'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-257.9,-1471.7 -253.3,-1471.7 -252.1,-1472.9 -249.5,-1472.7 -246.2,-1472.4 -246.3,-1465.1 -249.9,-1464.1 -258.2,-1464.6', {'learn': True}),
    ('disc', 'patio', 'concrete', '-256.7,-1475.0', {'radius': 2.5, 'learn': True}),
    ('poly', 'driveway', 'concrete', '-217.3,-1490.3 -201.7,-1488.2 -198.2,-1488.2 -196.0,-1489.4 -196.7,-1479.2 -197.4,-1474.7 -202.4,-1474.7 -202.6,-1476.2 -218.7,-1477.2 -218.8,-1484.4 -218.8,-1488.8', {'holes': ['-209.8,-1484.5 -201.2,-1484.1 -202.1,-1479.8 -210.0,-1480.2', '-218.2,-1485.0 -215.2,-1485.0 -215.4,-1483.6 -218.4,-1483.6', '-218.4,-1482.1 -215.4,-1482.1 -215.5,-1480.9 -218.5,-1480.9', '-198.7,-1483.8 -196.7,-1483.5 -197.5,-1479.2 -199.4,-1479.5'], 'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-254.5,-1490.8 -246.2,-1490.8 -246.5,-1483.8 -248.9,-1483.5 -249.9,-1482.2 -254.5,-1482.5', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-225.2,-1458.7 -205.9,-1457.0 -203.4,-1456.7 -200.7,-1457.9 -201.4,-1451.9 -203.9,-1453.3 -206.5,-1453.9 -211.2,-1454.1 -213.3,-1453.2 -214.5,-1451.3 -215.0,-1447.0 -215.2,-1445.0 -215.4,-1437.6 -214.4,-1436.3 -207.8,-1435.5 -206.7,-1435.3 -203.5,-1436.3 -204.4,-1430.0 -206.2,-1429.7 -214.6,-1432.4 -225.7,-1432.6 -228.1,-1432.9 -228.1,-1436.3 -226.2,-1437.9 -222.9,-1438.2 -221.2,-1440.3 -221.1,-1448.2 -220.8,-1451.3 -222.0,-1453.2 -225.3,-1453.6', {'learn': True}),
    ('line', 'walk', 'concrete', '-215.0,-1447.0 -202.3,-1446.2', {'width': 1.2, 'learn': True}),
    ('poly', 'pool-deck', 'tile', '-250.7,-1453.2 -242.3,-1453.4 -242.5,-1439.5 -251.4,-1439.9', {'learn': True}),
    ('poly', 'patio', 'tile', '-261.7,-1459.7 -252.5,-1461.1 -252.6,-1454.5 -255.9,-1454.5 -255.9,-1456.3 -261.7,-1456.4', {'learn': True}),
    ('poly', 'patio', 'paver', '-242.8,-1444.5 -236.2,-1444.2 -236.5,-1436.7 -242.7,-1436.9', {'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-261.5,-1424.7 -249.2,-1423.2 -249.9,-1409.7 -253.9,-1408.1 -262.7,-1408.7', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-227.3,-1407.6 -219.6,-1410.6 -217.9,-1411.6 -210.8,-1411.6 -206.1,-1411.8 -207.0,-1406.5 -209.1,-1406.2 -211.7,-1406.8 -216.7,-1406.8 -219.6,-1406.0 -227.3,-1403.4', {'learn': True}),
    ('line', 'walk', 'concrete', '-234.6,-1415.6 -225.2,-1415.0 -222.3,-1413.6 -220.2,-1411.8 -218.8,-1410.9', {'width': 1.3, 'learn': True}),
    ('line', 'walk', 'concrete', '-226.1,-1414.4 -226.6,-1408.5', {'width': 0.7, 'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-264.6,-1379.9 -250.2,-1378.9 -250.2,-1372.1 -264.9,-1372.1', {'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-253.2,-1554.4 -232.9,-1552.9 -233.2,-1540.0 -234.6,-1538.2 -235.8,-1531.8 -236.4,-1529.0 -255.8,-1530.3 -254.9,-1545.0', {'learn': True}),
    ('poly', 'plaza', 'concrete', '-176.46,-1525.64 -178.61,-1527.71 -177.00,-1529.93 -174.32,-1532.07 -172.54,-1532.71 -172.18,-1531.71 -171.29,-1530.64 -169.86,-1529.93 -167.71,-1529.57 -165.93,-1528.86 -164.50,-1527.61 -162.00,-1524.93 -158.43,-1521.00 -156.89,-1519.29 -156.89,-1515.11 -160.21,-1518.50 -163.25,-1516.18 -164.50,-1517.43 -166.29,-1518.79 -168.79,-1519.36 -171.29,-1518.68 -172.89,-1516.54 -173.25,-1514.57 -176.11,-1514.39 -175.64,-1516.00 -174.43,-1524.57', {'learn': True}),
    ('disc', 'plaza', 'brick', '-171.29,-1523.50', {'radius': 1.15, 'learn': True}),
    ('line', 'walk', 'concrete', '-168.79,-1519.36 -168.43,-1511.36 -166.64,-1508.14 -164.86,-1502.07', {'width': 2.0, 'learn': True}),
    ('poly', 'patio', 'concrete', '-166.29,-1502.25 -163.07,-1502.36 -160.29,-1500.64 -155.75,-1501.00 -155.75,-1499.39 -159.86,-1499.21 -161.29,-1498.14 -162.18,-1496.00 -160.86,-1490.11 -162.54,-1490.11 -163.71,-1495.21 -167.71,-1497.07 -172.18,-1495.64 -171.64,-1497.43 -167.71,-1499.21 -167.71,-1500.29', {'learn': True}),
    ('disc', 'patio', 'concrete', '-166.89,-1493.25', {'radius': 1.6, 'learn': True}),
    ('poly', 'parking', 'shell', '-184.38,-1474.19 -185.00,-1468.25 -185.75,-1461.38 -185.31,-1460.44 -178.75,-1458.56 -160.00,-1457.94 -158.44,-1460.12 -158.44,-1463.88 -161.25,-1469.50 -163.75,-1475.12 -166.88,-1478.88 -170.00,-1480.12 -179.38,-1481.25 -181.25,-1480.88 -182.62,-1474.19', {}),
    ('poly', 'driveway', 'concrete', '-188.00,-1480.88 -181.25,-1481.38 -182.62,-1474.19 -186.12,-1474.19 -189.25,-1473.12', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-192.17,-1454.83 -189.07,-1453.00 -188.67,-1454.27 -183.40,-1454.20 -183.47,-1452.33 -187.33,-1453.07 -188.07,-1447.60 -190.07,-1447.67 -192.83,-1447.10', {'learn': True}),
    ('line', 'driveway', 'concrete', '-187.47,-1452.43 -182.13,-1452.00', {'width': 0.6, 'learn': True}),
    ('line', 'driveway', 'concrete', '-187.60,-1450.87 -182.27,-1450.27', {'width': 0.6, 'learn': True}),
    ('line', 'driveway', 'concrete', '-187.80,-1449.33 -182.40,-1448.73', {'width': 0.6, 'learn': True}),
    ('line', 'driveway', 'concrete', '-188.00,-1447.87 -182.53,-1447.13', {'width': 0.6, 'learn': True}),
    ('poly', 'lawn', 'turf', '-185.50,-1459.17 -179.83,-1458.33 -180.00,-1457.50 -182.33,-1457.50 -182.50,-1454.27 -185.67,-1454.40', {'learn': True}),
    ('poly', 'lawn', 'turf', '-187.33,-1453.20 -182.10,-1452.27 -182.53,-1447.13 -174.00,-1444.93 -174.33,-1444.33 -188.33,-1445.07', {'learn': True}),
    ('poly', 'lawn', 'turf', '-160.00,-1454.83 -158.17,-1455.00 -158.17,-1453.17 -155.50,-1452.17 -155.50,-1451.50 -158.83,-1451.80 -160.13,-1442.93 -155.67,-1442.33 -159.67,-1440.67 -164.00,-1441.83 -164.17,-1443.33 -161.67,-1443.33 -161.33,-1447.33 -160.33,-1452.00', {'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-158.93,-1451.67 -154.33,-1451.13 -155.07,-1442.40 -160.07,-1443.13', {'learn': True}),
    ('poly', 'pool-deck', 'concrete', '-167.00,-1438.67 -165.67,-1438.83 -164.67,-1440.00 -160.67,-1440.67 -157.33,-1439.83 -156.00,-1439.00 -156.00,-1430.17 -163.00,-1430.00 -163.50,-1431.33 -167.40,-1431.33', {'learn': True}),
    ('poly', 'patio', 'brick', '-170.33,-1441.83 -167.33,-1441.17 -167.33,-1431.17 -169.33,-1431.00 -169.83,-1436.00 -170.50,-1436.33', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-194.17,-1433.67 -190.17,-1433.50 -181.00,-1432.23 -177.33,-1431.17 -170.00,-1430.00 -162.67,-1429.93 -162.83,-1426.33 -170.67,-1427.33 -174.00,-1428.33 -181.33,-1429.83 -190.33,-1430.83 -194.33,-1430.67', {'learn': True}),
    ('poly', 'patio', 'concrete', '-162.33,-1430.00 -157.83,-1429.83 -158.00,-1426.83 -162.40,-1427.00', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-192.00,-1414.93 -189.00,-1416.83 -183.00,-1416.67 -174.00,-1415.17 -173.50,-1412.50 -184.67,-1413.83', {}),
    ('poly', 'driveway', 'concrete', '-195.67,-1414.93 -191.93,-1414.73 -173.50,-1412.33 -165.40,-1411.60 -166.50,-1409.33 -167.00,-1402.00 -165.33,-1401.33 -167.33,-1399.67 -168.67,-1399.67 -170.00,-1399.83 -170.50,-1402.33 -173.83,-1402.93 -173.50,-1407.00 -172.60,-1407.33 -172.67,-1408.73 -183.33,-1409.60 -185.83,-1408.83 -186.17,-1406.67 -186.93,-1404.67 -186.93,-1402.67 -187.50,-1398.80 -188.20,-1397.40 -189.83,-1395.57 -191.80,-1394.70 -193.73,-1393.70 -198.00,-1393.00 -198.00,-1397.50 -193.40,-1397.00 -191.43,-1397.90 -190.63,-1398.80 -190.27,-1401.33 -190.07,-1403.33 -190.33,-1406.67 -191.17,-1408.67 -192.00,-1409.83 -195.67,-1409.33', {}),
    ('line', 'walk', 'concrete', '-187.17,-1398.17 -182.33,-1396.50 -180.33,-1393.33', {'width': 0.6}),
    ('poly', 'service', 'concrete', '-168.67,-1424.33 -159.00,-1422.67 -157.50,-1421.67 -157.67,-1418.83 -159.50,-1419.00 -159.33,-1421.83 -168.67,-1423.07', {}),
    ('poly', 'lawn', 'turf', '-193.43,-1393.61 -191.29,-1394.68 -189.14,-1396.11 -187.71,-1397.79 -186.29,-1397.36 -182.71,-1396.11 -181.79,-1394.68 -182.14,-1391.64 -184.29,-1390.86 -192.71,-1391.64 -193.64,-1392.79', {}),
    ('poly', 'lawn', 'turf', '-186.25,-1398.43 -181.29,-1398.50 -181.07,-1396.64 -182.14,-1396.11 -186.25,-1397.79', {}),
    ('poly', 'lawn', 'turf', '-170.21,-1399.50 -166.96,-1399.32 -164.29,-1396.82 -164.29,-1393.61 -165.71,-1395.21 -170.00,-1395.93', {}),
    ('poly', 'lawn', 'turf', '-165.36,-1401.11 -160.36,-1400.57 -158.00,-1398.79 -158.00,-1396.46 -161.61,-1396.57 -163.93,-1398.25 -165.43,-1399.79', {}),
    ('poly', 'service', 'concrete', '-181.96,-1392.00 -179.82,-1391.64 -166.96,-1390.04 -166.96,-1388.96 -180.00,-1390.39 -181.96,-1390.75', {}),
    ('line', 'walk', 'concrete', '-166.96,-1399.86 -164.29,-1397.36 -161.43,-1396.11', {'width': 0.8}),
    ('line', 'walk', 'concrete', '-163.93,-1397.00 -163.93,-1393.43', {'width': 0.6}),
    ('poly', 'patio', 'concrete', '-161.61,-1396.11 -158.00,-1396.29 -158.00,-1392.54 -161.25,-1393.07', {}),
    ('poly', 'parking', 'asphalt', '-129.12,-1478.80 -124.80,-1478.60 -121.60,-1474.60 -120.32,-1474.40 -119.52,-1464.60 -119.92,-1459.60 -120.60,-1458.00 -120.40,-1451.60 -135.80,-1451.52 -135.80,-1456.20 -138.40,-1458.00 -140.40,-1456.20 -141.20,-1453.60 -140.40,-1451.52 -151.68,-1452.00 -151.20,-1455.20 -150.40,-1458.40 -149.00,-1460.40 -148.80,-1462.00 -144.40,-1459.80 -142.88,-1459.92 -136.72,-1468.40 -136.56,-1471.76 -129.12,-1471.92', {'learn': True}),
    ('line', 'walk', 'concrete', '-142.20,-1477.40 -140.40,-1479.40 -137.60,-1480.40 -134.00,-1480.32 -130.40,-1479.60 -129.40,-1479.12', {'width': 1.3, 'learn': True}),
    ('poly', 'walk', 'concrete', '-143.92,-1475.52 -142.40,-1476.20 -140.40,-1474.40 -137.80,-1472.60 -136.56,-1471.60 -136.72,-1468.40 -138.40,-1469.80 -139.80,-1472.40 -141.20,-1474.00', {'learn': True}),
    ('poly', 'walk', 'brick', '-126.58,-1446.96 -120.23,-1446.69 -120.23,-1445.08 -124.65,-1444.85 -124.77,-1440.73 -127.15,-1440.62', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-140.00,-1439.46 -127.54,-1439.88 -121.38,-1440.54 -113.12,-1441.12 -113.12,-1436.50 -123.31,-1436.42 -135.04,-1435.92 -150.81,-1435.54 -150.81,-1437.08 -140.00,-1437.08', {'learn': True}),
    ('poly', 'lawn', 'turf', '-153.12,-1447.46 -146.92,-1447.27 -146.92,-1441.77 -152.54,-1441.50', {'learn': True}),
    ('poly', 'driveway', 'paver', '-124.27,-1435.15 -122.15,-1435.35 -119.85,-1432.08 -117.35,-1431.88 -113.69,-1432.46 -112.85,-1433.04 -112.85,-1422.65 -114.27,-1423.38 -117.92,-1423.23 -117.92,-1421.31 -119.85,-1422.08 -122.54,-1424.38 -123.69,-1427.08', {'learn': True}),
    ('poly', 'service', 'concrete', '-142.77,-1422.27 -137.77,-1422.46 -137.38,-1421.50 -132.77,-1421.50 -133.54,-1420.15 -142.96,-1420.15', {'learn': True}),
    ('poly', 'patio', 'concrete', '-153.62,-1425.08 -146.23,-1425.08 -146.08,-1420.92 -153.62,-1420.35', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-117.50,-1414.68 -115.77,-1414.23 -113.09,-1415.82 -112.95,-1409.68 -115.68,-1410.45 -117.50,-1410.45', {}),
    ('poly', 'driveway', 'concrete', '-117.59,-1395.82 -115.82,-1395.91 -113.09,-1397.27 -112.82,-1390.59 -115.82,-1392.05 -117.64,-1392.18', {}),
    ('poly', 'driveway', 'concrete', '-104.08,-1426.83 -101.08,-1426.42 -99.29,-1426.00 -99.17,-1421.83 -93.67,-1421.62 -92.62,-1417.04 -93.46,-1411.83 -95.33,-1410.50 -98.25,-1410.25 -98.33,-1408.58 -94.92,-1408.50 -95.96,-1405.58 -99.92,-1405.17 -103.88,-1405.58', {}),
    ('poly', 'walk', 'concrete', '-99.50,-1396.96 -96.67,-1396.96 -96.67,-1394.96 -99.50,-1394.96', {}),
    ('poly', 'driveway', 'brick', '-104.29,-1387.25 -96.92,-1386.92 -86.79,-1386.50 -86.67,-1389.67 -80.75,-1389.75 -80.12,-1382.25 -87.00,-1382.75 -95.33,-1383.83 -104.29,-1384.33', {}),
    ('poly', 'driveway', 'concrete', '-210.71,-1520.43 -207.14,-1521.14 -197.86,-1520.64 -194.64,-1519.82 -191.25,-1519.82 -190.00,-1519.29 -190.54,-1512.86 -192.32,-1503.57 -194.29,-1494.29 -197.68,-1494.82 -201.79,-1495.54 -211.61,-1495.54 -213.29,-1495.54 -212.50,-1507.57 -220.54,-1508.14 -224.64,-1508.39 -224.64,-1511.07 -219.86,-1510.54 -211.71,-1510.00', {'holes': ['-210.54,-1510.00 -205.00,-1510.29 -196.79,-1510.00 -196.96,-1506.79 -201.79,-1506.61 -210.54,-1506.79', '-211.07,-1501.61 -197.68,-1501.07 -197.86,-1500.18 -211.07,-1500.54'], 'learn': True}),
    ('poly', 'service', 'concrete', '-225.57,-1496.07 -211.61,-1495.18 -211.61,-1493.75 -225.00,-1494.82', {'learn': True}),
    ('poly', 'service', 'concrete', '-220.18,-1524.11 -210.54,-1523.64 -210.54,-1522.32 -220.29,-1522.86', {'learn': True}),
    ('poly', 'driveway', 'concrete', '-215.00,-1540.92 -198.33,-1539.96 -195.00,-1539.12 -187.50,-1539.96 -187.50,-1535.17 -195.42,-1534.33 -196.88,-1531.00 -198.75,-1530.17 -201.04,-1527.25 -202.50,-1526.62 -210.00,-1527.25 -212.08,-1528.92 -212.17,-1531.42 -215.62,-1531.62 -226.25,-1534.33 -231.25,-1534.54 -231.17,-1537.67 -227.50,-1537.46 -220.00,-1536.00 -215.62,-1535.58', {'learn': True}),
    ('poly', 'parking', 'concrete', '-215.5,-1567.6 -213.5,-1566.2 -213,-1568 -197.3,-1568 -198,-1577.5 -198.8,-1584.7 -209.4,-1597.2 -216,-1597.5 -217,-1586 -219,-1571.2', {'lift': [3.3, 3.3]}),
    ('poly', 'parking', 'concrete', '-211.5,-1541 -198.3,-1540 -197.5,-1556 -196.75,-1561.25 -197.3,-1568 -213,-1568 -210.7,-1557.5', {'lift': [0.1, 3.3], 'climb': '-205,-1540.5 -205,-1568'}),
    ('poly', 'parking', 'asphalt', '-242.73,-1623.09 -234.09,-1622.91 -234.36,-1615.64 -235.64,-1598.36 -238.18,-1587.27 -234.09,-1584.73 -235.91,-1567.91 -230.45,-1563.36 -232.00,-1552.91 -242.73,-1553.82 -250.91,-1556.09 -250.73,-1563.36 -249.55,-1571.09 -247.27,-1594.73 -244.55,-1611.09', {'learn': True}),
]
POOLS_BY_HAND = [
    ('roman', '-298.35,265.4 -294.05,265.4 -294,273.2 -298.3,273.2', {'end': 's', 'bulge': 1.1}, 'learn'),
    ('disc', '-299.4,274.2', {'radius': 0.7, 'spa': 1}, 'learn'),
    ('poly', '-272.7,367.4 -267.8,366.5 -265.4,376.9 -270.1,377.8', {'caged': 1}, 'learn'),
    ('disc', '-272.6,373.2', {'radius': 0.9, 'spa': 1, 'caged': 1}, 'learn'),
    ('spline', '-283.4,376.6 -281.6,374.8 -279.7,373.9 -278.3,375.6 -276.5,378.8 -275,381.6 -275.6,383 -277.4,383 -279.8,381.2 -281.6,379.2', {'caged': 1}, 'learn'),
    ('spline', '-266.3,384.1 -263.1,384.3 -262.7,387.5 -261.6,391.4 -262.6,393.4 -265.9,393.9 -266.4,389', {}, 'learn'),
    ('spline', '-300.5,360.3 -302.3,362 -301.5,365 -299.7,367.5 -296.5,369.5 -294.4,368.8 -293.9,367.0 -294.7,364.3 -297,361.6', {}, 'learn'),
    ('poly', '-313.2,337.1 -308.4,335.4 -305.9,342.8 -311.2,344.4', {}, 'learn'),
    ('poly', '-321.6,319.2 -313.5,317.8 -313,322 -321.3,323.1', {}, 'learn'),
    ('poly', '-203.75,352 -198.2,350.5 -197.1,354.8 -202.5,356.1', {}, 'learn'),
    ('poly', '-257.1,-1469.2 -251.2,-1469.1 -249.2,-1469.7 -247.6,-1467.4 -249.8,-1464.3 -257.1,-1464.8', {}, 'learn'),
    ('poly', '-253.6,-1490.6 -247.6,-1490.0 -247.9,-1486.5 -253.8,-1487.1', {}, 'learn'),
    ('poly', '-249.1,-1451.8 -244.4,-1451.7 -244.8,-1442.6 -249.5,-1442.8', {}, 'learn'),
    ('poly', '-259.5,-1422.6 -256.6,-1422.1 -257.3,-1412.4 -259.9,-1412.5', {'caged': 1}, 'learn'),
    ('spline', '-263.2,-1375.9 -262.3,-1377.4 -259.9,-1377.9 -258.2,-1378.2 -256.1,-1377.4 -254.4,-1376.2 -254.4,-1374.4 -255.8,-1373.2 -258.2,-1372.9 -260.5,-1373.6 -262.6,-1374.7', {}, 'learn'),
    ('poly', '-243.2,-1549.4 -236.6,-1549.5 -238.0,-1538.6 -244.5,-1539.2', {}, 'learn'),
    ('spline', '-165.83,-1433.67 -165.50,-1432.50 -164.50,-1431.60 -163.17,-1431.60 -162.00,-1432.67 -160.33,-1433.33 -159.00,-1434.33 -158.00,-1436.00 -157.93,-1437.50 -158.67,-1438.33 -160.33,-1438.33 -161.17,-1437.73 -161.83,-1436.67 -163.33,-1435.67 -165.00,-1434.83', {}, 'learn'),
    ('poly', '-158.47,-1451.17 -154.80,-1450.73 -155.47,-1442.90 -159.60,-1443.57', {}, 'learn'),
]

# What the reading got wrong, by a point inside it: seen on the photograph and the lidar, and left out.
WRONG = {'pool': '', 'sidewalk': '178,1158 183,1130 178,1142', 'paving': '-133,-1538 -120,-1526 -128.5,-1531 -112.5,-1519 -145.5,-1548.5 -143,-1546 -137.5,-1537', 'dock': ''}


def pairs(text):
    return np.array([[float(v) for v in word.split(',')] for word in text.split()]).reshape(-1, 2)


def made(kind, points, more):
    """A shape traced by hand: a polygon, a line with a width, a disc, a curve through its points, or a
    pool with one round end (four corners, the end between the last two)."""
    p = pairs(points)
    if kind == 'line':
        g = LineString(p).buffer(more['width'] / 2, cap_style=2, join_style=2)
    elif kind == 'disc':
        turn = np.linspace(0, 2 * np.pi, max(12, min(28, int(2 * math.pi * more['radius'] / 0.6))), endpoint=False)
        g = Polygon(p[0] + more['radius'] * np.column_stack([np.cos(turn), np.sin(turn)]))
    elif kind == 'spline':
        ring = np.vstack([p, p[:1]])
        knots, _ = splprep(ring.T, s=0, per=True)
        length = np.linalg.norm(np.diff(ring, axis=0), axis=1).sum()
        g = Polygon(np.column_stack(splev(np.linspace(0, 1, max(14, min(28, int(length / 0.7))), endpoint=False), knots)))
    elif kind == 'roman':
        a, b, c, d = p
        u, middle = (c - d) / np.linalg.norm(c - d), (c + d) / 2
        n = np.array([-u[1], u[0]])
        n = n if n @ (c - b) > 0 else -n
        arc = [middle + u * 0.36 * np.linalg.norm(c - d) * math.cos(k) + n * more['bulge'] * math.sin(k) for k in np.linspace(0, np.pi, 9)]
        g = Polygon([a, b, c, *arc, d])
    else:
        g = Polygon(p)
    return g.buffer(0).difference(unary_union([Polygon(pairs(h)) for h in more.get('holes', [])]))


def patches():
    """Every labelled piece of ground: its class and its outline."""
    for kind, text in PATCHES.items():
        for word in text.split():
            x, z, r = map(float, word.split(','))
            yield kind, Point(x, z).buffer(r)
    pools = [made(*p[:3]) for p in POOLS_BY_HAND if p[3:] == ('learn',)]
    basins = unary_union([p.buffer(0.3) for p in pools])
    for kind, use, surface, points, more in BY_HAND:
        if more.get('learn'):
            cover = surface if surface in CLASSES else 'paved'
            yield cover, made(kind, points, more).buffer(-0.25).difference(basins)
    for p in pools:
        yield 'pool', p.buffer(-0.35)


def samples():
    """The features of the cells of every patch, kept by the patch's outline."""
    path = WORK / 'patches.pkl'
    known = pickle.loads(path.read_bytes()) if path.exists() else {}
    rows = [(kind, g, (kind, g.wkt)) for kind, g in patches() if not g.is_empty]
    todo = {}
    for kind, g, key in rows:
        if key not in known:
            todo.setdefault((int(g.centroid.x // SIDE), int(g.centroid.y // SIDE)), []).append((g, key))
    for (bx, bz), wanted in sorted(todo.items()):
        f, known['names'] = features(layers(bx, bz))
        x0, z0 = bx * SIDE - PAD, bz * SIDE - PAD
        for g, key in wanted:
            a, b, c, d = g.bounds
            j, i = np.mgrid[max(0, int((b - z0) / CELL)):min(N, int((d - z0) / CELL) + 1), max(0, int((a - x0) / CELL)):min(N, int((c - x0) / CELL) + 1)]
            j, i = j.ravel(), i.ravel()
            inside = contains_xy(g, (i + 0.5) * CELL + x0, (j + 0.5) * CELL + z0)
            j, i = j[inside], i[inside]
            if len(j) > 250:
                some = np.random.default_rng(len(j)).choice(len(j), 250, False)
                j, i = j[some], i[some]
            known[key] = np.column_stack([v[j, i] for v in f])
    path.write_bytes(pickle.dumps(known))
    return [(kind, known[key]) for kind, g, key in rows if len(known[key])], known['names']


class Net:
    """Two small nets, averaged. Learned with scikit-learn, applied with numpy alone."""

    def __init__(self):
        with np.load(WORK / 'net.npz') as d:
            self.d = {k: d[k] for k in d.files}

    def __call__(self, x):
        out = 0
        z = standard(x, self.d['mean'], self.d['spread'], self.d['gaps'])
        for net in range(2):
            h = z
            for depth in range(3):
                h = h @ self.d[f'w{net}{depth}'].astype(np.float32) + self.d[f'b{net}{depth}'].astype(np.float32)
                if depth < 2:
                    np.maximum(h, 0, out=h)
            h = np.exp(h - h.max(1, keepdims=True))
            out = out + h / h.sum(1, keepdims=True)
        return out / 2


def standard(x, mean, spread, gaps):
    """Features about their mean, with a flag for each strength that is missing."""
    bad = np.isnan(x)
    z = np.clip((x - mean) / spread, -4, 4)
    z[bad] = 0
    return np.hstack([z, bad[:, gaps]]).astype(np.float32)


def learn():
    from sklearn.neural_network import MLPClassifier

    rows, names = samples()
    held = np.arange(len(rows)) % 5 == 0
    gaps = [i for i, n in enumerate(names) if n.startswith('int')]
    x = np.vstack([v for _, v in rows])
    y = np.concatenate([[CLASSES.index(kind)] * len(v) for kind, v in rows])
    patch = np.concatenate([[k] * len(v) for k, (_, v) in enumerate(rows)])
    weight = np.concatenate([[1 / math.sqrt(len(v))] * len(v) for _, v in rows])
    mean, spread = np.nanmean(x, 0), np.nanstd(x, 0) + 1e-6
    z, rng = standard(x, mean, spread, gaps), np.random.default_rng(1)

    def fit(use, seed):
        # Each patch counts by the root of its size and no class drowns another. An eighth of the
        # cells are shown without the lidar's strength, so that the net can do without it.
        w = weight * use
        for c in range(len(CLASSES)):
            w[y == c] /= math.sqrt(max(w[y == c].sum(), 1e-9))
        pick = rng.choice(len(y), 40000, p=w / w.sum())
        shown = z[pick].copy()
        blind = np.flatnonzero(rng.random(len(pick)) < 0.12)
        shown[np.ix_(blind, gaps)] = 0
        shown[np.ix_(blind, range(len(names), z.shape[1]))] = 1
        return MLPClassifier((40, 24), alpha=3e-3, batch_size=512, learning_rate_init=2e-3, max_iter=30, tol=0, n_iter_no_change=99, random_state=seed).fit(shown, y[pick])

    test = held[patch]
    trial = fit(~test, 3)
    guess = trial.predict(z[test])
    print('patches held back, cells right:', round(float((guess == y[test]).mean()), 3), {CLASSES[c]: round(float((guess[y[test] == c] == c).mean()), 2) for c in np.unique(y[test])})
    nets = [fit(np.ones(len(y)), seed) for seed in (1, 2)]
    weights = {f'{a}{i}{j}': v for i, n in enumerate(nets) for a, all_ in (('w', n.coefs_), ('b', n.intercepts_)) for j, v in enumerate(all_)}
    np.savez(WORK / 'net.npz', mean=mean, spread=spread, gaps=gaps, **weights)


# ---------------------------------------------------------------- the island as one raster


def mosaic(name, write=False):
    """One layer of the whole island: bytes, a row from the north, a column from the west."""
    path = MOSAIC / f'{name}.u8'
    size = (TALL, WIDE, 3) if name == 'rgb' else (TALL, WIDE)
    if not path.exists():
        MOSAIC.mkdir(parents=True, exist_ok=True)
        np.memmap(path, np.uint8, 'w+', shape=size).flush()
    return np.memmap(path, np.uint8, 'r+' if write else 'r', shape=size)


def squares():
    """The squares of the photograph that hold a part of the island or lie within 60 m of it."""
    names = sorted(p.stem for p in (aerial.AERIAL / '2023').glob('*.jpg'))
    found = [(int(s[:5]), int(s[5:])) for s in names]
    near = island().buffer(60)
    return [(bx, bz) for bx, bz in found if WEST <= bx * SIDE < EAST and NORTH <= bz * SIDE < SOUTH and near.intersects(box(bx * SIDE, bz * SIDE, bx * SIDE + SIDE, bz * SIDE + SIDE))]


def classify(wanted):
    """Fill the mosaic for these squares. Water more than 40 m out is not looked at."""
    net, inner, near = Net(), slice(RIM, -RIM), island().buffer(40)
    out = {name: mosaic(name, True) for name in BANDS}
    for bx, bz in wanted:
        a = layers(bx, bz)
        f = features(a)[0]
        j, i = np.mgrid[:SPAN, :SPAN] * CELL + CELL / 2
        here = contains_xy(near, bx * SIDE + i, bz * SIDE + j)
        chance = np.zeros((SPAN, SPAN, len(CLASSES)), np.float32)
        chance[here] = net(np.column_stack([v[inner, inner][here] for v in f]))
        j, i = int((bz * SIDE - NORTH) / CELL), int((bx * SIDE - WEST) / CELL)
        at = slice(j, j + SPAN), slice(i, i + SPAN)
        for k, name in enumerate(CLASSES):
            out[name][at] = (chance[:, :, k] * 255).astype(np.uint8)
        share = {
            'roof': smooth(a['roof'], 1) / (smooth(a['all'], 1) + 1e-3) * 255, 'cage': smooth(a['mid'], 2) / (smooth(a['all'], 2) + 1e-3) * 255,
            'top': cv2.medianBlur(a['top'].astype(np.float32), 3) * 10, 'strength': ground_strength(a), 'echo': np.nan_to_num(strength(a, 0.9))}
        for name, v in share.items():
            out[name][at] = np.clip(v, 0, 255).astype(np.uint8)[inner, inner]
        out['rgb'][at] = a['rgb'][inner, inner]
    return len(wanted)


class Window:
    """Every layer of the mosaic over one rectangle, 0 to 1, and shapes drawn on the same cells."""

    def __init__(self, x0, z0, x1, z1):
        i0, j0 = max(0, math.floor((x0 - WEST) / CELL)), max(0, math.floor((z0 - NORTH) / CELL))
        self.at = slice(j0, min(TALL, math.ceil((z1 - NORTH) / CELL))), slice(i0, min(WIDE, math.ceil((x1 - WEST) / CELL)))
        self.x0, self.z0 = WEST + i0 * CELL, NORTH + j0 * CELL
        self.size = self.at[0].stop - j0, self.at[1].stop - i0

    def __getattr__(self, name):
        if name not in (*BANDS, 'hard'):
            raise AttributeError(name)
        a = np.array(mosaic(name)[self.at], np.float32) if name != 'rgb' else np.array(mosaic(name)[self.at])
        a = a if name == 'rgb' else a / 10 if name == 'top' else a if name in ('strength', 'echo') else a / 255
        setattr(self, name, a)
        return a

    def draw(self, g):
        m = np.zeros(self.size, np.uint8)
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon' and not p.is_empty:
                for ring, value in ((p.exterior, 1), *((h, 0) for h in p.interiors)):
                    cv2.fillPoly(m, [np.round((np.array(ring.coords) - [self.x0, self.z0]) / CELL * 16 - 8).astype(np.int32)], value, shift=4)
        return m > 0

    def cells(self, points):
        q = ((np.asarray(points) - [self.x0, self.z0]) / CELL).astype(int)
        return q[:, 1].clip(0, self.size[0] - 1), q[:, 0].clip(0, self.size[1] - 1)


def disc(r):
    k = int(round(r / CELL))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))


def opened(m, r):
    return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, disc(r), borderValue=0) > 0


def closed(m, r):
    k = int(round(r / CELL)) + 1
    return (cv2.morphologyEx(np.pad(m.astype(np.uint8), k), cv2.MORPH_CLOSE, disc(r)) > 0)[k:-k, k:-k]


def grown(m, r):
    return cv2.dilate(m.astype(np.uint8), disc(r)) > 0


# ---------------------------------------------------------------- from cells to clean shapes


def contours(m, x0, z0, sigma=1.0):
    """The smoothed edge of a mask in scene metres, the longest first."""
    f = smooth(np.pad(m.astype(np.float32), 2), sigma)
    found = [np.column_stack([(c[:, 1] - 1.5) * CELL + x0, (c[:, 0] - 1.5) * CELL + z0]) for c in find_contours(f, 0.5) if len(c) > 8]
    return sorted(found, key=lambda c: -Polygon(c).area)


def bearing(u):
    return math.degrees(math.atan2(u[1], u[0])) % 180


def off(a, b, turn=180):
    """The smallest angle between two directions that repeat every `turn` degrees."""
    return (a - b + turn / 2) % turn - turn / 2


def grid_of(sides):
    """The one to three directions, a right angle counting as the same one, that most of the length runs in."""
    if not sides:
        return []
    a, w, found = np.array([s[0] % 90 for s in sides]), np.array([s[1] for s in sides], float), []
    whole, tries = w.sum(), np.arange(0, 90, 1.0)
    for _ in range(3):
        votes = [(w * np.exp(-0.5 * (off(a, t, 90) / 2.5) ** 2)).sum() for t in tries]
        best = tries[int(np.argmax(votes))]
        d = off(a, best, 90)
        near = np.abs(d) < 6
        if w[near].sum() < max(3, 0.12 * whole):
            break
        found.append((best + (d[near] * w[near]).sum() / w[near].sum()) % 90)
        w = np.where(np.abs(d) < 9, 0, w)
    return found


def meet(a, u, b, v):
    """Where two lines cross, or nothing if they are nearly parallel."""
    d = u[0] * v[1] - u[1] * v[0]
    if abs(d) <= 0.25:
        return None
    k = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / d
    return a[0] + k * u[0], a[1] + k * u[1]


def along(a, b):
    """The unit step from one point to another."""
    x, z = b[0] - a[0], b[1] - a[1]
    d = math.hypot(x, z) + 1e-9
    return x / d, z / d


def miss(corners, raw):
    p = Polygon(corners)
    return p.symmetric_difference(raw).area if p.is_valid else 1e9


def signed(p):
    x, z = np.asarray(p).T
    return float(np.sum(x * np.roll(z, -1) - np.roll(x, -1) * z)) / 2


def pruned(corners, raw, cost):
    """Take corners or whole sides away while each one gone costs less than `cost` square metres."""
    v = [(float(x), float(z)) for x, z in corners]
    v = v if signed(v) > 0 else v[::-1]
    known = {}

    def price(a, b, c, sign):
        """What it costs to take the triangle a, b, c out (or in, by its turn) of the shape."""
        area = sign * ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
        if abs(area) < 1e-6:
            return 0
        if abs(area) > 40:                          # far too large to go, whatever it covers
            return 1e6
        inside = Polygon((a, b, c)).intersection(raw).area
        return abs(area) - 2 * inside if area > 0 else 2 * inside - abs(area)

    while len(v) > 3:
        n, best = len(v), (1e9, None)
        for k in range(n):
            a, b, c, d = v[k - 1], v[k], v[(k + 1) % n], v[(k + 2) % n]
            key = a, b, c
            if key not in known:
                known[key] = price(a, b, c, -1)
            if known[key] < best[0]:
                best = known[key], key, k, None
            key = a, b, c, d
            if key not in known:
                m = meet(b, along(a, b), c, along(d, c))
                near = m is not None and math.hypot(m[0] - (b[0] + c[0]) / 2, m[1] - (b[1] + c[1]) / 2) < 3
                known[key] = (price(b, m, c, 1), m) if near else (1e9, None)
            if known[key][0] < best[0]:
                best = known[key][0], key, k, known[key][1]
        if best[0] >= cost * (1 if n <= 32 else 4):
            break
        _, key, k, m = best
        less = [p for j, p in enumerate(v) if j != k] if m is None else [m if j == k else p for j, p in enumerate(v) if j != (k + 1) % n]
        if Polygon(less).is_valid:
            v = less
        else:
            known[key] = 1e9 if m is None else (1e9, None)
    return [np.array(p) for p in v]


def refit(corners, edge, grid):
    """Lay each side along the outline nearest it, turned to a main direction where it nearly has one."""
    a = np.array(corners)
    b = np.roll(a, -1, 0)
    n, length = len(a), np.linalg.norm(b - a, axis=1)
    u = (b - a) / (length[:, None] + 1e-9)
    t = np.clip(((edge[:, None] - a[None]) * u[None]).sum(2), 0, length[None])
    own = np.linalg.norm(edge[:, None] - (a[None] + t[..., None] * u[None]), axis=2).argmin(1)
    t, sides = t[np.arange(len(edge)), own], []
    for k in range(n):
        inset = min(0.35, length[k] * 0.2)
        q = edge[(own == k) & (t > inset) & (t < length[k] - inset)]
        c, d = q.mean(0) if len(q) > 2 else (a[k] + b[k]) / 2, u[k]
        if len(q) > 5 and length[k] > 1:
            v = np.linalg.svd(q - c, full_matrices=False)[2][0]
            v = v if v @ d > 0 else -v
            d = v if v @ d > 0.95 else d
        limit = 11 if length[k] >= 2.5 else 14 if length[k] >= 1 else 0
        turns = sorted((abs(off(bearing(d), g + q)), g + q) for g in grid for q in (0, 90))
        if turns and turns[0][0] < limit:
            r = math.radians(turns[0][1])
            w = np.array([math.cos(r), math.sin(r)])
            d = w if w @ d > 0 else -w
        sides.append((c, d))
    out = []
    for k in range(n):
        (p, u0), (q, u1) = sides[k - 1], sides[k]
        m = meet(p, u0, q, u1)
        if m is not None and math.hypot(m[0] - a[k][0], m[1] - a[k][1]) < 0.9:
            out.append(np.array(m))
            continue
        p, q = p + ((a[k] - p) @ u0) * u0, q + ((a[k] - q) @ u1) * u1
        out += [(p + q) / 2] if np.linalg.norm(p - q) < 0.35 else [p, q]
    return out


def whole(g):
    """The largest polygon of whatever a repair left."""
    g = g if g.is_valid else g.buffer(0)
    return max((p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon'), key=lambda p: p.area, default=Polygon())


def tidy(edge, grid=(), cost=0.35, tolerance=0.22):
    """A dense outline as a clean polygon: few corners, straight sides, square where it nearly is."""
    edge = edge[:-1] if np.allclose(edge[0], edge[-1]) else edge
    raw = whole(Polygon(edge)).simplify(0.05)
    if raw.is_empty or len(edge) < 8:
        return None
    v = pruned(np.array(raw.simplify(tolerance).exterior.coords)[:-1], raw, cost)
    for _ in range(3):
        sides = [(bearing(b - a), np.linalg.norm(b - a)) for a, b in zip(v, v[1:] + v[:1])]
        main = grid_of([s for s in sides if s[1] > 1.8])
        main += [g for g in grid if all(abs(off(d, g, 90)) > 5 for d in main)]
        p = whole(Polygon(refit(v, edge, main)))
        if p.is_empty:
            break
        w = pruned(np.array(p.exterior.coords)[:-1], raw, cost * 0.7)
        if miss(w, raw) > 1.6 * miss(v, raw) + 0.6:
            break
        v = w
    return whole(Polygon(v))


def despurred(g, r):
    """A polygon without its thin spurs, slivers and nicks, its corners kept."""
    q = whole(g.buffer(r * 0.6, join_style=2, mitre_limit=1.6).buffer(-r * 0.6, join_style=2))
    q = whole(q.buffer(-r, join_style=2).buffer(r, join_style=2, mitre_limit=1.6))
    return whole(q.simplify(0.1)) if not q.is_empty else q


def shapes(m, x0, z0, grid=(), least=4.0, hole=1.6, cost=0.34):
    """The pieces of a mask as clean polygons with their holes."""
    found, parts = [], label(m, connectivity=1)
    for k in range(1, parts.max() + 1):
        q = parts == k
        if q.sum() * CELL**2 < least:
            continue
        edges = contours(q, x0, z0)
        if not edges:
            continue
        body = tidy(edges[0], grid, cost * min(2.5, max(1, math.sqrt(Polygon(edges[0]).area / 90))), 0.16)
        for c in edges[1:] if body is not None else []:
            gap = tidy(c, grid, cost, 0.16) if Polygon(c).area >= hole else None
            if gap is not None and gap.area > hole * 0.8:
                body = whole(body.difference(gap))
        if body is not None and not body.is_empty:
            found.append(body)
    return found


def strips(m, x0, z0, least=1.2):
    """A thin mask as straight strips: centre line, width and the number of the network it belongs to."""
    if not m.any():
        return []
    middle, nets = skeletonize(m), label(m, connectivity=2)
    half = cv2.distanceTransform(np.pad(m.astype(np.uint8), 1), cv2.DIST_L2, 5)[1:-1, 1:-1] * CELL
    beside = cv2.filter2D(middle.astype(np.uint8), -1, np.ones((3, 3), np.uint8), borderType=cv2.BORDER_CONSTANT) * middle - middle
    joints = middle & (beside >= 3)
    ends, parts, found = np.argwhere(joints), label(middle & ~joints, connectivity=2), []
    for k, box_ in enumerate(nd.find_objects(parts), 1):
        cells = {(int(j) + box_[0].start, int(i) + box_[1].start) for j, i in np.argwhere(parts[box_] == k)}
        if len(cells) < 4:
            continue

        def beside_(c):
            return [(c[0] + j, c[1] + i) for j in (-1, 0, 1) for i in (-1, 0, 1) if (j or i) and (c[0] + j, c[1] + i) in cells]

        path = [next((c for c in sorted(cells) if len(beside_(c)) <= 1), min(cells))]
        seen = set(path)
        while True:
            onward = [c for c in beside_(path[-1]) if c not in seen]
            if not onward:
                break
            path.append(min(onward, key=lambda c: abs(c[0] - path[-1][0]) + abs(c[1] - path[-1][1])))
            seen.add(path[-1])
        width = 2 * np.median([half[c] for c in path[1:-1]] or [half[path[0]]]) - 0.1
        for end in (0, -1):
            if len(ends):
                d = np.abs(ends - np.array(path[end])).max(1)
                if d.min() <= 1:
                    path.insert(0 if end == 0 else len(path), tuple(ends[d.argmin()]))
        line = LineString([((i + 0.5) * CELL + x0, (j + 0.5) * CELL + z0) for j, i in path])
        if line.length >= least:
            found.append((line.simplify(0.22), max(0.6, min(width, 2.4)), int(nets[path[len(path) // 2]])))
    return found


def drawn_out(line, body, roof, reach=1.8):
    """A walk carried on at both ends to the paving or the wall it leads to."""
    at = [np.array(p) for p in line.coords]
    for end, before in ((0, 1), (-1, -2)):
        u = (at[end] - at[before]) / (np.linalg.norm(at[end] - at[before]) + 1e-9)
        for d in np.arange(0, reach, 0.2):
            p = at[end] + d * u
            if body.distance(Point(p)) < 0.05 or roof([p])[0]:
                at[end] = p + 0.2 * u
                break
    return LineString(at)


def overlap(a, b):
    return a.intersection(b).area / max(a.union(b).area, 0.01)


def scaled(p, area):
    k = math.sqrt(area / max(p.area, 0.1))
    return affinity.scale(p, k, k, origin='centroid')


def harmonics(edge, order, n):
    """A closed outline as its first few harmonics, which is how a freeform pool is drawn."""
    edge = edge[:-1] if np.allclose(edge[0], edge[-1]) else edge
    loop = np.vstack([edge, edge[:1]])
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1))])
    t = np.linspace(0, d[-1], 128, endpoint=False)
    f = np.fft.fft(np.interp(t, d, loop[:, 0]) + 1j * np.interp(t, d, loop[:, 1])) / 128
    w = sum(f[k] * np.exp(2j * np.pi * k * np.arange(n) / n) for k in range(-order, order + 1))
    return np.column_stack([w.real, w.imag])


def rounded(corners, ends):
    """A rectangle, corners in order from a short side, with one or both short ends drawn as an arc."""
    e, width = corners, np.linalg.norm(corners[1] - corners[0])
    along, out = (e[2] - e[1]) / np.linalg.norm(e[2] - e[1]), []
    for k, (a, b, way) in enumerate(((e[0], e[1], -1), (e[2], e[3], 1))):
        if ends in (k, 2):
            middle, across, t = (a + b) / 2 - way * along * width * 0.32, (b - a) / width, np.linspace(0, np.pi, 9)
            out += [middle - across * width / 2 * math.cos(s) + way * along * width * 0.45 * math.sin(s) for s in t]
        else:
            out += [a, b]
    return whole(Polygon(out))


def fit_pool(m, x0, z0):
    """The clean shape that covers a pool's cells best: a rectangle, round ends, a free or an angular form."""
    edges = contours(m, x0, z0, 0.8)
    raw = whole(Polygon(edges[0])) if edges else Polygon()
    if raw.area < 2.0:
        return None
    edge, frame = np.array(raw.exterior.coords), raw.minimum_rotated_rectangle
    turned = [scaled(affinity.rotate(frame, t, origin='centroid'), raw.area) for t in range(-6, 7, 2)]
    square = max(turned, key=lambda p: overlap(p, raw))
    e = np.array(square.exterior.coords)[:4]
    if np.linalg.norm(e[1] - e[0]) > np.linalg.norm(e[2] - e[1]):
        e = np.roll(e, -1, axis=0)
    tries = [('rectangle', square, 0)]
    tries += [('round end', scaled(rounded(e, k), raw.area), 0.02) for k in (0, 1, 2)]
    tries += [('free', whole(Polygon(harmonics(edge, 3, 22))), 0.06), ('free', whole(Polygon(harmonics(edge, 6, 28))), 0.09)]
    angular = tidy(edge, (), 0.6, 0.4)
    if angular is not None and 5 <= len(angular.exterior.coords) - 1 <= 9:
        v = np.array(angular.exterior.coords)[:-1]
        turns = [abs(off(bearing(c - b) - bearing(b - a), 0, 45)) for a, b, c in zip(np.roll(v, 1, 0), v, np.roll(v, -1, 0))]
        if np.mean(np.array(turns) < 9) > 0.8:
            tries.append(('angular', angular, 0.02 + 0.005 * len(v)))
    name, p, _ = max(tries, key=lambda t: overlap(t[1], raw) - t[2])
    return {'shape': name, 'ground': p, 'fit': round(overlap(p, raw), 3)}


# ---------------------------------------------------------------- the streets


PUBLIC = ('residential', 'tertiary', 'secondary', 'tertiary_link', 'secondary_link', 'unclassified')


def mapped(kind):
    """OpenStreetMap's features of one kind, from features-2026.json, in scene metres."""
    for f in json.loads((C.DATA / 'features-2026.json').read_text())['features']:
        if f['kind'] == kind and f['shape'] != 'point':
            yield f, C.metres(f['at'])


def centre_lines(kinds):
    """The mapped streets, their pieces joined end to end."""
    named = {}
    for f, at in mapped('road'):
        tags = f['tags']
        if tags.get('highway') in kinds and not tags.get('bridge'):
            named.setdefault((tags.get('name'), tags['highway'], tags.get('oneway')), []).append(LineString(at))
    for pieces in named.values():
        joined = linemerge(pieces) if len(pieces) > 1 else pieces[0]
        yield from getattr(joined, 'geoms', [joined])


def stations(line, step=1.0):
    n = max(2, int(line.length / step) + 1)
    return np.array([line.interpolate(d).coords[0] for d in np.linspace(0, line.length, n)])


def across(p):
    """The unit normal at each station, to the left of the way seen on the map."""
    t = np.gradient(p, axis=0)
    t = np.column_stack([nd.gaussian_filter1d(t[:, k], 2, mode='nearest') for k in (0, 1)])
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    return np.column_stack([-t[:, 1], t[:, 0]])


def read_at(name, q):
    """A layer of the mosaic at points, 0 to 1, bilinear. Only the cells asked for are read from disk."""
    i, j = (np.clip((q[..., k] - at) / CELL - 0.5, 0, most - 1.001) for k, at, most in ((0, WEST, WIDE), (1, NORTH, TALL)))
    a, i0, j0 = mosaic(name), i.astype(int), j.astype(int)
    u, v = i - i0, j - j0
    return ((a[j0, i0] * (1 - u) + a[j0, i0 + 1] * u) * (1 - v) + (a[j0 + 1, i0] * (1 - u) + a[j0 + 1, i0 + 1] * u) * v) / 255


def runs(ok):
    e = np.flatnonzero(np.diff(np.concatenate([[0], ok.astype(int), [0]])))
    return list(zip(e[::2], e[1::2]))


def bridged(ok, limit):
    ok = ok.copy()
    for a, b in runs(~ok):
        if a > 0 and b < len(ok) and b - a <= limit:
            ok[a:b] = True
    return ok


def middling(a, k):
    """A running median that skips what is missing."""
    v = np.lib.stride_tricks.sliding_window_view(np.pad(a, k // 2, constant_values=np.nan), k)
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')
        return np.nanmedian(v, 1)


def curbs_of(p):
    """Where a street ends on either side: offsets a station, and where they were read. First the asphalt,
    then what hard ground lies between it and the grass: a gutter, or the shoulder beyond a painted line."""
    n, reach = across(p), np.arange(-15, 15.01, 0.1)
    q = p[:, None] + reach[None, :, None] * n[:, None]
    a = nd.uniform_filter1d(read_at('asphalt', q) * (read_at('strength', q) < (TAR + 12) / 255), 5, axis=0, mode='nearest') > 0.5
    hard = nd.uniform_filter1d(read_at('hard', q), 3, axis=0, mode='nearest') > 0.5
    middle, edges, beyond = len(reach) // 2, np.full((2, len(p)), np.nan), np.full((2, len(p)), np.nan)
    for s, row in enumerate(a):
        near = np.arange(middle - 25, middle + 26)
        near = near[row[near]]
        if not len(near):
            continue
        lo = hi = near[np.argmin(abs(near - middle))]
        while lo > 0 and row[max(lo - 6, 0):lo].any():
            lo -= 1
        while hi < len(reach) - 1 and row[hi + 1:hi + 7].any():
            hi += 1
        edges[0, s] = reach[lo] if lo > 8 else np.nan
        edges[1, s] = reach[hi] if hi < len(reach) - 9 else np.nan
        for side, at, way in ((0, lo, -1), (1, hi, 1)):
            soft = [k for k in range(34) if not hard[s, np.clip(at + way * np.arange(k, k + 6), 0, len(reach) - 1)].any()]
            beyond[side, s] = 0.1 * soft[0] if soft else np.nan
    out = []
    for side, usual in ((0, -3.5), (1, 3.5)):
        half = np.nanmedian(edges[side]) if (~np.isnan(edges[side])).any() else usual
        e = np.where(np.abs(edges[side] - half) > 2.2, np.nan, edges[side])
        e = np.where(np.abs(e - middling(e, 25)) > 0.45, np.nan, e)
        m, read = middling(e, 13), bridged(~np.isnan(e), 14)
        m = np.where(np.isnan(m), middling(e, 41), m)
        read &= ~np.isnan(m)
        more = middling(beyond[side], 41)
        m = m + (-1 if side == 0 else 1) * np.where(np.isnan(more), 0, more)
        out.append((nd.gaussian_filter1d(np.where(np.isnan(m), half, m), 3, mode='nearest'), read, e))
    return out


def sidewalk_of(p, n, curb, way):
    """The sidewalk beyond one curb: the steadiest paved band 1 to 2 m wide, found by dynamic programming."""
    d = np.arange(0.3, 10.5, 0.1)
    q = p[:, None] + (curb[:, None] + way * d[None])[:, :, None] * n[:, None]
    b = np.where(read_at('roof', q) > 0.4, 0, read_at('hard', q))
    c = np.zeros(b.shape)
    for half in (6, 9):                             # a walk of 1.3 m, and one of 1.9 m
        inside = nd.uniform_filter1d(b, 2 * half + 1, axis=1, mode='constant')
        c = np.maximum(c, inside - sum(np.roll(b, s * (half + k), 1) for s in (-1, 1) for k in (3, 5)) / 4)
    c[:, d < 1.7] = c[:, -15:] = 0                  # what is nearer the curb is its gutter
    score = nd.uniform_filter1d(c, 9, axis=0, mode='nearest')
    best, back = -score, np.zeros(score.shape, np.int8)
    for s in range(1, len(p)):
        step = np.stack([np.roll(best[s - 1], 1) + 0.06, best[s - 1], np.roll(best[s - 1], -1) + 0.06])
        step[0, 0] = step[2, -1] = 9e9
        k = step.argmin(0)
        back[s] = k - 1
        best[s] = best[s] + step.min(0)
    path, i = np.zeros(len(p), int), int(best[-1].argmin())
    for s in range(len(p) - 1, -1, -1):
        path[s] = i
        i = int(np.clip(i + back[s][i], 0, len(d) - 1))
    sure = bridged(nd.uniform_filter1d(score[np.arange(len(p)), path], 15, mode='nearest') > 0.3, 26)
    offset = nd.gaussian_filter1d(nd.median_filter(d[path], 15, mode='nearest'), 4, mode='nearest')
    read = [(lo, hi) for lo, hi in runs(sure) if hi - lo >= 11 and (c[np.arange(lo, hi), path[lo:hi]] > 0.3).any()]
    # Between two stretches at one distance from the curb the sidewalk runs on, under trees or across a drive.
    for (a, b_), (e, f) in zip(read, read[1:]):
        if e - b_ < 60 and abs(offset[b_ - 1] - offset[e]) < 0.7:
            o = np.linspace(offset[b_ - 1], offset[e], e - b_ + 2)
            k = np.arange(b_ - 1, e + 1)
            yield p[k] + (curb[k] + way * o)[:, None] * n[k], 1.5, 0.0
    for lo, hi in read:
        good = c[np.arange(lo, hi), path[lo:hi]] > 0.3
        profile = np.mean([np.interp(offset[s] + np.arange(-1.6, 1.61, 0.1), d, b[s], left=0) for s in np.arange(lo, hi)[good]], 0)
        width = float(np.clip((profile > 0.5 * profile.max()).sum() * 0.1, 1.0, 2.2))
        yield p[lo:hi] + (curb[lo:hi] + way * offset[lo:hi])[:, None] * n[lo:hi], width, float(good.mean())


def ribbon(p, n, left, right):
    """The ground between two offsets of a line of stations."""
    a, b = p + left[:, None] * n, p + right[:, None] * n
    quads = [Polygon([a[i], a[j], b[j], b[i]]).buffer(0.02) for i, j in ((i, min(i + 3, len(p) - 1)) for i in range(0, len(p) - 1, 3))]
    return unary_union([q for q in quads if q.is_valid])


def streets():
    """Curb lines, sidewalks and the ground the public carriageways cover, for the whole island."""
    curbs, walks, ground, near = [], [], [], island().buffer(40)
    for line in (part for whole_ in centre_lines(PUBLIC) for part in pieces(whole_.intersection(near), 12)):
        p = stations(line)
        n, sides = across(p), curbs_of(p)
        ground.append(ribbon(p, n, sides[0][0], sides[1][0]))
        for (offset, read, seen), way in zip(sides, (-1, 1)):
            for lo, hi in runs(read):
                if hi - lo >= 12:
                    curbs.append({'line': LineString(p[lo:hi] + offset[lo:hi, None] * n[lo:hi]).simplify(0.06), 'read': round(float(np.mean(~np.isnan(seen[lo:hi]))), 2)})
            walks += [{'line': LineString(q).simplify(0.06), 'width': round(width, 1), 'read': round(good, 2)} for q, width, good in sidewalk_of(p, n, offset, way)]
    road = unary_union(ground).buffer(0.6, join_style=2).buffer(-0.6, join_style=2)
    # A curb read on one street ends where the next street's asphalt begins, and a sidewalk is not on any.
    road = road.simplify(0.05)
    inner, outer = road.buffer(-0.35), road.buffer(0.4)
    curbs = [{**c, 'line': g} for c in curbs for g in pieces(c['line'].difference(clip_by_rect(inner, *c['line'].buffer(1).bounds)), 6)]
    walks = [{**s, 'line': g} for s in walks for g in pieces(s['line'].difference(clip_by_rect(outer, *s['line'].buffer(1).bounds)), 6)]
    READ.mkdir(parents=True, exist_ok=True)
    (READ / 'streets.pkl').write_bytes(pickle.dumps({'curbs': curbs, 'walks': walks, 'road': road}))
    print(len(curbs), 'curb lines,', round(sum(c['line'].length for c in curbs) / 1000, 1), 'km;', len(walks), 'sidewalks,', round(sum(s['line'].length for s in walks) / 1000, 1), 'km')


def pieces(g, least):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'LineString' and p.length >= least]


# ---------------------------------------------------------------- lot by lot


def parcels():
    """The lots: outline and kind of use. Condominiums stacked on one outline are one lot."""
    lots = {}
    for p in json.loads((C.CACHE / 'county-parcels.json').read_text())['parcels']:
        for ring in p['rings']:
            q = C.metres(ring)
            g = Polygon(q).buffer(0) if len(q) > 2 else Polygon()
            if not g.is_empty:
                lot = lots.setdefault((round(g.centroid.x, 1), round(g.centroid.y, 1)), {'ground': g, 'code': p['DOR_CODE'] or '', 'pins': []})
                lot['pins'].append(p['STRAP'])
    return [{'key': f'{x * 10:.0f} {z * 10:.0f}', **lot} for (x, z), lot in lots.items()]


def county_says():
    """What the County counts on each lot: pools, spas, screens and paving."""
    said = {}
    for line in (C.CACHE / 'county-records.jsonl').read_text().splitlines():
        r = json.loads(line)
        for e in r.get('extras') or []:
            what, n = e['what'], said.setdefault(r['pin'], {'pool': 0, 'spa': 0, 'screen': 0, 'paver': 0, 'asphalt': 0, 'dock': 0})
            n['pool'] += 'POOL' in what
            n['spa'] += 'SPA' in what.split()
            n['screen'] += ('SCREENED' in what and 'POOL' in what) or 'SCREEN ENCL' in what or 'SCR/' in what
            n['paver'] += 'PAVERS' in what
            n['asphalt'] += 'ASPHALT' in what
            n['dock'] += 'DOCK' in what or 'BOATPORT' in what
    return said


def sunlit(w, m):
    """The color of a surface in the sun: the middle of its brighter cells, with nothing standing over them."""
    m = m & (w.top < 1.2) & (w.roof < 0.3)
    c = w.rgb[m].astype(float)
    if len(c) < 12:
        return None
    light = c.sum(1)
    c = c[light > 0.72 * np.percentile(light, 85)]
    return np.median(c, 0) if len(c) >= 8 else None


def hexed(c):
    return '#%02x%02x%02x' % tuple(int(round(max(0, min(255, v)))) for v in c)


def leafy(w):
    """Green in the sun, by its color alone: no stone or tar is."""
    red, green, blue = np.moveaxis(w.rgb.astype(np.float32), 2, 0)
    return (red + green + blue > 230) & (green >= red) & (blue < 0.72 * green) & (w.top < 1.2)


def sharpened(w, hard):
    """The chance of paving or planking, its edges drawn by the lidar. The classifier looks at a neighborhood and
    blurs a narrow walk, but the strength of the ground return changes from grass to concrete within a
    cell, and by how much is read lot by lot where both lie in the open. Under a crown the photograph
    says nothing and the strength alone decides: leaves and soil send back as much as grass does. A pale
    stone deck does so too, and worn grass beside a street as little as concrete, so where the photograph shows
    pale ground or green grass in the sun the classifier keeps its say."""
    s, known, open_ = w.strength, w.strength > 12, w.top < 1.2
    grass, paved = s[known & open_ & (w.grass > 0.93)], s[known & open_ & (w.paved > 0.93) & (w.roof < 0.1)]
    a = np.clip(np.median(grass), LAWN - 14, LAWN + 14) if len(grass) > 150 else LAWN
    paved = paved[paved < a - 8]
    b = np.clip(np.median(paved), STONE - 20, STONE + 14) if len(paved) > 80 else STONE
    says = np.clip(((a + b) / 2 - s) / (a - b) * 9, -4.5, 4.5) * known
    rgb = w.rgb.astype(np.float32)
    light = rgb.sum(2)
    pale = (light > 430) & (rgb[:, :, 0] - rgb[:, :, 2] < 0.085 * light) & (rgb[:, :, 1] <= rgb[:, :, 0] + 2) & open_
    says = np.where(pale & (hard > 0.5), np.maximum(says, 0), says)
    green = leafy(w)
    hard, says = np.where(green, np.minimum(hard, 0.05), hard), np.where(green, np.minimum(says, 0), says)
    prior = np.clip(np.log((hard + 0.01) / (1.01 - hard)), -4, 4)
    crown = np.clip((w.top - 1.2) / 1.3, 0, 1)
    prior = np.where(known, 0.55 - 0.45 * crown, 1 - 0.6 * crown) * prior - np.where(known, 0, 2.4 * crown)
    return 1 / (1 + np.exp(-(prior + says - 2.0 * w.bare * open_)))


def synthetic(w):
    """Artificial grass: as green as a lawn in the photograph and as dark as asphalt to the lidar."""
    green = np.clip(w.turf + np.maximum(w.grass, leafy(w)) * ((w.strength > 12) & (w.strength < 172)), 0, 1)
    return opened(closed((smooth(green, 1) > 0.45) & (w.top < 1.2), 0.4), 0.8)


def harden(square):
    """The chance of hard ground over one square, for the reading of the sidewalks."""
    x0, z0 = square[0] * SIDE, square[1] * SIDE
    w = Window(x0 - PAD, z0 - PAD, x0 + SIDE + PAD, z0 + SIDE + PAD)
    j, i = int((z0 - NORTH) / CELL), int((x0 - WEST) / CELL)
    hard = sharpened(w, np.clip(w.paved + w.asphalt, 0, 1))
    mosaic('hard', True)[j:j + SPAN, i:i + SPAN] = (hard[j - w.at[0].start:, i - w.at[1].start:][:SPAN, :SPAN] * 255).astype(np.uint8)


def split(m, r=1.5):
    """A mask cut at its necks: each cell goes with the nearest broad part, a long passage stays by itself."""
    cores = label(opened(m, r), connectivity=1)
    if cores.max() < 2:
        return [m]
    far, at = nd.distance_transform_edt(cores == 0, return_indices=True)
    own = np.where(far * CELL < r + 0.5, cores[tuple(at)], 0) * m
    rest = label(m & (own == 0), connectivity=1)
    out = [own == k for k in range(1, cores.max() + 1)]
    for k in range(1, rest.max() + 1):
        q = rest == k
        if q.sum() * CELL**2 >= 6:
            out.append(q)
        else:                                       # too small to stand alone: back to a neighbor
            beside = own[grown(q, 0.3) & (own > 0)]
            if len(beside):
                out[np.bincount(beside).argmax() - 1] |= q
    return out


def screened(w, mine, said, grid, built):
    """The pool screens over a lot, and the cells beneath them that send nothing back. A screen is a thin
    sheet 2 to 9 m up that lets a part of the beam through to the deck, but the water returns none of it.
    The lidar's own classes call half of the screens buildings, so what tells one is the returns from
    below it, together with water seen in the photograph or a screen in the County's record."""
    none = [], np.zeros(w.size, bool)
    seen = opened((w.pool > 0.5) & mine, 0.6)
    if seen.sum() * CELL**2 < 5 and not said.get('screen'):
        return none
    x1, z1 = w.x0 + w.size[1] * CELL, w.z0 + w.size[0] * CELL
    p = K.load(w.x0, w.z0, x1, z1)
    p = {k: v[p['c'] != 7] for k, v in p.items()}
    j, i = w.cells(np.column_stack([p['x'], p['z']]))
    k, floor = j * w.size[1] + i, np.isin(p['c'], (2, 20))

    def tally(m, v=None):
        return np.bincount(k[m], weights=None if v is None else v[m], minlength=mine.size).reshape(w.size)

    up = p['y'] - filled(ratio(tally(floor, p['y']), tally(floor), 4)).ravel()[k]
    high = (up > 2.1) & (up < 9)
    n = smooth(tally(high), 2.5) + 1e-6
    mean = smooth(tally(high, up), 2.5) / n
    rough = np.sqrt(np.maximum(smooth(tally(high, up * up), 2.5) / n - mean**2, 0))
    sheet, below = (n > 0.02) & (rough < 0.45), smooth(tally(up < 1.2), 1.3)
    share = smooth(tally(up < 1.2), 1.5) / (smooth(tally(up < 99), 1.5) + 1e-6)
    thin = opened(closed(sheet & (share > 0.06), 0.7), 1.2) & mine
    solid = opened((w.roof > 0.5) & (share < 0.02), 1.0)
    water = label(opened(closed((smooth(w.pool, 1) > 0.5) & mine & closed(sheet, 0.6), 0.5), 0.6), connectivity=1)
    out = np.zeros(w.size, bool)
    for part in range(1, water.max() + 1):
        q = water == part
        if q.sum() * CELL**2 > 5 and thin[grown(q, 1.4) & ~q].mean() > (0.12 if said.get('screen') else 0.35):
            out |= q
    # Water under a screen is a clean hole in the returns from below, with deck all round it.
    holes, basin = label(opened(mine & (share < 0.04), 0.7), connectivity=1), np.zeros(w.size, bool)
    for part in range(1, holes.max() + 1):
        q = holes == part
        ring = grown(q, 1.2) & ~q
        if built[q].mean() > 0.4 and w.pool[q].mean() < 0.4:
            continue                                # the roof of the house, whose eaves let some of the beam by
        if 7 < q.sum() * CELL**2 < 160 and (share > 0.06)[ring].mean() > 0.75 and (sheet & (share > 0.06))[ring].mean() > 0.4:
            basin |= q
    out |= basin
    solid &= ~basin
    parts = label(closed(thin | out, 0.8), connectivity=1)
    if not out.any() and said.get('screen') and parts.max():        # dark water that the photograph does not show
        largest = np.bincount(parts.ravel())[1:].argmax() + 1
        out |= (parts == largest) & ((parts == largest).sum() * CELL**2 > 25)
    cages, dry = [], np.zeros(w.size, bool)
    for part in np.unique(parts[out & (parts > 0)]):
        q = opened(parts == part, 0.8)
        edges = contours(q, w.x0, w.z0)
        raw = whole(Polygon(edges[0])) if edges else Polygon()
        if not 12 < raw.area < 500:
            continue
        # A screen is a frame of straight beams that ends at the house: the rectangle round what was
        # seen, less the house itself, unless that is far more than was seen.
        side = np.array(raw.simplify(0.45).exterior.coords)
        own = grid_of([(bearing(b - a), np.linalg.norm(b - a)) for a, b in zip(side, side[1:]) if np.linalg.norm(b - a) > 2])
        framed = [(affinity.rotate(box(*affinity.rotate(raw, -g, origin=(0, 0)).bounds), g, origin=(0, 0)), extra) for g, extra in [(g, 1.0) for g in grid] + [(g, 1.07) for g in own[:1]]]
        frame = min(framed, key=lambda f: f[0].area * f[1])[0]
        clear = label(opened(w.draw(frame) & ~(solid & ~q), 0.8), connectivity=1)
        ids = clear[q & (clear > 0)]
        body = tidy(contours(clear == np.bincount(ids).argmax(), w.x0, w.z0)[0], grid, 2.2) if len(ids) else None
        if body is None or not 0.8 * raw.area < body.area < 1.7 * raw.area:
            body = tidy(edges[0], grid, 2.2) or raw
        body = despurred(body, 0.8)
        cells = w.draw(body)
        tops = mean[cells & (mean > 2.1) & (n > 0.02)]
        if len(tops) < 50 or body.is_empty:
            continue
        cages.append({'ground': body, 'height': round(float(np.percentile(tops, 85)), 1)})
        dry |= opened(cells & (below < 0.3 * np.percentile(below[cells], 75)), 0.7)
    return cages, dry | basin & w.draw(unary_union([c['ground'] for c in cages])) if cages else dry


def aprons(w, m, lane, band, verge):
    """Paving between the curb and the sidewalk, read in columns square to the street: a drive crosses the
    whole width, but a gutter, a worn edge or a root does not."""
    far, at = nd.distance_transform_edt(~lane, return_indices=True)
    strip = (verge | band) & (far * CELL < 9)
    if not strip.any() or not lane.any():
        return m
    _, column = np.unique((at[0][strip] // 2) * w.size[1] + at[1][strip] // 2, return_inverse=True)
    stop = np.full(column.max() + 1, 1e9)
    walk, away = band[strip], far[strip]
    np.minimum.at(stop, column[walk], away[walk])
    inside = away < stop[column]
    share = np.bincount(column[inside], m[strip][inside], len(stop)) / np.maximum(np.bincount(column[inside], minlength=len(stop)), 1)
    between, crossed = np.zeros(w.size, bool), np.zeros(w.size, bool)
    between[strip] = inside
    crossed[strip] = inside & (share[column] > 0.62)
    crossed = opened(closed(crossed, 0.6) & between | lane | band, 0.9) & between
    return np.where(between, crossed | m & grown(crossed, 1.6), m)      # with the flare at its sides


def slender(g):
    """How many times longer than wide a shape is."""
    c = np.array(g.minimum_rotated_rectangle.exterior.coords)[:3]
    sides = np.linalg.norm(np.diff(c, axis=0), axis=1)
    return sides.max() / max(sides.min(), 0.1)


def believed(pools, said):
    """As many pools and spas as the County counts on the lot, the best seen first. Beyond that count
    only what cannot be mistaken: shade and dark cars look like water too."""
    def worth(p):
        return p['seen'] + 0.5 * p['silent'] + p['fit'] + min(p['ground'].area, 40) / 25 - 0.4 * (slender(p['ground']) > 3.5)

    def plain(p):
        return not p['cage'] and p['ground'].area > 14 and p['seen'] > 0.8 and p['silent'] > 0.4 and p['fit'] > 0.86

    big = sorted((p for p in pools if p['ground'].area > 9), key=worth, reverse=True)
    kept_ = big[:said.get('pool', 0)] + [p for p in big[said.get('pool', 0):] if plain(p)]
    small = sorted((p for p in pools if p['ground'].area <= 9), key=worth, reverse=True)
    if not kept_ and said.get('pool'):
        kept_, small = small[:1], small[1:]
    return kept_ + [p for p in small if slender(p['ground']) < 1.9 and any(p['ground'].distance(o['ground']) < 5 for o in kept_)][:max(said.get('spa', 0), 0)]


def drives_joined(paving):
    """A drive and its apron as one piece, where the sidewalk, a gate or a dark joint parted them. Pieces
    that meet at a corner only stay apart."""
    paving, again = list(paving), True
    while again:
        again = False
        for p, foot in ((p, f) for p in paving for f in paving if f['to_road'] < 2.8 <= p['to_road']):
            apart = p['ground'].distance(foot['ground'])
            if 'strip' in p or 'strip' in foot or p['by_pool'] or p['ground'].area < (6 if apart < 0.3 else 14) or apart > 3.4:
                continue
            pair = p['ground'], foot['ground']
            far = pair[0].distance(pair[1])
            ends = [a.intersection(b.buffer(far + 1.6)) for a, b in (pair, pair[::-1])]
            if min(e.area for e in ends) < 2.6 or (far > 0.3 and foot['ground'].area > 70):
                continue
            one = whole(unary_union([*pair, unary_union(ends).convex_hull]).buffer(-0.3, join_style=2).buffer(0.3, join_style=2))
            if one.geom_type == 'Polygon' and len(parts_of(one.buffer(-0.85))) < sum(len(parts_of(g.buffer(-0.85))) for g in pair):
                larger = max(p, foot, key=lambda q: q['ground'].area)
                paving = [q for q in paving if q is not p and q is not foot] + [{**larger, 'ground': one, 'to_road': foot['to_road'], 'by_pool': foot['by_pool']}]
                again = True
                break
    return paving


def drive_sought(w, paving, hard, roof, zone, road, own, again=False):
    """The drive of a house that has none yet, or only its foot at the curb: the straight way from the curb to the
    house, or to the paving in front of it, on which the lidar finds the most hard ground between the
    crowns. Nothing is added where no way stands out, or where most of it cannot be seen. A second look
    is for the other mouth of a drive with two."""
    house, wide = w.draw(own) & roof, [p for p in paving if 'strip' not in p and p['ground'].area > 9]
    feet = [p for p in wide if p['to_road'] < 2.8]
    if house.sum() * CELL**2 < 50 or road.is_empty:
        return paving
    near = grown(house, 1.6)
    if not again and any((w.draw(p['ground']) & near).any() for p in feet):
        return paving
    bodies = [p for p in wide if p['ground'].area > 30 and not p['by_pool'] and (p['to_road'] < 2.8 if again else p['to_road'] >= 2.8)]
    if again and not bodies:
        return paving
    goal = np.zeros(w.size, bool) if again else house.copy()
    for p in bodies:
        goal |= w.draw(p['ground'])
    known, ways = (w.echo > 12) | (w.top < 1.2), []
    far, over = np.arange(0.1, 14 if again else 26, 0.3), np.arange(-1.35, 1.4, 0.3)
    top = np.array([w.x0 + (w.size[1] - 1) * CELL, w.z0 + (w.size[0] - 1) * CELL])
    for edge in [r for p in parts_of(road) for r in (p.exterior, *p.interiors)]:
        q = stations(LineString(edge.coords), 0.5)
        if len(q) < 4:
            continue
        n = across(q)
        n = n * np.where(contains_xy(road, *(q + 0.4 * n).T), -1, 1)[:, None]
        for (p, square), turn in ((s, a) for s in zip(q, n) for a in (0, -15, 15, -30, 30)):
            c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
            u = np.array([c * square[0] - s * square[1], s * square[0] + c * square[1]])
            t = np.array([-u[1], u[0]])
            foot = None if again else next((f for f in feet if f['ground'].distance(Point(p + 1.2 * u)) < 0.3), None)
            if (feet and foot is None and not again) or (again and any(b['ground'].distance(Point(p + 1.2 * u)) < 3.5 for b in bodies)):
                continue
            at = p + far[:, None, None] * u + over[None, :, None] * t
            inside = ((at > [w.x0, w.z0]) & (at < top)).all(2)
            cells = w.cells(np.where(inside[..., None], at, p).reshape(-1, 2))
            wall = ((goal[cells].reshape(inside.shape) & inside).mean(1) > 0.3)
            if foot is not None:
                wall &= far > foot['ground'].distance(Point(p)) + 1
            wall = wall.argmax()
            if not 8 < wall or not inside[:wall].all() or zone[cells].reshape(inside.shape)[1:wall].mean() < 0.93:
                continue
            seen, stone = known[cells].reshape(inside.shape)[:wall], hard[cells].reshape(inside.shape)[:wall]
            if seen.mean() < 0.35:
                continue
            row = np.where(seen.sum(1) > 2, (stone * seen).sum(1) / np.maximum(seen.sum(1), 1), np.nan)
            ways.append((float(np.nanmean(row)), float(np.nanmean(row < 0.3)), p, u, t, far[wall], foot, abs(turn)))
    if not ways:
        return paving
    good, gaps, p, u, t, reach, foot, _ = max(ways, key=lambda v: v[0] - 0.5 * v[1] - 0.004 * v[5] - 0.004 * v[7])
    if good < (0.68 if again else 0.5 if foot else 0.55) or gaps > (0.1 if again else 0.4 if foot else 0.2):
        return paving
    ends = [1.5, 1.5]                               # as broad as the hard ground beside it
    for k, side in enumerate((-1, 1)):
        for off_ in np.arange(1.65, 3.4, 0.3):
            at = p + np.arange(0.6, reach, 0.4)[:, None] * u + side * off_ * t
            cells = w.cells(np.clip(at, [w.x0, w.z0], top))
            if (known[cells] & (hard[cells] > 0.5)).sum() < 0.7 * max(known[cells].sum(), 6) or zone[cells].mean() < 0.95:
                break
            ends[k] = off_ + 0.15
    way = Polygon([p - ends[0] * t, p + ends[1] * t, p + ends[1] * t + (reach + 0.6) * u, p - ends[0] * t + (reach + 0.6) * u])
    joined = [o for o in wide if o is foot or (not o['by_pool'] and o['ground'].intersection(way).area > min(1, 0.3 * o['ground'].area))]
    rest = [o for o in paving if not any(o is j for j in joined)]
    q = w.draw(way) & ~roof
    c = sunlit(w, q)
    lead = max(joined, key=lambda o: o['ground'].area) if joined else {'color': None if c is None else hexed(c), 'asphalt': round(float(((w.asphalt[q] > w.paved[q]) & (w.strength[q] < TAR + 5)).mean()), 2), 'wood': False}
    ground = despurred(whole(unary_union([way] + [o['ground'] for o in joined]).buffer(0.2, join_style=2).buffer(-0.2, join_style=2)), 0.5)
    return rest + [{**lead, 'ground': ground, 'certain': round(min(good, 0.8), 2), 'hidden': round(float((w.top[q] > 2.5).mean()), 2), 'to_road': 0.0, 'by_pool': False, 'sought': True}]


def read_lot(lot, around, road, walks, houses, said):
    """The pools, cages, paving and lawn of one lot, with the public ground in front of it."""
    g, pad = lot['ground'], 10
    b = g.bounds
    w = Window(b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad)
    near = box(b[0] - pad - 2, b[1] - pad - 2, b[2] + pad + 2, b[3] + pad + 2)
    road, walks, houses = (clip_by_rect(g_, *near.bounds) for g_ in (road, walks, houses))
    mine, others = w.draw(g), np.zeros(w.size, bool)
    for o in around:
        others |= w.draw(o)
    others &= ~mine
    public = ~mine & ~others
    # A broad sheet of asphalt beside a street belongs to it. An apron of dark pavers is smaller.
    lane = w.draw(road)
    tar = (w.asphalt > 0.5) & (w.strength < TAR)
    more = label(opened(lane | public & tar, 3.0) & public & ~lane, connectivity=1)
    lane |= np.isin(more, np.flatnonzero(np.bincount(more.ravel()) * CELL**2 > 45)[1:])
    to_me = nd.distance_transform_edt(~mine) * CELL
    to_them = nd.distance_transform_edt(~others) * CELL if others.any() else np.full(w.size, 99.0)
    zone = (mine | (public & ~lane & (to_me <= to_them) & (to_me < pad - 1))) & w.draw(lot['land'])

    # Paving runs in under the eaves, and what the photograph shows of a leaning roof is not ground.
    grid = [bearing(np.diff(np.array(g.minimum_rotated_rectangle.exterior.coords), axis=0)[0]) % 90]
    built = w.draw(houses) & mine
    cages, dry = screened(w, mine, said, grid, built)
    screen = w.draw(unary_union([c['ground'] for c in cages])) if cages else np.zeros(w.size, bool)
    roof = opened(closed((w.roof > 0.42) & ~screen, 0.4), 0.5)
    eaves, water = grown(roof, 0.4), w.pool
    photo = np.clip(w.paved + w.asphalt + w.wood, 0, 1)
    hard = sharpened(w, photo)
    # The lidar is two years younger than the photograph. Where the house on the map has gone since, the
    # photograph shows the ground that belongs to it; where a new one stands, both must agree.
    if built.sum() * CELL**2 > 60 and (w.top[built] < 1.2).mean() > 0.6:
        hard, roof = photo, built
        eaves = grown(roof, 0.4)
    elif not (roof & mine).any() or (roof & mine & ~built & (w.grass + w.bare > 0.5)).sum() * CELL**2 > 60:
        hard = np.minimum(hard, photo)
    depth = np.zeros(w.size)
    if roof.any() and not eaves.all():
        depth, at = nd.distance_transform_edt(eaves, return_indices=True)
        depth, hard = depth * CELL, hard[tuple(at)]
    hard = np.where(screen, np.maximum(hard, 0.9), hard)    # under a screen lie a deck and water
    fake = synthetic(w)
    hard = np.where(fake, 0, hard)
    hard, water = smooth(np.minimum(hard, 1), 0.7), np.where(roof, 0, smooth(water, 1))

    # Pools: water in the photograph, and still water beside it where the lidar has no return.
    silent = opened(~closed(w.echo > 12, 0.25) & ~roof & ((w.top < 0.35) | screen), 0.5)
    wet = (water > 0.5) & mine
    wet |= silent & mine & ~screen & grown(wet, 1.6)
    basins = label(dry & mine, connectivity=1)
    for k in range(1, basins.max() + 1):            # under a screen the lidar shows the water's edge
        q = basins == k
        red, green, _ = np.median(w.rgb[q], 0)
        if w.pool[q].mean() < 0.15 and red > green + 4:
            continue                                # a tiled floor under a screen
        cage = next((w.draw(c['ground']) for c in cages if w.draw(c['ground'])[q].mean() > 0.9), None)
        if cage is not None and 7 < q.sum() * CELL**2 < 0.8 * cage.sum() * CELL**2 and (said.get('pool') or (wet & q).sum() > 0.3 * q.sum()):
            wet = np.where(cage, q | (wet & cage & ~grown(q, 1.0)), wet)
            water = np.where(q, 1, water)
    parts, pools = label(opened(closed(wet, 0.4), 0.6)), []
    for k in range(1, parts.max() + 1):
        q = parts == k
        seen = float((water[q] > 0.5).mean())
        red, green, blue = np.median(w.rgb[q], 0)
        drained = said.get('pool') and seen > 0.9 and green > red + 12 and q.sum() * CELL**2 > 9
        if q.sum() * CELL**2 < (2.5 if said.get('pool') or said.get('spa') else 9) or seen < 0.35 or (silent[q].mean() < 0.25 and blue < red + 12 and not drained):
            continue                                # dark ground that sends the beam back is shade, not water
        p = fit_pool(q, w.x0, w.z0)
        if p:
            p.update(seen=round(seen, 2), silent=round(float(silent[q].mean()), 2), cage=next((c for c in cages if c['ground'].intersection(p['ground']).area > 0.6 * p['ground'].area), None))
            inner = w.draw(p['ground'].buffer(-0.5)) & (w.pool > 0.4)
            c = w.rgb[inner].astype(float)
            p['deep'] = hexed(np.median(c[c.sum(1) >= np.median(c.sum(1))], 0)) if len(c) > 10 else None
            pools.append(p)
    pools, basin = believed(pools, said), np.zeros(w.size, bool)
    for p in pools:
        basin |= w.draw(p['ground'])

    # Paving: broad pieces first, then what is left as strips.
    m = ((hard > 0.5) & (depth < 1.1)) | grown(basin, 0.4)
    reach = zone | (grown(zone, 0.6) & ~others)
    m = closed(m & reach, 0.5) & (zone | roof) & (depth < 1.1)
    # Where a crown lets no pulse through, paving that is well seen on both sides runs on.
    unseen = (w.strength <= 12) & (w.top > 2.5) & ~roof & ~basin
    m |= unseen & zone & closed(opened(m & ~unseen, 0.7), 2.0)
    m &= ~(opened((w.echo <= 12) & (w.top < 0.35) & ~grown(basin, 0.8), 0.9) & w.draw(clip_by_rect(island().boundary.buffer(9), *near.bounds)))   # dark water beside a seawall
    band = np.zeros(w.size, bool)
    if not walks.is_empty:
        band = (w.draw(walks.buffer(0.95, cap_style=2)) & ~mine) | (w.draw(walks.buffer(0.75, cap_style=2)) & mine)
    m = aprons(w, m, lane, band, public & zone)
    if lot['code'][:2] in ('00', '01', '04') and not (built | roof & mine).any():
        m &= ~mine                                  # a lot cleared since the photograph: bare sand, and no drive any more
    beside_walk = w.draw(walks.buffer(1.4, cap_style=2)) if not walks.is_empty else band
    broad = opened(m | band | lane, 0.85) & m & ~band & ~lane
    broad |= closed(broad, 1.4) & band & m          # a drive runs on across the sidewalk
    soft, gaps = smooth(w.grass + w.bare + w.turf + w.sea, 1), label(~broad, connectivity=1)
    for k, at in enumerate(nd.find_objects(gaps), 1):        # a parked car, which hides the ground, is not a flower bed
        q = gaps[at] == k
        inside = not (at[0].start == 0 or at[1].start == 0 or at[0].stop == w.size[0] or at[1].stop == w.size[1])
        if inside and q.sum() * CELL**2 < 16 and (soft[at][q].mean() < 0.3 or (w.echo[at][q] < 12).mean() > 0.45):
            broad[at] |= q
    sure = np.where((depth > 0) | grown(basin, 0.2), np.nan, hard)
    kerbside, poolside = grown(lane, 1.8), grown(basin, 0.6)
    shore = ~w.draw(clip_by_rect(island(), *near.bounds).buffer(-3)) & grown(w.sea > 0.5, 5)
    paving, everything, small = [], label(broad, connectivity=1), np.zeros(w.size, bool)
    for k in range(1, everything.max() + 1):
        q = everything == k
        both = (q & poolside).any() and (q & kerbside).any()    # a drive and a pool deck that a walk joins
        for part in split(q, 2.3 if both else 1.5) if both or (q & poolside).any() or q.sum() * CELL**2 > 60 else [q]:
            open_air = part & ~roof
            if open_air.sum() * CELL**2 < (6 if opened(part, 1.2).any() else 14):
                small |= part                       # where two garden walks meet
                continue
            certain = float(np.nanmean(sure[open_air])) if np.isfinite(sure[open_air]).any() else 0
            hidden = float((w.top[open_air] > 2.5).mean())
            size = open_air.sum() * CELL**2
            if size < 30 and (part & shore).sum() > 0.6 * part.sum():
                continue                            # the cap of the seawall
            if certain < (0.8 if hidden > 0.6 else 0.66) or (size < 9 and (certain < 0.85 or hidden > 0.4)) or (size < 16 and hidden > 0.6):
                continue
            if size < 25 and (part & beside_walk).sum() > 0.5 * part.sum():
                continue                            # a bit of the sidewalk itself
            if (part & mine).sum() < 0.1 * part.sum() and (part & tar).sum() > 0.4 * part.sum():
                continue                            # a bit of the street
            if not (part & kerbside).any() and not (part & poolside).any():
                # A patio stands clear of the walls and is seen well: what is left round the foot of a
                # house and between hedges is mostly bare shade.
                clear = opened(part & ~grown(roof, 0.6), 1.0).sum() * CELL**2
                if clear < 6 or certain < (0.84 if size < 16 else 0.78) or (hidden > 0.35 and (certain < 0.92 or clear < 20)):
                    continue
            if hidden > 0.3:                        # under leaves the outline is ragged for want of returns, not of paving
                part = opened(closed(part, 1.2) & zone & ~grown(roof & ~part, 0.2), 1.1)
            for s in shapes(part, w.x0, w.z0, grid, least=4.5, cost=0.34 * (1 + 2.5 * hidden)):
                s = despurred(s, 0.55 + 0.4 * hidden)
                if s.area > 5:
                    paving.append({'ground': s, 'certain': round(certain, 2), 'hidden': round(hidden, 2)})
    body = unary_union([p['ground'] for p in paving] + [road, walks.buffer(0.7)])
    to_wall = nd.distance_transform_edt(~roof) * CELL if roof.any() else np.full(w.size, 99.0)
    paving = [p for p in paving if p['ground'].area > 6]
    nets = {}
    for line, width, net in strips(m & ~band & (small | ~grown(broad & ~small, 0.4)) & (depth <= 0.3), w.x0, w.z0):
        q = stations(line, 0.2)
        n = across(q) if len(q) > 3 else np.zeros_like(q)
        middle = w.strength[w.cells(q)]
        beside = np.concatenate([w.strength[w.cells(q + s * (width / 2 + 0.5) * n)] for s in (-1, 1)])
        certain = float(np.nanmean(np.append(sure[w.cells(q)], 0.5)))
        darker = float(np.median(beside[beside > 0]) - np.median(middle[middle > 0])) if (beside > 0).sum() > 5 and (middle > 0).sum() > 3 else 0
        joined = sum(Point(line.coords[e]).distance(body) < 1.3 or to_wall[w.cells([line.coords[e]])][0] < 1.6 for e in (0, -1))
        covered = float((w.top[w.cells(q)] > 2.5).mean())
        along = [np.ptp(distance(points(q), g_)) < 0.4 * line.length and distance(points(q), g_).min() < 3.2 for g_ in (road, walks) if not g_.is_empty]
        if (any(along) and line.length > 2.6) or shore[w.cells(q)].mean() > 0.6 or distance(points(q), g.boundary).max() < 0.9:
            continue                                # an edge of the street or of the sidewalk, or the foot of a fence
        nets.setdefault(net, []).append((line, width, certain, darker, joined, covered))
    for net in nets.values():                       # garden walks that meet are judged together
        length, joined, covered = sum(s[0].length for s in net), sum(s[4] for s in net), max(s[5] for s in net)
        if max(s[0].length for s in net) < 2.6 or length < (6 if covered > 0.4 else 4) or joined < (2 if length < 5 else 1):
            continue
        good = [s for s in net if s[0].length > 1.5 and s[2] >= 0.72 and (s[3] >= 12 or s[2] >= 0.9) and not (covered > 0.4 and s[3] < 18) and not (joined < 2 and (s[3] < 22 or covered > 0.2))]
        for ground in parts_of(unary_union([drawn_out(s[0], body, lambda at: roof[w.cells(at)]).buffer(s[1] / 2, cap_style=2, join_style=2) for s in good]).buffer(0.3, join_style=2).buffer(-0.3, join_style=2)):
            if ground.area > 2.5:
                paving.append({'ground': ground, 'strip': True, 'certain': round(min(s[2] for s in good), 2), 'hidden': round(covered, 2)})
    to_lane = nd.distance_transform_edt(~lane) * CELL if lane.any() else np.full(w.size, 99.0)
    for p in paving:
        q = w.draw(p['ground'])
        c = sunlit(w, q & ~basin)
        p.update(color=None if c is None else hexed(c), asphalt=round(float(((w.asphalt[q] > w.paved[q]) & (w.strength[q] < TAR + 5)).mean()), 2), wood=bool((w.wood[q & (w.roof < 0.2)] > 0.5).mean() > 0.6) if (q & (w.roof < 0.2)).any() else False, to_road=round(min(p['ground'].distance(road) if not road.is_empty else 99, to_lane[q].min() if q.any() else 99), 2), by_pool=any(p['ground'].distance(s['ground']) < 0.5 for s in pools))
    paving = drives_joined(paving)
    if lot['code'].startswith('01'):
        for again in (False, True):
            paving = drives_joined(drive_sought(w, paving, hard, roof, zone | roof, road, g, again))
    # What lies wholly in the street's own ground is an apron only if it is concrete and leads to the sidewalk or the lot.
    paving = [p for p in paving if p['ground'].intersection(g).area > 2.5 or (p['asphalt'] < 0.3 and p['certain'] > 0.85 and slender(p['ground']) < 3 and min(p['ground'].distance(g), 9 if walks.is_empty else p['ground'].distance(walks)) < 1.0)]

    # The lawn: grass in the sun, and grass that is not grass.
    fake = opened(closed(fake & mine & ~roof, 0.6), 1.0) & ~basin
    turf = [{'ground': s, 'color': hexed(c)} for s in shapes(fake, w.x0, w.z0, grid, least=12, cost=0.6) for c in [sunlit(w, w.draw(s))] if c is not None]
    green = (w.grass > 0.7) & zone & ~fake & (w.top < 0.4)
    c = sunlit(w, green)
    lawn = {'color': hexed(c), 'area': round(float(green.sum()) * CELL**2)} if c is not None and green.sum() * CELL**2 > 12 else None
    return {'key': lot['key'], 'pools': pools, 'paving': paving, 'turf': turf, 'lawn': lawn}


def shared(work, wanted, name):
    """Two processes, a line of progress every so often."""
    done, started = [], time.time()
    with multiprocessing.get_context('fork').Pool(2) as pool:
        for k, r in enumerate(pool.imap_unordered(work, wanted, chunksize=1), 1):
            done.append(r)
            if k % 20 == 0 or k == len(wanted):
                print(name, k, 'of', len(wanted), f'{time.time() - started:.0f} s', flush=True)
    return done


def lots_in(area=None):
    """The lots to read, each with its neighbors and what the County says of it. Only what lies on the
    island counts. A very large lot is read in pieces, and of the airport only what is not airfield."""
    land, said, every = island().buffer(0.5), county_says(), []
    field = unary_union([Polygon(at).buffer(1) if f['shape'] == 'area' else LineString(at).buffer(9) for kind in ('runway', 'taxiway', 'apron') for f, at in mapped(kind)])
    built = [Polygon(at).buffer(45) for kind in ('parking', 'terminal', 'hangar') for f, at in mapped(kind) if f['shape'] == 'area']
    for lot in parcels():
        if not lot['ground'].intersects(land):
            continue
        g = lot['ground'].intersection(land)
        if lot['ground'].area > 25000 and g.intersects(field):
            g = g.intersection(unary_union(built)).difference(field)
        if lot['ground'].area < 25000:
            every.append({**lot, 'ground': whole(g)})
            continue
        x0, z0, x1, z1 = g.bounds
        for x in np.arange(x0, x1, 140):
            for z in np.arange(z0, z1, 140):
                every += [{**lot, 'key': f'{lot["key"]} {x:.0f} {z:.0f}', 'ground': p} for p in parts_of(clip_by_rect(g, x, z, x + 140, z + 140))]
    every = [p for p in every if p['ground'].area > 60]
    tree = STRtree([p['ground'] for p in every])
    for k, lot in enumerate(every):
        if area is not None and not lot['ground'].intersects(area):
            continue
        near = lot['ground'].buffer(14)
        lot['land'] = clip_by_rect(land, *near.bounds)
        n = {}
        for pin in lot['pins']:
            for a, b in said.get(pin, {}).items():
                n[a] = max(n.get(a, 0), b)
        yield lot, [every[j]['ground'] for j in tree.query(near, 'intersects') if j != k], n


def parts_of(g):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty]


def read_lots(area=None):
    street = pickle.loads((READ / 'streets.pkl').read_bytes())
    road, walks = street['road'], unary_union([s['line'] for s in street['walks']])
    houses = [p for p in map(C.shape, C.buildings()) if p.area > 12]
    near = STRtree(houses)
    global ONE_LOT

    def ONE_LOT(job):
        lot, around, n = job
        return read_lot(lot, around, road, walks, unary_union([houses[j] for j in near.query(lot['ground'], 'intersects')]), n)
    return shared(one_lot, list(lots_in(area)), 'lots')


def one_lot(job):
    try:
        return ONE_LOT(job)
    except Exception as trouble:                    # one odd outline must not lose the other lots
        return {'key': job[0]['key'], 'pools': [], 'paving': [], 'turf': [], 'lawn': None, 'trouble': repr(trouble)}


# ---------------------------------------------------------------- painted lines


def ground_picture(x0, z0, x1, z1, px=10):
    """The strength of the ground returns as a picture at 0.1 m: paint is bright on dark asphalt."""
    p = K.load(x0, z0, x1, z1)
    wide, tall = int(round((x1 - x0) * px)), int(round((z1 - z0) * px))
    j, i = ((p['z'] - z0) * px).astype(int).clip(0, tall - 1), ((p['x'] - x0) * px).astype(int).clip(0, wide - 1)
    keep = np.isin(p['c'], (1, 2)) & (p['of'] == 1)
    low = np.full((tall // 10 + 1, wide // 10 + 1), 1e9)
    np.minimum.at(low, (j[keep] // 10, i[keep] // 10), p['y'][keep])
    keep &= p['y'] < low[j // 10, i // 10] + 0.12
    total, count = np.zeros((tall, wide)), np.zeros((tall, wide))
    np.add.at(total, (j[keep], i[keep]), p['i'][keep])
    np.add.at(count, (j[keep], i[keep]), 1)
    return np.nan_to_num(ratio(total, count, 0.8, 0.02)).astype(np.float32)


def pale_lines(x0, z0, grey, px, ground):
    """Thin pale straight lines on paving in a picture, in scene metres: ends, bearing, brightness."""
    m = cv2.resize(ground.astype(np.uint8), grey.shape[::-1], interpolation=cv2.INTER_NEAREST) > 0
    raised = grey - cv2.morphologyEx(grey, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    raised[~m] = 0
    best, turn, half = np.zeros(grey.shape, np.float32), np.zeros(grey.shape, np.uint8), int(px)
    yy, xx = np.mgrid[-half:half + 1, -half:half + 1]
    for k in range(36):
        r = math.radians(k * 5)
        side = -xx * math.sin(r) + yy * math.cos(r)
        kernel = ((np.abs(xx * math.cos(r) + yy * math.sin(r)) <= half) * (np.exp(-0.5 * (side / 0.8) ** 2) - 0.5 * np.exp(-0.5 * ((np.abs(side) - 3.2) / 0.9) ** 2))).astype(np.float32)
        a = cv2.filter2D(raised, -1, kernel / (np.abs(kernel).sum() / 2))
        turn[a > best] = k
        best = np.maximum(best, a)
    found = []
    for k in range(36):
        parts, _ = nd.label((best > 5) & np.isin(turn, [(k - 1) % 36, k, (k + 1) % 36]), np.ones((3, 3)))
        for q, at in enumerate(nd.find_objects(parts), 1):
            j, i = np.nonzero(parts[at] == q)
            if len(j) < 1.6 * px:
                continue
            p = np.column_stack([i + at[1].start, j + at[0].start]).astype(float)
            c = p.mean(0)
            u = np.linalg.svd(p - c, full_matrices=False)[2][0]
            n, s = np.array([-u[1], u[0]]), (p - c) @ u
            if abs(off(bearing(u), k * 5)) > 5 or np.std((p - c) @ n) > 1.6 or np.ptp(s) < 1.5 * px:
                continue
            # Paint has the same ground on both sides. The edge of a car, a curb or a shadow does not.
            on = c + np.linspace(s.min(), s.max(), 25)[:, None] * u
            left, middle, right = (np.median(nd.map_coordinates(grey, [(on + d * n)[:, 1], (on + d * n)[:, 0]], order=1, mode='nearest')) for d in (-4.5, 0, 4.5))
            if abs(left - right) < 22 and middle - max(left, right) > 7 and min(left, right) > 8:
                found.append((np.ptp(s), [x0, z0] + (c + s.min() * u) / px, [x0, z0] + (c + s.max() * u) / px, bearing(u), middle - max(left, right)))
    kept = []
    for _, a, b, t, bright in sorted(found, key=lambda f: -f[0]):
        line = LineString([a, b])
        if not any(abs(off(t, e[2])) < 12 and line.intersection(e[4]).length > 0.5 * line.length for e in kept):
            kept.append((a, b, t, bright, line.buffer(0.18)))
    return [k[:4] for k in kept]


def rows_of(lines):
    """Rows of parking stalls: lines of one bearing at even steps. Lines hidden by cars are filled in."""
    lines = [(a, b, t) for a, b, t, _ in lines if np.linalg.norm(b - a) < 8]
    if len(lines) < 4:
        return []
    middle, turn, found = np.array([(a + b) / 2 for a, b, _ in lines]), np.array([t for *_, t in lines]), []
    left = np.ones(len(lines), bool)
    while True:
        best = None
        for i in np.flatnonzero(left):
            u = np.array([math.cos(math.radians(turn[i])), math.sin(math.radians(turn[i]))])
            like = left & (np.abs(off(turn, turn[i])) < 6)
            d = middle - middle[i]
            aside, along = d @ [-u[1], u[0]], d @ u
            for j in np.flatnonzero(like & (aside > 2.25) & (aside < 3.3) & (np.abs(along) < 3.4)):
                step = np.round(aside / aside[j])
                near = like & (np.abs(aside - step * aside[j]) < 0.3) & (np.abs(along - step * along[j]) < 1.3)
                some = np.unique(step[near])
                # Only the unbroken part of the row round this pair counts.
                lo = hi = 0
                while (some == lo - 1).any() or (some == lo - 2).any() or (some == lo - 3).any():
                    lo = int(max(s for s in some if s < lo))
                while (some == hi + 1).any() or (some == hi + 2).any() or (some == hi + 3).any():
                    hi = int(min(s for s in some if s > hi))
                near &= (step >= lo) & (step <= hi)
                count = len(np.unique(step[near]))
                if count >= 4 and count / (hi - lo + 1) > 0.45 and (best is None or count > best[0]):
                    best = count, i, near, step
        if best is None:
            return found
        _, i, near, step = best
        for _ in range(4):                          # lay the row by all its lines, then look further along it
            k = np.flatnonzero(near)
            t0 = turn[i] + np.median(off(turn[k], turn[i]))
            u = np.array([math.cos(math.radians(t0)), math.sin(math.radians(t0))])
            n = np.array([-u[1], u[0]])
            aside, along = (middle - middle[i]) @ n, (middle - middle[i]) @ u
            pace, first = np.polyfit(step[k], aside[k], 1)
            slant, start = np.polyfit(step[k], along[k], 1)
            step = np.round((aside - first) / pace)
            near = left & (np.abs(off(turn, t0)) < 6) & (np.abs(aside - first - pace * step) < 0.28) & (np.abs(along - start - slant * step) < 1.4) & (step > step[k].min() - 4) & (step < step[k].max() + 4)
        k = np.flatnonzero(near)
        ends = np.array([sorted(((lines[q][0] - middle[i]) @ u, (lines[q][1] - middle[i]) @ u)) for q in k])
        lo, hi = (np.percentile(ends[:, e] - slant * step[k], share) for e, share in ((0, 20), (1, 80)))
        left &= ~near
        left[i] = False
        # Whatever else lies inside the row, a car's trim or a wheel stop, is not a row of its own.
        a = np.array([middle[i] + (first + pace * s) * n + (e + slant * s) * u for s, e in ((step[k].min(), lo), (step[k].min(), hi), (step[k].max(), hi), (step[k].max(), lo))])
        left &= ~contains_xy(Polygon(a).buffer(0.3), middle[:, 0], middle[:, 1])
        if not 2.2 < pace < 3.35 or not 2.6 < hi - lo < 7:
            continue
        read = set(step[k])
        for s in range(int(min(read)), int(max(read)) + 1):
            c = middle[i] + (first + pace * s) * n
            found.append({'line': np.array([c + (lo + slant * s) * u, c + (hi + slant * s) * u]), 'read': s in read, 'row': len(read)})


def paint(area, picture, line):
    """Whether a painted line is white or yellow, from the photograph along it."""
    x0, z0 = area[:2]
    q = ((np.linspace(line[0], line[1], 30) - [x0, z0]) * aerial.PX).astype(int)
    q = q[(q >= 0).all(1) & (q[:, 0] < picture.shape[1]) & (q[:, 1] < picture.shape[0])]
    if not len(q):
        return '#dcdcd4'
    c = picture[q[:, 1], q[:, 0]].astype(float)
    c = c[c.sum(1) >= np.median(c.sum(1))].mean(0)
    return '#d8b84c' if c[0] - c[2] > 38 else '#dcdcd4'


def stalls_in(area):
    """The painted lines of one rectangle of parking: the rows of stalls, and what else is painted."""
    x0, z0, x1, z1, lot = area
    w, picture = Window(x0, z0, x1, z1), aerial.load(x0, z0, x1, z1)
    m = (np.clip(w.paved + w.asphalt, 0, 1) > 0.4) & (w.roof < 0.4) & w.draw(lot.buffer(4))
    if m.sum() * CELL**2 < 120:
        return []
    newer = pale_lines(x0, z0, ground_picture(x0, z0, x1, z1), 10, m)
    older = pale_lines(x0, z0, picture.min(2).astype(np.float32), aerial.PX, m)
    rows = rows_of(newer + older)
    known = unary_union([LineString(r['line']).buffer(0.35) for r in rows])
    out = [{'line': r['line'], 'read': r['read'], 'row': r['row']} for r in rows]
    loose = []
    for a, b, _, bright in newer:                   # hatching, edges and arrows, as the lidar has them
        line = LineString([a, b])
        if line.length > 1.8 and bright > 16 and line.intersection(known).length < 0.4 * line.length and (w.asphalt[w.cells(stations(line, 0.3))] > 0.5).mean() > 0.7:
            loose.append(line)
    for k, line in enumerate(loose):                # a stain stands alone, paint has company
        if line.length > 5 or line.distance(known) < 0.8 or sum(line.distance(o) < 1.6 for j, o in enumerate(loose) if j != k) > 1:
            out.append({'line': np.array(line.coords), 'read': True, 'row': 0})
    for s in out:
        s['color'] = paint(area, picture, s['line'])
    return out


def stalls():
    """The painted lines of every lot that is not a house's."""
    jobs = []
    for lot, _, _ in lots_in():
        if not lot['code'].startswith('01') and lot['ground'].area > 350:
            x0, z0, x1, z1 = lot['ground'].bounds
            for x in np.arange(x0 - 3, x1 + 3, 90):
                for z in np.arange(z0 - 3, z1 + 3, 90):
                    b = box(x, z, min(x + 96, x1 + 3), min(z + 96, z1 + 3))
                    if b.intersection(lot['ground']).area > 150:
                        jobs.append((*b.bounds, lot['ground'].intersection(b.buffer(5))))
    found = [s for part in shared(stalls_in, jobs, 'stalls') for s in part]
    (READ / 'stalls.pkl').write_bytes(pickle.dumps(found))
    print(len(found), 'lines')


# ---------------------------------------------------------------- what stands in the water


REACH = 130                                         # how far from the shore a dock is looked for


def island():
    return unary_union([Polygon(r).buffer(0) for r in K.shore()])


def docks_in(corner):
    """Decks, boathouses, lifted boats and piles over the water of one square."""
    x0, z0 = corner[0] - 6, corner[1] - 6
    size = int((SIDE + 12) / CELL)
    p = K.load(x0, z0, x0 + size * CELL, z0 + size * CELL)
    p = {k: v[p['c'] != 7] for k, v in p.items()}
    if len(p['x']) < 50:
        return []
    w = Window(x0, z0, x0 + size * CELL, z0 + size * CELL)
    h, wide = w.size
    near = box(x0, z0, x0 + size * CELL, z0 + size * CELL)
    out_there = ~w.draw(LAND.intersection(near.buffer(5)).buffer(1.1)) & w.draw(LAND.buffer(REACH, quad_segs=4).intersection(near)) & ~w.draw(BRIDGES.intersection(near))
    if not out_there.any():
        return []
    water = p['y'][p['c'] == 9]
    sea = float(np.median(water[water < 0.6])) if (water < 0.6).sum() > 200 else -0.1
    k = ((p['z'] - w.z0) / CELL).astype(int).clip(0, h - 1) * wide + ((p['x'] - w.x0) / CELL).astype(int).clip(0, wide - 1)
    up = p['y'] - sea
    real = (up > 0.22) & (up < 12) & (p['c'] != 9)

    def tally(m, v=None):
        return np.bincount(k[m], weights=None if v is None else v[m], minlength=h * wide).reshape(h, wide)

    count = tally(real)
    top = np.zeros(h * wide)
    np.maximum.at(top, k[real], up[real])
    top, seen = top.reshape(h, wide), count > 0
    n = smooth(count, 1.3) + 1e-6
    mean = smooth(tally(real, up), 1.3) / n
    rough = np.sqrt(np.maximum(smooth(tally(real, up * up), 1.3) / n - mean**2, 0))
    solid = closed(seen, 0.3) & (n > 0.15)
    found = []

    def keep(kind, g, cells, height, **more):
        found.append({'kind': kind, 'ground': g, 'height': round(float(height), 2), 'top': round(float(np.percentile(top[cells], 95)), 2), 'sea': round(sea, 2), **more})

    # Roofs over the water, then decks, each at its own level.
    level = nd.median_filter(np.where(seen, top, 0), 5)
    lid, roofed = closed((top > 2.9) & (np.abs(top - level) < 0.4), 0.45) & out_there, np.zeros((h, wide), bool)
    for r in (1.2, 1.6, 2.0):                       # a roof with a lifted boat against it comes apart as the brush widens
        parts = label(opened(lid & ~roofed, r), connectivity=1)
        for q in range(1, parts.max() + 1):
            cells = parts == q
            area, extent = cells.sum(), sorted(cv2.minAreaRect(np.column_stack(np.nonzero(cells)[::-1]).astype(np.float32))[1])
            even = float((np.abs(top - level) < 0.12)[cells].mean())
            if area * CELL**2 > 11 and extent[0] * CELL > 2.9 and area > 0.8 * extent[0] * extent[1] and even > 0.62 and np.percentile(level[cells], 25) > 3.5:
                for g in shapes(cells, w.x0, w.z0, least=8, hole=1e9, cost=1.0):
                    keep('boathouse', g, cells, np.percentile(level[cells], 12), even=round(even, 2))
                roofed |= grown(cells, 0.2)
    firm = [False]
    decks, own, levels, shore = np.zeros((h, wide), bool), np.zeros((h, wide), int), [0.0], ~out_there & w.draw(LAND.intersection(near.buffer(5)).buffer(1.3))
    parts, at_cell = label(solid & out_there, connectivity=2), k
    whose = np.where(real & (up < 3.3), parts.ravel()[at_cell], 0)
    for q in np.unique(parts[parts > 0]):
        mine = whose == q
        if mine.sum() < 60:
            continue
        left = mine.copy()
        for _ in range(6):                          # the levels most returns lie at, one after another
            tally_ = np.histogram(up[left], np.arange(0.2, 3.35, 0.05))[0]
            pairs = np.convolve(tally_, np.ones(4), 'valid')
            best = int(pairs.argmax())
            if pairs[best] < max(50, 0.04 * mine.sum()):
                break
            level = float(np.median(up[left & (up > 0.2 + 0.05 * best) & (up < 0.4 + 0.05 * best)]))
            on = left & (np.abs(up - level) < 0.13)
            left &= ~(np.abs(up - level) < 0.2)
            cells = opened(closed(smooth(tally(on), 0.8) > 0.35, 0.4), 0.35) & ~decks
            pieces_ = label(opened(cells, 0.3), connectivity=1)
            for r, at in enumerate(nd.find_objects(pieces_), 1):
                cells = np.zeros((h, wide), bool)
                cells[at] = pieces_[at] == r
                area = cells.sum() * CELL**2
                if area < 2.0:
                    continue
                around = grown(cells, 0.6)
                ashore, clutter = (around & shore).any(), float((top[cells] > level + 0.45).mean())
                joined = ashore or (around & decks).any()
                j, i = np.nonzero(cells)
                extent = sorted(cv2.minAreaRect(np.column_stack([i, j]).astype(np.float32))[1])
                rim = grown(cells, 0.8) & ~grown(cells, 0.2) & ~decks
                busy = float((seen & (np.abs(mean - level) > 0.2))[rim].mean()) if rim.any() else 0
                boat = extent[1] < 6 * extent[0] and (clutter > 0.2 or busy > 0.33)
                finger = extent[0] * CELL < 1.6 and extent[1] * CELL > 2.4 and joined
                pier = area > 45 or (area > 12 and extent[1] > 6 * extent[0])
                if (boat and not ashore and area < 45) or (busy > 0.2 and not ashore and not finger and not pier) or (not joined and (clutter > 0.35 or area < 5)):
                    continue
                decks |= cells
                own[cells] = len(levels)
                levels.append(level)
                firm.append(clutter < 0.2 and busy < 0.15)
    # A ramp has no one level: let each deck grow over what joins on without a step.
    low = real & (up < 3.3)
    n = smooth(tally(low), 1) + 1e-6
    surface = np.where(own > 0, np.array(levels)[own], smooth(tally(low, up), 1) / n)
    open_ = (n > 0.2) & out_there & (own == 0)
    for _ in range(14):
        far, at = nd.distance_transform_edt(own == 0, return_indices=True)
        join = open_ & (own == 0) & (far <= 1.5) & np.array(firm)[own[tuple(at)]] & (np.abs(surface - surface[tuple(at)]) < 0.12)
        if not join.any():
            break
        own[join] = own[tuple(at)][join]
    for q in range(1, len(levels)):
        cells = opened(closed(own == q, 0.3), 0.35)
        if cells.sum() * CELL**2 < 2:
            continue
        rise = np.percentile(surface[cells], 95) - np.percentile(surface[cells], 5)
        extent = sorted(cv2.minAreaRect(np.column_stack(np.nonzero(cells)[::-1]).astype(np.float32))[1])
        clutter = float((top[cells] > surface[cells] + 0.45).mean())
        j, i = np.nonzero(cells)
        ground = np.column_stack([i, j, np.ones(len(i))])
        bent = np.std(surface[cells] - ground @ np.linalg.lstsq(ground, surface[cells], rcond=None)[0])
        if extent[0] * CELL > 1.5 and extent[1] < 6 * extent[0] and ((rise > 0.35 and bent > 0.07) or clutter > 0.2) and not (grown(cells, 0.8) & shore).any():
            continue                                # a boat's deck, not a dock's
        for g in shapes(cells, w.x0, w.z0, least=2.0, hole=1.0, cost=0.22):
            keep('gangway' if rise > 0.35 and g.area < 60 else 'dock', g, cells, np.median(surface[cells]), rise=round(float(rise), 2))
    decks = own > 0
    # What is left: boats lifted clear of the water beside a deck, and piles.
    rest = seen & out_there & ~grown(decks | roofed, 0.2)
    parts = label(closed(rest, 0.4), connectivity=2)
    for q, at in enumerate(nd.find_objects(parts), 1):
        cells = np.zeros((h, wide), bool)
        cells[at] = (parts[at] == q) & rest[at]
        area, tall = cells.sum() * CELL**2, top[cells]
        if not cells.any():
            continue
        if area > 6:
            c = np.column_stack(np.nonzero(cells)[::-1]).astype(np.float32)
            g = Polygon((cv2.boxPoints(cv2.minAreaRect(c)) + 0.5) * CELL + [w.x0, w.z0])
            side = sorted((LineString(g.exterior.coords[:2]).length, LineString(g.exterior.coords[1:3]).length))
            if np.percentile(tall, 12) > 1.35 and 1.8 < side[0] < 5.5 and 4 < side[1] < 16 and (grown(cells, 1.6) & (decks | roofed)).any():
                keep('lift', g, cells, np.percentile(tall, 12))
        elif area <= 0.8 and 0.7 < tall.max() < 7 and count[cells].sum() >= 4 and np.ptp(np.nonzero(cells)[0]) * CELL < 1.0 and np.ptp(np.nonzero(cells)[1]) * CELL < 1.0:
            j, i = np.nonzero(cells)
            keep('pile', Point((i.mean() + 0.5) * CELL + w.x0, (j.mean() + 0.5) * CELL + w.z0).buffer(0.16, quad_segs=2), cells, tall.max())
    # Planking in the photograph where the lidar, two years and two hurricanes later, has nothing.
    lost = opened(closed((w.wood + w.paved > 0.6) & out_there & ~w.draw(LAND.intersection(near.buffer(5)).buffer(1.8)) & ~grown(seen, 0.6), 0.5), 0.35)
    parts = label(lost, connectivity=1)
    for q in range(1, parts.max() + 1):
        cells = parts == q
        if cells.sum() * CELL**2 > 5:
            for g in shapes(cells, w.x0, w.z0, least=5, hole=2.0, cost=0.35):
                across_ = 2 * g.area / g.length
                if across_ < 3 and g.length > 10:
                    found.append({'kind': 'dock', 'ground': g, 'height': None, 'top': None, 'sea': round(sea, 2), 'lost': True, 'wood': round(float(w.wood[cells].mean()), 2)})
    inner = box(corner[0], corner[1], corner[0] + SIDE, corner[1] + SIDE)
    whole_ = [f for f in found if f['ground'].intersects(inner)]
    for f in whole_:
        if f['kind'] in ('dock', 'gangway', 'boathouse'):
            f['ground'] = whole(f['ground'].intersection(inner))
        elif not inner.contains(f['ground'].centroid):
            f['ground'] = Polygon()
    return [f for f in whole_ if not f['ground'].is_empty]


def docks():
    """Everything over the water round the island, the pieces of neighboring squares joined."""
    global LAND, BRIDGES
    LAND = island()
    BRIDGES = unary_union([LineString(at).buffer(14) for f, at in mapped('road') if f['tags'].get('bridge')])
    band = LAND.buffer(REACH).difference(LAND.buffer(-2))
    b = band.bounds
    corners = [(x * SIDE, z * SIDE) for x in range(int(b[0] // SIDE), int(b[2] // SIDE) + 1) for z in range(int(b[1] // SIDE), int(b[3] // SIDE) + 1) if box(x * SIDE, z * SIDE, x * SIDE + SIDE, z * SIDE + SIDE).intersects(band)]
    found = [f for part in shared(docks_in, corners, 'docks') for f in part]
    joined = []
    for f in sorted(found, key=lambda f: -f['ground'].area):
        on_edge = any(abs(v / SIDE - round(v / SIDE)) < 1e-4 for v in np.ravel(f['ground'].exterior.coords))
        mate = next((o for o in joined if on_edge and o['kind'] == f['kind'] and o.get('lost') == f.get('lost') and o['ground'].distance(f['ground']) < 0.02 and abs((o['height'] or 0) - (f['height'] or 0)) < 0.2), None)
        if mate:
            mate['ground'] = whole(unary_union([mate['ground'].buffer(0.02, join_style=2), f['ground'].buffer(0.02, join_style=2)]).simplify(0.05))
        else:
            joined.append(f)
    (READ / 'docks.pkl').write_bytes(pickle.dumps(joined))
    print({k: sum(f['kind'] == k and not f.get('lost') for f in joined) for k in ('dock', 'gangway', 'boathouse', 'lift', 'pile')}, 'gone since the photograph:', sum(bool(f.get('lost')) for f in joined))


# ---------------------------------------------------------------- put together


# Lots that lie in these outlines were traced by hand, and nothing automatic is drawn there.
# Boulders laid against the waves, which the classifier takes for pale stone: the middle of the bank, and its width.
ROCKS = (('620,1541 595,1540.5 580,1548 600,1567 620,1577 640,1586 700,1609 740,1620 800,1631 850,1625 905,1615 960,1592 1000,1559 1032,1545 '
          '1047,1529 1080,1490 1105,1450 1116,1431 1140,1411 1165,1390', 13),
         ('1036,262 1071,331 1131,449 1185,563 1200,598 1247,700 1256,745 1259,800 1251,850 1236,905', 11))
TRACED = ('-310,262 -198,262 -198,396 -310,396',
          '-265,-1625 -190,-1625 -190,-1545 -140,-1500 -60,-1415 -60,-1384 -150,-1384 -150,-1366 -265,-1366')
SOURCES = {
    'usgs-lidar-2025': {
        'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'date': '2025', 'research': 'src-3205', 'rights': 'U.S. Government work, public domain.',
        'method': 'The strength of single returns within 15 cm of the ground, on a 0.2 m raster (0.1 m for paint), tells asphalt, concrete, grass and artificial turf apart, also under trees. Still water sends nothing back. Heights give cages, docks, lifted boats and piles.'},
    'county-aerial-2023': {
        'title': 'Hillsborough County aerial photograph, 2023 service (flown November 2022 to January 2023)',
        'url': 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials_2023_WGS/ImageServer', 'date': '2022-12', 'research': 'src-3207',
        'rights': 'Terms of reuse not stated: only positions and colors measured from it are kept.',
        'method': 'Color and texture for the same raster, water in pools, and every color given here: the middle of the sunlit cells of a surface.'},
    'county-record-2026': {
        'title': 'Hillsborough County Property Appraiser, extra features of each lot', 'date': '2026-12', 'rights': 'Public record.',
        'method': 'How many pools, spas and screens a lot has and whether it has pavers: to find what was missed and to name a surface. No size was copied.'},
    'osm': {
        'title': 'OpenStreetMap, as in features-2026.json', 'url': 'https://www.openstreetmap.org/copyright', 'rights': 'Open Database License 1.0, copyright OpenStreetMap contributors.',
        'method': 'Where streets, alleys, parking lots and courts are. The outline of a court is OpenStreetMap\'s, its colors are read from the photograph.'},
    'default': {'title': 'A believable default', 'method': 'Used where a color could not be read, because a crown or a roof hides the surface.'}}
PLAIN = {'concrete': '#c9c3b6', 'paver': '#b9a994', 'brick': '#a5806b', 'asphalt': '#8a8780', 'shell': '#e4dfd2', 'gravel': '#b3a996', 'tile': '#d9d2c4'}
LIDAR, PHOTO = {'source': 'usgs-lidar-2025', 'date': '2025-01'}, {'source': 'county-aerial-2023', 'date': '2022-12'}


def outline(ring):
    """A ring as the file holds it: open, seven places, counter-clockwise seen from above."""
    p = C.lonlat(np.array(ring)[:-1] if tuple(ring[0]) == tuple(ring[-1]) else ring)
    turning = sum((a[0] - p[0][0]) * (b[1] - p[0][1]) - (b[0] - p[0][0]) * (a[1] - p[0][1]) for a, b in zip(p, p[1:] + p[:1]))
    return p if turning > 0 else p[::-1]


def settled(g):
    """The polygon with its corners where the file's seven places put them, mended until it is sound there:
    no outline crosses or touches itself."""
    for widen in (0.02, 0.05, 0.1, 0.2):
        q = Polygon(C.metres(C.lonlat(g.exterior.coords)), [C.metres(C.lonlat(h.coords)) for h in g.interiors])
        if q.is_valid:
            return q
        g = whole(whole(q).buffer(-widen, join_style=2).buffer(widen, join_style=2, mitre_limit=1.6)).simplify(0.03)
    return whole(q)


def kept_at(name):
    path = READ / f'{name}.pkl'
    return pickle.loads(path.read_bytes()) if path.exists() else []


class Names:
    """Ids from the kind and the place, to a decimetre. Two things at one place differ by their size."""

    def __init__(self):
        self.taken = set()

    def __call__(self, kind, g):
        c = g.centroid
        name = f'{kind}-{c.x * 10:.0f}-{c.y * 10:.0f}'
        if name in self.taken:
            name += f'-{g.area * 10 if g.area else g.length * 10:.0f}'
        while name in self.taken:
            name += 'b'
        self.taken.add(name)
        return name


def to_street(g, road, reach=2.8):
    """A drive carried on to the curb. The lidar's asphalt and the concrete of the apron blur into each
    other in the gutter, so a drive as read stops up to two metres short. Its end is swept over the gap,
    square to the street, and runs a hand's breadth under the carriageway, which is drawn over it."""
    near = clip_by_rect(road, *g.buffer(reach + 4).bounds)
    if near.is_empty or g.distance(near) > reach:
        return g
    out = [g]
    for foot in parts_of(g.intersection(near.buffer(g.distance(near) + 1.6))):
        c = foot.centroid
        a = nearest_points(near, c)[0]
        far = c.distance(a)
        if far < 0.05 or foot.area < 1.5:
            continue
        u = (a.x - c.x) / far, (a.y - c.y) / far
        side = [-p[0] * u[1] + p[1] * u[0] for p in foot.exterior.coords]
        if max(side) - min(side) > 1.7:
            on = far + 0.9
            out.append(unary_union([foot, affinity.translate(foot, u[0] * on, u[1] * on)]).convex_hull)
    return whole(unary_union(out).difference(near.buffer(-0.25))) if len(out) > 1 else g


def alleys():
    """The ways behind the lots that lie in public ground: a ribbon along the mapped middle, as wide as
    the paving is, eight metres at a time."""
    lots = unary_union([p['ground'].buffer(0.01) for p in parcels() if p['ground'].area < 60000])
    found = []
    for f, at in mapped('road'):
        line = LineString(at)
        if f['tags'].get('highway') != 'service' or f['tags'].get('bridge') or line.difference(lots).length < 100 or not line.intersects(island()):
            continue
        q = stations(line, 1.0)
        n = across(q)
        w = Window(*(line.bounds[0] - 9, line.bounds[1] - 9, line.bounds[2] + 9, line.bounds[3] + 9))
        hard = smooth(sharpened(w, np.clip(w.paved + w.asphalt, 0, 1)), 0.7) > 0.5
        sides = []
        for s in (-1, 1):
            on = np.array([hard[w.cells(q + s * d * n)] for d in np.arange(0.4, 5, 0.2)])
            far = np.where(on.all(0), 5.0, 0.4 + 0.2 * np.argmin(on, 0))
            far = np.where(far < 0.9, np.nan, far)
            sides.append(np.array([np.nanmedian(far[max(0, k - 9):k + 10]) if np.isfinite(far[max(0, k - 9):k + 10]).any() else 1.7 for k in range(len(q))]).clip(1.2, 3.4))
        ring = np.vstack([q - sides[0][:, None] * n, (q + sides[1][:, None] * n)[::-1]])
        g = whole(Polygon(ring).buffer(0).simplify(0.2))
        w_ = w.draw(g)
        c = sunlit(w, w_)
        found.append({'ground': g, 'ref': f['id'], 'surface': 'asphalt' if (w.asphalt[w_] > w.paved[w_]).mean() > 0.4 or f['tags'].get('surface') == 'asphalt' else 'concrete', 'color': None if c is None else hexed(c)})
    return found


def by_hand():
    """What was traced by hand, with its colors read from the photograph."""
    paving, pools = [], []
    for kind, use, surface, points, more in BY_HAND:
        g = made(kind, points, more)
        b = g.bounds
        w = Window(b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2)
        c = sunlit(w, w.draw(g.buffer(-0.15) if g.buffer(-0.15).area else g))
        paving.append({'ground': g, 'use': use, 'surface': surface, 'color': None if c is None else hexed(c), 'more': more, 'hand': True, 'certain': 1, 'hidden': 0})
    for kind, points, more, *_ in POOLS_BY_HAND:
        g = made(kind, points, more)
        b = g.bounds
        w = Window(b[0] - 9, b[1] - 9, b[2] + 9, b[3] + 9)
        c = w.rgb[w.draw(g.buffer(-0.4)) & (w.top < 1.2) | w.draw(g.buffer(-0.4)) & bool(more.get('caged'))].astype(float)
        p = {'ground': g, 'shape': {'roman': 'round end', 'spline': 'free', 'disc': 'round'}.get(kind, 'rectangle' if len(points.split()) == 4 else 'angular'), 'hand': True, 'spa': bool(more.get('spa')),
             'deep': hexed(np.median(c[c.sum(1) >= np.median(c.sum(1))], 0)) if len(c) > 10 else None, 'cage': None, 'caged': bool(more.get('caged'))}
        pools.append(p)
    return paving, pools


def use_and_surface(p, lot, said, parking):
    """What a piece of paving is for and what it is made of, from its place, size and color."""
    g, house = p['ground'], lot['code'][:2] in ('01', '00', '04', '08')
    reaches, dark = p['to_road'] < 2.8, p['asphalt'] > 0.5
    if p['by_pool'] and not (reaches and g.area > 110):
        use = 'pool-deck'
    elif 'strip' in p:
        use = 'walk'
    elif house:
        use = 'driveway' if reaches and g.area > 9 else 'patio' if g.area > 9 else 'walk'
        use = 'parking' if g.area > 260 and lot['code'][:2] != '01' else use
    elif any(g.intersection(a).area > 0.4 * g.area for a in parking) or (g.area > 150 and dark):
        use = 'parking'
    else:
        use = 'driveway' if reaches and g.area < 400 else 'parking' if g.area > 400 else 'plaza' if g.area > 60 else 'patio'
    surface = 'asphalt' if dark and use != 'pool-deck' else 'concrete'
    if p['color'] and surface == 'concrete':
        r, green, b = (int(p['color'][k:k + 2], 16) for k in (1, 3, 5))
        if r - green > 20 and r - b > 34:
            surface = 'brick'
        elif said.get('paver') and (r - b > 22 or use == 'pool-deck'):
            surface = 'paver'
    return use, surface


def cut(shapes_):
    """The same shapes with no overlap: what comes earlier keeps its ground."""
    out, tree = [], STRtree([s['ground'] for s in shapes_])
    for k, s in enumerate(shapes_):
        g = s['ground']
        before = [shapes_[j]['ground'] for j in tree.query(g, 'intersects') if j < k]
        if before:
            g = g.difference(unary_union(before).buffer(0.01))
            g = g.buffer(-0.12, join_style=2).buffer(0.12, join_style=2)
        for p in parts_of(g):
            if p.area > max(1.0, 0.12 * s['ground'].area):
                out.append({**s, 'ground': p.simplify(0.03)})
    return out


def court_shapes():
    """Hard courts: OpenStreetMap's outline, with the color inside the lines and that of the apron."""
    for f, at in mapped('pitch'):
        if f['tags'].get('sport') in ('tennis', 'basketball'):
            g = Polygon(at)
            b = g.bounds
            w = Window(b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6)
            inner, rim = sunlit(w, w.draw(affinity.scale(g, 0.55, 0.55))), sunlit(w, w.draw(g.buffer(2.0)) & ~w.draw(g.buffer(0.4)))
            yield {'ground': g, 'ref': f['id'], 'color': None if inner is None else hexed(inner), 'edge': None if rim is None else hexed(rim)}


def welded(paving):
    """Pieces of one large lot, read a rectangle at a time, and the open parking of shops and offices side by
    side, joined again where they touch."""
    out = []
    for key in {p['whole'] for p in paving if p['whole']}:
        group = [p for p in paving if p['whole'] == key]
        for use, surface in {(p['use'], p['surface']) for p in group}:
            same = [p for p in group if (p['use'], p['surface']) == (use, surface)]
            for g in parts_of(unary_union([p['ground'].buffer(0.25, join_style=2) for p in same]).buffer(-0.25, join_style=2).simplify(0.12)):
                mates = [p for p in same if p['ground'].intersects(g)]
                largest = max(mates or same, key=lambda p: p['ground'].area)
                out.append({**largest, 'ground': g})
    return [p for p in paving if not p['whole']] + out


def mended(pools):
    """A pool that a parcel line runs through is read once from each side: made one again."""
    out = []
    for p in pools:
        half = next((o for o in out if not p.get('hand') and not o.get('hand') and o['ground'].distance(p['ground']) < 0.5 and o['ground'].buffer(0.5).intersection(p['ground'].buffer(0.5)).area > 3), None)
        if half is None:
            out.append(p)
        else:
            one = whole(unary_union([o['ground'].buffer(0.45) for o in (half, p)]).buffer(-0.45))
            half.update(ground=whole(one.buffer(-0.6).buffer(0.6).simplify(0.08)), shape='free', cage=half['cage'] or p['cage'], spa=False)
    return out


def bays(stalls):
    """The parking places between two neighbouring lines of a row, as one ground."""
    rows = [np.asarray(s['line']) for s in stalls if s['row']]
    if not rows:
        return Polygon()
    middle, turn = np.array([r.mean(0) for r in rows]), np.array([bearing(r[1] - r[0]) for r in rows])
    found = []
    for i, j in cKDTree(middle).query_pairs(3.9):
        if abs(off(turn[i], turn[j])) < 4:
            a, b = rows[i], rows[j] if (rows[i][1] - rows[i][0]) @ (rows[j][1] - rows[j][0]) > 0 else rows[j][::-1]
            t = (a[1] - a[0]) / np.linalg.norm(a[1] - a[0])
            if 2.1 < abs((middle[j] - middle[i]) @ [-t[1], t[0]]) < 3.6:
                found.append(Polygon([a[0], a[1], b[1], b[0]]).buffer(0.15, join_style=2))
    return unary_union(found)


def assemble():
    """Everything read, checked against the lists by hand, as data/scene/grounds-2026.json."""
    lots, street = pickle.loads((READ / 'lots.pkl').read_bytes()), pickle.loads((READ / 'streets.pkl').read_bytes())
    known = {lot['key']: (lot, said) for lot, _, said in lots_in()}
    traced, wrong = [Polygon(pairs(r)) for r in TRACED], [(Point(x, z), kind) for kind, text in WRONG.items() for x, z in pairs(text)]
    paving, pools = by_hand()
    turf = [p for p in paving if p['use'] == 'lawn']
    paving = [p for p in paving if p['use'] != 'lawn']
    for p in paving + pools:
        p['whole'] = None
    mine, basins = STRtree([p['ground'] for p in paving]), unary_union([p['ground'].buffer(0.8) for p in pools])
    parking = [Polygon(at) for f, at in mapped('parking') if f['shape'] == 'area']
    lawns = []
    for r in lots:
        if r['key'] not in known:
            continue
        lot, said = known[r['key']]
        by_eye = any(t.contains(lot['ground'].centroid) for t in traced)
        ground = lot['ground'].simplify(0.3)
        if r['lawn']:
            lawns.append({'ground': ground, 'color': r['lawn']['color'], 'area': r['lawn']['area']})
        if by_eye:                                  # but the cage over a traced pool is read here
            for p in r['pools']:
                over = next((o for o in pools if o['ground'].intersection(p['ground']).area > 0.5 * p['ground'].area), None)
                if over and over.get('caged') and p['cage']:
                    over['cage'] = p['cage']
            continue
        turf += r['turf']
        for p in r['pools']:
            if not p['ground'].intersects(basins) and not any(k == 'pool' and p['ground'].buffer(0.6).contains(at) for at, k in wrong):
                pools.append({**p, 'spa': p['ground'].area < 8.5 and any(o is not p and o['ground'].area > 9 and o['ground'].distance(p['ground']) < 5 for o in r['pools']), 'whole': None})
        for p in r['paving']:
            beneath = [paving[j]['ground'] for j in mine.query(p['ground'], 'intersects')]
            if sum(p['ground'].intersection(g).area for g in beneath) > 0.25 * p['ground'].area or any(k == 'paving' and p['ground'].contains(at) for at, k in wrong):
                continue
            use, surface = use_and_surface(p, lot, said, parking)
            if use in ('driveway', 'parking', 'service') or (use == 'pool-deck' and p['to_road'] < 2.8):
                p = {**p, 'ground': to_street(p['ground'], street['road'])}
            shared_ground = lot['code'][:2] not in ('00', '01', '04', '08') and use in ('parking', 'plaza', 'service', 'driveway')
            paving.append({**p, 'use': 'parking' if shared_ground and use == 'driveway' and p['ground'].area > 120 else use, 'surface': surface, 'whole': lot['key'].rsplit(' ', 2)[0] if lot['key'].count(' ') > 1 else 'open' if shared_ground else None})
    banks = unary_union([LineString(pairs(line)).buffer(width / 2) for line, width in ROCKS] + [Polygon(at).buffer(5) for f, at in mapped('beach') if f['shape'] == 'area'])
    for p in [p for p in paving if not p.get('hand') and p['ground'].intersects(banks)]:
        paving = [q for q in paving if q is not p] + [{**p, 'ground': g} for g in parts_of(p['ground'].difference(banks).buffer(-0.6).buffer(0.6)) if g.area > 25]
    painted, open_ = kept_at('stalls'), [p for p in paving if p.get('whole') == 'open' and p['use'] in ('parking', 'plaza')]
    places = bays(painted)
    for b in parts_of(places):                      # a tree over a row of cars hides its ground, not its lines
        under = max(open_, key=lambda p: p['ground'].intersection(b).area, default=None)
        if under and under['ground'].intersection(b).area > 0.25 * b.area:
            paving.append({**under, 'ground': b})
    courts = [{**c, 'use': 'court', 'surface': 'asphalt', 'whole': None, 'certain': 0.8, 'hidden': 0} for c in court_shapes()]
    lanes = [{**a, 'use': 'service', 'whole': None, 'certain': 0.8, 'hidden': 0} for a in alleys()]
    paving = courts + [p for p in paving if p.get('hand')] + lanes + sorted(welded([p for p in paving if not p.get('hand')]), key=lambda p: -p['ground'].area)
    pools = mended(pools)
    pools = cut([p for p in pools if p['ground'].area > 9] + [p for p in pools if p['ground'].area <= 9])
    paving += list(coped(pools, paving))
    paving = cut([{'ground': p['ground'], 'pool': True} for p in pools] + paving)
    paving = [{**p, 'ground': settled(p['ground'])} for p in paving if not p.get('pool')]
    pools = [{**p, 'ground': settled(p['ground'])} for p in pools]
    paving, pools = [p for p in paving if p['ground'].area > (1.5 if p.get('hand') else 4)], [p for p in pools if p['ground'].area > 1.5]
    name, out = Names(), {'pools': [], 'paving': [], 'stalls': [], 'docks': [], 'lawns': [], 'sidewalks': [], 'kerbs': []}
    decks = STRtree([p['ground'] for p in paving])
    for p in sorted(pools, key=lambda p: (p['ground'].centroid.x, p['ground'].centroid.y)):
        g = p['ground']
        rec = {'id': name('poo', g), 'ring': outline(g.exterior.coords), 'deep': p['deep'] or '#5f9298', 'area': round(g.area, 1), 'shape': p['shape']}
        if p['spa']:
            rec['spa'] = True
        if p.get('cage'):
            rec.update(caged=True, cage={'ring': outline(settled(p['cage']['ground']).exterior.coords), 'height': p['cage']['height']})
        elif p.get('caged'):
            rec['caged'] = True
        round_ = [paving[j] for j in decks.query(g.buffer(0.6), 'intersects') if paving[j].get('color')]
        if round_:
            rec['deck'] = max(round_, key=lambda o: o['ground'].intersection(g.buffer(1.5)).area)['color']
        sure = p.get('hand') or (p['seen'] > 0.6 and p['silent'] > 0.25)
        out['pools'].append({**rec, **PHOTO, 'confidence': 'measured' if sure else 'estimated'})
    for p in sorted(paving, key=lambda p: (p['ground'].centroid.x, p['ground'].centroid.y)):
        g, more = p['ground'], p.get('more', {})
        rec = {'id': name('pav', g), 'ring': outline(g.exterior.coords)}
        if g.interiors:
            rec['holes'] = [outline(h.coords)[::-1] for h in g.interiors]
        rec.update(use=p['use'], surface=p['surface'], color=p['color'] or PLAIN[p['surface']], area=round(g.area, 1))
        if not p['color']:
            rec['colorFrom'] = 'default'
        if p.get('edge'):
            rec['edge'] = p['edge']
        if p.get('wood'):
            rec['wood'] = True
        if more.get('joints'):
            color, width, text = more['joints']
            rec['joints'] = {'color': color, 'width': width, 'lines': [C.lonlat(pairs(line)) for line in text.split('|')]}
        if more.get('lift'):
            rec['lift'] = more['lift']
            if more.get('climb'):
                rec['climb'] = C.lonlat(pairs(more['climb']))
        if p.get('default'):
            rec.update(source='default', confidence='estimated')
        elif p.get('ref'):
            rec.update(source='osm', ref=p['ref'], date='2026-12', confidence='estimated')
        else:
            rec.update(LIDAR, confidence='measured' if p.get('hand') or (p['certain'] >= 0.85 and p['hidden'] < 0.5) else 'estimated')
        out['paving'].append(rec)
    hard = unary_union([p['ground'] for p in paving if p['use'] in ('parking', 'plaza', 'service', 'driveway')]).buffer(0.3)
    for s in painted:
        line = LineString(s['line'])
        if line.intersection(hard).length < 0.6 * line.length or (not s['row'] and line.length < 3.5 and line.intersection(places).length > 0.6 * line.length):
            continue                                # paint on a roof or a street, and the trim of a parked car
        out['stalls'].append({'line': C.lonlat(s['line']), 'color': s['color'], **LIDAR, 'confidence': 'measured' if s['read'] else 'estimated'})
    for d in kept_at('docks'):
        if any(k == 'dock' and d['ground'].buffer(0.3).contains(at) for at, k in wrong) or d['ground'].is_empty:
            continue
        d = {**d, 'ground': settled(d['ground'])}
        rec = {'id': name('doc', d['ground']), 'ring': outline(d['ground'].exterior.coords)}
        if d['ground'].interiors:
            rec['holes'] = [outline(h.coords)[::-1] for h in d['ground'].interiors]
        if d.get('lost'):
            rec.update(kind=d['kind'], height=1.2, lost=True, **PHOTO, confidence='estimated')
        else:
            rec.update(kind=d['kind'], height=d['height'], **LIDAR, confidence='measured')
            if d['kind'] in ('boathouse', 'lift'):
                rec['top'] = d['top']
            if d['kind'] == 'gangway':
                rec['rise'] = d['rise']
        out['docks'].append(rec)
    for grass, fake in ((lawns, False), (turf, True)):
        for p in sorted(grass, key=lambda p: (p['ground'].centroid.x, p['ground'].centroid.y)):
            rec = {'id': name('tur' if fake else 'law', p['ground']), 'ring': outline(settled(p['ground']).exterior.coords), 'color': p['color'] or '#5e6b45'}
            out['lawns'].append({**rec, **({'turf': True, **LIDAR} if fake else {'area': p['area'], **PHOTO}), 'confidence': 'measured'})
    for kind, prefix, found in (('sidewalks', 'sid', street['walks']), ('kerbs', 'ker', street['curbs'])):
        for s in found:
            line = s['line'].simplify(0.08)
            if any(kind == 'sidewalks' and k == 'sidewalk' and line.distance(at) < 3 for at, k in wrong):
                continue
            rec = {'id': name(prefix, line), 'line': C.lonlat(line.coords)}
            if kind == 'sidewalks':
                rec.update(width=round(s['width'], 2), color=PLAIN['concrete'] if s.get('color') is None else s['color'])
            out[kind].append({**rec, **LIDAR, 'confidence': 'measured' if s['read'] > 0.6 else 'estimated'})
    counts = {k: {c: sum(r['confidence'] == c for r in v) for c in ('measured', 'estimated')} for k, v in out.items()}
    counts['use'] = tally_of(out['paving'], 'use')
    counts['surface'] = tally_of(out['paving'], 'surface')
    counts['kind'] = tally_of(out['docks'], 'kind')
    counts['caged'], counts['spa'] = sum('caged' in p for p in out['pools']), sum('spa' in p for p in out['pools'])
    C.write('grounds-2026.json', {'period': 'present', 'built': time.strftime('%Y-%m-%d'), 'note': NOTE, 'sources': SOURCES, 'counts': counts, **out})
    print(json.dumps(counts))


def coped(pools, paving):
    """A rim of one metre for each pool whose deck could not be read: every pool has a coping, and one
    that lies bare in the grass looks wrong. It is the only paving here that was not seen."""
    tree = STRtree([p['ground'] for p in paving])
    for p in pools:
        g, edge = p['ground'], p['ground'].buffer(0.5)
        beside = unary_union([paving[j]['ground'] for j in tree.query(edge, 'intersects') if not paving[j].get('pool')])
        if edge.boundary.intersection(beside).length < 0.5 * edge.length:
            yield {'ground': g.buffer(1.0, join_style=2 if p['shape'] == 'rectangle' else 1), 'use': 'pool-deck', 'surface': 'concrete', 'color': None, 'whole': None, 'certain': 0, 'hidden': 1, 'default': True}


def tally_of(records, field):
    kinds = [r[field] for r in records]
    return {k: kinds.count(k) for k in sorted(set(kinds), key=lambda k: -kinds.count(k))}


NOTE = (
    'What lies on the ground of every lot on Davis Islands. Present day only. Pools are fitted shapes, not traced pixels; `spa` marks a small basin beside a larger one. '
    'Paving never overlaps paving or a pool, but it runs about a metre in under the eaves, and sidewalks and kerbs are given apart: a driveway runs across the sidewalk to the kerb. '
    '`joints` are strips of grass, gravel or another stone inside one piece of paving. `lift` is how far a parking deck stands above the ground at its two ends and `climb` the line it climbs along. '
    '`edge` is the color round a court. The height of a dock is above the water. `lost` is a dock in the photograph of 2022 that the lidar of January 2025 no longer has. '
    'A lawn is the outline of a lot with the mean color of its sunlit grass; with `turf` it is the outline of artificial grass. '
    'The photograph is two years older than the lidar: where they differ the lidar was followed, and colors come from the photograph. `estimated` paving lies mostly under crowns, or was hard to tell from bare ground.')


def look(x0, z0, x1, z1, scale, name):
    """The file drawn over the photograph and over the lidar, side by side, for checking by eye."""
    data = json.loads((C.DATA / 'grounds-2026.json').read_text())
    size = int((x1 - x0) * scale), int((z1 - z0) * scale)
    ground = np.clip((ground_picture(x0, z0, x1, z1) - 60) * 1.6, 0, 255).astype(np.uint8)
    sheets = [cv2.resize(aerial.load(x0, z0, x1, z1), size, interpolation=cv2.INTER_AREA), cv2.resize(cv2.cvtColor(ground, cv2.COLOR_GRAY2RGB), size)]
    tint = {'driveway': (255, 60, 60), 'walk': (255, 0, 255), 'patio': (255, 150, 0), 'pool-deck': (255, 230, 0), 'parking': (90, 160, 255), 'court': (0, 255, 120), 'service': (190, 130, 255), 'plaza': (255, 255, 255)}

    def draw(points, color, closed_=True, width=2):
        q = np.round((C.metres(points) - [x0, z0]) * scale * 16).astype(np.int32)
        if (q.max(0) > 0).all() and q[:, 0].min() < size[0] * 16 and q[:, 1].min() < size[1] * 16:
            for sheet in sheets:
                cv2.polylines(sheet, [q], closed_, color, width, cv2.LINE_AA, 4)

    for r in data['sidewalks']:
        draw(r['line'], (120, 200, 255), False)
    for r in data['kerbs']:
        draw(r['line'], (255, 255, 255), False, 1)
    for r in data['lawns']:
        if r.get('turf'):
            draw(r['ring'], (0, 255, 0))
    for r in data['paving']:
        for ring in (r['ring'], *r.get('holes', [])):
            draw(ring, tint[r['use']])
    for r in data['stalls']:
        draw(r['line'], (255, 255, 0) if r['confidence'] == 'measured' else (255, 120, 200), False, 1)
    for r in data['docks']:
        draw(r['ring'], (255, 60, 60) if r.get('lost') else (0, 255, 0) if r['kind'] in ('dock', 'gangway') else (255, 200, 0))
    for r in data['pools']:
        draw(r['ring'], (0, 255, 255))
        if r.get('cage'):
            draw(r['cage']['ring'], (255, 255, 255))
    path = WORK / 'check' / f'{name}.jpg'
    path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), cv2.cvtColor(np.hstack(sheets), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(path)


def main(words):
    step = words[0] if words else ''
    if step == 'layers':
        shared(kept, squares(), 'layers')
    elif step == 'classes':
        every = squares()
        for name in (*BANDS, 'hard'):
            mosaic(name, True)
        shared(classify, [[s] for s in every], 'classes')
        shared(harden, every, 'hard ground')
    elif step == 'lots':
        READ.mkdir(parents=True, exist_ok=True)
        (READ / 'lots.pkl').write_bytes(pickle.dumps(read_lots()))
    elif step == 'look':
        look(*map(float, words[1:6]), words[6])
    elif step:
        {'learn': learn, 'streets': streets, 'stalls': stalls, 'docks': docks}[step]()
    else:
        assemble()


def kept(square):
    layers(*square)


if __name__ == '__main__':
    warnings.filterwarnings('ignore')
    main(sys.argv[1:])
