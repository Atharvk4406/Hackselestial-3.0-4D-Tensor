// "Export report" button with two choices: a CSV of every reading, or a one-page PDF summary.
// Both files are made in the browser from the figures already on the page.
import { Download } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { centre } from "@/data/centre";
import type { SessionReport } from "@/data/types";
import { deliverFile } from "@/lib/download";
import { buildReportPdf } from "@/lib/report-pdf";
import { sessionCsv } from "@/lib/session-report";

type ExportReportButtonProps = { session: SessionReport; className: string };

type PdfLibrary = typeof import("jspdf");

export function ExportReportButton({ session, className }: ExportReportButtonProps) {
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

  const fileName = `attention-report-${session.date}-${session.batchId}`;

  function exportCsv() {
    // "\uFEFF" makes Excel read the file as UTF-8.
    const blob = new Blob(["\uFEFF", sessionCsv(session, className)], {
      type: "text/csv;charset=utf-8",
    });
    void deliverFile(blob, `${fileName}.csv`);
  }

  function exportPdf() {
    if (!pdfLibrary) return;
    void deliverFile(
      buildReportPdf(pdfLibrary.jsPDF, session, className, centre.name),
      `${fileName}.pdf`,
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Export report
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={exportCsv}>CSV (every reading)</DropdownMenuItem>
        <DropdownMenuItem onSelect={exportPdf} disabled={!pdfLibrary}>
          PDF (one-page summary)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
