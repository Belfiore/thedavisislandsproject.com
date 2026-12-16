
import numpy as np, tifffile, json, heapq, csv, os, zlib, struct
os.chdir('/workspace/davis-islands/work/storms')
from pyproj import Transformer
def load(fn):
    tf=tifffile.TiffFile(fn); p=tf.pages[0]
    a=p.asarray().astype('float32')
    tags=p.tags
    scale=tags['ModelPixelScaleTag'].value; tie=tags['ModelTiepointTag'].value
    nod=tags.get('GDAL_NODATA'); nod=float(nod.value) if nod else None
    return a, scale, tie, nod
A,sA,tA,nA=load('dem1m_x35y309.tif'); B,sB,tB,nB=load('dem1m_x35y310.tif')
print(A.shape,sA[:2],tA[3:5],nA,B.shape,tB[3:5])
t=Transformer.from_crs(4326,26917,always_xy=True)
x0,y0=t.transform(-82.4700,27.9020); x1,y1=t.transform(-82.4395,27.9450)
x0,y0,x1,y1=[round(v) for v in (x0,y0,x1,y1)]
W=x1-x0; H=y1-y0
mos=np.full((H,W),np.nan,dtype='float32')
for a,s,tie,nod in [(A,sA,tA,nA),(B,sB,tB,nB)]:
    ox,oy=tie[3],tie[4]; res=s[0]
    if nod is not None: a=np.where(a==nod,np.nan,a)
    a=np.where(a<-1000,np.nan,a)
    # row r covers y = oy - r*res ; col c covers x = ox + c*res
    c0=int(round((x0-ox)/res)); r0=int(round((oy-y1)/res))
    rr=slice(max(r0,0),min(r0+H,a.shape[0])); cc=slice(max(c0,0),min(c0+W,a.shape[1]))
    sub=a[rr,cc]
    if sub.size==0: continue
    dr=rr.start-r0; dc=cc.start-c0
    tgt=mos[dr:dr+sub.shape[0], dc:dc+sub.shape[1]]
    m=np.isnan(tgt); tgt[m]=sub[m]
print('mosaic',mos.shape,np.nanmin(mos),np.nanmax(mos),np.isnan(mos).mean())
# 2 m mean
h2=H//2; w2=W//2
m2=np.nanmean(mos[:h2*2,:w2*2].reshape(h2,2,w2,2),axis=(1,3))
ft=m2*3.28084
np.save('dem2m_ft_navd88.npy',ft)
json.dump(dict(crs='EPSG:26917 (NAD83 / UTM 17N)',x0=x0,y1=y1,res=2.0,w=w2,h=h2,units='ft NAVD88',source='USGS 3DEP 1 m DEM FL_HillsboroughPinellas_B24 tiles x35y309,x35y310 (lidar 2025-01-08 to 2025-01-30)'),open('dem2m_meta.json','w'))
# priority flood threshold
H2,W2=ft.shape
thr=np.full((H2,W2),np.inf,dtype='float32')
elev=np.where(np.isnan(ft),-99,ft)  # nodata treated as water
heap=[]
seed=(elev<1.0)  # water / near water cells (hydro-flattened bay ~0 ft)
seed[0,:]=True; seed[-1,:]=True; seed[:,0]=True; seed[:,-1]=True
ys,xs=np.nonzero(seed)
for y,x in zip(ys.tolist(),xs.tolist()):
    v=float(max(elev[y,x],-99)); thr[y,x]=v; heap.append((v,y,x))
heapq.heapify(heap)
done=np.zeros((H2,W2),bool)
while heap:
    v,y,x=heapq.heappop(heap)
    if done[y,x]: continue
    done[y,x]=True
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        ny,nx=y+dy,x+dx
        if 0<=ny<H2 and 0<=nx<W2 and not done[ny,nx]:
            nv=max(v,float(elev[ny,nx]))
            if nv<thr[ny,nx]:
                thr[ny,nx]=nv; heapq.heappush(heap,(nv,ny,nx))
np.save('flood_threshold_2m_ft.npy',thr)
print('threshold done')
