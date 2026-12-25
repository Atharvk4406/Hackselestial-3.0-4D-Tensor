// The camera card on the Live Monitor: the live picture with a box around each face,
// and the switch that blurs faces.
import { VideoOff } from "lucide-react";
import type { RefObject } from "react";

import { SectionCard } from "@/components/common/SectionCard";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatElapsed } from "@/lib/session-report";
import { cn } from "@/lib/utils";
import type { MonitorSnapshot } from "./use-attention-monitor";

type LiveFeedProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  snapshot: MonitorSnapshot;
  blurFaces: boolean;
  blurLocked: boolean; // true while Anonymized Mode blurs the whole picture
  onBlurChange: (on: boolean) => void;
  className?: string;
};

const legend = [
  { label: "Attentive", colour: "bg-success" },
  { label: "Distracted", colour: "bg-destructive" },
  { label: "Drowsy", colour: "bg-warning" },
];

export function LiveFeed({
  videoRef,
  canvasRef,
  snapshot,
  blurFaces,
  blurLocked,
  onBlurChange,
  className,
}: LiveFeedProps) {
  const live = snapshot.phase === "live";

  return (
    <SectionCard
      title="Live classroom feed"
      {...(live ? { description: `Running ${formatElapsed(snapshot.elapsedSeconds)}` } : {})}
      action={
        <div className="flex items-center gap-2">
          <Label htmlFor="blur-faces" className="text-xs font-normal text-muted-foreground">
            Blur faces
          </Label>
          <Switch
            id="blur-faces"
            checked={blurFaces}
            disabled={blurLocked}
            onCheckedChange={onBlurChange}
          />
        </div>
      }
      {...(className ? { className } : {})}
    >
      <div className="relative aspect-video bg-foreground">
        {/* The camera plays into this hidden video; each frame is then drawn on the canvas with
            the blur and boxes already applied, so an unblurred face never reaches the screen. */}
        <video
          ref={videoRef}
          muted
          playsInline
          aria-hidden="true"
          className="absolute inset-0 size-full object-contain opacity-0"
        />
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Live camera picture with a box around each face"
          className={cn("absolute inset-0 size-full object-contain", !live && "hidden")}
        />
        {!live && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-background">
            <VideoOff className="size-6 opacity-70" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-medium">
              {snapshot.phase === "starting" ? "Starting camera and face model…" : "Camera is off"}
            </p>
            <p className="max-w-sm text-xs opacity-70">
              {snapshot.phase === "starting"
                ? "The first start takes a few seconds while the model downloads."
                : "Place the camera beside the board, facing the class, then start the live camera."}
            </p>
          </div>
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
        {legend.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("size-2 rounded-[2px]", item.colour)} />
            {item.label}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
