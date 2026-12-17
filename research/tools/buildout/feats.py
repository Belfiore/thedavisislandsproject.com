import cv2,numpy as np,json,sys
from shapely.geometry import shape
x0,y1=355950,3091520; RES=0.5
F=json.load(open('../buildout/parcels-utm.geojson'))['features']
import os
out=json.load(open('feats.json')) if os.path.exists('feats.json') else {}
for y in sys.argv[1].split(','):
    W=cv2.imread('w%s_05.png'%y,0); V=cv2.imread('v%s_05.png'%y,0)
    Wf=W.astype(np.float32)
    sig=1.0 if y!='1982' else 2.0
    B=cv2.GaussianBlur(Wf,(0,0),sig)
    gx=cv2.Sobel(B,cv2.CV_32F,1,0); gy=cv2.Sobel(B,cv2.CV_32F,0,1); G=np.sqrt(gx*gx+gy*gy)
    E=cv2.Canny(cv2.GaussianBlur(W,(0,0),sig),40,100)
    # local background: median-ish via big blur
    BG=cv2.blur(Wf,(81,81)); BG2=np.sqrt(np.maximum(cv2.blur(Wf*Wf,(81,81))-BG*BG,1))
    Z=(B-BG)/BG2
    res={}
    for f in F:
        fo=f['properties']['FOLIO']; g=shape(f['geometry']).buffer(-2.0)
        if g.is_empty or g.area<20: g=shape(f['geometry'])
        bx=g.bounds; c0=int((bx[0]-x0)/RES)-1; c1=int((bx[2]-x0)/RES)+2; r0=int((y1-bx[3])/RES)-1; r1=int((y1-bx[1])/RES)+2
        if c0<0 or r0<0 or c1>W.shape[1] or r1>W.shape[0]: continue
        m=np.zeros((r1-r0,c1-c0),np.uint8)
        for gg in (g.geoms if hasattr(g,'geoms') else [g]):
            cv2.fillPoly(m,[np.round(np.array([[(x-x0)/RES-c0,(y1-yy)/RES-r0] for x,yy in gg.exterior.coords])).astype(np.int32)],1)
        mk=m>0
        if V[r0:r1,c0:c1][mk].min()<255 or mk.sum()<40: continue
        w=Wf[r0:r1,c0:c1][mk]; z=Z[r0:r1,c0:c1][mk]
        bright=(Z[r0:r1,c0:c1]>1.0)&mk
        n,lab,st,_=cv2.connectedComponentsWithStats(bright.astype(np.uint8),connectivity=4)
        big=st[1:,4].max()*RES*RES if n>1 else 0
        dark=(Z[r0:r1,c0:c1]<-1.0)&mk
        n2,_,st2,_=cv2.connectedComponentsWithStats(dark.astype(np.uint8),connectivity=4)
        bigd=st2[1:,4].max()*RES*RES if n2>1 else 0
        lv=cv2.Laplacian(B[r0:r1,c0:c1],cv2.CV_32F)[mk]
        res[fo]=[float(w.mean()),float(w.std()),float(E[r0:r1,c0:c1][mk].mean()/255),float(G[r0:r1,c0:c1][mk].mean()),
                 float(bright[mk].mean()),float(big),float(dark[mk].mean()),float(np.percentile(z,95)),float(np.percentile(z,5)),float(mk.sum()*RES*RES),float(bigd),float(np.abs(lv).mean()),float(z.std())]
    out[y]=res; print(y,len(res))
json.dump(out,open('feats.json','w'))
