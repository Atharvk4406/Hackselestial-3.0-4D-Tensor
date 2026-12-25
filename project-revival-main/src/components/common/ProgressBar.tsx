// A thin horizontal bar showing a percentage (0–100), e.g. attendance or collection rate.
import { cn } from "@/lib/utils";
import { toneDotClasses, type Tone } from "./StatusBadge";

type ProgressBarProps = { value: number; label: string; tone?: Tone; className?: string };

export function ProgressBar({ value, label, tone = "neutral", className }: ProgressBarProps) {
  const safeValue = Math.min(Math.max(value, 0), 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(safeValue)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-secondary", className)}
    >
      <div
        className={cn(
          "h-full rounded-full",
          tone === "neutral" ? "bg-foreground/70" : toneDotClasses[tone],
        )}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

/**
 * Colour only when something needs attention:
 * plain at 85%+, amber from 75%, red below 75%.
 */
export function toneForPercent(value: number): Tone {
  if (value >= 85) return "neutral";
  if (value >= 75) return "warning";
  return "danger";
}
