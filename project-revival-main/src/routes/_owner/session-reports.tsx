// Session Reports: pick a lecture and see how class attention moved through it,
// where it dipped, and export the report.
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionCard } from "@/components/common/SectionCard";
import { StatStrip } from "@/components/common/StatStrip";
import { StatusBadge } from "@/components/common/StatusBadge";
import { AttentionChart } from "@/components/reports/AttentionChart";
import { ExportReportButton } from "@/components/reports/ExportReportButton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBatches } from "@/lib/batch-store";
import { sampleSessions } from "@/data/sessions";
import { ATTENTION_RULES, attentionBand } from "@/lib/attention";
import { formatDate, formatPercent } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import {
  clockTime,
  findDips,
  formatElapsed,
  sessionLengthSeconds,
  summariseSession,
} from "@/lib/session-report";
import { useLiveSessions } from "@/lib/session-store";

export const Route = createFileRoute("/_owner/session-reports")({
  // "?session=s1" in the address opens that lecture's report.
  validateSearch: (search: Record<string, unknown>): { session?: string } => {
    const value = search["session"];
    return typeof value === "string" ? { session: value } : {};
  },
  head: () =>
    pageHead(
      "Session Reports",
      "See how class attention changed through a lecture, where it dipped, and export the report.",
    ),
  component: SessionReportsPage,
});

function SessionReportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const liveSessions = useLiveSessions();
  const batches = useBatches();
  const sessions = [...liveSessions, ...sampleSessions];
  const session = sessions.find((item) => item.id === search.session) ?? sessions[0];

  if (!session) {
    return (
      <>
        <PageHeader title="Session Reports" description="No sessions yet" />
        <div className="rounded-md border bg-card">
          <EmptyState
            title="No sessions yet"
            description="A report appears here after a lecture is monitored."
          />
        </div>
      </>
    );
  }

  const className = (id: string) => batches.find((batch) => batch.id === id)?.name ?? "Class";
  const at = (offset: number) => clockTime(session.startMinute, offset);
  const summary = summariseSession(session);
  const dips = findDips(session);

  return (
    <>
      <PageHeader
        title="Session Reports"
        description={`${formatDate(session.date)} · started ${at(0)} · ${Math.round(sessionLengthSeconds(session) / 60)} min`}
        actions={
          <>
            <Select
              value={session.id}
              onValueChange={(id) => navigate({ to: ".", search: { session: id } })}
            >
              <SelectTrigger aria-label="Session" className="h-9 w-full bg-card sm:w-80">
                {/* Written out here so it shows before the list has loaded. */}
                <SelectValue>
                  {className(session.batchId)} · {formatDate(session.date)}, {at(0)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {sessions.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {className(item.batchId)} · {formatDate(item.date)},{" "}
                    {clockTime(item.startMinute, 0)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ExportReportButton session={session} className={className(session.batchId)} />
          </>
        }
      />

      {summary ? (
        <StatStrip
          stats={[
            {
              label: "Average attention",
              value: formatPercent(summary.average),
              detail: attentionBand(summary.average).label,
              tone: attentionBand(summary.average).tone,
            },
            {
              label: "Peak engagement",
              value: formatPercent(summary.peak.percent),
              detail: `at ${at(summary.peak.offsetSeconds)} · ${formatElapsed(summary.peak.offsetSeconds)} in`,
            },
            {
              label: "Lowest dip",
              value: at(summary.lowest.offsetSeconds),
              detail: `${formatPercent(summary.lowest.percent)} · ${formatElapsed(summary.lowest.offsetSeconds)} in`,
            },
          ]}
        />
      ) : (
        <p className="rounded-md border bg-card px-4 py-3 text-sm text-muted-foreground">
          No faces were in view during this session.
        </p>
      )}

      <SectionCard
        title="Attention over time"
        description={className(session.batchId)}
        action={
          <StatusBadge tone={session.source === "historical" ? "warning" : "success"}>
            {session.source === "historical" ? "Historical report" : "Saved on this device"}
          </StatusBadge>
        }
        className="mt-4"
      >
        <div className="px-4 py-4">
          <AttentionChart session={session} />
        </div>
      </SectionCard>

      <SectionCard
        title={`Dips below ${ATTENTION_RULES.lowAttentionBelowPercent}%`}
        description={dips.length === 0 ? "None in this session" : `${dips.length} in this session`}
        className="mt-4"
      >
        {dips.length === 0 ? (
          <EmptyState
            title="Attention held up"
            description={`Class attention stayed at ${ATTENTION_RULES.lowAttentionBelowPercent}% or above for the whole lecture.`}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead className="hidden @xl:table-cell">Into the lecture</TableHead>
                <TableHead className="text-right">Lowest</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dips.map((dip) => (
                <TableRow key={dip.fromSeconds}>
                  <TableCell className="tabular-nums">{at(dip.fromSeconds)}</TableCell>
                  <TableCell className="tabular-nums">
                    {at(dip.toSeconds + session.intervalSeconds)}
                  </TableCell>
                  <TableCell className="hidden tabular-nums text-muted-foreground @xl:table-cell">
                    {formatElapsed(dip.fromSeconds)} –{" "}
                    {formatElapsed(dip.toSeconds + session.intervalSeconds)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatPercent(dip.lowest.percent)} at {at(dip.lowest.offsetSeconds)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      <p className="mt-3 text-xs text-muted-foreground">
        Reports hold class-level figures only and persist on this device. No raw video or face
        images are retained.
      </p>
    </>
  );
}
