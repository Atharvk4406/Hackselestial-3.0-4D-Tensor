// "Download Compliance Audit Log" button: a PDF to read or a JSON file for records.
// Both are made in the browser from the current switches, consent figures and activity trail.
import { Download } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { sampleBatches } from "@/data/batches";
import { centre } from "@/data/centre";
import { buildAuditPdf } from "@/lib/audit-pdf";
import { deliverFile } from "@/lib/download";
import { buildAuditLog } from "@/lib/privacy";
import { recordAudit, usePrivacyState } from "@/lib/privacy-store";
import { useLiveSessions } from "@/lib/session-store";

type PdfLibrary = typeof import("jspdf");

export function AuditLogButton() {
  const { settings, consent, events } = usePrivacyState();
  const sessionsInMemory = useLiveSessions().length;

  // The PDF library is loaded after the page opens, so the PDF is ready the moment it is asked for.
  const [pdfLibrary, setPdfLibrary] = useState<PdfLibrary | null>(null);
  useEffect(() => {
    let active = true;
    void import("jspdf").then((library) => {
      if (active) setPdfLibrary(library);
    });
    return () => {
      active = false;
    };
  }, []);

  function currentLog() {
    return buildAuditLog({
      centreName: centre.name,
      generatedAt: new Date().toISOString(),
      settings,
      records: consent,
      batches: sampleBatches,
      sessionsInMemory,
      events,
    });
  }

  function download(kind: "pdf" | "json") {
    const log = currentLog();
    const fileName = `compliance-audit-log-${log.generatedAt.slice(0, 10)}`;
    if (kind === "json") {
      const blob = new Blob([JSON.stringify(log, null, 2)], { type: "application/json" });
      void deliverFile(blob, `${fileName}.json`);
    } else if (pdfLibrary) {
      void deliverFile(buildAuditPdf(pdfLibrary.jsPDF, log), `${fileName}.pdf`);
    }
    recordAudit("Audit log downloaded", kind.toUpperCase());
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Download Compliance Audit Log
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => download("pdf")} disabled={!pdfLibrary}>
          PDF
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => download("json")}>JSON</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
