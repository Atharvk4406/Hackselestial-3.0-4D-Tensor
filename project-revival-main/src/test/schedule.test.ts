// Checks that batch timing text is read into the right class days.
import { describe, expect, it } from "vitest";

import { isClassDay, scheduleDays, scheduleTime, weekdayName } from "@/lib/schedule";

describe("batch schedule", () => {
  it("reads a list of days", () => {
    expect(scheduleDays("Tue, Thu, Sat · 5:00–6:30 PM")).toEqual([2, 4, 6]);
  });

  it("reads a range of days", () => {
    expect(scheduleDays("Mon to Fri · 6:00–7:30 PM")).toEqual([1, 2, 3, 4, 5]);
  });

  it("knows whether a batch meets on a date", () => {
    // 22 Dec 2026 is a Tuesday.
    expect(weekdayName("2026-12-22")).toBe("Tue");
    expect(isClassDay("Tue, Thu, Sat · 5:00–6:30 PM", "2026-12-22")).toBe(true);
    expect(isClassDay("Mon to Fri · 6:00–7:30 PM", "2026-12-22")).toBe(true);
    expect(isClassDay("Mon, Wed, Fri · 7:00–8:00 AM", "2026-12-22")).toBe(false);
    expect(isClassDay("Sat, Sun · 9:00–11:00 AM", "2026-12-22")).toBe(false);
  });

  it("returns no days for text it cannot read, and picks out the time", () => {
    expect(scheduleDays("Evenings")).toEqual([]);
    expect(scheduleTime("Sat, Sun · 9:00–11:00 AM")).toBe("9:00–11:00 AM");
  });
});
