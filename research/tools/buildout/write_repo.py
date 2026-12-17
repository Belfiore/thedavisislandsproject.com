
import json,csv,os,shutil,collections,glob,math
from pathlib import Path
R=Path('/workspace/davis-islands/repo-buildout/research'); W=Path('/workspace/davis-islands/work/timeline/buildout2')
T=W  # scripts dir
rows=json.load(open(W/'buildout_rows.json'))
YEARS=['1938','1957','1965','1982']
SNAP={'1938':'snap-1938-39','1957':'snap-1957','1965':'snap-1965','1982':'snap-1981-82'}
ASSET={'1938':'ast-3240 (county 1938-39 mosaic)','1957':'ast-4204 (BQF-4T-64)','1965':'ast-5201 (FDOT PD-277-6-18; see fdot-aplus-frames.csv)','1982':'ast-4206 (flight 182 frame 52)'}
# FDOT frames: ast ids
inv=list(csv.DictReader(open('/workspace/davis-islands/work/timeline/aplus/aplus-inventory.csv')))
pre=sorted([x for x in inv if int(x['year'])<2000],key=lambda x:x['photo_id'])
# put 1965 PD-277-6-18 first so it is ast-5201
pre.sort(key=lambda x:(x['photo_id']!='HIL0277-06-18',x['photo_id']))
cov=json.load(open(W/'fdot_cov.json'))
DATES={'0277':('1965-10-27','read from frame margin "10-27-65" (frame 6-18)'),'1222':('1973-09-13','read from frame margin, first digit partly cut off ("?-13-73", read as 9-13-73); confirm'),'1668':('1975-03-04','read from frame margin "3-4-75"'),'1774':('1976-01-09','read from frame margin "1-9-76"'),'2687':('1980-10-13','read from frame margin "10-13-80"'),'3112':('1984-04-24','read from frame margin "4-24-84"'),'3620':('1987-10-22','read from frame margin "10-22-87"'),'3951':('1991-04-01','read from frame margin "4-1-91"; scale 1"=2083\' printed'),'4316':('1995-03-20','read from frame margin "3-20-95"; scale 1"=2083\' printed')}
local={}
for f in glob.glob('/workspace/davis-islands/work/timeline/aplus/batch*/*.sid'): local[os.path.basename(f)[:-4]]=f
assets=[]; frows=[]; idmap={}
for i,x in enumerate(pre):
    aid='ast-%d'%(5201+i); pid=x['photo_id']; fl=pid[3:7]; idmap[pid]=aid
    c=cov.get(pid,{}); inl=c.get('inliers',0); ic=c.get('island_cover',0.0); g=c.get('gsd_full_m_est')
    reliable= inl>=40 and g and 0.3<=g<=0.38
    if pid=='HIL0277-06-18': reliable=True
    if not c: covtxt='not tested'
    elif reliable: covtxt='%d%% of island parcels (registration check, %d matches)'%(round(ic*100),inl)
    elif inl>=12: covtxt='possibly %d%% (weak match, %d; verify by eye)'%(round(ic*100),inl)
    else: covtxt='no match to the island (likely does not show it, or too changed to match automatically)'
    d,db=DATES[fl]
    lp=local.get(pid,'')
    a={'id':aid,'asset_type':'photograph','title':'FDOT aerial %s, flight %s strip %s frame %s (%s), Hillsborough County'%(pid,fl,pid.split('-')[1],pid.split('-')[2],d[:4]),
       'creator':'Florida Department of Transportation (Surveying and Mapping)','date_as_cataloged':d,'date_assessment':'Flight date '+db+'. One frame per flight was read; other frames of the same flight assumed to share the date.',
       'source_refs':['src-5201'],'repository':'FDOT APLUS (Aerial Photography Look-Up System)','repository_identifier':pid,'url':'https://fdotewp1.dot.state.fl.us/AerialPhotoLookUpSystem/',
       'rights_status':'public record under Fla. Ch. 119, reuse terms to confirm','rights_statement':'Florida public record. Reuse and display terms not yet confirmed with FDOT. Do not publish until confirmed.',
       'display_class':'catalog_only_until_rights_confirmed','view_type':'vertical',
       'image_dimensions':'about 16,800 x 16,900 px MrSID (MG2) scan of a 9 x 9 in negative' ,
       'local_copy':{'path':'box:'+lp,'in_repo':False,'storage_status':'On the research box only (large raster, rights to confirm). Not in Git, not in R2.'},
       'relevance':covtxt,'place_refs':['plc-0004'] if reliable and ic>0.3 else []}
    if g and reliable: a['ground_sample_distance']='about %.2f m per pixel at full resolution (estimate from registration to the 1982 frame)'%g
    assets.append(a)
    frows.append({'asset_ref':aid,'photo_id':pid,'flight':fl,'strip':pid.split('-')[1],'frame':pid.split('-')[2],'flight_date':d,'date_basis':db,'island_coverage':covtxt,'registration_matches':inl,'gsd_full_m_est':g if reliable else '','color':'BW','local_path_on_box':lp,'rights_status':a['rights_status'],'used_in_buildout':'yes (1965 snapshot)' if pid=='HIL0277-06-18' else ''})
# check plc-0004 exists
assert any(p['id']=='plc-0004' for p in json.load(open(R/'catalog/places.json')))
os.makedirs(R/'buildout/catalog',exist_ok=True)
sources=[{'id':'src-5201','title':'FDOT APLUS aerial photography, Hillsborough County, pre-2000 black-and-white flights (1965-1995)','creator':'Florida Department of Transportation','publisher':'FDOT Surveying and Mapping','source_type':'aerial photograph archive','kind':'primary','tier':'A','url':'https://fdotewp1.dot.state.fl.us/AerialPhotoLookUpSystem/','access_status':'examined','rights':'Public record under Fla. Ch. 119; reuse terms to confirm with FDOT before display.','examined_scope':'181 photos listed for the Davis Islands search (aplus-inventory.csv); the 98 taken before 2000 were downloaded as MrSID files by a browser pass on 2026-12-16 and decoded with the free MrSID Decode SDK. Flights 0277 (1965), 1222 (1973), 1668 (1975), 1774 (1976), 2687 (1980), 3112 (1984), 3620 (1987), 3951 (1991), 4316 (1995). The 83 photos from 2000 on were not downloaded.','reliability_notes':'Vertical survey photographs. Flight dates read from the frame margins. Ground resolution not given by the site; about 0.33-0.36 m per pixel estimated from registration.','retrieved_on':'2026-12-16'}]
claims=[]
def clm(n,**k):
    base={'id':'clm-%d'%n,'recorded_on':'2026-12-16','recorded_by':'Hattie the Historian (research bot)','conflict_refs':[]}
    base.update(k); claims.append(base)
cnt={y:collections.Counter(r['s'+y] for r in rows) for y in YEARS}
M=json.load(open(W/'models.json'))
for n,y in zip(range(5201,5205),YEARS):
    c=cnt[y]
    clm(n,subject='plc-0004',predicate='lot_buildout_count',value='%s: %d parcels read as built, %d vacant, %d unclear (of %d parcels with their own footprint; 140 condo unit records excluded). Built parcels therefore lie between %d and %d.'%(SNAP[y],c['built'],c['vacant'],c['unclear'],c['built']+c['vacant']+c['unclear'],c['built'],c['built']+c['unclear']),
        start={'1938':'1938-11','1957':'1957-03-23','1965':'1965-10-27','1982':'1982-01-12'}[y],end=None,precision='day' if y!='1938' else 'range',evidence_class='interpretation',confidence={'1938':'low','1957':'medium','1965':'medium','1982':'medium'}[y],
        source_refs=['src-0095']+{'1938':['src-3206'],'1957':['src-4201'],'1965':['src-5201'],'1982':['src-4205']}[y],
        citation='research/datasets/timeline/lot-buildout.csv; method in decisions/ADR-5201-lot-buildout-method.md',
        notes='Model trained on %d visually read parcels (leave-one-out agreement %.0f%%; %.0f%% on the %.0f%% of parcels with a confident score). Today\'s parcel lines, not historic lots.'%(M[y]['n'],M[y]['loo_acc']*100,M[y]['loo_acc_confident']*100,M[y]['confident_share']*100))
claims[0]['conflict_refs']=['cfl-5201']; claims[1]['conflict_refs']=['cfl-5202']
clm(5205,subject='ast-4206',predicate='photo_date',value='The margin of UF flight 182 frame 52 reads "1-12-82", so the frame was flown 12 January 1982.',start='1982-01-12',end=None,precision='day',evidence_class='verified_primary_fact',confidence='high',source_refs=['src-4205'],citation='Frame margin, UF00071755_00028 tile 52 (read 2026-12-16).',notes='Earlier catalogued only as 1982.')
fl_events=[]
for k,(fl,(d,db)) in enumerate(DATES.items()):
    n=5206+k
    clm(n,subject='src-5201',predicate='flight_date',value='FDOT flight %s over Hillsborough County was flown on %s (%s).'%(fl,d,db),start=d,end=None,precision='day',evidence_class='verified_primary_fact' if fl!='1222' else 'interpretation',confidence='high' if fl!='1222' else 'medium',source_refs=['src-5201'],citation='Frame margin of one frame per flight, FDOT APLUS download (2026-12-16).',notes='Other frames of the flight assumed to share the date.')
    fl_events.append({'id':'evt-%d'%(5201+k),'title':'FDOT aerial flight %s over Hillsborough County (covers Davis Islands)'%fl,'start':d,'end':(__import__('datetime').date.fromisoformat(d)+__import__('datetime').timedelta(days=1)).isoformat(),'precision':'day','source_refs':['src-5201'],'claim_refs':['clm-%d'%n],'event_type':'map_survey'})
clm(5215,subject='ast-4201',predicate='sun_geometry',value='For 21 Nov 1938 at 9:50 a.m. the sun stood about 30.6 degrees high at azimuth 139.5 degrees if the time is Eastern Standard Time, or 37.9 degrees at 154.2 degrees if it is Central time. A 10 m building would cast a shadow of about 17 m (EST) or 13 m (CST).',start='1938-11-21',end=None,precision='day',evidence_class='estimate',confidence='medium',source_refs=['src-4203'],citation='Computed with the standard low-precision solar position formula for 27.937 N, 82.458 W.',notes='Which time standard the data strip uses is not known. Shadow measurement was not completed (see gaps).')
json.dump(sources,open(R/'buildout/catalog/sources.json','w'),indent=1,ensure_ascii=False)
json.dump(assets,open(R/'buildout/catalog/assets.json','w'),indent=1,ensure_ascii=False)
json.dump(claims,open(R/'buildout/catalog/claims.json','w'),indent=1,ensure_ascii=False)
json.dump(fl_events,open(R/'buildout/catalog/events.json','w'),indent=1,ensure_ascii=False)
for f in ['sources','assets','claims','events']: open(R/('buildout/catalog/%s.json'%f),'a').write('\n')
# frames csv
D=R/'datasets/timeline'
with open(D/'fdot-aplus-frames.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(frows[0].keys())); w.writeheader(); w.writerows(frows)
# joins
B=json.load(open(R/'catalog/buildings.json'))
bld=collections.defaultdict(list)
for b in B:
    if b.get('hcpa_folio'): bld[str(b['hcpa_folio'])].append(b['id'])
unt=collections.defaultdict(list)
for u in csv.DictReader(open(R/'datasets/architecture/village-units-frontage.csv')): unt[u['building_ref']].append(u['unit_ref'])
fields=['parcel_id','site_address','band','area_m2','hcpa_year_built','hcpa_land_use','bld_refs','unt_refs']
for y in YEARS: fields+=['status_'+y,'confidence_'+y,'model_score_'+y,'method_'+y,'source_asset_'+y]
fields+=['evidence_class','notes']
out=[]
for r in rows:
    o={'parcel_id':r['folio'],'site_address':r['site_addr'],'band':r['band'],'area_m2':r['area_m2'],'hcpa_year_built':r['hcpa_year_built'],'hcpa_land_use':r['land_use'],
       'bld_refs':';'.join(bld.get(r['folio'],[])),'unt_refs':';'.join(sum([unt[b] for b in bld.get(r['folio'],[])],[]))}
    notes=[]
    for y in YEARS:
        o['status_'+y]=r['s'+y]; o['confidence_'+y]=r['c'+y]; o['model_score_'+y]=r['p'+y]; o['method_'+y]=r['m'+y]; o['source_asset_'+y]=ASSET[y] if r['s'+y] not in ('condo_unit_no_geometry',) else ''
        hy=int(r['hcpa_year_built']) if r['hcpa_year_built'] else None
        if hy and r['s'+y]=='built' and hy>int(y): notes.append('%s built but HCPA year %d: earlier building since replaced, or misread'%(y,hy))
        if hy and r['s'+y]=='vacant' and hy<int(y): notes.append('%s vacant but HCPA year %d (see cfl-5203)'%(y,hy))
    o['evidence_class']='interpretation'; o['notes']='; '.join(notes)
    out.append(o)
with open(D/'lot-buildout.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=fields); w.writeheader(); w.writerows(out)
# summary
BAND={'A':'North end','B':'North-central','C':'Central incl. Village','D':'South-central','E':'South','F':'Airport'}
srows=[]
for y in YEARS:
    for b in ['A','B','C','D','E','F','all']:
        rs=[r for r in rows if (b=='all' or r['band']==b) and r['s'+y]!='condo_unit_no_geometry']
        c=collections.Counter(r['s'+y] for r in rs); n=len(rs)
        if n==0: continue
        srows.append({'snapshot_id':SNAP[y],'image_date':{'1938':'1938-11 to 1939-01','1957':'1957-03-23','1965':'1965-10-27','1982':'1982-01-12'}[y],'band':b,'band_name':BAND.get(b,'Whole island'),'parcels':n,'built':c['built'],'vacant':c['vacant'],'unclear':c['unclear'],'not_observed':c['not_observed'],
          'built_share_min_pct':round(100*c['built']/n,1),'built_share_max_pct':round(100*(c['built']+c['unclear'])/n,1),'evidence_class':'interpretation',
          'notes':'Counts of today\'s parcels. Range = built only to built plus unclear. Airport (band F) is one parcel and is not a lot count.' if b!='F' else 'Airport is one parcel; read the image, not this row.'})
with open(D/'lot-buildout-summary.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(srows[0].keys())); w.writeheader(); w.writerows(srows)
# validation labels
lab=json.load(open(W/'labels.json')); raw=json.load(open(W/'labels_raw.json'))
sheets={k:json.load(open(W/(k+'.json'))) for k in raw}
vrows=[]
for sh,d in raw.items():
    for y,s in d.items():
        for fo,c in zip(sheets[sh],s):
            vrows.append({'parcel_id':fo,'snapshot_id':SNAP[y],'visual_reading':{'B':'built','V':'vacant','U':'unclear'}[c],'sample':sh,'sample_design':{'val_a':'random','val_b':'random','val_c':'random','t38':'targeted: HCPA year <=1938','t38b':'random, north half','t57':'targeted: HCPA year >=1960','t82':'targeted: HCPA year >=1985','chk57':'check: model built, HCPA year >1960','mm1938':'check: model vacant, HCPA year <=1937','mm1957':'check: model vacant, HCPA year <=1956','v65a':'random','v65b':'targeted: HCPA year >=1968'}[sh],'reader':'Hattie (visual, chip sheets at 0.5 m)','evidence_class':'interpretation'})
with open(D/'lot-buildout-validation.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(vrows[0].keys())); w.writeheader(); w.writerows(vrows)
# georef control
os.makedirs(R/'timeline/georef',exist_ok=True)
G=[('BQF-4T-64 (1957-03-23)','ast-4204','H64.json','refine2'),('BQF-4T-63 (1957-03-23)','ast-4203','H63.json','refine2'),('BQF-4T-65 (1957-03-23)','ast-4205','H65.json','refine2'),('County 1938-39 mosaic (ImageServer export, 0.75 m)','ast-3240','H38m.json','refine2'),('BQF-1-20 (1938-11-21)','ast-4201','H20.json','sift'),('Flight 182 frame 52 (1982-01-12)','ast-4206','H82.json','refine2'),('FDOT PD-277-6-18 (1965-10-27)','ast-5201','H1965.json','refine2')]
grows=[]
for name,aid,fn,kind in G:
    j=json.load(open(W/fn)); j2=dict(j); j2['asset_ref']=aid; j2['grid']='EPSG:32617; pixel (0,0) top-left at E 355950, N 3091520; 1 m cells; H maps source pixel to grid pixel'
    j2['source_image']={'ast-3240':'m1938_utm075.png (county ImageServer export)','ast-4201':'UF JP2 master 12057_1938_1_20.jp2','ast-4203':'UF JP2 master 12057_1957_4T_63.jp2','ast-4204':'UF JP2 master 12057_1957_4T_64.jp2','ast-4205':'UF JP2 master 12057_1957_4T_65.jp2','ast-4206':'UF JP2 master 12057_1982_182_52.jp2','ast-5201':'FDOT HIL0277-06-18.sid decoded at half resolution (8429 px)'}[aid]
    json.dump(j2,open(R/('timeline/georef/'+fn.replace('.json','').lower()+'-homography.json'),'w'),indent=1)
    if kind=='sift':
        grows.append({'image':name,'asset_ref':aid,'method':'SIFT to the georeferenced 1938 mosaic, chained','gcps':j['sift_inliers'],'rms_m':round(j['rms_to_mosaic_m'],2),'leave_one_out_rms_m':'','p90_m':'','notes':'Error relative to the mosaic; add the mosaic error (LOO 2.1 m). North end only.','file':'timeline/georef/'+fn.replace('.json','').lower()+'-homography.json'})
    else:
        grows.append({'image':name,'asset_ref':aid,'method':'street-intersection template matching to City centerlines (src-3203), RANSAC homography','gcps':j['gcp_count'],'rms_m':round(j['rms_m'],2),'leave_one_out_rms_m':round(j['loo_rms_m'],2),'p90_m':round(j['p90_m'],2),'notes':'Second-order polynomial gave LOO %.2f m, no better, so the homography is kept.'%j['poly2_loo_rms_m'],'file':'timeline/georef/'+fn.replace('.json','').lower()+'-homography.json'})
with open(D/'georeference-control.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(grows[0].keys())); w.writeheader(); w.writerows(grows)
# HCPA crosscheck file
hrows=[]
for o in out:
    for y in YEARS:
        hy=int(o['hcpa_year_built']) if o['hcpa_year_built'] else None
        if hy and o['status_'+y]=='vacant' and hy<int(y):
            hrows.append({'parcel_id':o['parcel_id'],'site_address':o['site_address'],'snapshot_id':SNAP[y],'aerial_status':'vacant','aerial_confidence':o['confidence_'+y],'aerial_method':o['method_'+y],'hcpa_year_built':hy,'conflict_ref':'cfl-5203','note':'Both kept. Either HCPA year is wrong, the building stood elsewhere on a replatted lot, or the aerial reading is wrong.'})
with open(D/'lot-buildout-hcpa-mismatches.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=['parcel_id','site_address','snapshot_id','aerial_status','aerial_confidence','aerial_method','hcpa_year_built','conflict_ref','note']); w.writeheader(); w.writerows(hrows)
# replacement stats
rep={y:sum(1 for o in out if o['status_'+y]=='built' and o['hcpa_year_built'] and int(o['hcpa_year_built'])>int(y)) for y in YEARS}
surv={y:sum(1 for o in out if o['status_'+y]=='built' and o['hcpa_year_built'] and int(o['hcpa_year_built'])<=int(y)) for y in YEARS}
json.dump({'counts':{y:dict(cnt[y]) for y in YEARS},'replaced':rep,'survivors':surv,'mismatch_rows':len(hrows),'assets':len(assets),'claims':len(claims),'events':len(fl_events),'models':M},open(W/'stats.json','w'),indent=1)
print(json.dumps({'counts':{y:dict(cnt[y]) for y in YEARS},'replaced':rep,'survivors':surv,'mismatch':len(hrows),'assets':len(assets),'claims':len(claims)}))
