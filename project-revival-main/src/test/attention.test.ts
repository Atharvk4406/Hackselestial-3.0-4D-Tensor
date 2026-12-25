// Checks the rules that decide a student's status, the class figure and the teaching-aid prompt.
import { describe, expect, it } from "vitest";

import {
  anonymousLabel,
  attentionBand,
  classAttentionPercent,
  isSustainedLowAttention,
  lowAttentionRunSeconds,
  statusFor,
  type FaceSignals,
} from "@/lib/attention";
import { createTracker, updateTracks, type FaceObservation } from "@/lib/face-tracker";

const facingBoard: FaceSignals = {
  yawDegrees: 3,
  pitchDegrees: -2,
  gazeOffset: 0.1,
  eyeClosure: 0.05,
};

describe("student status", () => {
  it("is attentive when head and eyes face the board", () => {
    expect(statusFor(facingBoard, 0)).toBe("attentive");
  });

  it("is distracted when the head is turned or the eyes look away", () => {
    expect(statusFor({ ...facingBoard, yawDegrees: 40 }, 0)).toBe("distracted");
    expect(statusFor({ ...facingBoard, gazeOffset: 0.8 }, 0)).toBe("distracted");
  });

  it("treats closed eyes as a blink at first and as drowsy once they stay closed", () => {
    const closed = { ...facingBoard, eyeClosure: 0.9 };
    expect(statusFor(closed, 0.2)).toBe("attentive");
    expect(statusFor(closed, 2)).toBe("drowsy");
  });
});

describe("class attention", () => {
  it("is the share of students in view who are attentive", () => {
    expect(classAttentionPercent(["attentive", "attentive", "distracted", "drowsy"])).toBe(50);
    expect(classAttentionPercent([])).toBeNull();
  });

  it("is labelled engaged from 75%, mixed from 60% and low below 60%", () => {
    expect(attentionBand(75).label).toBe("Engaged");
    expect(attentionBand(60).label).toBe("Mixed");
    expect(attentionBand(59).label).toBe("Low attention");
  });
});

describe("teaching-aid prompt", () => {
  const seconds = (count: number, percent: number | null) =>
    Array.from({ length: count }, () => percent);

  it("shows only after attention has stayed below 60% for a sustained period", () => {
    expect(isSustainedLowAttention(seconds(19, 40))).toBe(false);
    expect(isSustainedLowAttention(seconds(20, 40))).toBe(true);
    expect(isSustainedLowAttention(seconds(60, 60))).toBe(false);
  });

  it("starts counting again once attention recovers or nobody is in view", () => {
    expect(lowAttentionRunSeconds([...seconds(30, 40), 80, ...seconds(5, 40)])).toBe(5);
    expect(lowAttentionRunSeconds([...seconds(30, 40), null])).toBe(0);
  });
});

describe("anonymous student numbers", () => {
  const face = (x: number): FaceObservation => ({
    box: { x, y: 0.3, width: 0.1, height: 0.15 },
    signals: facingBoard,
  });

  it("uses numbers, never names", () => {
    expect(anonymousLabel(1)).toBe("Student #01");
    expect(anonymousLabel(12)).toBe("Student #12");
  });

  it("keeps the same number on a face as it moves a little between frames", () => {
    const tracker = createTracker();
    updateTracks(tracker, [face(0.2), face(0.6)], 0);
    updateTracks(tracker, [face(0.62), face(0.21)], 100);
    expect(tracker.tracks.map((track) => [track.id, track.box.x])).toEqual([
      [1, 0.21],
      [2, 0.62],
    ]);
  });

  it("forgets a student who has left the picture and gives a returning face a new number", () => {
    const tracker = createTracker();
    updateTracks(tracker, [face(0.2)], 0);
    updateTracks(tracker, [], 3500);
    expect(tracker.tracks).toHaveLength(0);
    updateTracks(tracker, [face(0.2)], 4000);
    expect(tracker.tracks[0]?.id).toBe(2);
  });
});
