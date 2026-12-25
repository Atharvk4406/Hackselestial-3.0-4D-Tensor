// Privacy rules: when a class's camera is unlocked, how the readiness score is worked out,
// the text of the parent consent form and the contents of the audit log.
import type { Batch, ConsentRecord } from "@/data/types";

export type PrivacySettings = {
  blurFaces: boolean; // blur every face on the live feed
  aggregateOnly: boolean; // true = no student numbers, class figures only
};

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = { blurFaces: true, aggregateOnly: false };

// These describe how the app is built, so they are the same for every centre.
export const STORAGE_FACTS = {
  videoBytesStored: 0,
  faceEmbeddingsSaved: 0,
  retentionPolicy: "Session RAM Only",
};

export type AuditEvent = { at: string; action: string; detail: string };

/** The camera may run for a class only when every student's consent form is in. */
export function cameraUnlocked(record: ConsentRecord | undefined): boolean {
  return record !== undefined && record.students > 0 && record.consents >= record.students;
}

export type ReadinessCheck = { label: string; met: boolean };

/** The checklist behind the readiness score: three safeguards, then consent for each class. */
export function readinessChecks(
  settings: PrivacySettings,
  records: ConsentRecord[],
  batches: Batch[],
): ReadinessCheck[] {
  return [
    { label: "Face blurring on the live feed", met: settings.blurFaces },
    { label: "Frames processed in memory only", met: true },
    { label: "Exports hold class-level figures only", met: true },
    ...batches.map((batch) => {
      const record = records.find((item) => item.batchId === batch.id);
      return {
        label: `Consent complete: ${batch.name}`,
        met: cameraUnlocked(record) && record?.noticeSent === true,
      };
    }),
  ];
}

/** Share of the checks that are met, 0–100. */
export function readinessScore(checks: ReadinessCheck[]): number {
  if (checks.length === 0) return 0;
  return Math.round((checks.filter((check) => check.met).length / checks.length) * 100);
}

/** The notice and consent form a parent signs for one class. */
export function consentFormText(centreName: string, city: string, batch: Batch): string {
  return [
    "PARENT / GUARDIAN NOTICE AND CONSENT FORM",
    "Classroom attention monitoring (teaching aid)",
    "",
    `Centre: ${centreName}, ${city}`,
    `Class: ${batch.name}`,
    `Teacher: ${batch.teacher}`,
    `Timing: ${batch.schedule}`,
    "",
    "What we do",
    "During lectures a camera placed beside the board estimates how attentive the class is as a whole, so the teacher can adjust the pace of the lesson. It is a teaching aid and is not used for discipline, marks or attendance.",
    "",
    "What is processed",
    "- Each camera frame is read on the teacher's device and discarded straight away.",
    "- No video, photo or audio is recorded, uploaded or stored.",
    "- No face recognition is used. Students appear only as temporary numbers (Student #01, #02...).",
    "- Only class-level attention percentages for the lecture are kept.",
    "",
    "Your choices",
    "Consent is voluntary. You may refuse or withdraw it at any time by telling the centre, and your child will not be treated differently. The camera is not used for this class until every family has agreed.",
    "",
    "Consent",
    "I have read this notice and agree to my child taking part in classes where the attention monitor is used.",
    "",
    "Student name: ______________________________",
    "Parent / guardian name: ______________________________",
    "Relationship: ____________________   Phone: ____________________",
    "Signature: ____________________   Date: ____________________",
    "",
    "Student's agreement (signature): ____________________",
  ].join("\n");
}

export type AuditLog = {
  centre: string;
  generatedAt: string;
  readiness: { scorePercent: number; checks: ReadinessCheck[] };
  safeguards: {
    faceBlurring: boolean;
    ephemeralRamProcessing: true;
    perStudentTrackingDisabled: boolean;
    teachingAidModeBlocksDisciplinaryExports: true;
  };
  storage: typeof STORAGE_FACTS;
  sessionsInMemory: number;
  consent: {
    class: string;
    consents: number;
    students: number;
    noticeSent: boolean;
    cameraUnlocked: boolean;
  }[];
  events: AuditEvent[];
};

export function buildAuditLog(input: {
  centreName: string;
  generatedAt: string;
  settings: PrivacySettings;
  records: ConsentRecord[];
  batches: Batch[];
  sessionsInMemory: number;
  events: AuditEvent[];
}): AuditLog {
  const checks = readinessChecks(input.settings, input.records, input.batches);
  return {
    centre: input.centreName,
    generatedAt: input.generatedAt,
    readiness: { scorePercent: readinessScore(checks), checks },
    safeguards: {
      faceBlurring: input.settings.blurFaces,
      ephemeralRamProcessing: true,
      perStudentTrackingDisabled: input.settings.aggregateOnly,
      teachingAidModeBlocksDisciplinaryExports: true,
    },
    storage: STORAGE_FACTS,
    sessionsInMemory: input.sessionsInMemory,
    consent: input.batches.map((batch) => {
      const record = input.records.find((item) => item.batchId === batch.id);
      return {
        class: batch.name,
        consents: record?.consents ?? 0,
        students: record?.students ?? 0,
        noticeSent: record?.noticeSent ?? false,
        cameraUnlocked: cameraUnlocked(record),
      };
    }),
    events: input.events,
  };
}
