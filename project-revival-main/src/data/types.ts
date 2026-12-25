// Shared data shapes used across the app.
// When a real database is added later, its tables should match these types.

export type Batch = {
  id: string;
  name: string;
  subject: string;
  classLevel: string;
  schedule: string; // e.g. "Mon, Wed, Fri · 7:00–8:00 AM"
  teacher: string;
  capacity: number; // seats in the class
};

// Consent collected for one class. Counts only: no student or parent names are kept.
export type ConsentRecord = {
  batchId: string;
  students: number; // students enrolled in the class
  consents: number; // signed consent forms received
  noticeSent: boolean; // the parent notice has gone out
};

// One monitored lecture. Only class-level percentages are kept: no video, no faces, no per-student record.
export type SessionReport = {
  id: string;
  batchId: string;
  date: string; // ISO date, e.g. "2026-12-21"
  startMinute: number; // minutes after midnight when the lecture started, e.g. 18:00 -> 1080
  intervalSeconds: number; // time between two readings
  attention: (number | null)[]; // class attention % per reading; null when no face was in view
  source: "historical" | "live" | "sample";
};
