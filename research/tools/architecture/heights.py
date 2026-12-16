# Work script copied from the architecture batch (2026-12-16). Runs in the work venv
# /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). Inputs and outputs live in that work dir,
# not in Git. Keys are read from the environment by name only.
import json, sys, numpy as np
from shapely.geometry import shape, Point
from shapely import ops, prepared, contains_xy
from pyproj import Transformer
W = '/workspace/davis-islands/work/architecture/'
pts_file, label, crs_in, zscale = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4])
P = np.load(pts_file)
x, y = Transformer.from_crs(crs_in, 26917, always_xy=True).transform(P[:,0], P[:,1]) if crs_in != 26917 else (P[:,0], P[:,1])
z = P[:,2]*zscale; c = P[:,3].astype(int)
T = Transformer.from_crs(4326, 26917, always_xy=True).transform
G = json.load(open(W + 'geom_out.json'))
gmask = c == 2
excl = np.isin(c, [2, 7 if label=='2025' else -1, 9, 12, 18])  # 2025 uses ASPRS 7 = low noise
if label == '2007': excl = np.isin(c, [2, 9, 12])
if label == '2025': excl = c != 6  # 2025 delivery has an ASPRS building class (6); roof statistics use it only
allfp = ops.unary_union([ops.transform(T, shape(o['geom_fp'])) for o in G])
res = []
for o in G:
    g = ops.transform(T, shape(o['geom_fp']))
    bx = g.buffer(25).bounds
    sel = (x > bx[0]) & (x < bx[2]) & (y > bx[1]) & (y < bx[3])
    xs, ys, zs, cs, ex = x[sel], y[sel], z[sel], c[sel], excl[sel]
    ring = g.buffer(20).difference(allfp.buffer(2))
    gin = (cs == 2) & contains_xy(ring, xs, ys)
    ground = float(np.median(zs[gin])) if gin.sum() > 20 else None
    inner = g.buffer(-0.75)
    edge = inner.difference(g.buffer(-2.25))
    core = g.buffer(-2.25)
    roof_m = (~ex) & contains_xy(inner, xs, ys)
    edge_m = (~ex) & contains_xy(edge, xs, ys)
    core_m = (~ex) & contains_xy(core, xs, ys) if not core.is_empty else np.zeros_like(roof_m)
    n = int(roof_m.sum()); dens = n / max(inner.area, 1)
    r = dict(building_id=o['building_id'], site=o['site'], lidar=label, ground_navd88_m=None if ground is None else round(ground, 2), ground_points=int(gin.sum()), roof_points=n, roof_pts_per_m2=round(dens, 2))
    if ground is not None and n >= 30:
        hz = zs[roof_m] - ground
        he = zs[edge_m] - ground if edge_m.sum() >= 10 else hz
        hc = zs[core_m] - ground if core_m.sum() >= 10 else hz
        r.update(eave_or_parapet_p50_m=round(float(np.median(he)), 2), roof_p10_m=round(float(np.percentile(hz, 10)), 2), roof_p50_m=round(float(np.median(hz)), 2),
                 roof_p90_m=round(float(np.percentile(hz, 90)), 2), ridge_or_max_p98_m=round(float(np.percentile(hz, 98)), 2), core_p50_m=round(float(np.median(hc)), 2))
        spread = r['roof_p90_m'] - r['roof_p10_m']
        # plane fit on core points for slope
        A = np.c_[xs[roof_m], ys[roof_m], np.ones(n)]
        coef, *_ = np.linalg.lstsq(A, hz, rcond=None); resid = hz - A @ coef
        slope = float(np.degrees(np.arctan(np.hypot(coef[0], coef[1]))))
        r.update(p90_minus_p10_m=round(spread, 2), single_plane_slope_deg=round(slope, 1), plane_resid_iqr_m=round(float(np.subtract(*np.percentile(resid, [75, 25]))), 2))
        if spread < 1.0: shapeguess = 'flat or low-slope, single level'
        elif spread < 2.5 and r['plane_resid_iqr_m'] < 0.8: shapeguess = 'low-slope or single plane with modest height range'
        else: shapeguess = 'multi-level or pitched elements (height range over 2.5 m or poor single-plane fit)'
        r['roof_form_interpretation'] = shapeguess
        r['storey_estimate'] = '1' if r['roof_p50_m'] < 5.5 else ('2' if r['roof_p50_m'] < 9 else '3 or more')
    # outline agreement: share of non-ground returns more than 2 m above ground inside vs in a 1-3 m outer ring
    if ground is not None:
        ins = (~ex) & contains_xy(inner, xs, ys)
        ring2 = g.buffer(3).difference(g.buffer(1))
        okc = ~np.isin(cs, [7, 9, 12, 18])
        outm = okc & contains_xy(ring2, xs, ys)
        allin = okc & contains_xy(inner, xs, ys)
        r['inside_elevated_share'] = round(float(((zs[allin] - ground) > 2).mean()), 2) if allin.sum() else None
        r['ring_elevated_share'] = round(float(((zs[outm] - ground) > 2).mean()), 2) if outm.sum() else None
    res.append(r)
json.dump(res, open(W + 'heights_%s.json' % label, 'w'), indent=1)
for r in res: print(r)
