// Checks the figures shown on Session Reports and the CSV export.
import { describe, expect, it } from "vitest";

import type { SessionReport } from "@/data/types";
import {
  bucketSamples,
  clockTime,
  findDips,
  formatElapsed,
  sessionCsv,
  summariseSession,
} from "@/lib/session-report";

const session: SessionReport = {
  id: "t1",
  batchId: "b3",
  date: "2026-12-21",
  startMinute: 18 * 60,
  intervalSeconds: 180,
  attention: [80, 90, 58, 50, 70, null, 55, 75],
  source: "sample",
};

describe("session summary", () => {
  it("gives the average, the peak and the lowest reading with their times", () => {
    const summary = summariseSession(session);
    expect(summary?.average).toBeCloseTo(478 / 7);
    expect(summary?.peak).toEqual({ offsetSeconds: 180, percent: 90 });
    expect(summary?.lowest).toEqual({ offsetSeconds: 540, percent: 50 });
  });

  it("has no summary when no face was ever in view", () => {
    expect(summariseSession({ ...session, attention: [null, null] })).toBeNull();
  });
});

describe("dips", () => {
  it("groups consecutive readings below 60% into one dip", () => {
    expect(findDips(session)).toEqual([
      { fromSeconds: 360, toSeconds: 540, lowest: { offsetSeconds: 540, percent: 50 } },
      { fromSeconds: 1080, toSeconds: 1080, lowest: { offsetSeconds: 1080, percent: 55 } },
    ]);
  });
});

describe("timestamps", () => {
  it("shows time into the lecture and the clock time", () => {
    expect(formatElapsed(1440)).toBe("24:00");
    expect(clockTime(18 * 60, 1440)).toBe("6:24 PM");
    expect(clockTime(7 * 60, 0)).toBe("7:00 AM");
    expect(clockTime(11 * 60 + 50, 900)).toBe("12:05 PM");
  });
});

describe("live readings", () => {
  it("averages per-second readings into buckets and keeps empty buckets empty", () => {
    expect(bucketSamples([60, 80, null, null, 40], 2)).toEqual([70, null, 40]);
  });
});

describe("CSV export", () => {
  it("has one row per reading under the header", () => {
    const lines = sessionCsv(session, "Class 10 Maths, Board Prep").split("\r\n");
    expect(lines[0]).toBe('"Class","Class 10 Maths, Board Prep"');
    expect(lines[3]).toBe('"Elapsed (min:sec)","Clock time","Class attention %"');
    expect(lines[4]).toBe('"0:00","6:00 PM","80"');
    expect(lines[9]).toBe('"15:00","6:15 PM","no faces in view"');
    expect(lines).toHaveLength(12);
  });
});
