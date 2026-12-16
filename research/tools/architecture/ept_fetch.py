# Work script copied from the architecture batch (2026-12-16). Runs in the work venv
# /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). Inputs and outputs live in that work dir,
# not in Git. Keys are read from the environment by name only.
import json, sys, io, urllib.request, numpy as np, laspy
from pyproj import Transformer
from concurrent.futures import ThreadPoolExecutor
proj = sys.argv[1]; out = sys.argv[2]
B = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/' + proj + '/'
def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(u, timeout=120).read()
        except Exception as e: err = e
    raise err
ept = json.loads(get(B + 'ept.json'))
print(json.dumps(ept.get('srs'))[:300], ept['points'])
t = Transformer.from_crs(4326, 3857, always_xy=True)
x0, y0 = t.transform(-82.4560, 27.9240); x1, y1 = t.transform(-82.4505, 27.9285)
b = ept['bounds']
def nb(d, x, y, z):
    s = (b[3] - b[0]) / 2**d
    return b[0] + x*s, b[1] + y*s, b[0] + (x+1)*s, b[1] + (y+1)*s
def hits(k):
    d, x, y, z = map(int, k.split('-'))
    a, c, e, f = nb(d, x, y, z)
    return not (e < x0 or a > x1 or f < y0 or c > y1)
nodes = []
def walk(key):
    h = json.loads(get(B + 'ept-hierarchy/' + key + '.json'))
    for k, v in h.items():
        if not hits(k): continue
        if v == -1:
            if k != key: walk(k)
        elif v > 0: nodes.append(k)
walk('0-0-0-0')
nodes = sorted(set(nodes))
print('nodes', len(nodes))
def rd(k):
    las = laspy.read(io.BytesIO(get(B + 'ept-data/' + k + '.laz')))
    X = np.asarray(las.x); Y = np.asarray(las.y); m = (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)
    return np.c_[X[m], Y[m], np.asarray(las.z)[m], np.asarray(las.classification)[m], np.asarray(las.return_number)[m], np.asarray(las.number_of_returns)[m]]
with ThreadPoolExecutor(8) as ex: parts = list(ex.map(rd, nodes))
P = np.vstack([p for p in parts if len(p)])
np.save(out, P)
print('points', len(P), 'classes', np.unique(P[:,3], return_counts=True))
