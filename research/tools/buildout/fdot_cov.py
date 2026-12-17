import cv2,numpy as np,json,glob,os
from shapely.geometry import shape, Polygon
from shapely.ops import unary_union
x0,y1=355950,3091520
U=unary_union([shape(f['geometry']) for f in json.load(open('../buildout/parcels-utm.geojson'))['features'] if shape(f['geometry']).area>1])
B=cv2.imread('H82_warp1m.png',0); rs=0.5
b=cv2.resize(B,None,fx=rs,fy=rs,interpolation=cv2.INTER_AREA); cl=cv2.createCLAHE(3.0,(8,8)); b=cl.apply(b)
s=cv2.SIFT_create(nfeatures=30000); k2,d2=s.detectAndCompute(b,None)
out={}
for f in sorted(glob.glob('../aplus/s3/*.png')):
    nm=os.path.basename(f)[:-4]; A=cv2.imread(f,0)
    if A is None: continue
    best=None
    for sc in [0.5,0.75,1.0]:
        a=cl.apply(cv2.resize(A,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA))
        k1,d1=s.detectAndCompute(a,None)
        if d1 is None or len(k1)<10: continue
        m=cv2.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=50)).knnMatch(d1,d2,k=2)
        g=[x for x,y in m if x.distance<0.75*y.distance]
        if len(g)<8: continue
        p1=np.float32([k1[x.queryIdx].pt for x in g])/sc; p2=np.float32([k2[x.trainIdx].pt for x in g])/rs
        H,mk=cv2.findHomography(p1,p2,cv2.RANSAC,6.0,maxIters=20000)
        if H is None: continue
        n=int(mk.sum())
        if best is None or n>best[0]: best=(n,H)
    if best is None or best[0]<12: out[nm]={'inliers':0 if best is None else best[0],'island_cover':0.0}; print(nm,'no'); continue
    n,H=best; h,w=A.shape
    c=cv2.perspectiveTransform(np.float32([[[0,0]],[[w,0]],[[w,h]],[[0,h]]]),H).reshape(-1,2)
    poly=Polygon([(x0+x,y1-y) for x,y in c])
    cov=U.intersection(poly).area/U.area if poly.is_valid else 0
    # ground sample distance of s3 px, then full-res
    gsd=np.sqrt(abs(np.linalg.det(H[:2,:2])))
    out[nm]={'inliers':n,'island_cover':round(cov,3),'H_s3_to_grid':H.tolist(),'gsd_s3_m':round(float(gsd),2),'gsd_full_m_est':round(float(gsd)/8,2)}
    print(nm,n,round(cov,2),round(gsd/8,2))
json.dump(out,open('fdot_cov.json','w'))
