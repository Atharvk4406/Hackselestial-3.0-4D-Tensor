import math,time
L=[33,160,158,133,153,144]; R=[362,385,387,263,373,380]
def dist(a,b): return math.hypot(a.x-b.x,a.y-b.y)
def ear(points,ids):
 a,b,c,d,e,f=[points[i] for i in ids]; return (dist(b,f)+dist(c,e))/(2*dist(a,d))
class GazeDrowsinessAnalyzer:
 def __init__(self): self.closed={}
 def analyze(self, points, track_id):
  value=round((ear(points,L)+ear(points,R))/2,3); now=time.time(); start=self.closed.setdefault(track_id,now) if value<.21 else self.closed.pop(track_id,None); drowsy=value<.21 and now-start>=1.5
  focused=True
  if len(points)>468:
   width=abs(points[133].x-points[33].x); ratio=(points[468].x-points[33].x)/width if width else .5; focused=.32<=ratio<=.68
  return value,drowsy,focused
