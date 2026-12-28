"""The tone and the covering of each plane of a roof that is not laid like the rest, read off the County's photograph.

  python scripts/scene/coverings.py [worktree]    write roof-coverings-2026.json for the map compiled in that worktree

A building has one covering on its slopes and one on its flats (looks-2026.json), and as a rule a plane takes the one
that goes with its steepness. Porches, carports, patio covers and the flats let into a roof are often laid in something
else: ribbed white sheet, a gray membrane, a dark one. Each plane the map draws is read here by itself, in the sun, well
inside its edges, and held against the tone the map would give it. Where the two are plainly not one tone, or the plane is
ribbed sheet and the map lays tile or felt there, its tone and its covering are written down with a place in the plane and
its size. The map finds the plane again by the place, and passes a plane over that has another size by then.

A plane that lies in the shade of a tree is not read, with one exception. Bare sheet and white membrane send far more of the
laser back than shingle and tile do, whatever the light: a low plane that does is read in the shade, and its tone corrected.

Run from the folder that holds the photograph and the lidar (.local), which Git ignores.
"""
import json
import math
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage
from shapely.affinity import rotate, translate
from shapely.geometry import Polygon, box

sys.path.insert(0, str(Path(__file__).parent))
import looks as L  # noqa: E402

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
DATA = ROOT / 'data/scene'
PITCHED = 0.12  # the drawing calls a plane sloped from here on (pitchedFrom, src/atlas/street/roof.ts)
EAST, SOUTH = 98432.57, 110818.18
CELL = L.CELL / L.UP  # one pixel of the photograph, in meters
LEAST = 4.0  # square meters of a plane, and 0.55 m from its middle to its edge
BRIGHTER, HUED = 9.0, 6.5  # how far a tone lies from the map's, in lightness and in hue, before it is another one
SLOPES = ('barrel-tile', 'flat-tile', 'shingle', 'metal-seam', 'slate')

# Planes a person looked at on the photograph and left as they are, each by a place in it: mostly the shade of a tree that
# the lidar does not know, a terrace with furniture on it, or two tones under one plane.
LEFT = """
    city-105533@-324.8,1052.0;-296.0,1063.0 city-109257@691.6,-304.1 city-115074@-220.8,-873.7 city-119638@21.6,-1073.9
    city-119831@324.2,173.1;320.4,169.5 city-120695@196.6,78.2 city-126904@7.2,281.1 city-132115@-392.9,915.2;-379.2,914.4 city-133553@136.8,802.8
    city-142482@261.2,-612.2 city-146489@340.6,-20.9 city-147182@752.2,-174.2 city-150852@412.4,913.7 city-151649@234.6,-598.4;232.0,-599.8
    city-155092@-211.2,-976.8;-206.0,-977.4 city-156780@121.8,-568.0;140.0,-569.7 city-174973@-279.4,881.6 city-175761@-276.5,-1175.9
    city-187107@526.4,-544.0 city-196113@143.6,-368.3 city-201047@-149.7,-1268.2 city-202016@103.3,462.8 city-205463@-1.7,1192.8
    city-207460@417.3,807.4 city-208138@-224.5,-154.0 city-210041@428.5,613.4;430.4,612.4 city-21645@516.8,-521.6;531.5,-533.4
    city-221406@-358.8,26.4;-346.9,9.1 city-230275@-132.8,483.2 city-232113@-285.6,255.8 city-23266@144.9,-1283.9;144.1,-1283.6 city-233220@32.5,-731.2
    city-234590@43.4,54.4 city-236774@211.4,-70.6 city-237115@375.2,348.9 city-237496@-294.8,-408.0 city-238060@536.7,-516.2
    city-240023@173.8,-659.6;174.3,-660.3 city-243132@-20.9,-22.5 city-244715@186.1,-790.7 city-253392@195.3,-1133.5 city-25873@80.8,228.8;96.1,216.8
    city-26225@-147.4,-1069.4;-147.1,-1079.8 city-265144@-203.0,-1156.1;-193.6,-1157.9 city-26892@-296.4,-517.8 city-272510@692.5,1570.9
    city-273724@268.5,897.3 city-27588@-83.1,-1576.8 city-275939@114.0,642.3 city-276504@382.4,434.1;386.6,432.5
    city-277261@-285.2,-458.9;-284.6,-461.0 city-281981@-225.9,-644.4;-210.3,-639.6 city-28574@-244.8,-1410.0;-234.0,-1399.9 city-292771@-258.7,-813.6
    city-292886@-75.6,-842.0 city-294427@512.8,480.4;512.2,481.0 city-297469@-297.4,-200.9 city-299837@-249.9,-561.0;-244.3,-562.7;-243.1,-564.1
    city-301021@400.3,-664.6 city-30116@-21.7,-76.4 city-303876@118.1,95.7 city-311124@-140.4,-1620.8 city-324628@1.0,-956.5
    city-327512@208.9,374.3;209.7,373.8 city-348924@-382.5,688.0 city-349899@31.5,50.4;27.7,48.7 city-356347@223.5,-303.7 city-360173@178.1,-670.4
    city-36110@-165.6,129.1;-166.8,130.7 city-362019@85.2,1474.8;92.4,1477.5;97.2,1477.0;99.6,1477.6;98.0,1477.3 city-364802@-235.6,-1037.3
    city-367222@117.2,-698.7 city-367505@716.4,-314.4 city-367712@-42.7,953.0 city-371657@-168.0,194.0;-164.2,187.8 city-373087@372.9,126.1;371.7,125.9
    city-374119@522.5,-551.9 city-374819@-367.6,-365.2 city-379017@-60.2,-1379.0 city-390216@214.0,438.5 city-396802@-35.7,1456.3
    city-402007@-266.7,358.3;-253.6,354.2 city-409077@-60.7,-1037.4 city-412008@-312.4,-825.5 city-41312@-250.4,-1357.2;-248.0,-1357.0
    city-43088@292.2,-1125.2 city-440439@-281.3,915.6 city-440548@379.9,524.7 city-440550@247.5,569.4;253.4,566.4
    city-440569@738.8,196.5;749.2,191.2;749.7,187.3;742.3,194.8 city-440573@674.8,45.3;674.4,44.6 city-440617@466.3,-237.2
    city-440672@332.4,-790.5;339.9,-785.5 city-440683@557.6,-676.5;563.3,-665.2;568.7,-654.1 city-440713@29.4,-1123.6
    city-440724@-104.6,-492.6;-106.0,-493.5 city-45615@421.5,94.9;421.9,94.1 city-46443@-404.2,750.0 city-49175@-111.2,-792.4 city-51680@513.5,-553.2
    city-52120@121.1,-164.3;126.1,-165.2;125.2,-165.0 city-54724@574.6,400.4 city-58161@-284.3,-1159.8;-283.1,-1151.9;-281.8,-1148.0
    city-59173@-144.6,793.0 city-60708@29.2,-560.0 city-653270@158.7,-1130.4 city-66008@-271.0,1254.5 city-66272@366.0,795.6 city-695300@-313.6,1469.6
    city-695305@-178.5,1358.0;-184.1,1362.4;-182.3,1352.6;-167.4,1352.0;-168.2,1367.6;-184.9,1361.8 city-695319@148.6,1103.9 city-695330@377.2,957.9
    city-695342@265.6,841.1 city-695351@326.8,758.9 city-695364@17.2,594.8;17.3,596.1 city-695383@353.2,375.0 city-695385@220.7,362.2
    city-695395@197.5,281.7 city-695409@323.5,519.2 city-695436@152.0,141.2 city-695442@214.0,119.1 city-695459@101.3,23.6;100.4,17.5
    city-695474@575.6,-96.7 city-695476@338.1,-93.0;340.1,-79.0 city-695493@-194.2,-156.5 city-695498@-268.6,-244.8;-266.3,-247.3
    city-695525@-322.1,-599.6;-313.6,-590.7 city-695545@-27.3,-968.6 city-695555@143.5,-1166.6
    city-726620@696.7,426.0;697.4,432.8;702.4,426.6;705.9,426.5 city-72688@-306.9,-852.9 city-73344@533.4,-471.6;537.5,-469.7;536.0,-472.4;534.7,-468.9
    city-737728@-219.9,495.2 city-742442@-121.4,1406.2;-110.8,1400.9;-114.0,1401.0 city-742455@191.1,-366.2 city-742461@-195.5,-793.6
    city-755121@415.0,571.3 city-764256@587.8,525.2 city-771855@-306.0,1456.9;-301.2,1448.9;-305.2,1440.5;-304.6,1455.9
    city-771866@-273.1,1298.0;-274.0,1297.7 city-771870@-350.4,1208.6 city-771875@37.4,1164.0 city-771890@-378.4,969.2 city-771891@-198.4,961.2
    city-771895@283.0,909.3 city-771908@-330.7,752.4;-328.6,751.1;-328.6,753.6 city-771912@276.8,618.8 city-771917@125.6,551.3;128.7,552.4;136.5,557.3
    city-771926@0.7,444.1 city-771928@126.2,364.4 city-771966@-241.2,62.0 city-771971@-401.6,59.2;-392.5,59.0;-390.0,43.0;-383.1,63.4
    city-771972@631.2,34.2 city-771986@610.5,-87.2;612.6,-88.6 city-771988@360.3,-118.7 city-772018@171.6,-338.7 city-772026@119.5,-446.2;122.7,-452.0
    city-772029@-184.9,-510.7;-177.7,-510.5;-183.6,-508.4;-176.4,-508.4 city-772033@-119.7,-583.2 city-772034@72.8,-596.4
    city-772035@184.2,-593.0;175.1,-605.4;183.2,-593.1 city-772039@-13.3,-647.6 city-772040@-135.6,-676.4 city-772042@294.5,-718.7;272.0,-705.6
    city-772043@-232.0,-739.5;-222.2,-745.2 city-772053@-35.6,-1047.9
    city-772057@-293.4,-1127.9;-268.5,-1125.2;-285.1,-1127.6;-274.4,-1125.7;-286.4,-1110.0
    city-772065@-276.5,-1214.1;-275.0,-1232.7;-265.2,-1232.0;-264.0,-1213.7;-248.7,-1213.6;-280.3,-1233.0;-267.9,-1232.0;-277.5,-1214.2
    city-772074@-248.4,-1368.0;-250.5,-1368.9 city-78387@-147.5,-1251.8 city-83776@519.9,-519.6;534.4,-527.2
    city-85082@-323.3,-750.4;-340.1,-764.0;-336.0,-748.6;-338.1,-727.5;-313.6,-724.4;-319.6,-768.5;-306.4,-727.3;-311.9,-772.1
    city-88484@22.9,513.7;20.9,514.5 city-9125@77.7,924.8;77.2,923.5 city-93344@-336.4,140.2 lid-+129+055@497.6,-546.6;509.2,-522.8
    lid--199-001@323.7,-793.4 osm-1087553077@-186.2,-342.4 osm-522962356@523.0,-446.8 osm-522962870@-153.8,-1356.0
    osm-522963576@-177.5,-1494.0;-174.5,-1491.1;-176.2,-1488.0 osm-522963591@-118.0,-1135.6
"""


def metres(p):
    return (p[0] + 82.458) * EAST, (27.922 - p[1]) * SOUTH


def lab_of(color):
    return L.lab(np.float32([L.linear([int(color[i : i + 2], 16) for i in (1, 3, 5)])]))[0]


def hexed(lab):
    """A color of CIE Lab as it is written, brought back among those a screen has."""
    rgb = cv2.cvtColor(np.float32([[lab]]), cv2.COLOR_LAB2LRGB)[0, 0]
    return '#' + ''.join(f'{int(round(v)):02x}' for v in L.screen(rgb))


def drawn(b):
    """The planes of a building as the map draws them, in scene meters."""
    ox, oz = metres(b['ring'][0])
    out = []
    for f in b['shape']['f']:
        out.append([np.float64(r).reshape(-1, 3) / 100 + [ox, oz, 0] for r in f])
    return out


def panels(b):
    """The solar panels on a building: a plane that carries some is not read."""
    ox, oz = metres(b['ring'][0])
    for x, z, long, wide, turn, _, _, kind, *_ in b['shape'].get('u', []):
        if kind == 4:
            yield translate(rotate(box(-long / 200, -wide / 200, long / 200, wide / 200), turn - 90), ox + x / 100, oz + z / 100).buffer(0.6)


def ribs(values, use):
    """The strongest wave in a plane between 0.18 and 0.75 m: how far it stands over the noise, its length, and its strength."""
    gray = cv2.cvtColor(values, cv2.COLOR_RGB2GRAY).astype(np.float32)
    part = np.where(use, gray - gray[use].mean(), 0).astype(np.float32)
    held = cv2.GaussianBlur(use.astype(np.float32), (0, 0), 6)
    part = np.where(use, part - cv2.GaussianBlur(part, (0, 0), 6) / np.maximum(held, 0.05), 0)
    n = 128 if max(part.shape) <= 128 else 256
    power = np.abs(np.fft.rfft2(part[:n, :n], s=(n, n))) ** 2 / use.sum()
    often = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None])
    band = (often > CELL / 0.75) & (often < CELL / 0.18)
    power = np.where(band, cv2.GaussianBlur(power.astype(np.float32), (0, 0), 1), 0)
    at = np.unravel_index(np.argmax(power), power.shape)
    noise = float(np.median(power[band]))
    return (float(power[at]) / noise, float(CELL / often[at]), float(np.sqrt(power[at]))) if noise > 0 else None


def read(b):
    """Every plane of one building: how it lies, and its tone in the sun and in the shade."""
    d = L.cut_roof(b['id'], '2023')
    if d is None or d['score'][0] <= 0.12:
        return b['id'], None
    x0, z0 = d['at'][:2]
    nz, nx = d['roof'].shape
    size = (nz * L.UP, nx * L.UP)
    high, which = np.full(size, -1e9, np.float32), np.full(size, -1, np.int32)
    faces, falls, boxes = drawn(b), [], []
    for n, rings in enumerate(faces):
        a = rings[0]
        mid = a[:, :2].mean(axis=0)
        fall, *_ = np.linalg.lstsq(np.column_stack([a[:, :2] - mid, np.ones(len(a))]), a[:, 2], rcond=None)
        falls.append(fall)
        q = (a[:, :2] - [x0, z0]) / CELL - 0.5
        c0, r0 = np.clip(np.floor(q.min(axis=0)).astype(int) - 1, 0, [size[1] - 1, size[0] - 1])
        c1, r1 = np.clip(np.ceil(q.max(axis=0)).astype(int) + 2, 1, [size[1], size[0]])
        where = (slice(r0, r1), slice(c0, c1))
        boxes.append(where)
        if c1 <= c0 or r1 <= r0:
            continue
        mask = np.zeros((r1 - r0, c1 - c0), np.uint8)
        for k, ring in enumerate(rings):
            cv2.fillPoly(mask, [np.round(((ring[:, :2] - [x0, z0]) / CELL - 0.5 - [c0, r0]) * 16).astype(np.int32)], int(k == 0), shift=4)
        zz, xx = np.mgrid[r0:r1, c0:c1]
        z = fall[0] * (x0 + (xx + 0.5) * CELL - mid[0]) + fall[1] * (z0 + (zz + 0.5) * CELL - mid[1]) + fall[2]
        up = (mask > 0) & (z > high[where])
        high[where][up], which[where][up] = z[up], n
    big = lambda a: cv2.resize(ndimage.binary_dilation(a, np.ones((3, 3))).astype(np.uint8), size[::-1], interpolation=cv2.INTER_NEAREST) > 0
    over, dark = big(d['over']), big(d['dark'])
    back = L.reflectance(d['image'], '2023')
    solar = list(panels(b))
    rows = []
    for n, where in enumerate(boxes):
        here = which[where] == n
        area = float(here.sum()) * CELL**2
        slope = math.hypot(*falls[n][:2])
        row = {'n': n, 'area': area, 'slope': slope}
        rows.append(row)
        if area < 2.5:
            continue
        deep = cv2.distanceTransform(np.pad(here.astype(np.uint8), 1), cv2.DIST_L2, 5)[1:-1, 1:-1] * CELL
        # The photograph is laid on the roof to a few decimeters: what lies nearer to an edge than that may be the next plane.
        inside = deep > min(0.4, deep.max() * 0.45)
        r, c = np.unravel_index(np.argmax(deep), deep.shape)
        row |= {'deep': float(deep.max()), 'at': (x0 + (where[1].start + c + 0.5) * CELL, z0 + (where[0].start + r + 0.5) * CELL)}
        face = Polygon(faces[n][0][:, :2]).buffer(0)
        row['solar'] = sum(face.intersection(p).area for p in solar) > 0.05 * area
        zz, xx = np.nonzero(inside)
        sent = d['power'][np.clip((zz + where[0].start) // L.UP, 0, nz - 1), np.clip((xx + where[1].start) // L.UP, 0, nx - 1)]
        sent = sent[np.isfinite(sent)]
        row['sent'] = float(np.median(sent)) if len(sent) else None
        clear = inside & ~over[where]
        sunny = clear & ~dark[where]
        row |= {'seen': clear.sum() * CELL**2, 'sun': sunny.sum() * CELL**2}
        light = float(L.daylight(np.float32(falls[n][0]), np.float32(falls[n][1]), *d['sun']))
        row['light'] = light
        for name, use in (('lit', sunny), ('dim', clear)):
            if use.sum() * CELL**2 < 1.2:
                continue
            a = back[where][use] / (max(light, 0.2) if name == 'lit' else 1)
            a = a[~L.stray(a)]
            if len(a) * CELL**2 < 1:
                continue
            c = L.lab(a)
            row[name] = np.median(c, axis=0)
            row[name + ' spread'] = 1.48 * float(np.median(np.abs(c[:, 0] - row[name][0])))
            row[name + ' high'] = float(np.percentile(c[:, 0], 75))
        if clear.sum() * CELL**2 > 2.5:
            row['ribs'] = ribs(d['image'][where], sunny if row['sun'] > 2.5 else clear)
    return b['id'], rows


def given(b, row):
    """The tone and the covering the map gives a plane that has none of its own."""
    look = b.get('look') or {}
    if row['slope'] >= PITCHED:
        return look.get('roof') or look.get('roof2'), look.get('cover') or look.get('cover2') or 'shingle'
    return look.get('roof2') or look.get('roof'), look.get('cover2') or 'membrane'


def ribbed(row, cover, up, apart, faint=1.0):
    """Whether a plane is ribbed sheet: an even wave of the width of a rib, on a plane that sends the laser back as metal does."""
    if not row.get('ribs') or row['slope'] >= 0.32 or row['area'] > 150:
        return False
    over, long, strong = row['ribs']
    tone = row.get('lit') if row.get('lit') is not None else row.get('dim')
    if tone is None or math.hypot(tone[1], tone[2]) >= 9 or (row.get('lit') is not None and tone[0] < 40):
        return False
    metal = (row['sent'] or 0) >= 183
    wave = 0.22 <= long <= 0.5 and over > 240 and strong > 75 * faint and (row['area'] < 40 or over > 700) or 0.5 < long <= 0.62 and over > 700
    if 'tile' in cover or row['slope'] >= PITCHED and up < 6:
        # The rolls of a tile roof are such a wave too: only a plane that is plainly paler is sheet, or on another roof one
        # that sends back far more of the laser than the slopes do.
        return metal and wave and (up > 14 or 'tile' not in cover and apart and strong > 100)
    return metal and wave or over > 1200 and up > 9


def judged(b, row, main):
    """The tone and the covering of a plane where they are not what the map gives it, or why it is left."""
    color, cover = given(b, row)
    if not color or row['area'] < LEAST or row.get('deep', 0) < 0.55:
        return 'small', None
    if row['solar']:
        return 'solar panels', None
    own = lab_of(color)
    steep, sent = row['slope'] >= PITCHED, row['sent']
    # Bright sheet beside a covering that sends little back, seen in the shade.
    apart = sent is not None and main is not None and abs(sent - main) > 0.3 * max(main, 40)
    lit = row.get('lit') is not None and row['sun'] >= 2.5 and row['sun'] >= 0.25 * row['seen']
    if lit:
        tone = np.array(row['lit'])
        sheet = ribbed(row, cover, tone[0] - own[0], apart)
        if sheet:
            # Half of a ribbed sheet lies in the shade of its own ribs: its tone is that of the other half.
            tone[0] = max(tone[0], row['lit high'])
    elif row.get('dim') is not None and row['slope'] < 0.3 and (sent or 0) >= 185 and (main or 0) < 150 and row['seen'] > 3:
        tone = np.array(row['dim'])
        if tone[0] < 48:
            tone = L.lab(np.float32([np.clip(L.linear([int(hexed(tone)[i : i + 2], 16) for i in (1, 3, 5)]) / L.SHADOW, 0, 0.8)]))[0]
        # What the shade does to a color is known roughly: neither white nor blue is claimed on the strength of it. Of the low
        # planes read in the sun, those that send most of the laser back are the palest, and none of them is dark.
        tone[0] = np.clip(tone[0], 55 + min(max((sent - 185) / 70, 0), 1) * 22, 84)
        tone[1:] *= min(1, 6 / max(math.hypot(tone[1], tone[2]), 0.1))
        sheet = ribbed(row, cover, tone[0] - own[0], apart, 0.4) or tone[2] < -4
        if not sheet and own[0] > 52:
            return 'as pale already', None
    else:
        return 'not seen', None
    up, hue = tone[0] - own[0], math.hypot(tone[1] - own[1], tone[2] - own[2])
    if sheet and cover == 'metal-seam':
        return 'metal already', None
    if lit and not sheet:
        part = L.linear([int(hexed(tone)[i : i + 2], 16) for i in (1, 3, 5)]).mean() / max(L.linear([int(color[i : i + 2], 16) for i in (1, 3, 5)]).mean(), 1e-3)
        if abs(up) <= BRIGHTER and hue <= HUED:
            return 'the same', None
        if tone[1] < -3.5 and tone[2] > 9 and own[1] > -3:
            return 'leaves', None
        if tone[2] < -10 and own[2] > -5:
            return 'a tarpaulin or water', None
        if row['lit spread'] >= 9 and abs(up) < 25:
            return 'two tones', None
        if tone[0] > 76 and own[0] > 76:
            return 'white either way', None
        if cover == 'metal-seam' and hue < 9 and abs(up) < 25:
            return 'the light on metal', None
        if row['slope'] >= 0.2 and row['light'] > 1.1 and tone[0] > 76 and own[0] > 45 and not (apart and sent >= 185):
            return 'the sun on it', None
        if steep and hue <= HUED and (up < 14 and up > 0 or up < 0 and not (up < -20 and apart)):
            return 'the light on a slope', None
        if steep and not apart and up < 0 and row['light'] < 0.6:
            # The sky lights a north side more than the sun does, and it is blue.
            return 'the light on a slope', None
        if up < -BRIGHTER and not apart and (tone[0] < 32 or 0.1 < part < 0.42 and tone[2] - own[2] < -1.5):
            return 'shade', None
    return ('ribbed' if sheet else 'its own') + ('' if lit else ', in the shade'), (hexed(tone), laid(tone, own, cover, row['slope'], sheet))


def laid(tone, own, cover, slope, sheet):
    """What a plane of another tone is laid in."""
    if sheet:
        return 'metal-seam'
    gray = math.hypot(tone[1], tone[2]) < 9 or tone[0] > 74
    if slope < 0.2:
        # A low plane in the hue of clay is a tile roof of little fall; any other is a membrane, whatever the slopes wear.
        return cover if slope >= PITCHED and 'tile' in cover and not gray else cover if cover not in SLOPES else 'membrane'
    if cover not in SLOPES:
        return 'shingle' if tone[0] < 62 else 'metal-seam'
    # A steep white or pale gray plane on a roof of clay or of dark shingle is sheet.
    return 'metal-seam' if gray and tone[0] > 62 and (tone[0] - own[0] > 14 or 'tile' in cover) else cover


def main():
    every = []
    for name in ('island', 'scene'):
        every += json.loads((ROOT / f'src/content/{name}.generated.json').read_text())['buildings']
    looks = json.loads((DATA / 'looks-2026.json').read_text())['buildings']
    by = {b['id']: b for b in every if (b.get('shape') or {}).get('f')}
    left = {name: [tuple(map(float, p.split(','))) for p in at.split(';')] for name, at in (w.split('@') for w in LEFT.split())}
    # A roof laid since the photograph was taken shows nothing in it.
    # The main building of the hospital is a model of its own (src/atlas/street/hospital.ts).
    known = lambda i: i != 'city-392785' and not (looks.get(i, {}).get('newer') or {}).get('value') and (looks.get(i, {}).get('roof') or {}).get('confidence') != 'estimated'
    out, counts, planes, seen, area = {}, Counter(), 0, 0, 0.0
    with Pool(3) as pool:
        for i, rows in pool.imap_unordered(read, [b for b in by.values() if known(b['id'])], chunksize=4):
            if not rows:
                continue
            seen += 1
            slopes = sorted((r['sent'], r['area']) for r in rows if r.get('sent') is not None and r['slope'] >= PITCHED)
            half = np.cumsum([a for _, a in slopes])
            main_ = slopes[int(np.searchsorted(half, half[-1] / 2))][0] if slopes else None
            for r in rows:
                planes += 1
                why, what = judged(by[i], r, main_)
                if what and any(math.hypot(r['at'][0] - x, r['at'][1] - z) < 0.8 for x, z in left.get(i, [])):
                    why, what = 'looked at and left', None
                counts[why] += 1
                if what:
                    x, z = r['at']
                    area += r['area']
                    out.setdefault(i, []).append({'at': [round(x / EAST - 82.458, 7), round(27.922 - z / SOUTH, 7)], 'color': what[0], 'cover': what[1], 'area': round(r['area'], 1), 'read': why})
    for why, n in counts.most_common():
        print(f'{n:6} {why}')
    n = sum(map(len, out.values()))
    print(seen, 'roofs read,', planes, 'planes;', n, 'on', len(out), 'have their own tone or covering,', round(area), 'square meters')
    record = {
        'period': 'present',
        'built': '2026-12-25',
        'note': 'Planes of a roof that are not laid like the rest of it: the porch, the carport, the patio cover, the flat let into the slopes. Read by scripts/scene/coverings.py from the middle of each plane the map draws, in the sun, corrected for light and haze; `in the shade` marks one whose tone was worked out from its shade because it sends the laser back as sheet and white membrane do. `at` is a place well inside the plane and `area` its size in square meters: the map passes a plane over that has another size since. `cover` is ribbed or seamed sheet (metal-seam) where the photograph shows the ribs, and else what a plane of that tone and fall is laid in.',
        'sources': {'county-aerial-2023': {'title': 'Hillsborough County aerial photography, winter 2022/23'}, 'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, January 2025'}},
        'source': ['county-aerial-2023', 'usgs-lidar-2025'],
        'date': '2023-01',
        'confidence': 'interpreted',
        'counts': {'read': seen, 'buildings': len(out), 'planes': n},
    }
    body = ',\n'.join(f'    {json.dumps(i)}: {json.dumps(out[i])}' for i in sorted(out))
    (DATA / 'roof-coverings-2026.json').write_text(json.dumps(record, indent=2)[:-2] + ',\n  "buildings": {\n' + body + '\n  }\n}\n')
    return out


if __name__ == '__main__':
    main()
