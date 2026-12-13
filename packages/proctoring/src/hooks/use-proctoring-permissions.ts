"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ProctoringPermission } from "../types";

export type ProctoringPermissionError =
  "unsupported" | "insecureContext" | "permissionDenied" | "deviceNotFound" | "requestFailed";

export interface ProctoringMediaRequirements {
  camera: boolean;
  microphone: boolean;
}

const initialPermissions: ProctoringPermission = {
  camera: "prompt",
  microphone: "prompt",
  screen: "prompt",
};

const permissionError = (error: unknown): ProctoringPermissionError => {
  if (error instanceof DOMException) {
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return "deviceNotFound";
    }
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      return "permissionDenied";
    }
  }
  return "requestFailed";
};

export function useProctoringPermissions() {
  const [permissions, setPermissions] = useState<ProctoringPermission>(initialPermissions);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [error, setError] = useState<ProctoringPermissionError | null>(null);
  const tracks = useRef(new Map<"camera" | "microphone", MediaStreamTrack>());
  const screenStreamRef = useRef<MediaStream | null>(null);

  const stopMedia = useCallback(() => {
    for (const track of tracks.current.values()) track.stop();
    tracks.current.clear();
    setMediaStream(null);

    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    setScreenStream(null);
    setPermissions(initialPermissions);
    setError(null);
  }, []);

  const requestMedia = useCallback(
    async (requirements: ProctoringMediaRequirements) => {
      if (!requirements.camera && !requirements.microphone) return true;

      if (!globalThis.isSecureContext) {
        setPermissions((current) => ({
          ...current,
          camera: requirements.camera ? "unavailable" : current.camera,
          microphone: requirements.microphone ? "unavailable" : current.microphone,
        }));
        setError("insecureContext");
        return false;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissions((current) => ({
          ...current,
          camera: requirements.camera ? "unavailable" : current.camera,
          microphone: requirements.microphone ? "unavailable" : current.microphone,
        }));
        setError("unsupported");
        return false;
      }

      setIsRequesting(true);
      setError(null);
      let firstError: ProctoringPermissionError | null = null;
      const nextPermissions: ProctoringPermission = { ...permissions };

      try {
        for (const device of ["camera", "microphone"] as const) {
          if (!requirements[device]) continue;

          const existingTrack = tracks.current.get(device);
          if (existingTrack?.readyState === "live") {
            nextPermissions[device] = "granted";
            continue;
          }

          try {
            const stream = await navigator.mediaDevices.getUserMedia(
              device === "camera" ? { video: true, audio: false } : { video: false, audio: true },
            );
            const track =
              device === "camera" ? stream.getVideoTracks()[0] : stream.getAudioTracks()[0];

            if (!track) {
              stream.getTracks().forEach((streamTrack) => streamTrack.stop());
              nextPermissions[device] = "unavailable";
              firstError ??= "deviceNotFound";
              continue;
            }

            tracks.current.get(device)?.stop();
            tracks.current.set(device, track);
            for (const extraTrack of stream.getTracks()) {
              if (extraTrack !== track) extraTrack.stop();
            }
            nextPermissions[device] = "granted";
          } catch (requestError) {
            nextPermissions[device] =
              requestError instanceof DOMException &&
              (requestError.name === "NotFoundError" ||
                requestError.name === "DevicesNotFoundError")
                ? "unavailable"
                : "denied";
            firstError ??= permissionError(requestError);
          }
        }

        setPermissions(nextPermissions);
        setMediaStream(new MediaStream(Array.from(tracks.current.values())));
        setError(firstError);
        return (
          (!requirements.camera || nextPermissions.camera === "granted") &&
          (!requirements.microphone || nextPermissions.microphone === "granted")
        );
      } finally {
        setIsRequesting(false);
      }
    },
    [permissions],
  );

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    setScreenStream(null);
    setPermissions((current) => ({ ...current, screen: "prompt" }));
  }, []);

  const requestScreenShare = useCallback(async () => {
    if (!globalThis.isSecureContext) {
      setPermissions((current) => ({ ...current, screen: "unavailable" }));
      setError("insecureContext");
      return false;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setPermissions((current) => ({ ...current, screen: "unavailable" }));
      setError("unsupported");
      return false;
    }

    setError(null);
    try {
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setScreenStream(stream);
      setPermissions((current) => ({ ...current, screen: "granted" }));
      stream.getVideoTracks()[0]?.addEventListener(
        "ended",
        () => {
          screenStreamRef.current = null;
          setScreenStream(null);
          setPermissions((current) => ({ ...current, screen: "prompt" }));
        },
        { once: true },
      );
      return true;
    } catch (requestError) {
      if (permissionError(requestError) === "permissionDenied") return false;
      setError(permissionError(requestError));
      return false;
    }
  }, []);

  useEffect(
    () => () => {
      for (const track of tracks.current.values()) track.stop();
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  return {
    permissions,
    mediaStream,
    screenStream,
    isRequesting,
    error,
    requestMedia,
    requestScreenShare,
    stopScreenShare,
    stopMedia,
  };
}
