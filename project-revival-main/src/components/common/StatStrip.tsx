// A row of headline figures inside one bordered box, separated by thin dividers.
// Used at the top of the Dashboard, Fees and Reconciliation pages.
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { ProgressBar } from "./ProgressBar";
import { toneDotClasses, type Tone } from "./StatusBadge";

export type Stat = {
  label: string;
  value: string;
  detail: ReactNode; // one short line explaining the figure
  tone?: Tone; // optional coloured dot beside the label
  progress?: number; // optional 0–100 bar under the figure
};

type StatStripProps = { stats: Stat[] };

export function StatStrip({ stats }: StatStripProps) {
  return (
    // The 1px gaps show the grey background through, which draws the dividers between cells.
    <dl
      className={cn(
        "grid gap-px overflow-hidden rounded-md border bg-border",
        stats.length === 4 ? "grid-cols-2 @4xl:grid-cols-4" : "grid-cols-3",
      )}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 bg-card px-3 py-3 @2xl:px-4">
          <dt className="label-caps flex items-center gap-1.5">
            {stat.tone && (
              <span
                aria-hidden="true"
                className={cn("size-1.5 shrink-0 rounded-full", toneDotClasses[stat.tone])}
              />
            )}
            <span className="truncate">{stat.label}</span>
          </dt>
          <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums @2xl:text-2xl">
            {stat.value}
          </dd>
          {stat.progress !== undefined && (
            <ProgressBar value={stat.progress} label={stat.label} className="mt-2 max-w-40" />
          )}
          <dd className="mt-1.5 text-xs leading-snug text-muted-foreground">{stat.detail}</dd>
        </div>
      ))}
    </dl>
  );
}
