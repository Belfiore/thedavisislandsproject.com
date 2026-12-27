"""The shore of Davis Islands as it is today: where the water begins, and what meets it there.

  python scripts/scene/shore.py          writes data/scene/shore-2026.json (run from the repository's own folder)
  python scripts/scene/shore.py --near   starts from the line the last run came to, for a change in what is read along it
  python scripts/scene/shore.py --fresh  reads the lidar again instead of what the last run kept in .local/scene/shore

The map's first shore was one line of OpenStreetMap, up to 14 m off and with corners no wall has. Here the line is
read from the lidar of January 2025 (cloud.py). Its pulse hardly comes back from water, and where it does it comes
back flat, so the edge of the land stands out to a hand's width:

  1. `mask` puts the lowest return of each half meter on a raster and finds the land, and its outline is a first,
     rough line. `band` unrolls what the lidar saw along such a line: a column for each meter of shore, a row for each
     quarter meter from 20 m inland to 15 m out.
  2. `edges` finds the edge in each column by the kind of shore (KINDS). A wall drops from the level of the lawn to the
     water within one row; rock, sand and mud run down to it; a mangrove ends where its leaves do. A path is laid
     through all columns that keeps to those edges and leaves out the docks, which stand out from the wall for a few
     meters and stop. What is found is unrolled and read again, `READINGS` times over.
  3. `fair` makes a wall as smooth as a wall is and keeps the corners it has, and leaves rock and mangrove a little rough.

What kind of shore it is was sorted by eye on the County's aerial of November 2022 to January 2023 (aerial.py),
unrolled in the same way and laid beside the lidar: KINDS, by the place on the shore where each kind begins. The width
of the rock, the sand and the thicket and the height of the crest are read from the lidar.

A stretch in the file has `line`, the edge of the open water, clockwise as the map is seen; `width`, how far inland of
each point of it the level ground begins (nothing for a wall); `crest`, how high the top of the bank stands over the
water that day; `berm`, how much of that is rock heaped higher than the ground behind it; `strip`, how wide a strip of concrete
runs along its top, and `foot`, how much of the height of its wall the rock lies against; `top`, where the level ground begins,
where that was drawn by hand; `sand`, how far inland a beach goes; `shallows`, what shows through the water before it;
`caps`, the color and width of a seawall's cap along it; and its source, date and confidence. `oats` are the clumps of beach
grass and brush at the airport's beach, each with how far it spreads and how high it stands. What
stands in the shore by itself (ROCKS, PIPES, FENCES, PADS, SLABS, LEDGES, WASHED, and the MUD under mangroves farther in) was drawn by eye
on the aerial, and so were the places where the survey of the ground has paving and the aerial has none (UNPAVED), with the slab that is there (POURED).
"""
import functools
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import binary_opening, gaussian_filter1d, label, maximum_filter, median_filter, uniform_filter

HERE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(HERE / 'scripts/scene'))
import cloud  # noqa: E402
import common  # noqa: E402

KEPT = Path('.local/scene/shore')
X0, Z0, X1, Z1, CELL = -600.0, -2100.0, 1400.0, 1800.0, 0.5
IN, OUT, ROW = -20.0, 15.0, 0.25
ROWS = int((OUT - IN) / ROW)
DEEP = IN + (np.arange(ROWS) + 0.5) * ROW
LIDAR = {'source': 'src-3205', 'date': '2025-01'}
AERIAL = {'source': 'src-3207', 'date': '2023-01-06'}

# Where each kind of shore begins, going clockwise round the island from its north point, in scene meters: read by eye from
# the aerial and the lidar unrolled side by side. The second list is the western islet, a seawall all the way round.
KINDS = [
    [
        (-92, -1972, 'seawall'),  # the hospital
        (122, -1631, 'mangrove'),  # a dense belt on a sloping bank along the channel, past the rehabilitation hospital and the Village's east side
        (306, -1240, 'riprap', {'rock': 'gray', 'strip': 0.8}),  # the shore of the tennis courts and the park: a low bank of rock with a pale walk behind it
        (392, -1072, 'seawall'),  # the marina
        (366, -967, 'riprap', {'rock': 'gray', 'strip': 1.6, 'before': 1.2}),  # Seaplane Basin's west side: the edge of the concrete walk, with a line of rock along its foot in the water
        (318, -868, 'seawall'),
        (577, -688, 'riprap', {'rock': 'brown', 'strip': 0.6}),  # Channel Drive, where brush hides most of the strip
        (865, -100, 'riprap', {'rock': 'brown', 'strip': 0.7}),  # and on past the airport, with a strip of concrete along its top
        (1234, 906, 'seawall'),
        (1190, 985, 'beach'),
        (1157, 1186, 'mangrove'),
        (1173, 1212, 'bank'),
        (1187.4, 1230.4, 'ramp'),  # the boat ramp
        (1196.4, 1244.2, 'riprap', {'rock': 'rubble'}),  # down the causeway: broken concrete and stone, most of it no longer than a pace
        (988, 1575.5, 'riprap', {'rock': 'pale'}),  # along the club's road to its point: slabs up to 2 m long
        (617, 1541, 'beach'),
        (651, 1526, 'seawall'),  # the yacht club's docks
        (773, 1553, 'mangrove'),
        (797, 1578, 'beach', {'deep': 9}),  # as far as the low wall of the club's yard, which is as pale
        (822, 1585, 'mangrove'),
        (977, 1532, 'beach'),  # the dog beach
        (1064, 1299, 'mangrove'),
        (1041.4, 1211, 'seawall'),  # the side of the old seaplane ramp
        (1030.2, 1204.2, 'ramp'),
        (1027.4, 1189.3, 'bank'),  # the muck and grass at the ramp's north side, with the feet of an old pier in it
        (1019.3, 1176.5, 'mangrove'),
        (1002.8, 1111.5, 'seawall'),  # the old basin's north wall, which goes on behind the mangroves (LEDGES)
        (357, 1390, 'riprap', {'rock': 'rubble'}),  # the park's spit
        (417.6, 1514, 'riprap', {'rock': 'cobble'}),  # its tip: a wide apron of stones the size of a head or two, down into the water
        (325.4, 1511, 'riprap', {'rock': 'rubble'}),
        (287.6, 1421.9, 'seawall'),
        (424, 280, 'mangrove'),
        (403, 359, 'seawall'),
        (446, 588, 'mangrove'),  # the head of the canal
        (513.3, 597, 'seawall'),
        (321, 641, 'mangrove'),
        (279, 640, 'seawall'),
        (454, 365, 'bank'),
        (478, 268, 'seawall'),
        (-235, -1666.5, 'riprap', {'rock': 'gray', 'strip': 0.5}),  # the causeway of the bridges
        (-314, -1735, 'seawall'),
    ],
    [(-353, 493, 'seawall')],
]
# Where neither reading can be followed by the rule and the line was drawn by eye on the two of them together: from its
# first place to its last. Each says why.
HAND = [
    {
        'line': [(1043.5, 1214.5), (1041.4, 1211), (1040.6, 1203.6), (1030.2, 1204.2), (1028.6, 1197), (1027.4, 1189.3), (1023.5, 1187.6), (1021.4, 1184.5), (1021.2, 1180), (1019.3, 1176.5), (1018.3, 1172)],
        'why': 'the old seaplane ramp: the edge of its slab in the water and its straight side, off which the rule cuts the corners, and the bank north of it, where the lidar has the bare bottom of a low tide',
        **AERIAL,
        'confidence': 'interpreted',
    },
    {
        'line': [(1184.4, 1228), (1187.4, 1230.4), (1196.4, 1244.2), (1198.6, 1247.6)],
        'why': 'the public boat ramp: a slab with a straight foot between its two docks, which the rule rounds',
        **AERIAL,
        'confidence': 'interpreted',
    },
    {
        'line': [(-164.4, 761), (-164.1, 757), (-163.3, 748), (-163, 744)],
        'why': "a deck cut round a boat's berth hides the wall, and the rule goes round the berth",
        **LIDAR,
        'confidence': 'interpreted',
    },
    {
        'line': [(-154.5, 678), (-154.4, 674), (-154.1, 655), (-154.1, 652.5)],
        'why': 'the same behind a boat in her lift',
        **LIDAR,
        'confidence': 'interpreted',
    },
    {
        'line': [(-358, 455.6), (-365, 451.4), (-371.5, 447), (-377.9, 441.4), (-383.8, 437), (-386, 434.9)],
        'why': 'the same beside a landing with a boat between it and the wall',
        **LIDAR,
        'confidence': 'interpreted',
    },
    {
        'line': [(205.2, 478.5), (203.2, 481.5), (201.5, 484.8), (199.6, 489.5), (198.6, 495), (197.9, 502), (197.3, 508), (197.4, 513), (198.8, 519), (200.8, 526), (202.6, 535.3), (204.8, 541), (207.1, 548.8), (208.7, 556), (210.2, 562.4), (211.6, 569.7), (212.4, 574)],
        'why': 'a row of docks and roofs along a hollow bend of the wall, from one to the next of which the rule goes straight',
        **LIDAR,
        'confidence': 'interpreted',
    },
    {
        'line': [(283.5, 638.8), (280.7, 637.9), (276.7, 636.7), (271.9, 634.2), (267.7, 631.4), (261.4, 625.7), (255.7, 620), (251.4, 615.2), (249.1, 610.4), (246.9, 606.5), (244.9, 603)],
        'why': 'the wall round a terrace that bows out 6 m, with a pool on it that gives no more light back than the water does',
        **LIDAR,
        'confidence': 'interpreted',
    },
    {
        'line': [(499.5, 589.6), (503, 594), (505.4, 599), (508.3, 603.6), (511, 607), (513, 610.8), (515, 614.4), (516.4, 617.2), (517.8, 618.7), (519, 617.6), (519.2, 615), (518.3, 611.8), (516.8, 609.2), (515.2, 607), (514.6, 603.8), (514.1, 600.4), (513.3, 597)],
        'top': [(494, 595), (496.5, 600), (498.5, 604.5), (501.5, 609), (504, 613), (506.5, 617), (509.5, 621), (513, 624), (518.5, 625), (522.5, 622), (522.3, 616), (521, 611), (519.4, 607.6), (517.6, 605.4), (516.4, 602.8), (515.6, 599.8), (514.6, 596.6)],
        'curve': True,
        'why': 'the head of the canal west of Severn Avenue: under the leaves the creek goes on 20 m farther than the rule follows it, 3 to 5 m wide, past a small dock. The lidar has no return from its water, the aerial shows it dark olive',
        **LIDAR,
        'confidence': 'interpreted',
    },
    {
        'line': [(504.4, 581.8), (501, 577.9), (497, 574), (491, 569.7), (484, 566.5), (478, 565), (474, 564.4), (470, 564.2)],
        'curve': True,
        'why': 'the wall behind a boat house, a lift and a clump of mangrove that stand in the water before it, outside of which the rule goes: by its pale cap in the aerial and the edge of the lawn in the lidar',
        **AERIAL,
        'confidence': 'interpreted',
    },
    {
        'line': [(1004.9, 1123), (1004.6, 1118.5), (1003.8, 1114.5), (1002.8, 1111.5), (996, 1113.2), (985.5, 1115.95), (976, 1118.5), (968, 1120.7)],
        'top': [(1015.5, 1123), (1015, 1118), (1014.5, 1112.5), (1013.8, 1107.6), None, None, None, None],
        'why': 'the corner of the old seaplane basin under the mangroves: the wall goes straight on and holds up the lawn behind them, and the bank comes down along its foot',
        **AERIAL,
        'confidence': 'interpreted',
    },
    {
        'line': [(309, 1457.5), (306, 1451.5), (303, 1446), (299.5, 1441), (296.6, 1436.4), (294.3, 1431.8), (291.8, 1428), (289.4, 1424.8), (287.6, 1421.9), (281.6, 1425.6), (276, 1429), (270, 1432.55), (264.5, 1435.6), (258, 1439.1), (250, 1443.5), (237.7, 1450.4), (229, 1454.8), (221, 1458.8)],
        'top': [(313.6, 1454.8), (311.2, 1449), (307, 1443.6), (302.8, 1439.2), (299.2, 1434.8), (297.2, 1430.3), (295, 1426.6), (292.6, 1423), (291.6, 1419.4), None, None, None, None, None, None, None, None, None],
        'why': "the inner corner of the park's cove, which the rule rounds: the wall runs straight on into the ground, and the rock begins at its foot, 3 to 4 m of it before the brown earth under the brush",
        **AERIAL,
        'confidence': 'interpreted',
    },
    {
        'line': [(416.6, 1500), (418, 1507), (417.8, 1514), (417, 1522), (415, 1530), (412.8, 1536.7), (410.4, 1542.4), (407.8, 1547.8), (404.2, 1553.3), (398.6, 1559), (392.2, 1562.6), (385.6, 1564.2), (379.4, 1564), (374.4, 1563.2), (368.9, 1563), (362.2, 1562.6), (356.7, 1560), (351.7, 1556.7), (346.7, 1552.2), (341.7, 1547.4), (337.8, 1541.6), (335.3, 1535.5), (332.8, 1528.9), (330.2, 1522.6), (326.7, 1514.4), (324.2, 1507.4), (323.6, 1500)],
        'top': [(405.5, 1500), (404.4, 1507), (404, 1513.6), (403.6, 1520.4), (403.6, 1526.6), (403, 1532), (401.6, 1536.4), (399.6, 1540.2), (396.6, 1543.8), (392.4, 1547), (388, 1549.2), (383.6, 1550.4), (379, 1550.8), (374.4, 1550.6), (370, 1550.4), (365, 1549.8), (360.6, 1548.4), (356.4, 1545.8), (352.4, 1542.4), (348.8, 1538.6), (345.8, 1534), (343, 1528.8), (340.4, 1523.4), (337.8, 1518), (334.6, 1511.4), (332.2, 1505.4), (331, 1499.4)],
        'curve': True,
        'why': "the apron of stones round the tip of the park's spit: the lidar has it down to the level of low water, 8 to 10 m past where the rule took the edge, and the aerial shows it dry that far",
        **AERIAL,
        'confidence': 'interpreted',
    },
]
HAND.append(
    {
        'line': [(640, -561.9), (644.9, -552.1), (645.6, -548.6), (646.2, -545.6), (647.1, -543.3), (648.9, -540.8), (651.9, -537.2), (655.3, -529.9)],
        'top': [(637.6, -561.2), (642.3, -551.6), (643.9, -548.1), (645.2, -545.3), (646.2, -543.1), (647.6, -540.4), (649.8, -536.1), (653.2, -529.5)],
        'why': 'the wall by an outfall on Channel Drive, where no rock lies for 5 m: it runs straight past, by its pale cap in the aerial, and the rule bends it',
        **AERIAL,
        'confidence': 'interpreted',
    }
)
HAND.append(
    {
        'line': [(858, 1624.6), (855, 1625.7), (850, 1627.4), (845, 1629), (840, 1630.2), (836, 1631.2), (832, 1632.6), (828, 1633.7), (824, 1634.3), (820, 1634.7), (816, 1635.6), (812, 1636.4), (806, 1636.9), (801, 1636), (796, 1635.2)],
        'top': [(856, 1618.8), (853.4, 1620), (848.6, 1621.4), (843.8, 1622.6), (838.8, 1623.8), (834.8, 1624.8), (830.8, 1625.4), (827, 1626), (823.4, 1626.8), (819.6, 1627.4), (815.6, 1627.8), (811.4, 1628.6), (806, 1629.6), (801.6, 1629.3), (796.8, 1628.6)],
        'curve': True,
        'why': 'the bank below the club, where weeds among the upper stones hide them from the rule: 7 to 8 m of pale slabs, by the aerial',
        **AERIAL,
        'confidence': 'interpreted',
    }
)
HAND.append(
    {
        'line': [(-234.9, -1666.5), (-236, -1669), (-236.4, -1674), (-237, -1677.6), (-238.6, -1678.9), (-241, -1680.4), (-244, -1681.9), (-246.6, -1683.3), (-250, -1685.7), (-253.5, -1688.5), (-257, -1691), (-259.2, -1694)],
        'top': [(-234.3, -1666.5), (-234.4, -1669), (-234.4, -1674), (-234.7, -1677.6), (-236, -1679), (-238.6, -1680.8), (-241.6, -1682.9), (-244.4, -1685), (-248, -1687.7), (-251.6, -1690.4), (-255.4, -1693.3), (-258.6, -1695.6)],
        'why': "the corner of the bridges' causeway, where a heap of broken stone 3 m wide lies before its wall, and the rule goes through the middle of it",
        **AERIAL,
        'confidence': 'interpreted',
    }
)
HAND.append(
    {
        'line': [(315.4, -1221), (321.1, -1210.4), (325.7, -1201.4), (328.3, -1196.4), (330.8, -1191.5), (333.2, -1187), (335.4, -1182.1), (337.4, -1177.6)],
        'top': [(314.4, -1221), (319.9, -1210), (324.5, -1201), (327, -1196), (329.5, -1191), (331.9, -1186.2), (334.1, -1181.8), (336.1, -1177.8)],
        'why': 'two trees that hang out over the channel by the tennis courts, whose leaves the rule took for land: the pale top of the wall runs straight on under them',
        **AERIAL,
        'confidence': 'interpreted',
    }
)
# Where a wall that the shore leaves goes on over land, or behind the bank in front of it: only its cap shows, in the lawn.
LEDGES = [
    {'line': [(1002.8, 1111.5), (1008, 1109.7), (1014, 1107.5)], 'width': 0.7, **AERIAL, 'confidence': 'interpreted'},
    {'line': [(287.6, 1421.9), (293.4, 1418.2)], 'width': 0.6, **AERIAL, 'confidence': 'interpreted'},
]
# Bare, pale ground at the shore whose edge is lost in the grass, by its outline in the aerial, off which its color is read (`toned`): broken shell and rubble
# washed out behind a wall, dry sand among brush, leaves and mud under mangroves.
WASHED = [
    {'ring': [(496.6, 1345.6), (501.8, 1341.8), (505, 1341.6), (509.6, 1338.6), (513.8, 1336.4), (515.4, 1337.4), (513.4, 1339.8), (509, 1341.8), (504.6, 1343.6), (501, 1345)], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(517.4, 1335.4), (520.6, 1332), (524.4, 1329.8), (528, 1327), (530.4, 1326.4), (530.6, 1328), (527, 1330.8), (523.4, 1333.2), (519.6, 1335.4), (517.6, 1336.6)], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(357.8, 1546), (363, 1545.6), (370, 1546.6), (378, 1547), (383, 1546), (388, 1543), (394, 1539.6), (399, 1537.4), (401, 1539.4), (397, 1544.4), (391, 1548.8), (384, 1551.6), (376, 1552), (368, 1551.6), (361, 1550.4)], **AERIAL, 'confidence': 'interpreted'},
]
# The shoulders and pull-offs of the causeway's road: loose white shell and sand, worn into the grass. Each runs in under the road's edge.
WASHED += [
    # The west side, from the bend north of the dog park down to the turning place.
    {'ring': [(1081, 1256), (1083.8, 1268.6), (1085.9, 1278.7), (1088.3, 1290), (1089, 1300), (1089.5, 1310), (1089, 1320), (1089.5, 1330), (1090, 1340), (1091.5, 1350), (1093.5, 1360), (1093.5, 1370), (1095, 1380), (1095.3, 1390), (1095.3, 1400), (1094.3, 1408), (1091.5, 1416), (1089.5, 1424), (1087, 1432), (1082.5, 1441), (1077.5, 1449), (1070.5, 1458), (1064, 1468), (1059, 1477), (1054, 1482.5), (1047, 1485), (1042.5, 1492), (1038.5, 1499), (1031.5, 1505), (1026, 1510), (1024, 1514), (1016, 1518), (1012.5, 1523), (1015, 1527.4), (1021, 1526), (1032, 1514), (1043, 1502), (1054.4, 1489), (1066.4, 1478.4), (1078, 1466), (1085.3, 1455), (1092.4, 1445.2), (1097, 1435), (1100.6, 1424.6), (1103.3, 1413), (1104.4, 1402), (1104.4, 1390), (1103.8, 1378), (1102.4, 1367), (1100.7, 1355), (1099.9, 1340), (1099.5, 1320), (1098.5, 1300), (1097.9, 1290), (1097.4, 1282.6), (1096.3, 1276), (1095, 1269.8), (1093.4, 1263), (1090.6, 1256)], **AERIAL, 'confidence': 'interpreted'},
    # The pull-off on the east side, where cars turn.
    {'ring': [(1112.7, 1360.2), (1113.5, 1370), (1114, 1380), (1113.5, 1392), (1114.5, 1398), (1119, 1402), (1124.5, 1405.5), (1124, 1412), (1121.5, 1418), (1115.5, 1422.5), (1109, 1426.5), (1103, 1429.5), (1099, 1430.6), (1101, 1420), (1102.8, 1410), (1103, 1400), (1103, 1385), (1102.6, 1370), (1102.8, 1360.2)], **AERIAL, 'confidence': 'interpreted'},
    # Before the dog park's gate.
    {'ring': [(1103.6, 1329), (1120.5, 1329), (1120.4, 1338.6), (1112.4, 1339.6), (1111.6, 1351), (1107.4, 1352.4), (1104.2, 1352)], **AERIAL, 'confidence': 'interpreted'},
    # Where the dogs have worn the grass away.
    {'ring': [(1136, 1350), (1141, 1348), (1146.5, 1347), (1146.5, 1350), (1143, 1354), (1140, 1357), (1137, 1356), (1136, 1353)], **AERIAL, 'confidence': 'interpreted'},
    # The verge on the side of the rocks, where the brush leaves it open.
    {'ring': [(995, 1546.3), (1001.2, 1540.8), (1012.4, 1533.4), (1014.5, 1537.5), (1011, 1541), (1010.5, 1546.5), (1003, 1550), (997, 1553)], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(1018.5, 1528.6), (1028, 1520.6), (1032, 1517.6), (1034, 1521), (1031, 1527.5), (1026, 1531.5), (1021, 1534)], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(1032.6, 1516.2), (1045.8, 1500.6), (1049, 1505), (1047, 1512), (1044.5, 1516), (1040, 1518.5), (1035.5, 1520.5)], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(1054.5, 1490.2), (1063, 1481), (1066, 1487.5), (1066.5, 1491.5), (1061.5, 1494), (1056, 1498), (1053, 1496)], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(1075.8, 1465.4), (1087.8, 1448.4), (1094.8, 1437), (1099, 1441.5), (1092, 1454), (1088, 1460), (1084, 1467.5), (1079, 1470)], **AERIAL, 'confidence': 'interpreted'},
    # The club's yard beside its dock, and the edge of its road where boats stand under the mangroves.
    {'ring': [(804, 1586), (816, 1586), (818, 1590), (818.6, 1607), (805.4, 1607)], 'tone': '#d6cebe', **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(866, 1599.6), (868, 1590), (878, 1586), (887, 1583.5), (894, 1583), (901, 1585), (901.4, 1591.6), (885, 1596.6), (866.6, 1601)], **AERIAL, 'confidence': 'interpreted'},
]
# Ground that is no paving, though the survey of the ground took it for that, by a place in each: dry grass at the foot of a wall, boats on
# their trailers, rock, a verge, and the shell of the shoulders above. A `hedge` within 6 m of one is no hedge either.
UNPAVED = [
    {'at': [(216.4, 1460.1), (222.4, 1455.9), (232.3, 1453.2), (245.9, 1445.3), (285.9, 1422.9), (288.6, 1426.7), (295.6, 1436), (302, 1448), (519.1, 1329.6)], **AERIAL, 'confidence': 'interpreted'},
    {'at': [(892.3, 1608.8), (894.6, 1603.2), (898.4, 1605.3), (908.6, 1602), (930, 1583), (979, 1568)], **AERIAL, 'confidence': 'interpreted'},
    {'at': [(649.6, -536.4)], **AERIAL, 'confidence': 'interpreted'},
    {'at': [(1006.5, 1545.6), (1029.3, 1530.9), (1043.5, 1514.2), (1057.2, 1501), (1071.3, 1464.6), (1064.3, 1489.3), (1082.7, 1470.4), (1092.7, 1304.9), (1097, 1378), (1096.6, 1391.4), (1110.4, 1362.4), (1112, 1400), (1140.9, 1351.5)], **AERIAL, 'confidence': 'interpreted'},
]
# And what is paved there: the club's road, with grass on both sides on which boats and trailers stand; the slab by its dock; and two spaces for
# the disabled and the walk to the gate of the dog park.
POURED = [
    {'ring': [(805.6, 1606.5), (818, 1606.8), (830, 1605.6), (845, 1603.2), (860, 1600), (880, 1595), (900, 1589.6), (920, 1582), (940, 1573), (955, 1566), (970, 1558.8), (981, 1552.6), (988.4, 1548), (992, 1552.8), (984, 1559.3), (970, 1567.2), (955, 1573.9), (940, 1580.4), (920, 1590), (900, 1598.4), (880, 1604), (860, 1607.6), (845, 1609.8), (830, 1611.8), (818, 1613), (805.6, 1613.2)], 'made': 'asphalt', 'tone': '#bfb9aa', **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(832.2, 1589.4), (843.9, 1592.8), (836, 1604.8), (825.3, 1606.2)], 'made': 'concrete', 'tone': '#dcd6c8', **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(1107.2, 1351.7), (1111.3, 1351.7), (1111.3, 1344.7), (1112.8, 1344.7), (1112.8, 1340), (1118.3, 1340), (1118.3, 1347.8), (1112.9, 1347.8), (1112.9, 1351.7), (1113.2, 1360.6), (1106.9, 1360.6)], 'made': 'concrete', 'tone': '#e4dfd2', **AERIAL, 'confidence': 'interpreted'},
]
# Lawn that is mown up to the wall. Behind the wall of the airport the ground is a flat bank 6 m wide, 0.4 to 0.7 m over the swale behind it, and by the lidar
# nothing on it stands more than 0.1 m high. A rule for clipped beds took the bank for one: the aerial shows it mown and not one shrub. No low shrub is drawn in it.
MOWN = [
    {'ring': [(1103.7, 398.5), (1114.7, 421), (1125.7, 443.4), (1136.6, 465.9), (1148.9, 492.1), (1160, 514.5), (1173.4, 541.1), (1186.9, 569), (1199, 594.3), (1210.2, 617.6), (1222, 642), (1232.5, 664.4), (1242.3, 691.7), (1250.3, 722.6), (1254.4, 748.1), (1256.6, 776.8), (1256.4, 801.5), (1253.5, 833.2), (1248.4, 860.4), (1240.3, 889), (1234.7, 906.3), (1225.1, 903.2), (1230.6, 886.1), (1238.6, 858.1), (1243.5, 831.8), (1246.3, 801), (1246.5, 777.2), (1244.4, 749.3), (1240.4, 724.7), (1232.6, 694.7), (1223.1, 668.2), (1212.9, 646.4), (1201.1, 622), (1189.9, 598.7), (1177.8, 573.4), (1164.4, 545.6), (1151, 519), (1139.8, 496.5), (1127.5, 470.3), (1116.7, 447.9), (1105.7, 425.5), (1094.7, 403)], **AERIAL, 'confidence': 'interpreted'},
]
# Ground under mangroves farther back than a band along the water, all shade, dead leaves and mud: round the head of the canal west of
# Severn Avenue, by the crowns of the aerial and the ground of the lidar.
MUD = [
    {
        'ring': [(493, 597), (494, 595), (496.5, 600), (498.5, 604.5), (501.5, 609), (504, 613), (506.5, 617), (509.5, 621), (513, 624), (518.5, 625), (522.5, 622), (522.3, 616), (521, 611), (519.4, 607.6), (522, 604), (526, 611), (530, 621), (529, 633), (521, 645), (515, 648), (511, 640), (505, 626), (500, 612)],
        'tone': '#5b5138',
        **AERIAL,
        'confidence': 'interpreted',
    },
    # Bare earth and dead leaves between the rock and the brush at the inner corner of the park's cove.
    {'ring': [(291.4, 1419.4), (293.2, 1418.6), (295.6, 1421.4), (297.6, 1425.6), (299.6, 1430.6), (301.4, 1434.4), (304.6, 1438.4), (302.6, 1439.2), (299, 1434.8), (297, 1430.3), (294.8, 1426.6), (292.4, 1423)], 'tone': '#a99a7f', **AERIAL, 'confidence': 'interpreted'},
]
# Rock that stands in the water by itself: the breakwater off the beach at the airport's south end.
ROCKS = [
    {'ring': [(1168, 1126), (1169.5, 1124.3), (1172, 1125), (1173, 1130), (1173.3, 1138), (1173, 1143), (1171.5, 1145.3), (1169, 1145), (1167.8, 1141), (1167.2, 1133)], 'rock': 'gray', **LIDAR, 'confidence': 'measured'},
    {'ring': [(1148.6, 1081.6), (1152, 1081.2), (1157, 1083), (1160, 1085.6), (1157, 1086.6), (1152, 1085.4), (1148.4, 1084.4)], 'rock': 'gray', **LIDAR, 'confidence': 'measured'},  # round an outfall
]
# Drains whose pipe is seen where it comes out: from its foot on the shore to its mouth. And fences that go out into the water.
PIPES = [
    {'line': [(1149.5, 1082.6), (1160, 1085.9)], 'width': 0.6, **AERIAL, 'confidence': 'interpreted'},
    {'line': [(364, 1553.5), (362, 1564)], 'width': 0.7, **AERIAL, 'confidence': 'interpreted'},
]
FENCES = [
    {'line': [(1147.7, 1077.8), (1163.6, 1082.6), (1161.6, 1089.9), (1146.8, 1085.6), (1147.7, 1077.8)], 'height': 1.2, **AERIAL, 'confidence': 'interpreted'},
    {'line': [(1157.5, 1184), (1170.5, 1175.8)], 'height': 1.2, **AERIAL, 'confidence': 'interpreted'},
    {'line': [(1231, 912.4), (1238, 914.6)], 'height': 1.2, **AERIAL, 'confidence': 'interpreted'},
]
# Slabs of concrete that were poured behind the strip along the airport's rock, from one place on the shore to another, in the aerial.
PADS = [
    {'line': [a, b], **AERIAL, 'confidence': 'interpreted'}
    for a, b in [
        ((970.4, 121.4), (981, 144)),
        ((1000.4, 183.4), (1008.9, 201.4)),
        ((1009.7, 202.7), (1011.4, 205.8)),
        ((1026.3, 236.3), (1027.1, 238.1)),
        ((1034.4, 252.3), (1035.7, 257.1)),
        ((1042.9, 269.9), (1046.8, 276.9)),
        ((1082.4, 351.8), (1090.9, 368.8)),
        ((1101.5, 389.8), (1109.2, 407.2)),
        ((1151.5, 495.4), (1154.1, 503)),
        ((1161.4, 514.8), (1164, 520.2)),
        ((1175, 542.6), (1181, 554.2)),
        ((1190.4, 574), (1196.5, 586.1)),
        ((1216.8, 626.8), (1219, 631.3)),
    ]
]
# The flat of the old seaplane ramp, behind the slope of it: a sheet of pale concrete on which the road ends, and the older, paler strip
# between that and the slope. By their corners, with how many slabs each is across and along, by the joints seen in the aerial.
SLABS = [
    {'ring': [(1041.4, 1184.6), (1055.9, 1182.9), (1058.2, 1205.6), (1049.5, 1206.8), (1041, 1208), (1040.6, 1203.6)], 'joints': [3, 4], **AERIAL, 'confidence': 'interpreted'},
    # The head of the public boat ramp, between the road and the slope of it.
    {'ring': [(1177, 1237), (1183.7, 1232.4), (1191.8, 1244.8), (1185, 1249.4)], 'joints': [2, 2], **AERIAL, 'confidence': 'interpreted'},
    {'ring': [(1032.5, 1187.9), (1041.4, 1186.6), (1041.1, 1203.4), (1034.5, 1204)], 'joints': [2, 3], **AERIAL, 'confidence': 'interpreted'},
]


# The first, rough line ----------------------------------------------------------------------------------------------


def mask():
    """The land on a raster of half meters, from the lowest return of each cell."""
    import cv2
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree

    wide, high = int((X1 - X0) / CELL), int((Z1 - Z0) / CELL)
    low = np.full(wide * high, np.inf, np.float32)
    rings = cloud.shore()
    dense = np.vstack([np.vstack([a + (b - a) * np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / 5)))[:, None] for a, b in zip(r, r[1:])]) for r in rings])
    near = cKDTree(dense)
    for bx in range(int(X0 // 50), int(X1 // 50)):
        for bz in range(int(Z0 // 50), int(Z1 // 50)):
            if near.query([bx * 50 + 25, bz * 50 + 25])[0] > 75:
                continue
            p = cloud.load(bx * 50, bz * 50, bx * 50 + 50, bz * 50 + 50)
            ok = (p['c'] != 7) & (p['c'] != 18)
            np.minimum.at(low, ((p['z'][ok] - Z0) / CELL).astype(int) * wide + ((p['x'][ok] - X0) / CELL).astype(int), p['y'][ok])
    low = low.reshape(high, wide)
    pixel = lambda r: np.round((np.asarray(r) - [X0, Z0]) / CELL - 0.5).astype(np.int32)  # noqa: E731
    old, band, docks = (np.zeros((high, wide), np.uint8) for _ in range(3))
    for r in rings:
        cv2.fillPoly(old, [pixel(r)], 1)
        cv2.polylines(band, [pixel(r)], True, 1, thickness=int(30 / CELL))
    for d in json.loads((HERE / 'data/scene/grounds-2026.json').read_text())['docks']:
        cv2.fillPoly(docks, [pixel(common.metres(d['ring']))], 1)
    # Water comes back up to 0.4 m high on a day with a high tide, and what is over 3.2 m is a crown or a roof.
    land = ((low > 0.45) & (low < 3.2)).astype(np.uint8)
    land[(low >= 3.2) & np.isfinite(low) & (old == 1)] = 1
    land[cv2.dilate(docks, np.ones((3, 3), np.uint8)) == 1] = 0
    # The two bridges between the islands, over what the old map has as water.
    for x, z in ((-75, 190), (-190, 565)):
        r = int(28 / CELL)
        j, i = int((z - Z0) / CELL), int((x - X0) / CELL)
        part = (slice(j - r, j + r), slice(i - r, i + r))
        land[part][old[part] == 0] = 0
    away = cv2.distanceTransform(1 - old, cv2.DIST_L2, 3) * CELL
    land[away > 16] = 0
    land[band == 0] = old[band == 0]
    disc = lambda m: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(round(m / CELL)) + 1,) * 2)  # noqa: E731
    land = cv2.morphologyEx(land, cv2.MORPH_CLOSE, disc(1))
    # A pool is no sea, and a dock no land: what is left of the docks is narrower than 8 m and stands out farther than a corner does.
    _, lab = cv2.connectedComponents(1 - land, connectivity=4)
    sea = np.isin(lab, np.setdiff1d(np.unique(lab[(band == 0) & (old == 0)]), [0]))
    land = (~sea).astype(np.uint8)
    core = cv2.morphologyEx(land, cv2.MORPH_OPEN, disc(4))
    n, lab = cv2.connectedComponents(((land == 1) & (core == 0)).astype(np.uint8), connectivity=8)
    out = nd.maximum(cv2.distanceTransform(1 - core, cv2.DIST_L2, 3) * CELL, lab, np.arange(n))
    corner = out < 2.2
    corner[0] = False
    core[corner[lab]] = 1
    found, _ = cv2.findContours(core, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    lines = [c[:, 0, :] * CELL + [X0 + CELL / 2, Z0 + CELL / 2] for c in found]
    lines = sorted((p for p in lines if len(p) > 1200), key=len, reverse=True)
    assert len(lines) == 2, f'the island and its islet, not {len(lines)} shores'
    return [walked(smooth(even(p, 0.5), 7)) for p in lines]


def length(p):
    q = np.vstack([p, p[:1]])
    return np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))], q


def even(p, step):
    """A closed line walked at an even pace."""
    s, q = length(p)
    t = np.linspace(0, s[-1], max(8, int(round(s[-1] / step))), endpoint=False)
    return np.column_stack([np.interp(t, s, q[:, k]) for k in (0, 1)])


def smooth(p, sigma):
    return np.column_stack([gaussian_filter1d(p[:, k], sigma, mode='wrap') for k in (0, 1)])


def walked(p):
    """Clockwise as the map is seen, a place for each meter, from the place nearest the first of its KINDS."""
    p = even(p, 1.0)
    x, z = p.T
    if np.sum(x * np.roll(z, -1) - np.roll(x, -1) * z) < 0:
        p = p[::-1]
    return p


# The shore unrolled -------------------------------------------------------------------------------------------------


def frame(p):
    """The way along the line and the way out to the water, at each of its places."""
    t = smooth(np.roll(p, -1, 0) - np.roll(p, 1, 0), 2)
    t /= np.hypot(*t.T)[:, None]
    return t, np.column_stack([t[:, 1], -t[:, 0]])


def band(p):
    """The lowest and the highest return in each cell of the unrolled shore, and the lowest that was filed as ground."""
    from scipy.spatial import cKDTree

    _, n = frame(p)
    shape = (len(p), ROWS)
    low, ground, top = np.full(shape, np.inf, np.float32), np.full(shape, np.inf, np.float32), np.full(shape, -np.inf, np.float32)
    near = cKDTree(p)
    for bx, bz in sorted(set(map(tuple, np.floor(np.vstack([p + d * n for d in (IN, -10, 0, 8, OUT)]) / 50).astype(int)))):
        c = cloud.load(bx * 50, bz * 50, bx * 50 + 50, bz * 50 + 50)
        ok = (c['c'] != 7) & (c['c'] != 18)
        q, y, k = np.column_stack([c['x'][ok], c['z'][ok]]), c['y'][ok], c['c'][ok]
        away, i = near.query(q, distance_upper_bound=-IN + 0.5)
        hit = np.isfinite(away)
        q, y, k, i = q[hit], y[hit], k[hit], i[hit]
        j = np.floor((((q - p[i]) * n[i]).sum(1) - IN) / ROW).astype(int)
        hit = (j >= 0) & (j < ROWS)
        i, j, y, k = i[hit], j[hit], y[hit], k[hit]
        np.minimum.at(low, (i, j), y)
        np.maximum.at(top, (i, j), y)
        np.minimum.at(ground, (i[k == 2], j[k == 2]), y[k == 2])
    return low, ground, top


def kinds_of(p, which):
    """The kind of each place, from where one begins to where the next does, and which of the stretches it is in."""
    starts = sorted((int(np.argmin(np.hypot(p[:, 0] - x, p[:, 1] - z))), kind) for x, z, kind, *_ in KINDS[which])
    out, part = np.empty(len(p), object), np.zeros(len(p), int)
    for k, ((a, kind), (b, _)) in enumerate(zip(starts, [*starts[1:], (starts[0][0] + len(p), '')])):
        out[np.arange(a, b) % len(p)] = kind
        part[np.arange(a, b) % len(p)] = k
    return out, part


def extras_of(which, p, at):
    """What else the eye saw of the stretch that begins at this place: the make of its rock, and a concrete strip along its top."""
    row = min(KINDS[which], key=lambda k: np.hypot(p[at][0] - k[0], p[at][1] - k[1]))
    return row[3] if len(row) > 3 else {}


#: On file as a pool, but by the aerial it is the green shallow water along the foot of a wall.
NO_POOL = {'poo-174-15093'}


def over(p, what, more):
    """Which cells of the unrolled shore lie on what was traced before: the `docks`, with the boathouses and lifts, or the `pools`."""
    import shapely
    from shapely.geometry import Polygon

    _, n = frame(p)
    at = p[:, None, :] + n[:, None, :] * DEEP[None, :, None]
    known = shapely.union_all([Polygon(common.metres(d['ring'])).buffer(more) for d in json.loads((HERE / 'data/scene/grounds-2026.json').read_text())[what] if d['id'] not in NO_POOL])
    shapely.prepare(known)
    return shapely.contains_xy(known, at[..., 0].ravel(), at[..., 1].ravel()).reshape(len(p), ROWS)


def path(cost, steep):
    """The cheapest way through the columns, round the ring: what a column asks for, and `steep` for each meter it moves."""
    turn = min(150, len(cost) // 2)
    c = np.vstack([cost[-turn:], cost, cost[:turn]])
    move = np.abs(DEEP[:, None] - DEEP[None, :]) * steep
    sum_, came = c[0].copy(), np.zeros(c.shape, np.int32)
    for i in range(1, len(c)):
        whole = sum_[None, :] + move
        came[i] = whole.argmin(1)
        sum_ = whole[np.arange(ROWS), came[i]] + c[i]
    way = np.empty(len(c), int)
    way[-1] = sum_.argmin()
    for i in range(len(c) - 1, 0, -1):
        way[i - 1] = came[i][way[i]]
    return way[turn:-turn]


def edges(p, low, ground, top, kinds):
    """How far out of the line the edge of the water lies in each column, and whether it was seen there."""
    n = len(p)
    wall = np.isin(kinds, ['seawall'])
    seen = np.where(np.isfinite(low), low, np.nan)
    docks, pools = over(p, 'docks', 0.6), over(p, 'pools', 0.9)
    # The level of the lawn behind the wall: the middle of what lies 1 to 6 m inland, over 25 m of shore.
    inland = np.where((DEEP > -6) & (DEEP < -1) & (seen > 0.8) & (seen < 3.4), seen, np.nan)
    with np.errstate(all='ignore'):
        import warnings

        warnings.simplefilter('ignore')
        level = np.nanmedian(inland, axis=1)
        level = np.array([np.nanmedian(level[np.arange(i - 12, i + 13) % n]) for i in range(n)])
        level = np.where(np.isnan(level), 1.8, level)
        sea = np.nanmedian(np.where((DEEP > 1) & (seen < 0.45), seen, np.nan), axis=1)
        sea = np.array([np.nanmedian(sea[np.arange(i - 15, i + 16) % n]) for i in range(n)])
        sea = np.where(np.isnan(sea), -0.1, sea)
    # A cap may lie well below the lawn behind it, but it stands clear of the water, and a crown or a boat above it does not count.
    # A terrace behind a pool is higher than the lawns beside it, so the level right there counts too.
    with np.errstate(all='ignore'):
        there = np.nanmedian(np.where((DEEP > -5) & (DEEP < 0.5) & (seen > 0.8) & (seen < 4.2) & np.isfinite(ground), seen, np.nan), axis=1)
        there = np.array([np.nanmedian(there[np.arange(i - 3, i + 4) % n]) for i in range(n)])
    ceiling = np.fmax(level, np.where(np.isnan(there), 0, there))[:, None] + 0.7
    # The docks were traced beside the map's first shore, and where the wall stands farther out than that, land was taken for
    # one. What goes on level from the lawn, without a gap and for 15 m of shore and more, is land; no dock here is as wide as that.
    even_ = np.abs(seen - np.where(np.isnan(there), level, there)[:, None]) < 0.4
    flush = uniform_filter((even_ | pools).astype(np.float32), (15, 1), mode='wrap') > 0.86
    flush = maximum_filter(flush, (15, 1), mode='wrap')
    flush[:, DEEP < -1] = True
    # The outlines of the docks go half a meter past what they were traced from, and so does this.
    docks &= ~maximum_filter(np.logical_and.accumulate(flush, 1) & (even_ | pools), (1, 9))
    firm = ((seen > sea[:, None] + 0.75) & (seen < ceiling) | pools) & ~docks
    crown = seen > ceiling + 0.7
    wet = (~np.isfinite(seen) | (seen < sea[:, None] + 0.45)) & ~pools
    cost = np.full((n, ROWS), 0.6, np.float32)
    for j in range(4, ROWS - 4):
        here = wall & firm[:, j] & (firm[:, j - 3 : j + 1].sum(1) >= 3) & ~docks[:, j + 1]
        beyond = slice(j + 1, j + 5)
        cost[here & (wet | crown)[:, j + 1] & ((wet | crown)[:, beyond].sum(1) >= 3), j] = 0.2  # under a tree that hangs over the water
        cost[here & wet[:, j + 1] & (wet[:, beyond].sum(1) >= 3), j] = 0
    # A pool gives no return either, and its rim looks like a wall with the sea behind it: an edge with firm ground farther out counts for less.
    outer = np.flip(np.cumsum(np.flip(firm, 1), 1), 1) - firm
    cost[wall[:, None] & (cost < 0.3) & (outer >= 3)] += 0.32
    # Rock, sand and mud: the last cell that stands clear of the water, with no more than two gaps on the way to it.
    clear = (seen > sea[:, None] + 0.22) & (seen < sea[:, None] + 3) & ~docks
    leaf = np.where(np.isfinite(top), top, -9) > sea[:, None] + 0.6
    for i in np.flatnonzero(~wall):
        thick = kinds[i] == 'mangrove'
        good = (leaf[i] & ~docks[i]) if thick else clear[i]
        # Leaves count only where they hang low: over a mangrove's roots, not over a lawn.
        last, gaps = None, 0
        for j in range(int((-6 - IN) / ROW), ROWS):
            if good[j]:
                last, gaps = j, 0
            else:
                gaps += 1
                if gaps > (2 if thick else 3) and last is not None:
                    break
        if last is not None:
            cost[i, last] = 0
            for by, less in ((-1, 0.2), (1, 0.2), (-2, 0.4), (2, 0.4)):
                if 0 <= last + by < ROWS:
                    cost[i, last + by] = min(cost[i, last + by], less)
    way = path(cost, 1.1)
    d = IN + (way + 1) * ROW
    hit = cost[np.arange(n), way] < 0.55
    # The leaves of a mangrove hang about 0.7 m over the water beyond its outer roots.
    d = np.where(kinds == 'mangrove', d - 0.7, d)
    return d, trusted(d, hit, wall), level, sea


def trusted(d, hit, wall):
    """What was seen of a wall without the odd edge of a dock or a boat: a few meters seen by themselves, out of line with the wall on both sides."""
    n = len(d)
    hit = hit.copy()
    for least in (4, 7, 10):
        first = [i for i in range(n) if hit[i] and not hit[i - 1]]
        runs_ = []
        for a in first:
            b = a
            while hit[b % n] and b - a < n:
                b += 1
            runs_.append((a, b))
        for k, (a, b) in enumerate(runs_):
            if b - a >= least or not wall[a] or len(runs_) < 3:
                continue
            (_, before), (after, _) = runs_[k - 1], runs_[(k + 1) % len(runs_)]
            x0, x1 = before - 1 - (n if before > a else 0), after + (n if after < b else 0)
            if x1 - x0 > 70 or x1 <= x0:
                continue
            i = np.arange(a, b)
            line = np.interp(i, [x0, x1], [d[x0 % n], d[x1 % n]])
            if np.abs(d[i % n] - line).max() > 0.55:
                hit[i % n] = False
    return hit


def bridged(d, hit):
    """What was not seen, by the straight way between what was."""
    n = len(d)
    at = np.flatnonzero(hit)
    return np.interp(np.arange(n), np.r_[at - n, at, at + n], np.tile(d[at], 3))


def moved(p, d):
    _, n = frame(p)
    return p + n * d[:, None]


def spanned(p, hit, wall):
    """The line with each part of a wall that a dock or a boat hides drawn as the curve its two seen ends lead into."""
    n = len(p)
    p = p.copy()
    lost = wall & ~hit
    first = [i for i in range(n) if lost[i] and not lost[i - 1]]
    for a in first:
        b = a
        while lost[b % n]:
            b += 1
        if b - a < 3 or b - a > 45:
            continue
        before, after = np.arange(a - 7, a), np.arange(b, b + 7)
        if (wall[before % n] & hit[before % n]).sum() < 4 or (wall[after % n] & hit[after % n]).sum() < 4:
            continue
        A, B = p[(a - 1) % n], p[b % n]
        long = np.hypot(*(B - A))
        way = lambda k: (lambda v: v / max(np.hypot(*v), 1e-6))(p[k[-1] % n] - p[k[0] % n])  # noqa: E731
        u, v = way(before) * long, way(after) * long
        # Where an end turns away by more than half a right angle it is a corner that was seen, and the wall goes straight from it.
        across = (B - A) / max(long, 1e-6)
        u, v = (across * long if (w @ across) < 0.7 * long else w for w in (u, v))
        t = np.linspace(0, 1, b - a + 2)[1:-1, None]
        p[np.arange(a, b) % n] = (2 * t**3 - 3 * t**2 + 1) * A + (t**3 - 2 * t**2 + t) * u + (3 * t**2 - 2 * t**3) * B + (t**3 - t**2) * v
    return p


# The line made fair -------------------------------------------------------------------------------------------------


def corners(p, wall):
    """Where a wall turns within a few meters by more than a curve would: the places to keep sharp."""
    n = len(p)
    found = []
    ahead, back = np.roll(p, -6, 0) - np.roll(p, -1, 0), np.roll(p, 1, 0) - np.roll(p, 6, 0)
    turn = np.degrees(np.abs(np.angle(np.exp(1j * (np.arctan2(ahead[:, 1], ahead[:, 0]) - np.arctan2(back[:, 1], back[:, 0]))))))
    while True:
        i = int(np.argmax(np.where(wall, turn, 0)))
        if not wall[i] or turn[i] < 32:
            break
        found.append(i)
        turn[np.arange(i - 7, i + 8) % n] = 0
    return sorted(found)


def fair(p, kinds):
    """A wall as smooth as it was built, between the corners it has, and the rest a little smoother than it was read."""
    n = len(p)
    wall = np.isin(kinds, ['seawall'])
    sigma = np.select([wall, kinds == 'riprap', kinds == 'beach', kinds == 'mangrove'], [3.2, 1.6, 3.0, 1.6], 1.8)
    keep = corners(p, wall)
    ends = keep or [0]
    out = p.copy()
    for a, b in zip(ends, [*ends[1:], ends[0] + n]):
        k = np.arange(a, b + 1) % n
        piece = p[k]
        if len(k) < 5:
            continue
        # A piece is carried on past its ends in the way it was going, turned about its end, so that it ends where it did.
        m = min(14, len(k) - 1)
        whole = np.vstack([2 * piece[0] - piece[m:0:-1], piece, 2 * piece[-1] - piece[-2 : -m - 2 : -1]])
        done = [np.column_stack([gaussian_filter1d(whole[:, c], s, mode='nearest') for c in (0, 1)])[m : m + len(k)] for s in (1.6, 1.8, 3.0, 3.2)]
        for s, q in zip((1.6, 1.8, 3.0, 3.2), done):
            pick = np.isclose(sigma[k], s)
            out[k[pick]] = q[pick]
    return out, keep


def thinned(p, keep, by):
    """The places of a closed line without those that lie within `by` meters of the line of the rest (Douglas and Peucker)."""
    n = len(p)
    ends = sorted(set(keep) | {0, n // 3, 2 * n // 3})
    left = set(ends)
    for a, b in zip(ends, [*ends[1:], ends[0] + n]):
        spans = [(a, b)]
        while spans:
            i, j = spans.pop()
            if j - i < 2:
                continue
            k = np.arange(i + 1, j)
            A, B = p[i % n], p[j % n]
            v = B - A
            long = np.hypot(*v)
            q = p[k % n] - A
            off = np.abs(q[:, 0] * v[1] - q[:, 1] * v[0]) / long if long > 1e-6 else np.hypot(*q.T)
            worst = int(off.argmax())
            if off[worst] > by:
                left.add(int(k[worst] % n))
                spans += [(i, int(k[worst])), (int(k[worst]), j)]
    return np.array(sorted(left))


# The slope behind the line ------------------------------------------------------------------------------------------


def slopes(low, ground, kinds, level, sea, strips):
    """
    How far inland of each place the level ground begins, and how high the top of the bank stands over the water. Where a strip
    of concrete runs along the top of the rock (`strips`) it is the cap of a low wall that the rock lies against: the slope ends at
    the face of that wall, and `foot` is how much of the height the rock covers there.
    """
    n = len(kinds)
    foot = np.full(n, np.nan)
    seen = np.where(np.isfinite(ground), ground, np.where(np.isfinite(low), low, np.nan))
    here = DEEP < 0.5
    width, crest, berm = np.zeros(n), np.full(n, np.nan), np.zeros(n)
    for i in range(n):
        if kinds[i] == 'seawall':
            crest[i] = level[i] - sea[i]
            continue
        rows = seen[np.arange(i - 2, i + 3) % n]
        with np.errstate(all='ignore'):
            line = np.nanmedian(rows, axis=0)[here][::-1]  # from the water inland
        deep = -DEEP[here][::-1]
        high = np.nanpercentile(line[deep < 14], 90) if np.isfinite(line[deep < 14]).any() else level[i]
        good = np.isfinite(line)
        reach = np.flatnonzero(good & (line > sea[i] + 0.86 * (high - sea[i])))
        width[i] = deep[reach[0]] if len(reach) else 3
        crest[i] = high - sea[i]
        if strips[i]:
            # The face is where the ground steps up most within half a meter.
            rise = np.where((deep[:-2] > 0) & (deep[:-2] < 5), line[2:] - line[:-2], np.nan)
            width[i] = np.nan
            if np.isfinite(rise).any() and np.nanmax(rise) > 0.3:
                k = int(np.nanargmax(rise))
                top = np.nanmedian(line[k + 2 : k + 8]) if np.isfinite(line[k + 2 : k + 8]).any() else high
                width[i], crest[i] = deep[k + 1], top - sea[i]
                foot[i] = np.clip((line[k] - sea[i]) / max(0.5, top - sea[i]), 0.1, 0.9)
            continue
        # The south end's rock was heaped higher than the ground behind it: it ends where its back comes down to the lawn.
        if kinds[i] == 'riprap' and len(reach):
            lawn = np.nanmedian(line[(deep > width[i] + 4) & (deep < width[i] + 9)]) if np.isfinite(line[(deep > width[i] + 4) & (deep < width[i] + 9)]).any() else high
            if high - lawn > 0.35:
                berm[i] = high - lawn
                top = int(np.nanargmax(np.where(deep < width[i] + 5, line, np.nan)))
                back = np.flatnonzero((np.arange(len(line)) > top) & good & (line < lawn + 0.25 * (high - lawn)))
                width[i] = min(deep[back[0]] if len(back) else width[i], deep[top] + 4)
    # Where the step was not seen, between the places where it was.
    seen = np.isfinite(width)
    width = np.where(seen, width, np.interp(np.arange(n), np.flatnonzero(seen), width[seen], period=n))
    known = np.isfinite(foot)
    foot = np.where(known, foot, np.interp(np.arange(n), np.flatnonzero(known), foot[known], period=n) if known.any() else 0.5)
    return width, crest, berm, foot


def ruled(p, d, width, strips, part):
    """The width of each slope that ends at the face of a low wall, with that wall as straight as it was built: the rock before it wanders, and the wall does not."""
    n = len(p)
    out = width.copy()
    normal = frame(p)[1]
    for a, b in runs(part):
        k = np.arange(a, b) % n
        if not strips[k[0]] or len(k) < 12:
            continue
        face = p[k] + normal[k] * (d[k] - width[k])[:, None]
        m = min(20, len(k) - 1)
        whole = np.vstack([2 * face[0] - face[m:0:-1], face, 2 * face[-1] - face[-2 : -m - 2 : -1]])
        # Once over for what the rule misread, and once more for what is left of it.
        whole = np.column_stack([gaussian_filter1d(median_filter(whole[:, c], 9, mode='nearest'), 7, mode='nearest') for c in (0, 1)])
        wall = whole[m : m + len(k)]
        edge = p[k] + normal[k] * d[k][:, None]
        for i, q in enumerate(edge):
            near = wall[max(0, i - 6) : i + 7]
            out[k[i]] = max(0.6, off(q, near))
    return out


def off(q, line):
    """How far a place lies from a line."""
    a, v = line[:-1], np.diff(line, axis=0)
    t = np.clip(((q - a) * v).sum(1) / np.maximum((v * v).sum(1), 1e-9), 0, 1)
    return float(np.hypot(*(a + v * t[:, None] - q).T).min())


def bared(p, d, width, kinds):
    """How far inland of the water bare stone shows on a slope of rock before the lawn or the brush begins, which is where the map ends the bank: what has little color in the aerial and lies in the light."""
    _, n = frame(p)
    far = np.zeros(len(p))
    steps = np.arange(0, 14, 0.25)
    for i in np.flatnonzero(kinds == 'riprap'):
        at = p[i] + n[i] * d[i] - n[i] * steps[:, None]
        c = np.median([picture_at(at + frame(p)[0][i] * v) for v in (-0.8, -0.4, 0, 0.4, 0.8)], axis=0) if i % 2 == 0 else None
        if c is None:
            far[i] = far[i - 1]
            continue
        stone = (c.max(1) - c.min(1)) / np.maximum(c.max(1), 1) < 0.215
        stone &= c.mean(1) > 105
        last = np.nan
        for k in np.flatnonzero(stone):
            if np.isnan(last) or steps[k] - last <= 1.5:
                last = steps[k]
        far[i] = last
    known = np.isfinite(far) & (kinds == 'riprap')
    far = np.where(known, far, np.interp(np.arange(len(p)), np.flatnonzero(known), far[known], period=len(p)) if known.any() else 0)
    return np.minimum(far, width)


#: The chain-link fence behind the airport's beach, as the lidar and the aerial have it. The sand ends there; the pale strip and the road behind it do not belong to it.
SAND_ENDS = [(1127.5, 1090), (1125, 1112), (1124.2, 1122), (1124.8, 1135), (1126, 1150), (1127, 1160), (1128.5, 1167), (1130.2, 1178), (1132, 1190)]


def sands(p, d, kinds):
    """How far inland of the water the sand of a beach goes before grass or brush: what is pale and has no color in the aerial."""
    _, n = frame(p)
    far = np.zeros(len(p))
    steps = np.arange(0.4, 40, 0.4)
    for i in np.flatnonzero(kinds == 'beach'):
        at = p[i] + n[i] * d[i] - n[i] * steps[:, None]
        c = picture_at(at)
        pale = (c.min(1) > 150) & (c.max(1) - c.min(1) < 62)
        last, gap = 1.0, 0.0
        for u, ok in zip(steps, pale):
            last, gap = (u, 0.0) if ok else (last, gap + 0.4)
            if gap > 4.5:
                break
        # Straight inland from the water to the fence, where there is one on the way.
        o = p[i] + n[i] * d[i]
        for a, b in zip(np.array(SAND_ENDS[:-1], float), np.array(SAND_ENDS[1:], float)):
            m = np.array([-n[i], a - b]).T
            if abs(np.linalg.det(m)) > 1e-6:
                u, t = np.linalg.solve(m, a - o)
                if u > 0 and 0 <= t <= 1:
                    last = min(last, u)
        far[i] = last
    return far


@functools.lru_cache(maxsize=16)
def photograph(bx, bz):
    """A square of the aerial, 100 m a side, kept while it is still wanted: to open one takes longer than all that is read from it."""
    import aerial

    return aerial.load(bx * 100, bz * 100, bx * 100 + 100, bz * 100 + 100)


def picture_at(at):
    """The aerial's color at each place."""
    flat = at.reshape(-1, 2)
    out = np.zeros((len(flat), 3))
    squares = np.floor(flat / 100).astype(int)
    for bx, bz in set(map(tuple, squares.tolist())):
        mine = (squares == (bx, bz)).all(1)
        whole = photograph(bx, bz)
        j, i = ((flat[mine] - [bx * 100, bz * 100])[:, ::-1] * 12.5).astype(int).T
        out[mine] = whole[np.clip(j, 0, whole.shape[0] - 1), np.clip(i, 0, whole.shape[1] - 1)]
    return out.reshape(*at.shape[:-1], 3)


def caps(p, a, b):
    """The cap of a seawall as the aerial shows it, 8 m at a time: its color and its width. A row holds until the next one begins."""
    n = len(p)
    _, out = frame(p)
    steps = np.arange(-2.6, 0.9, 0.08)
    found = []
    for s in range(a, b, 8):
        k = np.arange(s, min(s + 8, b)) % n
        at = p[k][:, None, :] + out[k][:, None, :] * steps[None, :, None]
        c = np.median(picture_at(np.concatenate([at, at + frame(p)[0][k][:, None, :] * 0.5])), axis=0)
        light = c.mean(1)
        best = int(np.argmax(np.where((steps > -1.2) & (steps < 0.5), light, 0)))
        lawn = np.median(light[steps < -1.7])
        # In the shade of a palm or under it there is no cap to be read.
        if light[best] < 118 or light[best] - min(lawn, light[best]) < 14 and lawn < 170:
            found.append((s - a, None, None))
            continue
        half = (light[best] + min(lawn, light[best] - 20)) / 2
        i = j = best
        while i > 0 and light[i - 1] > half:
            i -= 1
        while j < len(steps) - 1 and light[j + 1] > half:
            j += 1
        found.append((s - a, float(np.clip((j - i + 1) * 0.08, 0.3, 1.3)), np.median(c[i : j + 1], axis=0)))
    # A wall was poured to one width. What was read as wider is dry ground or rubble behind it, and its color is not the cap's.
    seen = [(at, wide, tone) for at, wide, tone in found if tone is not None]
    if not seen:
        return []
    usual = float(np.clip(np.median([wide for _, wide, _ in seen]), 0.4, 0.9))
    right = [tone for _, wide, tone in seen if wide < usual + 0.25] or [tone for *_, tone in seen]
    seen = [(at, usual, tone if wide < usual + 0.25 else min(right, key=lambda t: np.abs(t - np.median(right, axis=0)).sum())) for at, wide, tone in seen]
    rows = []
    for at, wide, tone in seen:
        if rows and abs(rows[-1][1] - wide) < 0.2 and np.abs(rows[-1][2] - tone).max() < 14:
            continue
        rows.append((at, wide, tone))
    return [[int(at), round(wide, 1), '#%02x%02x%02x' % tuple(int(round(v)) for v in tone)] for at, wide, tone in rows]


#: Beds of weed and drowned stones that hide the sand so well that the rule sees no bottom there: from where to where along the shore, and
#: how far out, in meters.
WEEDY = [{'from': (547, 1320), 'to': (593, 1282), 'out': 11}]
#: How far out from the shore the water is read, in meters, and how far apart along it.
REACH = [0.7, 2, 3.5, 5.5, 8, 11, 15, 20, 27, 36]
EVERY = 5.0


def toned(ring):
    """The color of a patch of bare ground in the aerial: of its lighter part, for shadows and leaves lie over the rest."""
    from shapely import contains_xy
    from shapely.geometry import Polygon

    shape = Polygon(ring).buffer(-0.6)
    x0, z0, x1, z1 = shape.bounds
    at = np.stack(np.meshgrid(np.arange(x0, x1, 0.4), np.arange(z0, z1, 0.4)), -1).reshape(-1, 2)
    c = picture_at(at[contains_xy(shape, at[:, 0], at[:, 1])])
    light = c.mean(-1)
    c = c[(light > np.percentile(light, 60)) & (light < np.percentile(light, 96))]
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in np.median(c, axis=0))


def shallows(line, a, b, kind):
    """
    What shows through the water off a stretch of shore, from place to place along it and at each distance of REACH: how much of the
    color is that of a sandy bottom (`sand`), how much of it is hidden under weed and stones, which are dark and mottled (`weed`), and
    how light it is (`light`), each from 0 to 9, with the bottom's own tone. A look off one winter's photograph, not a depth.
    Off a wall it is only told where the bottom shows over some length, and never up a canal.
    """
    from scipy.spatial import cKDTree

    n = len(line)
    run = np.r_[0, np.cumsum(np.hypot(*(line[np.arange(a + 1, b + 1) % n] - line[np.arange(a, b) % n]).T))]
    count = max(2, round(run[-1] / EVERY) + 1)
    at = np.interp(np.linspace(0, run[-1], count), run, np.arange(a, b + 1))
    soft = np.column_stack([gaussian_filter1d(line[:, c], 4, mode='wrap') for c in (0, 1)])
    along, out = frame(soft)
    i = np.round(at).astype(int) % n
    place = np.array([[np.interp(v % n, np.arange(n + 1), np.r_[line[:, c], line[0, c]]) for c in (0, 1)] for v in at])
    reach = np.array(REACH)
    half = np.gradient(reach) * 0.4
    # Twelve looks along the shore and five across at each place: enough to tell weed, which is mottled, from sand, which is even.
    looks = [(u, v) for u in np.linspace(-1, 1, 5) for v in np.linspace(-1.8, 1.8, 12)]
    where = np.stack([place[:, None] + out[i][:, None] * (reach + half * u)[None, :, None] + along[i][:, None] * v for u, v in looks])
    c = picture_at(where)
    tone = np.median(c, axis=0)
    light = c.mean(-1)
    # Weed lies in clumps, dark on lighter sand: how far the darker looks at a place are from the lighter ones.
    # Only along the shore, for out from it the water darkens by itself.
    low, high = np.percentile(light.reshape(5, 12, count, len(REACH)), (20, 80), axis=1)
    rough = np.median((high - low) / np.maximum(high, 1), axis=0)
    # Where another shore comes nearer than this one, or a dock lies over it, there is nothing to be read.
    middle = place[:, None] + out[i][:, None] * reach[None, :, None]
    clear = cKDTree(line).query(middle.reshape(-1, 2))[0].reshape(middle.shape[:2]) > reach * 0.86 - 0.5
    # Nor where the ways out from two places that lie side by side round a hollow come together or cross.
    apart = ((middle[1:] - middle[:-1]) * along[i][:-1, None]).sum(-1) > 0.3 * run[-1] / (count - 1)
    clear[1:] &= apart
    clear[:-1] &= apart
    clear = np.logical_and.accumulate(clear, 1)
    sand = np.clip((tone[..., 0] - tone[..., 2] - 8) / 58, 0, 1)
    # Where the water is near black there is none to be seen: there the grain of the photograph itself is as strong.
    weed = np.clip((rough - 0.06) / 0.17, 0, 1) * np.clip((np.median(high, axis=0) - 45) / 25, 0, 1)
    # Past the first few meters it is told only where the bottom shows at all: over deep water what is mottled is foam and the sun on waves.
    weed[:, 3:] *= np.clip(sand[:, 3:] / 0.25, 0, 1)
    beds = np.zeros(count, bool)
    for bed in WEEDY:
        ends = [np.hypot(*(place - bed[k]).T) for k in ('from', 'to')]
        if max(e.min() for e in ends) < 6:
            lies = slice(*sorted(int(e.argmin()) for e in ends))
            beds[lies] = True
            k = reach < bed['out']
            sand[lies, :] = np.maximum(sand[lies, :], np.where(k, 0.6, 0))
            weed[lies, :] = np.maximum(weed[lies, :], np.where(k, 0.75, 0))
    shows = np.ones(count, bool)
    if kind == 'seawall':
        shows = (np.where(clear, sand, 0)[:, 1:6].mean(1) > 0.3) & clear[:, 6]
        shows = binary_opening(median_filter(shows.astype(float), 7) > 0.5, np.ones(7, bool)) | beds
        # Beside another kind of shore, off which the bottom shows too, it goes on to the corner.
        for end in (slice(0, 9), slice(-9, None)):
            shows[end] |= shows[end].any() and sand[end, 1:4].mean() > 0.2
        if not shows.any():
            return None
        # It comes and goes over the last places of each part.
        fade = np.minimum(1, uniform_filter(shows.astype(float), 9) * shows)
        sand, weed = sand * fade[:, None], weed * fade[:, None]
    for v in (sand, weed):
        v[:] = gaussian_filter1d(median_filter(v, (3, 1), mode='nearest'), 0.7, axis=0, mode='nearest')
    strong = (sand > 0.45) & clear
    strong[:, :2] = False
    usual = np.median(tone[strong], axis=0) if strong.sum() > 6 else np.array([118, 110, 72])
    relative = np.clip((tone.mean(-1) / usual.mean() - 0.55) / 0.9, 0, 1)
    # A place where nothing shows is a single dash.
    digits = lambda v: ' '.join(''.join(str(int(round(float(q) * 9))) if ok else '.' for q, ok in zip(row, good)) if shown else '-' for row, good, shown in zip(v, clear, shows))  # noqa: E731
    return {'sand': digits(sand), 'weed': digits(weed), 'light': digits(relative), 'tone': '#%02x%02x%02x' % tuple(int(round(v)) for v in usual), **AERIAL, 'confidence': 'interpreted'}


def thicket(p, d, width, kinds, trees):
    """The mangroves and the brush among them that are no tree of trees-2026.json: a clump to every 1.6 m or so, with the height the lidar gives it."""
    import shapely
    from scipy.spatial import cKDTree
    from shapely.geometry import LineString, Polygon

    _, n = frame(p)
    parts = []
    for i in np.flatnonzero(kinds == 'mangrove'):
        k = (i + 1) % len(p)
        quad = [p[i] + n[i] * (d[i] + 0.6), p[k] + n[k] * (d[k] + 0.6), p[k] + n[k] * (d[k] - width[k] - 0.8), p[i] + n[i] * (d[i] - width[i] - 0.8)]
        parts.append(Polygon(quad).buffer(0.01))
    parts += [Polygon(row['ring']) for row in MUD]
    # The rule's line rounds the inner corners, and there the band would lie over the wall that goes on behind it.
    behind = [LineString(row['line']).buffer(-9, single_sided=True) for row in LEDGES]
    ground = shapely.difference(shapely.union_all(parts), shapely.union_all(behind))
    shapely.prepare(ground)
    x0, z0, x1, z1 = ground.bounds
    step, rng = 1.6, np.random.default_rng(20261224)
    grid = np.stack(np.meshgrid(np.arange(x0, x1, step), np.arange(z0, z1, step)), -1).reshape(-1, 2)
    grid += rng.uniform(-0.55, 0.55, grid.shape)
    grid = grid[shapely.contains_xy(ground, grid[:, 0], grid[:, 1])]
    crowns = cKDTree([t[:2] for t in trees])
    found = []
    for bx, bz in sorted(set(map(tuple, np.floor(grid / 50).astype(int)))):
        mine = grid[(np.floor(grid / 50).astype(int) == (bx, bz)).all(1)]
        c = cloud.load(bx * 50 - 2, bz * 50 - 2, bx * 50 + 52, bz * 50 + 52)
        ok = (c['c'] != 7) & (c['c'] != 18)
        tree, y = cKDTree(np.column_stack([c['x'][ok], c['z'][ok]])), c['y'][ok]
        for q in mine:
            near = tree.query_ball_point(q, 0.8)
            high = float(np.percentile(y[near], 92)) if len(near) > 3 else 0
            if not 0.9 < high < 7:
                continue
            if any(np.hypot(*(q - trees[t][:2])) < trees[t][2] * 0.72 for t in crowns.query_ball_point(q, 6)):
                continue
            found.append((q, high))
    return found


#: Clumps of grass out on that beach, each by itself: the aerial shows them thin, with more shadow than leaf, and the rule passes them over.
LONE = [(1135.4, 1106.6), (1135.4, 1109.8), (1132.6, 1129.2), (1133.9, 1129.8), (1132.9, 1132.2), (1133.4, 1134.2), (1134.3, 1136.4), (1133, 1139), (1132.8, 1141.8), (1132.2, 1145), (1130, 1154.8)]


def oats():
    """The beach grass and brush between the sand of the airport's beach and its fence, and the clumps of it on the sand: what is green
    or straw-colored in the aerial there, a clump to each square meter or so, with the height the lidar gives it. Rows of [x, z, radius, height]."""
    from scipy.cluster.vq import kmeans2

    step = 0.08
    xs, zs = np.arange(1118, 1146, step), np.arange(1088, 1186, step)
    c = uniform_filter(picture_at(np.stack(np.meshgrid(xs, zs), -1)), (5, 5, 1))
    fence = np.interp(zs, [q[1] for q in SAND_ENDS], [q[0] for q in SAND_ENDS])
    water = np.interp(zs, [1088, 1100, 1120, 1140, 1160, 1186], [1146, 1144, 1142, 1140, 1137, 1139])
    leaf = (c.max(2) < 205) & (np.minimum(c[..., 0], c[..., 1]) - c[..., 2] > 14) & (c.max(2) > 60)
    leaf &= (xs[None] > fence[:, None] + 0.15) & (xs[None] < water[:, None])
    marked, n = label(binary_opening(leaf, iterations=2))
    clumps = [(x, z, 0.4) for x, z in LONE]
    for i in range(1, n + 1):
        j, k = np.nonzero(marked == i)
        size = len(j) * step * step
        if size < 0.12:
            continue
        at = np.column_stack([xs[k], zs[j]])
        many = max(1, round(size / 1.1))
        middles, which = kmeans2(at, at[np.linspace(0, len(at) - 1, many).astype(int)], minit='matrix', seed=1) if many > 1 else (at.mean(0)[None], np.zeros(len(at), int))
        for m, middle in enumerate(middles):
            mine = (which == m).sum() * step * step
            if mine > 0.1 and all(np.hypot(middle[0] - x, middle[1] - z) > 0.6 for x, z in LONE):
                clumps.append((*middle, min(1.1, math.sqrt(mine / math.pi))))
    cloud_ = cloud.load(1118, 1086, 1147, 1188)
    ok = (cloud_['c'] != 7) & (cloud_['c'] != 18)
    points, y = np.column_stack([cloud_['x'][ok], cloud_['z'][ok]]), cloud_['y'][ok]
    rows = []
    for x, z, r in clumps:
        near = y[np.hypot(points[:, 0] - x, points[:, 1] - z) < max(0.5, r)]
        high = float(np.percentile(near, 95) - np.percentile(near, 5)) if len(near) > 5 else 0.5
        rows.append((float(x), float(z), round(float(r), 2), round(float(np.clip(high, 0.35, 2.2)), 1)))
    return rows


def calm(v, kinds, over, sigma):
    """A reading along the shore without its stray values, each kind of shore by itself."""
    out = v.astype(float).copy()
    n = len(v)
    for a, b in runs(kinds):
        k = np.arange(a, b) % n
        out[k] = gaussian_filter1d(median_filter(out[k], size=min(over, len(k)), mode='nearest'), sigma, mode='nearest')
    return out


def runs(kinds):
    """Where each kind begins and ends, as places that may run past the end of the ring."""
    n = len(kinds)
    first = [i for i in range(n) if kinds[i] != kinds[i - 1]]
    return list(zip(first, [*first[1:], first[0] + n])) if first else [(0, n)]


# -------------------------------------------------------------------------------------------------------------------


def stands(ring):
    """How high a heap of rock in the water stands over it."""
    import shapely
    from shapely.geometry import Polygon

    x0, z0, x1, z1 = Polygon(ring).bounds
    c = cloud.load(x0 - 12, z0 - 12, x1 + 12, z1 + 12)
    on = shapely.contains_xy(Polygon(ring), c['x'], c['z'])
    return round(float(np.percentile(c['y'][on], 95) - min(0.1, np.percentile(c['y'][~on], 50))), 2)


def fine(row, key='line', step=1.0):
    """A line drawn by hand walked a meter at a time: from corner to corner, or, for a `curve`, in one sweep through all its places."""
    line = np.array(row[key], float)
    run = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    if not row.get('curve'):
        return np.vstack([*(q + (r - q) * np.arange(0, 1, 1 / max(1, round(np.hypot(*(r - q)) / step)))[:, None] for q, r in zip(line, line[1:])), line[-1:]])
    from scipy.interpolate import PchipInterpolator

    t = np.linspace(0, run[-1], max(2, round(run[-1] / step)) + 1)
    return np.column_stack([gaussian_filter1d(np.pad(PchipInterpolator(run, line[:, c])(t), 8, mode='reflect', reflect_type='odd'), 1.6)[8:-8] for c in (0, 1)])


def by_hand(p, last=False):
    """The line with the stretches of HAND in it, their corners and all when it is the last time."""
    for row in HAND:
        line = np.array(row['line'], float)
        a, b = (int(np.argmin(np.hypot(*(p - q).T))) for q in (line[0], line[-1]))
        if np.hypot(*(p[a] - line[0])) > 12 or np.hypot(*(p[b] - line[-1])) > 12:
            continue
        rest = np.arange(b, a + (len(p) if a < b else 0) + 1) % len(p)
        whole = np.vstack([fine(row), p[rest[2:-2]]])
        p = whole if last else even(whole, 1.0)
    return p


def tops_by_hand(line):
    """For the places of the shore that were drawn by hand, where the level ground behind them begins, when that was drawn too."""
    out = np.full((len(line), 2), np.nan)
    for row in HAND:
        if 'top' not in row:
            continue
        given, top = np.array(row['line'], float), np.array([t or (np.nan, np.nan) for t in row['top']], float)
        seg, a = np.diff(given, axis=0), given[:-1]
        for i in np.flatnonzero(np.hypot(*(line - given.mean(0)).T) < 90):
            t = np.clip(((line[i] - a) * seg).sum(1) / (seg * seg).sum(1), 0, 1)
            away = np.hypot(*(a + seg * t[:, None] - line[i]).T)
            k = int(away.argmin())
            if away[k] < 0.6:
                q = top[k] + (top[k + 1] - top[k]) * t[k] if 0.02 < t[k] < 0.98 else top[k + int(t[k] > 0.5)]
                if np.isfinite(q).all():
                    out[i] = q
    return out


def kept(name, make, fresh):
    file = KEPT / f'{name}.npy'
    if fresh or not file.exists():
        KEPT.mkdir(parents=True, exist_ok=True)
        value = make()
        np.save(file, np.array([*value, None], object)[:-1], allow_pickle=True)
        return value
    return list(np.load(file, allow_pickle=True))


#: How often the line is read, each time from the one before. Behind docks, boats and trees it takes several to come back to the wall.
READINGS = 9


def main():
    fresh = '--fresh' in sys.argv
    rough = kept('rough', mask, fresh)
    rings, stretches = [], []
    seen = whole = 0
    trees = [(*common.metres([t['at']])[0], t['radius']) for t in json.loads((HERE / 'data/scene/trees-2026.json').read_text())['trees']]
    clumps = []
    for which, p in enumerate(rough):
        p = np.asarray(p, float)
        if '--near' in sys.argv and (KEPT / f'last-{which}.npy').exists():
            p = np.load(KEPT / f'last-{which}.npy')
        for turn in range(READINGS - 2 if '--near' in sys.argv else 0, READINGS):
            p = by_hand(p)
            print(f'ring {which}, reading {turn + 1} of {READINGS}, {len(p)} m', flush=True)
            low, ground, top = band(p)
            kinds, _ = kinds_of(p, which)
            d, hit, level, sea = edges(p, low, ground, top, kinds)
            if turn == READINGS - 1:
                np.save(KEPT / f'last-{which}.npy', p)
                break
            d = bridged(d, hit)
            p = walked(fair(spanned(moved(p, d), hit, kinds == 'seawall'), kinds)[0])
        d = bridged(d, hit)
        # Where rock lies along the foot of a wall that the rule took for the edge, the edge is the rock's, and the wall is where its slope ends.
        before, walled = np.zeros(len(p)), np.zeros(len(p), bool)
        for a, b in runs(kinds_of(p, which)[1]):
            k = np.arange(a, b)
            by = extras_of(which, p, a % len(p)).get('before', 0)
            before[k % len(p)] = by * np.clip(np.minimum(k - a, b - 1 - k) / 4, 0, 1)
            walled[k % len(p)] = by > 0
        d = d + before
        line = spanned(moved(p, d), hit, kinds == 'seawall')
        sand = calm(sands(p, d, kinds), kinds, 11, 2.5)
        part = kinds_of(p, which)[1]
        # The pale ground behind a beach can go on into a yard or a road: no beach here is deeper than 25 m, nor much deeper than it is beside.
        for a, b in runs(part):
            k = np.arange(a, b) % len(p)
            if kinds[k[0]] == 'beach':
                sand[k] = np.minimum(np.minimum(sand[k], extras_of(which, p, a % len(p)).get('deep', 25)), median_filter(sand[k], 25, mode='nearest') + 2)
        strips = np.zeros(len(p), bool)
        for a, b in runs(part):
            strips[np.arange(a, b) % len(p)] = 'strip' in extras_of(which, p, a % len(p))
        width, crest, berm, foot = slopes(low, ground, kinds, level, sea, strips)
        width, crest, berm, foot = calm(width + d, kinds, 9, 2.0), calm(crest, kinds, 15, 3.0), calm(berm, kinds, 15, 3.0), calm(foot, kinds, 15, 3.0)
        width = ruled(p, d, np.where(walled, before + 0.05, width), strips, part)
        # The bank of rock ends where its stones do, and the lawn runs on from there, but it is never so narrow that it would be a wall.
        rock = (kinds == 'riprap') & ~strips
        width = np.where(rock, np.minimum(width, np.maximum(2.6, calm(bared(p, d, width, kinds), kinds, 9, 2.0) + 0.5)), width)
        width = np.where(rock, calm(width, kinds, 5, 2.5), width)
        top = p + frame(p)[1] * (d - width)[:, None]
        line = by_hand(fair(line, kinds)[0], True)
        # What is drawn by hand has another number of places: what is known of each goes by the place nearest it.
        from scipy.spatial import cKDTree

        away, near = cKDTree(p + frame(p)[1] * d[:, None]).query(line)
        sand, width, crest, berm, foot, hit = (v[near] for v in (sand, width, crest, berm, foot, hit))
        # Where the hand moved the edge, the top of the bank stayed where it was.
        for i in np.flatnonzero(away > 0.7):
            width[i] = max(0.8, off(line[i], top[np.arange(near[i] - 14, near[i] + 15) % len(p)]))
        given = tops_by_hand(line)
        known = np.isfinite(given[:, 0])
        width[known] = np.hypot(*(given[known] - line[known]).T)
        kinds, part = kinds_of(line, which)
        keep = corners(line, kinds == 'seawall')
        clumps += thicket(line, np.zeros(len(line)), width, kinds, trees)
        np.savez(KEPT / f'line-{which}.npz', line=line, width=width, crest=crest, kinds=kinds.astype(str), hit=hit)
        starts = [a % len(line) for a, _ in runs(part)]
        at = thinned(line, [*keep, *starts], 0.07)
        for a, b in runs(part):
            n = len(line)
            k = [i for i in range(a, b + 1) if i % n in set(at.tolist())]
            if k[-1] != b:
                k.append(b)
            q = np.array(k) % n
            share = float(hit[np.arange(a, b) % n].mean())
            kind = str(kinds[a % n])
            row = {'id': f'shore-{which + 1}-{len(stretches) + 1}', 'ring': which, 'kind': kind, 'line': common.lonlat(line[q])}
            if kind != 'seawall':
                row['width'] = [round(float(v), 1) for v in np.clip(width[q], 0.8, 16)]
                if known[q].any():
                    row['top'] = [common.lonlat([given[i]])[0] if known[i] else None for i in q]
            if kind == 'riprap' and berm[np.arange(a, b) % n].max() > 0.3:
                row['berm'] = [round(float(v), 1) for v in berm[q]]
            if kind == 'beach':
                row['sand'] = [round(float(v), 1) for v in sand[q]]
            row.update({k: v for k, v in extras_of(which, line, a % n).items() if k not in ('before', 'deep')})
            if 'strip' in row:
                row['foot'] = round(float(np.median(foot[np.arange(a, b) % n])), 2)
            wet = shallows(line, a, b, kind)
            if wet:
                row['shallows'] = wet
            if kind == 'seawall':
                row['caps'] = caps(line, a, b)
            row['crest'] = round(float(np.median(crest[np.arange(a, b) % n])), 2)
            row.update(LIDAR, sorted_by=AERIAL['source'], sorted_on=AERIAL['date'], seen=round(share, 2), confidence='measured' if share > 0.5 else 'interpreted')
            stretches.append(row)
            seen += share * (b - a)
            whole += b - a
        rings.append(line[at])
    data = {
        'about': 'The shore of Davis Islands in January 2025: the edge of the open water, clockwise, and what meets it. scripts/scene/shore.py says how it was read and what each field is.',
        'stretches': stretches,
        **{name: [{**row, 'line': common.lonlat(row['line'])} for row in rows] for name, rows in (('pipes', PIPES), ('fences', FENCES), ('pads', PADS), ('ledges', LEDGES))},
        'unpaved': [{**row, 'at': common.lonlat(row['at'])} for row in UNPAVED],
        **{name: [{'tone': toned(row['ring']), **row, 'ring': common.lonlat(row['ring'])} for row in rows] for name, rows in (('washed', WASHED), ('poured', POURED), ('mud', MUD))},
        **{name: [{**row, 'ring': common.lonlat(row['ring'])} for row in rows] for name, rows in (('slabs', SLABS), ('mown', MOWN))},
        'rocks': [{**row, 'ring': common.lonlat(row['ring']), 'height': stands(row['ring'])} for row in ROCKS],
        'thicket': [[*common.lonlat([q])[0], round(high, 1)] for q, high in clumps],
        'oats': [{'clumps': [[*common.lonlat([row[:2]])[0], *row[2:]] for row in oats()], 'heights': LIDAR['source'], **AERIAL, 'confidence': 'interpreted'}],
        'drawn_by_eye': [{**{k: v for k, v in row.items() if k not in ('top', 'curve')}, 'line': common.lonlat(row['line'])} for row in HAND],
    }
    old = common.DATA
    common.DATA = HERE / 'data/scene'
    common.write('shore-2026.json', data)
    common.DATA = old
    print(f'{sum(len(r) for r in rings)} places; the edge was seen on {seen / whole:.0%} of {whole} m')


if __name__ == '__main__':
    main()
