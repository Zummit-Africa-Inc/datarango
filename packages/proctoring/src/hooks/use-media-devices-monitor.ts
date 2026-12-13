"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { CameraDevice } from "../types";

export interface MicrophoneDevice {
  deviceId: string;
  label: string;
  kind: "audioinput";
}

export type MediaDevicesMonitorError = "unsupported" | "enumerationFailed";

export interface MediaDevicesMonitorState {
  cameras: CameraDevice[];
  microphones: MicrophoneDevice[];
  isSupported: boolean;
  isMonitoring: boolean;
  isLoading: boolean;
  error: MediaDevicesMonitorError | null;
}

export function useMediaDevicesMonitor() {
  const [state, setState] = useState<MediaDevicesMonitorState>({
    cameras: [],
    microphones: [],
    isSupported: false,
    isMonitoring: false,
    isLoading: false,
    error: null,
  });
  const [monitoring, setMonitoring] = useState(false);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    const api = navigator.mediaDevices;
    if (!api?.enumerateDevices) {
      setState((current) => ({
        ...current,
        isSupported: false,
        isLoading: false,
        error: "unsupported",
      }));
      return false;
    }

    setState((current) => ({ ...current, isSupported: true, isLoading: true, error: null }));
    try {
      const devices = await api.enumerateDevices();
      if (requestId.current !== id) return false;
      const cameras = devices
        .filter((device) => device.kind === "videoinput")
        .map((device) => ({
          deviceId: device.deviceId,
          label: device.label,
          kind: "videoinput" as const,
        }));
      const microphones = devices
        .filter((device) => device.kind === "audioinput")
        .map((device) => ({
          deviceId: device.deviceId,
          label: device.label,
          kind: "audioinput" as const,
        }));
      setState((current) => ({
        ...current,
        cameras,
        microphones,
        isSupported: true,
        isLoading: false,
        error: null,
      }));
      return true;
    } catch {
      if (requestId.current === id) {
        setState((current) => ({ ...current, isLoading: false, error: "enumerationFailed" }));
      }
      return false;
    }
  }, []);

  const startMonitoring = useCallback(() => setMonitoring(true), []);
  const stopMonitoring = useCallback(() => setMonitoring(false), []);

  useEffect(() => {
    if (!monitoring) return;
    const api = navigator.mediaDevices;
    if (!api?.addEventListener) {
      void refresh();
      return;
    }

    const onDeviceChange = () => void refresh();
    api.addEventListener("devicechange", onDeviceChange);
    void refresh();
    return () => {
      api.removeEventListener("devicechange", onDeviceChange);
    };
  }, [monitoring, refresh]);

  const result = { ...state, isMonitoring: monitoring };
  return { ...result, state: result, refresh, startMonitoring, stopMonitoring };
}
