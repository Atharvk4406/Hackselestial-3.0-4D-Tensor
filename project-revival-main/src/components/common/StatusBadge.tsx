// A small label with a coloured dot, used for statuses such as Paid, Overdue or Inactive.
// Only the dot is coloured, so colour always means something and the page stays calm.
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

/** Background colour for each tone. Shared by dots and bars across the app. */
export const toneDotClasses: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-info",
  neutral: "bg-muted-foreground/50",
};

type StatusBadgeProps = { tone: Tone; children: ReactNode; className?: string };

export function StatusBadge({ tone, children, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-medium text-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", toneDotClasses[tone])}
      />
      {children}
    </span>
  );
}
