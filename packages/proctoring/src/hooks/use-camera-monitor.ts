"use client";

import { useCallback, useEffect, useState } from "react";

import { useProctoringPermissions } from "./use-proctoring-permissions";
import type { CameraMonitorState } from "../types";

export function useCameraMonitor() {
  const { mediaStream, isRequesting, error, requestMedia, stopMedia } = useProctoringPermissions();
  const track = mediaStream?.getVideoTracks()[0] ?? null;
  const activeTrack = track?.readyState === "live" ? track : null;
  const [isEnabled, setIsEnabled] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    setIsEnabled(activeTrack?.enabled ?? false);
    setIsMuted(activeTrack ? activeTrack.muted || !activeTrack.enabled : false);
    if (!activeTrack) return;
    const updateTrackState = () => {
      setIsEnabled(activeTrack.enabled);
      setIsMuted(activeTrack.muted || !activeTrack.enabled);
    };
    activeTrack.addEventListener("mute", updateTrackState);
    activeTrack.addEventListener("unmute", updateTrackState);
    activeTrack.addEventListener("ended", updateTrackState);
    return () => {
      activeTrack.removeEventListener("mute", updateTrackState);
      activeTrack.removeEventListener("unmute", updateTrackState);
      activeTrack.removeEventListener("ended", updateTrackState);
    };
  }, [activeTrack]);

  const startCamera = useCallback(
    () => requestMedia({ camera: true, microphone: false }),
    [requestMedia],
  );
  const stopCamera = useCallback(() => stopMedia(), [stopMedia]);
  const setCameraEnabled = useCallback(
    (enabled: boolean) => {
      if (!activeTrack) return false;
      activeTrack.enabled = enabled;
      setIsEnabled(enabled);
      setIsMuted(!enabled || activeTrack.muted);
      return true;
    },
    [activeTrack],
  );

  const state: CameraMonitorState = {
    status: isRequesting ? "requesting" : error ? "error" : activeTrack ? "active" : "inactive",
    stream: activeTrack ? mediaStream : null,
    deviceId: activeTrack?.getSettings().deviceId ?? null,
    isEnabled,
    isMuted,
    isFaceDetected: null,
    lastFrameAt: null,
    error,
  };

  return { ...state, state, startCamera, stopCamera, setCameraEnabled };
}
