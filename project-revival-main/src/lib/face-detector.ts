// Loads the face model (MediaPipe Face Landmarker) and reads each video frame with it, inside the browser.
// Frames are handed straight to the model in memory: nothing is uploaded and nothing is saved.
// The model files themselves are downloaded once from the two addresses below.
import type { FaceObservation } from "./face-tracker";

// Must match the @mediapipe/tasks-vision version in package.json.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// The most faces looked for in one frame.
const MAX_FACES = 20;

export type FaceDetector = {
  detect: (video: HTMLVideoElement, timeMs: number) => FaceObservation[];
  close: () => void;
};

export async function loadFaceDetector(): Promise<FaceDetector> {
  // Imported here, not at the top of the file, because the library only works in a browser.
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(WASM_URL);
  const landmarker = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
    runningMode: "VIDEO",
    numFaces: MAX_FACES,
    // Lower than the default 0.5 so smaller faces at the back and turned heads are still found.
    minFaceDetectionConfidence: 0.3,
    minFacePresenceConfidence: 0.3,
    minTrackingConfidence: 0.3,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });

  return {
    detect(video, timeMs) {
      const result = landmarker.detectForVideo(video, timeMs);
      const faces: FaceObservation[] = [];

      result.faceLandmarks.forEach((landmarks, index) => {
        // Box around all the points found on the face.
        let minX = 1;
        let minY = 1;
        let maxX = 0;
        let maxY = 0;
        for (const point of landmarks) {
          minX = Math.min(minX, point.x);
          minY = Math.min(minY, point.y);
          maxX = Math.max(maxX, point.x);
          maxY = Math.max(maxY, point.y);
        }
        if (maxX <= minX || maxY <= minY) return;

        // Eye measurements, each 0 to 1.
        const scores = new Map<string, number>();
        for (const category of result.faceBlendshapes[index]?.categories ?? []) {
          scores.set(category.categoryName, category.score);
        }
        const score = (name: string) => scores.get(name) ?? 0;
        const lookLeft = (score("eyeLookOutLeft") + score("eyeLookInRight")) / 2;
        const lookRight = (score("eyeLookInLeft") + score("eyeLookOutRight")) / 2;
        const lookUp = (score("eyeLookUpLeft") + score("eyeLookUpRight")) / 2;

        // Head rotation from the 4x4 matrix (stored column by column).
        const matrix = result.facialTransformationMatrixes[index]?.data ?? [];
        const toDegrees = 180 / Math.PI;
        const yaw = Math.atan2(matrix[8] ?? 0, matrix[10] ?? 1) * toDegrees;
        const pitch = Math.asin(Math.max(-1, Math.min(1, -(matrix[9] ?? 0)))) * toDegrees;

        faces.push({
          box: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
          signals: {
            yawDegrees: yaw,
            pitchDegrees: pitch,
            gazeOffset: Math.max(lookLeft, lookRight, lookUp),
            eyeClosure: (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2,
          },
        });
      });
      return faces;
    },
    close: () => landmarker.close(),
  };
}
