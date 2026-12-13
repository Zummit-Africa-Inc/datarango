export interface ScreenMonitorState {
  isFullscreen: boolean;
  isFocused: boolean;
  isVisible: boolean;
  isScreenSharing: boolean;
  lastFocusChange: number | null;
  lastFullscreenChange: number | null;
  tabSwitchCount: number;
  fullscreenExitCount: number;
}

export type ScreenEventType =
  | "fullscreen_entered"
  | "fullscreen_exited"
  | "tab_hidden"
  | "tab_visible"
  | "window_blurred"
  | "window_focused"
  | "screen_share_started"
  | "screen_share_stopped";

export type ProctoringClientEventType = ScreenEventType | "session_started" | "session_ended";

export interface ProctoringClientEvent {
  id: number;
  type: ProctoringClientEventType;
  timestamp: number;
}

export interface CameraMonitorState {
  status: "inactive" | "requesting" | "active" | "error";
  stream: MediaStream | null;
  deviceId: string | null;
  isEnabled: boolean;
  isMuted: boolean;
  isFaceDetected: boolean | null;
  lastFrameAt: number | null;
  error: string | null;
}

export interface CameraDevice {
  deviceId: string;
  label: string;
  kind: "videoinput";
}

export interface MicrophoneMonitorState {
  status: "inactive" | "requesting" | "active" | "error";
  stream: MediaStream | null;
  deviceId: string | null;
  isEnabled: boolean;
  audioLevel: number;
  isMuted: boolean;
  lastAudioActivityAt: number | null;
}

export interface AudioAnalysis {
  volume: number;
  isSpeaking: boolean;
  possibleBackgroundNoise: boolean;
  timestamp: number;
}

export interface DisplayMonitorState {
  isExtended: boolean | null;
  displayCount: number | null;
  hasMultipleDisplays: boolean | null;
  lastChangedAt: number | null;
  supportsDisplayEnumeration: boolean;
}

export type ConnectedDeviceType =
  "usb" | "bluetooth" | "hid" | "serial" | "audio" | "video" | "unknown";

export interface ConnectedDevice {
  id: string;
  name: string;
  type: ConnectedDeviceType;
  connected: boolean;
  authorized: boolean;
  lastSeenAt: number;
}

export interface DeviceMonitorState {
  devices: Array<ConnectedDevice>;
  supportedAPIs: Array<ConnectedDeviceType>;
}

export interface DetectedApplication {
  id: string;
  name: string;
  category:
    | "remote_access"
    | "screen_recording"
    | "virtual_camera"
    | "automation"
    | "virtual_machine"
    | "other";
  detectedAt: number;
  source: "desktop_agent" | "browser";
  confidence: number;
}

export interface ApplicationMonitorState {
  detectedApplications: Array<DetectedApplication>;
  isMonitoring: boolean;
  lastScanAt: number | null;
}
