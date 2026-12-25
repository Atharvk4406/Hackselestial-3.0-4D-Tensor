// Small helpers for showing dates and percentages the same way everywhere.

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-12-10" -> "10 Dec 2026". */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  const monthName = MONTH_NAMES[Number(month) - 1];
  if (!year || !day || !monthName) return isoDate;
  return `${Number(day)} ${monthName} ${year}`;
}

/** 88.47 -> "88%". */
export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}
