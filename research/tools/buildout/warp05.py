import cv2,numpy as np,json
x0,y1=355950,3091520
S=np.diag([2,2,1.0])
for name,src,hj in [('1938','../buildout/m1938_utm075.png','H38m.json'),('1957','f1957_4T_64.png','H64.json'),('1982','f1982_182_52.png','H82.json')]:
    A=cv2.imread(src,0); H=S@np.array(json.load(open(hj))['H'])
    W=cv2.warpPerspective(A,H,(3940,7740),flags=cv2.INTER_CUBIC)
    V=cv2.warpPerspective(np.full(A.shape,255,np.uint8),H,(3940,7740),flags=cv2.INTER_NEAREST)
    cv2.imwrite('w%s_05.png'%name,W); cv2.imwrite('v%s_05.png'%name,V); print(name)
