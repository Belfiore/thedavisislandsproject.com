import cv2,numpy as np,json,sys
from shapely.geometry import shape, Point
from shapely.ops import unary_union
src,init,out=sys.argv[1],sys.argv[2],sys.argv[3]
searches=[int(s) for s in sys.argv[4].split(',')]
invert=len(sys.argv)>5 and sys.argv[5]=='dark'
x0,y1=355950,3091520
A=cv2.imread(src,0)
j=json.load(open(init))
if 'H' in j: H=np.array(j['H'])
else:
    s=np.float32(j['src']); d=np.float32(j['dst'])
    H=np.vstack([cv2.getAffineTransform(s[:3],d[:3]),[0,0,1]]) if len(s)==3 else cv2.findHomography(s,d,0)[0]
roads=json.load(open('../buildout/roads-utm.geojson'))['features']
R=np.zeros((3870,1970),np.uint8)
for f in roads:
    g=shape(f['geometry'])
    for gg in (g.geoms if hasattr(g,'geoms') else [g]):
        cv2.polylines(R,[np.array([[(x-x0),(y1-y)] for x,y in gg.coords],np.int32)],False,255,7)
RT=cv2.GaussianBlur(R.astype(np.float32),(0,0),2)
P=[shape(f['geometry']) for f in json.load(open('../buildout/parcels-utm.geojson'))['features']]
U=unary_union(P).buffer(20)
nodes=[n for n in json.load(open('../buildout/road-nodes.json')) if n[2]>=3 and U.contains(Point(n[0],n[1]))]
hw=45
log=[]
for S in searches:
    W=cv2.warpPerspective(A,H,(1970,3870)).astype(np.float32)
    if invert: W=255-W
    V=cv2.warpPerspective(np.full(A.shape,255,np.uint8),H,(1970,3870))
    Wb=cv2.GaussianBlur(W,(0,0),1.5)
    srcp=[];dstp=[];ids=[]
    Hi=np.linalg.inv(H)
    for k,n in enumerate(nodes):
        gx,gy=n[0]-x0,y1-n[1]; cx,cy=int(round(gx)),int(round(gy))
        if cx-hw-S<0 or cy-hw-S<0 or cx+hw+S>=1970 or cy+hw+S>=3870: continue
        if V[cy-hw-S:cy+hw+S+1,cx-hw-S:cx+hw+S+1].min()<255: continue
        T=RT[cy-hw:cy+hw+1,cx-hw:cx+hw+1]
        I=Wb[cy-hw-S:cy+hw+S+1,cx-hw-S:cx+hw+S+1]
        M=cv2.matchTemplate(I,T,cv2.TM_CCOEFF_NORMED)
        _,v,_,l=cv2.minMaxLoc(M)
        M2=M.copy(); cv2.circle(M2,l,5,-1,-1); v2=M2.max()
        if v<0.25 or v-v2<0.03: continue
        dx,dy=l[0]-S,l[1]-S
        # image feature at (gx+dx,gy+dy) in warped corresponds to node at (gx,gy)
        p=cv2.perspectiveTransform(np.float32([[[gx+dx,gy+dy]]]),Hi)[0,0]
        srcp.append(p); dstp.append([gx,gy]); ids.append(k)
    srcp=np.float32(srcp); dstp=np.float32(dstp)
    Hn,mask=cv2.findHomography(srcp,dstp,cv2.RANSAC,max(3.0,S/4),maxIters=50000,confidence=0.9999)
    mk=mask.ravel()==1
    pr=cv2.perspectiveTransform(srcp[mk].reshape(-1,1,2),Hn).reshape(-1,2)
    res=np.linalg.norm(pr-dstp[mk],axis=1)
    print('S',S,'matched',len(srcp),'inliers',int(mk.sum()),'RMS %.2f med %.2f p90 %.2f'%(np.sqrt((res**2).mean()),np.median(res),np.percentile(res,90)))
    H=Hn/Hn[2,2]
# final inlier refit + leave-one-out
s_in=srcp[mk]; d_in=dstp[mk]
Hf,_=cv2.findHomography(s_in,d_in,0)
res=np.linalg.norm(cv2.perspectiveTransform(s_in.reshape(-1,1,2),Hf).reshape(-1,2)-d_in,axis=1)
loo=[]
for i in range(len(s_in)):
    m=np.ones(len(s_in),bool); m[i]=False
    h,_=cv2.findHomography(s_in[m],d_in[m],0)
    loo.append(np.linalg.norm(cv2.perspectiveTransform(s_in[i:i+1].reshape(-1,1,2),h).reshape(2)-d_in[i]))
loo=np.array(loo)
# 2nd-order polynomial check
def polyfeat(p):
    x,y=p[:,0]/1000,p[:,1]/1000; return np.stack([np.ones_like(x),x,y,x*x,x*y,y*y],1)
looP=[]
for i in range(len(s_in)):
    m=np.ones(len(s_in),bool); m[i]=False
    F=polyfeat(s_in[m]); cx=np.linalg.lstsq(F,d_in[m,0],rcond=None)[0]; cy=np.linalg.lstsq(F,d_in[m,1],rcond=None)[0]
    f=polyfeat(s_in[i:i+1]); looP.append(np.hypot(f@cx-d_in[i,0],f@cy-d_in[i,1])[0])
looP=np.array(looP)
st={'H':Hf.tolist(),'gcp_count':int(len(s_in)),'rms_m':float(np.sqrt((res**2).mean())),'p90_m':float(np.percentile(res,90)),
    'loo_rms_m':float(np.sqrt((loo**2).mean())),'loo_p90_m':float(np.percentile(loo,90)),'poly2_loo_rms_m':float(np.sqrt((looP**2).mean())),
    'gcp_src_px':s_in.tolist(),'gcp_grid':d_in.tolist(),'gcp_utm':[[float(x0+g[0]),float(y1-g[1])] for g in d_in],
    'method':'street-intersection template matching (City centerlines, 7 m road template) + RANSAC homography'}
print('FINAL gcps',st['gcp_count'],'RMS %.2f p90 %.2f LOO %.2f LOOp90 %.2f poly2LOO %.2f'%(st['rms_m'],st['p90_m'],st['loo_rms_m'],st['loo_p90_m'],st['poly2_loo_rms_m']))
json.dump(st,open(out,'w'))
W=cv2.warpPerspective(A,Hf,(1970,3870))
cv2.imwrite(out.replace('.json','_warp1m.png'),W)
vis=cv2.cvtColor(W,cv2.COLOR_GRAY2BGR); vis[cv2.GaussianBlur(R,(0,0),0.1)>0]=vis[R>0]*0.5+np.array([0,0,127])
cv2.imwrite(out.replace('.json','_ovl.jpg'),cv2.resize(vis,None,fx=0.3,fy=0.3),[cv2.IMWRITE_JPEG_QUALITY,75])
