
import json, re, datetime, collections
WK='/workspace/davis-islands/work/storms'
HOUSE=r'RESIDEN|HOUSE|HOME|SFR|S\.F\.R|S/F|DWELLING|DUPLEX|TRIPLEX|STRUCTURE|BUILDING|BLDG|MAIN|SINGLE.?FAMILY|FULL|TOTAL|ENTIRE|COMPLETE|WHOLE|CONDO|APARTMENT|TOWNHOUSE|COMMERCIAL|EXISTING (1|ONE|TWO|2)'
PART=r'PARTIAL|INTERIOR|SELECTIVE|NON.?STRUCT|SOFT DEMO|GUT'
ACC=r'POOL|DOCK|GARAGE|SHED|DECK|SEAWALL|DRIVEWAY|FENCE|CARPORT|PATIO|SLAB|LANAI|CABANA|TENNIS|PIER|BOAT ?LIFT|WALL'
def classify(p):
    d=(p.get('descr') or '').upper(); n=(p.get('permitNum') or '').upper()
    demo = p.get('permitType')=='D' or n.startswith('BDE') or re.search(r'\bDEMO',d)
    if not demo: return None
    if re.search(PART,d) and not re.search(r'FULL|TOTAL|ENTIRE|COMPLETE',d): return 'partial'
    if re.search(HOUSE,d): return 'full'
    if re.search(ACC,d): return 'accessory'
    return 'unspecified'
out=[]; 
for l in open(WK+'/hcpa_parceldata.jsonl'):
    r=json.loads(l)
    for p in r.get('permitInfo') or []:
        c=classify(p)
        if not c: continue
        dt=datetime.datetime.strptime(p['issueDate'],'%m/%d/%Y').date() if p.get('issueDate') else None
        out.append(dict(folio=r['folio'],addr=r['site_addr'],num=p['permitNum'],ptype=p.get('permitType'),prop=p.get('propertyType'),date=str(dt),cls=c,desc=p.get('descr') or ''))
json.dump(out,open(WK+'/demo_rows2.json','w'))
print(len(out), collections.Counter(x['cls'] for x in out))
post=[x for x in out if x['date']>='2024-09-26']
print('post',collections.Counter(x['cls'] for x in post))
for c in ['unspecified','accessory','partial']:
    print('==',c); [print(' ',x['num'],x['date'],x['desc']) for x in post if x['cls']==c][:0]
    for x in [x for x in post if x['cls']==c][:40]: print(' ',x['num'],x['date'],x['ptype'],x['desc'])
