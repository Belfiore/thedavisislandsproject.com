import cv2,numpy as np,json
S=np.diag([2,2,1.0])
for name,src,hj in [('1976','HIL1774-07-20.png','H1976.json'),('1984','HIL3112-06-18.png','H1984.json'),('1995','HIL4316-06-21.png','H1995.json')]:
    A=cv2.imread(src,0); H0=np.array(json.load(open(hj))['H']); H=S@H0
    print(name,'gsd m/px of source', round(float(np.sqrt(abs(np.linalg.det((H0/H0[2,2])[:2,:2])))),3))
    W=cv2.warpPerspective(A,H,(3940,7740),flags=cv2.INTER_CUBIC)
    V=cv2.warpPerspective(np.full(A.shape,255,np.uint8),H,(3940,7740),flags=cv2.INTER_NEAREST)
    cv2.imwrite('w%s_05.png'%name,W); cv2.imwrite('v%s_05.png'%name,V)
