// The rules that turn what the camera measures about a face into "Attentive", "Distracted" or "Drowsy",
// and the rules for the class as a whole. Change a number in ATTENTION_RULES to make a rule stricter or looser.
import type { Tone } from "@/components/common/StatusBadge";

export type AttentionStatus = "attentive" | "distracted" | "drowsy";

// What is measured for one face in one video frame.
export type FaceSignals = {
  yawDegrees: number; // head turned left/right, 0 = facing the camera
  pitchDegrees: number; // head tilted up/down, 0 = level
  gazeOffset: number; // 0 = eyes on the camera/board, 1 = eyes fully to one side or up
  eyeClosure: number; // 0 = eyes open, 1 = eyes shut
};

export const ATTENTION_RULES = {
  maxYawDegrees: 25, // head turned further than this counts as "Turned"
  maxPitchDegrees: 20, // head tilted further than this counts as "Turned"
  maxGazeOffset: 0.6, // eyes further off than this count as "Away"
  eyeClosedAbove: 0.55, // eye closure above this counts as "eyes shut"
  drowsyAfterSeconds: 1.5, // eyes shut this long is drowsiness, not a blink
  lowAttentionBelowPercent: 60, // class attention under this is "low"
  lowAttentionAfterSeconds: 20, // ...and staying low this long shows the teaching-aid prompt
  engagedFromPercent: 75, // class attention from this is "Engaged"
} as const;

/** Head pose: true when the head faces the board (the camera sits beside the board). */
export function headFocused(signals: FaceSignals): boolean {
  return (
    Math.abs(signals.yawDegrees) <= ATTENTION_RULES.maxYawDegrees &&
    Math.abs(signals.pitchDegrees) <= ATTENTION_RULES.maxPitchDegrees
  );
}

/** Eye gaze: true when the eyes look towards the board. */
export function gazeOnBoard(signals: FaceSignals): boolean {
  return signals.gazeOffset <= ATTENTION_RULES.maxGazeOffset;
}

export function eyesClosed(signals: FaceSignals): boolean {
  return signals.eyeClosure > ATTENTION_RULES.eyeClosedAbove;
}

/** Status of one student. `eyesClosedSeconds` is how long the eyes have been shut without a break. */
export function statusFor(signals: FaceSignals, eyesClosedSeconds: number): AttentionStatus {
  if (eyesClosed(signals) && eyesClosedSeconds >= ATTENTION_RULES.drowsyAfterSeconds) {
    return "drowsy";
  }
  if (!headFocused(signals) || !gazeOnBoard(signals)) return "distracted";
  return "attentive";
}

/** Share of students in view who are attentive, 0–100. Null when nobody is in view. */
export function classAttentionPercent(statuses: AttentionStatus[]): number | null {
  if (statuses.length === 0) return null;
  const attentive = statuses.filter((status) => status === "attentive").length;
  return (attentive / statuses.length) * 100;
}

/**
 * How many seconds class attention has stayed low, counting back from now.
 * `secondSamples` holds one class-attention reading per second (null = nobody in view).
 */
export function lowAttentionRunSeconds(secondSamples: (number | null)[]): number {
  let seconds = 0;
  for (let index = secondSamples.length - 1; index >= 0; index--) {
    const sample = secondSamples[index];
    if (sample == null || sample >= ATTENTION_RULES.lowAttentionBelowPercent) break;
    seconds++;
  }
  return seconds;
}

/** True when the teaching-aid prompt should show. */
export function isSustainedLowAttention(secondSamples: (number | null)[]): boolean {
  return lowAttentionRunSeconds(secondSamples) >= ATTENTION_RULES.lowAttentionAfterSeconds;
}

/** Label and colour for a class-attention figure. */
export function attentionBand(percent: number): { label: string; tone: Tone } {
  if (percent >= ATTENTION_RULES.engagedFromPercent) return { label: "Engaged", tone: "success" };
  if (percent >= ATTENTION_RULES.lowAttentionBelowPercent)
    return { label: "Mixed", tone: "warning" };
  return { label: "Low attention", tone: "danger" };
}

export const statusLabels: Record<AttentionStatus, string> = {
  attentive: "Attentive",
  distracted: "Distracted",
  drowsy: "Drowsy",
};

export const statusTones: Record<AttentionStatus, Tone> = {
  attentive: "success",
  distracted: "danger",
  drowsy: "warning",
};

/** 3 -> "Student #03". Students are numbered in the order they come into view; no names are used. */
export function anonymousLabel(id: number): string {
  return `Student #${String(id).padStart(2, "0")}`;
}
