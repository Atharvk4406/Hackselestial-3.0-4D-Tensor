// The banner that appears when class attention has stayed low for a while.
// It is a nudge for the teacher to change pace, never a note about any student.
import { Lightbulb, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ATTENTION_RULES } from "@/lib/attention";

type TeachingAidPromptProps = { lowSeconds: number; onDismiss: () => void };

export function TeachingAidPrompt({ lowSeconds, onDismiss }: TeachingAidPromptProps) {
  return (
    <div
      role="status"
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-md border border-l-4 border-l-highlight bg-card px-3 py-2.5"
    >
      <Lightbulb className="mt-0.5 size-4 text-warning" strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">Teaching aid prompt</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          Class attention has been under {ATTENTION_RULES.lowAttentionBelowPercent}% for{" "}
          {lowSeconds} seconds. A good moment for a quick question, an example or a short break.
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        aria-label="Dismiss teaching aid prompt"
        onClick={onDismiss}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
