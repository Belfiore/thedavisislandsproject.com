import csv,json,subprocess,os,cv2,numpy as np
from shapely.geometry import shape
R=list(csv.DictReader(open('/workspace/davis-islands/repo-72xx/research/datasets/timeline/lot-buildout.csv')))
ids=[r['parcel_id'] for r in R if r['band'] in ('A','B') and r['status_1938']=='unclear']
print('A/B unclear',len(ids), {b:sum(1 for r in R if r['band']==b and r['status_1938']=='unclear') for b in 'AB'})
x0,y1=355950,3091520; RES=0.5
F={f['properties']['FOLIO']:f for f in json.load(open('../buildout/parcels-utm.geojson'))['features']}
W=cv2.imread('w1938f20_05.png',0)
cov=[]
for fo in ids:
    c=shape(F[fo]['geometry']).centroid; px=int((c.x-x0)/RES); py=int((y1-c.y)/RES)
    cov.append(bool(0<=py<W.shape[0] and 0<=px<W.shape[1] and W[py,px]>0))
print('in frame 20',sum(cov))
big=[fo for fo in ids if shape(F[fo]['geometry']).area>3000]; print('large parcels',len(big))
json.dump(ids,open('n38.json','w'))
for k in range(0,len(ids),14):
    json.dump(ids[k:k+14],open('sn_%02d.json'%k,'w'))
    subprocess.run(['python3','chips3.py','sn_%02d.json'%k,'1938,1938f20,1957','sn_%03d.jpg'%k,'2'],check=True,env=dict(os.environ,CH='150'))
