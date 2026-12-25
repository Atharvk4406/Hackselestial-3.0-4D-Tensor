from collections import deque
class AttentionScorer:
 def __init__(self): self.history={}
 def score_student(self,track_id,yaw,pitch,drowsy,focused):
  raw=15 if drowsy else .45*(100 if abs(yaw)<=22 and -18<=pitch<=22 else 35)+.35*(100 if focused else 45)+20; history=self.history.setdefault(track_id,deque(maxlen=15)); history.append(raw); score=round(sum(history)/len(history),1); return score,('Drowsy' if drowsy or score<30 else 'Distracted' if score<65 else 'Attentive')
