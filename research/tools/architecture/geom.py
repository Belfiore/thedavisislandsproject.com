# Work script copied from the architecture batch (2026-12-16). Runs in the work venv
# /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). Inputs and outputs live in that work dir,
# not in Git. Keys are read from the environment by name only.
import json, numpy as np, math, datetime
from shapely.geometry import shape, Polygon, LineString, Point, mapping
from shapely import ops
from pyproj import Transformer
W = '/workspace/davis-islands/work/architecture/'
T = Transformer.from_crs(4326, 26917, always_xy=True).transform
TI = Transformer.from_crs(26917, 4326, always_xy=True).transform
T3857 = Transformer.from_crs(3857, 26917, always_xy=True).transform
P = json.load(open(W + 'village_parcels_geom.json'))
F = json.load(open(W + 'city_fp.geojson'))['features']
R = json.load(open(W + 'roads.geojson'))['features']
BLD = {'1961260000':'bld-0005','1962020000':'bld-0018','1961340000':'bld-0019','1962030000':'bld-0020','1961330000':'bld-0021','1962040000':'bld-0022','1961320000':'bld-0023','1962050000':'bld-0024','1961310000':'bld-0025','1962060000':'bld-0026','1961300000':'bld-0027','1961290000':'bld-0028','1961280000':'bld-0029','1961530000':'bld-0030','1961520000':'bld-0031','1961890000':'bld-0032','1961920000':'bld-0033','1961460000':'bld-0034'}
streets = {}
for f in R:
    n = f['properties']['FULLNAME']
    g = ops.transform(T, shape(f['geometry']))
    streets.setdefault(n, []).append(g)
davis = ops.linemerge(ops.unary_union(streets['E Davis Blvd']))
print('streets', sorted(streets))
fps = [(f, ops.transform(T, shape(f['geometry']))) for f in F]
out = []
for p in P:
    pg = ops.transform(T, Polygon(p['geometry']['rings'][0]))
    f, g = max(((f, g) for f, g in fps), key=lambda t: t[1].intersection(pg).area)
    # facade edges: footprint edges roughly parallel to E Davis and within 6 m of the nearest edge distance
    coords = list(g.exterior.coords)
    edges = []
    dmin = g.distance(davis)
    for a, b in zip(coords[:-1], coords[1:]):
        e = LineString([a, b])
        if e.length < 0.3: continue
        mid = e.interpolate(0.5, normalized=True)
        d = mid.distance(davis)
        s = davis.project(mid); q1 = davis.interpolate(max(s-2,0)); q2 = davis.interpolate(s+2)
        sang = math.atan2(q2.y-q1.y, q2.x-q1.x); eang = math.atan2(b[1]-a[1], b[0]-a[0])
        par = abs(math.sin(eang - sang)) < 0.26
        edges.append((e, d, par))
    front = [e for e, d, par in edges if par and d <= dmin + 4.0]
    front_len = sum(e.length for e in front)
    proj = [davis.project(Point(c)) for c in coords]
    span = max(proj) - min(proj)
    mrr = g.minimum_rotated_rectangle
    mc = list(mrr.exterior.coords); l1 = LineString(mc[0:2]).length; l2 = LineString(mc[1:3]).length
    cen = g.centroid; s = davis.project(cen); sp = davis.interpolate(s)
    # depth measured perpendicular to street
    perp = [Point(c).distance(davis) for c in coords]
    out.append(dict(folio=p['folio'], building_id=BLD[p['folio']], site=p['site'], fp_objectid=f['properties']['OBJECTID'],
        fp_lastupdate=datetime.datetime.fromtimestamp(f['properties']['LASTUPDATE']/1000, datetime.UTC).date().isoformat() if f['properties']['LASTUPDATE'] else None,
        fp_year_built=f['properties']['YEAR_BUILT'], fp_gross_area_ft2=f['properties']['GROSS_AREA'], fp_featurecode=f['properties']['FEATURECODE'],
        parcel_area_m2=round(pg.area,1), fp_area_m2=round(g.area,1), fp_area_ft2=round(g.area*10.7639), fp_perimeter_m=round(g.length,1),
        mrr_long_m=round(max(l1,l2),1), mrr_short_m=round(min(l1,l2),1),
        street_span_m=round(span,1), depth_from_street_m=round(max(perp)-min(perp),1), setback_m=round(dmin,1),
        facade_edge_len_m=round(front_len,1), n_vertices=len(coords)-1,
        centroid_lon=round(TI(cen.x,cen.y)[0],7), centroid_lat=round(TI(cen.x,cen.y)[1],7), street_station_m=round(s,1),
        side=('west/even' if int(p['site'].split()[0])%2==0 else 'east/odd'),
        geom_fp=mapping(ops.transform(TI, g)), geom_parcel=mapping(ops.transform(TI, pg))))
json.dump(out, open(W + 'geom_out.json', 'w'))
for o in out: print({k: v for k, v in o.items() if not k.startswith('geom')})
json.dump(mapping(ops.transform(TI, davis)), open(W + 'davis_centerline.json', 'w'))
