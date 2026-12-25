// Active Classes: every class with its timing, teacher, seats and how its last monitored lecture went.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { PageHeader } from "@/components/common/PageHeader";
import { ProgressBar } from "@/components/common/ProgressBar";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBatches, upsertBatch } from "@/lib/batch-store";
import type { Batch } from "@/data/types";
import { sampleSessions } from "@/data/sessions";
import { useToday } from "@/hooks/use-today";
import { attentionBand } from "@/lib/attention";
import { formatDate, formatPercent } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { isClassDay } from "@/lib/schedule";
import { summariseSession } from "@/lib/session-report";
import { useLiveSessions } from "@/lib/session-store";

export const Route = createFileRoute("/_owner/active-classes")({
  head: () =>
    pageHead(
      "Active Classes",
      "See every class with its schedule, teacher and the attention in its last monitored lecture.",
    ),
  component: ActiveClassesPage,
});

function ActiveClassesPage() {
  const today = useToday();
  const batches = useBatches();
  const [editing, setEditing] = useState<Batch | null>(null);
  const liveSessions = useLiveSessions();
  // Newest first: sessions recorded in this tab, then the sample ones.
  const sessions = [...liveSessions, ...sampleSessions];
  const meetingToday = today
    ? batches.filter((batch) => isClassDay(batch.schedule, today)).length
    : null;

  return (
    <>
      <PageHeader
        title="Active Classes"
        description={
          meetingToday === null
            ? `${batches.length} classes`
            : `${batches.length} classes · ${meetingToday} meeting today`
        }
        actions={
          <Button
            size="sm"
            onClick={() =>
              setEditing({
                id: `class-${Date.now()}`,
                name: "",
                subject: "",
                classLevel: "",
                schedule: "",
                teacher: "",
                capacity: 1,
              })
            }
          >
            Add class
          </Button>
        }
      />

      {editing && <ClassForm batch={editing} onClose={() => setEditing(null)} />}

      <div className="overflow-hidden rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Class</TableHead>
              <TableHead className="hidden @4xl:table-cell">Teacher</TableHead>
              <TableHead className="hidden text-right @2xl:table-cell">Seats</TableHead>
              <TableHead className="hidden @xl:table-cell">Last session</TableHead>
              <TableHead className="text-right">Monitor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batches.map((batch) => {
              const lastSession = sessions.find((session) => session.batchId === batch.id);
              const summary = lastSession ? summariseSession(lastSession) : null;

              return (
                <TableRow key={batch.id}>
                  <TableCell>
                    <div className="max-w-52 @xl:max-w-none">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <span className="truncate">{batch.name}</span>
                        {today && isClassDay(batch.schedule, today) && (
                          <StatusBadge tone="info" className="bg-highlight/25">
                            Today
                          </StatusBadge>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {batch.subject} · {batch.schedule}
                      </p>
                      {/* The teacher moves under the name on small screens, where the column is hidden. */}
                      <p className="truncate text-xs text-muted-foreground @4xl:hidden">
                        {batch.teacher}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden @4xl:table-cell">{batch.teacher}</TableCell>
                  <TableCell className="hidden text-right tabular-nums @2xl:table-cell">
                    {batch.capacity}
                  </TableCell>
                  <TableCell className="hidden @xl:table-cell">
                    {lastSession && summary ? (
                      <div>
                        <div className="flex items-center gap-2">
                          <ProgressBar
                            value={summary.average}
                            label={`${batch.name} average attention`}
                            tone={attentionBand(summary.average).tone}
                            className="w-20"
                          />
                          <span className="text-sm tabular-nums">
                            {formatPercent(summary.average)}
                          </span>
                        </div>
                        <Link
                          to="/session-reports"
                          search={{ session: lastSession.id }}
                          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                        >
                          {formatDate(lastSession.date)} · view report
                        </Link>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Not monitored yet</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(batch)}>
                      Edit
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/live-monitor" search={{ class: batch.id }}>
                        Open monitor
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function ClassForm({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const [form, setForm] = useState(batch);
  const field = (key: keyof Batch, label: string, type = "text") => (
    <label className="grid gap-1 text-sm">
      <span>{label}</span>
      <input
        required
        type={type}
        value={String(form[key])}
        onChange={(event) =>
          setForm({
            ...form,
            [key]: key === "capacity" ? Number(event.target.value) : event.target.value,
          })
        }
        className="h-9 rounded-md border bg-background px-2"
      />
    </label>
  );
  return (
    <form
      className="mb-4 grid gap-3 rounded-md border bg-card p-4 @xl:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        upsertBatch(form);
        onClose();
      }}
    >
      <p className="@xl:col-span-3 text-sm font-semibold">
        {batch.name ? "Edit class" : "Add class"}
      </p>
      {field("name", "Class name")}
      {field("subject", "Subject")}
      {field("classLevel", "Class level")}
      {field("teacher", "Teacher")}
      {field("schedule", "Schedule")}
      {field("capacity", "Seats", "number")}
      <div className="flex gap-2 @xl:col-span-3">
        <Button type="submit" size="sm">
          Save class
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
