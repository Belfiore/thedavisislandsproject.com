"""The screened cages over pools: their outlines, how their roofs rise, and which roof planes are only such a screen.

  cd <the checkout that holds .local/scene and .local/ref>
  python <this checkout>/scripts/scene/cages.py          measure, and write data/scene/cages-2026.json
  python <this checkout>/scripts/scene/cages.py sheet    the same drawn on the aerial, twenty to a picture, in .local/cages

grounds-2026.json found the pools and which of them stand under a cage, with a rough outline and one height. Here each of those
cages was looked at in the photograph of winter 2022 to 2023 beside the lidar of January 2025 and its outline traced: the foot of
the frame, or the edge of the roof it hangs on. A cage is a frame of aluminum with insect screen between. Most pulses of the
lidar pass it, so what lies under tells it from a roof, and those that a beam or the mesh sent back give its height from place
to place: how high its middle lies, and along each side where the eave is and how far in the roof has risen to its full height.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon

HERE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
import aerial  # noqa: E402
import cloud as K  # noqa: E402

DATA = HERE / 'data/scene'
CELL = 0.5
"""Every cage: the pools under it, whether its frame is white or bronze in the photograph (with a question mark where the
photograph is older than the cage or trees hide it), and its outline in scene meters. A cage over a terrace with no pool has a dash."""
TRACED = [
    ('poo--3315-5786', 'b', '-334.1,571.8 -325.4,572.6 -324.8,585 -334.9,584.6'),
    ('poo--3226-6283', 'w', '-326.8,620.3 -317.7,620.7 -318.1,636.2 -328.9,635.9 -328.7,628.8 -327,629'),
    ('poo--3216-5988', 'b', '-326.8,590.9 -317.7,591.1 -318,607.4 -327,607.2'),
    ('poo--3194-7267', 'w', '-323.2,724.9 -313.3,724.2 -312.8,730.1 -322.8,731'),
    ('poo--3144-2295', 'b', '-320.6,220.1 -309.3,219.8 -309.3,224.4 -310.4,229.6 -312.2,235.6 -320.2,237.3'),
    ('poo--3136-10227', 'w', '-320.2,1015.8 -312,1013.7 -308.7,1030.3 -316,1031.9'),
    ('poo--3097-9067', 'b?', '-317.2,902.2 -303.5,902.3 -302.8,913.7 -317.2,913.7'),
    ('poo--3087--3114 poo--3042--3153', 'w', '-313.3,-312.5 -304.7,-320.1 -296.3,-320.8 -296,-312.8 -301.7,-312.7 -301.8,-305.2 -308,-305.5'),
    ('poo--3024-6153', 'w', '-305,608.3 -297.1,610.1 -299.7,622.5 -309.8,619 -306.8,612.4 -305.8,612.6'),
    ('poo--2978-8253', 'b', '-300.4,815.4 -295.4,813.9 -293.4,831.2 -299.6,831.2 -301,822.4'),
    ('poo--2946-8423', 'b', '-297.8,836.3 -291.3,835.8 -291,846.6 -298,847.1'),
    ('poo--2909-8648', 'b', '-294.9,859 -286.8,858.2 -285.8,871.3 -293.5,871.8'),
    ('poo--2903-9123', 'w', '-294.9,909 -289.3,908.8 -289.1,909.7 -284.5,909.6 -284.4,914.6 -285.9,914.8 -285.9,917.2 -288.3,917.2 -288.5,915.2 -290.8,914.7 -294.7,915.2'),
    ('poo--2791-3786', 'w', '-281.4,370.5 -279.1,373.2 -274,381.2 -273.6,385.8 -278.7,384 -285.6,381.2 -287.8,379.9 -286.7,378.6'),
    ('poo--2656-6291', 'w', '-268.4,623.6 -262.7,624.5 -261.4,626 -264,634.4 -265.6,633.9 -270.9,631'),
    ('poo--2547-1547', 'b', '-261.5,153.6 -257.7,148.6 -251.5,152.7 -250.5,155 -251.6,158.8 -259.6,156.9'),
    ('poo--2356--8142', 'w', '-249,-818.7 -242.4,-819 -229.7,-820.1 -228.9,-819.6 -228.5,-810.7 -243.4,-809.3'),
    ('poo--2256-1890', 'b?', '-235.2,179.9 -234.1,180.3 -219.9,188 -222.2,194 -229.2,190.6 -230.9,187.8 -229.9,184.3 -234.7,181.5'),
    ('poo--2206--4035', 'b', '-222.1,-408 -216.7,-407.9 -217,-398.3 -226.2,-398.3'),
    ('poo--2120--4275', 'b', '-216.8,-432.7 -208.5,-432.9 -208.7,-421.7 -217,-422.4'),
    ('poo--2075-13937', 'w', '-210.5,1388.2 -204.2,1389.6 -200.9,1395.1 -199.6,1395.1 -200.6,1398.7 -215.3,1394.9'),
    ('poo--1797-12551', 'b', '-188.1,1252 -177.8,1253.2 -172.3,1253.9 -172.7,1258.1 -187.4,1258.8'),
    ('poo--1739-12866', 'w', '-179,1279.1 -177.4,1279 -172.7,1282.5 -168.3,1282.4 -168.2,1290.6 -178.4,1290.9'),
    ('poo--1690--12955', 'w', '-174.9,-1302.1 -164.8,-1301.6 -166.6,-1279.9 -174.6,-1280.6 -173.6,-1286.9 -173.1,-1297.1 -175,-1297.6'),
    ('poo--1654--4483', 'b', '-175.9,-448.3 -169.6,-450 -170,-452.2 -161.9,-454 -160.2,-447.7 -175,-443.7'),
    ('poo--1589-3949', 'w', '-164.7,390.9 -158.5,390 -153.9,399.6 -160.4,404.1'),
    ('poo--1513-4289', 'b', '-154,426 -151.8,425.6 -149.2,427 -145.3,435.8 -150.2,439.4 -151.4,437.4 -149.4,434.6'),
    ('poo--1464-4202', 'w', '-152,416.5 -147.9,414.3 -145.3,416 -140.9,424.8 -140.1,426.1 -145.3,428.8'),
    ('poo--1050-11489', 'b', '-101.5,1141 -100.3,1141.3 -99,1143.9 -105.1,1155.4 -108.3,1153.6'),
    ('poo--758-7644', 'b', '-78,757.2 -72.4,757.1 -72.2,766.1 -72.9,772.2 -79.1,771.9 -79,766.5 -78.3,759'),
    ('poo--705--5436', 'b', '-73.2,-548.5 -68.2,-547.4 -70.8,-534.4 -75.8,-535.6 -74.6,-541.6'),
    ('poo--655-6091', 'w', '-69.6,606.1 -63,605.1 -60.3,620.8 -66.5,622'),
    ('poo--647-3233', 'w', '-71.5,323 -69.1,321.5 -63.2,316.3 -58.6,321.4 -65.5,327.5'),
    ('poo--637--5098', 'w', '-66.2,-514.4 -58.1,-513 -60.8,-502.5 -67.3,-504.3 -68.2,-507.4'),
    ('poo--574-12493', 'w', '-64,1243.7 -61.7,1243.8 -61.8,1247 -54,1243.5 -51.5,1245.7 -50.6,1248.6 -52.4,1251.1 -56.8,1252.5 -59.2,1255.7 -62.8,1255 -62.4,1248 -64.4,1247.7'),
    ('poo--518--11354', 'w', '-56.7,-1140.3 -50.2,-1142.4 -49.6,-1140.7 -48.5,-1140.7 -47.7,-1140.3 -46.3,-1135.3 -47.2,-1133.5 -55.7,-1130.8 -57.8,-1137 -56.5,-1137.5'),
    ('poo--507-8479', 'w', '-54.2,841.3 -49.9,840.2 -46,853 -51.4,854.4'),
    ('poo--225-12367', 'w?', '-31.3,1238.3 -21.6,1231.3 -14.5,1238 -24.3,1245.5 -27.5,1242.8'),
    ('poo--102-13900', 'w', '-21.7,1390.7 -3,1388 -1.5,1396.1 -4.1,1396.1 -4.4,1392.4 -15.1,1394.2 -15.5,1393.1 -21.6,1393.3'),
    ('poo--1--1069', 'b', '-4.9,-113.8 -1,-114.2 2.5,-114.6 3,-108.9 7.1,-109.3 8,-104.5 -3.7,-103.5'),
    ('poo-40-9648', 'w', '-1.8,962.9 5.4,959 12.2,967.3 5.1,973.1'),
    ('poo-89-13883 poo-94-13937', 'w', '3.8,1386 16.7,1385.1 17.1,1390.2 14.5,1393 14.5,1395.4 4.3,1396.1'),
    ('poo-84--11422', 'b', '3.3,-1143.3 13.2,-1145.7 15.1,-1140.3 5.2,-1136.9'),
    ('poo-293-6063', 'b', '26,597.8 31.3,597.6 32.8,599.3 34.3,612.2 27.7,612.9'),
    ('poo-339-6381', 'w', '31.4,633.5 35.2,633.4 36.1,637.6 37.2,637.8 37.5,642.6 32.5,642.6'),
    ('poo-384-6552', 'b', '34.4,651.8 41.9,651.8 41.7,658 34.6,658'),
    ('poo-415-1567', 'w', '32.2,158.5 36.1,154 50,154.5 50.4,160.6 44.7,160.6 32.8,160.2'),
    ('poo-419-1419', 'w', '37.3,135.9 52.8,133.6 53.3,135.1 46.2,135.8 47,148.5 38.1,150'),
    ('poo-420--5106', 'b', '39.4,-516.5 46.5,-514.6 43.6,-504.9 37.3,-506.3'),
    ('poo-455-13010', 'w', '42.6,1297.1 46.6,1297.3 49.1,1300.2 48.1,1305.3 44.2,1308.6 36.6,1307.1 39.9,1300'),
    ('poo-487-11344', 'w', '45.4,1128.9 55.1,1128.6 54.2,1138.9 47.2,1140.1'),
    ('poo-487-10688 poo-503-10629', 'b', '44.9,1055.4 52.9,1055.1 54.4,1068.8 45.8,1069.4'),
    ('poo-590-11507', 'b', '50.9,1144.8 60.9,1144.5 66.1,1150.7 64.7,1155.3 58.9,1161.1 48.6,1149'),
    ('poo-671--8696', 'w', '64.6,-877 71.2,-876.3 67.7,-863.1 63.6,-863.4'),
    ('poo-747-13669', 'b', '72.7,1360.3 78.1,1359.1 81.2,1369.3 71.5,1371.1 69.9,1365.2 73.4,1363.8'),
    ('poo-826--363', 'w', '75.2,-37 85.1,-38.5 86.7,-33.1 80.5,-32.3 80,-34.1 75.6,-33.7'),
    ('poo-931--13313', 'b', '88.9,-1335.6 93.9,-1337.6 98.9,-1328.6 94.2,-1326.1'),
    ('poo-959--622', 'b', '92.2,-70.8 97.7,-72.1 100.4,-57.7 94.3,-56.8'),
    ('poo-968-5237', 'w', '92.6,519 98,518.1 102.1,531.8 94.1,532.3 93.1,524.1 91.8,524.1 91.7,522.1 93.4,521.7'),
    ('poo-1032--380', 'w', '94.8,-44.9 101.7,-45.8 102.4,-41.6 109.1,-42.7 110.9,-34.5 96.5,-32.7'),
    ('poo-1096--2419', 'w', '94.3,-239.3 100.6,-240.8 114,-245 115.3,-241.2 94.8,-236.6'),
    ('poo-1127-9504', 'b', '109.1,948.8 112.9,946.2 118.1,955.5 118.9,958.1 112.4,960.4'),
    ('poo-1334-8187 poo-1363-8227', 'b?', '128.1,814.8 133.3,813.9 135.7,818.8 136.5,825.4 133.7,826.2 130.7,818.6'),
    ('poo-1385-3635', 'b?', '133.6,358.8 143.1,357.8 144.1,368.3 140.5,374.2 137.5,370.9 136.5,363.7'),
    ('poo-1435-10137', 'b?', '140.7,1009.8 144.5,1008.7 150,1022.5 145,1023.8'),
    ('poo-1436--3638', 'w', '137.6,-365.4 147.4,-368.7 149.4,-362.5 139.6,-359.3'),
    ('poo-1452-3976', 'w', '142.1,392.5 145.6,392.3 146.4,406.2 144,407.4'),
    ('poo-1457--2419', 'w', '134.7,-243.2 151,-245.4 151.8,-239.8 142.3,-238.9 142.2,-236.8 138.4,-236.3 138.6,-235.5 135.8,-235.2'),
    ('poo-1508--5603', 'b', '150.4,-566 155.8,-564.8 148.1,-547.8 144.9,-548.4'),
    ('poo-1541--1631', 'w', '144.9,-166.2 151.5,-167.5 162.2,-168.6 163.3,-158.8 145.6,-156.7'),
    ('poo-1565-1460', 'b', '157,141.9 162.6,148.7 161.3,150.2 150.3,150.5 149.1,149.3'),
    ('poo-1577-13168', 'b', '153,1310.7 160.3,1309.3 164.2,1323.2 159.3,1324.8 157.5,1319 151.7,1320.7 151.1,1317 153.8,1315.8'),
    ('poo-1638-12810', 'w', '159,1278.1 164.1,1275.7 168.1,1283.6 163,1286.3'),
    ('poo-1681--11644', 'w', '164.5,-1167.9 170.8,-1169.7 174,-1158.4 172.4,-1158.1 171.9,-1160.3 166.3,-1158.5'),
    ('poo-1718--2586', 'w?', '164.5,-258.8 178.8,-264.1 180.7,-257.9 166.3,-253.8'),
    ('poo-1743-8770', 'w', '169.1,870.4 172.8,868.8 174.6,872.3 176,871.8 179.6,879 174,881.7'),
    ('poo-1876--2658', 'b', '182.4,-266.9 188.6,-269.7 188.6,-271.5 191.7,-272.8 192.5,-263.4 184.1,-260.5'),
    ('poo-1959--803', 'w', '186.7,-81.8 191.9,-83 195.9,-83.7 201.1,-79.2 199.8,-78.7 198.9,-77.3 195.5,-74.7 189.6,-79.9'),
    ('poo-2003-7621', 'b', '194.9,758.5 200.4,754.8 204.4,760 202.7,767.1 200.1,768 196.1,763.6'),
    ('poo-2064--877', 'w', '202.2,-95 205.9,-93.8 205.7,-92.6 213.7,-89.9 209.7,-80.9 197.6,-86.3'),
    ('poo-2124-647 poo-2099-656', 'w?', '207,61.7 213,59.8 216.1,68.9 210,70.4 208.7,64.7'),
    ('poo-2259-6560', 'b', '220.3,653.9 227.5,651.5 231.8,657.6 225.3,662.2'),
    ('poo-2266--4833', 'w', '228.9,-489.9 231.7,-488.3 224.7,-476.1 220,-477.3 225.7,-486.8 226.8,-486.4'),
    ('poo-2338--4185', 'w', '226.3,-419.4 240,-424 241.6,-417.3 233.6,-414.6 235.4,-408.3 231.4,-407 231.6,-403.3 229.8,-402.8 228.5,-409.6 228.5,-416.8'),
    ('poo-2524-7793', 'w', '246.8,775.8 256.3,775.8 256.3,781.5 245.7,781.5'),
    ('poo-2679--365', 'w', '262.6,-36.9 264.5,-41.3 274.2,-36.5 272.2,-32.6'),
    ('poo-2775-8823', 'b', '269,878 281.7,876.8 284.6,884.2 273.3,888.2'),
    ('poo-2840--4160 poo-2865--4190', 'b', '280.6,-419 289.6,-422.9 291.8,-417.9 282.9,-414'),
    ('poo-3048-9384', 'b', '301.8,927 310.4,928.4 309.7,932.5 307.6,933.2 307.4,943.2 305.1,948.3 301,947.8 300.1,938.9'),
    ('poo-3072-7794', 'b', '303.5,774 310.9,774 310.9,784.3 313.3,784.4 313.3,786.3 304.2,786.3'),
    ('poo-3107-3208', 'b', '307.8,316.6 310.8,315.4 315.9,327.1 312.4,328.7'),
    ('poo-3516-5092', 'w', '346.9,506 350.2,503.5 356.9,509.5 350.9,514.5 345.9,511.5'),
    ('poo-3638-8', 'b', '359.7,-4.8 369.5,-0.9 366.7,4.2 357.6,0.4'),
    ('poo-3820-171', 'b', '379.4,10.5 386.9,13.6 383.8,21.2 377.3,18.9 379.5,12.9'),
    ('poo-3892-5060', 'b?', '383.2,511.6 384.7,505.6 395.9,500.8 397.8,505.6'),
    ('poo-3968-6220', 'w', '396.9,615.9 401.2,619.7 394.8,627.3 389.8,623'),
    ('poo-4069-4977', 'b', '403.6,496 409.6,494.1 413.2,498.5 413.1,500.5 405,503.2'),
    ('poo-4168-7360', 'b', '421.2,726 423.7,727.2 414.8,742.3 411.6,740.3'),
    ('poo-4242-4739', 'b', '420.6,468.5 425.9,467.3 428.1,476.5 427.3,478.4 421.8,477.5'),
    ('poo-4384-5638', 'w', '432.1,562.4 443.3,559.7 444.7,565.1 433.6,567.9'),
    ('poo-4551-6854', 'b', '453.8,678.7 459.5,683.2 455.9,687.7 457.1,689.5 453.8,692.8 449.8,690.4 449.2,684.4'),
    ('poo-5497-2033 poo-5530-2071', 'b', '546.5,195.1 556.9,206.5 551.4,210 542.4,198.2'),
    ('poo-5668-1056', 'w', '565.9,95.9 572,108.5 566.2,112.4 561.9,104.2 561.7,101.7 563.8,100.2 562.8,97.6'),
    ('poo-5724--1029', 'w', '568.1,-106.8 573.3,-108.1 575.1,-108.5 577.4,-100.1 573.4,-97.4 567.8,-95.9 567.1,-98 570.1,-98.7'),
    ('poo-5903-4774', 'b', '585.7,474.5 588.6,472.2 593.2,476.2 595.5,479.9 591.1,484 584.4,474.2'),
    ('poo-6083--176', 'b', '601.7,-21.5 609.1,-22.4 611.9,-14.1 611.9,-12.8 606,-11.1'),
    ('poo-6119-4591', 'b', '604.8,461.5 615.6,452 618.8,455.9 608.1,465.5'),
    ('poo-6283--2495', 'w', '622.6,-251.8 629.8,-255.4 634.5,-246.4 626.1,-243.6'),
    ('poo-6317-3092', 'w', '628.3,305.2 636.6,307.7 634.7,314.8 625.9,311.9'),
    ('poo-6382--2312', 'w', '635.6,-238.6 637.8,-239.7 646.5,-220.9 641.2,-220.7 634.4,-234.3 636.5,-235'),
    ('poo-6442-3033', 'b', '641.8,302.4 644.3,299.4 647.4,298.6 648.7,299.1 652.1,307.8 647.4,307.6 642.9,305'),
    ('poo-7016-3865', 'b', '696.6,382.7 702.2,381.2 705.2,387.8 699.4,390.8 697.7,387'),
    ('poo-7226-2905', 'b', '717.8,287.4 723.8,284.6 727.3,293.8 721.6,296.7'),
    ('poo-7296-3034', 'w', '724.4,299.8 730.4,298.1 733.8,305.5 729.1,308.7'),
    ('poo-7475-1715 poo-7440-1739', 'b', '740.8,173.6 746.1,169.1 751.6,176.2 745.5,180.4 744.7,179.2'),
    ('poo-7882--1416', 'b', '785.1,-142.8 786.9,-146 789.6,-146.8 792.8,-139.3 787.8,-136.7'),
    ('poo-8103-1006', 'w', '807.3,97.8 811.3,95.4 815.5,102.4 811.2,104.8 810.5,103.9 808.1,105 806.2,100.4 808.2,99.1'),
    ('poo-8375-1100', 'w', '829.4,105.3 834,101.7 843.2,112.7 845.3,115.9 840.7,119.1 829.8,105.8'),
    ('poo-8394-77', 'w', '832.8,4.8 841.8,0.8 845.9,9.3 836.5,13.3'),
    ('poo--2691-3723', 'b', '-274.9,366.6 -267.3,364.9 -264.6,374.1 -262.4,374 -261.7,376.8 -270,378.6 -273,371.1'),
    ('poo-1589--1513', 'b', '151.5,-150.7 164.7,-152.6 164.8,-149.7 151.6,-147.9'),
    ('poo--3204-1089', 'w?', '-322.5,100.9 -317,101.8 -319.2,111.9 -324.3,111.3'),
    ('poo-1142-5242', 'b', '109.8,521.9 118,519.9 118.7,523.3 119.9,525.8 120.3,528.7 111.8,531.1'),
    ('poo-2052-113', 'b', '201,10.8 204,7.3 208.6,11.8 207.7,14.9 202.6,14.2'),
    ('poo-1962--73', 'b?', '190.1,-4.4 196.6,-11.8 200.5,-7.9 193.5,-0.7'),
    ('poo--671-10563', 'w', '-68.3,1049.9 -64.7,1049.9 -64.5,1062.2 -68.5,1062.7'),
    ('poo-1336-7938', 'w', '127.2,788 131.4,786.2 134.3,791.5 137.3,789.8 138.9,792.7 139.3,794.9 132.6,798.4'),
    ('poo-126-10486', 'b', '8.2,1044.6 13.2,1043.2 16.2,1053.3 11.6,1054.9'),
    ('poo--2846-1405', 'w', '-289,134.9 -279.6,140.7 -283.3,146.5 -292.7,140.7'),
    ('poo--774--12815 poo--805--12801', 'w?', '-81.2,-1286.6 -74.6,-1285.2 -76,-1276.4 -82.7,-1278.1'),
    ('poo-1629-13330', 'w', '160,1329.6 163.3,1328.5 167.2,1339.1 163.8,1340.3'),
    ('poo--3561-11153', 'w', '-360.5,1112.9 -355.1,1107.6 -350,1110.6 -354.5,1123.4 -358.2,1121.8 -362.3,1119.3 -365.3,1116.7'),
    ('poo--1395--6940 poo--1440--6925', 'b?', '-146.4,-690 -145.4,-698 -128.6,-691 -129.8,-687.5 -140.2,-692 -142.2,-688.3'),
    ('poo--1546--11030 poo--1595--11045', 'w', '-162,-1105.9 -151.6,-1109.7 -148.9,-1101.7 -159.4,-1098.2'),
    ('poo--3198-9932', 'b', '-326.8,992.1 -326.7,989.7 -321.8,989 -322.8,984 -321.1,983.9 -320.2,989.6 -314.9,989.6 -314.1,999.4 -325,1000.3 -325.1,992.4'),
    ('-', 'w', '-101.9,1367.2 -98.3,1366.8 -90.4,1365.2 -88.3,1375 -100.4,1377.3'),
    ('-', 'b', '130.1,-141.6 128.8,-145.2 138.2,-149.1 142.8,-150.4 143.8,-146.4 139.2,-144.2 139.1,-145.4'),
    ('-', 'b', '43.9,-814 49.4,-814.6 49.9,-809.5 47.6,-801.2 46.2,-801.3'),
    ('poo-1997-2612', 'w', '192.8,261.7 203.3,256.2 207.4,255.8 207.8,258.6 206.9,262.4 197.4,267.6 196.9,268.3'),
    ('poo--1592--13053', 'w', '-160.6,-1312 -157,-1312.4 -157,-1301.3 -161.6,-1301.4'),
]
"""What had been read as a pool under a cage and is none."""
NO_CAGE = {
    'poo--1871-10925': 'a solid hipped pavilion: nothing passes its roof, and the shape read as water is the shape of that roof',
    'poo--296-9118': 'the shingled wing of a house: its hipped roof lets nothing through',
    'poo--46--472': 'a flat gray roof beside a pool, as the photograph shows',
    'poo--29--9735': 'two metal canopies beside a pool that lies open',
    'poo-117-10645': 'a hedge between two houses, 2.4 m high',
    'poo-402-6766': 'the pool lies open under the sky, in a brick terrace; what stood over it in the lidar was the crown of a tree',
    'poo-1297-636': 'a hedge, 2.8 m high, beside a terrace',
    'poo-1921-4956': 'the flat roof of the house, with its solar panels; the pool lies open to the east of it',
}
"""Pools of the photograph that a house built since stands on, and shapes that were never one."""
GONE = {
    'poo-3833-9202': 'the solid roof of a house built after the photograph of 2022 stands over it in the lidar',
    'poo-3813-9174': 'the solid roof of a house built after the photograph of 2022 stands over it in the lidar',
    'poo-3829-10105': 'the solid roof of a house built after the photograph of 2022 stands over it in the lidar',
    'poo--3339-8776': 'a solid low roof beside the house, dark in its shade, was read as water',
}
"""Of the ones without a cage, those that are no pool either."""
NO_POOL = ('poo--1871-10925', 'poo--296-9118', 'poo--46--472', 'poo--29--9735', 'poo-117-10645', 'poo-1297-636')
FRAME = {'w': '#dcdbd3', 'b': '#6b645a'}


def metres(ring):
    p = np.array(ring, float)
    if (p[0] == p[-1]).all():
        p = p[:-1]
    return np.column_stack([(p[:, 0] + 82.458) * 98432.57, (27.922 - p[:, 1]) * 110818.18])


def lonlat(ring):
    return [[round(-82.458 + x / 98432.57, 7), round(27.922 - z / 110818.18, 7)] for x, z in ring]


def pools():
    """Every pool by its name, with those put right by hand in place of the first."""
    found = {}
    for f in [DATA / 'grounds-2026.json', DATA / 'grounds-by-hand-2026.json', *sorted((DATA / 'places').glob('*.json'))]:
        d = json.loads(f.read_text())
        for p in d.get('grounds', d).get('pools', []):
            found[p['id']] = metres(p['ring'])
    return found


def planes():
    """The planes of every roof, each with its building and its heights."""
    out = []
    for name in ('roofs-2026.json', 'outbuildings-2026.json'):
        d = json.loads((DATA / name).read_text())['buildings']
        for i, r in d.items() if isinstance(d, dict) else [(b['id'], b['shape']) for b in d]:
            for n, f in enumerate(r.get('faces') or []):
                p = Polygon(metres(f['ring']), [metres(h['ring']) for h in f.get('holes', [])]).buffer(0)
                if p.area > 0.3:
                    out.append({'id': i, 'n': n, 'shape': p, 'h': f['h'], 'ground': r['ground'], 'kind': f.get('kind'), 'ring': metres(f['ring'])})
    return out


def returns(shape):
    """The lidar's returns over an outline: where, how high over the ground in it or beside it, and that ground."""
    x0, z0, x1, z1 = shape.buffer(6).bounds
    a = K.load(x0, z0, x1, z1)
    k = ~np.isin(a['c'], (7, 18))
    x, z, y, c = (a[n][k] for n in ('x', 'z', 'y', 'c'))
    land = (c == 2) & shapely.contains_xy(shape, x, z)
    if land.sum() < 60:
        land = (c == 2) & shapely.contains_xy(shape.buffer(4), x, z)
    level = float(np.median(y[land])) if land.any() else 0.0
    on = shapely.contains_xy(shape.buffer(1), x, z)
    return x[on], z[on], y[on] - level, level


def through(shape, x, z, h, low=1.3):
    """The share of the half-meter cells of an outline in which a pulse reached the ground, and the share of the returns that did."""
    k = shapely.contains_xy(shape, x, z)
    if k.sum() < 8:
        return None, None
    cell = np.floor(x[k] / CELL).astype(int) * 100000 + np.floor(z[k] / CELL).astype(int)
    return len(np.unique(cell[h[k] < low])) / len(np.unique(cell)), float((h[k] < low).mean())


def common(h):
    """The height that most of the returns share, within the hand's breadth of a beam."""
    n, edge = np.histogram(h, np.arange(2, 8.6, 0.05))
    at = edge[np.convolve(n, [1, 2, 3, 2, 1], 'same').argmax()] + 0.025
    return float(np.median(h[abs(h - at) < 0.13]))


def side(d, h, top, most):
    """The height of a roof at its edge and how far in it has risen to its middle: of all such slopes the one nearest the returns.
    None where too few came back to tell."""
    k = (h > top - 2.6) & (h < top + 0.2) & (d < 4.5) & (h > 1.9)
    if k.sum() < 25 or (d[k] < 0.6).sum() < 4:
        return None
    d, h = d[k], h[k]
    best = (float(np.minimum(abs(h - top), 0.4).mean()) - 0.012, 0.0, 0.0)
    for fall in np.arange(0.15, 2.5, 0.05):
        for run in np.arange(0.3, most + 0.01, 0.1):
            off = float(np.minimum(abs(h - (top - fall * np.clip(1 - d / run, 0, 1))), 0.4).mean())
            if off < best[0]:
                best = (off, float(fall), float(run))
    return best


def measure(row, roofs, tree, water):
    names, frame, corners = row
    ring = np.array([[float(v) for v in p.split(',')] for p in corners.split()])
    shape = Polygon(ring)
    assert shape.is_valid, names
    x, z, h, level = returns(shape)
    # The house it hangs on and the cage are drawn over one ground, so its heights count from the ground of that house.
    house = min((roofs[i] for i in tree.query(shape.buffer(1.5)) if roofs[i]['shape'].area > 8), key=lambda f: f['shape'].distance(shape) - f['shape'].area / 1000, default=None)
    if house:
        h, level = h + level - house['ground'], house['ground']
    c = {'pools': [] if names == '-' else names.split(), 'frame': frame, 'ring': ring, 'shape': shape, 'level': level}
    basin = shapely.unary_union([Polygon(water[i]).buffer(0.2) for i in c['pools']])
    # The top of what stands in each cell is the frame or its screen: what hangs under it is a fan, a plant or a post.
    cell = np.floor(x / 0.4).astype(int) * 100000 + np.floor(z / 0.4).astype(int)
    order = np.lexsort((-h, cell))
    first = order[np.unique(cell[order], return_index=True)[1]]
    u, w, t = x[first], z[first], h[first]
    # The middle of the roof stands over the water, where no tree and no lamp is.
    over = shapely.contains_xy(basin.intersection(shape.buffer(-0.6)), x, z) & (h > 2) & (h < 8.5)
    inner = shapely.contains_xy(shape.buffer(-0.9), u, w) & (t > 2) & (t < 8.5)
    c['top'] = common(h[over]) if over.sum() > 25 else common(t[inner]) if inner.sum() > 10 else None
    if c['top'] is None:
        return c
    # A roof that rises over the pool stands higher over the middle of the frame, where the returns agree on it.
    if inner.sum() > 40:
        high = common(t[inner])
        near = (abs(t[inner] - high) < 0.15).mean()
        if high > c['top'] and near > 0.2 and high < c['top'] + 1.6:
            c['top'] = high
    c['sides'] = []
    middle = shapely.contains_xy(shape.buffer(0.15), u, w)
    for a, b in zip(ring, np.roll(ring, -1, axis=0)):
        long = float(np.hypot(*(b - a)))
        if long < 1.2:
            c['sides'].append(None)
            continue
        e = (b - a) / long
        n = np.array([-e[1], e[0]])
        if not shape.contains(shapely.Point(*((a + b) / 2 + n * 0.3))):
            n = -n
        along, off = (u - a[0]) * e[0] + (w - a[1]) * e[1], (u - a[0]) * n[0] + (w - a[1]) * n[1]
        k = middle & (off > -0.15) & (along > np.minimum(off, long * 0.3) + 0.2) & (along < long - np.minimum(off, long * 0.3) - 0.2)
        ray = LineString([(a + b) / 2 + n * 0.1, (a + b) / 2 + n * 40]).intersection(shape)
        most = min(4.0, max(0.5, (ray.length if ray.geom_type == 'LineString' else ray.geoms[0].length) / 2))
        c['sides'].append(side(np.clip(off[k], 0, None), t[k], c['top'], most))
    # Which planes of the roofs are only this screen, and what is left of those that run on past it.
    c['planes'] = []
    for i in tree.query(shape):
        f = roofs[i]
        part = f['shape'].intersection(shape)
        if f['kind'] in ('screen', 'pergola') or part.area < 0.5 or part.buffer(-0.3).area < 0.12:
            continue
        cells, share = through(part.buffer(-0.3) if part.buffer(-0.3).area > 0.6 else part, x, z, h)
        c['planes'].append({**f, 'part': part, 'cells': cells, 'share': share, 'wet': part.intersection(basin).area})
    return c


def sheet(rows, folder='.local/cages', size=360, across=5, down=4):
    from PIL import Image, ImageDraw

    Path(folder).mkdir(parents=True, exist_ok=True)
    for page in range(0, len(rows), across * down):
        W = Image.new('RGB', (size * across, size * down))
        for k, c in enumerate(rows[page : page + across * down]):
            mid = (c['ring'].min(axis=0) + c['ring'].max(axis=0)) / 2
            half = max(np.ptp(c['ring'], axis=0).max() / 2 + 2, 7)
            im = Image.fromarray(aerial.load(mid[0] - half, mid[1] - half, mid[0] + half, mid[1] + half)).resize((size, size))
            d = ImageDraw.Draw(im)
            to = lambda p: [((q[0] - mid[0] + half) / (2 * half) * size, (q[1] - mid[1] + half) / (2 * half) * size) for q in p]
            for p in c.get('planes', []):
                tone = (255, 60, 60) if screen(p) else (60, 255, 60)
                d.line(to([*p['ring'], p['ring'][0]]), fill=tone, width=1)
                d.text(to([p['part'].representative_point().coords[0]])[0], f"{p['cells'] if p['cells'] is None else round(p['cells'] * 100)}", fill=tone)
            d.line(to([*c['ring'], c['ring'][0]]), fill=(255, 0, 255), width=2)
            for a, b, s in zip(c['ring'], np.roll(c['ring'], -1, axis=0), c.get('sides', [])):
                if s:
                    d.text(to([(a + b) / 2])[0], f"{c['top'] - s[1]:.1f}/{s[2]:.1f}" if s[1] else '=', fill=(255, 255, 255))
            d.rectangle([0, 0, 150, 12], fill=(0, 0, 0))
            d.text((3, 1), f"{page + k} {mid[0]:.0f},{mid[1]:.0f} t{0 if c['top'] is None else c['top']:.2f}", fill=(255, 255, 0))
            W.paste(im, (k % across * size, k // across * size))
        W.save(f'{folder}/{page // (across * down)}.jpg', quality=88)


def screen(p):
    """Whether a plane, or the part of it in a cage, is the cage's own screen: it stands over the water, or the ground is seen
    through its middle. A roof lets nothing through."""
    return p['wet'] > 0.8 or (p['cells'] is not None and p['cells'] > 0.14)


def every():
    roofs, water = planes(), pools()
    tree = shapely.STRtree([f['shape'] for f in roofs])
    return [settled(measure(row, roofs, tree, water)) for row in TRACED]


def settled(c):
    """One eave for the whole frame, as it is built, and how far in the roof rises along each side. A side that trees hide, or
    that is too short to tell, rises as the others do."""
    c['top'] = max(c['top'] or 3.4, 2.4)
    good = [(s, float(np.hypot(*(b - a)))) for a, b, s in zip(c['ring'], np.roll(c['ring'], -1, axis=0), c.get('sides') or []) if s]
    rising = [(c['top'] - s[1], s[2], long, s[0]) for s, long in good if s[1] and s[2] < 3.4]
    if rising:
        order = sorted(rising)
        half = sum(r[2] for r in order) / 2
        for eave, *_rest in order:
            half -= _rest[1]
            if half <= 0:
                break
        run = float(np.median([r[1] for r in rising]))
    else:
        eave, run = c['top'] - 0.9, 2.0
    # Nobody walks in under less than a door.
    eave = max(eave, 2.1)
    flat = sum(long for s, long in good if not s[1])
    whole = sum(long for _, long in good)
    known = bool(good)
    c['slopes'] = []
    for s in c.get('sides') or [None] * len(c['ring']):
        if s and not s[1] or c['top'] - eave < 0.25 or (not s and flat > 0.6 * whole):
            c['slopes'].append((c['top'], 0.0))
        else:
            c['slopes'].append((eave, max(0.4, s[2]) if s and s[2] < 3.4 else run))
    c['form'] = 'flat' if not any(w for _, w in c['slopes']) else 'mansard' if all(w for _, w in c['slopes']) else 'lean-to' if sum(1 for _, w in c['slopes'] if w) == 1 else 'part mansard'
    c['known'] = known
    return c


def left(p, cages):
    """What is left of a plane outside every cage, with the height of its corners: the roof beside the screen."""
    rest = p['shape'].difference(shapely.unary_union([c['shape'].buffer(0.05) for c in cages]))
    a = np.column_stack([p['ring'] - p['ring'][0], np.ones(len(p['ring']))])
    fit = np.linalg.lstsq(a, np.array(p['h']), rcond=None)[0]
    out = []
    for g in getattr(rest, 'geoms', [rest]):
        g = g.buffer(-0.35).buffer(0.35, join_style='mitre').intersection(g)
        g = max(getattr(g, 'geoms', [g]), key=lambda q: q.area)
        if g.is_empty or g.area < 1.5 or g.area < 0.12 * p['shape'].area:
            continue
        x, z, h, _ = returns(g)
        if p['shape'].area < 40 and (through(g.buffer(-0.3), x, z, h)[0] or 0) > 0.45:
            continue
        if borne(p, g) < 3:
            continue
        ring = np.array(shapely.simplify(g, 0.05).exterior.coords)[:-1]
        out.append({'ring': lonlat(ring), 'h': [round(float(v), 2) for v in np.column_stack([ring - p['ring'][0], np.ones(len(ring))]) @ fit]})
    return out


def drowned(roofs, tree, water):
    """Planes that lie over a pool without a cage and that no return bears out there: drawn on over the open water, from which
    nothing comes back."""
    out = []
    covered = {i for row in TRACED for i in row[0].split()} | set(NO_CAGE) | set(GONE)
    for name, ring in water.items():
        pool = Polygon(ring).buffer(0)
        if name in covered:
            continue
        for i in tree.query(pool):
            f = roofs[i]
            part = f['shape'].intersection(pool)
            if part.area < 0.8 or f['kind'] == 'screen' or borne(f, part) > 2:
                continue
            out.append((f, {'shape': pool.buffer(0.4)}))
    return out


def borne(p, shape):
    """How many returns to a square meter lie on a plane within an outline."""
    x, z, h, level = returns(shape)
    k = shapely.contains_xy(shape, x, z)
    a = np.column_stack([p['ring'] - p['ring'][0], np.ones(len(p['ring']))])
    fit = np.linalg.lstsq(a, np.array(p['h']), rcond=None)[0]
    at = np.column_stack([x[k] - p['ring'][0][0], z[k] - p['ring'][0][1], np.ones(k.sum())]) @ fit
    return float((abs(h[k] + level - p['ground'] - at) < 0.35).sum() / max(shape.area, 0.1))


def write(rows):
    source = {'source': ['usgs-lidar-2025', 'county-aerial-2023'], 'date': '2025-01'}
    over = {}
    for c in rows:
        for p in c.get('planes', []):
            if screen(p):
                over.setdefault((p['id'], p['n']), (p, []))[1].append(c)
    faces, water = planes(), pools()
    for p, c in drowned(faces, shapely.STRtree([f['shape'] for f in faces]), water):
        over.setdefault((p['id'], p['n']), (p, []))[1].append(c)
    roofs = {}
    for (i, n), (p, cs) in sorted(over.items()):
        at = p['shape'].representative_point().coords[0]
        rest = left(p, cs)
        roofs.setdefault(i, []).append({'n': n, 'at': lonlat([at])[0], **({'left': rest} if rest else {})})
    cages = []
    for c in rows:
        sure = '?' not in c['frame']
        cages.append({
            'pools': c['pools'], 'ring': lonlat(c['ring']), 'top': round(c['top'], 2), 'form': c['form'],
            'sides': [[round(e, 2), round(w, 1)] for e, w in c['slopes']],
            'frame': FRAME[c['frame'][0]], **({} if sure else {'frameConfidence': 'estimated'}),
            **source, 'confidence': 'measured' if sure and c['known'] else 'interpreted',
        })
    middle = {i: lonlat([Polygon(water[i]).representative_point().coords[0]])[0] for i in [*NO_CAGE, *GONE]}
    none = [{'pool': i, 'at': middle[i], 'why': 'No cage: ' + why + '.', **({'dry': True} if i in NO_POOL else {}), **source, 'confidence': 'interpreted'} for i, why in NO_CAGE.items()] + [{'pool': i, 'at': middle[i], 'why': 'No pool: ' + why + '.', 'dry': True, **source, 'confidence': 'interpreted'} for i, why in GONE.items()]
    out = {
        'period': 'present',
        'built': time.strftime('%Y-%m-%d'),
        'note': 'The screened cages over swimming pools as they stood in January 2025. Present day only: never shown for an earlier year (research ADR-3202). Positions are GeoJSON WGS84 [longitude, latitude], lengths are meters. `pools` names what lies under a cage in grounds-2026.json, `top` is the height of the level middle of its roof over the deck, and `sides` gives for each side of `ring`, from its corner on, the height of the eave there and how far in the roof has risen to `top` (0 where it does not slope). `frame` is the color of the aluminum. `none` lists what had been read as a cage and is none, with `dry` where it is no pool either. `roofs` names, by its number and a place in it, each plane of roofs-2026.json and outbuildings-2026.json that is only the screen of a cage, and gives what is `left` of a plane that runs on past it.',
        'sources': {
            'usgs-lidar-2025': {'title': 'USGS 3DEP lidar, FL_HillsboroughPinellas_B24 (2025)', 'url': 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/FL_HillsboroughPinellas_1_B24/LAZ/', 'fetched': '2026-12-23', 'date': '2025-01', 'rights': 'U.S. Government work, public domain.', 'research': 'src-3205', 'method': 'Heights of the returns from beams and mesh over each outline, by scripts/scene/cages.py. A plane through whose middle the ground is seen is a screen and no roof.'},
            'county-aerial-2023': json.loads((DATA / 'grounds-2026.json').read_text())['sources']['county-aerial-2023'],
        },
        'counts': {
            'cages': len(cages), 'pools': sum(len(c['pools']) for c in cages), 'none': len(none),
            'form': {k: sum(c['form'] == k for c in cages) for k in sorted({c['form'] for c in cages})},
            'confidence': {k: sum(c['confidence'] == k for c in cages) for k in sorted({c['confidence'] for c in cages})},
            'frameEstimated': sum('frameConfidence' in c for c in cages),
            'planes': sum(len(v) for v in roofs.values()), 'roofs': len(roofs),
        },
        'cages': cages, 'none': none, 'roofs': roofs,
    }
    (DATA / 'cages-2026.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('{"pools"', '\n{"pools"').replace('{"pool"', '\n{"pool"') + '\n')
    print(out['counts'])


if __name__ == '__main__':
    rows = every()
    if sys.argv[1:2] == ['sheet']:
        sheet(rows)
    elif sys.argv[1:2] == ['list']:
        for n, c in enumerate(rows):
            print(n, [round(float(v)) for v in c['ring'].mean(axis=0)], 'top', round(c['top'], 2), c['form'], 'area', round(c['shape'].area), [(round(e, 1), round(w, 1)) for e, w in c['slopes']])
            for p in c.get('planes', []):
                print('     ', p['id'], p['n'], p['kind'], 'area', round(p['shape'].area, 1), 'in', round(p['part'].area, 1), 'wet', round(p['wet'], 1), 'open', None if p['cells'] is None else round(p['cells'], 2), 'SCREEN' if screen(p) else 'roof', 'h', min(p['h']), max(p['h']))
    else:
        write(rows)
