import cv2,numpy as np,json,sys,random
from shapely.geometry import shape
x0,y1=355950,3091520; RES=0.5
ids=json.load(open(sys.argv[1])); years=sys.argv[2].split(','); out=sys.argv[3]
F={f['properties']['FOLIO']:f for f in json.load(open('../buildout/parcels-utm.geojson'))['features']}
W={y:cv2.imread('w%s_05.png'%y,0) for y in years}
CH=int(__import__("os").environ.get("CH","210")); tiles=[]
for i,fo in enumerate(ids):
    g=shape(F[fo]['geometry']); bx=g.bounds; m=15
    c0=int((bx[0]-m-x0)/RES); c1=int((bx[2]+m-x0)/RES); r0=int((y1-bx[3]-m)/RES); r1=int((y1-bx[1]+m)/RES)
    row=[]
    for y in years:
        c=W[y][r0:r1,c0:c1]; f=CH/c.shape[0]
        c=cv2.cvtColor(cv2.resize(c,None,fx=f,fy=f,interpolation=cv2.INTER_CUBIC),cv2.COLOR_GRAY2BGR)
        for gg in (g.geoms if hasattr(g,'geoms') else [g]):
            pts=np.array([[((x-x0)/RES-c0)*f,((y1-yy)/RES-r0)*f] for x,yy in gg.exterior.coords],np.int32)
            cv2.polylines(c,[pts],True,(0,0,255),1)
        row.append(c); row.append(np.zeros((CH,3,3),np.uint8))
    t=np.hstack(row); t=cv2.copyMakeBorder(t,14,4,2,2,cv2.BORDER_CONSTANT)
    cv2.putText(t,str(i),(3,11),0,0.4,(0,255,255),1); tiles.append(t)
cols=int(sys.argv[4]) if len(sys.argv)>4 else 4
wmax=max(t.shape[1] for t in tiles); tiles=[cv2.copyMakeBorder(t,0,0,0,wmax-t.shape[1],cv2.BORDER_CONSTANT) for t in tiles]
rows=[np.hstack(tiles[k:k+cols]+[np.zeros_like(tiles[0])]*(cols-len(tiles[k:k+cols]))) for k in range(0,len(tiles),cols)]
cv2.imwrite(out,np.vstack(rows),[cv2.IMWRITE_JPEG_QUALITY,78])
