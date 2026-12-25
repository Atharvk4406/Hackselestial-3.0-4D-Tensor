// Live Monitor: pick a class, start the camera and watch class attention while teaching.
// All the camera work happens in src/components/monitor/use-attention-monitor.ts.
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Video, VideoOff } from "lucide-react";
import { useState } from "react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { AttentionGauge } from "@/components/monitor/AttentionGauge";
import { EngagementBreakdown } from "@/components/monitor/EngagementBreakdown";
import { LiveFeed } from "@/components/monitor/LiveFeed";
import { StudentTimeline } from "@/components/monitor/StudentTimeline";
import { TeachingAidPrompt } from "@/components/monitor/TeachingAidPrompt";
import { useAttentionMonitor } from "@/components/monitor/use-attention-monitor";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_CLASS_ID } from "@/data/batches";
import { useBatches } from "@/lib/batch-store";
import { pageHead } from "@/lib/page-head";
import { cameraUnlocked } from "@/lib/privacy";
import { setPrivacySetting, usePrivacyState } from "@/lib/privacy-store";

export const Route = createFileRoute("/_owner/live-monitor")({
  // "?class=b3" in the address opens the monitor on that class.
  validateSearch: (search: Record<string, unknown>): { class?: string } => {
    const value = search["class"];
    return typeof value === "string" ? { class: value } : {};
  },
  head: () =>
    pageHead(
      "Live Monitor",
      "Watch class attention live during a lecture, with anonymous on-device camera analysis.",
    ),
  component: LiveMonitorPage,
});

function LiveMonitorPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const batches = useBatches();
  const batch =
    batches.find((item) => item.id === search.class) ??
    batches.find((item) => item.id === DEFAULT_CLASS_ID) ??
    batches[0];
  const [serverUrl, setServerUrl] = useState(() =>
    typeof window === "undefined"
      ? "ws://localhost:8000/ws/attention"
      : (localStorage.getItem("edutrack.server-url") ?? "ws://localhost:8000/ws/attention"),
  );

  // Anonymized Mode blurs the whole picture. With it off, the teacher chooses whether faces are blurred.
  const [anonymized, setAnonymized] = useState(true);
  // Both that choice and the student-number choice are shared with the Privacy & Consent page.
  const { settings, consent } = usePrivacyState();
  const blur = anonymized ? "all" : settings.blurFaces ? "faces" : "none";
  // The camera stays locked until every consent form for the class is in.
  const unlocked = cameraUnlocked(consent.find((record) => record.batchId === batch?.id));

  const { snapshot, videoRef, canvasRef, start, stop, dismissPrompt } = useAttentionMonitor(
    batch?.id ?? "",
    blur,
    !settings.aggregateOnly,
    serverUrl,
  );
  const live = snapshot.phase === "live";
  const busy = live || snapshot.phase === "starting";

  return (
    <>
      <h1 className="sr-only">Live Monitor</h1>

      {/* Control bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <Label htmlFor="server-url" className="text-xs">
            Server URL
          </Label>
          <input
            id="server-url"
            value={serverUrl}
            disabled={busy}
            onChange={(event) => {
              setServerUrl(event.target.value);
              if (typeof window !== "undefined")
                localStorage.setItem("edutrack.server-url", event.target.value);
            }}
            className="h-9 w-64 rounded-md border bg-background px-2 text-xs"
          />
        </div>
        <Select
          value={batch?.id ?? ""}
          disabled={busy}
          onValueChange={(id) => navigate({ to: ".", search: { class: id }, replace: true })}
        >
          <SelectTrigger aria-label="Class" className="h-9 w-full @xl:w-72">
            {/* The name is written out here so it shows before the list has loaded. */}
            <SelectValue placeholder="Choose a class">{batch?.name}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {batches.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {busy ? (
          <Button variant="outline" size="sm" className="h-9" onClick={stop}>
            <VideoOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Stop live camera
          </Button>
        ) : (
          <Button size="sm" className="h-9" disabled={!unlocked} onClick={() => void start()}>
            <Video className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Start live camera
          </Button>
        )}

        <StatusBadge tone={snapshot.connected ? "success" : "danger"} className="py-1">
          <span data-testid="fps">
            {live
              ? `Connected • ${snapshot.fps} FPS`
              : snapshot.phase === "starting"
                ? "Starting…"
                : "Disconnected"}
          </span>
        </StatusBadge>

        <div className="flex min-w-0 items-center gap-2 @2xl:ml-auto">
          <Switch id="anonymized-mode" checked={anonymized} onCheckedChange={setAnonymized} />
          <Label
            htmlFor="anonymized-mode"
            className="flex min-w-0 items-center gap-1.5 text-xs font-normal leading-snug"
          >
            <ShieldCheck
              className="size-4 shrink-0 text-success"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              <span className="font-medium">Anonymized Mode:</span> Local Processing Only • DPDP Act
              Compliant
            </span>
          </Label>
        </div>
      </div>

      {!unlocked && !busy && (
        <p className="mt-3 rounded-md border border-l-4 border-l-warning bg-card px-3 py-2 text-sm">
          Camera blocked for this class: consent is still pending.{" "}
          <Link
            to="/privacy-consent"
            className="font-medium text-brand underline underline-offset-2"
          >
            Log consent
          </Link>
        </p>
      )}

      {snapshot.phase === "error" && snapshot.error && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-l-4 border-l-destructive bg-card px-3 py-2 text-sm"
        >
          {snapshot.error}
        </p>
      )}

      {snapshot.savedSessionId && (
        <p className="mt-3 rounded-md border bg-card px-3 py-2 text-sm">
          Session ended. Its class-level report is ready.{" "}
          <Link
            to="/session-reports"
            search={{ session: snapshot.savedSessionId }}
            className="font-medium text-brand underline underline-offset-2"
          >
            Open the report
          </Link>
        </p>
      )}

      {snapshot.promptVisible && (
        <div className="mt-3">
          <TeachingAidPrompt lowSeconds={snapshot.lowSeconds} onDismiss={dismissPrompt} />
        </div>
      )}

      {/* Camera on the left (60%), live figures on the right (40%) */}
      <div className="mt-4 grid items-start gap-4 @2xl:grid-cols-5">
        <LiveFeed
          videoRef={videoRef}
          canvasRef={canvasRef}
          snapshot={snapshot}
          blurFaces={blur !== "none"}
          blurLocked={anonymized}
          onBlurChange={(on) => setPrivacySetting("blurFaces", on)}
          className="@2xl:col-span-3"
        />
        <div className="grid gap-4 @2xl:col-span-2">
          <AttentionGauge
            percent={snapshot.classPercent}
            studentsInView={snapshot.students.length}
            live={live}
          />
          <EngagementBreakdown snapshot={snapshot} />
        </div>
      </div>

      <div className="mt-4">
        <StudentTimeline snapshot={snapshot} aggregateOnly={settings.aggregateOnly} />
      </div>
    </>
  );
}
