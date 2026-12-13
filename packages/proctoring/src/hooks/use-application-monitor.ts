"use client";

import type { ApplicationMonitorState } from "../types";

export type ApplicationMonitorLimitation = "desktopAgentRequired";

export function useApplicationMonitor() {
  const state: ApplicationMonitorState = {
    detectedApplications: [],
    isMonitoring: false,
    lastScanAt: null,
  };
  const limitation: ApplicationMonitorLimitation = "desktopAgentRequired";

  return {
    ...state,
    state,
    isSupported: false,
    limitation,
  };
}
