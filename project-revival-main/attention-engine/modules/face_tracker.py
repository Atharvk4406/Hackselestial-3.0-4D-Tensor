import math
class CentroidTracker:
 def __init__(self, max_distance=80, max_disappeared=15): self.next_id=1; self.objects={}; self.disappeared={}; self.max_distance=max_distance; self.max_disappeared=max_disappeared
 def update(self, detections):
  if not detections:
   for key in list(self.disappeared):
    self.disappeared[key]+=1
    if self.disappeared[key]>self.max_disappeared: self.disappeared.pop(key); self.objects.pop(key)
   return []
  centres=[(d['bbox'][0]+d['bbox'][2]/2,d['bbox'][1]+d['bbox'][3]/2) for d in detections]
  if not self.objects:
   for d,c in zip(detections,centres): d['track_id']=self.next_id; self.objects[self.next_id]=c; self.disappeared[self.next_id]=0; self.next_id+=1
   return detections
  used=set()
  for d,c in zip(detections,centres):
   candidates=[(math.dist(c,point), key) for key,point in self.objects.items() if key not in used]; dist,key=min(candidates) if candidates else (9999,None)
   if key is None or dist>self.max_distance: key=self.next_id; self.next_id+=1
   d['track_id']=key; self.objects[key]=c; self.disappeared[key]=0; used.add(key)
  return detections
