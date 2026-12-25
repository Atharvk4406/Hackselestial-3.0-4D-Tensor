// Draws one camera frame onto the canvas: the picture, a blur over each face (when asked)
// and a coloured box with the student's anonymous number and status.
import { anonymousLabel, statusLabels, type AttentionStatus } from "@/lib/attention";
import type { Track } from "@/lib/face-tracker";

export type FeedColours = Record<AttentionStatus, string> & { label: string };

/** Reads the box colours from the design tokens in src/styles.css. */
export function readFeedColours(): FeedColours {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string) => styles.getPropertyValue(name).trim();
  return {
    attentive: read("--feed-attentive"),
    distracted: read("--feed-distracted"),
    drowsy: read("--feed-drowsy"),
    label: read("--feed-label"),
  };
}

// "all" blurs the whole picture, "faces" blurs each face that was found, "none" shows the picture as it is.
export type BlurMode = "all" | "faces" | "none";

// A face is blurred by shrinking it to a few pixels and stretching it back.
const PATCH = 8;
let patchCanvas: HTMLCanvasElement | null = null;
// The whole picture is blurred the same way, shrunk to this many pixels across.
const SMALL_WIDTH = 56;
let smallCanvas: HTMLCanvasElement | null = null;

export function drawFeed(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  tracks: Track[],
  blur: BlurMode,
  colours: FeedColours,
  showIds: boolean, // false in class-only mode: boxes show the status without a student number
): void {
  const width = video.videoWidth;
  const height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context || width === 0 || height === 0) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  if (blur === "all") {
    // Nobody can be recognised, including anyone the face model missed.
    smallCanvas ??= document.createElement("canvas");
    const smallHeight = Math.max(1, Math.round((SMALL_WIDTH * height) / width));
    smallCanvas.width = SMALL_WIDTH;
    smallCanvas.height = smallHeight;
    smallCanvas.getContext("2d")?.drawImage(video, 0, 0, SMALL_WIDTH, smallHeight);
    context.imageSmoothingEnabled = true;
    context.drawImage(smallCanvas, 0, 0, SMALL_WIDTH, smallHeight, 0, 0, width, height);
  } else {
    context.drawImage(video, 0, 0, width, height);
  }

  const lineWidth = Math.max(2, width / 320);
  const fontSize = Math.max(12, Math.round(width / 55));
  context.font = `600 ${fontSize}px "IBM Plex Sans", sans-serif`;
  context.textBaseline = "middle";

  for (const track of tracks) {
    // Grow the box a little so hair and chin are covered too.
    const padX = track.box.width * 0.2;
    const padY = track.box.height * 0.2;
    const x = Math.max(0, (track.box.x - padX) * width);
    const y = Math.max(0, (track.box.y - padY) * height);
    const boxWidth = Math.min(width - x, (track.box.width + padX * 2) * width);
    const boxHeight = Math.min(height - y, (track.box.height + padY * 2) * height);
    if (boxWidth <= 0 || boxHeight <= 0) continue;

    if (blur === "faces") {
      patchCanvas ??= document.createElement("canvas");
      patchCanvas.width = PATCH;
      patchCanvas.height = PATCH;
      const patch = patchCanvas.getContext("2d");
      if (patch) {
        patch.drawImage(video, x, y, boxWidth, boxHeight, 0, 0, PATCH, PATCH);
        context.imageSmoothingEnabled = true;
        context.drawImage(patchCanvas, 0, 0, PATCH, PATCH, x, y, boxWidth, boxHeight);
      }
    }

    const colour = colours[track.status];
    context.strokeStyle = colour;
    context.lineWidth = lineWidth;
    context.strokeRect(x, y, boxWidth, boxHeight);

    const status = statusLabels[track.status];
    const text = showIds ? `${anonymousLabel(track.id).replace("Student ", "")} ${status}` : status;
    const labelHeight = fontSize * 1.5;
    const labelWidth = context.measureText(text).width + fontSize * 0.8;
    const labelY = y >= labelHeight ? y - labelHeight : y;
    context.fillStyle = colour;
    context.fillRect(x - lineWidth / 2, labelY, labelWidth, labelHeight);
    context.fillStyle = colours.label;
    context.fillText(text, x + fontSize * 0.4 - lineWidth / 2, labelY + labelHeight / 2);
  }
}
