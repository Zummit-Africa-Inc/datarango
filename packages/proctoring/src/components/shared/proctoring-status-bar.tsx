"use client";

import { Camera, Clock3, Maximize, Mic, Minimize, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge, cn } from "@datarango/ui";

export interface ProctoringStatusBarProps {
  elapsedSeconds: number;
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  cameraRequired: boolean;
  microphoneRequired: boolean;
  fullscreen: boolean;
  warning?: boolean;
}

const formatElapsed = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const time = [minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
  return hours > 0 ? `${String(hours).padStart(2, "0")}:${time}` : time;
};

export function ProctoringStatusBar({
  elapsedSeconds,
  cameraEnabled,
  microphoneEnabled,
  cameraRequired,
  microphoneRequired,
  fullscreen,
  warning = false,
}: ProctoringStatusBarProps) {
  const t = useTranslations("proctoring");

  return (
    <div
      aria-live="polite"
      className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3"
    >
      <div className="flex items-center gap-3">
        <Badge tone={warning ? "warning" : "success"}>
          <ShieldCheck aria-hidden="true" />
          {warning ? t("status.attentionNeeded") : t("status.active")}
        </Badge>
        <span className="text-muted-foreground flex items-center gap-1.5 font-mono text-sm tabular-nums">
          <Clock3 aria-hidden="true" className="size-4" />
          {formatElapsed(elapsedSeconds)}
        </span>
      </div>
      <div className="text-muted-foreground flex items-center gap-3 text-xs">
        <span
          className={cn(
            "flex items-center gap-1.5",
            cameraRequired && !cameraEnabled && "text-warning",
          )}
        >
          <Camera aria-hidden="true" className="size-4" />
          {cameraEnabled
            ? t("status.cameraOn")
            : cameraRequired
              ? t("status.cameraOff")
              : t("status.cameraOptional")}
        </span>
        <span
          className={cn(
            "flex items-center gap-1.5",
            microphoneRequired && !microphoneEnabled && "text-warning",
          )}
        >
          <Mic aria-hidden="true" className="size-4" />
          {microphoneEnabled
            ? t("status.microphoneOn")
            : microphoneRequired
              ? t("status.microphoneOff")
              : t("status.microphoneOptional")}
        </span>
        <span className="flex items-center gap-1.5">
          {fullscreen ? (
            <Maximize aria-hidden="true" className="size-4" />
          ) : (
            <Minimize aria-hidden="true" className="size-4" />
          )}
          {fullscreen ? t("status.fullscreen") : t("status.windowed")}
        </span>
      </div>
    </div>
  );
}
