// Reads a batch's timing text (e.g. "Mon, Wed, Fri · 7:00–8:00 AM") to tell which days it meets.
// Used to show "today's classes" on the Dashboard and Attendance pages.

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Day numbers a batch meets on (0 = Sunday … 6 = Saturday). Empty if the text has no day names. */
export function scheduleDays(schedule: string): number[] {
  const daysPart = (schedule.split("·")[0] ?? "").trim();
  const days = new Set<number>();

  for (const piece of daysPart.split(",")) {
    // A piece is either one day ("Mon") or a range ("Mon to Fri").
    const [fromText, toText] = piece.split(/\s+to\s+|\s*[-–]\s*/i);
    const from = dayNumber(fromText);
    const to = dayNumber(toText);
    if (from === -1) continue;
    if (to === -1) {
      days.add(from);
      continue;
    }
    // Walk forward from the first day to the last, wrapping past Saturday if needed.
    for (let day = from; ; day = (day + 1) % 7) {
      days.add(day);
      if (day === to) break;
    }
  }
  return [...days].sort((a, b) => a - b);
}

function dayNumber(text: string | undefined): number {
  if (!text) return -1;
  return DAY_NAMES.findIndex((name) => text.trim().toLowerCase().startsWith(name.toLowerCase()));
}

/** Day of the week for an ISO date: "2026-12-22" -> 2 (Tuesday). */
export function weekdayOf(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/** "2026-12-22" -> "Tue". */
export function weekdayName(isoDate: string): string {
  return DAY_NAMES[weekdayOf(isoDate)] ?? "";
}

/** True when the batch has a class on the given date. */
export function isClassDay(schedule: string, isoDate: string): boolean {
  return scheduleDays(schedule).includes(weekdayOf(isoDate));
}

/** The time part of the timing text: "Mon, Wed, Fri · 7:00–8:00 AM" -> "7:00–8:00 AM". */
export function scheduleTime(schedule: string): string {
  return (schedule.split("·")[1] ?? "").trim();
}
