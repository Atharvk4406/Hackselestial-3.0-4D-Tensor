// Works out the figures on Session Reports from a lecture's class-attention readings:
// average, peak, lowest point, the dips below the low-attention line, and the CSV export.
import type { SessionReport } from "@/data/types";
import { ATTENTION_RULES } from "./attention";

export type ReportPoint = { offsetSeconds: number; percent: number };

export type SessionSummary = {
  average: number;
  peak: ReportPoint;
  lowest: ReportPoint;
};

// A stretch of the lecture where class attention stayed under the low-attention line.
export type Dip = { fromSeconds: number; toSeconds: number; lowest: ReportPoint };

/** The readings that have a value, each with its time from the start of the lecture. */
export function reportPoints(session: SessionReport): ReportPoint[] {
  const points: ReportPoint[] = [];
  session.attention.forEach((percent, index) => {
    if (percent !== null) points.push({ offsetSeconds: index * session.intervalSeconds, percent });
  });
  return points;
}

/** Average, highest and lowest reading. Null when the session has no readings. */
export function summariseSession(session: SessionReport): SessionSummary | null {
  const points = reportPoints(session);
  const first = points[0];
  if (!first) return null;
  let peak = first;
  let lowest = first;
  let total = 0;
  for (const point of points) {
    total += point.percent;
    if (point.percent > peak.percent) peak = point;
    if (point.percent < lowest.percent) lowest = point;
  }
  return { average: total / points.length, peak, lowest };
}

/** Every stretch where attention was under the low-attention line (60%). */
export function findDips(session: SessionReport): Dip[] {
  const dips: Dip[] = [];
  let current: Dip | null = null;
  session.attention.forEach((percent, index) => {
    const offsetSeconds = index * session.intervalSeconds;
    if (percent !== null && percent < ATTENTION_RULES.lowAttentionBelowPercent) {
      const point = { offsetSeconds, percent };
      if (!current) {
        current = { fromSeconds: offsetSeconds, toSeconds: offsetSeconds, lowest: point };
        dips.push(current);
      } else {
        current.toSeconds = offsetSeconds;
        if (percent < current.lowest.percent) current.lowest = point;
      }
    } else {
      current = null;
    }
  });
  return dips;
}

/** 1440 -> "24:00" (minutes:seconds from the start of the lecture). */
export function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Clock time a reading was taken: lecture started 18:00, 1440 seconds in -> "6:24 PM". */
export function clockTime(startMinute: number, offsetSeconds: number): string {
  const minuteOfDay = (startMinute + Math.floor(offsetSeconds / 60)) % (24 * 60);
  const hour24 = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${hour24 < 12 ? "AM" : "PM"}`;
}

/** Length of the lecture in seconds. */
export function sessionLengthSeconds(session: SessionReport): number {
  return session.attention.length * session.intervalSeconds;
}

/**
 * Turns one-reading-per-second into one reading per `bucketSeconds` by averaging.
 * A bucket in which nobody was in view stays null.
 */
export function bucketSamples(
  secondSamples: (number | null)[],
  bucketSeconds: number,
): (number | null)[] {
  const buckets: (number | null)[] = [];
  for (let start = 0; start < secondSamples.length; start += bucketSeconds) {
    const values = secondSamples
      .slice(start, start + bucketSeconds)
      .filter((value): value is number => value !== null);
    buckets.push(
      values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length,
    );
  }
  return buckets;
}

/** The report as CSV text, one row per reading. */
export function sessionCsv(session: SessionReport, className: string): string {
  const rows = [
    ["Class", className],
    ["Date", session.date],
    [],
    ["Elapsed (min:sec)", "Clock time", "Class attention %"],
    ...session.attention.map((percent, index) => {
      const offset = index * session.intervalSeconds;
      return [
        formatElapsed(offset),
        clockTime(session.startMinute, offset),
        percent === null ? "no faces in view" : String(Math.round(percent)),
      ];
    }),
  ];
  // Quotes keep commas inside a value (such as a class name) from splitting the column.
  return rows
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
}
