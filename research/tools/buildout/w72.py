import json,csv,collections,numpy as np,os,copy
from pathlib import Path
R=Path('/workspace/davis-islands/repo-72xx/research'); D=R/'datasets/timeline'; W=Path('/workspace/davis-islands/work/timeline/b72')
fe=json.load(open(W/'feats.json')); M=json.load(open(W/'models72.json')); lab=json.load(open(W/'labels72b.json'))
src={(y,fo):sm for y,fo,c,sm in json.load(open(W/'vis72_src.json'))}
lab38=json.load(open(W/'labels38n.json'))
Y=['1976','1984','1995']; ASSET={'1976':'ast-5239','1984':'ast-5258','1995':'ast-5290'}
SNAP={'1938':'snap-1938-39','1957':'snap-1957','1965':'snap-1965','1976':'snap-1976','1982':'snap-1981-82','1984':'snap-1984','1995':'snap-1995'}
def X_of(v):
    v=np.array(v,float); return np.array([v[1],v[2],v[3],v[4],np.log1p(v[5]),v[6],v[7],v[8],np.log1p(v[10]),v[11],v[12],np.log1p(v[5])/np.log1p(v[9]),np.log1p(v[10])/np.log1p(v[9])])
def q_of(y,fo):
    m=M[y]; x=(X_of(fe[y][fo])-np.array(m['mu']))/np.array(m['sd']); return float(1/(1+np.exp(-(x@np.array(m['w'])+m['b']))))
rows=list(csv.DictReader(open(D/'lot-buildout.csv'))); fields=list(rows[0].keys())
# held-out agreement (model only vs eye) before labels
val=json.load(open(W/'val72.json')); agree=collections.Counter()
for fo in val:
    area=float(next(r for r in rows if r['parcel_id']==fo)['area_m2'])
    for y in Y:
        if fo not in fe[y]: continue
        q=q_of(y,fo); ms='unclear' if area>3000 else ('built' if q>=.75 else 'vacant' if q<=.25 else 'unclear')
        agree[(y,ms,{'B':'built','V':'vacant','U':'unclear'}[lab[y][fo]])]+=1
newf=[]
for y in Y: newf+=['status_'+y,'confidence_'+y,'model_score_'+y,'method_'+y,'source_asset_'+y]
changed38=collections.Counter()
for r in rows:
    fo=r['parcel_id']; area=float(r['area_m2']); condo=r['status_1982']=='condo_unit_no_geometry'
    notes=[r['notes']] if r['notes'] else []
    hy=int(r['hcpa_year_built']) if r['hcpa_year_built'] else None
    if fo in lab38 and lab38[fo] in 'BV' and r['status_1938']=='unclear':
        r['status_1938']={'B':'built','V':'vacant'}[lab38[fo]]; r['confidence_1938']='low'; r['method_1938']='visual (72xx north-half review of the 1938-39 mosaic)'
        changed38[r['status_1938']]+=1
        if hy and r['status_1938']=='vacant' and hy<1938: notes.append('1938 vacant but HCPA year %d (see cfl-5203)'%hy)
        if hy and r['status_1938']=='built' and hy>1938: notes.append('1938 built but HCPA year %d: earlier building since replaced, or misread'%hy)
    for y in Y:
        st=cf=pp=meth=''
        if condo:
            st,meth='condo_unit_no_geometry','HCPA condo unit record with no footprint of its own; read the parent parcel'
        elif fo not in fe[y]:
            st,meth='not_observed','outside frame or edge'
        else:
            q=q_of(y,fo); pp=round(q,3)
            if fo in lab.get(y,{}):
                c=lab[y][fo]; st={'B':'built','V':'vacant','U':'unclear'}[c]; cf='medium' if c!='U' else 'low'; meth='visual'
            elif area>3000: st,cf,meth='unclear','low','model; large parcel, not classified'
            elif q>=0.75: st,cf,meth='built','medium','model'
            elif q<=0.25: st,cf,meth='vacant','low','model'
            else: st,cf,meth='unclear','low','model'
        r['status_'+y]=st; r['confidence_'+y]=cf; r['model_score_'+y]=pp; r['method_'+y]=meth; r['source_asset_'+y]='' if condo else ASSET[y]
        if hy and st=='built' and hy>int(y): notes.append('%s built but HCPA year %d: earlier building since replaced, or misread'%(y,hy))
        if hy and st=='vacant' and hy<int(y): notes.append('%s vacant but HCPA year %d (see cfl-5203)'%(y,hy))
    r['notes']='; '.join(notes)
with open(D/'lot-buildout.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=fields+newf); w.writeheader(); w.writerows(rows)
# summary
old=list(csv.DictReader(open(D/'lot-buildout-summary.csv'))); sf=list(old[0].keys())
IMG={r['snapshot_id']:r['image_date'] for r in old}; IMG.update({'snap-1976':'1976-01-09','snap-1984':'1984-04-24','snap-1995':'1995-03-20'})
BN={r['band']:r['band_name'] for r in old}; NT={r['band']:r['notes'] for r in old}
srows=[]
for y in ['1938','1957','1965','1976','1982','1984','1995']:
    for b in ['A','B','C','D','E','F','all']:
        rs=[r for r in rows if (b=='all' or r['band']==b) and r['status_'+y]!='condo_unit_no_geometry']
        c=collections.Counter(r['status_'+y] for r in rs); n=len(rs)
        if n==0: continue
        srows.append({'snapshot_id':SNAP[y],'image_date':IMG[SNAP[y]],'band':b,'band_name':BN[b],'parcels':n,'built':c['built'],'vacant':c['vacant'],'unclear':c['unclear'],'not_observed':c['not_observed'],
          'built_share_min_pct':round(100*c['built']/n,1),'built_share_max_pct':round(100*(c['built']+c['unclear'])/n,1),'evidence_class':'interpretation','notes':NT[b]})
# sanity: old years other than 1938 unchanged
for o in old:
    if o['snapshot_id']=='snap-1938-39': continue
    s=next(x for x in srows if x['snapshot_id']==o['snapshot_id'] and x['band']==o['band'])
    assert all(str(s[k])==o[k] for k in ['parcels','built','vacant','unclear','not_observed']),(o,s)
with open(D/'lot-buildout-summary.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=sf); w.writeheader(); w.writerows(srows)
# validation
vr=list(csv.DictReader(open(D/'lot-buildout-validation.csv'))); vf=list(vr[0].keys())
DES={'r72a':'random','t72a':'targeted: lowest average model score','rv72':'check: model vacant, or built in the previous snapshot and vacant in this one','rv72b':'check: remaining model vacants, and model built where a later snapshot reads vacant','val72':'random held-out check (scored against the model before being added)'}
RD='Hattie (visual, chip sheets at 0.5 m)'
add=[]
for (y,fo),sm in sorted(src.items(),key=lambda k:(k[0][0],k[1],k[0][1])):
    add.append({'parcel_id':fo,'snapshot_id':SNAP[y],'visual_reading':{'B':'built','V':'vacant','U':'unclear'}[lab[y][fo]],'sample':sm,'sample_design':DES[sm],'reader':RD,'evidence_class':'interpretation'})
for fo,c in lab38.items():
    add.append({'parcel_id':fo,'snapshot_id':'snap-1938-39','visual_reading':{'B':'built','V':'vacant','U':'unclear'}[c],'sample':'n38','sample_design':'review: every unclear parcel in bands A and B, mosaic plus frame BQF-1-20, 1957 for orientation only','reader':RD,'evidence_class':'interpretation'})
with open(D/'lot-buildout-validation.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=vf); w.writeheader(); w.writerows(vr+add)
# georef
gr=list(csv.DictReader(open(D/'georeference-control.csv'))); gf=list(gr[0].keys())
gr=[g for g in gr if g['asset_ref'] not in ASSET.values()]
for y,img,aid in [('1976','FDOT HIL1774-07-20 (1976-01-09)','ast-5239'),('1984','FDOT HIL3112-06-18 (1984-04-24)','ast-5258'),('1995','FDOT HIL4316-06-21 (1995-03-20)','ast-5290')]:
    j=json.load(open(W/('H%s.json'%y))); j2=dict(j); j2['asset_ref']=aid
    j2['grid']='EPSG:32617; pixel (0,0) top-left at E 355950, N 3091520; 1 m cells; H maps source pixel to grid pixel'
    j2['source_image']='FDOT %s.sid decoded at half resolution with mrsiddecode; initial transform from SIFT matches to the warped 1982 frame, then refined'%img.split(' ')[1]
    fn='timeline/georef/h%s-homography.json'%y
    json.dump(j2,open(R/fn,'w'),indent=1); open(R/fn,'a').write('\n')
    gr.append({'image':img,'asset_ref':aid,'method':'street-intersection template matching to City centerlines (src-3203), RANSAC homography','gcps':j['gcp_count'],'rms_m':round(j['rms_m'],2),'leave_one_out_rms_m':round(j['loo_rms_m'],2),'p90_m':round(j['p90_m'],2),
      'notes':'Second-order polynomial gave LOO %.2f m, %s, so the homography is kept.'%(j['poly2_loo_rms_m'],'no better' if j['poly2_loo_rms_m']>=j['loo_rms_m'] else 'only slightly better'),'file':fn})
with open(D/'georeference-control.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=gf); w.writeheader(); w.writerows(gr)
out={'agree':{'|'.join(k):v for k,v in agree.items()},'changed38':changed38,
     'counts':{y:dict(collections.Counter(r['status_'+y] for r in rows)) for y in ['1938','1957','1965','1976','1982','1984','1995']},
     'vis':{y:dict(collections.Counter(r['method_'+y] for r in rows)) for y in Y}}
json.dump(out,open(W/'w72_out.json','w'),indent=1); print(json.dumps(out,indent=1))
