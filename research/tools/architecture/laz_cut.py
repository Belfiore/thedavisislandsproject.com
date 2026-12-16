# Work script copied from the architecture batch (2026-12-16). Runs in the work venv
# /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). Inputs and outputs live in that work dir,
# not in Git. Keys are read from the environment by name only.
import laspy, numpy as np, sys
from pyproj import CRS, Transformer
fns = sys.argv[1:-1]; out = sys.argv[-1]
parts = []; crs = None
for fn in fns:
    with laspy.open(fn) as f:
        h = f.header
        crs = h.parse_crs()
        print(fn, h.point_count, h.point_format.id, crs.name if crs else None, [a.name for a in crs.axis_info] if crs else None)
        t = Transformer.from_crs(4326, crs.to_2d() if crs else 26917, always_xy=True)
        x0, y0 = t.transform(-82.4560, 27.9240); x1, y1 = t.transform(-82.4505, 27.9285)
        print('bbox', x0, y0, x1, y1, 'hdr', h.mins, h.maxs)
        for ch in f.chunk_iterator(5_000_000):
            X = np.asarray(ch.x); Y = np.asarray(ch.y)
            m = (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)
            if m.any():
                parts.append(np.c_[X[m], Y[m], np.asarray(ch.z)[m], np.asarray(ch.classification)[m], np.asarray(ch.return_number)[m], np.asarray(ch.number_of_returns)[m]])
P = np.vstack(parts); np.save(out, P)
print('points', len(P), np.unique(P[:, 3], return_counts=True))
print('crs', crs.to_epsg() if crs else None, crs.to_wkt()[:300] if crs else None)
