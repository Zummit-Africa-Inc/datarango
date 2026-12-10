export type ProctoringStatus =
  "idle" | "initializing" | "active" | "warning" | "violation" | "paused" | "terminated";

export type ProctoringModule =
  "screen" | "camera" | "microphone" | "display" | "device" | "application";

export type ViolationSeverity = "low" | "medium" | "high" | "critical";

export type PermissionStatus = "granted" | "denied" | "prompt" | "unavailable";

export interface ProctoringPermission {
  camera: PermissionStatus;
  microphone: PermissionStatus;
  screen: PermissionStatus;
}

export interface ProctoringConfig {
  requireFullscreen: boolean;
  requireCamera: boolean;
  requireMicrophone: boolean;
  requireSingleDisplay: boolean;
  requireScreenSharing: boolean;
  monitorTabSwitches: boolean;
  monitorFocusLoss: boolean;
  monitorDevices: boolean;
  monitorApplications: boolean;
  enableAIAnalysis: boolean;
  enableLiveProctoring: boolean;
}

export interface ProctoringSession {
  id: string;
  examId: string;
  candidateId: string;
  status: ProctoringStatus;
  startedAt: string | null;
  endedAt: string | null;
  config: ProctoringConfig;
}

export interface ProctoringViolation {
  id: string;
  type: string;
  module: ProctoringModule;
  severity: ViolationSeverity;
  message: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
  evidenceUrl?: string;
}
