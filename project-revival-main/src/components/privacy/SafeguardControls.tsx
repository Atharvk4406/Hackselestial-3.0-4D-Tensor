// The four privacy safeguards as switches. Two can be changed and apply to the Live Monitor
// straight away; two are locked on because the app cannot work any other way.
import { Lock } from "lucide-react";

import { SectionCard } from "@/components/common/SectionCard";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { PrivacySettings } from "@/lib/privacy";
import { setPrivacySetting, usePrivacyState } from "@/lib/privacy-store";

type Safeguard = {
  id: string;
  title: string;
  detail: (on: boolean) => string;
  setting?: keyof PrivacySettings; // missing = locked on
  tooltip?: string;
};

const safeguards: Safeguard[] = [
  {
    id: "blur-faces",
    title: "Mandatory Face Blurring on Live Feed",
    setting: "blurFaces",
    detail: (on) =>
      on
        ? "Every face found on the Live Monitor picture is blurred."
        : "Faces show unblurred on the Live Monitor whenever Anonymized Mode is off there.",
  },
  {
    id: "ram-only",
    title: "Strict Ephemeral RAM Processing",
    tooltip: "Frames processed in volatile memory at 0ms disk retention",
    detail: () =>
      "Each camera frame is read once in memory and thrown away. Nothing is written to disk.",
  },
  {
    id: "aggregate-only",
    title: "Disable Per-Student Tracking",
    setting: "aggregateOnly",
    detail: (on) =>
      on
        ? "Class-only mode: the Live Monitor shows class figures, with no student numbers."
        : "The Live Monitor shows temporary anonymous numbers (#01, #02) while students are in view.",
  },
  {
    id: "teaching-aid",
    title: "Teaching-Aid Mode (Block Disciplinary Exports)",
    tooltip: "Exported Session Reports hold class-level figures only, with no individual IDs",
    detail: () => "Session Report exports never include individual student numbers.",
  },
];

export function SafeguardControls() {
  const { settings } = usePrivacyState();

  return (
    <SectionCard
      title="Privacy safeguard controls"
      description="Changes apply to the Live Monitor straight away"
    >
      <TooltipProvider delayDuration={150}>
        <ul className="divide-y">
          {safeguards.map((item) => {
            const on = item.setting ? settings[item.setting] : true;
            const key = item.setting;
            return (
              <li
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <Label htmlFor={item.id} className="text-sm font-semibold leading-5">
                    {item.title}
                  </Label>
                  <p className="mt-0.5 max-w-2xl text-[13px] leading-5 text-muted-foreground">
                    {item.detail(on)}
                  </p>
                </div>
                {key ? (
                  <Switch
                    id={item.id}
                    checked={on}
                    onCheckedChange={(value) => setPrivacySetting(key, value)}
                  />
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {/* The wrapper can be focused, so the tooltip also opens from the keyboard. */}
                      <span tabIndex={0} className="flex items-center gap-2 rounded-sm">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Locked on
                        </span>
                        <Switch id={item.id} checked disabled />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="left" className="max-w-64">
                      {item.tooltip}
                    </TooltipContent>
                  </Tooltip>
                )}
              </li>
            );
          })}
        </ul>
      </TooltipProvider>
    </SectionCard>
  );
}
