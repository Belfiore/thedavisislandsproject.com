import cv2,sys
img,out,x0,y0,x1,y1,f,step=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:9])
a=cv2.imread(img,0)[int(y0):int(y1),int(x0):int(x1)]
s=cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_AREA); s=cv2.cvtColor(s,cv2.COLOR_GRAY2BGR)
import math
v=math.ceil(x0/step)*step
while v<x1:
    X=int((v-x0)*f); cv2.line(s,(X,0),(X,s.shape[0]),(0,0,255),1); cv2.putText(s,str(int(v)),(X+2,10),0,0.33,(0,255,255),1); v+=step
v=math.ceil(y0/step)*step
while v<y1:
    Y=int((v-y0)*f); cv2.line(s,(0,Y),(s.shape[1],Y),(0,0,255),1); cv2.putText(s,str(int(v)),(2,Y+10),0,0.33,(0,255,255),1); v+=step
cv2.imwrite(out,s,[cv2.IMWRITE_JPEG_QUALITY,80])
