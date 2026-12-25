import base64, time, os, urllib.request
import cv2, mediapipe as mp, numpy as np
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from mediapipe.tasks.python import BaseOptions, vision
from modules.face_tracker import CentroidTracker
from modules.head_pose import estimate_head_pose
from modules.gaze_drowsiness import GazeDrowsinessAnalyzer
from modules.attention_scorer import AttentionScorer

MODEL_PATH = "face_landmarker.task"
MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task"
if not os.path.exists(MODEL_PATH): urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
app = FastAPI(title="EduTrack AI Attention Engine")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
landmarker = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=MODEL_PATH), running_mode=vision.RunningMode.IMAGE, num_faces=10))
@app.get("/")
def health(): return {"status": "online", "retention": "frames processed in RAM only"}
@app.websocket("/ws/attention")
async def attention(websocket: WebSocket):
  await websocket.accept(); tracker, gaze, scorer, previous, low_since = CentroidTracker(), GazeDrowsinessAnalyzer(), AttentionScorer(), time.time(), None
  try:
    while True:
      payload = (await websocket.receive_text()).split(",", 1)[-1]; frame = cv2.imdecode(np.frombuffer(base64.b64decode(payload), np.uint8), cv2.IMREAD_COLOR)
      if frame is None: continue
      h, w = frame.shape[:2]; result = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)))
      detections = [{"bbox": [max(0, int(min(p.x for p in points) * w)), max(0, int(min(p.y for p in points) * h)), int((max(p.x for p in points) - min(p.x for p in points)) * w), int((max(p.y for p in points) - min(p.y for p in points)) * h)], "landmarks": points} for points in (result.face_landmarks or [])]
      students=[]; counts={"Attentive": 0, "Distracted": 0, "Drowsy": 0}
      for item in tracker.update(detections):
        yaw, pitch, _ = estimate_head_pose(item["landmarks"], w, h); ear, drowsy, focused = gaze.analyze(item["landmarks"], item["track_id"]); score, status = scorer.score_student(item["track_id"], yaw, pitch, drowsy, focused); counts[status] += 1
        students.append({"id": f"#{item['track_id']:02d}", "bbox": item["bbox"], "status": status, "yaw": yaw, "pitch": pitch, "ear": ear, "score": score})
      total=len(students); percentage=round(counts["Attentive"] / total * 100) if total else 0; now=time.time(); low_since = (low_since or now) if total and percentage < 60 else None
      await websocket.send_json({"fps": round(1 / max(now - previous, .00001)), "class_attention_pct": percentage, "total_faces": total, "attentive_count": counts["Attentive"], "distracted_count": counts["Distracted"], "drowsy_count": counts["Drowsy"], "low_attention_alert": bool(low_since and now-low_since >= 10), "students": students}); previous=now
  except WebSocketDisconnect: pass
