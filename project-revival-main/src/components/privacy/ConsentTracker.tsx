// Consent table: for each class, how many consent forms are in, whether the parent notice went out
// and whether the Live Monitor camera may be used.
import { useState } from "react";

import { SectionCard } from "@/components/common/SectionCard";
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
import { useBatches } from "@/lib/batch-store";
import type { ConsentRecord } from "@/data/types";
import { cameraUnlocked } from "@/lib/privacy";
import { usePrivacyState } from "@/lib/privacy-store";
import { ConsentDialog } from "./ConsentDialog";

export function ConsentTracker() {
  const { consent } = usePrivacyState();
  const batches = useBatches();
  const [openBatchId, setOpenBatchId] = useState<string | null>(null);

  const rows = batches.map((batch) => {
    const record = consent.find((item) => item.batchId === batch.id);
    return {
      batch,
      record:
        record ??
        ({
          batchId: batch.id,
          students: batch.capacity,
          consents: 0,
          noticeSent: false,
        } satisfies ConsentRecord),
    };
  });
  const open = rows.find((row) => row.batch.id === openBatchId);

  return (
    <SectionCard
      title="Parental & student consent by class"
      description="The camera unlocks for a class once every consent is in"
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Batch name</TableHead>
            <TableHead>Consents collected</TableHead>
            <TableHead className="hidden @2xl:table-cell">Parent notice sent</TableHead>
            <TableHead>Camera permission</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Action</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ batch, record }) => {
            const unlocked = cameraUnlocked(record);
            return (
              <TableRow key={batch.id}>
                <TableCell className="font-medium">{batch.name}</TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {record.consents} / {record.students} Students
                </TableCell>
                <TableCell className="hidden @2xl:table-cell">
                  <StatusBadge tone={record.noticeSent ? "success" : "warning"}>
                    {record.noticeSent ? "Sent" : "Not sent"}
                  </StatusBadge>
                </TableCell>
                <TableCell>
                  <StatusBadge tone={unlocked ? "success" : "danger"}>
                    {unlocked ? "Unlocked" : "Blocked — Pending Consent"}
                  </StatusBadge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Log Consent / Generate Notice for ${batch.name}`}
                    onClick={() => setOpenBatchId(batch.id)}
                  >
                    <span>
                      Log Consent<span className="hidden @4xl:inline"> / Generate Notice</span>
                    </span>
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {open && (
        <ConsentDialog
          key={open.batch.id}
          batch={open.batch}
          record={open.record}
          onClose={() => setOpenBatchId(null)}
        />
      )}
    </SectionCard>
  );
}
