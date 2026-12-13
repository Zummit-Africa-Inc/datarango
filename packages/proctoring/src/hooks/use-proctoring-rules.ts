"use client";

import { useMemo } from "react";

import type { ProctoringConfig } from "../types";

export type ProctoringRuleLimitation =
  | "authorizedDevicesOnly"
  | "displayEnumerationMayBeUnavailable"
  | "desktopAgentRequired"
  | "aiProviderRequired"
  | "signalingServiceRequired";

export function useProctoringRules(config: ProctoringConfig) {
  const requiredPermissions = useMemo(
    () => ({
      camera: config.requireCamera,
      microphone: config.requireMicrophone,
      screen: config.requireScreenSharing,
      fullscreen: config.requireFullscreen,
    }),
    [
      config.requireCamera,
      config.requireFullscreen,
      config.requireMicrophone,
      config.requireScreenSharing,
    ],
  );

  const limitations = useMemo(() => {
    const result: ProctoringRuleLimitation[] = [];
    if (config.monitorDevices) result.push("authorizedDevicesOnly");
    if (config.requireSingleDisplay) result.push("displayEnumerationMayBeUnavailable");
    if (config.monitorApplications) result.push("desktopAgentRequired");
    if (config.enableAIAnalysis) result.push("aiProviderRequired");
    if (config.enableLiveProctoring) result.push("signalingServiceRequired");
    return result;
  }, [
    config.enableAIAnalysis,
    config.enableLiveProctoring,
    config.monitorApplications,
    config.monitorDevices,
    config.requireSingleDisplay,
  ]);

  return {
    config,
    requiredPermissions,
    limitations,
    canRunWithoutExternalServices: !limitations.some(
      (limitation) =>
        limitation === "desktopAgentRequired" ||
        limitation === "aiProviderRequired" ||
        limitation === "signalingServiceRequired",
    ),
  };
}
