// Table under the camera: each student in view by anonymous number, live status and
// the share of this session they have been attentive.
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { SectionCard } from "@/components/common/SectionCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { statusLabels, statusTones } from "@/lib/attention";
import { formatPercent } from "@/lib/format";
import type { MonitorSnapshot } from "./use-attention-monitor";

type StudentTimelineProps = {
  snapshot: MonitorSnapshot;
  aggregateOnly: boolean; // true when per-student tracking is switched off on Privacy & Consent
};

export function StudentTimeline({ snapshot, aggregateOnly }: StudentTimelineProps) {
  const live = snapshot.phase === "live";

  if (aggregateOnly) {
    return (
      <SectionCard title="Anonymized student timeline" description="Class-only mode">
        <EmptyState
          title="Per-student tracking is off"
          description="Only class-level figures are shown. Turn student numbers back on in Privacy & Consent."
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard
      title="Anonymized student timeline"
      description="Numbers follow positions in the picture. No names, no face recognition."
    >
      {snapshot.students.length === 0 ? (
        <EmptyState
          title={live ? "No faces in view" : "Nothing to show yet"}
          description={
            live
              ? "Check that the camera faces the class and the room is lit."
              : "Students appear here once the live camera is running."
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Live status</TableHead>
              <TableHead className="text-right">Session attention</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {snapshot.students.map((student) => (
              <TableRow key={student.id}>
                <TableCell className="font-medium tabular-nums">{student.label}</TableCell>
                <TableCell>
                  <StatusBadge tone={statusTones[student.status]}>
                    {statusLabels[student.status]}
                  </StatusBadge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-2">
                    <ProgressBar
                      value={student.sessionPercent}
                      label={`${student.label} session attention`}
                      className="hidden w-24 @xl:block"
                    />
                    <span className="w-10 text-right tabular-nums">
                      {formatPercent(student.sessionPercent)}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  );
}
