import json,csv,collections
from pathlib import Path
R=Path('/workspace/davis-islands/repo-72xx/research'); D=R/'datasets/timeline'; W=Path('/workspace/davis-islands/work/timeline/b72')
rows=list(csv.DictReader(open(D/'lot-buildout.csv')))
cnt={y:collections.Counter(r['status_'+y] for r in rows) for y in ['1938','1976','1984','1995']}
M=json.load(open(W/'models72.json'))
def dump(p,d):
    json.dump(d,open(p,'w'),indent=1,ensure_ascii=False); open(p,'a').write('\n')
def indent_of(p):
    s=open(p).read(200); return 2 if '\n  "' in s or '\n  {' in s else 1
def dumpi(p,d):
    json.dump(d,open(p,'w'),indent=indent_of(p),ensure_ascii=False); open(p,'a').write('\n')
# buildout claims
p=R/'buildout/catalog/claims.json'; C=json.load(open(p))
c=cnt['1938']; n=c['built']+c['vacant']+c['unclear']
c1=next(x for x in C if x['id']=='clm-5201')
c1['value']='snap-1938-39: %d parcels read as built, %d vacant, %d unclear (of %d parcels with their own footprint; 140 condo unit records excluded). Built parcels therefore lie between %d and %d.'%(c['built'],c['vacant'],c['unclear'],n,c['built'],c['built']+c['unclear'])
c1['notes']=c1['notes']+' Updated 2026-12-17 (72xx): a visual review of all 145 unclear parcels in bands A and B moved 10 to built and 29 to vacant; 106 stay unclear. Earlier figures were 276 built, 1143 vacant, 567 unclear.'
assert not any(x['id'].startswith('clm-72') for x in C)
SN={'1976':('snap-1976','1976-01-09','ast-5239','HIL1774-07-20'),'1984':('snap-1984','1984-04-24','ast-5258','HIL3112-06-18'),'1995':('snap-1995','1995-03-20','ast-5290','HIL4316-06-21')}
for k,y in enumerate(['1976','1984','1995']):
    c=cnt[y]; n=c['built']+c['vacant']+c['unclear']+c['not_observed']; m=M[y]; s=SN[y]
    C.append({'id':'clm-%d'%(7201+k),'recorded_on':'2026-12-17','recorded_by':'Hattie the Historian (research bot)','conflict_refs':['cfl-7201'] if y in ('1976','1984') else [],
      'subject':'plc-0004','predicate':'lot_buildout_count',
      'value':'%s: %d parcels read as built, %d vacant, %d unclear (of %d parcels with their own footprint; 140 condo unit records excluded). Built parcels therefore lie between %d and %d.'%(s[0],c['built'],c['vacant'],c['unclear'],n,c['built'],c['built']+c['unclear']),
      'start':s[1],'end':None,'precision':'day','evidence_class':'interpretation','confidence':'inferred','source_refs':['src-0095','src-5201'],
      'citation':'research/datasets/timeline/lot-buildout.csv (status_%s); FDOT frame %s (%s); method in decisions/ADR-5201-lot-buildout-method.md'%(y,s[3],s[2]),
      'notes':'Model trained on %d visually read parcels (leave-one-out agreement %.0f%%; %.0f%% on the %.0f%% of parcels with a confident score). Every vacant call was checked by eye. Today\'s parcel lines, not historic lots. 28 parcels over 3,000 m2 are left unclear.'%(m['n'],m['loo_acc']*100,m['loo_acc_confident']*100,m['confident_share']*100)})
dumpi(p,C)
# main assets ast-0058
p=R/'catalog/assets.json'; A=json.load(open(p))
a=next(x for x in A if x['id']=='ast-0058')
a['url']='https://digitalcommons.usf.edu/gandy_street/1983'
a['repository_identifier']='gandy_street/1983 (Digital Commons article number); physical collection box 12'
a['date_assessment']='USF gives Creation Date 1960 and Time Period circa 1960s; USF stores circa dates as 1 January; treat as approximate year.'
a['notes']='Not committed. URL corrected 2026-12-17 (72xx): gandy_street/2982 is "Exterior of Fife Florida Electric Supply Building, I"; article 1983 carries this title (checked 2026-12-17). The earlier file number Gandy_2012_0991 was not shown on the article page and is not re-verified.'
dumpi(p,A)
# main events and claims: D. P. Davis story sources
p=R/'catalog/events.json'; E=json.load(open(p))
assert not any(x['id'] in ('evt-7201','evt-7202') for x in E)
e=next(x for x in E if x['id']=='evt-0024')
for s in ['src-8211','src-8212','src-8214']:
    if s not in e['source_refs']: e['source_refs'].append(s)
for s in ['clm-8215','clm-8216','clm-8221','clm-8224']:
    if s not in e['claim_refs']: e['claim_refs'].append(s)
E.append({'id':'evt-7201','title':'D. P. Davis sails from New York aboard the Majestic','start':'1926-10-09','end':'1926-10-10','precision':'day','source_refs':['src-8213','src-8212','src-8214'],'claim_refs':['clm-8212','clm-8213'],'place_refs':[]})
E.append({'id':'evt-7202','title':'Elizabeth Davis, George R. Davis and Le Roy Delaney reach New York aboard the Berengaria','start':'1926-10-29','end':'1926-10-30','precision':'day','source_refs':['src-8216'],'claim_refs':['clm-8226'],'place_refs':[]})
dumpi(p,E)
p=R/'catalog/claims.json'; CL=json.load(open(p))
c=next(x for x in CL if x['id']=='clm-0083')
if 'cfl-8211' not in c['conflict_refs']: c['conflict_refs'].append('cfl-8211')
c['notes']=((c['notes']+' ') if c['notes'] else '')+'See stories/catalog clm-8215 and clm-8216 (72xx cross-reference): Kite-Powell (src-8212) gives 12 Oct; Chirnside (src-8211) and the AP account (src-8214) put the alarm early on Wednesday 13 Oct. Keep the range.'
dumpi(p,CL)
p=R/'catalog/people.json'; P=json.load(open(p))
pp=next(x for x in P if x['id']=='per-0001')
pp['notes']=pp['notes']+' Voyage and loss: sailed New York 9 Oct 1926 (evt-7201); lost overboard in the night of 12 to 13 Oct, date in conflict (cfl-8211, evt-0024); family returned on the Berengaria 29 Oct (evt-7202). Detail in stories/catalog (src-8211 to src-8216).'
dumpi(p,P)
# snapshots
p=D/'snapshots.csv'; S=list(csv.DictReader(open(p))); sf=list(S[0].keys())
G={g['asset_ref']:g for g in csv.DictReader(open(D/'georeference-control.csv'))}
for s in S:
    if s['snapshot_id']=='snap-1938-39':
        c=cnt['1938']; s['buildings']=s['buildings'].replace('276 built, 1143 vacant, 567 unclear','%d built, %d vacant, %d unclear'%(c['built'],c['vacant'],c['unclear']))
        assert '%d built'%c['built'] in s['buildings']
    for y,(sid,dt,aid,fr) in SN.items():
        if s['snapshot_id']==sid:
            c=cnt[y]; g=G[aid]
            s['readiness']='georeferenced and counted (frame %s, LOO %s m)'%(fr,g['leave_one_out_rms_m'])
            s['best_assets']=aid+'; see fdot-aplus-frames.csv'
            s['buildings']='Lot build-out %s: %d built, %d vacant, %d unclear of 1986 parcels (interpretation; lot-buildout.csv). Frame %s covers the whole island. Vacant calls all checked by eye.'%(y,c['built'],c['vacant'],c['unclear'],fr)
with open(p,'w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=sf); w.writeheader(); w.writerows(S)
# imagery-by-period status
p=D/'imagery-by-period.csv'; I=list(csv.DictReader(open(p))); itf=list(I[0].keys())
fl={'1976-01-09':'HIL1774-07-20','1984-04-24':'HIL3112-06-18','1995-03-20':'HIL4316-06-21'}
hit=0
for r in I:
    if r[itf[1]] in fl and 'FDOT' in r[itf[3]]:
        st=[k for k in itf if r[k]=='downloaded to box']
        for k in st: r[k]='downloaded to box; frame %s georeferenced and read for lot build-out (72xx)'%fl[r[itf[1]]]; hit+=1
print('imagery rows updated',hit)
with open(p,'w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=itf); w.writeheader(); w.writerows(I)
# mismatches
p=D/'lot-buildout-hcpa-mismatches.csv'; MM=list(csv.DictReader(open(p))); mf=list(MM[0].keys()); note=MM[0]['note']
for r in rows:
    for y,(sid,_,_,_) in SN.items():
        if r['status_'+y]=='vacant' and r['hcpa_year_built'] and int(r['hcpa_year_built'])<int(y):
            MM.append({'parcel_id':r['parcel_id'],'site_address':r['site_address'],'snapshot_id':sid,'aerial_status':'vacant','aerial_confidence':r['confidence_'+y],'aerial_method':r['method_'+y],'hcpa_year_built':r['hcpa_year_built'],'conflict_ref':'cfl-5203','note':note})
            print('mismatch',r['parcel_id'],r['site_address'],y,r['hcpa_year_built'])
with open(p,'w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=mf); w.writeheader(); w.writerows(MM)
