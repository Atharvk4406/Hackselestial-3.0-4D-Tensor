// Three figures behind the class number: where eyes are looking, which way heads face, and drowsiness.
import { cn } from "@/lib/utils";
import type { MonitorSnapshot } from "./use-attention-monitor";

type SplitProps = {
  title: string;
  goodLabel: string;
  good: number;
  otherLabel: string;
  other: number;
  live: boolean;
};

// One row: two counts and a bar split between them.
function Split({ title, goodLabel, good, otherLabel, other, live }: SplitProps) {
  const total = good + other;
  return (
    <div className="bg-card px-4 py-3">
      <h3 className="label-caps">{title}</h3>
      <dl className="mt-1.5 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex items-baseline gap-1.5">
          <dd className="text-lg font-semibold tabular-nums text-foreground">
            {live ? good : "—"}
          </dd>
          <dt>{goodLabel}</dt>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt>{otherLabel}</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground">
            {live ? other : "—"}
          </dd>
        </div>
      </dl>
      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
        {total > 0 && (
          <>
            <span className="bg-success" style={{ width: `${(good / total) * 100}%` }} />
            <span className="bg-destructive" style={{ width: `${(other / total) * 100}%` }} />
          </>
        )}
      </div>
    </div>
  );
}

export function EngagementBreakdown({ snapshot }: { snapshot: MonitorSnapshot }) {
  const live = snapshot.phase === "live";
  return (
    <section
      aria-label="Engagement breakdown"
      className="grid gap-px overflow-hidden rounded-md border bg-border"
    >
      <Split
        title="Eye gaze"
        goodLabel="looking at board"
        good={snapshot.gazeOnBoard}
        otherLabel="away"
        other={snapshot.gazeAway}
        live={live}
      />
      <Split
        title="Head pose"
        goodLabel="focused"
        good={snapshot.headFocused}
        otherLabel="turned"
        other={snapshot.headTurned}
        live={live}
      />
      <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
        <div>
          <h3 className="label-caps">Drowsiness / eye closure</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Eyes closed for more than 1.5 seconds
          </p>
        </div>
        <p className="shrink-0 text-right text-xs text-muted-foreground">
          <span
            className={cn(
              "block text-lg font-semibold tabular-nums",
              live && snapshot.drowsy > 0 ? "text-warning" : "text-foreground",
            )}
          >
            {live ? snapshot.drowsy : "—"}
          </span>
          {snapshot.drowsy === 1 ? "alert" : "alerts"}
        </p>
      </div>
    </section>
  );
}
