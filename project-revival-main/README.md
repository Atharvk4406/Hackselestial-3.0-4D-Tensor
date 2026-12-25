# EduTrack AI — Saraswati Coaching Classes

Consent-first classroom attention monitoring for a client demonstration.

## Web dashboard

```powershell
npm install
npm run dev
```

Open `http://localhost:5173/login`; choose **Sign in as Meera Joshi** for the fastest demo. If the optional API is not running, sign-in, classes, privacy settings, consent records, and class-level session reports stay in browser local storage. No hosted service is required for the dashboard demo.

### Recommended demo flow

1. Sign in as Meera Joshi.
2. Open **Active Classes**, then choose **Live Monitor** for a class.
3. In **Privacy & Consent**, log consent before enabling a camera.
4. Start the attention engine below, return to Live Monitor, allow camera permission, and start the session.
5. Stop the session and open **Session Reports** to show the class-level timeline and export options.

The system is a teaching aid: it estimates visible attention signals (face direction, eye closure and head pose), not a student's thoughts. Camera frames are processed in memory and are not saved; reports keep class-level figures only.

## Attention engine

In another terminal:

```powershell
cd attention-engine
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

Live Monitor connects to `ws://localhost:8000/ws/attention` by default; adjust it in the toolbar when needed. It sends camera frames at 12 FPS and the engine processes them only in RAM. Stopping a session saves its timeline; reports offer CSV and PDF export.

## Run the full local system

With Docker Desktop running, use this project folder in the Codex terminal:

```powershell
docker compose up --build
```

This starts PostgreSQL on `5432`, the FastAPI/PostgreSQL API on `8001`, and the attention engine on `8000`. Then run `npm run dev` for the dashboard. The seeded administrator is `meera.joshi@saraswaticoaching.in` with password `demo1234`.
