
import json, urllib.request, time, csv, os, sys
os.chdir('/workspace/davis-islands/work/storms')
base=csv.DictReader(open('/workspace/davis-islands/repo-storms/research/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv'))
folios=set(r['folio'] for r in base)
raw=json.load(open('/workspace/davis-islands/work/batch3/parcels_raw.json'))
feats=raw if isinstance(raw,list) else raw['features']
todo=[(f['attributes']['FOLIO'], f['attributes']['STRAP'], f['attributes']['SITE_ADDR']) for f in feats if f['attributes']['FOLIO'] in folios]
done=set()
if os.path.exists('hcpa_parceldata.jsonl'):
    for l in open('hcpa_parceldata.jsonl'): done.add(json.loads(l)['folio'])
print(len(todo),'todo',len(done),'done', flush=True)
out=open('hcpa_parceldata.jsonl','a')
import threading
from concurrent.futures import ThreadPoolExecutor
lock=threading.Lock()
def work(args):
    i,(fo,strap,addr)=args
    u='https://gis.hcpafl.org/CommonServices/property/search/ParcelData?pin='+strap
    for attempt in range(3):
        try:
            d=json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 DavisIslandsProject research'}),timeout=60).read()); break
        except Exception as e:
            d={'error':str(e)}; time.sleep(5)
    for k in ('owner','mailingAddress','salesHistory','streetLevelURL','trimNotice'): d.pop(k,None)
    rec={'folio':fo,'strap':strap,'site_addr':addr,'permitInfo':d.get('permitInfo'),'landUse':d.get('landUse'),'propertyCard':d.get('propertyCard'),'buildings_summary':[{'card':b.get('cardNumber'),'yearBuilt':b.get('yearBuilt'),'effYear':b.get('effectiveYear'),'type':b.get('type') or b.get('buildingType')} for b in (d.get('buildings') or [])],'error':d.get('error')}
    with lock:
        out.write(json.dumps(rec)+'\n'); out.flush()
    if i%200==0: print(i, flush=True)
with ThreadPoolExecutor(6) as ex:
    list(ex.map(work, [(i,t) for i,t in enumerate(todo) if t[0] not in done]))
print('DONE', flush=True)
