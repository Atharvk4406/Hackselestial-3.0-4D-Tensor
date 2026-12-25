// The classes taught at the centre. Used by the class selector, Active Classes and Session Reports.
import type { Batch } from "./types";

export const sampleBatches: Batch[] = [
  {
    id: "b1",
    name: "Class 10 Maths — Board Prep",
    subject: "Mathematics",
    classLevel: "Class 10",
    schedule: "Mon to Fri · 6:00–7:30 PM",
    teacher: "Mrs. Kavita Deshpande",
    capacity: 20,
  },
  {
    id: "b2",
    name: "Class 12 Physics — JEE/CET",
    subject: "Physics",
    classLevel: "Class 12",
    schedule: "Mon, Wed, Fri · 4:30–6:00 PM",
    teacher: "Mr. Rohan Kulkarni",
    capacity: 18,
  },
  {
    id: "b3",
    name: "Class 9 Science — Foundation",
    subject: "Science",
    classLevel: "Class 9",
    schedule: "Tue, Thu, Sat · 5:00–6:30 PM",
    teacher: "Ms. Ananya Shah",
    capacity: 16,
  },
  {
    id: "b4",
    name: "Class 12 Commerce — Accounts",
    subject: "Accountancy",
    classLevel: "Class 12",
    schedule: "Sat, Sun · 9:00–11:00 AM",
    teacher: "Mr. Imran Shaikh",
    capacity: 14,
  },
];

// The class the Live Monitor opens with.
export const DEFAULT_CLASS_ID = "b1";
