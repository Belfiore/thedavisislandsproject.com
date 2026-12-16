# Work script copied from the architecture batch (2026-12-16). Runs in the work venv
# /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). Inputs and outputs live in that work dir,
# not in Git. Keys are read from the environment by name only.
import json, os, math, urllib.request, urllib.parse, time
from shapely.geometry import shape, Point, LineString
from shapely import ops
from pyproj import Transformer, Geod
W = '/workspace/davis-islands/work/architecture/'
T = Transformer.from_crs(4326, 26917, always_xy=True).transform
TI = Transformer.from_crs(26917, 4326, always_xy=True).transform
geod = Geod(ellps='WGS84')
K = os.environ['GOOGLE_STREETVIEW_KEY']
davis = ops.transform(T, shape(json.load(open(W + 'davis_centerline.json'))))
G = json.load(open(W + 'geom_out.json'))
cache = {}
def meta(lon, lat, radius):
    k = (round(lon, 6), round(lat, 6), radius)
    if k in cache: return cache[k]
    q = urllib.parse.urlencode({'location': '%f,%f' % (lat, lon), 'radius': radius, 'source': 'outdoor', 'key': K})
    for i in range(3):
        try:
            d = json.loads(urllib.request.urlopen('https://maps.googleapis.com/maps/api/streetview/metadata?' + q, timeout=30).read()); break
        except Exception as e: d = {'status': 'ERROR'}; time.sleep(2)
    d.pop('copyright', None) if False else None
    cache[k] = d; return d
rows = []
for o in G:
    g = ops.transform(T, shape(o['geom_fp'])); cen = g.centroid
    s = davis.project(cen); sp = davis.interpolate(s)
    # unit vector from street to building
    vx, vy = cen.x - sp.x, cen.y - sp.y; L = math.hypot(vx, vy); ux, uy = vx / L, vy / L
    a = davis.interpolate(max(s - 1, 0)); b = davis.interpolate(s + 1); tx, ty = b.x - a.x, b.y - a.y; tl = math.hypot(tx, ty); tx, ty = tx / tl, ty / tl
    far = max(Point(c).distance(davis) for c in g.exterior.coords)
    qs = {
      'front_near': (sp.x + ux * 8, sp.y + uy * 8, 15),
      'front_across': (sp.x - ux * 8, sp.y - uy * 8, 15),
      'oblique_before': (sp.x + ux * 8 - tx * 25, sp.y + uy * 8 - ty * 25, 15),
      'oblique_after': (sp.x + ux * 8 + tx * 25, sp.y + uy * 8 + ty * 25, 15),
      'rear': (sp.x + ux * (far + 10), sp.y + uy * (far + 10), 25),
    }
    for angle, (qx, qy, rad) in qs.items():
        lon, lat = TI(qx, qy)
        d = meta(lon, lat, rad)
        r = dict(building_id=o['building_id'], site=o['site'], angle=angle, query_lon=round(lon, 6), query_lat=round(lat, 6), radius_m=rad, status=d.get('status'))
        if d.get('status') == 'OK':
            plon, plat = d['location']['lng'], d['location']['lat']
            clon, clat = TI(cen.x, cen.y)
            az, _, dist = geod.inv(plon, plat, clon, clat)
            _, _, qd = geod.inv(lon, lat, plon, plat)
            r.update(pano_id=d['pano_id'], capture_date=d.get('date'), cam_lon=round(plon, 7), cam_lat=round(plat, 7), heading_to_building_deg=round(az % 360, 1), distance_to_centroid_m=round(dist, 1), snap_distance_m=round(qd, 1))
        rows.append(r)
json.dump(rows, open(W + 'sv_meta.json', 'w'), indent=1)
import collections
print(collections.Counter(r['status'] for r in rows), len(cache))
print(collections.Counter(r.get('capture_date') for r in rows))
for r in rows:
    if r['angle'] == 'rear': print(r['site'], r.get('pano_id'), r.get('capture_date'), r.get('snap_distance_m'), r.get('distance_to_centroid_m'))
