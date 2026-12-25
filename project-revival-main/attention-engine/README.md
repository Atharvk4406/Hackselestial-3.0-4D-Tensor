# EduTrack AI attention engine

Run this service before starting a live monitoring session:

```powershell
py -3.12 -m venv --clear .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

Use Python 3.12 for this environment. The pinned MediaPipe release is
0.10.21 because 0.10.30's Windows native library does not expose the `free`
symbol required by its Python binding.

The web app defaults to `ws://localhost:8000/ws/attention`. Frames are decoded in RAM only; the service does not write camera frames to disk.
