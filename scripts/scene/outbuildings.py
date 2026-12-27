"""Roofs that stand on the island today and that no outline on the map has: boathouses and boat canopies
over the canals, sheds, pool pavilions, garages, shade roofs and new houses.

  python scripts/scene/outbuildings.py find       every flat or sloping sheet in the lidar that the map
                                                  does not account for, over land and over water
  python scripts/scene/outbuildings.py shape      the planes of each roof listed in SEEN below
  python scripts/scene/outbuildings.py look       the color of each, read off the photographs
  python scripts/scene/outbuildings.py add x,z    one more roof of SEEN, beside those on file
  python scripts/scene/outbuildings.py sheet      contact sheets of the result beside the photograph
  python scripts/scene/outbuildings.py            write outbuildings-2026.json

`find` gives some thousand sheets, of which most are boats, hedges, vehicles, pool cages and flat tree
crowns. Every one of 12 square meters or more was looked at on the aerial beside its relief, and what is a
roof is listed in SEEN with what it is and what covers it. The planes come from the same machinery as every
other roof (roofs.py). Where that leaves a ragged edge, the simplest roof that the returns agree with (level,
leaning, gabled or hipped) is put on the rectangle of the sheet, and where leaves hide a part of it the
rectangle was drawn by hand (HAND). Working files go in .local/outbuildings, which Git ignores.
"""
import json
import math
import os
import pickle
import sys
import time
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

for name in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ.setdefault(name, '1')

import numpy as np
import shapely
import shapely.affinity
from scipy import ndimage as nd
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import cloud  # noqa: E402
import common as C  # noqa: E402
import roofs as R  # noqa: E402

WORK = Path('.local/outbuildings')
CELL = R.CELL
EDGE = 10       # meters read beyond a square, so that a roof on its border is whole
LEAST = 7.0     # square meters of sheet for a candidate
WORKERS = int(os.environ.get('WORKERS', '2'))
READ = cloud.load
LIDAR, AIR, NONE = 'usgs-lidar-2025', 'county-aerial-2023', 'default'

# What each roof is, by eye on the aerial of January 2023 and the relief of January 2025: its kind, its covering
# (`unseen` where no photograph shows it), then `new` where the photograph has something else there and `hidden`
# where leaves cover it. Places are scene meters, x east and z south.
SEEN = '''
boathouse unseen hidden: 230,640
boathouse unseen new: -280,-637 -193,-612 210,479 -379,481 378,606 362,637
boathouse membrane: -175,-909 463,339 228,462
boathouse barrel-tile: -336,-673 -300,-31 -408,16 430,219 235,488 -200,717 -166,720 -203,757 -199,808 -190,871 -254,1154
boathouse metal-seam: -327,-1043 -58,-1011 54,-1009 -88,-987 -324,-898 -110,-859 -119,-841 -64,-818 -80,-778 -254,-625 -322,-624 -227,-617 -163,-558 -208,-550 -446,-238 -448,-215
  -212,-16 -274,12 346,189 356,190 228,213 215,220 246,227 187,232 21,244 153,244 93,253 468,259 424,274 69,282 473,321 455,351 350,401 371,408 327,412 -408,422 289,429 223,549
  495,575 229,576 -163,609 221,612 249,619 -159,639 243,656 258,666 -197,1016 -202,1040
boathouse shingle: -334,-5 261,202 391,224 222,237 -8,261 471,271 272,436 202,502 -182,611 330,640 290,671 -429,698
house unseen new: 23,-704 773,-203 591,149 157,204
garage barrel-tile: 62,-1160
garage membrane: -60,-1122
garage metal-seam: 148,-354 382,-101 388,-100 133,714
garage shingle hidden: -215,-1057
garage shingle: -1,-1280 43,-1158 -32,-1131 -196,-1067 -308,-177 -2,-32
pavilion unseen hidden: 719,268 247,672
pavilion unseen new: 17,-218 408,-91 -20,-870 18,-910
pavilion barrel-tile: -12,-1299 -85,-1236 -48,867 -263,1131
pavilion membrane: -2,-974 205,-1095 -432,-209 358,-105 354,-98 419,16 -155,803 47,835 -196,975 -241,1279
pavilion metal-seam: -89,-971 -75,-758 452,-377 -305,-45 -187,1093
pavilion shingle: -223,-908 254,-441 113,14 -442,116 490,137 614,162 203,466 319,535 -231,537 126,618 243,669 410,749 202,946 -287,1178 -282,1184 -166,1377 349,1050
canopy unseen new: 467,-801
canopy membrane: -95,-1436 -160,-1428 395,-835 -238,-736 740,-244 162,284 -203,1008
canopy metal-seam: -93,-1722 -93,-1123 -6,-973 231,-1325 263,-1259 278,-1226 183,-1092 386,-810 506,-801 457,-797 451,-780 499,-777 498,-766 507,-764 486,-709 488,-697 520,-693 508,-689 321,-646 560,-632
  690,-345 91,-236 -1,-12 439,703
shed unseen hidden: -192,-824 183,-370 79,-93 361,-10 -71,355 -62,735 134,1221
shed unseen new: 453,-80 -40,1078 115,-1290 117,-1286
shed membrane: 53,-808 578,-591 497,-555 -10,-1294 -86,-1238 264,-1068 279,-411 682,-339 626,-255 434,22 537,31 875,34 856,129 852,131 602,132 545,349 -57,684 126,701 -210,858 389,904 393,955 28,1031
  -348,1124 -115,1373
shed membrane hidden: -63,-562
shed metal-seam: 602,-481 74,393 -159,-1391 439,-830 -52,-613 560,-588 587,-365 84,-340 352,-249 -209,-237 -16,-199 683,-161 804,-106 183,-81 471,-78 737,-44 -211,76 808,79 812,260 520,417 603,471
  282,633 -76,1070
shed shingle: 753,178 65,-231 -154,-1349 23,-1154 -180,-704 480,-585 -70,-510 -184,-445 453,-206 202,-163 207,-160 375,5 472,18 479,20 219,46 559,82 327,100 694,239 -296,298 442,383 202,449 84,475
  425,203 426,568 400,750 154,842 18,1006 43,1099 126,1178
other unseen new: 40,703
other membrane: 3,-1289 -20,-1857 -59,-1133 77,-1010 -358,-274 727,383 990,1062
other membrane hidden: -63,-1131
other membrane new: 807,42 801,45 796,48 790,51
other metal-seam: -109,-1892 503,-336 497,-332
'''
# Where the lidar alone does not give the outline: a rectangle (its middle, length, width and the turn of its
# length from east toward south), a round roof of flat panels (`fan`: middle, reach, sides), or a ring. `vault` is a cover bent over a frame (a rectangle, the
# height of its edges and of its crown over the land), `rimmed` a level deck in a low parapet (a rectangle, the heights of deck and
# rim, the width of the rim), both read off cross-sections of the returns. `plain`
# asks for the simplest roof on the sheet's own rectangle, `part` for one of two roofs whose sheets touch.
HAND = {
    (3, -1289): ('box', 2.9, -1289.4, 8.2, 3.5, 59),
    (115, -1290): ('box', 115.4, -1289.5, 4.1, 3.1, 58),
    (117, -1286): ('box', 117.2, -1286.5, 5.0, 4.0, 58),
    (205, -1095): ('box', 204.8, -1095.2, 6.0, 5.1, 83),
    (-95, -1436): ('box', -95.2, -1435.9, 5.9, 5.8, -22),
    (-215, -1057): ('box', -215.3, -1056.7, 9.5, 5.5, 71.6),
    (-2, -974): ('box', -1.7, -973.9, 7.3, 4.8, 77),
    (-6, -973): ('box', -5.5, -973.0, 7.5, 3.0, 77),
    (18, -910): ('box', 17.8, -910.2, 5.6, 3.9, 97),
    (-20, -870): ('box', -20.1, -870.5, 3.6, 3.6, 13),
    (53, -808): ('box', 53.4, -808.2, 3.4, 2.8, 13),
    (578, -591): ('box', 578.3, -591.1, 6.0, 2.8, -26),
    (497, -555): ('box', 496.6, -555.5, 5.9, 2.5, -24),
    (602, -481): ('box', 602.3, -480.7, 4.2, 2.6, -22.5),
    (65, -231): ('box', 65.4, -231.0, 4.4, 2.9, 111),
    (753, 178): ('box', 753.3, 177.7, 3.6, 2.8, 55),
    (74, 393): ('box', 74.3, 392.6, 5.1, 2.5, -18),
    (349, 1050): ('fan', 349, 1049.9, 2.35, 8),
    (-20, -1857): ('ring', [(-22.7, -1857.4), (-19.0, -1859.2), (-17.1, -1855.4), (-20.8, -1853.5)]),
    (-93, -1722): ('rays', -107.3, -1706.3, 14.6, 24.6, 2.7, -82.6, -11.3, 8),
    (-160, -1428): ('box', -160.1, -1428.2, 6.5, 3.5, 5),
    (-59, -1133): ('box', -58.8, -1133.5, 6.75, 3.9, 71.5),
    (-63, -1131): ('ring', [(-59.8, -1129.7), (-61.9, -1135.6), (-65.6, -1134.4), (-67.2, -1130.0), (-66.3, -1127.4)]),
    (-93, -1123): ('box', -92.9, -1123.4, 6.3, 2.4, 75),
    (-60, -1122): ('rimmed', -59.9, -1122.45, 6.4, 6.4, -15.5, 2.6, 2.98, 0.35),
    (-12, -1299): ('box', -11.8, -1299.7, 3.9, 3.7, -37),
    (-86, -1238): ('box', -84.9, -1241.0, 7.1, 3.8, 1),
    (-85, -1236): ('box', -84.5, -1236.7, 8.1, 4.3, 1),
    (-196, -1067): ('box', -196.1, -1067.0, 8.2, 5.4, 68),
    (-89, -971): ('fan', -88.5, -971.8, 3.6, 8),
    (-175, -909): ('vault', -175.1, -908.6, 9.4, 4.6, 117, 2.7, 3.4),
    (-223, -908): ('fan', -222.8, -908.6, 2.45, 6),
    (439, -830): ('box', 438.8, -830.1, 3.9, 2.5, -20),
    (-192, -824): ('box', -191.5, -823.9, 7, 5.9, 108),
    (23, -704): ('hips', (22.62, -703.07, 15.0, 9.2, 16.5), (24.18, -704.3, 12.7, 12.45, 16.5)),
    (-280, -637): ('plain',),
    (560, -588): ('box', 559.9, -588.3, 4.3, 3.2, -15),
    (-63, -562): ('box', -62.2, -561.9, 5, 3.5, 15),
    (183, -370): ('box', 183.3, -370.3, 3.2, 2.9, -16),
    (690, -345): ('box', 691, -346, 7.1, 5.1, 61),
    (488, -697): ('box', 488.3, -696.75, 11.7, 4.2, 73),
    (682, -339): ('box', 682.2, -338.9, 4.6, 3.8, 64),
    (503, -336): ('part',),
    (497, -332): ('part',),
    (-358, -274): ('box', -357.9, -274.2, 10.2, 8.8, 7.5),
    (352, -249): ('box', 352.1, -249.5, 5.2, 3.1, -25),
    (740, -244): ('box', 739.6, -245.5, 5.4, 5.3, -16),
    (453, -206): ('part',),
    (773, -203): ('levels', [(760.38, -203.95), (766.88, -207.05), (771.75, -196.86), (765.25, -193.75)], [(766.88, -207.05), (771.88, -209.44), (774.08, -204.84), (777.28, -206.37), (779.95, -200.78), (771.75, -196.86)], [(771.88, -209.44), (775.08, -210.97), (777.28, -206.37), (774.08, -204.84)]),
    (202, -163): ('box', 201.6, -163.2, 3.7, 2.8, 2),
    (683, -161): ('box', 683.2, -161.2, 4.9, 3.5, 60),
    (207, -160): ('box', 206.6, -160, 6.2, 3.8, 3),
    (358, -105): ('part',),
    (382, -101): ('part',),
    (388, -100): ('part',),
    (354, -98): ('part',),
    (79, -93): ('box', 79.2, -92.9, 3.9, 3.8, -3),
    (-305, -45): ('fan', -305.6, -44.8, 2.7, 8),
    (361, -10): ('box', 361.9, -10.1, 6.8, 5.3, 98),
    (375, 5): ('box', 374.8, 4.6, 3.6, 3.5, 21),
    (479, 20): ('box', 479, 19.4, 5.1, 3.5, 6),
    (875, 34): ('box', 875.8, 33.4, 4.6, 3.4, -21),
    (219, 46): ('box', 218.6, 46.6, 5.1, 2.5, -18),
    (-442, 116): ('fan', -441.3, 116.1, 3.4, 8),
    (856, 129): ('part',),
    (852, 131): ('part',),
    (602, 132): ('part',),
    (591, 149): ('hips', (591.87, 149.13, 11.3, 24.1, -22.5), (585.54, 142.49, 17.9, 7.0, -22.5), (584.11, 145.3, 9.9, 11.1, -22.5), (588.01, 153.27, 8.8, 6.6, -22.5), (600.09, 155.79, 11.6, 5.5, -22.5), (598.04, 153.71, 9.4, 10.9, -22.5)),
    (614, 162): ('box', 613.8, 161.9, 4.5, 4.0, -19),
    (346, 189): ('box', 346, 188.6, 6.3, 3.7, 7),
    (157, 204): ('boxes', (157.6, 205.4, 20, 11.4, 90), (152.3, 191.4, 8, 7, 90)),
    (21, 244): ('box', 21.4, 243.8, 7.6, 4.6, 104),
    (153, 244): ('box', 153.1, 243.6, 7.4, 5.2, 74),
    (812, 260): ('box', 812.4, 259.9, 4.5, 2.7, -28),
    (719, 268): ('box', 719.2, 268, 4.0, 3.6, 60),
    (463, 339): ('vault', 463.4, 339.4, 9.5, 6.0, 72, 2.85, 3.6),
    (455, 351): ('box', 455.4, 351.1, 6.9, 3.4, 131),
    (-71, 355): ('box', -70.1, 355.2, 3.4, 3.3, 8),
    (228, 462): ('vault', 227.7, 462.1, 8.6, 4.2, 56.7, 2.45, 3.05),
    (203, 466): ('plain',),
    (603, 471): ('box', 603.2, 470.9, 5.5, 3.4, -47),
    (84, 475): ('box', 83.8, 474.6, 5, 2.8, 75),
    (319, 535): ('box', 318.9, 534.6, 5, 4.6, 65),
    (425, 203): ('box', 425.5, 203.0, 4.0, 2.4, 125),
    (426, 568): ('box', 426.1, 568.4, 3.7, 2.6, 66),
    (362, 637): ('box', 362.5, 636.5, 5.9, 3.0, -42),
    (243, 669): ('box', 243.3, 668.2, 4.6, 2.6, -56),
    (290, 671): ('box', 289.4, 671.6, 6.1, 4.7, -2),
    (247, 672): ('box', 247.4, 671.6, 4.6, 2.7, -57),
    (40, 703): ('boxes', (39.7, 700.6, 4.9, 3.6, 87), (40.2, 705.6, 5.2, 3.8, 87)),
    (133, 714): ('part',),
    (410, 749): ('plain',),
    (400, 750): ('box', 400.5, 750.1, 4.8, 2.7, 25),
    (47, 835): ('box', 45.6, 835.8, 6.3, 6.1, 63),
    (202, 946): ('fan', 201.8, 946.3, 2.1, 8),
    (18, 1006): ('box', 18.8, 1005.9, 4.5, 3.3, -24),
    (-287, 1178): ('box', -287.1, 1178.3, 5.2, 4.4, 51),
    (-166, 1377): ('box', -165.7, 1379.0, 6.6, 3.9, 89),
}


# ---------------------------------------------------------------- finding


def known():
    """What the map draws already: every outline, and every plane of a measured roof."""
    zones = []
    for b in C.buildings():
        zones.append(C.shape(b).buffer(0.6))
    for r in json.loads((C.DATA / 'roofs-2026.json').read_text())['buildings'].values():
        zones += [Polygon(C.metres(f['ring'])).buffer(0.35) for f in r.get('faces') or []]
    return zones


def sheets(corner):
    """The smooth sheets well above the ground or the water in one square of the lidar."""
    x0, z0 = corner[0] - EDGE, corner[1] - EDGE
    side = cloud.SIDE + 2 * EDGE
    p = cloud.load(x0, z0, x0 + side, z0 + side)
    p = {k: v[(p['c'] != 7) & (p['c'] != 18)] for k, v in p.items()}
    if len(p['x']) < 100:
        return []
    grid = R.Grid(x0, z0, x0 + side, z0 + side)
    j, i = grid.cell(p['x'].astype(float), p['z'].astype(float))
    j, i = j.clip(0, grid.nz - 1), i.clip(0, grid.nx - 1)
    y = p['y'].astype(float)
    # the ground, and where there is none the water, from the nearest return classed as either
    floor = (p['c'] == 2) | (p['c'] == 9) & (y < 0.6)
    n = grid.sums(j[floor], i[floor], np.ones(floor.sum()))
    if not n.any():
        return []
    jj, ii = nd.distance_transform_edt(n == 0, return_distances=False, return_indices=True)
    ground = (grid.sums(j[floor], i[floor], y[floor]) / np.maximum(n, 1))[jj, ii]
    ground = nd.median_filter(ground, 9)
    wet = nd.uniform_filter((grid.sums(j, i, (p['c'] == 9) * 1.0) > 0) * 1.0, 25) > nd.uniform_filter((grid.sums(j, i, (p['c'] == 2) * 1.0) > 0) * 1.0, 25)
    # a dock stands nearly two metres over the water: a roof there is counted from the level of the land
    ground = np.maximum(ground, 1.3)
    high = y - ground[j, i] > R.LOW
    top = np.full((grid.nz, grid.nx), -99.0)
    np.maximum.at(top, (j[high], i[high]), y[high])
    k = np.flatnonzero(high)
    k = k[y[k] > top[j[k], i[k]] - 0.3]
    if len(k) < 100:
        return []
    u, v = p['x'].astype(float) - grid.x0, p['z'].astype(float) - grid.z0
    plane, rms = R.normals(grid, j[k], i[k], u[k], v[k], y[k])
    count = grid.sums(j[k], i[k], np.ones(len(k)))
    steep = np.hypot(plane[..., 0], plane[..., 1])
    smooth = (rms < 0.06) & (steep < 1.3) & (nd.uniform_filter(count, 5) > 0.35)
    free = ~MAPPED_IN(grid)
    smooth &= free
    # neighbors that lean the same way and meet are one plane
    cu, cv = grid.centres()
    lean = np.dstack([-plane[..., 0], -plane[..., 1], np.ones_like(rms)])
    lean /= np.linalg.norm(lean, axis=2, keepdims=True)
    index = np.arange(grid.nx * grid.nz).reshape(grid.nz, grid.nx)
    pairs = []
    for J, I, J2, I2 in ((slice(None), slice(0, -1), slice(None), slice(1, None)), (slice(0, -1), slice(None), slice(1, None), slice(None))):
        same = smooth[J, I] & smooth[J2, I2] & ((lean[J, I] * lean[J2, I2]).sum(axis=2) > math.cos(math.radians(8)))
        mu, mv = (cu[J, I] + cu[J2, I2]) / 2, (cv[J, I] + cv[J2, I2]) / 2
        a, b = plane[J, I], plane[J2, I2]
        same &= np.abs((a[..., 0] - b[..., 0]) * mu + (a[..., 1] - b[..., 1]) * mv + a[..., 2] - b[..., 2]) < 0.07
        pairs.append((index[J, I][same], index[J2, I2][same]))
    a, b = np.concatenate([q[0] for q in pairs]), np.concatenate([q[1] for q in pairs])
    if not len(a):
        return []
    _, comp = R.connected_components(R.coo_matrix((np.ones(len(a), np.int8), (a, b)), (index.size, index.size)), directed=False)
    comp = comp.reshape(smooth.shape)
    size = np.bincount(comp[smooth], minlength=comp.max() + 1) * CELL**2
    firm = smooth & (size[comp] > 1.6)
    firm = nd.binary_closing(firm, iterations=2) & free
    # a step parts two roofs, or a roof from the crown over it
    filled = np.where(top > -50, top, np.nan)
    jj, ii = nd.distance_transform_edt(np.isnan(filled), return_distances=False, return_indices=True)
    filled = filled[jj, ii]
    step = nd.maximum_filter(filled, 3) - nd.minimum_filter(filled, 3) > 0.9
    firm = nd.binary_opening(firm & ~step, np.ones((5, 5)))
    parts, count_ = nd.label(firm)
    through = grid.sums(j, i, (y - ground[j, i] < 1.0) * 1.0)
    every = grid.sums(j, i, np.ones(len(y)))
    single = grid.sums(j[k], i[k], (p['of'][k] == 1) * 1.0)
    roofed = grid.sums(j[k], i[k], (p['c'][k] == 6) * 1.0)
    thick = grid.sums(j[k], i[k], np.ones(len(k)))
    out = []
    for q, at in enumerate(nd.find_objects(parts), 1):
        here = np.zeros_like(firm)
        here[at] = parts[at] == q
        area = here.sum() * CELL**2
        if area < LEAST:
            continue
        jj, ii = np.nonzero(here)
        mid = np.array([ii.mean() * CELL + grid.x0, jj.mean() * CELL + grid.z0])
        if not (corner[0] <= mid[0] < corner[0] + cloud.SIDE and corner[1] <= mid[1] < corner[1] + cloud.SIDE):
            continue
        cells = shapely.box(grid.x0 + ii * CELL, grid.z0 + jj * CELL, grid.x0 + (ii + 1) * CELL, grid.z0 + (jj + 1) * CELL)
        shape = unary_union(cells)
        if BRIDGES.contains(shape.centroid):
            continue
        core = nd.binary_erosion(here, iterations=2)
        rect = shape.minimum_rotated_rectangle
        own = size[np.unique(comp[here & smooth])]
        heights = top[here & (top > -50)]
        out.append(
            {
                'shape': shape,
                'mid': [round(float(m), 1) for m in mid],
                'area': round(float(area), 1),
                'fills': round(float(area / rect.area), 2),
                'ground': round(float(np.median(ground[here])), 2),
                'high': round(float(np.median(heights) - np.median(ground[here])), 2),
                'span': round(float(np.percentile(heights, 97) - np.percentile(heights, 3)), 2),
                'planes': int((own > 2).sum()),
                'largest': round(float(own.max()), 1) if len(own) else 0,
                'rms': round(float(np.median(rms[here & smooth])), 3),
                'open': round(float((through[core] > 0).mean()), 2) if core.any() else 1.0,
                'through': round(float(through[core].sum() / max(every[core].sum(), 1)), 2) if core.any() else 1.0,
                'single': round(float(single[here].sum() / max(thick[here].sum(), 1)), 2),
                'classed': round(float(roofed[here].sum() / max(thick[here].sum(), 1)), 2),
                'wet': round(float(wet[here].mean()), 2),
            }
        )
    return out


def MAPPED_IN(grid):
    """Cells the map's own roofs cover."""
    out = np.zeros((grid.nz, grid.nx), bool)
    window = shapely.box(grid.x0, grid.z0, grid.x0 + grid.nx * CELL, grid.z0 + grid.nz * CELL)
    for q in TREE.query(window, predicate='intersects'):
        for part in getattr(ZONES[q], 'geoms', [ZONES[q]]):
            out |= grid.inside(shapely.affinity.translate(part, -grid.x0, -grid.z0))
    return out


def find():
    """Every candidate on the island and over the water beside it."""
    global ZONES, TREE, BRIDGES
    ZONES = known()
    TREE = shapely.STRtree(ZONES)
    ways = json.loads((C.DATA / 'features-2026.json').read_text())['features']
    BRIDGES = unary_union([shapely.LineString(C.metres(f['at'] + f['at'][:1])).buffer(16) for f in ways if f['kind'] in ('road', 'path') and f['shape'] == 'line' and f['tags'].get('bridge')])
    land = unary_union([Polygon(r).buffer(0) for r in cloud.shore()]).buffer(70)
    corners = [(int(q.name[:5]) * cloud.SIDE, int(q.name[5:]) * cloud.SIDE) for q in cloud.CLOUD.iterdir() if q.is_dir()]
    corners = sorted(c for c in corners if land.intersects(shapely.box(*c, c[0] + cloud.SIDE, c[1] + cloud.SIDE)))
    print(len(corners), 'squares', flush=True)
    found = []
    with Pool(WORKERS, maxtasksperchild=40) as pool:
        for n, some in enumerate(pool.imap(sheets, corners, chunksize=2)):
            found += [f for f in some if land.intersects(f['shape'])]
            if n % 40 == 0:
                print(n, len(found), flush=True)
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / 'found.pkl').write_bytes(pickle.dumps(found))
    print(len(found), 'sheets')


# ---------------------------------------------------------------- the planes of one roof


def listed():
    """The roofs of SEEN: place, kind, covering, and what was marked."""
    rows = []
    for line in SEEN.replace('\n  ', ' ').strip().splitlines():
        what, places = line.split(':')
        use, cover, *marks = what.split()
        for at in places.split():
            x, z = (int(v) for v in at.split(','))
            rows.append({'id': f'out-{x}-{z}', 'at': (x, z), 'use': use, 'cover': None if cover == 'unseen' else cover, 'marks': marks, 'hand': HAND.get((x, z))})
    assert len({r['id'] for r in rows}) == len(rows), 'two roofs at one place'
    assert not (set(HAND) | set(TONES) | set(NOTES)) - {r['at'] for r in rows}, 'an outline, a color or a note for no roof'
    return rows


def land():
    """The island, as the lidar draws its shore."""
    global LAND
    if LAND is None:
        LAND = unary_union([Polygon(r).buffer(0) for r in cloud.shore()])
        shapely.prepare(LAND)
    return LAND


LAND = FOUND = None


def nearest(x, z, one_of_two):
    """The sheet `find` left at a place, and only the part there where it is two roofs that touch."""
    global FOUND
    if FOUND is None:
        FOUND = [r['shape'] for r in pickle.loads((WORK / 'found.pkl').read_bytes())]
    at = Point(x, z)
    shape = min(FOUND, key=at.distance)
    if one_of_two:
        for by in (0.4, 0.6, 0.8, 1.0, 1.2, 1.4):
            parts = [k.buffer(by) for k in getattr(shape.buffer(-by), 'geoms', []) if k.buffer(by).area > LEAST]
            if len(parts) > 1:
                return min(parts, key=at.distance)
    return shape


def level(shape):
    """The height of the land beside a roof (NAVD88): its lawn and drive, and over the water the shore nearest."""
    for reach in (12, 25, 50):
        zone = shape.buffer(reach).difference(shape.buffer(0.5)).intersection(land().buffer(-1.2))
        if zone.is_empty:
            continue
        shapely.prepare(zone)
        p = READ(*zone.bounds)
        k = np.flatnonzero(p['c'] == 2)
        k = k[shapely.contains_xy(zone, p['x'][k], p['z'][k])]
        if len(k) > 80:
            return float(np.median(p['y'][k]))
    return 1.7


def returns(shape, ground, beyond=0.0):
    """What the lidar has on a roof: place, height above the ground, and nothing lower than a door."""
    zone = shape.buffer(beyond)
    shapely.prepare(zone)
    p = READ(*zone.bounds)
    k = np.flatnonzero((p['c'] != 7) & (p['c'] != 18) & (p['y'] > ground + 1.5) & (p['n'] == p['n']))
    k = k[shapely.contains_xy(zone, p['x'][k], p['z'][k])]
    return p['x'][k].astype(float), p['z'][k].astype(float), p['y'][k].astype(float) - ground


def rectangle(shape, less=0.05, ragged=1.5):
    """The rectangle a sheet of cells fills best: the least box, over every turn, that holds all but its ragged edge."""
    whole = max(getattr(shape, 'geoms', [shape]), key=lambda g: g.area)
    x0, z0, x1, z1 = whole.bounds
    gx, gz = np.meshgrid(np.arange(x0 + 0.1, x1, 0.2), np.arange(z0 + 0.1, z1, 0.2))
    shapely.prepare(whole)
    ok = shapely.contains_xy(whole, gx.ravel(), gz.ravel())
    pts = np.column_stack([gx.ravel()[ok], gz.ravel()[ok]])
    best = None
    for degrees in range(90):
        t = math.radians(degrees)
        u, v = pts @ [math.cos(t), math.sin(t)], pts @ [-math.sin(t), math.cos(t)]
        e = [*np.percentile(u, [ragged, 100 - ragged]), *np.percentile(v, [ragged, 100 - ragged])]
        size = (e[1] - e[0]) * (e[3] - e[2])
        if best is None or size < best[0]:
            best = (size, t, e)
    _, t, (u0, u1, v0, v1) = best
    c, s, m = math.cos(t), math.sin(t), 0.1 - less
    return np.array([[u * c - v * s, u * s + v * c] for u, v in ((u0 - m, v0 - m), (u1 + m, v0 - m), (u1 + m, v1 + m), (u0 - m, v1 + m))])


def boxed(cx, cz, long, wide, turn):
    t = math.radians(turn)
    a, b = np.array([math.cos(t), math.sin(t)]) * long / 2, np.array([-math.sin(t), math.cos(t)]) * wide / 2
    return np.array([(cx, cz) - a - b, (cx, cz) + a - b, (cx, cz) + a + b, (cx, cz) - a + b])


def settled(A, y):
    """Least squares that lets go of what lies off the roof. Returns the fit, and how far the returns lie from it
    in the mean, none counted for more than 0.35 m."""
    keep = np.ones(len(y), bool)
    for _ in range(12):
        w = np.linalg.lstsq(A[keep], y[keep], rcond=None)[0]
        off = np.abs(y - A @ w)
        now = off < max(0.10, 2.5 * np.median(off[keep]))
        if now.sum() < 30 or (now == keep).all():
            break
        keep = now
    return w, float(np.minimum(np.abs(y - A @ w), 0.35).mean())


def plain(rect, x, z, y):
    """The simplest roof on a rectangle that the returns agree with: level, leaning, gabled or hipped."""
    a, b = rect[1] - rect[0], rect[3] - rect[0]
    if np.hypot(*a) < np.hypot(*b):
        a, b = b, a
    mid, L, W = rect.mean(axis=0), np.hypot(*a) / 2, np.hypot(*b) / 2
    a, b = a / (2 * L), b / (2 * W)
    q = np.column_stack([x, z]) - mid
    u, v = q @ a, q @ b
    k = (np.abs(u) < L - 0.1) & (np.abs(v) < W - 0.1)
    u, v, y = u[k], v[k], y[k]
    if len(y) < 40:
        return None
    # a leaf over the roof or a deck under it is far from the middle of the heights
    k = np.abs(y - np.median(y)) < max(1.2, 2.5 * np.median(np.abs(y - np.median(y))))
    u, v, y = u[k], v[k], y[k]
    one = np.ones(len(y))
    w, cost = settled(one[:, None], y)
    tried = [(cost, 'flat', w)]
    w, cost = settled(np.column_stack([one, u, v]), y)
    if math.hypot(w[1], w[2]) > 0.035:
        tried.append((cost * 1.25 + 0.004, 'shed', w))
    # a ridge need not stand over the middle: leaves often hide one eave
    for name, rise, aside in [('gable', W - np.abs(v - c), c) for c in np.arange(-0.25, 0.3, 0.125) * W] + [('cross', L - np.abs(u - c), c) for c in np.arange(-0.25, 0.3, 0.125) * L] + [('hip', np.minimum(W - np.abs(v), L - np.abs(u)), 0)]:
        w, cost = settled(np.column_stack([one, rise]), y)
        if 0.07 < w[1] < 1.6:
            tried.append((cost * 1.25 + 0.006 + 0.03 * abs(aside) / W, name, (*w, aside)))
    cost, name, w = min(tried, key=lambda t: t[0])
    box = [(-L, -W), (L, -W), (L, W), (-L, W)]
    c = w[2] if name in ('gable', 'cross') else 0
    e, r = w[0], w[0] + (w[1] * (L if name == 'cross' else W) if name in ('gable', 'cross', 'hip') else 0)
    if name == 'flat':
        faces = [(box, [w[0]] * 4)]
    elif name == 'shed':
        faces = [(box, [w[0] + w[1] * p + w[2] * q for p, q in box])]
    elif name == 'gable':
        faces = [([(-L, s * W), (L, s * W), (L, c), (-L, c)], [e + s * w[1] * c] * 2 + [r, r]) for s in (-1, 1)]
    elif name == 'cross':
        faces = [([(s * L, -W), (s * L, W), (c, W), (c, -W)], [e + s * w[1] * c] * 2 + [r, r]) for s in (-1, 1)]
    else:
        K = L - W if L - W > 0.15 else 0
        faces = [([(-L, s * W), (L, s * W), (K, 0), (-K, 0)] if K else [(-L, s * W), (L, s * W), (0, 0)], [e, e, r, r] if K else [e, e, r]) for s in (-1, 1)]
        faces += [([(s * L, -W), (s * L, W), (s * K, 0)], [e, e, r]) for s in (-1, 1)]
    return cost, [(np.array([mid + a * p + b * q for p, q in ring]), h) for ring, h in faces]


def hips(boxes, x, z, y):
    """One hipped roof over several rectangles, with one eave and one slope, as a house with wings has: over each
    place stands the highest of their planes, and the valleys are where two of them meet."""
    sides = []
    for box in boxes:
        mid = box.mean(axis=0)
        for n in range(4):
            a, b = box[n], box[(n + 1) % 4]
            t = (b - a) / np.hypot(*(b - a))
            into = np.array([-t[1], t[0]])
            into = into if (mid - a) @ into > 0 else -into
            sides.append((box, into, float(a @ into)))
    rise = np.max([np.min([x * i[0] + z * i[1] - at for b, i, at in sides if b is box], axis=0) for box in boxes], axis=0)
    k = rise > 0.1
    w, cost = settled(np.column_stack([np.ones(k.sum()), rise[k]]), y[k])
    whole = unary_union([Polygon(b) for b in boxes])
    far = 5000
    lower = lambda i, at: Polygon([q for q in ((i * at + np.array([-i[1], i[0]]) * far * p + i * far * d) for p, d in ((-1, 0), (1, 0), (1, 1), (-1, 1)))])  # noqa: E731  where a plane is over 0
    planes = []
    for box, i, at in sides:
        # the part of its rectangle where this side is the nearest of the four
        part = Polygon(box)
        for other, j, to in sides:
            if other is box and not np.allclose(i, j):
                d = j - i
                part = part.intersection(lower(d / np.hypot(*d), (to - at) / np.hypot(*d)))
        same = next((p for p in planes if np.allclose(p[0], i, atol=1e-3) and abs(p[1] - at) < 0.02), None)
        if same:
            same[2] = same[2].union(part)
        else:
            planes.append([i, at, part])
    faces = []
    for i, at, part in planes:
        for j, to, over in planes:
            if j is i:
                continue
            both = part.intersection(over)
            if both.area > 0.01:
                d = j - i
                size = np.hypot(*d)
                part = part.difference(both if size < 1e-3 and to < at else Polygon() if size < 1e-3 else both.intersection(lower(d / size, (to - at) / size)))
        part = part.buffer(-0.01, join_style='mitre').buffer(0.01, join_style='mitre')
        faces += [(q, i, at) for q in getattr(part, 'geoms', [part]) if q.area > 0.3]
    corners = {}
    for q, _, _ in faces:
        for p in q.exterior.coords:
            near = next((c for c in corners if math.hypot(c[0] - p[0], c[1] - p[1]) < 0.06), None)
            if near is None:
                corners[p] = True
    out = []
    for q, i, at in faces:
        ring = []
        c = list(q.exterior.coords)
        for a, b in zip(c, c[1:]):
            # a corner of the next face on this edge belongs to both
            line = shapely.LineString([a, b])
            on = sorted((line.project(Point(p)), p) for p in corners if line.distance(Point(p)) < 0.06)
            ring += [p for _, p in on if not ring or p != ring[-1]]
        ring = [p for n, p in enumerate(ring) if p != ring[n - 1]]
        out.append((np.array(ring), [w[0] + w[1] * max(0.0, float(np.array(p) @ i - at)) for p in ring]))
    assert abs(sum(Polygon(r).area for r, _ in out) - whole.area) < 0.03 * whole.area, 'the faces do not cover the roof'
    return cost, out


def levels(rings, x, z, y):
    """Level decks side by side, each at the height most of its returns have."""
    out, off = [], []
    for ring in rings:
        some = y[shapely.contains_xy(Polygon(ring).buffer(-0.3), x, z)]
        w, cost = settled(np.ones((len(some), 1)), some)
        out.append((np.asarray(ring, float), [w[0]] * len(ring)))
        off.append(cost)
    return max(off), out


def vault(rect, edge, crown):
    """A cover bent across the width of a rectangle: four strips, steeper toward its edges."""
    p, q, r, s = np.asarray(rect, float)
    across = [(p + (s - p) * t, q + (r - q) * t, crown - (crown - edge) * (2 * t - 1) ** 2) for t in (0, 0.25, 0.5, 0.75, 1)]
    return [(np.array([a0, b0, b1, a1]), [h0, h0, h1, h1]) for (a0, b0, h0), (a1, b1, h1) in zip(across, across[1:])]


def rimmed(rect, deck, rim, wide):
    """A level deck, and the parapet round it in four pieces, mitered at the corners."""
    outer = np.asarray(rect, float)
    inner = np.array([o + ((outer[(i + 1) % 4] - o) / np.hypot(*(outer[(i + 1) % 4] - o)) + (outer[i - 1] - o) / np.hypot(*(outer[i - 1] - o))) * wide for i, o in enumerate(outer)])
    return [(inner, [deck] * 4)] + [(np.array([outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]]), [rim] * 4) for i in range(4)]


def rays(cx, cz, near, far, wide, first, last, count):
    """Panels that stand out from one middle like the ribs of a fan, each a rectangle."""
    turns = np.linspace(first, last, count)
    return [(cx + math.cos(math.radians(t)) * (near + far) / 2, cz + math.sin(math.radians(t)) * (near + far) / 2, far - near, wide, float(t)) for t in turns]


def fan(cx, cz, reach, sides, x, z, y):
    """A round roof: flat panels that meet at a point, at the turn the returns agree with best."""
    best = None
    for turn in np.arange(0, 360 / sides, 3):
        t = np.radians(turn + np.arange(sides) * 360 / sides)
        half = math.pi / sides
        away = np.max([(x - cx) * math.cos(q + half) + (z - cz) * math.sin(q + half) for q in t], axis=0)
        near = reach * math.cos(half)
        k = away < near - 0.1
        if k.sum() < 40:
            return None
        w, cost = settled(np.column_stack([np.ones(k.sum()), near - away[k]]), y[k])
        if best is None or cost < best[0]:
            corners = np.column_stack([cx + reach * np.cos(t), cz + reach * np.sin(t)])
            best = (cost, [(np.array([corners[n], corners[(n + 1) % sides], (cx, cz)]), [w[0], w[0], w[0] + w[1] * near]) for n in range(sides)])
    return best


def as_roof(zone, ground):
    """A reader of the lidar in which the returns of one roof are classed as roof and nothing beside it is: over
    the water the survey left them unclassed."""
    shapely.prepare(zone)

    def load(*window):
        p = READ(*window)
        c = p['c'].copy()
        k = np.flatnonzero((c != 7) & (c != 18) & (p['y'] > ground + 1.6))
        inside = shapely.contains_xy(zone, p['x'][k], p['z'][k])
        c[k[inside]], c[k[~inside]] = 6, 1
        return {**p, 'c': c}

    return load


def measured(ring, zone, ground):
    """The planes of one roof by the machinery of roofs.py, as if the map had its outline."""
    b = {'id': 'one', 'ring': ring, 'holes': [], 'box': (*ring.min(axis=0), *ring.max(axis=0)), 'shape': Polygon(ring), 'record': {'height': {'ground': ground}}}
    kept = R.ground_of
    cloud.load, R.ground_of = as_roof(zone, ground), lambda p, near, record: ground
    try:
        s = R.model([b], [])
        return R.describe([b], s).get('one') if s.net else None
    except Exception as why:  # noqa: BLE001  a sheet too small or too ragged for it is left to `plain`
        print('not modeled:', ring.mean(axis=0).round(), repr(why)[:80])
        return None
    finally:
        cloud.load, R.ground_of = READ, kept


def outline_of(faces):
    """The ground a roof covers, without the hairlines that rounding leaves between its faces."""
    whole = unary_union([Polygon(C.metres(f['ring'])).buffer(0.03, join_style='mitre') for f in faces if f.get('kind') != 'screen']).buffer(-0.03, join_style='mitre')
    whole = max(getattr(whole, 'geoms', [whole]), key=lambda g: g.area)
    return Polygon(whole.exterior).simplify(0.08)


def tidy(row):
    """Whether a roof came out as a plain rectangle under one, two or four planes."""
    if not row:
        return False
    whole = outline_of(row['faces'])
    simple = all(len(f['ring']) <= 4 and not f.get('holes') for f in row['faces'])
    return len(whole.exterior.coords) == 5 and whole.area > 0.965 * whole.minimum_rotated_rectangle.area and len(row['faces']) in (1, 2, 4) and simple and row['cover'] >= 0.85


def recorded(cost, faces, ground, x, z, y):
    """A fitted roof in the form of roofs-2026.json."""
    rows, off = [], np.full(len(y), 9.0)
    for ring, h in faces:
        h = np.asarray(h, float)
        plane = np.linalg.lstsq(np.column_stack([ring, np.ones(len(ring))]), h, rcond=None)[0]
        steep = math.hypot(plane[0], plane[1])
        poly = Polygon(ring)
        inside = shapely.contains_xy(poly, x, z)
        off[inside] = np.abs(y[inside] - np.column_stack([x[inside], z[inside], np.ones(inside.sum())]) @ plane)
        if shapely.is_ccw(poly.exterior):  # z runs south: this is clockwise from above
            ring, h = ring[::-1], h[::-1]
        row = {'ring': C.lonlat(ring), 'h': [round(float(v), 2) for v in h], 'slope': round(math.degrees(math.atan(steep)), 1)}
        if steep > 0.02:
            row['facing'] = R.bearing(-plane[0], plane[1])
        rows.append({**row, 'area': round(poly.area * math.sqrt(1 + steep**2), 1)})
    on = off[off < 9]
    low = [min(f['h']) if len(rows) > 1 else float(np.mean(f['h'])) for f in rows]
    return {'ground': round(ground, 2), 'eave': round(min(low), 1), 'top': round(max(max(f['h']) for f in rows), 1), 'fit': round(float(np.median(on)), 3) if len(on) else None,
            'cover': round(float((on < 0.15).mean()), 2) if len(on) else 0.0, 'source': LIDAR, 'date': '2025-01', 'confidence': 'measured' if cost < 0.09 else 'estimated', 'faces': sorted(rows, key=lambda f: -f['area'])}


def under(whole, ground, row):
    """The share of the strip half a meter to a meter in from the roof's edge where the lidar reached under it."""
    strip = whole.buffer(-0.5).difference(whole.buffer(-1.1))
    if strip.is_empty:
        return None
    shapely.prepare(strip)
    p = READ(*strip.bounds)
    k = np.flatnonzero((p['c'] != 7) & (p['c'] != 18))
    k = k[shapely.contains_xy(strip, p['x'][k], p['z'][k])]
    x0, z0, x1, z1 = strip.bounds
    n = int((x1 - x0) / 0.3) + 1
    cell = ((p['z'][k] - z0) / 0.3).astype(int) * n + ((p['x'][k] - x0) / 0.3).astype(int)
    low = p['y'][k] - ground < max(0.8, row['eave'] - 1.0)
    return round(len(set(cell[low])) / max(len(set(cell)), 1), 2)


def shaped(r):
    """One roof of SEEN with its planes."""
    hand = r['hand']
    kind = hand[0] if hand else None
    auto = kind in (None, 'plain', 'part')
    boxes = [boxed(*hand[1:6])] if kind in ('vault', 'rimmed') else [boxed(*q) for q in hand[1:]] if kind in ('boxes', 'hips') else [boxed(*q) for q in rays(*hand[1:])] if kind == 'rays' else list(hand[1:]) if kind == 'levels' else None
    sheet_ = nearest(*r['at'], kind == 'part') if auto else None
    ring = rectangle(sheet_, 0.15) if auto else boxed(*hand[1:]) if kind == 'box' else np.asarray(hand[1], float) if kind == 'ring' else None
    rough = Point(hand[1:3]).buffer(hand[3]) if kind == 'fan' else unary_union([Polygon(q) for q in boxes]) if boxes else sheet_ if auto else Polygon(ring)
    ground = level(rough)
    how, row = 'planes', None
    if kind == 'fan':
        some = returns(rough, ground)
        row, how = recorded(*fan(*hand[1:], *some), ground, *some), 'fan'
    elif kind in ('vault', 'rimmed'):
        some = returns(rough, ground)
        row, how = recorded(0.05, (vault if kind == 'vault' else rimmed)(boxes[0], *hand[6:]), ground, *some), 'plain'
        if kind == 'rimmed':
            for f in row['faces']:
                if f['h'][0] == hand[7]:
                    f['kind'] = 'parapet'
    elif boxes:
        some = returns(rough, ground)
        if kind in ('hips', 'levels'):
            fitted = [(hips if kind == 'hips' else levels)(boxes, *some)]
        else:
            fitted = [plain(q, *returns(Polygon(q), ground)) for q in boxes]
        row, how = recorded(max(f[0] for f in fitted), [face for f in fitted for face in f[1]], ground, *some), 'plain'
    else:
        if kind != 'plain':
            row = measured(ring, (sheet_ if auto else Polygon(ring)).buffer(0.45 if auto else 0.2, join_style='mitre'), ground)
        if not tidy(row) and kind != 'ring':
            rect = ring if kind == 'box' else rectangle(outline_of(row['faces']), 0.0) if row else rectangle(sheet_, 0.15)
            again = measured(rect, Polygon(rect).buffer(0.12, join_style='mitre'), ground) if kind != 'plain' else None
            some = returns(Polygon(rect), ground)
            fitted = plain(rect, *some)
            if tidy(again) and outline_of(again['faces']).area > 0.86 * Polygon(rect).area:
                row, how = again, 'again'
            elif fitted and (fitted[0] < 0.12 or kind in ('plain', 'box')):
                row, how = recorded(*fitted, ground, *some), 'plain'
            else:
                row, how = again or row, 'rough'
    row = {k: v for k, v in row.items() if k not in ('stray', 'roofed')}
    whole = outline_of(row['faces'])
    x, z, y = returns(whole, ground)
    y = y[y < row['top'] + 0.5]
    return {**r, 'how': how, 'ground': ground, 'shape': row, 'outline': whole, 'over': 'land' if land().contains(whole.centroid) else 'water', 'median': float(np.median(y)), 'points': len(y), 'under': under(whole, ground, row)}


def shape():
    """The planes of every roof listed."""
    rows = listed()
    with Pool(WORKERS) as pool:
        got = pool.map(shaped, rows, chunksize=4)
    (WORK / 'shaped.pkl').write_bytes(pickle.dumps(got))
    print(len(got), 'roofs', Counter(g['how'] for g in got), Counter(g['over'] for g in got))


# ---------------------------------------------------------------- the color of one roof


def painted(job):
    """One pass of looks.py over one roof, with its own returns classed as roof."""
    import looks as P

    P.WORK = WORK / 'looks'
    step, b, *more = job
    cloud.load = as_roof(b['shape'].buffer(0.3), b['ground'])
    try:
        if step == 'tone':
            return P.tone((b['id'], *more))
        if more[0] == 'fed' and not all((P.WORK / 'fed' / f'{bx:+04d}{bz:+04d}.jpg').exists() for bx, bz in squares(b, P)):
            return b['id'], None  # what is on file is read, and nothing is fetched
        return (P.first if step == 'first' else P.second)((b, *more))
    finally:
        cloud.load = READ


def squares(b, P):
    side, wide = P.FEDERAL_SIDE, P.MARGIN + 1
    return {(math.floor(x / side), math.floor(z / side)) for x in (b['box'][0] - wide, b['box'][2] + wide) for z in (b['box'][1] - wide, b['box'][3] + wide)}


def look():
    """The color of every roof in each photograph, by the passes of looks.py: the neighbors that say how a
    photograph leans are the buildings of the map."""
    import looks as P

    P.WORK = WORK / 'looks'
    P.WORK.mkdir(parents=True, exist_ok=True)
    if not (P.WORK / 'fed').exists():
        (P.WORK / 'fed').symlink_to(Path('.local/looks/fed').resolve())
    got = pickle.loads((WORK / 'shaped.pkl').read_bytes())
    every = []
    for g in got:
        ring = np.asarray(g['outline'].exterior.coords)[:-1]
        every.append({'id': g['id'], 'ring': ring, 'holes': [], 'box': (*ring.min(axis=0), *ring.max(axis=0)), 'shape': g['outline'], 'ground': g['ground'], 'record': {}})
    with Pool(WORKERS) as pool:
        for which in P.GAIN:
            begun = {i: r for i, r in json.loads(Path(f'.local/looks/first-{which}.json').read_text()).items() if not i.startswith('out-')}
            begun.update(pool.map(painted, [('first', b, which, k % 4 == 0) for k, b in enumerate(every)], chunksize=4))
            hints = P.neighbours(begun, which)
            seen = [b for b in every if b['id'] in hints]
            pool.map(painted, [('second', b, which, hints[b['id']]) for b in seen], chunksize=4)
            tones = dict(pool.map(painted, [('tone', b, which) for b in seen], chunksize=4))
            (P.WORK / f'tones-{which}.json').write_text(json.dumps(tones))
            print(which, sum(t is not None for t in tones.values()), 'read', flush=True)


# What a roof that no photograph shows is taken to be covered with, by its kind and whether it is pitched.
LIKELY = {'boathouse': ('metal-seam', 'metal-seam'), 'canopy': ('metal-seam', 'metal-seam'), 'house': ('membrane', 'flat-tile'), 'other': ('membrane', 'metal-seam')}


# Colors read by eye on the photograph of January 2023 where the reading by numbers goes wrong: a small roof in
# dappled shade, a white roof the camera burned out, or a roof that an older photograph shows before it was laid anew.
TONES = {
    (452, -377): '#e0dfd9', (-358, -274): '#e4e3de', (243, 656): '#d6d6d2', (221, 612): '#c3c6c8', (249, 619): '#cbcdce', (-209, -237): '#dcdad2',
    (-89, -971): '#b9bbba', (603, 471): '#c4c2b8', (215, 220): '#cfc8b8', (264, -1068): '#a3a19b', (231, -1325): '#90918b', (263, -1259): '#90918b',
    (278, -1226): '#90918b', (468, 259): '#4a739c', (246, 227): '#5f8394', (479, 20): '#55544f', (290, 671): '#80695a', (-180, -704): '#84685f',
    (202, 449): '#7c7869', (559, 82): '#85775f', (327, 100): '#99735f', (-48, 867): '#a47c70', (-263, 1131): '#b38a70', (694, 239): '#5f5049',
    (-175, -909): '#c7a08e', (463, 339): '#f4f3ee', (228, 462): '#dfd1b4', (-60, -1122): '#9c988a',
    (3, -1289): '#a5a08f', (205, -1095): '#b7b2a2', (-95, -1436): '#3b4763', (-215, -1057): '#8a867b', (-2, -974): '#98978d', (-6, -973): '#e3e4de',
    (53, -808): '#c2c5c1', (578, -591): '#eceeed', (497, -555): '#878983', (602, -481): '#c9cdc9', (65, -231): '#9d9789', (753, 178): '#7f6d59', (74, 393): '#b7bbb4', (349, 1050): '#9b8068',
    (-59, -1133): '#a7a496', (-63, -1131): '#8a7463', (-93, -1123): '#8c8e86', (425, 203): '#8d7b62',
    (488, -697): '#c9cdd0', (254, -441): '#6a5c55', (-70, -510): '#736b62', (-184, -445): '#8a8578',
}


def looked(g, readings, P):
    """The roof's color and covering in the form of looks-2026.json. Walls get nothing: no picture here shows one."""
    pitched = sum(f['area'] for f in g['shape']['faces'] if f['slope'] > 6.5) > 0.5 * sum(f['area'] for f in g['shape']['faces'])
    unseen = 'new' in g['marks'] or 'hidden' in g['marks'] or not g['cover']
    kind = g['cover'] or LIKELY.get(g['use'], ('membrane', 'shingle'))[pitched]
    out = {'use': P.field('house' if g['use'] == 'house' else 'outbuilding', AIR if 'new' not in g['marks'] else NONE, 'i')}
    colors = P.roof_colours(readings)
    part = colors.get('pitched' if pitched else 'flat') or max(colors.values(), key=lambda c: c['read'], default=None)
    if g['at'] in TONES:
        out['roof'] = P.field(TONES[g['at']], AIR, 'e', note='read by eye on the photograph')
    elif unseen or not part:
        why = 'newer than the photographs of 2023' if 'new' in g['marks'] else 'hidden by trees in the photographs' if 'hidden' in g['marks'] else 'no photograph shows this roof'
        out['roof'] = P.field(P.ROOFS[kind][P.stable(g['id'], 'roof') % len(P.ROOFS[kind])], NONE, 'e', note=why)
    else:
        sure = 'm' if not part['shade'] and part['read'] >= 6 and max(r['score'] for r in readings.values() if r) > 0.22 else 'e'
        out['roof'] = P.field(P.hexed(P.screen(part['colour'])), 'naip-2023' if part['which'] == 'fed' else AIR, sure, note='read in the shade' if part['shade'] else None)
    out['roofMaterial'] = P.field(kind, NONE, 'e', note='no photograph shows this roof') if not g['cover'] else P.field(kind, AIR, 'e')
    out['roofForm'] = P.field(form(g), LIDAR, {'high': 'm', 'medium': 'e', 'low': 'i'}[clear(g)])
    if 'new' in g['marks']:
        out['newer'] = P.field(True, LIDAR, 'e', note='stands in the lidar of January 2025 and not in the photographs of January 2023')
    return out


# ---------------------------------------------------------------- the file


def form(g):
    """What to call a roof: how many of its faces lean, and whether its ends lean too."""
    leaning = [f for f in g['shape']['faces'] if f['slope'] > 3 and f.get('kind') != 'parapet']
    if sum(f['area'] for f in leaning) < 0.5 * sum(f['area'] for f in g['shape']['faces']):
        return 'flat'
    ways = {round(f['facing'] / 45) % 8 for f in leaning if 'facing' in f and f['area'] > 1}
    return 'shed' if len(leaning) == 1 else 'hip' if len(ways) > 2 else 'gable'


def clear(g):
    """How plainly the lidar shows the form: high, medium or low."""
    if 'hidden' in g['marks'] or g['how'] == 'rough' or g['shape']['cover'] < 0.6:
        return 'low'
    return 'high' if g['how'] in ('planes', 'again') and g['shape']['cover'] >= 0.85 else 'medium'


OPEN = 0.3  # share of the strip inside the edge from which a roof over a slip or a terrace is taken to stand open
SHUT = 0.5  # and the share it takes for one that looks like a shed or a garage


def standing_open(g):
    """Whether a roof stands on posts: measured where the lidar came in under it, else what its kind usually is."""
    seen, kind = g['under'], g['use']
    if kind in ('boathouse', 'canopy', 'pavilion'):
        if seen is not None and seen >= OPEN:
            return {'value': True, 'source': LIDAR, 'date': '2025-01', 'confidence': 'measured', 'share': seen}
        return {'value': True, 'source': AIR, 'date': '2023-01', 'confidence': 'estimated' if kind != 'pavilion' else 'interpreted', 'basis': f'A {"roof over a boat slip" if kind == "boathouse" else "shade roof" if kind == "canopy" else "garden roof"} stands on posts as a rule. No picture here shows its sides.'}
    if kind != 'house' and seen is not None and seen >= SHUT:
        return {'value': True, 'source': LIDAR, 'date': '2025-01', 'confidence': 'measured', 'share': seen}
    return {'value': False, 'source': LIDAR, 'date': '2025-01', 'confidence': 'estimated', 'basis': 'Few returns reach under the roof.' if seen is None or seen < OPEN else 'Taken for a closed building, though some returns reach under the edge of the roof.'}


NOTES = {
    (-95, -1436): 'A blue shade sail on four poles, drawn as a low roof of cloth.',
    (349, 1050): 'A round shade of eight panels, taken for a garden roof with its middle post.',
    (-175, -909): 'The lidar of January 2025 went through its cover and shows the frame: the cover is that of the photograph.',
    (463, 339): 'The lidar of January 2025 went through its cover and shows the frame: the cover is that of the photograph.',
    (228, 462): 'The lidar of January 2025 went through its cover and shows the frame: the cover is that of the photograph.',
    (807, 42): 'Four boxes of one size at the fire station: most likely modular rooms, which may be temporary.',
    (801, 45): 'Four boxes of one size at the fire station: most likely modular rooms, which may be temporary.',
    (796, 48): 'Four boxes of one size at the fire station: most likely modular rooms, which may be temporary.',
    (790, 51): 'Four boxes of one size at the fire station: most likely modular rooms, which may be temporary.',
    (157, 204): 'Under construction in the lidar of January 2025: its roof may have changed since.',
    (773, -203): 'Under construction in the lidar of January 2025: its roof may have changed since.',
    (-358, -274): 'A wing of the mapped house beside it, whose outline stops short of it.',
    (-20, -1857): 'A shaft of the hospital plant building that its mapped outline leaves out.',
}


def record(g, readings, P):
    """One roof in the form the compiler reads: island-2026.json, roofs-2026.json and looks-2026.json in one."""
    whole = shapely.geometry.polygon.orient(g['outline'], -1)
    drawn = g['hand'] and g['hand'][0] not in ('plain', 'part') or 'hidden' in g['marks']
    sure = 'estimated' if drawn else 'measured'
    row = g['shape']
    lean = [f for f in row['faces'] if f['slope'] > 6.5]
    flags = []
    if clear(g) == 'low':
        flags.append('Roof form unclear in the lidar.')
    if drawn:
        flags.append('Outline drawn by hand on the lidar: trees or a neighboring roof hide its edge.')
    if 'new' in g['marks']:
        flags.append('Newer than the photographs of January 2023: its color is a default.')
    if g['at'] in NOTES:
        flags.append(NOTES[g['at']])
    middle = round(g['median'], 2)
    top, eave = max(row['top'], middle), min(row['eave'], middle)
    kind_sure = 'estimated' if g['use'] in ('boathouse', 'house') else 'interpreted'
    floors = max(1, round(eave / 3.2)) if g['use'] == 'house' else 1
    closed = [list(q) for q in np.asarray(whole.exterior.coords)]
    return {
        'id': g['id'],
        'village': False,
        'use': {'value': g['use'], 'source': LIDAR if g['cover'] is None else AIR, 'date': '2025-01' if g['cover'] is None else '2023-01', 'confidence': kind_sure},
        'over': g['over'],
        'open': standing_open(g),
        'footprint': {'ring': C.lonlat(closed), 'area': round(whole.area, 1), 'source': LIDAR, 'date': '2025-01', 'confidence': sure},
        'height': {'value': middle, 'eave': eave, 'top': top, 'ground': round(g['ground'], 2), 'method': 'lidar-median', 'source': LIDAR, 'date': '2025', 'confidence': 'measured', 'points': g['points']},
        'storeys': {'value': floors, 'source': LIDAR, 'confidence': 'estimated', 'basis': 'Wall height at 3.2 m a storey.' if g['use'] == 'house' else 'One storey: a small roof near the ground.'},
        'roof': {'type': form(g), 'confidence': clear(g), 'source': LIDAR, 'date': '2025', 'deck': middle, 'lip': 0.0, **({'slope': round(float(np.average([f['slope'] for f in lean], weights=[f['area'] for f in lean])), 1)} if lean else {})},
        'shape': row,
        'look': looked(g, readings, P),
        'lod': 3,
        'source': LIDAR,
        'date': '2025-01',
        'confidence': sure,
        **({'flags': flags} if flags else {}),
    }


def write():
    """Join shape and color and write outbuildings-2026.json."""
    import looks as P

    got = pickle.loads((WORK / 'shaped.pkl').read_bytes())
    readings = {which: json.loads((WORK / 'looks' / f'tones-{which}.json').read_text()) for which in P.GAIN}
    rows = [record(g, {which: readings[which].get(g['id']) for which in readings}, P) for g in got]
    given = P.sources({})
    used = {f['source'] for r in rows for f in (*r['look'].values(), r['use'], r['open'])} | {LIDAR}
    sources = {k: {**given[k]} for k in (LIDAR, AIR, 'naip-2023', NONE) if k in used}
    sources[LIDAR]['method'] = 'Smooth sheets of returns more than 1.5 m over the ground or the water and outside every mapped roof, each looked at on the aerial. Planes grown over the returns and met along straight lines as in roofs-2026.json, or the simplest roof on a rectangle that the returns agree with. Heights are above the land beside the roof, over the water above the nearest shore.'
    area = {}
    for r in rows:
        area[r['use']['value']] = area.get(r['use']['value'], 0) + r['footprint']['area']
    C.write('outbuildings-2026.json', {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': (
            'Roofs that stood on Davis Islands in January 2025 and that no outline of the City or of OpenStreetMap has. Present day only: never shown for an earlier year (research ADR-3202). '
            'Positions are GeoJSON WGS84 [longitude, latitude], lengths are metres, heights are above the land beside the roof (over the water, above the nearest shore). '
            '`footprint` is the edge of the roof, as the lidar shows no wall. `use` is what the roof most likely belongs to, by its place, size and look. `over` says whether it stands on land or over the water. '
            '`open` marks a roof on posts without walls: measured where the lidar reached the ground under it (`share` of the strip inside its edge), otherwise what such a roof usually is. '
            '`shape` has the form of a record in roofs-2026.json and `look` that of one in looks-2026.json. Nothing says what the walls look like, so nothing is given for them. '
            'This file owns every roof over a boat slip: grounds-2026.json lists what the lidar shows over the water with no regard to whether it is a roof or a boat on a lift.'
        ),
        'sources': sources,
        'counts': {
            'buildings': len(rows),
            'use': dict(Counter(r['use']['value'] for r in rows).most_common()),
            'area': {k: round(v) for k, v in sorted(area.items(), key=lambda q: -q[1])},
            'over': dict(Counter(r['over'] for r in rows)),
            'open': dict(Counter(f"{'open' if r['open']['value'] else 'closed'} {r['open']['confidence']}" for r in rows)),
            'roof': dict(Counter(r['roof']['type'] for r in rows).most_common()),
            'confidence': dict(Counter(r['confidence'] for r in rows)),
            'color': dict(Counter(f"{r['look']['roof']['source']} {r['look']['roof']['confidence']}" for r in rows)),
        },
        'buildings': rows,
    })
    print(len(rows), 'roofs', round(sum(area.values())), 'square meters')


def add(at):
    """One more roof of SEEN put on file beside the others, which stay as they are: its color is the one in TONES."""
    import looks as P

    path = Path(__file__).resolve().parents[2] / 'data/scene/outbuildings-2026.json'
    file = json.loads(path.read_text())
    order = [r['id'] for r in listed()]
    r = next(r for r in listed() if r['at'] == at)
    row = record(shaped(r), {which: None for which in P.GAIN}, P)
    file['buildings'] = sorted([b for b in file['buildings'] if b['id'] != row['id']] + [row], key=lambda b: order.index(b['id']))
    n = file['counts']
    n['buildings'] = len(file['buildings'])
    for key, value in (('use', lambda b: b['use']['value']), ('over', lambda b: b['over']), ('open', lambda b: f"{'open' if b['open']['value'] else 'closed'} {b['open']['confidence']}"), ('roof', lambda b: b['roof']['type']), ('confidence', lambda b: b['confidence']), ('color', lambda b: f"{b['look']['roof']['source']} {b['look']['roof']['confidence']}")):
        n[key] = dict(Counter(map(value, file['buildings'])).most_common())
    area = Counter()
    for b in file['buildings']:
        area[b['use']['value']] += b['footprint']['area']
    n['area'] = {k: round(v) for k, v in area.most_common()}
    C.write('outbuildings-2026.json', file)
    print(json.dumps({k: row[k] for k in ('id', 'use', 'over', 'open', 'height', 'roof', 'look')}))


def sheet(asked=()):
    """Contact sheets: each roof on the photograph and on its relief, with its faces drawn."""
    from PIL import Image, ImageDraw

    import aerial

    got = [g for g in pickle.loads((WORK / 'shaped.pkl').read_bytes()) if not asked or g['id'] in asked]
    wide, across, down = 212, 6, 9
    out = WORK / 'check'
    out.mkdir(parents=True, exist_ok=True)
    for n in range(0, len(got), across * down):
        page = Image.new('RGB', (across * (2 * wide + 4), down * (wide + 14)), 'white')
        for k, g in enumerate(got[n : n + across * down]):
            x0, z0, x1, z1 = g['outline'].bounds
            half = max(8.0, 0.55 * max(x1 - x0, z1 - z0))
            x0, z0 = (x0 + x1) / 2 - half, (z0 + z1) / 2 - half
            p = READ(x0, z0, x0 + 2 * half, z0 + 2 * half)
            top = np.full((64, 64), g['ground'] - 1)
            i, j = (((p[a] - b) / (2 * half) * 64).astype(int).clip(0, 63) for a, b in (('x', x0), ('z', z0)))
            fine = (p['c'] != 7) & (p['c'] != 18)
            np.maximum.at(top, (j[fine], i[fine]), p['y'][fine])
            dz, dx = np.gradient(top, half / 32)
            tone = np.clip((1 + 0.6 * dx + 0.6 * dz) / np.sqrt(1 + dx**2 + dz**2) / 1.3, 0, 1) * np.clip(0.35 + (top - g['ground']) / 7, 0.35, 1) * 255
            views = [Image.fromarray(aerial.load(x0, z0, x0 + 2 * half, z0 + 2 * half)), Image.fromarray(tone.astype(np.uint8)).convert('RGB')]
            left, up = (k % across) * (2 * wide + 4), (k // across) * (wide + 14)
            for q, view in enumerate(views):
                view = view.resize((wide, wide))
                pen = ImageDraw.Draw(view)
                for f in g['shape']['faces']:
                    ring = [tuple((v - (x0, z0)) * wide / (2 * half)) for v in C.metres(f['ring'])]
                    pen.line([*ring, ring[0]], fill=(255, 40, 200))
                page.paste(view, (left + q * wide, up + 13))
            ImageDraw.Draw(page).text((left + 2, up), f"{g['id']} {g['use']} {g['how']} {g['shape']['eave']} to {g['shape']['top']} m, {g['outline'].area:.0f} m2, under {g['under']}", fill='black')
        page.save(out / f'{n // (across * down):02d}.jpg', quality=88)
        print(out / f'{n // (across * down):02d}.jpg')


def main():
    asked = sys.argv[1:]
    if asked:
        {'find': find, 'shape': shape, 'look': look, 'add': lambda: add(tuple(int(v) for v in asked[1].split(','))), 'sheet': lambda: sheet(asked[1:])}[asked[0]]()
    else:
        write()


if __name__ == '__main__':
    main()
