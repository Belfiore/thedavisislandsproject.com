import json,numpy as np,csv
from shapely.geometry import shape
fe=json.load(open('feats.json')); M=json.load(open('models.json')); lab=json.load(open('labels.json'))
F=json.load(open('../buildout/parcels-utm.geojson'))['features']
P={r['folio']:r for r in csv.DictReader(open('/workspace/davis-islands/repo-buildout/research/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv'))}
def X_of(v):
    v=np.array(v,float); return np.array([v[1],v[2],v[3],v[4],np.log1p(v[5]),v[6],v[7],v[8],np.log1p(v[10]),v[11],v[12],np.log1p(v[5])/np.log1p(v[9]),np.log1p(v[10])/np.log1p(v[9])])
def band(lat):
    for b,lo,hi in [('A',27.932,27.94),('B',27.926,27.932),('C',27.92,27.926),('D',27.914,27.92),('E',27.908,27.914),('F',27.9,27.908)]:
        if lo<=lat<hi: return b
    return 'outside'
rows=[]
for f in F:
    pr=f['properties']; fo=pr['FOLIO']; g=shape(f['geometry']); area=g.area
    p=P.get(fo,{}); lat=float(p['centroid_lat']) if p.get('centroid_lat') else None
    row={'folio':fo,'site_addr':pr['SITE_ADDR'] or p.get('site_addr') or '','area_m2':round(area),'band':band(lat) if lat else '','hcpa_year_built':pr['ACT'] or '','land_use':p.get('land_use_group','')}
    for y in ['1938','1957','1965','1982']:
        st,cf,pp,meth='','','',''
        if fo in lab.get(y,{}):
            c=lab[y][fo]; st={'B':'built','V':'vacant','U':'unclear'}[c]; cf='medium' if c!='U' else 'low'; meth='visual'
        if area<1:
            st,cf,meth='condo_unit_no_geometry','','HCPA condo unit record with no footprint of its own; read the parent parcel'
        elif fo not in fe[y]:
            if not st: st,cf,meth='not_observed','', 'outside frame or edge'
        if area>=1 and fo in fe[y]:
            m=M[y]; x=(X_of(fe[y][fo])-np.array(m['mu']))/np.array(m['sd']); q=float(1/(1+np.exp(-(x@np.array(m['w'])+m['b'])))); pp=round(q,3)
            if not st:
                meth='model'
                if area>3000: st,cf='unclear','low'; meth='model; large parcel, not classified'
                elif q>=0.75: st='built'; cf='high' if (q>=0.95 and y=='1957') else 'medium'
                elif q<=0.25: st='vacant'; cf='high' if (q<=0.05 and y=='1957') else ('low' if y=='1982' else 'medium')
                else: st,cf='unclear','low'
                if y=='1938' and cf=='high': cf='medium'
        row['s'+y]=st; row['c'+y]=cf; row['p'+y]=pp; row['m'+y]=meth
    rows.append(row)
json.dump(rows,open('buildout_rows.json','w'))
import collections
for y in ['1938','1957','1965','1982']:
    c=collections.Counter(r['s'+y] for r in rows); print(y,dict(c))
    byb=collections.defaultdict(collections.Counter)
    for r in rows: byb[r['band']][r['s'+y]]+=1
    print('  ',{b:dict(v) for b,v in sorted(byb.items())})
# HCPA cross-check
for y,lag in [('1938',1),('1957',1),('1965',1),('1982',1)]:
    Y=int(y)
    a=[r for r in rows if r['hcpa_year_built'] and int(r['hcpa_year_built'])<=Y-lag and r['s'+y]=='vacant']
    b=[r for r in rows if r['hcpa_year_built'] and int(r['hcpa_year_built'])<=Y-lag and r['s'+y]=='built']
    c=[r for r in rows if r['hcpa_year_built'] and int(r['hcpa_year_built'])>Y and r['s'+y]=='built']
    print(y,'HCPA<=Y-1:',len(a)+len(b),'of which vacant',len(a),'built',len(b),'| built but HCPA>Y',len(c))
