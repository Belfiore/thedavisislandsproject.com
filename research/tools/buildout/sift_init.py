import cv2,numpy as np,json,sys
src,ref,Href,out=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4]
sc=float(sys.argv[5]) if len(sys.argv)>5 else 0.25
rsc=float(sys.argv[6]) if len(sys.argv)>6 else 0.25
A=cv2.imread(src,0); B=cv2.imread(ref,0)
a=cv2.resize(A,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA); b=cv2.resize(B,None,fx=rsc,fy=rsc,interpolation=cv2.INTER_AREA)
cl=cv2.createCLAHE(3.0,(8,8)); a=cl.apply(a); b=cl.apply(b)
s=cv2.SIFT_create(nfeatures=20000)
k1,d1=s.detectAndCompute(a,None); k2,d2=s.detectAndCompute(b,None)
m=cv2.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=64)).knnMatch(d1,d2,k=2)
g=[x for x,y in m if x.distance<0.75*y.distance]
p1=np.float32([k1[x.queryIdx].pt for x in g])/sc; p2=np.float32([k2[x.trainIdx].pt for x in g])/rsc
H,mk=cv2.findHomography(p1,p2,cv2.RANSAC,8.0,maxIters=50000)
print(src,'matches',len(g),'inliers',int(mk.sum()))
Hr=np.array(json.load(open(Href))['H']) if Href!='none' else np.eye(3)
json.dump({'H':(Hr@H).tolist()},open(out,'w'))
