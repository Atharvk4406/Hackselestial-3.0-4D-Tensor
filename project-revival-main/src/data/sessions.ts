// Baseline historical class-level reports provided with the coaching centre workspace.
// One class-attention reading every 3 minutes.
import type { SessionReport } from "./types";

export const sampleSessions: SessionReport[] = [
  {
    id: "s1",
    batchId: "b3",
    date: "2026-12-21",
    startMinute: 18 * 60,
    intervalSeconds: 180,
    attention: [
      82, 85, 88, 86, 84, 81, 79, 76, 72, 68, 63, 57, 54, 58, 66, 73, 78, 81, 80, 77, 74, 70, 65,
      59, 55, 52, 61, 69, 74, 78,
    ],
    source: "historical",
  },
  {
    id: "s2",
    batchId: "b4",
    date: "2026-12-21",
    startMinute: 16 * 60 + 30,
    intervalSeconds: 180,
    attention: [
      78, 81, 83, 84, 86, 85, 82, 80, 77, 75, 73, 71, 68, 66, 64, 62, 65, 70, 74, 77, 79, 80, 78,
      75, 72, 69, 67, 66, 70, 73,
    ],
    source: "historical",
  },
  {
    id: "s3",
    batchId: "b1",
    date: "2026-12-21",
    startMinute: 7 * 60,
    intervalSeconds: 180,
    attention: [69, 73, 78, 82, 85, 87, 88, 86, 84, 83, 81, 78, 76, 74, 71, 69, 66, 64, 67, 70],
    source: "historical",
  },
  {
    id: "s4",
    batchId: "b2",
    date: "2026-12-19",
    startMinute: 17 * 60,
    intervalSeconds: 180,
    attention: [
      74, 77, 79, 76, 72, 67, 61, 56, 51, 48, 55, 63, 70, 75, 78, 80, 79, 76, 73, 71, 68, 64, 60,
      58, 62, 67, 71, 74, 76, 75,
    ],
    source: "historical",
  },
];
