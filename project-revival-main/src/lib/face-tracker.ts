// Keeps the same anonymous number on a face from one video frame to the next by following its position.
// It never compares what faces look like, so it cannot recognise a person: a student who leaves the
// picture and comes back simply gets the next free number.
import { eyesClosed, statusFor, type AttentionStatus, type FaceSignals } from "./attention";

// A rectangle in the picture. All values are fractions of the picture size (0 to 1).
export type Box = { x: number; y: number; width: number; height: number };

export type FaceObservation = { box: Box; signals: FaceSignals };

export type Track = {
  id: number;
  box: Box;
  signals: FaceSignals;
  status: AttentionStatus;
  lastSeen: number; // time in milliseconds
  eyesClosedSince: number | null;
  frames: number; // frames this student was seen in
  attentiveFrames: number; // ...of which attentive
};

export type TrackerState = { tracks: Track[]; nextId: number };

// A student not seen for this long is dropped from the list.
export const FORGET_AFTER_MS = 3000;

export function createTracker(): TrackerState {
  return { tracks: [], nextId: 1 };
}

function centre(box: Box) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Updates the tracker with the faces found in the newest frame. */
export function updateTracks(state: TrackerState, faces: FaceObservation[], now: number): void {
  // Every possible pairing of a known student and a new face that are close enough to be the same.
  const pairs: { track: Track; faceIndex: number; distance: number }[] = [];
  for (const track of state.tracks) {
    faces.forEach((face, faceIndex) => {
      const a = centre(track.box);
      const b = centre(face.box);
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const reach = Math.max(track.box.width, face.box.width) * 1.2;
      if (distance <= reach) pairs.push({ track, faceIndex, distance });
    });
  }
  pairs.sort((a, b) => a.distance - b.distance);

  // Closest pairs win; each student and each face is used once.
  const usedTracks = new Set<number>();
  const usedFaces = new Set<number>();
  for (const pair of pairs) {
    if (usedTracks.has(pair.track.id) || usedFaces.has(pair.faceIndex)) continue;
    const face = faces[pair.faceIndex];
    if (!face) continue;
    usedTracks.add(pair.track.id);
    usedFaces.add(pair.faceIndex);
    applyObservation(pair.track, face, now);
  }

  // Faces that match nobody are new students.
  faces.forEach((face, faceIndex) => {
    if (usedFaces.has(faceIndex)) return;
    const track: Track = {
      id: state.nextId++,
      box: face.box,
      signals: face.signals,
      status: "attentive",
      lastSeen: now,
      eyesClosedSince: null,
      frames: 0,
      attentiveFrames: 0,
    };
    applyObservation(track, face, now);
    state.tracks.push(track);
  });

  state.tracks = state.tracks.filter((track) => now - track.lastSeen <= FORGET_AFTER_MS);
}

function applyObservation(track: Track, face: FaceObservation, now: number): void {
  track.box = face.box;
  track.signals = face.signals;
  track.lastSeen = now;
  if (eyesClosed(face.signals)) {
    track.eyesClosedSince ??= now;
  } else {
    track.eyesClosedSince = null;
  }
  const closedSeconds = track.eyesClosedSince === null ? 0 : (now - track.eyesClosedSince) / 1000;
  track.status = statusFor(face.signals, closedSeconds);
  track.frames++;
  if (track.status === "attentive") track.attentiveFrames++;
}

/** Share of the session a student has been attentive, 0–100. */
export function sessionAttentionPercent(track: Track): number {
  return track.frames === 0 ? 0 : (track.attentiveFrames / track.frames) * 100;
}
