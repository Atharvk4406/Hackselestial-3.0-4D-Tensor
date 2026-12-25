// Builds the one-page PDF version of a session report: summary, attention line and the dips.
import type { jsPDF } from "jspdf";

import type { SessionReport } from "@/data/types";
import { ATTENTION_RULES } from "./attention";
import { formatDate } from "./format";
import {
  clockTime,
  findDips,
  formatElapsed,
  reportPoints,
  sessionLengthSeconds,
  summariseSession,
} from "./session-report";

// The PDF's built-in font has no long dash or middle dot, so they are swapped for plain characters.
function plain(text: string): string {
  return text.replace(/[—–]/g, "-").replace(/·/g, "|");
}

export function buildReportPdf(
  JsPdf: typeof jsPDF,
  session: SessionReport,
  className: string,
  centreName: string,
): Blob {
  const doc = new JsPdf({ unit: "mm", format: "a4" });
  const left = 16;
  const right = 194;
  const at = (offset: number) =>
    `${formatElapsed(offset)} (${clockTime(session.startMinute, offset)})`;

  doc.setFont("helvetica", "bold").setFontSize(15);
  doc.text("Session attention report", left, 20);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(90);
  doc.text(plain(`${centreName} | ${className}`), left, 27);
  doc.text(
    plain(
      `${formatDate(session.date)}, started ${clockTime(session.startMinute, 0)}, ${Math.round(sessionLengthSeconds(session) / 60)} min`,
    ),
    left,
    32,
  );

  const summary = summariseSession(session);
  doc.setTextColor(20).setFontSize(11);
  if (summary) {
    doc.text(`Average attention: ${Math.round(summary.average)}%`, left, 44);
    doc.text(
      `Peak engagement: ${Math.round(summary.peak.percent)}% at ${at(summary.peak.offsetSeconds)}`,
      left,
      50,
    );
    doc.text(
      `Lowest dip: ${Math.round(summary.lowest.percent)}% at ${at(summary.lowest.offsetSeconds)}`,
      left,
      56,
    );
  } else {
    doc.text("No faces were in view during this session.", left, 44);
  }

  // Chart: 0–100% on the vertical axis, lecture time on the horizontal axis.
  const top = 68;
  const bottom = 138;
  const chartLeft = left + 10;
  const length = Math.max(sessionLengthSeconds(session) - session.intervalSeconds, 1);
  const xOf = (offset: number) => chartLeft + (offset / length) * (right - chartLeft);
  const yOf = (percent: number) => bottom - (percent / 100) * (bottom - top);

  doc.setFontSize(8).setTextColor(110).setDrawColor(215).setLineWidth(0.2);
  for (const tick of [0, 25, 50, 75, 100]) {
    doc.line(chartLeft, yOf(tick), right, yOf(tick));
    doc.text(`${tick}%`, chartLeft - 2, yOf(tick) + 1, { align: "right" });
  }
  doc.text("0:00", chartLeft, bottom + 5);
  doc.text(formatElapsed(length), right, bottom + 5, { align: "right" });

  doc.setDrawColor(190, 60, 50).setLineDashPattern([1.5, 1.5], 0);
  const lowLine = yOf(ATTENTION_RULES.lowAttentionBelowPercent);
  doc.line(chartLeft, lowLine, right, lowLine);
  doc.setLineDashPattern([], 0);

  doc.setDrawColor(40, 40, 110).setLineWidth(0.5);
  const points = reportPoints(session);
  points.forEach((point, index) => {
    const previous = points[index - 1];
    // A gap (nobody in view) is left as a gap rather than joined up.
    if (previous && point.offsetSeconds - previous.offsetSeconds === session.intervalSeconds) {
      doc.line(
        xOf(previous.offsetSeconds),
        yOf(previous.percent),
        xOf(point.offsetSeconds),
        yOf(point.percent),
      );
    }
  });

  doc.setTextColor(20).setFont("helvetica", "bold").setFontSize(11);
  doc.text(`Dips below ${ATTENTION_RULES.lowAttentionBelowPercent}%`, left, 154);
  doc.setFont("helvetica", "normal").setFontSize(10);
  const dips = findDips(session);
  if (dips.length === 0) doc.text("None in this session.", left, 161);
  dips.slice(0, 16).forEach((dip, index) => {
    doc.text(
      `${at(dip.fromSeconds)} to ${at(dip.toSeconds + session.intervalSeconds)}, lowest ${Math.round(dip.lowest.percent)}%`,
      left,
      161 + index * 6,
    );
  });

  doc.setFontSize(8).setTextColor(110);
  doc.text(
    "Class-level figures only. No video, faces or student names are stored. Teaching aid, not for discipline.",
    left,
    285,
  );
  return doc.output("blob");
}
