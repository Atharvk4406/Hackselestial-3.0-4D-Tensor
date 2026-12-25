// Webcam-to-FastAPI WebSocket bridge. Frames remain in memory and are sent at 12 FPS only.
import { useCallback, useEffect, useRef, useState } from "react";
import type { SessionReport } from "@/data/types";
import { localIsoDate } from "@/hooks/use-today";
import { bucketSamples } from "@/lib/session-report";
import { addLiveSession } from "@/lib/session-store";

type Status = "attentive" | "distracted" | "drowsy";
type EngineStudent = {
  id: string | number;
  status: string;
  score: number;
  yaw: number;
  pitch: number;
  ear: number;
  bbox: number[];
};
export type StudentView = {
  id: number;
  label: string;
  status: Status;
  sessionPercent: number;
  yaw: number;
  pitch: number;
  ear: number;
  bbox: number[];
};
export type MonitorSnapshot = {
  phase: "off" | "starting" | "live" | "error";
  error: string | null;
  connected: boolean;
  fps: number;
  elapsedSeconds: number;
  students: StudentView[];
  classPercent: number | null;
  gazeOnBoard: number;
  gazeAway: number;
  headFocused: number;
  headTurned: number;
  drowsy: number;
  lowSeconds: number;
  promptVisible: boolean;
  savedSessionId: string | null;
};
const OFF: MonitorSnapshot = {
  phase: "off",
  error: null,
  connected: false,
  fps: 0,
  elapsedSeconds: 0,
  students: [],
  classPercent: null,
  gazeOnBoard: 0,
  gazeAway: 0,
  headFocused: 0,
  headTurned: 0,
  drowsy: 0,
  lowSeconds: 0,
  promptVisible: false,
  savedSessionId: null,
};
type Run = {
  cancelled: boolean;
  stream: MediaStream | null;
  socket: WebSocket | null;
  timer: number;
  started: Date;
  startedMs: number;
  samples: (number | null)[];
  lastSecond: number;
  classPercent: number | null;
  lowSince: number | null;
  batchId: string;
  blur: "all" | "faces" | "none";
  showIds: boolean;
};

function draw(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  students: StudentView[],
  blur: Run["blur"],
  showIds: boolean,
) {
  const w = video.videoWidth,
    h = video.videoHeight,
    ctx = canvas.getContext("2d");
  if (!ctx || !w || !h) return;
  canvas.width = w;
  canvas.height = h;
  if (blur === "all") {
    ctx.filter = "blur(18px)";
    ctx.drawImage(video, -8, -8, w + 16, h + 16);
    ctx.filter = "none";
  } else ctx.drawImage(video, 0, 0, w, h);
  for (const student of students) {
    // A malformed response must not crash the live camera view.
    const [x = 0, y = 0, bw = 0, bh = 0] = student.bbox;
    if (blur === "faces") {
      ctx.filter = "blur(14px)";
      ctx.drawImage(video, x, y, bw, bh, x, y, bw, bh);
      ctx.filter = "none";
    }
    const colour =
      student.status === "attentive"
        ? "#1c9a70"
        : student.status === "drowsy"
          ? "#d28a00"
          : "#d84747";
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2, w / 320);
    ctx.strokeRect(x, y, bw, bh);
    const text = `${showIds ? student.label + " " : ""}${student.status} · yaw ${student.yaw}° · pitch ${student.pitch}° · EAR ${student.ear}`;
    ctx.font = `${Math.max(11, w / 58)}px sans-serif`;
    const tw = ctx.measureText(text).width + 10;
    ctx.fillStyle = colour;
    ctx.fillRect(x, Math.max(0, y - 22), tw, 20);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x + 5, Math.max(14, y - 8));
  }
}

export function useAttentionMonitor(
  batchId: string,
  blur: Run["blur"],
  showIds: boolean,
  serverUrl: string,
) {
  const videoRef = useRef<HTMLVideoElement>(null),
    canvasRef = useRef<HTMLCanvasElement>(null),
    runRef = useRef<Run | null>(null);
  const [snapshot, setSnapshot] = useState<MonitorSnapshot>(OFF);
  const end = useCallback((run: Run) => {
    run.cancelled = true;
    window.clearInterval(run.timer);
    run.socket?.close();
    run.stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    if (runRef.current === run) runRef.current = null;
    const readings = run.samples.filter((x) => x !== null);
    if (!readings.length) return null;
    const report: SessionReport = {
      id: `live-${run.started.getTime()}`,
      batchId: run.batchId,
      date: localIsoDate(run.started),
      startMinute: run.started.getHours() * 60 + run.started.getMinutes(),
      intervalSeconds: 5,
      attention: bucketSamples(run.samples, 5),
      source: "live",
    };
    addLiveSession(report);
    return report.id;
  }, []);
  const start = useCallback(async () => {
    if (runRef.current) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(serverUrl);
    } catch {
      setSnapshot({ ...OFF, phase: "error", error: "Enter a valid WebSocket server URL." });
      return;
    }
    const run: Run = {
      cancelled: false,
      stream: null,
      socket,
      timer: 0,
      started: new Date(),
      startedMs: performance.now(),
      samples: [],
      lastSecond: performance.now(),
      classPercent: null,
      lowSince: null,
      batchId,
      blur,
      showIds,
    };
    runRef.current = run;
    setSnapshot({ ...OFF, phase: "starting" });
    socket.onerror = () => {
      if (!run.cancelled)
        setSnapshot({
          ...OFF,
          phase: "error",
          error:
            "Could not connect to the attention engine. Start FastAPI on port 8000 and try again.",
        });
    };
    socket.onclose = () => {
      if (!run.cancelled) setSnapshot((s) => ({ ...s, connected: false }));
    };
    socket.onmessage = (event) => {
      if (run.cancelled) return;
      const data = JSON.parse(event.data);
      const students: StudentView[] = (data.students || []).map((s: EngineStudent) => ({
        id: Number(String(s.id).replace("#", "")),
        label: s.id,
        status: String(s.status).toLowerCase() as Status,
        sessionPercent: s.score,
        yaw: s.yaw,
        pitch: s.pitch,
        ear: s.ear,
        bbox: s.bbox,
      }));
      run.classPercent = data.class_attention_pct;
      const now = performance.now();
      if (run.classPercent !== null) {
        if (run.classPercent < 60) run.lowSince ??= now;
        else run.lowSince = null;
      }
      const video = videoRef.current,
        canvas = canvasRef.current;
      if (video && canvas) draw(canvas, video, students, run.blur, run.showIds);
      setSnapshot({
        phase: "live",
        error: null,
        connected: true,
        fps: data.fps || 0,
        elapsedSeconds: Math.floor((now - run.startedMs) / 1000),
        students,
        classPercent: run.classPercent,
        gazeOnBoard: data.attentive_count || 0,
        gazeAway: data.distracted_count || 0,
        headFocused: students.filter((s) => Math.abs(s.yaw) <= 22).length,
        headTurned: students.filter((s) => Math.abs(s.yaw) > 22).length,
        drowsy: data.drowsy_count || 0,
        lowSeconds: run.lowSince ? Math.floor((now - run.lowSince) / 1000) : 0,
        promptVisible: Boolean(data.low_attention_alert),
        savedSessionId: null,
      });
    };
    try {
      run.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const video = videoRef.current;
      if (!video) throw new Error("Video element unavailable");
      video.srcObject = run.stream;
      await video.play();
    } catch {
      const cancelled = run.cancelled;
      end(run);
      if (!cancelled)
        setSnapshot({
          ...OFF,
          phase: "error",
          error: "Camera access was not available. Allow camera permission and try again.",
        });
      return;
    }
    run.timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || run.cancelled || socket.readyState !== WebSocket.OPEN || video.readyState < 2)
        return;
      const frame = document.createElement("canvas");
      frame.width = video.videoWidth;
      frame.height = video.videoHeight;
      frame.getContext("2d")?.drawImage(video, 0, 0);
      socket.send(frame.toDataURL("image/jpeg", 0.72));
      const now = performance.now();
      if (now - run.lastSecond >= 1000) {
        run.lastSecond = now;
        run.samples.push(run.classPercent);
      }
    }, 1000 / 12);
  }, [batchId, blur, end, serverUrl, showIds]);
  const stop = useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    setSnapshot({ ...OFF, savedSessionId: end(run) });
  }, [end]);
  useEffect(
    () => () => {
      if (runRef.current) end(runRef.current);
    },
    [end],
  );
  return {
    snapshot,
    videoRef,
    canvasRef,
    start,
    stop,
    dismissPrompt: () => setSnapshot((s) => ({ ...s, promptVisible: false })),
  };
}
