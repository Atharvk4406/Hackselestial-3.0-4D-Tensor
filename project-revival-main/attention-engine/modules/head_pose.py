import cv2, numpy as np
POINTS=np.array([(0,0,0),(0,-330,-65),(-225,170,-135),(225,170,-135),(-150,-150,-125),(150,-150,-125)],dtype=np.float64); IDS=[1,152,33,263,61,291]
def estimate_head_pose(landmarks,w,h):
 points=np.array([(landmarks[i].x*w,landmarks[i].y*h) for i in IDS],dtype=np.float64); matrix=np.array([[w,0,w/2],[0,w,h/2],[0,0,1]],dtype=np.float64)
 ok,rotation,_=cv2.solvePnP(POINTS,points,matrix,np.zeros((4,1)),flags=cv2.SOLVEPNP_ITERATIVE)
 if not ok:return 0.,0.,0.
 angles,*_=cv2.RQDecomp3x3(cv2.Rodrigues(rotation)[0]); return round(float(angles[1]),1),round(float(angles[0]),1),round(float(angles[2]),1)
