import json,numpy as np,collections
fe=json.load(open('feats.json')); M=json.load(open('models72.json')); lab=json.load(open('labels72b.json'))
base={r['folio']:r for r in json.load(open('buildout_rows.json'))}
def X_of(v):
    v=np.array(v,float); return np.array([v[1],v[2],v[3],v[4],np.log1p(v[5]),v[6],v[7],v[8],np.log1p(v[10]),v[11],v[12],np.log1p(v[5])/np.log1p(v[9]),np.log1p(v[10])/np.log1p(v[9])])
out={}
for fo,b in base.items():
    area=b['area_m2']; row={}
    for y in ['1976','1984','1995']:
        st,cf,pp,meth='','','',''
        if fo in lab.get(y,{}):
            c=lab[y][fo]; st={'B':'built','V':'vacant','U':'unclear'}[c]; cf='medium' if c!='U' else 'low'; meth='visual'
        if area<1:
            st,cf,meth='condo_unit_no_geometry','','HCPA condo unit record with no footprint of its own; read the parent parcel'
        elif fo not in fe[y]:
            if not st: st,cf,meth='not_observed','','outside frame or edge'
        if area>=1 and fo in fe[y]:
            m=M[y]; x=(X_of(fe[y][fo])-np.array(m['mu']))/np.array(m['sd']); q=float(1/(1+np.exp(-(x@np.array(m['w'])+m['b'])))); pp=round(q,3)
            if not st:
                meth='model'
                if area>3000: st,cf='unclear','low'; meth='model; large parcel, not classified'
                elif q>=0.75: st,cf='built','medium'
                elif q<=0.25: st,cf='vacant','low'
                else: st,cf='unclear','low'
        row[y]=(st,cf,pp,meth)
    out[fo]=row
json.dump(out,open('rows72.json','w'))
for y in ['1976','1984','1995']:
    print(y,dict(collections.Counter(r[y][0] for r in out.values())))
