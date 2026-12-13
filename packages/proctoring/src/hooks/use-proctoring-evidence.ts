"use client";

import { useCallback, useRef, useState } from "react";

export interface LocalProctoringEvidence {
  id: number;
  blob: Blob;
  capturedAt: string;
  mimeType: "image/jpeg";
}

export type ProctoringEvidenceError = "cameraUnavailable" | "cameraPaused" | "captureFailed";

const MAX_EVIDENCE_ITEMS = 10;

export function useProctoringEvidence() {
  const [evidence, setEvidence] = useState<LocalProctoringEvidence[]>([]);
  const [error, setError] = useState<ProctoringEvidenceError | null>(null);
  const nextId = useRef(0);

  /** Captures one still frame on explicit call and keeps the Blob in memory only. */
  const captureFrame = useCallback(async (stream: MediaStream) => {
    const track = stream.getVideoTracks().find((item) => item.readyState === "live");
    if (!track) {
      setError("cameraUnavailable");
      return null;
    }
    if (!track.enabled || track.muted) {
      setError("cameraPaused");
      return null;
    }

    setError(null);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;

    try {
      const metadata = new Promise<void>((resolve, reject) => {
        video.addEventListener("loadedmetadata", () => resolve(), { once: true });
        video.addEventListener("error", () => reject(new Error("Video frame could not be read.")), {
          once: true,
        });
      });
      video.srcObject = new MediaStream([track]);
      await video.play();
      await metadata;

      if (video.videoWidth === 0 || video.videoHeight === 0) {
        throw new Error("Camera frame has no dimensions.");
      }

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas capture is unavailable.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (captured) => {
            if (captured) resolve(captured);
            else reject(new Error("The camera frame could not be encoded."));
          },
          "image/jpeg",
          0.9,
        );
      });
      const item: LocalProctoringEvidence = {
        id: ++nextId.current,
        blob,
        capturedAt: new Date().toISOString(),
        mimeType: "image/jpeg",
      };
      setEvidence((current) => [...current.slice(-(MAX_EVIDENCE_ITEMS - 1)), item]);
      return item;
    } catch {
      setError("captureFailed");
      return null;
    } finally {
      video.pause();
      video.srcObject = null;
    }
  }, []);

  const removeEvidence = useCallback((id: number) => {
    setEvidence((current) => current.filter((item) => item.id !== id));
  }, []);
  const clearEvidence = useCallback(() => setEvidence([]), []);

  return { evidence, error, captureFrame, removeEvidence, clearEvidence };
}
