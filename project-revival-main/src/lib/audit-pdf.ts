// Builds the PDF version of the compliance audit log: score, safeguards, consent per class and the trail.
import type { jsPDF } from "jspdf";

import type { AuditLog } from "./privacy";

// The PDF's built-in font has no long dash or middle dot, so they are swapped for plain characters.
function plain(text: string): string {
  return text.replace(/[—–]/g, "-").replace(/[·•]/g, "|");
}

export function buildAuditPdf(JsPdf: typeof jsPDF, log: AuditLog): Blob {
  const doc = new JsPdf({ unit: "mm", format: "a4" });
  const left = 16;
  let y = 20;

  const heading = (text: string) => {
    y += 4;
    doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(20);
    doc.text(text, left, y);
    y += 6;
    doc.setFont("helvetica", "normal").setFontSize(10);
  };
  const line = (text: string) => {
    if (y > 278) {
      doc.addPage();
      y = 20;
    }
    doc.text(plain(text), left, y);
    y += 5.5;
  };
  const onOff = (on: boolean) => (on ? "ON" : "OFF");

  doc.setFont("helvetica", "bold").setFontSize(15);
  doc.text("Privacy & consent audit log", left, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(90);
  doc.text(plain(`${log.centre} | generated ${log.generatedAt}`), left, y);
  y += 5;

  heading(`DPDP readiness score: ${log.readiness.scorePercent}%`);
  log.readiness.checks.forEach((check) => line(`[${check.met ? "x" : " "}] ${check.label}`));

  heading("Safeguards");
  line(`Mandatory face blurring on live feed: ${onOff(log.safeguards.faceBlurring)}`);
  line("Strict ephemeral RAM processing: ON (locked)");
  line(`Disable per-student tracking: ${onOff(log.safeguards.perStudentTrackingDisabled)}`);
  line("Teaching-aid mode (block disciplinary exports): ON (locked)");

  heading("Storage");
  line(`Video storage: ${log.storage.videoBytesStored} bytes`);
  line(`Face embeddings saved: ${log.storage.faceEmbeddingsSaved}`);
  line(`Retention policy: ${log.storage.retentionPolicy}`);
  line(`Session reports held in memory: ${log.sessionsInMemory}`);

  heading("Consent by class");
  log.consent.forEach((row) =>
    line(
      `${row.class}: ${row.consents} / ${row.students} consents, notice ${row.noticeSent ? "sent" : "not sent"}, camera ${row.cameraUnlocked ? "unlocked" : "blocked"}`,
    ),
  );

  heading("Activity in this browser session");
  if (log.events.length === 0) line("No changes recorded.");
  log.events.forEach((event) => line(`${event.at}  ${event.action}: ${event.detail}`));

  doc.setFontSize(8).setTextColor(110);
  doc.text(
    "Self-check produced by the app from its own settings. It is not a legal certificate.",
    left,
    290,
  );
  return doc.output("blob");
}
