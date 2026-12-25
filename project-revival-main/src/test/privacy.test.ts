// Checks the privacy rules: when a class's camera unlocks and how the readiness score is worked out.
import { describe, expect, it } from "vitest";

import type { Batch, ConsentRecord } from "@/data/types";
import { cameraUnlocked, readinessChecks, readinessScore } from "@/lib/privacy";

const batch = (id: string): Batch => ({
  id,
  name: `Class ${id}`,
  subject: "Maths",
  classLevel: "Class 8",
  schedule: "Mon · 7:00–8:00 AM",
  teacher: "Teacher",
  capacity: 20,
});
const record = (batchId: string, consents: number, noticeSent = true): ConsentRecord => ({
  batchId,
  students: 20,
  consents,
  noticeSent,
});

describe("camera permission", () => {
  it("stays blocked while any consent is pending", () => {
    expect(cameraUnlocked(record("a", 18))).toBe(false);
    expect(cameraUnlocked(undefined)).toBe(false);
  });

  it("unlocks when every student's consent is in", () => {
    expect(cameraUnlocked(record("a", 20))).toBe(true);
  });
});

describe("readiness score", () => {
  const batches = [batch("a"), batch("b")];

  it("is 100% only when face blurring is on and every class has full consent and a notice sent", () => {
    const records = [record("a", 20), record("b", 20)];
    const on = { blurFaces: true, aggregateOnly: false };
    expect(readinessScore(readinessChecks(on, records, batches))).toBe(100);
    expect(readinessScore(readinessChecks({ ...on, blurFaces: false }, records, batches))).toBe(80);
  });

  it("drops for a class with pending consent or no notice", () => {
    const on = { blurFaces: true, aggregateOnly: false };
    expect(readinessScore(readinessChecks(on, [record("a", 20), record("b", 18)], batches))).toBe(
      80,
    );
    expect(
      readinessScore(readinessChecks(on, [record("a", 20), record("b", 20, false)], batches)),
    ).toBe(80);
  });
});
