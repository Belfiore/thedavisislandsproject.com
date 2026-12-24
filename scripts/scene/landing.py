"""The ground of the Bayshore landing as it is today: the land behind the boulevard between the ends of
the two carriageways of bridges-2026.json, its shore, its height, its color and what is paved there.

  python scripts/scene/landing.py fetch            the squares of the photograph that bridges.py leaves out
  python scripts/scene/landing.py [out.json]       measure, write data/scene/landing-2026.json
  python scripts/scene/landing.py check [out.json] the same, and plans over the photograph in .local/bridges/check

Run it from the folder that holds .local (the photograph, the lidar and the map are not in Git), after
bridges.py: it reads bridges-2026.json and data/port/port.json from the folder the script itself lies in.

The tables below are readings in the metres of the scene (x east, z south, from [-82.458, 27.922]), made by eye
on two pictures of the same place: the County's photograph of December 2022, and the strength of the lidar's
echo from the bare ground in 2025, in which tar is dark, concrete gray and grass nearly white, also under
trees and in the shade. Where the two differ, the lidar is the newer and was followed.

Heights are NAVD88 metres.
"""
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
from scipy import sparse
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.sparse.linalg import spsolve
from shapely import contains_xy, unary_union
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import snap

sys.path.insert(0, str(Path(__file__).parent))
import aerial as A  # noqa: E402
import bridges as B  # noqa: E402
import common as C  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'data/scene/landing-2026.json'
CHECK = B.WORK / 'check'
LIDAR, AERIAL = B.LIDAR, B.AERIAL

# ---------------------------------------------------------------- the edge of the land that is drawn

# The way round behind the buildings, from the bay in the south-west to the river north of Platt Street. It
# keeps ten metres and more from every building and tree of the file, and is a plain line since it is only where
# one way of drawing the land gives over to the other.
INLAND = [
    (-890.9, -1414), (-1036, -1414), (-1040, -1418), (-1040, -1450), (-1012, -1480), (-1010, -1675), (-992, -1727), (-957, -1769), (-906, -1808), (-864, -1838), (-838, -1868), (-792, -1888),
    (-746, -1911), (-690, -1936), (-640, -1974), (-560, -1988), (-502, -2003), (-472, -2042), (-427, -2083), (-386, -2130), (-384, -2182), (-344, -2214), (-304, -2242), (-300, -2285),
]
# Where the wall of the river walk meets that line, and the wall from there down to the bridge at Platt Street.
RIVER = [(-128.9, -2285), (-123.6, -2257), (-118.3, -2229.5), (-113.8, -2203.5), (-111.6, -2188.4)]
# The bridge at Platt Street leaves the land here: the parapet on its bay side, and the curve of it down to the balustrade.
PLATT = [(-108.4, -2186.6), (-108.0, -2170.4), (-111.6, -2168.9), (-115.0, -2166.3)]
# The square quay by the boulevard, with the short arm of concrete on its north side: the outer face of its wall.
QUAY = [(-159.6, -2067.0), (-157.9, -2065.0), (-164.4, -2058.0), (-153.1, -2046.2), (-152.7, -2044.6), (-148.6, -2038.0), (-170.4, -2014.9), (-184.0, -2027.4), (-185.6, -2028.6)]
# The little park by the ramp of the north bridge, from the end of the balustrade round to the ramp.
PARK = [(-361.9, -1844.2), (-376.5, -1826.7), (-375.2, -1822.8), (-383.6, -1813.4), (-386.1, -1809.9)]
# The approach of the north bridge stands on a bank with a walk along its bay side: the lidar finds grass between the two
# roads, 1.9 to 2.5 m high, and stones along its foot, both as far as this. The first span over the water begins there.
BANK = [(-352.9, -1784.8), (-365.0, -1768.8), (-374.0, -1774.9), (-384.0, -1781.6), (-392.0, -1787.4), (-402.0, -1793.2), (-412.0, -1798.2), (-420.0, -1800.9), (-430.8, -1802.2)]

# Out over the open water, to close a ring round the bay and the river with the shore: whatever of the port's chart lies
# in it is land the chart draws where there is water, such as the tongue under the north bridge.
OFFING = [(-60, -2285), (-60, -1414)]
SHORE_OF = 'land-1'

# ---------------------------------------------------------------- what is paved


def lane(width, *points):
    """A street or a path along its middle line."""
    return LineString(points).buffer(width / 2, cap_style='flat', join_style='round', quad_segs=6)


def area(*points):
    return Polygon(points).buffer(0)


def disc(x, z, r):
    t = np.linspace(0, 2 * math.pi, 24, endpoint=False)
    return Polygon(np.column_stack([x + r * np.cos(t), z + r * np.sin(t)]))


# A piece is drawn over the ones after it, so streets come first, then car parks and drives, then paths.
# (name, kind, surface, parts, more). `round` is the radius of the corners where its parts meet, `less` what
# is cut out of it, and `hidden` says that its line is the map's though more than half of it shows from the air.
# `seen` is for the quay, which lies open in the photograph and had a tent on it on the day of the lidar.
PAVED = [
    ('Bayshore Boulevard beyond the carriageways', 'street', 'concrete', [area(
        (-928.6, -1402), (-928.4, -1405), (-927.5, -1416.4), (-925.7, -1437.1), (-923.9, -1460), (-922.1, -1470), (-918.2, -1485), (-916.1, -1492.1), (-913.4, -1500), (-910.9, -1503.7), (-907.4, -1514.4), (-907.3, -1516.2), (-905.4, -1518.7), (-902.5, -1521.2),
        (-898.8, -1528), (-895.3, -1535), (-894.9, -1538), (-895, -1545), (-884, -1552), (-874, -1544), (-884, -1531), (-874, -1522), (-880, -1519.6), (-883.7, -1513.3), (-887.5, -1505.3), (-891.9, -1492.2), (-895.3, -1485.6), (-897.5, -1480), (-900, -1475), (-902.9, -1459.3), (-904.3, -1444.3), (-905.7, -1428.6), (-907.1, -1402))],
        {'less': [area((-920, -1402), (-919.6, -1410.7), (-918.6, -1424.3), (-917.1, -1439.3), (-916.4, -1450.7), (-915.4, -1459.3), (-913.2, -1470), (-910.7, -1480), (-907.5, -1488.6), (-904.2, -1500), (-903.4, -1500), (-905.4, -1487.9), (-909.6, -1472.1), (-912.1, -1458.6), (-913.6, -1439.3), (-915.7, -1410.7), (-916.3, -1402))]}),
    ('West Platt Street', 'street', 'asphalt', [area((-392, -2184), (-157, -2184), (-150, -2186), (-150, -2168), (-157, -2168.5), (-163, -2171.3), (-392, -2171.3))], {}),
    ('Bayshore Boulevard and the bridge at Platt Street', 'street', 'concrete', [area(
        (-179.5, -2300), (-175.8, -2293.7), (-172.8, -2280), (-170.5, -2269.5), (-167.4, -2252), (-163, -2237.4), (-160.6, -2219), (-157.8, -2201), (-156, -2190), (-153.5, -2183), (-160, -2176), (-150, -2155), (-134, -2156.6), (-126, -2163), (-118, -2169.4), (-112, -2172.3), (-104, -2174),
        (-104, -2186.4), (-112, -2186), (-120, -2187.3), (-127, -2190.5), (-133, -2196.5), (-138, -2205), (-142.5, -2213), (-149, -2228), (-154, -2247), (-159.5, -2268), (-164.7, -2300))],
        {'less': [area((-149.4, -2215), (-146.7, -2213.3), (-145, -2207.8), (-140.5, -2197.8), (-140, -2191), (-143.9, -2190.5), (-145.6, -2198.9)), area((-143, -2173), (-140, -2173.8), (-128, -2173.8), (-126, -2173.2), (-137.5, -2166.5), (-143, -2170)), area((-147.5, -2158), (-146, -2161), (-143, -2167), (-140.5, -2167), (-140, -2164), (-147, -2157.5))]}),
    ('Hyde Park Place', 'street', 'brick', [area((-392, -2126.8), (-222, -2126.8), (-184, -2126.8), (-172, -2128), (-172, -2112), (-181, -2113.6), (-186, -2118), (-192, -2121.2), (-210, -2120.4), (-212, -2116.3), (-223.4, -2116.3), (-226.5, -2120), (-392, -2120)), lane(9, (-299.2, -2175), (-299.2, -2122)), lane(7.6, (-370.2, -2175), (-370.2, -2122))], {'round': 4}),
    ('Parker Street north of West Platt Street', 'street', 'concrete', [area((-305.5, -2180), (-304.5, -2215), (-303.8, -2290), (-297, -2290), (-296.8, -2281), (-293.4, -2268), (-293.4, -2246), (-295.4, -2229), (-291, -2220), (-291, -2211), (-294, -2206), (-294.4, -2190), (-292, -2180))], {}),
    ('West Beach Place', 'street', 'brick', [area((-305.8, -2016.8), (-270.5, -1984.7), (-264, -1980), (-258, -1986), (-264.2, -1993.2), (-294.7, -2022.6), (-299, -2030), (-310, -2030)), area((-473, -2040.2), (-320, -2040.2), (-311, -2041.4), (-300.4, -2039), (-301.5, -2026), (-312, -2022), (-321, -2027), (-326, -2034.8), (-473, -2034.8))],
        {'round': 4, 'less': [disc(-311.8, -2031.7, 4.2)]}),
    ('West Verne Street', 'street', 'asphalt', [area(
        (-472, -1960), (-465.3, -1962.6), (-463.2, -1970), (-457.9, -1975.3), (-449.5, -1978.4), (-440, -1978.4), (-421, -1973.7), (-400, -1967.4), (-380, -1962.1), (-370.5, -1958.4), (-360, -1951), (-345.3, -1943.7), (-334.7, -1935.3), (-333.7, -1928), (-331, -1914),
        (-309, -1932), (-315.3, -1934.9), (-330, -1951), (-354.7, -1967.4), (-369.5, -1969.5), (-389.5, -1976.3), (-404.7, -1984.7), (-419.5, -1989), (-436, -1992.6), (-451, -1998.4), (-463.7, -1998.4), (-472, -2004))],
        {'less': [area((-466, -1994.5), (-465.8, -1976.5), (-458.5, -1981.5), (-450.5, -1984.2), (-450.5, -1993.8), (-458, -1994.8))]}),
    ('South Plant Avenue', 'street', 'concrete', [area((-480.2, -2012), (-480.2, -1868), (-476, -1866), (-471, -1885), (-469, -1903.6), (-467.8, -1904), (-465.6, -1962), (-465.5, -2012))], {}),
    ('South Plant Avenue, the brick part', 'street', 'brick', [area((-480.2, -2100), (-480.2, -2012), (-466.8, -2012), (-466.8, -2100))], {}),
    ('South Hyde Park Avenue', 'street', 'asphalt', [area((-594, -1995), (-594, -1874), (-597.5, -1868), (-597, -1859.2), (-593.2, -1857.5), (-592.2, -1855.8), (-592.2, -1842), (-584.1, -1842), (-583.7, -1850.7), (-581.8, -1853.2), (-577, -1855.8), (-578, -1868), (-580.5, -1874), (-580.5, -1995))], {}),
    ('West de Leon Street', 'street', 'asphalt', [area(
        (-870, -1870), (-700, -1870), (-690, -1869.5), (-583, -1868), (-515, -1867.9), (-505, -1867.7), (-501.4, -1866.1), (-497.9, -1863.2), (-493.6, -1861.6), (-489.3, -1861.6), (-485, -1863.2), (-482.5, -1866.4), (-480.4, -1872), (-479.4, -1876), (-476, -1869), (-479.6, -1863.6), (-479.6, -1856.8),
        (-514.5, -1856.8), (-515, -1855.8), (-583, -1855.8), (-592.2, -1855.8), (-593.2, -1857.5), (-597, -1859.2), (-604.6, -1858.9), (-608, -1857.5), (-612, -1856), (-620, -1857), (-690, -1856.5), (-700, -1858.5), (-870, -1858.5))], {}),
    # The way onto the south bridge from the west is of the bridge's own concrete, and passes a small green corner.
    ('West de Leon Street, the way onto the south bridge', 'street', 'concrete', [area((-614, -1857.2), (-611.6, -1856.1), (-606.2, -1853.2), (-602.1, -1850.1), (-598.6, -1845.6), (-597.2, -1840.8), (-591.6, -1840.8), (-592.2, -1846.3), (-595.8, -1851.7), (-598.9, -1854.8), (-604.6, -1858.9), (-608, -1858.6))], {}),
    ('South Cedar Avenue', 'street', 'brick', [lane(8, (-680, -1965), (-680, -1869))], {}),
    ('South Magnolia Avenue north of West Swann Avenue', 'street', 'brick', [area((-778.5, -1859), (-778.5, -1715), (-767, -1715), (-767, -1859))], {}),
    ('South Magnolia Avenue north of West de Leon Street', 'street', 'asphalt', [lane(11.5, (-771.2, -1905), (-771.2, -1869))], {}),
    ('West Bay Street', 'street', 'brick', [
        area((-985, -1780.5), (-690, -1780.5), (-640, -1780.8), (-637.5, -1781.4), (-620, -1782.4), (-600, -1783), (-582.5, -1783.6), (-565, -1784.4), (-548, -1785.4), (-534, -1787.1), (-530, -1782), (-545, -1779.2), (-564, -1772.6), (-565.4, -1778.4), (-580, -1776), (-590.6, -1775.6), (-602, -1772.5), (-620, -1771.5), (-650, -1771), (-690, -1771), (-690, -1772), (-985, -1772)),
        area((-608, -1777), (-592, -1777), (-591.6, -1771.3), (-590.3, -1767.5), (-589.4, -1764), (-586, -1760), (-598, -1758), (-597, -1764), (-596.1, -1767.5), (-596.9, -1770), (-600, -1772.4), (-608, -1773))], {}),
    ('West Swann Avenue', 'street', 'asphalt', [area(
        (-1010, -1696.3), (-787, -1696.3), (-778.5, -1697.6), (-778.5, -1718), (-767, -1718), (-767, -1700), (-766.9, -1694.4), (-764.4, -1691.6), (-761.2, -1689.6), (-758.4, -1688.9), (-755, -1689.2), (-752, -1688), (-768, -1670), (-774.5, -1673.5), (-775, -1677), (-778, -1681), (-785, -1684), (-790, -1685), (-1010, -1685.5))], {}),
    ('South Magnolia Avenue', 'street', 'concrete', [area((-889, -1688), (-889, -1557), (-891, -1552), (-895, -1548.4), (-897, -1545), (-889, -1545), (-874, -1558), (-877.6, -1563), (-880.5, -1572), (-880.5, -1688))], {}),
    ('West Horatio Street', 'street', 'concrete', [area((-1010, -1547.7), (-890, -1547.7), (-890, -1536), (-895, -1540), (-899, -1541.6), (-1010, -1542))], {}),
    ('street between West Horatio Street and West Swann Avenue', 'street', 'asphalt', [lane(6.8, (-965.4, -1688), (-965.4, -1545))], {'round': 3}),
    ('street between West Swann Avenue and West Bay Street', 'street', 'concrete', [lane(7, (-910, -1846), (-910, -1694))], {}),

    # Alleys and lanes.
    ('Cardy Street', 'alley', 'concrete', [area((-299, -2281.6), (-171, -2281.6), (-171.6, -2275.2), (-176, -2273.6), (-182, -2275), (-299, -2275))], {}),
    ('alley south of West Horatio Street', 'alley', 'concrete', [lane(3.8, (-989.8, -1543), (-989.8, -1408)), area((-988, -1451.7), (-981.7, -1451.7), (-981.7, -1430), (-988, -1430)), area((-988, -1491.7), (-976, -1491.7), (-976, -1481), (-988, -1481))], {}),
    ('alley north of West Horatio Street', 'alley', 'concrete', [lane(3.2, (-1006, -1688), (-1006, -1545))], {}),
    ('alley between West Beach Place and Hyde Park Place', 'alley', 'concrete', [area((-473, -2077.4), (-250, -2077.4), (-246, -2075.8), (-205, -2075.8), (-197, -2077), (-190, -2079.2), (-182, -2079), (-184, -2066), (-190, -2069.6), (-190.9, -2072.2), (-205, -2072.5), (-246, -2072.6), (-250, -2073.7), (-473, -2073.7))], {}),
    ('alley north of West Verne Street', 'alley', 'brick', [lane(3.2, (-306, -2025), (-314, -2014), (-338, -1991), (-359, -1968), (-364, -1962))], {'hidden': True}),
    ('alley south of West Bay Street', 'alley', 'concrete', [area((-906.5, -1735), (-875, -1735), (-875, -1731.7), (-906.5, -1731.7))], {}),
    ('alley south of West de Leon Street', 'alley', 'concrete', [lane(4.6, (-767.5, -1823.5), (-715, -1823.5))], {}),
    ('lane beside the car park of West Beach Place', 'alley', 'brick', [lane(3.8, (-259, -2074.5), (-278, -2055), (-294, -2038.5), (-300, -2032))], {'hidden': True}),

    # Car parks, forecourts and drives, from the north-east to the south-west.
    ('car park of the market', 'car park', 'asphalt', [area((-291.5, -2220), (-282, -2220), (-282, -2223), (-241, -2223), (-241, -2218.3), (-210, -2217.8), (-201.5, -2221.5), (-200.5, -2224.5), (-203.5, -2240), (-207.5, -2252), (-210, -2262), (-211, -2266.4), (-246, -2264.4), (-248, -2271.4), (-262, -2268), (-272, -2272), (-272, -2276),
        (-182, -2276), (-180, -2270), (-177.5, -2262), (-173, -2250), (-169.5, -2238), (-167, -2222), (-164.5, -2208), (-163.5, -2198), (-168, -2188), (-250, -2188), (-250, -2182), (-262, -2182), (-262, -2188), (-281.8, -2188), (-282, -2204), (-285, -2210.6), (-291.5, -2211.4))],
        {'less': [area((-201.5, -2276), (-190.7, -2276.4), (-191.5, -2273.6), (-198, -2271.6), (-201.8, -2272.6)), area((-199.3, -2261), (-190, -2264.2), (-189, -2262), (-189.6, -2260.8), (-198.4, -2259.6))]}),
    ('walk before the market', 'forecourt', 'concrete', [area((-241, -2223), (-241, -2218.3), (-210, -2217.8), (-201.5, -2221.5), (-200.5, -2224.5), (-203.5, -2240), (-207.5, -2252), (-210, -2262), (-213, -2262), (-213, -2223))], {}),
    ('car park west of Parker Street', 'car park', 'asphalt', [area((-344.4, -2227.2), (-305.6, -2226), (-308.9, -2219.8), (-325, -2218.3), (-325, -2211.7), (-322.2, -2211.7), (-322.4, -2182), (-335, -2182), (-335, -2202.8), (-344.4, -2203.9))], {}),
    ('forecourt between the towers', 'forecourt', 'brick', [area((-260, -2150), (-238, -2150), (-238, -2125), (-260, -2125))], {}),
    ('court beside Parker Street', 'forecourt', 'brick', [area((-296, -2141), (-259, -2141), (-259, -2129), (-296, -2129))], {}),
    ('plaza by the boulevard', 'plaza', 'concrete', [area((-223.3, -2117), (-212, -2117), (-205, -2108), (-196, -2104), (-190, -2109), (-184.4, -2115.5), (-181, -2107), (-180.8, -2096), (-183.6, -2085), (-186.5, -2079), (-190, -2078.7), (-197.8, -2079.5), (-203.3, -2082), (-211, -2087), (-216.7, -2093.5), (-219.6, -2100.5), (-222.5, -2110))], {}),
    ('the quay', 'quay', 'brick', [area((-171.6, -2056.6), (-156.3, -2039.5), (-157, -2038), (-170, -2022.8), (-171.5, -2022.6), (-184.4, -2032), (-190.3, -2038.3), (-196, -2042), (-176, -2062))], {'seen': True}),
    ('the rim of the quay', 'quay', 'concrete', [area((-170.2, -2059), (-159.6, -2067.0), (-157.9, -2065.0), (-164.4, -2058.0), (-153.1, -2046.2), (-152.7, -2044.6), (-148.6, -2038.0), (-170.4, -2014.9), (-184.0, -2027.4), (-189, -2032.6), (-196, -2041), (-190, -2042))], {}),
    ('car park of West Beach Place', 'car park', 'asphalt', [area((-314.7, -2071.6), (-292, -2071.6), (-292, -2048), (-314.7, -2048))], {}),
    ('its apron', 'drive', 'concrete', [area((-310, -2048), (-300.5, -2048), (-300.5, -2039), (-310, -2039))], {}),
    ('forecourts on the alley', 'forecourt', 'concrete', [area((-400.6, -2074), (-370, -2074), (-370, -2071.3), (-380.6, -2071.1), (-383.3, -2066.7), (-394.4, -2066.7), (-394.4, -2071.7), (-400.6, -2071.7)), area((-418.9, -2085), (-405.6, -2085), (-405.6, -2077), (-418.9, -2077))], {}),
    ('car park behind West Verne Street', 'car park', 'concrete', [area((-432, -2030), (-408, -2030), (-400.8, -2026), (-400.8, -2017), (-404, -2010), (-408, -2012), (-432, -2012)), area((-423, -2036), (-418, -2036), (-418, -2029), (-423, -2029))], {}),
    ('drive to the condominium', 'drive', 'concrete', [area((-389, -1889), (-384, -1889), (-380, -1866), (-388, -1866)), area((-398, -1896), (-389.5, -1896), (-389.5, -1873), (-398, -1873))], {}),
    ('service drive of the condominium', 'drive', 'concrete', [area((-372, -1908), (-349.5, -1908), (-340, -1902), (-345, -1896), (-352, -1902.5), (-372, -1902.5))], {}),
    ('lane behind the condominium', 'drive', 'concrete', [lane(3.2, (-412, -1876.5), (-397, -1890))], {}),
    ('drive before the hotel', 'drive', 'asphalt', [area((-514.5, -1857), (-514.3, -1855), (-508.9, -1852.5), (-506.1, -1847.1), (-506.1, -1842.5), (-515, -1842.5), (-515, -1836), (-506, -1836), (-506, -1820.7), (-500, -1817.9), (-495, -1815.7), (-489.3, -1816.4), (-483.6, -1818.6), (-477.9, -1823.6), (-475, -1830), (-473.6, -1836.4), (-474.3, -1841.4), (-478.6, -1847.9), (-478.6, -1853.6), (-479.6, -1857))],
        {'less': [area((-503.6, -1854.6), (-502.1, -1855.2), (-484.3, -1855.2), (-483.7, -1852.9), (-485.7, -1849.6), (-484.3, -1848.6), (-480.4, -1842.9), (-477.9, -1838.6), (-478.6, -1833.6), (-480.7, -1830), (-484.3, -1826.4), (-489.3, -1824.3), (-494, -1823.7), (-494, -1831), (-498.2, -1831), (-499.3, -1834.3), (-501.4, -1836.4), (-502.1, -1838.6), (-501.4, -1841.4), (-502.9, -1848.6), (-503.9, -1852.1))]}),
    ('drive to the deck of the hotel', 'drive', 'concrete', [area((-547.4, -1857), (-538, -1857), (-540, -1850), (-546, -1850))], {}),
    ('car park of the church', 'car park', 'asphalt', [area((-532, -1918), (-485.5, -1918), (-485.5, -1872), (-532, -1872)), area((-517, -1873), (-512, -1873), (-512, -1866), (-517, -1866))], {}),
    ('car park beside South Plant Avenue', 'car park', 'asphalt', [area((-529.4, -2000), (-524, -2000), (-524, -1988), (-483, -1988), (-483, -1985.6), (-479, -1985.6), (-479, -1980.4), (-483, -1980.4), (-483, -1978.6), (-523, -1977.5), (-524.4, -1971), (-529.4, -1971))], {}),
    ('yard north of the car parks', 'car park', 'concrete', [area((-546, -2005), (-530.6, -2005), (-530.6, -1981), (-546, -1981))], {}),
    ('car park beside South Hyde Park Avenue', 'car park', 'asphalt', [area((-573, -1957.4), (-536, -1957.4), (-536, -1917.2), (-573, -1917.2)), area((-582, -1932), (-571, -1932), (-571, -1926), (-582, -1926)), area((-582, -1950.6), (-571, -1950.6), (-571, -1945.8), (-582, -1945.8))], {}),
    ('car park north of it', 'car park', 'asphalt', [area((-573, -1978.5), (-540.5, -1978.5), (-540, -1971.4), (-530, -1970.6), (-530, -1959.5), (-573, -1959.5)), area((-582, -1972), (-572, -1972), (-572, -1966), (-582, -1966))], {}),
    ('car park west of South Hyde Park Avenue', 'car park', 'asphalt', [area((-612, -1952), (-598, -1952), (-598, -1880), (-612, -1880)), area((-600, -1918), (-592, -1918), (-592, -1912), (-600, -1912))], {}),
    ('its aprons', 'drive', 'concrete', [area((-599, -1949.5), (-592, -1950.4), (-592, -1944), (-599, -1945)), area((-599, -1891), (-592, -1892), (-592, -1882), (-599, -1883))], {}),
    ('car park east of South Cedar Avenue', 'car park', 'asphalt', [area((-670, -1946), (-640, -1946), (-640, -1955), (-633, -1955), (-633, -1868), (-640, -1868), (-640, -1913), (-670, -1913))], {}),
    ('court east of South Cedar Avenue', 'forecourt', 'brick', [area((-677, -1911), (-652, -1911), (-652, -1903), (-677, -1903))], {}),
    ('forecourt on West de Leon Street', 'forecourt', 'concrete', [area((-677, -1892), (-645, -1892), (-645, -1886), (-677, -1886))], {}),
    ('car park south of West de Leon Street', 'car park', 'asphalt', [area((-685, -1858), (-650, -1858), (-650, -1834), (-685, -1834))], {}),
    ('forecourt north of West Bay Street', 'forecourt', 'concrete', [area((-685, -1801), (-650, -1801), (-650, -1789), (-685, -1789)), area((-671, -1790), (-665, -1790), (-665, -1778), (-671, -1778))], {}),
    ('turning place north of West Bay Street', 'drive', 'concrete', [area((-634.1, -1800), (-609.3, -1800), (-609.3, -1781), (-634.1, -1780))], {'less': [area((-628.4, -1791.6), (-617.5, -1791.8), (-614.7, -1789.4), (-614.4, -1784.5), (-629.3, -1783.9), (-629.3, -1789.7))]}),
    ('garage drive under the south bridge', 'drive', 'concrete', [lane(3.6, (-591.4, -1782), (-589.6, -1786), (-585, -1792.5), (-578, -1797.6), (-565, -1802)), area((-575, -1803), (-566, -1804), (-566, -1798.4), (-574, -1798))], {}),
    ('drive beside South Cedar Avenue', 'drive', 'asphalt', [area((-706.4, -1850), (-701, -1850), (-701, -1862), (-694, -1862), (-694, -1815), (-702, -1815), (-702, -1822), (-706.4, -1822))], {}),
    ('drive south of West de Leon Street', 'drive', 'asphalt', [area((-719, -1862), (-711, -1862), (-711, -1822), (-719, -1822))], {}),
    ('car park beside the alley', 'car park', 'asphalt', [area((-745, -1822), (-706.6, -1822), (-706.6, -1786), (-713, -1779), (-733, -1779), (-733, -1786), (-760, -1786), (-760, -1802), (-745, -1802))], {}),
    ('round forecourt', 'forecourt', 'concrete', [disc(-694.5, -1751.5, 9.5), area((-699, -1773), (-690, -1773), (-690, -1755), (-699, -1755))], {'round': 3}),
    ('its way to the boulevard', 'walk', 'concrete', [area((-686, -1753.6), (-668.5, -1753.6), (-671.5, -1749), (-686, -1749)), lane(4, (-695, -1744), (-695.4, -1734))], {}),
    ('car parks beside South Magnolia Avenue', 'car park', 'asphalt', [area((-822, -1830), (-782, -1830), (-782, -1809), (-822, -1809)), area((-784, -1826), (-777, -1826), (-777, -1820), (-784, -1820)),
        area((-820, -1810), (-815.6, -1810), (-816.1, -1792.2), (-809.4, -1791.7), (-809.4, -1785.6), (-813.9, -1784.4), (-815, -1779), (-820.6, -1779), (-817.8, -1785.6), (-817.8, -1799), (-823.3, -1803.3))], {}),
    ('car park north of West de Leon Street', 'car park', 'asphalt', [area((-830, -1914), (-782, -1914), (-782, -1897), (-830, -1897)), area((-830, -1894), (-782, -1894), (-782, -1877), (-830, -1877))], {}),
    ('forecourt south of West de Leon Street', 'forecourt', 'concrete', [area((-807.6, -1860), (-799.4, -1860), (-797.2, -1855.6), (-797.2, -1848.9), (-787.2, -1847.8), (-782.2, -1846), (-782.2, -1842.8), (-802.2, -1842.8), (-805.6, -1846), (-807.2, -1851))], {}),
    ('car park behind West Bay Street', 'car park', 'concrete', [area((-849.4, -1827), (-834.4, -1827), (-834.4, -1820), (-830.6, -1816.7), (-830.6, -1810), (-849.4, -1810))], {}),
    ('car park north of West Bay Street', 'car park', 'asphalt', [area((-874.4, -1850), (-863.3, -1850), (-863.3, -1837.8), (-870, -1829), (-871, -1822), (-857, -1822), (-857, -1787), (-862, -1787), (-862, -1779), (-867, -1779), (-867, -1787), (-872, -1787), (-872, -1811), (-900, -1811), (-900, -1819), (-875, -1819))], {}),
    ('car park south of West Bay Street', 'car park', 'asphalt', [area((-900, -1744.7), (-882, -1744.7), (-882, -1735), (-900, -1735))], {}),
    ('car park between West Bay Street and West Swann Avenue', 'car park', 'concrete', [area((-860, -1774), (-846.5, -1774), (-846.5, -1765), (-822, -1765), (-822, -1735), (-846.5, -1735), (-846.5, -1702), (-848, -1694), (-856.4, -1694), (-857.6, -1702), (-860, -1703)), area((-824, -1750), (-777, -1750), (-777, -1746), (-824, -1746))], {}),
    ('car park north of West Swann Avenue', 'car park', 'asphalt', [area((-841.5, -1725), (-828.5, -1725), (-828, -1724.7), (-777, -1724.7), (-777, -1717.5), (-828.5, -1717.5), (-828.5, -1694), (-841.5, -1694))], {}),
    ('forecourt north of West Swann Avenue', 'forecourt', 'concrete', [area((-879.5, -1719), (-864, -1719), (-864, -1706.5), (-867.8, -1702.2), (-870.5, -1699), (-871, -1694), (-879, -1694))], {}),
    ('forecourt beside West Swann Avenue', 'forecourt', 'concrete', [area((-807.8, -1687), (-783.3, -1686), (-779.4, -1681.7), (-784.4, -1676.1), (-796.7, -1661.1), (-802.2, -1657.8), (-803.5, -1660), (-806, -1672), (-807.8, -1677))], {}),
    ('aprons of the row houses on West Swann Avenue', 'drive', 'concrete', [area((-866, -1687), (-818, -1687), (-818, -1677), (-866, -1677))], {}),
    ('aprons of the row houses on South Magnolia Avenue', 'drive', 'concrete', [area((-882, -1655), (-870, -1655), (-870, -1612), (-882, -1612))], {}),
    ('drives on the boulevard beyond the carriageways', 'drive', 'concrete', [
        area((-937.5, -1499.5), (-912, -1499.5), (-914, -1494.1), (-937.5, -1494.1)), area((-938.4, -1490.4), (-914, -1490.4), (-916, -1487.1), (-938.4, -1487.1)), lane(2.9, (-935.8, -1489), (-935.8, -1476), (-934.5, -1471.8), (-931.5, -1469.3), (-921, -1468.7)), lane(1.8, (-935, -1478.8), (-929, -1478.8)),
        area((-931.5, -1463.5), (-922, -1464.6), (-922, -1460.2), (-931.5, -1460.3)),
        area((-948.2, -1434.3), (-924, -1434.9), (-924, -1429.1), (-940, -1429.1), (-941.3, -1427.9), (-941.6, -1422.1), (-941.6, -1416.4), (-935, -1415.9), (-926, -1415.9), (-926, -1410.6), (-933.6, -1410.6), (-939.3, -1411.8), (-942.9, -1413.9), (-945.4, -1418.6), (-946.4, -1422.9), (-945.7, -1430))], {}),
    ('forecourt on the boulevard beyond the carriageways', 'forecourt', 'brick', [area((-942.5, -1462.1), (-931.4, -1463.1), (-931.4, -1460.4), (-933.6, -1459.3), (-935.4, -1457), (-935.4, -1452.5), (-942.5, -1452.5))], {'less': [area((-943, -1460.4), (-938.2, -1460.4), (-938.2, -1456), (-943, -1456))]}),
    ('drive on West Horatio Street', 'drive', 'concrete', [area((-930.6, -1560), (-924.8, -1560), (-924.8, -1546), (-930.6, -1546))], {}),
    ('patio by a pool', 'patio', 'brick', [area((-980, -1464), (-968, -1464), (-968, -1441), (-980, -1441))], {}),
    ('the landing in the park by the ramp', 'plaza', 'concrete', [area((-386.5, -1828.5), (-380, -1833.5), (-371, -1844.5), (-361, -1846), (-360, -1843.6), (-376.4, -1825), (-381.5, -1823.6)), area((-371.5, -1858), (-365.5, -1861), (-365, -1850), (-363, -1843.5), (-371, -1844), (-370.8, -1846))], {}),
    ('small plaza at West Bay Street', 'plaza', 'concrete', [area((-603.8, -1770), (-601.6, -1773), (-598.1, -1772.4), (-596, -1768.8), (-596.2, -1764.4), (-600, -1763.4), (-606.9, -1761.9), (-608.8, -1760.4), (-610.6, -1763.1), (-604, -1765.2))], {}),

    # Walks.
    ('path beside the turning place', 'walk', 'concrete', [lane(1.6, (-610, -1793.8), (-603.6, -1796.6), (-600.6, -1799.6))], {}),
    ('path in the park by the ramp', 'walk', 'concrete', [lane(1.6, (-389, -1845), (-385.6, -1841), (-379.8, -1833)), lane(1.5, (-425, -1817.4), (-421, -1818), (-400, -1821.8))], {}),
    ('paths across the lawn by the bay', 'walk', 'concrete', [lane(4, (-815, -1597), (-805.5, -1584)), lane(2.1, (-675.2, -1706.6), (-675.7, -1711.4), (-674.1, -1712.6), (-660, -1718.6), (-648, -1723.7), (-641.3, -1725.4), (-636, -1723.7), (-627, -1720.4), (-623.4, -1718.9), (-620.4, -1716.2)), area((-622.4, -1717.4), (-618.9, -1718.1), (-612, -1720.6), (-612, -1717.4), (-620.8, -1713.2)), lane(2, (-600, -1743), (-601.7, -1723.5)), lane(2.4, (-675.4, -1702), (-671.7, -1690.6)), lane(2.2, (-680, -1686.3), (-670.8, -1690.7)), lane(2, (-736.5, -1671.5), (-725, -1655.5))], {}),
    ('paths in the park north of the bridge at Platt Street', 'walk', 'concrete', [lane(2.6, (-153, -2300), (-150, -2280), (-146, -2260), (-144, -2245), (-141, -2232), (-138, -2218), (-135.5, -2209), (-131.5, -2199), (-127.5, -2191.5)), lane(2.7, (-131.6, -2290), (-127.7, -2262), (-124.4, -2243), (-121.4, -2226), (-117.8, -2207), (-114.6, -2190))], {}),
    ('walk along the boulevard beyond the carriageways', 'walk', 'concrete', [lane(1.9, (-935.9, -1406), (-935.4, -1415.7), (-934.4, -1433.6), (-933.6, -1445), (-931.8, -1460), (-929.6, -1471.4), (-925.9, -1487.5), (-923.8, -1497.5), (-918, -1510), (-914.4, -1516.2), (-907.5, -1528.7), (-902.5, -1539.8), (-901.8, -1542.4))], {}),
    ('walks beside West Horatio Street', 'walk', 'concrete', [lane(1.6, (-925, -1550.9), (-890, -1550.9)), lane(1.6, (-935, -1537.6), (-901.5, -1537.8))], {}),
    ('walks beside South Magnolia Avenue', 'walk', 'concrete', [lane(1.8, (-891.8, -1686), (-891.8, -1549)), lane(1.8, (-878.2, -1686), (-878.2, -1654)), lane(1.7, (-781.4, -1859), (-781.4, -1780)), lane(1.6, (-858, -1784.6), (-780.6, -1784.6)), lane(1.6, (-846, -1769.3), (-778, -1769.3))], {}),
    ('walk along the boulevard south of West Swann Avenue', 'walk', 'concrete', [lane(1.7, (-877, -1570), (-865, -1583.3), (-837.8, -1613.3), (-807.8, -1646.7), (-795.6, -1659), (-778.9, -1677), (-777, -1682)), area((-838, -1614), (-834, -1617), (-826, -1608), (-830, -1605))], {}),
    ('walk along the boulevard south of West Bay Street', 'walk', 'concrete', [lane(1.5, (-763.7, -1771), (-763.6, -1695.6)), lane(1.9, (-763.6, -1696), (-761, -1694.6), (-754.6, -1694.2)), lane(2.2, (-766, -1693.2), (-762.4, -1695.7)), lane(2.3, (-753.6, -1691.6), (-754.8, -1695.6), (-754.3, -1698.4), (-752.8, -1701), (-750.4, -1702.5), (-747.2, -1702.9), (-744.4, -1704), (-740, -1707), (-734, -1710.8), (-720.5, -1719.6), (-709, -1727), (-697.4, -1733.1), (-691.1, -1736.2), (-680, -1741.2), (-674, -1745.8), (-670.4, -1750.5), (-666.4, -1756.7), (-661.4, -1763.6), (-653.3, -1770.3), (-650, -1773))], {}),
    ('walk along the boulevard before the hotel', 'walk', 'concrete', [lane(1.7, (-645, -1783.7), (-610, -1784), (-592, -1784.1), (-572.7, -1784.9), (-563.3, -1785.6), (-543.3, -1786.9), (-536.7, -1788), (-530, -1789.4), (-523.6, -1791.8), (-513.6, -1796.6), (-502.1, -1801.8), (-492.1, -1806.4), (-480.7, -1812.2), (-458, -1824)), lane(1.8, (-517, -1794.5), (-515.7, -1799.3), (-513.6, -1802.1), (-510.7, -1806.4), (-515, -1810.6))], {}),
    ('walk beside South Plant Avenue', 'walk', 'concrete', [lane(2, (-483.2, -2003), (-483.2, -1869)), lane(1.8, (-496, -1959.8), (-479, -1959.8))], {}),
    ('walks beside West de Leon Street', 'walk', 'concrete', [lane(1.6, (-645, -1870.7), (-596, -1870.7)), lane(1.7, (-577, -1869.4), (-482, -1869.2)), lane(1.6, (-577, -1854.9), (-517, -1854.9)), lane(1.5, (-576, -1855), (-575.5, -1803))], {}),
    ('path by the balustrade of the park by the ramp', 'walk', 'concrete', [lane(1.3, (-385.2, -1843.6), (-383.6, -1844.8), (-379.5, -1845.6), (-375.3, -1846), (-370.6, -1846))], {}),
    ('walks beside West Beach Place', 'walk', 'concrete', [lane(1.5, (-466, -2043.3), (-348, -2043.3))], {}),
    ('walk along the boulevard before the condominium', 'walk', 'concrete', [lane(1.6, (-466, -1862), (-443, -1862.4), (-406, -1861.9), (-401, -1862.8), (-394, -1867), (-389.5, -1871))], {}),
]

# Walks that lie right at the kerb of the boulevard. Each runs from the kerb out to where the lawn or the planting begins, read
# on the photograph unrolled along the carriageway toward downtown: metres along it, and across it (the bay to the right).
KERBSIDE = [
    ('walk at the kerb of the boulevard, from West Bay Street to South Plant Avenue', 'left', [(452, -18.3), (470, -17.9), (500, -17.8), (530, -18.4), (560, -18.5), (580, -17.9), (600, -16.2), (615, -14.9), (630, -14.6), (660, -14.9), (700, -14.9)]),
    ('walk at the kerb of the boulevard, along the open lot', 'left', [(722, -15.9), (780, -15.9), (786, -16.1)]),
    ('walk at the kerb of the boulevard, before the condominium at Platt Street', 'left', [(797, -16.2), (820, -16.4), (904, -16.3)]),
    ('walk at the kerb of the boulevard, along the park at Platt Street', 'right', [(908, 6.4), (930, 6.7), (950, 6.3), (1000, 6.2), (1012, 6.2)]),
]

# White paint off the boulevard, as lines of so many metres' width, and crossings with their width: the parking court at
# Platt Street and the corner where South Hyde Park Avenue goes over to the bridge. Read from the photograph.
PAINT = [
    ('stalls of the parking court', 0.12, [[(-171.4, -2045.4), (-168.9, -2047.9)], [(-169.4, -2043.5), (-166.8, -2046.3)], [(-167.3, -2041.4), (-164.6, -2044.1)], [(-165.2, -2039.3), (-162.4, -2042)], [(-163.2, -2037.2), (-160.6, -2040)],
        [(-178.2, -2032.4), (-175.2, -2035.2)], [(-177.3, -2030.5), (-173.2, -2033.3)], [(-176, -2028.6), (-171.3, -2031.4)], [(-175.7, -2026), (-169, -2029.5)], [(-173.5, -2024.5), (-167.1, -2027.6)]]),
    ('ways in and out of the parking court', 0.2, [[(-176.6, -2054.2), (-184.9, -2035.6)], [(-171.9, -2053.9), (-182, -2033.3)], [(-171.9, -2053.9), (-168.9, -2053)], [(-174.4, -2047.8), (-168.9, -2053)], [(-182, -2033.3), (-177.7, -2037.8)], [(-177.7, -2037.8), (-179.5, -2038.8)]]),
    ('hatching of the parking court', 0.3, [[(-188.4, -2041.2), (-187, -2037.6)], [(-186.5, -2042.9), (-184.7, -2036.2)], [(-184.9, -2042.9), (-183.4, -2039.7)], [(-160.8, -2037.4), (-158.9, -2039.2)], [(-160.2, -2035.8), (-157.2, -2038.8)], [(-159.2, -2034.6), (-156.9, -2036.9)]]),
    ('stop lines at West de Leon Street', 0.4, [[(-573.4, -1867.8), (-573.4, -1862.1)]]),
    ('lanes of South Hyde Park Avenue', 0.12, [[(-590.5, -1902), (-590.5, -1872.4)], [(-593.7, -1902), (-593.7, -1872.4)], [(-587.2, -1876), (-587.2, -1873.1)], [(-586.8, -1888.2), (-586.8, -1884.8)], [(-587.8, -1853.9), (-587.8, -1850.9)], [(-587.9, -1844.8), (-587.9, -1842.4)]]),
]
ACROSS = [
    ('South Hyde Park Avenue at West de Leon Street', 3.3, [(-593.9, -1870.4), (-580, -1870.4)]),
    ('West de Leon Street, west of the corner', 2.6, [(-598.4, -1867.4), (-597.3, -1859.4)]),
    ('West de Leon Street, east of the corner', 2.5, [(-576.3, -1867.7), (-576.3, -1859.4)]),
]

# Buildings of the older outlines that the lidar of 2025 finds no wall or roof of: only bare ground, as the photograph does.
# They are not cut out of what is paved, and are listed so that they need not be drawn.
# Lots without a house, of sand and thin grass.
BARE = [area((-763, -1912), (-692, -1938), (-688, -1874), (-763, -1874)), area((-372, -1985), (-345, -2006), (-318, -1986), (-352, -1960))]
GONE = 0.55     # this much of an outline must be bare ground for that

# The stair platform below the parapet at Platt Street, at the level of the river walk under it.
STAIR = [(-120.6, -2157.8), (-119.4, -2155.0), (-117.9, -2155.0), (-117.3, -2158.0), (-115.0, -2161.6), (-111.8, -2164.6), (-106.6, -2166.6), (-106.0, -2169.6), (-109.6, -2169.2), (-113.4, -2167.4), (-116.6, -2164.6), (-119.2, -2161.4)]

CELL = 5.0      # metres to a cell of the ground
FINE = 1.0      # metres to a cell of the lidar's bare ground, before the ground is fitted to it


# ---------------------------------------------------------------- what bridges.py measured


class Agreed:
    """What bridges-2026.json already draws here, as shapes in the metres of the scene."""

    def __init__(self):
        data = json.loads((ROOT / 'data/scene/bridges-2026.json').read_text())
        bay = data['bayshore']
        self.data, self.bay = data, bay
        self.roads = {c['id']: c['stations'] for c in bay['carriageways']}
        self.decks = {b['id']: b['stations'] for b in data['bridges']}
        self.carriageways = unary_union([self.sweep(s) for s in self.roads.values()])
        self.bridges = {i: self.sweep(s) for i, s in self.decks.items()}
        self.walks = unary_union([LineString(C.metres(w['line'])).buffer(w['width'] / 2, cap_style='flat') for w in bay['walk']])
        self.platforms = [Polygon(C.metres(p['ring'])).buffer(0) for p in bay['platforms']]
        self.medians = unary_union([Polygon(C.metres(m['ring'])).buffer(0) for m in bay['median']])
        self.massing = {m['id']: unary_union([Polygon(C.metres(b['ring'])).buffer(0) for b in m['blocks']]) for m in bay['massing']}
        self.trees = np.array([C.metres([t['at']])[0] for t in bay['trees']])
        self.rails = {r['id']: r for r in bay['balustrade']}
        self.streets = [(s['id'], C.metres(s['mouth'])) for s in bay['streets']]
        self.under = next(f for f in data['footways'] if f['id'] == 'walk-under-flyover')

    @staticmethod
    def sweep(stations):
        left, right = (C.metres([s[k] for s in stations]) for k in ('left', 'right'))
        # A quadrilateral between every two stations, since a road that bends sharply would cross its own outline.
        return unary_union([Polygon([left[i], left[i + 1], right[i + 1], right[i]]).buffer(0.004) for i in range(len(left) - 1)]).buffer(-0.004)


def foot(rail):
    """The outer foot of a balustrade: half its width toward the water, which is on the right of every one of them."""
    p = C.metres(rail['line'])
    step = np.gradient(p, axis=0)
    step /= np.hypot(*step.T)[:, None]
    return p + np.column_stack([-step[:, 1], step[:, 0]]) * rail['width'] / 2


# The balustrades that stand on the shore, from the south-west: up to the bank of the north bridge, from the park to the
# quay, and from the quay to Platt Street. The one between the ramp and the park stands on the land.
BAY = ['edge--8906--14236', 'edge--8635--15153', 'edge--7580--16298', 'edge--6018--17230', 'edge--4663--17913']
CREEK = ['edge--3633--18459', 'edge--3514--18577', 'edge--3134--18968', 'edge--2730--19388', 'edge--2290--19848']
NORTH = ['edge--1699--20576']


def region(agreed):
    """The land that is drawn from the lidar as one ring, and the water before it."""
    ramp = C.metres([s['right'] for s in agreed.decks['bridge-north-ramp-bayshore']])
    # Under the ramp the wall of the bank stands at the edge of the road over it.
    wall = [tuple(p) for p in ramp if BANK[0][0] - 1 > p[0] > PARK[-1][0] + 0.5]
    shore = [INLAND[0]]
    shore += [tuple(p) for i in BAY for p in foot(agreed.rails[i])]
    shore += BANK[::-1] + wall + PARK[::-1]
    shore += [tuple(p) for i in CREEK for p in foot(agreed.rails[i])]
    # The first ten metres of the balustrade past the quay stand behind its arm.
    shore += QUAY[::-1] + [tuple(p) for i in NORTH for p in foot(agreed.rails[i]) if p[1] < QUAY[0][1] - 0.5]
    shore += PLATT[::-1] + RIVER[::-1]
    land = Polygon(shore + INLAND[::-1][:-1])
    sea = Polygon(shore + OFFING).buffer(0)
    if not land.is_valid:
        raise SystemExit('The shore of the landing crosses itself')
    # The lookouts stand a step farther out than the balustrade.
    land = unary_union([land] + [p.buffer(0.25, join_style='mitre') for p in agreed.platforms]).buffer(0.2, join_style='mitre').buffer(-0.2, join_style='mitre')
    land = Polygon(land.exterior).simplify(0.12)
    return Polygon(C.metres(C.lonlat(np.array(land.exterior.coords)[:-1]))), sea


def mainland(land, sea):
    """The far shore of the port file without that land and without what its chart draws over the water."""
    port = json.loads((ROOT / 'data/port/port.json').read_text())
    rings = next(s for s in port['shores'] if s['id'] == SHORE_OF)['rings']
    whole = Polygon(C.metres(rings[0]), [C.metres(r) for r in rings[1:]]).buffer(0)
    rest = whole.difference(unary_union([land, sea]))
    pieces = [g for g in getattr(rest, 'geoms', [rest]) if g.area > 20000]
    if len(pieces) != 1:
        raise SystemExit('The far land fell into pieces')
    far = snap(pieces[0], land, 0.05)
    return [np.array(r.coords)[:-1] for r in (far.exterior, *far.interiors) if Polygon(r).area > 20]


# ---------------------------------------------------------------- the lidar


class Cloud:
    """The bare ground and the top of everything, in square metres, over a box."""

    def __init__(self, x0, z0, x1, z1):
        self.x0, self.z0 = x0, z0
        self.nx, self.nz = int((x1 - x0) / FINE), int((z1 - z0) / FINE)
        self.bare = np.full((self.nz, self.nx), np.nan)
        self.share = np.zeros((self.nz, self.nx))
        self.top = np.full((self.nz * 2, self.nx * 2), np.nan)
        for bx in range(math.floor(x0 / 100), math.ceil(x1 / 100)):
            for bz in range(math.floor(z0 / 100), math.ceil(z1 / 100)):
                a = B.load(max(x0, bx * 100), max(z0, bz * 100), min(x1, bx * 100 + 100), min(z1, bz * 100 + 100))
                if len(a['x']):
                    self.add(a)

    def add(self, a):
        ok = ~np.isin(a['c'], (7, 18))
        x, z, y, c = a['x'][ok] - self.x0, a['z'][ok] - self.z0, a['y'][ok], a['c'][ok]
        i, j = np.floor(x / FINE).astype(int), np.floor(z / FINE).astype(int)
        inside = (i >= 0) & (j >= 0) & (i < self.nx) & (j < self.nz)
        x, z, y, c, i, j = (v[inside] for v in (x, z, y, c, i, j))
        ground = c == 2
        cell = j * self.nx + i
        order = np.lexsort((y[ground], cell[ground]))
        here, level = cell[ground][order], y[ground][order]
        if len(here):
            first = np.flatnonzero(np.r_[True, np.diff(here) > 0])
            many = np.diff(np.r_[first, len(here)])
            good = many >= 2
            self.bare.flat[here[first][good]] = level[(first + many // 2)][good]
        n, g = np.bincount(cell, minlength=self.nx * self.nz), np.bincount(cell[ground], minlength=self.nx * self.nz)
        self.share += (g / np.maximum(n, 1)).reshape(self.share.shape)
        half = np.floor(z * 2).astype(int).clip(0, self.nz * 2 - 1) * self.nx * 2 + np.floor(x * 2).astype(int).clip(0, self.nx * 2 - 1)
        top = np.full(self.top.size, -np.inf)
        np.maximum.at(top, half, y)
        seen = np.isfinite(top)
        self.top.flat[np.flatnonzero(seen)] = np.fmax(self.top.flat[np.flatnonzero(seen)], top[seen])

    def places(self):
        gx, gz = np.meshgrid(self.x0 + (np.arange(self.nx) + 0.5) * FINE, self.z0 + (np.arange(self.nz) + 0.5) * FINE)
        return gx, gz


class Ground:
    """Heights at the middles of cells, `size` metres apart, read between them in straight lines."""

    def __init__(self, land):
        x0, z0, x1, z1 = land.bounds
        self.west, self.north = CELL * math.floor(x0 / CELL - 1), CELL * math.floor(z0 / CELL - 1)
        self.across, self.down = math.ceil((x1 - self.west) / CELL) + 1, math.ceil((z1 - self.north) / CELL) + 1
        self.height = None

    def weights(self, x, z):
        """The four cells round each place, and how much of each its height is made of."""
        u, v = (np.asarray(x) - self.west) / CELL - 0.5, (np.asarray(z) - self.north) / CELL - 0.5
        i, j = np.clip(np.floor(u).astype(int), 0, self.across - 2), np.clip(np.floor(v).astype(int), 0, self.down - 2)
        fu, fv = np.clip(u - i, 0, 1), np.clip(v - j, 0, 1)
        cells = np.stack([j * self.across + i, j * self.across + i + 1, (j + 1) * self.across + i, (j + 1) * self.across + i + 1], axis=1)
        return cells, np.stack([(1 - fu) * (1 - fv), fu * (1 - fv), (1 - fu) * fv, fu * fv], axis=1)

    def at(self, x, z):
        cells, part = self.weights(x, z)
        return (self.height.ravel()[cells] * part).sum(axis=1)

    def matrix(self, x, z):
        cells, part = self.weights(x, z)
        rows = np.repeat(np.arange(len(cells)), 4)
        return sparse.csr_matrix((part.ravel(), (rows, cells.ravel())), (len(cells), self.across * self.down))

    def fit(self, x, z, y, pull):
        """The surface that lies closest to the readings and is as even as they let it be: over a gap, under a house, it
        runs on smoothly from what is round it. A reading far off the surface counts for little, and for less each time."""
        n = self.across * self.down
        read = self.matrix(x, z)
        index = np.arange(n).reshape(self.down, self.across)
        rows = []
        for a, b, c in ((index[:, :-2], index[:, 1:-1], index[:, 2:]), (index[:-2], index[1:-1], index[2:])):
            k = np.arange(a.size)
            rows.append(sparse.csr_matrix((np.r_[np.ones(a.size), -2 * np.ones(a.size), np.ones(a.size)] * 0.35, (np.r_[k, k, k], np.r_[a.ravel(), b.ravel(), c.ravel()])), (a.size, n)))
        for a, b in ((index[:, :-1], index[:, 1:]), (index[:-1], index[1:])):
            k = np.arange(a.size)
            rows.append(sparse.csr_matrix((np.r_[np.ones(a.size), -np.ones(a.size)] * 0.03, (np.r_[k, k], np.r_[a.ravel(), b.ravel()])), (a.size, n)))
        even = sparse.vstack(rows).tocsr()
        even = even.T @ even
        trust = np.ones(len(y))
        for _ in range(5):
            w = pull * trust
            self.height = spsolve((read.T @ sparse.diags(w) @ read + even).tocsc(), read.T @ (w * y)).reshape(self.down, self.across)
            off = np.abs(read @ self.height.ravel() - y)
            # What the roads say is held to; the lidar's readings give way where they are odd ones out.
            trust = np.where(pull > 1, 1, 1 / np.maximum(1, off / 0.15) ** 1.5)
        return off


def edges(agreed):
    """Where the ground meets the two carriageways: the places of their edges, the gutter there and whether a curb stands on it."""
    out = []
    for stations in agreed.roads.values():
        for k, side in enumerate(('left', 'right')):
            p = C.metres([s[side] for s in stations])
            for q, s in zip(p, stations):
                out.append((q[0], q[1], s['gutters_navd88'][k], not s['open'][k]))
    return np.array(out, float)


def approaches(agreed, inside):
    """The ground beside the bridges and their ramps, a metre out from the road or from under the deck, as bridges.py read it."""
    out = []
    for i, stations in agreed.decks.items():
        middle, left, right = (C.metres([s[k] for s in stations]) for k in ('at', 'left', 'right'))
        for k, edge in enumerate((left, right)):
            aside_ = edge - middle
            place = edge + aside_ / np.hypot(*aside_.T)[:, None]
            for p, s in zip(place, stations):
                beside = (s.get('beside_navd88') or [None, None])[k]
                if beside is not None and beside > 0.6 and inside(p) and not agreed.carriageways.buffer(0.5).contains(Point(p)):
                    out.append((p[0], p[1], beside, s['on'] == 'ground', i))
    return out


def level(land, agreed, cloud):
    """The ground: the lidar's, held to the edges of the roads that are drawn over it."""
    ground = Ground(land)
    decks = unary_union(list(agreed.bridges.values()))
    gx, gz = cloud.places()
    known = np.isfinite(cloud.bare)
    x, z, y = gx[known], gz[known], cloud.bare[known]
    # The roads have heights of their own, and the water's edge gives odd ones.
    off_road = agreed.carriageways.union(agreed.medians).union(decks).buffer(0.4)
    keep = contains_xy(land.buffer(-0.6), x, z) & ~contains_xy(off_road, x, z)
    x, z, y = x[keep], z[keep], y[keep]
    readings = [np.column_stack([x, z, y, np.full(len(x), 1 / 25)])]
    # The bank of the north bridge is filed as a bridge deck in the lidar: its grass is read from what lies between the roads.
    bank = Polygon([(-398, -1801.5), (-364, -1779.5), (-352, -1786), (-388, -1812)])
    a = B.load(-400, -1814, -350, -1776)
    low = contains_xy(bank.difference(decks.buffer(0.5)).intersection(land), a['x'], a['z']) & (a['y'] < 2.75) & (a['y'] > 1.2) & (a['c'] != 7)
    readings.append(np.column_stack([a['x'][low], a['z'][low], a['y'][low], np.full(low.sum(), 1 / 80)]))
    # The walk along that bank lies on it, and the ramp a good way over what is drawn of it, so that no ground shows through the road.
    walk = C.metres(agreed.under['line'])
    on = contains_xy(land, walk[:, 0], walk[:, 1])
    readings.append(np.column_stack([walk[on], np.array(agreed.under['navd88'])[on] - 0.12, np.full(on.sum(), 0.5)]))
    ramp = [s for s in agreed.decks['bridge-north-ramp-bayshore'] if s['on'] == 'deck']
    middle = C.metres([s['at'] for s in ramp])
    on = contains_xy(land, middle[:, 0], middle[:, 1])
    readings.append(np.column_stack([middle[on], np.array([s['height_navd88'] for s in ramp])[on] - 0.4, np.full(on.sum(), 0.5)]))
    kerbs = edges(agreed)
    readings.append(np.column_stack([kerbs[:, :2], kerbs[:, 2] + np.where(kerbs[:, 3] > 0, 0.15, 0.11), np.full(len(kerbs), 6.0)]))
    beside = approaches(agreed, lambda p: land.buffer(-0.3).contains(Point(p)))
    on_ground = np.array([(p[0], p[1], p[2], 0.5) for p in beside if p[3]])
    readings.append(on_ground)
    x, z, y, pull = np.vstack(readings).T
    ground.fit(x, z, y, pull)
    exact = ground.height.copy()
    # Heights are kept in whole decimetres. Beside the roads a cell goes up or down by one where that keeps the step at the curb.
    ground.height = np.round(ground.height, 1)
    settle(ground, exact, kerbs)
    # A cell counts as the land's if any of the land lies between it and its neighbors, so that a height can be read up to the very edge.
    cx, cz = np.meshgrid(ground.west + (np.arange(ground.across) + 0.5) * CELL, ground.north + (np.arange(ground.down) + 0.5) * CELL)
    ground.held = np.array([land.intersects(box(u - CELL, v - CELL, u + CELL, v + CELL)) for u, v in zip(cx.ravel(), cz.ravel())]).reshape(cx.shape)
    ground.cells = cx, cz
    ground.seen = known
    return ground, kerbs, beside


def settle(ground, exact, kerbs):
    """Turns cells beside the carriageways up or down a decimetre until the curbs are 5 to 25 cm high wherever they can be."""
    cells, part = ground.weights(kerbs[:, 0], kerbs[:, 1])
    flat, true = ground.height.ravel(), exact.ravel()
    low, high = kerbs[:, 2] + 0.06, kerbs[:, 2] + 0.24
    using = {}
    for k, four in enumerate(cells):
        for c in four:
            using.setdefault(int(c), []).append(k)

    def cost(c, rows):
        step = (flat[cells[rows]] * part[rows]).sum(axis=1)
        return (np.maximum(0, low[rows] - step) ** 2 + np.maximum(0, step - high[rows]) ** 2).sum() * 40 + (flat[c] - true[c]) ** 2 * 0.2

    for _ in range(12):
        moved = 0
        for c, rows in using.items():
            now, best, was = cost(c, rows), 0.0, flat[c]
            for by in (-0.1, 0.1):
                flat[c] = round(was + by, 1)
                then = cost(c, rows)
                if then < now - 1e-9:
                    now, best = then, by
            flat[c] = round(was + best, 1)
            moved += best != 0
        if not moved:
            break
    ground.height = flat.reshape(ground.height.shape)


# ---------------------------------------------------------------- the photograph


class Picture:
    """The photograph over the land at 16 cm to the pixel, with what stands up in the lidar marked."""

    px = 6.25

    def __init__(self, land, cloud, ground):
        self.x0, self.z0 = (math.floor(v / 4) * 4 for v in land.bounds[:2])
        x1, z1 = (math.ceil(v / 4) * 4 for v in land.bounds[2:])
        self.nx, self.nz = int((x1 - self.x0) * self.px), int((z1 - self.z0) * self.px)
        self.rgb = np.zeros((self.nz, self.nx, 3), np.uint8)
        for x in range(self.x0, x1, 100):
            for z in range(self.z0, z1, 100):
                to_x, to_z = min(x + 100, x1), min(z + 100, z1)
                part = B.photograph(x, z, to_x, to_z).astype(np.float32)
                part = (part[::2, ::2] + part[1::2, ::2] + part[::2, 1::2] + part[1::2, 1::2]) / 4
                j, i = int((z - self.z0) * self.px), int((x - self.x0) * self.px)
                self.rgb[j:j + part.shape[0], i:i + part.shape[1]] = part + 0.5
        gx, gz = self.x0 + (np.arange(self.nx) + 0.5) / self.px, self.z0 + (np.arange(self.nz) + 0.5) / self.px
        hx, hz = (np.arange(cloud.nx * 2) + 0.5) / 2 + cloud.x0, (np.arange(cloud.nz * 2) + 0.5) / 2 + cloud.z0
        mx, mz = np.meshgrid(hx, hz)
        over = cloud.top - ground.at(mx.ravel(), mz.ravel()).reshape(mx.shape)
        stands = np.nan_to_num(over, nan=0) > 0.8
        near = distance_transform_edt(~stands) <= 1.0      # half a metre round it
        i, j = np.clip(((gx - cloud.x0) * 2).astype(int), 0, stands.shape[1] - 1), np.clip(((gz - cloud.z0) * 2).astype(int), 0, stands.shape[0] - 1)
        self.stands = near[np.ix_(j, i)]
        self.roofed = (np.nan_to_num(over, nan=0) > 2.5)[np.ix_(j, i)]
        self.light = self.rgb.mean(axis=2)

    def mask(self, shapes):
        from PIL import Image, ImageDraw

        sheet = Image.new('1', (self.nx, self.nz))
        draw = ImageDraw.Draw(sheet)
        spot = lambda ring: [((x - self.x0) * self.px, (z - self.z0) * self.px) for x, z in ring.coords]  # noqa: E731
        for shape in shapes:
            for g in getattr(shape, 'geoms', [shape]):
                if g.geom_type == 'Polygon' and not g.is_empty:
                    draw.polygon(spot(g.exterior), fill=1)
                    for hole in g.interiors:
                        draw.polygon(spot(hole), fill=0)
        return np.array(sheet)

    def inside(self, shape):
        """The colors of the pixels in a shape, whether something stands on each, and whether that is a tree or a roof over it."""
        x0, z0, x1, z1 = shape.bounds
        i0, j0 = (max(0, int((v - w) * self.px)) for v, w in ((x0, self.x0), (z0, self.z0)))
        i1, j1 = int((x1 - self.x0) * self.px) + 1, int((z1 - self.z0) * self.px) + 1
        gx, gz = np.meshgrid(self.x0 + (np.arange(i0, min(i1, self.nx)) + 0.5) / self.px, self.z0 + (np.arange(j0, min(j1, self.nz)) + 0.5) / self.px)
        ok = contains_xy(shape, gx, gz)
        return self.rgb[j0:j1, i0:i1][ok].astype(float), self.stands[j0:j1, i0:i1][ok], self.roofed[j0:j1, i0:i1][ok]


# In the sun the oldest tar of these streets is brighter than this and everything in the shade is darker, by the mean of the three colors.
LIT = {'asphalt': 78, 'concrete': 120, 'brick': 78}


def paint(picture, shape, surface):
    """The middle color of a piece where it is lit and bare, and how much of it that is."""
    color, stands, _ = picture.inside(shape.buffer(-0.3))
    if not len(color):
        return None, 0.0
    r, g, b = color.T
    light = color.mean(axis=1)
    ok = ~stands & (light > LIT[surface]) & (light < 235)
    # Neither green nor a painted car is paving; brick is redder than it is green.
    ok &= (r > g * 1.04) & (r < b * 1.9) if surface == 'brick' else (np.maximum(r, g) < b * 1.24) & (b < r * 1.06) & (g < r * 1.05)
    if ok.sum() < 60 or ok.mean() < 0.03:
        return None, float(ok.mean())
    lit = color[ok]
    bright = lit.mean(axis=1)
    # Where little of it is in the sun, half of what passes is half shade under a crown: only the brighter half counts there.
    low = 0.2 if ok.sum() > 0.6 * (~stands).sum() else 0.5
    lit = lit[(bright > np.quantile(bright, low)) & (bright < np.quantile(bright, 0.95))]
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in np.median(lit, axis=0)), float(ok.mean())


def tones(ground, picture, paving, agreed, land):
    """The color of the open ground, a cell at a time: lit grass and earth only."""
    covered = [p.buffer(0.5) for p in paving] + [agreed.carriageways.buffer(0.5), agreed.walks.buffer(0.4), agreed.medians.buffer(0.3)] + [b.buffer(0.6) for b in agreed.bridges.values()] + [m.buffer(0.6) for m in agreed.massing.values()]
    free = picture.mask([land.buffer(-0.5)]) & ~picture.mask(covered) & ~picture.stands
    r, g, b = (picture.rgb[:, :, k].astype(np.float32) for k in range(3))
    shape, n = (ground.down, ground.across), ground.across * ground.down
    i = np.floor((picture.x0 + (np.arange(picture.nx) + 0.5) / picture.px - ground.west) / CELL).astype(int)
    j = np.floor((picture.z0 + (np.arange(picture.nz) + 0.5) / picture.px - ground.north) / CELL).astype(int)

    def read(open_):
        """The mean color of each cell over these pixels, and how far to trust it: nothing under one square metre."""
        cell = (j[:, None] * ground.across + i[None, :])[open_]
        many = np.bincount(cell, minlength=n).astype(float)
        total = np.stack([np.bincount(cell, v[open_], minlength=n) for v in (r, g, b)], axis=1)
        return (total / np.maximum(many, 1)[:, None]).reshape(*shape, 3), np.where(many >= 40, np.sqrt(many / (CELL * picture.px) ** 2), 0).reshape(shape)

    def spread(mean, trust, reach):
        weight = gaussian_filter(trust, reach, truncate=3)
        return np.stack([gaussian_filter(mean[:, :, k] * trust, reach, truncate=3) for k in range(3)], axis=2) / np.maximum(weight, 1e-9)[:, :, None], np.clip(weight / 0.12, 0, 1)[:, :, None]

    # Stone, tar, roofs and cars are gray or red; grass in the sun is greener than it is blue by a quarter and more.
    bare = picture.mask(BARE)
    mean, trust = read(free & ~bare & (picture.light > 78) & (picture.light < 190) & (g > b * 1.24) & (r < g * 1.05))
    # A cell of which enough was seen keeps its own color, lightly smoothed; one with none takes that of the ones round it, from as
    # near as there are any.
    soft, sure = 0, 0
    for reach in (0.7, 2, 5, 12, 40):
        near, full = spread(mean, trust, reach)
        soft, sure = soft + near * full * (1 - sure), sure + full * (1 - sure)
    soft = soft / np.maximum(sure, 1e-9)
    # On the bare lots everything counts that the sun is on, since pale sand is as gray as concrete; and their color stays on them.
    sand, seen = read(free & bare & (picture.light > 110))
    near, full = spread(sand, seen, 0.7)
    soft = near * full + soft * (1 - full)
    seen = (seen > 0) | (trust > 0)
    letters = np.clip(np.round(soft / 4), 0, 63).astype(int) + 48
    out = ''.join(''.join(map(chr, c)) if held else '...' for c, held in zip(letters.reshape(-1, 3), ground.held.ravel()))
    return out, int((seen & ground.held).sum()), soft


# ---------------------------------------------------------------- the paving


def whole(shape):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'Polygon' and not g.is_empty]


def tidy(shape):
    """Without what is thinner than a metre."""
    core = shape.buffer(-0.45, join_style='mitre')
    return core.buffer(0.47, join_style='mitre').intersection(shape) if not core.is_empty else core


def kerbside(agreed):
    """The walks at the kerb, from a little inside the road, which is cut off them later."""
    north, south = agreed.roads['bayshore-north'], agreed.roads['bayshore-south']
    ends = {k: C.metres([q[k] for q in north]) for k in ('at', 'left', 'right')}
    way = ends['right'] - ends['left']
    way /= np.hypot(*way.T)[:, None]
    s = np.array([q['s'] for q in north])

    def place(at, off):
        return np.column_stack([np.interp(at, s, ends['at'][:, k]) + np.interp(at, s, way[:, k]) * off for k in (0, 1)])

    rims = {'left': LineString(C.metres([q['right'] for q in south])), 'right': LineString(ends['right'])}
    for name, side, table in KERBSIDE:
        at = np.unique(np.r_[np.arange(table[0][0], table[-1][0], 4.0), table[-1][0]])
        outer = place(at, np.interp(at, *np.array(table).T))
        inner = []
        for p in outer:
            q = rims[side].interpolate(rims[side].project(Point(p)))
            far = math.hypot(q.x - p[0], q.y - p[1]) or 1
            inner.append((q.x + (q.x - p[0]) / far * 0.5, q.y + (q.y - p[1]) / far * 0.5))
        yield name, 'walk', 'concrete', [Polygon(np.vstack([outer, inner[::-1]])).buffer(0)], {}


def paving(land, agreed, gone, cloud, picture):
    built = unary_union([m for i, m in agreed.massing.items() if i not in gone])
    # The bay walk goes over the parking court, whose brick runs on under it from the road to the stalls.
    court = unary_union([unary_union(parts) for name, _, _, parts, _ in PAVED if name == 'the quay'])
    taken = unary_union([agreed.carriageways, agreed.medians, agreed.walks.difference(court), built] + agreed.platforms + list(agreed.bridges.values())).buffer(0)
    out = []
    for name, kind, surface, parts, more in PAVED + list(kerbside(agreed)):
        shape = unary_union(parts)
        if more.get('round'):
            shape = shape.buffer(more['round'], quad_segs=5).buffer(-more['round'], quad_segs=5)
        if more.get('less'):
            shape = shape.difference(unary_union(more['less']))
        shape = tidy(shape.simplify(0.2).intersection(land).difference(taken))
        kept = []
        for g in whole(shape):
            g = Polygon(g.exterior, [h for h in g.interiors if Polygon(h).area > 3]).simplify(0.04).difference(taken)
            g = max(whole(g), key=lambda q: q.area, default=None)
            if g is None or g.area < 12:
                continue
            kept.append(g)
            color, lit = paint(picture, g, surface)
            open_ = 1 - float(picture.inside(g)[2].mean())
            out.append({'name': name, 'kind': kind, 'surface': surface, 'shape': g, 'color': color, 'lit': lit, 'open': open_, 'hidden': bool(more.get('hidden')) or (open_ < 0.5 and not more.get('seen'))})
        taken = unary_union([taken] + kept)
    # A piece that is nowhere lit takes the color of the others of its kind.
    for surface in LIT:
        known = [(p['color'], p['shape'].area) for p in out if p['surface'] == surface and p['color']]
        rgb = np.array([[int(c[k:k + 2], 16) for k in (1, 3, 5)] for c, _ in known], float)
        usual = '#%02x%02x%02x' % tuple(int(v) for v in np.median(rgb, axis=0))
        for p in out:
            if p['surface'] == surface and not p['color']:
                p['color'], p['guessed'] = usual, True
    return out


def absent(agreed, cloud):
    """The outlines in which the lidar finds little but bare ground."""
    gx, gz = cloud.places()
    top = np.fmax.reduce([cloud.top[a::2, b::2] for a in (0, 1) for b in (0, 1)])
    out = {}
    for i, m in agreed.massing.items():
        ok = contains_xy(m.buffer(-0.7), gx, gz) & (cloud.share + np.isfinite(top) > 0)
        if ok.sum() < 12:
            continue
        low = np.nan_to_num(top[ok] - np.nanmedian(cloud.bare[ok]) if np.isfinite(cloud.bare[ok]).any() else np.full(ok.sum(), 99.0), nan=99) < 1.2
        bare = float((np.isfinite(cloud.bare[ok])).mean())
        if bare > GONE:
            out[i] = (round(bare, 2), round(float(low.mean()), 2))
    return out


def ledge(agreed):
    """The strip of concrete along the creek below the balustrade: the lidar's level ground from its foot to the water."""
    along, beyond, levels = [], [], []
    for name in CREEK:
        line = foot(agreed.rails[name])
        track = B.Track(line, smooth=0.5)
        a = B.returns(track, 7)
        ok = (a['d'] > 0.3) & (a['y'] > 0.7) & (a['y'] < 1.6) & (a['c'] != 7)
        s, d, y = (a[k][ok] for k in 'sdy')
        stops = np.linspace(0, track.stop, max(2, round(track.stop / 10) + 1))
        reach = []
        for t in stops:
            near = np.abs(s - t) < 4
            reach.append(np.quantile(d[near], 0.985) if near.sum() > 30 else np.nan)
        reach = np.array(reach)
        if np.isfinite(reach).mean() < 0.6:
            continue
        reach = np.where(np.isfinite(reach), reach, np.nanmedian(reach))
        along.append(track.at(stops))
        beyond.append(np.array([track.at(np.array([t]), r)[0] for t, r in zip(stops, reach)]))
        levels.append(np.full(len(stops), np.median(y)))
    if not along:
        return []
    inner, outer = np.vstack(along), np.vstack(beyond)
    # It runs on past either end, in under the bank of the park and under the quay: what lies on the land is cut off it.
    for p in (inner, outer):
        p[0] += (p[0] - p[1]) / np.hypot(*(p[0] - p[1])) * 2.5
        p[-1] += (p[-1] - p[-2]) / np.hypot(*(p[-1] - p[-2])) * 2.5
    # A quadrilateral between every two stops, over the breaks of the balustrade too: the photograph shows one strip.
    ring = unary_union([Polygon([inner[i], inner[i + 1], outer[i + 1], outer[i]]).buffer(0.02) for i in range(len(inner) - 1)]).buffer(-0.02)
    return [(g.simplify(0.05), float(np.median(np.concatenate(levels)))) for g in whole(ring)]


# ---------------------------------------------------------------- the file

NOTE = (
    'Present day only. Positions are WGS84 [longitude, latitude] and heights NAVD88. A ring closes by itself: its first point is not said again at its end. `region` is the land behind Bayshore Boulevard that is drawn from the lidar: its shore runs along the outer foot of the balustrade, and along the wall or the bank where there is none; '
    'its inland edge is only where the plain land begins and stands for nothing on the ground. `mainland` is the shore `replaces` of data/port/port.json without that land and without the tongue its chart draws over the water under the north bridge. '
    '`ground` is a grid of cells `size` metres wide, east and then south from the north-west corner: the height at the middle of each in whole decimetres, to be read between them in straight lines, and the color of the open ground in three characters, each a channel in 64 steps from "0". '
    'The cells next to the edge are filled as well, so that both can be read up to it. The heights are fitted to the bare ground of the lidar and to the edges of the roads of bridges-2026.json, and run smoothly on under houses and roads; the lidar that was filed ends about 230 m from the boulevard, and the few cells beyond it (%s) carry on from the last ones. '
    'A piece of `paved` is drawn at the level of the ground and overlaps no other, nor a road, a walk or a building of bridges-2026.json. It is measured where it lies open to the sky, and interpreted where trees or roofs hide most of it: then its line and width are the map\'s and what the echo of the lidar shows through the leaves. '
    'Colors are the photograph\'s, in the sun. `cleared` are buildings of the older outlines that are no longer there. `ledge` is the strip of concrete by the water below the balustrade, outside the region.'
)


def sources():
    said = {k: v for k, v in B.sources().items() if k in (LIDAR, AERIAL, 'osm')}
    said[LIDAR] = {**said[LIDAR], 'fetched': '2026-12-23', 'method': 'The bare ground: the median of the ground returns in every square metre, and a surface of 5 m cells fitted to those by least squares, odd ones out counting for little. The water\'s edge is where they end. What is paved shows in the strength of the echo, in which tar is dark and grass nearly white.'}
    said[AERIAL] = {**said[AERIAL], 'fetched': '2026-12-24', 'method': 'The outlines of what is paved were read by eye at 10 cm to the pixel and the colors are the medians of the lit pixels.'}
    said['osm'] = {**said['osm'], 'method': 'Which streets there are, and the line of the ones under trees.'}
    chart = json.loads((ROOT / 'data/port/port.json').read_text())['sources'][0]
    said['noaa-chart'] = {'title': chart['title'], 'url': chart['url'], 'fetched': chart['acquired'], 'rights': 'U.S. Government work, public domain.', 'method': 'The land beyond the part that is measured here, as data/port/port.json has it.'}
    return said


def write(path, data):
    """One record a line, and the grid a row of the ground a line."""
    def row(v):
        return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

    out = []
    for name, value in data.items():
        if name == 'ground':
            n = value['across']
            rows = ',\n'.join('   ' + ','.join('null' if h is None else str(h) for h in value['navd88'][k:k + n]) for k in range(0, len(value['navd88']), n))
            inner = [f'  {json.dumps(k)}: {row(v)}' for k, v in value.items() if k not in ('navd88', 'tones')]
            value = '{\n' + ',\n'.join(inner + ['  "navd88": [\n' + rows + '\n  ]', f'  "tones": {row(value["tones"])}']) + '\n }'
        elif isinstance(value, list):
            value = '[\n' + ',\n'.join('  ' + row(r) for r in value) + '\n ]' if value else '[]'
        else:
            value = json.dumps(value, indent=1, ensure_ascii=False).replace('\n', '\n ')
        out.append(f' {json.dumps(name)}: {value}')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('{\n' + ',\n'.join(out) + '\n}\n')
    print(path, f'{path.stat().st_size / 1000:.0f} KB')


def ring_of(ring):
    p = np.array(ring.coords)[:-1]
    return C.lonlat(p)


def build():
    agreed = Agreed()
    land, sea = region(agreed)
    far = mainland(land, sea)
    x0, z0, x1, z1 = land.bounds
    cloud = Cloud(math.floor(x0 / 10) * 10 - 10, math.floor(z0 / 10) * 10 - 10, math.ceil(x1 / 10) * 10 + 10, math.ceil(z1 / 10) * 10 + 10)
    ground, kerbs, beside = level(land, agreed, cloud)
    picture = Picture(land, cloud, ground)
    gone = absent(agreed, cloud)
    pieces = paving(land, agreed, gone, cloud, picture)
    letters, read, soft = tones(ground, picture, [p['shape'] for p in pieces], agreed, land)
    # How much of the ground lies beyond the lidar.
    gx, gz = ground.cells
    sums = np.isfinite(cloud.top).reshape(cloud.nz, 2, cloud.nx, 2).any(axis=(1, 3))
    known = distance_transform_edt(~sums)
    at = known[np.clip(((gz - cloud.z0) / FINE).astype(int), 0, cloud.nz - 1), np.clip(((gx - cloud.x0) / FINE).astype(int), 0, cloud.nx - 1)]
    middle = contains_xy(land, gx, gz)
    beyond = middle & (at > 6) & (gx < -400)
    data = {
        'period': 'present', 'built': time.strftime('%Y-%m-%d'), 'note': NOTE % f'{int(beyond.sum())} of {int(middle.sum())}', 'sources': sources(), 'counts': {}, 'replaces': SHORE_OF,
        'region': [ring_of(orient(land).exterior)], 'mainland': [C.lonlat(r) for r in far],
        'ground': {**dict(zip(('west', 'north'), C.lonlat([(ground.west, ground.north)])[0])), 'size': int(CELL), 'across': ground.across, 'down': ground.down,
                   'navd88': [int(round(h * 10)) if held else None for h, held in zip(ground.height.ravel(), ground.held.ravel())], 'tones': letters},
        'paved': [], 'cleared': [], 'ledge': [],
        'paint': [B.told({'what': what, 'width': wide, 'line': C.lonlat(line)}, AERIAL, 'measured') for what, wide, lines_ in PAINT for line in lines_],
        'crossings': [B.told({'what': what, 'width': wide, 'line': C.lonlat(line)}, AERIAL, 'measured') for what, wide, line in ACROSS],
    }
    for n, p in enumerate(pieces):
        g = orient(p['shape'])
        record = {'id': f'paved-{n + 1}', 'what': p['name'], 'kind': p['kind'], 'surface': p['surface'], 'color': p['color'], 'ring': ring_of(g.exterior)}
        if g.interiors:
            holes = [ring_of(h) for h in g.interiors if Polygon(h).area > 0.5]
            if holes:
                record['holes'] = holes
        data['paved'].append(B.told(record, LIDAR if p['hidden'] else AERIAL, 'interpreted' if p['hidden'] else 'measured'))
    for i, (bare, low) in gone.items():
        data['cleared'].append(B.told({'id': i, 'bare': bare}, LIDAR, 'measured'))
    for ring, y in ledge(agreed):
        for g in whole(ring.difference(land)):
            if g.area > 5:
                data['ledge'].append(B.told({'ring': ring_of(g.exterior), 'navd88': B.r2(y)}, LIDAR, 'measured'))
    a = B.load(-122, -2172, -104, -2152)
    on = contains_xy(Polygon(STAIR).buffer(-0.5), a['x'], a['z']) & (a['y'] < 2)
    for g in whole(Polygon(STAIR).difference(land)):
        if g.area > 5:
            data['ledge'].append(B.told({'ring': ring_of(g.exterior), 'navd88': B.r2(np.median(a['y'][on]))}, LIDAR, 'measured'))
    kinds = {}
    for p in data['paved']:
        for k in (p['confidence'], p['surface']):
            kinds[k] = kinds.get(k, 0) + 1
    data['counts'] = {'paved': len(data['paved']), **kinds, 'cells': int(ground.held.sum()), 'cells with a color of their own': read}
    return data, dict(agreed=agreed, land=land, far=far, cloud=cloud, ground=ground, kerbs=kerbs, beside=beside, picture=picture, gone=gone, pieces=pieces, soft=soft, beyond=beyond)


# ---------------------------------------------------------------- looking at it


def steps(found):
    """How high the ground stands over the gutter at the edges of the carriageways, and how far it is from the heights beside the bridges."""
    ground, kerbs = found['ground'], found['kerbs']
    over = ground.at(kerbs[:, 0], kerbs[:, 1]) - kerbs[:, 2]
    curb = kerbs[:, 3] > 0
    beside = found['beside']
    off = ground.at([p[0] for p in beside], [p[1] for p in beside]) - np.array([p[2] for p in beside])
    return over, curb, off


def plan(found, name, x0, z0, x1, z1, px, what='all', grid=10):
    from PIL import Image, ImageDraw

    image = Image.fromarray(B.photograph(x0, z0, x1, z1)).resize((int((x1 - x0) * px), int((z1 - z0) * px)), Image.LANCZOS)
    image = Image.fromarray(np.clip(255 * (np.asarray(image) / 255.0) ** 0.6, 0, 255).astype(np.uint8))
    top = Image.new('RGBA', image.size)
    draw = ImageDraw.Draw(top)
    at = lambda ring: [((x - x0) * px, (z - z0) * px) for x, z in (ring.coords if hasattr(ring, 'coords') else ring)]  # noqa: E731
    fills = {'asphalt': (40, 90, 255), 'concrete': (255, 235, 60), 'brick': (255, 60, 40)}
    if what != 'shore':
        for p in found['pieces']:
            g, c = p['shape'], fills[p['surface']]
            if g.bounds[2] < x0 or g.bounds[0] > x1 or g.bounds[3] < z0 or g.bounds[1] > z1:
                continue
            draw.polygon(at(g.exterior), fill=(*c, 38))
            for ring in (g.exterior, *g.interiors):
                draw.line(at(ring) + at(ring)[:1], fill=(*c, 255) if not p['hidden'] else (*c, 170), width=2)
        for m in found['agreed'].massing.values():
            for g in whole(m):
                draw.line(at(g.exterior), fill=(255, 255, 255, 200), width=1)
    for r in (found['land'].exterior, *(LineString(np.vstack([r, r[:1]])) for r in found['far'])):
        draw.line(at(r), fill=(0, 255, 120, 255) if r is found['land'].exterior else (255, 0, 255, 255), width=2)
    for x in range(math.ceil(x0 / grid) * grid, int(x1) + 1, grid):
        draw.line([((x - x0) * px, 0), ((x - x0) * px, image.size[1])], fill=(255, 255, 255, 40))
        draw.text(((x - x0) * px + 2, 1), str(x), fill=(255, 255, 0, 255))
    for z in range(math.ceil(z0 / grid) * grid, int(z1) + 1, grid):
        draw.line([(0, (z - z0) * px), (image.size[0], (z - z0) * px)], fill=(255, 255, 255, 40))
        draw.text((2, (z - z0) * px + 1), str(z), fill=(255, 255, 0, 255))
    image.paste(top, (0, 0), top)
    CHECK.mkdir(parents=True, exist_ok=True)
    image.save(CHECK / f'landing-{name}.png')


def pictures(data, found):
    """Plans of the whole and of its parts over the photograph, a map of the heights and one of the colors."""
    from matplotlib import use

    use('Agg')
    import matplotlib.pyplot as plt

    ground, land = found['ground'], found['land']
    plan(found, 'whole', -1050, -2300, -90, -1400, 2, grid=50)
    for name, spot in {'shore-1': (-920, -1560, -820, -1400), 'shore-2': (-470, -1870, -330, -1750), 'shore-3': (-220, -2090, -130, -2000), 'shore-4': (-190, -2300, -90, -2140)}.items():
        plan(found, name, *spot, 10, 'shore')
    for n, (x, z) in enumerate([(-1045, -1530), (-1045, -1690), (-900, -1720), (-900, -1870), (-760, -1870), (-620, -1870), (-620, -2000), (-490, -2000), (-490, -2130), (-400, -2250), (-270, -2130), (-270, -2290), (-430, -1900)]):
        plan(found, f'paved-{n + 1}', x, z, x + 145, z + 135, 9)
    fig, axes = plt.subplots(1, 2, figsize=(24, 11))
    held = np.where(ground.held, ground.height, np.nan)
    span = (ground.west, ground.west + ground.across * CELL, ground.north + ground.down * CELL, ground.north)
    first = axes[0].imshow(held, extent=span, cmap='terrain', vmin=0, vmax=6)
    plt.colorbar(first, ax=axes[0])
    axes[0].contour(ground.cells[0], ground.cells[1], held, levels=np.arange(0.5, 6, 0.5), colors='k', linewidths=0.5)
    axes[1].imshow(np.clip(np.where(ground.held[:, :, None], found['soft'], 0) * 1.4, 0, 255).astype(np.uint8), extent=span)
    for ax in axes:
        for s in found['agreed'].roads.values():
            for side in ('left', 'right'):
                ax.plot(*C.metres([q[side] for q in s]).T, 'r-', lw=0.6)
        for i, m in found['agreed'].massing.items():
            for g in whole(m):
                ax.plot(*np.array(g.exterior.coords).T, '-', color='white' if i not in found['gone'] else 'magenta', lw=0.6)
        ax.plot(*np.array(land.exterior.coords).T, 'k-', lw=0.8)
    plt.tight_layout()
    plt.savefig(CHECK / 'landing-ground.png', dpi=75)
    # The pieces in their own colors on the color of the ground, as the map will have them.
    fig, ax = plt.subplots(figsize=(22, 20))
    ax.imshow(np.clip(np.where(ground.held[:, :, None], found['soft'], 0), 0, 255).astype(np.uint8), extent=span, interpolation='bilinear')
    from matplotlib.patches import PathPatch
    from matplotlib.path import Path as Outline

    for p in found['pieces']:
        g = p['shape']
        rings = [np.array(r.coords) for r in (g.exterior, *g.interiors)]
        codes = np.concatenate([[Outline.MOVETO] + [Outline.LINETO] * (len(r) - 2) + [Outline.CLOSEPOLY] for r in rings])
        ax.add_patch(PathPatch(Outline(np.vstack(rings), codes), fc=p['color'], ec='none'))
    ax.set_xlim(span[:2])
    ax.set_ylim(span[2:])
    plt.tight_layout()
    plt.savefig(CHECK / 'landing-colors.png', dpi=70)


def report(data, found):
    over, curb, off = steps(found)
    print('counts', data['counts'])
    print(f'ground over the gutter: {np.mean((over >= 0.05) & (over <= 0.25)):.1%} of {len(over)} places between 5 and 25 cm, from {over.min():.2f} to {over.max():.2f} m')
    for x, z, o, c in zip(found['kerbs'][:, 0], found['kerbs'][:, 1], over, curb):
        if not 0.045 <= o <= 0.255:
            print(f'   {o:.2f} m at ({x:.0f}, {z:.0f}){"" if c else ", no curb"}')
    print(f'beside the bridges: middle {np.median(off):.2f}, ninety in a hundred within {np.quantile(np.abs(off), 0.9):.2f} m')
    pieces = found['pieces']
    everything = unary_union([p['shape'] for p in pieces])
    print(f'overlap of the pieces {sum(p["shape"].area for p in pieces) - everything.area:.3f} m2')
    far = Polygon(found['far'][0])
    print(f'far land and region: overlap {far.intersection(found["land"]).area:.4f} m2, edge shared {far.buffer(0.03).intersection(found["land"].exterior).length:.0f} m')
    for i, m in found['agreed'].massing.items():
        if not found['land'].covers(m):
            print('   outside the region:', i, round(m.difference(found['land']).area, 1), 'm2')
    trees = found['agreed'].trees
    print('trees outside the region:', int((~contains_xy(found['land'], trees[:, 0], trees[:, 1])).sum()), 'of', len(trees))
    print('gone', found['gone'], 'cells beyond the lidar', int(found['beyond'].sum()))
    for n, p in enumerate(pieces):
        print(f'{n + 1:3d} {p["surface"]:8s} {p["color"]} {"guess" if p.get("guessed") else "     "} {p["shape"].area:7.0f} m2 open {p["open"]:.2f} lit {p["lit"]:.2f} {"hidden" if p["hidden"] else ""} {p["name"]}')


def fetch():
    """The squares of the photograph behind the boulevard that aerial.py and bridges.py leave out."""
    from concurrent.futures import ThreadPoolExecutor

    shared, A.AERIAL = A.AERIAL, B.WORK / 'aerial'
    with ThreadPoolExecutor(6) as pool:
        for bx, bz in [(-11, -15), (-11, -16), (-11, -17), (-11, -18), (-10, -19), (-9, -20), (-8, -20), (-7, -21), (-6, -21), (-5, -22), (-4, -23), (-4, -24), (-3, -24), (-2, -24)]:
            A.square('2023', bx, bz, pool)
    A.AERIAL = shared


if __name__ == '__main__':
    said = sys.argv[1:]
    if said[:1] == ['fetch']:
        fetch()
    else:
        look = said[:1] == ['check']
        made, found_ = build()
        write(Path(said[look]) if len(said) > look else OUT, made)
        report(made, found_)
        if look:
            pictures(made, found_)
