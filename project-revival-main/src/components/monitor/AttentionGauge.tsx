// The large half-circle dial showing what share of the class is attentive right now.
import { StatusBadge } from "@/components/common/StatusBadge";
import { attentionBand } from "@/lib/attention";
import { cn } from "@/lib/utils";

type AttentionGaugeProps = { percent: number | null; studentsInView: number; live: boolean };

const arcColours = {
  success: "stroke-success",
  warning: "stroke-warning",
  danger: "stroke-destructive",
};

// Length of the half-circle line (radius 80).
const ARC_LENGTH = Math.PI * 80;

export function AttentionGauge({ percent, studentsInView, live }: AttentionGaugeProps) {
  const band = percent === null ? null : attentionBand(percent);
  const filled = percent === null ? 0 : (Math.min(Math.max(percent, 0), 100) / 100) * ARC_LENGTH;
  const arcColour =
    band && band.tone !== "info" && band.tone !== "neutral"
      ? arcColours[band.tone]
      : "stroke-foreground";

  return (
    <section className="rounded-md border bg-card px-4 pb-4 pt-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Class attention</h2>
        {band ? (
          <StatusBadge tone={band.tone}>{band.label}</StatusBadge>
        ) : (
          <StatusBadge tone="neutral">{live ? "No faces in view" : "Camera off"}</StatusBadge>
        )}
      </div>

      <div className="relative mx-auto mt-2 w-full max-w-64">
        <svg viewBox="0 0 200 108" className="w-full" aria-hidden="true">
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            strokeWidth="14"
            strokeLinecap="round"
            className="stroke-secondary"
          />
          {percent !== null && (
            <path
              d="M 20 100 A 80 80 0 0 1 180 100"
              fill="none"
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${ARC_LENGTH}`}
              className={cn("transition-[stroke-dasharray] duration-300", arcColour)}
            />
          )}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <p
            data-testid="class-attention"
            className="text-4xl font-semibold leading-none tracking-tight tabular-nums"
          >
            {percent === null ? "—" : `${Math.round(percent)}%`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Class attentive</p>
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        {live
          ? `${studentsInView} ${studentsInView === 1 ? "student" : "students"} in view`
          : "Start the live camera to see the class figure."}
      </p>
    </section>
  );
}
