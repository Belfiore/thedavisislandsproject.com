
import json, re, csv, datetime, collections
WK='/workspace/davis-islands/work/storms'; R='/workspace/davis-islands/repo-storms/research'; D=R+'/datasets/storms/demolitions'
import os; os.makedirs(D,exist_ok=True)
exec(open(WK+'/build3.py').read().split('out=[]')[0])
def cls2(p):
    c=classify(p)
    if c is None: return None
    d=(p.get('descr') or '').upper(); n=(p.get('permitNum') or '').upper()
    if n.startswith('DMO'): return 'other_code_case'
    if c=='full':
        if re.search(r'ACCESSORY|DETACHED|(POOL|DOCK|GARAGE|SHED|DECK|SEAWALL) ONLY',d) and not re.search(r'RESIDEN|HOUSE|HOME|SFR|DUPLEX|MAIN',d): return 'accessory'
        return 'full_explicit'
    if c=='unspecified':
        if re.search(r'\bRES\b|HANGAR|STORM SURGE DAMAGE|STORM DAMAGE\. DE|RELATED STORM DAMAGE',d) and not re.search(r'1ST FLOOR|FLOOR',d): return 'full_probable'
        if re.search(r'1ST FLOOR|FLOORING|DRYWALL',d): return 'partial'
        if re.search(r'STAIR|EXTERIOR STA',d): return 'accessory'
        if p.get('permitType')=='D' or n.startswith('BDE'): return 'full_probable'
        return 'unspecified'
    return c
STORM=r'STORM|FLOOD|HURRICANE|HELENE|MILTON|SURGE|WATER DAMAGE|SUBSTANTIAL'
base={b['folio']:b for b in csv.DictReader(open(R+'/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv'))}
allp=collections.defaultdict(list); rows=[]
for l in open(WK+'/hcpa_parceldata.jsonl'):
    r=json.loads(l)
    for p in r.get('permitInfo') or []:
        if not p.get('issueDate'): continue
        dt=str(datetime.datetime.strptime(p['issueDate'].split(' ')[0],'%m/%d/%Y').date())
        allp[r['folio']].append((dt,p))
        c=cls2(p)
        if c: rows.append(dict(folio=r['folio'],num=p['permitNum'],ptype=p.get('permitType'),prop=p.get('propertyType'),date=dt,cls=c,storm=bool(re.search(STORM,(p.get('descr') or '').upper())),est=p.get('estValue') or ''))
FULL=('full_explicit','full_probable')
# all demolition-type permits, 2005+
with open(D+'/demolition-permits-davis-islands-2005-2026.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['folio','permit_number','permit_type_code','property_type_code','issue_date','demolition_class','storm_wording_in_description','site_address','dor_code_2026','centroid_lon','centroid_lat','permit_url'])
    for x in sorted(rows,key=lambda x:(x['date'],x['num'])):
        if x['date']<'2005-01-01': continue
        b=base.get(x['folio'],{})
        w.writerow([x['folio'],x['num'],x['ptype'],x['prop'],x['date'],x['cls'],x['storm'],b.get('site_addr',''),b.get('dor_code',''),b.get('centroid_lon',''),b.get('centroid_lat',''),'https://aca-prod.accela.com/TAMPA/Cap/GlobalSearchResults.aspx?isNewQuery=yes&QueryText='+x['num']])
# by year: distinct parcels with full demo permit
yr=collections.defaultdict(lambda:collections.defaultdict(set))
for x in rows:
    y=x['date'][:4]
    if x['cls'] in FULL: yr[y]['full'].add(x['folio'])
    if x['cls']=='full_explicit': yr[y]['fx'].add(x['folio'])
    if x['cls'] in FULL and x['storm']: yr[y]['storm'].add(x['folio'])
with open(D+'/demolitions-by-year.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['year','parcels_with_full_demolition_permit','of_which_explicit_description','of_which_storm_wording','note'])
    for y in range(2005,2027):
        s=yr[str(y)]; w.writerow([y,len(s['full']),len(s['fx']),len(s['storm']),'partial year to 2026-12-16' if y==2026 else ''])
yc={y:len(yr[str(y)]['full']) for y in range(2005,2027)}
print(yc)
# post-Helene events
A,Z='2024-09-26','2026-12-16'
post=[x for x in rows if A<=x['date']<=Z and x['cls'] in FULL]
byp=collections.OrderedDict()
for x in sorted(post,key=lambda x:x['date']): byp.setdefault(x['folio'],[]).append(x)
ev=[]
for f,xs in byp.items():
    b=base.get(f,{}); first=xs[0]
    newc=sorted([dt for dt,p in allp[f] if dt>=first['date'] and p.get('permitType')=='N'])
    vac = b.get('buildings','') in ('0','0.0')
    ev.append([f,b.get('site_addr',''),first['num'],first['date'],first['cls'],any(x['storm'] for x in xs),len(xs),b.get('dor_code',''),b.get('year_built_act',''),'no_building_on_hcpa_layer_2026-12-15' if vac else 'building_still_on_hcpa_layer_2026-12-15',newc[0] if newc else '',b.get('centroid_lon',''),b.get('centroid_lat','')])
with open(D+'/post-helene-demolitions-by-parcel.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['folio','site_address','first_demolition_permit','first_demolition_issue_date','demolition_class','storm_wording_in_any_permit','demolition_permits_on_parcel','dor_code_2026','year_built_2026_roll','roll_status_2026','first_new_construction_permit_date_after_demolition','centroid_lon','centroid_lat'])
    w.writerows(ev)
n=len(ev); nx=sum(1 for e in ev if e[4]=='full_explicit'); ns=sum(1 for e in ev if e[5]); nv=sum(1 for e in ev if e[9].startswith('no_building')); nn=sum(1 for e in ev if e[10])
dor=collections.Counter(e[7] for e in ev)
base_y=[yc[y] for y in range(2015,2024)]; mean=sum(base_y)/len(base_y)
yrs=(datetime.date(2026,12,16)-datetime.date(2024,9,26)).days/365.25
exp=mean*yrs; lo=min(base_y)*yrs; hi=max(base_y)*yrs
pre24=len({x['folio'] for x in rows if '2024-01-01'<=x['date']<'2024-09-26' and x['cls'] in FULL})
noaddr=sum(1 for e in ev if not e[1])
S=dict(parcels=n,explicit=nx,probable=n-nx,storm=ns,vacant=nv,with_new_construction=nn,dor=dict(dor),baseline_mean=round(mean,1),baseline_min=min(base_y),baseline_max=max(base_y),years=round(yrs,2),expected=round(exp),expected_lo=round(lo),expected_hi=round(hi),excess=round(n-exp),excess_lo=round(n-hi),excess_hi=round(n-lo),pre2024=pre24,permits=len(post))
json.dump(S,open(WK+'/demo_summary.json','w'),indent=1); print(S)
for x in post:
    if x['cls']=='full_probable': print(' probable',x['num'],x['date'],x['storm'])
