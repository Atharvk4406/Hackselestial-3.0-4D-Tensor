// The compliance status strip: the readiness score and whatever is still open.
import { ShieldAlert, ShieldCheck } from "lucide-react";

import { ProgressBar } from "@/components/common/ProgressBar";
import { sampleBatches } from "@/data/batches";
import { readinessChecks, readinessScore } from "@/lib/privacy";
import { usePrivacyState } from "@/lib/privacy-store";

export function ReadinessBanner() {
  const { settings, consent } = usePrivacyState();
  const checks = readinessChecks(settings, consent, sampleBatches);
  const score = readinessScore(checks);
  const open = checks.filter((check) => !check.met);
  const verified = open.length === 0;
  const Icon = verified ? ShieldCheck : ShieldAlert;

  return (
    <div className="grid gap-x-4 gap-y-3 rounded-md border bg-card px-4 py-3 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-center">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
        <Icon
          className={verified ? "mt-0.5 size-5 text-success" : "mt-0.5 size-5 text-warning"}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold" data-testid="readiness-score">
            DPDP Act Readiness Score: {score}%{verified ? " Verified" : ""}
          </p>
          <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
            {verified
              ? "Every safeguard is on and consent is complete for every class."
              : `Still open: ${open.map((check) => check.label).join("; ")}.`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <ProgressBar value={score} label="DPDP Act readiness score" className="w-32" />
        <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
          {checks.length - open.length} of {checks.length} checks met
        </span>
      </div>
    </div>
  );
}
