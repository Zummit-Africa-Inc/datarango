"use client";

import { useCallback, useEffect, useState } from "react";

import { useProctoringPermissions } from "./use-proctoring-permissions";
import type { MicrophoneMonitorState } from "../types";

export type MicrophoneAnalysisError = "analysisUnavailable" | "analysisFailed";

export function useMicrophoneMonitor() {
  const { mediaStream, isRequesting, error, requestMedia, stopMedia } = useProctoringPermissions();
  const [audioLevel, setAudioLevel] = useState(0);
  const [lastAudioActivityAt, setLastAudioActivityAt] = useState<number | null>(null);
  const [analysisError, setAnalysisError] = useState<MicrophoneAnalysisError | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const track = mediaStream?.getAudioTracks()[0] ?? null;
  const activeTrack = track?.readyState === "live" ? track : null;

  useEffect(() => {
    setIsMuted(activeTrack ? activeTrack.muted || !activeTrack.enabled : false);
    if (!activeTrack) return;
    const updateMuted = () => setIsMuted(activeTrack.muted || !activeTrack.enabled);
    activeTrack.addEventListener("mute", updateMuted);
    activeTrack.addEventListener("unmute", updateMuted);
    activeTrack.addEventListener("ended", updateMuted);
    return () => {
      activeTrack.removeEventListener("mute", updateMuted);
      activeTrack.removeEventListener("unmute", updateMuted);
      activeTrack.removeEventListener("ended", updateMuted);
    };
  }, [activeTrack]);

  const startMicrophone = useCallback(
    () => requestMedia({ camera: false, microphone: true }),
    [requestMedia],
  );
  const stopMicrophone = useCallback(() => stopMedia(), [stopMedia]);
  const setMuted = useCallback(
    (muted: boolean) => {
      if (!activeTrack) return false;
      activeTrack.enabled = !muted;
      setIsMuted(muted);
      return true;
    },
    [activeTrack],
  );

  useEffect(() => {
    setAnalysisError(null);
    if (!activeTrack) {
      setAudioLevel(0);
      setLastAudioActivityAt(null);
      return;
    }

    let context: AudioContext;
    let source: MediaStreamAudioSourceNode;
    let analyser: AnalyserNode;
    try {
      context = new AudioContext();
      source = context.createMediaStreamSource(new MediaStream([activeTrack]));
      analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
    } catch {
      setAnalysisError("analysisUnavailable");
      return;
    }

    let mounted = true;
    const samples = new Uint8Array(analyser.fftSize);
    const sampleAudio = () => {
      if (!activeTrack.enabled || activeTrack.muted) {
        setAudioLevel(0);
        return;
      }

      analyser.getByteTimeDomainData(samples);
      let sumSquares = 0;
      for (const sample of samples) {
        const amplitude = (sample - 128) / 128;
        sumSquares += amplitude * amplitude;
      }
      const level = Math.min(1, Math.sqrt(sumSquares / samples.length));
      setAudioLevel(level);
      if (level > 0.025) setLastAudioActivityAt(Date.now());
    };

    void context.resume().catch(() => {
      if (mounted) setAnalysisError("analysisFailed");
    });
    const timer = window.setInterval(sampleAudio, 100);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      source.disconnect();
      analyser.disconnect();
      void context.close().catch(() => {
        if (mounted) setAnalysisError("analysisFailed");
      });
    };
  }, [activeTrack]);

  const state: MicrophoneMonitorState = {
    status: isRequesting ? "requesting" : error ? "error" : activeTrack ? "active" : "inactive",
    stream: activeTrack ? mediaStream : null,
    deviceId: activeTrack?.getSettings().deviceId ?? null,
    isEnabled: activeTrack?.enabled ?? false,
    audioLevel,
    isMuted,
    lastAudioActivityAt,
  };

  return {
    ...state,
    state,
    error,
    analysisError,
    startMicrophone,
    stopMicrophone,
    setMuted,
  };
}
