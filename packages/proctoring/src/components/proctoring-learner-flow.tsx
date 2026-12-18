"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Expand,
  Maximize,
  Mic,
  MonitorUp,
  ShieldCheck,
  Video,
} from "lucide-react";

import { ProctoringPermissionChecklist } from "./shared/proctoring-permission-checklist";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@datarango/ui";
import type { ProctoringPermissionError } from "../hooks/use-proctoring-permissions";
import { ProctoringVideoPreview } from "./shared/proctoring-video-preview";
import { ProctoringStatusBar } from "./shared/proctoring-status-bar";
import { useProctoring } from "../hooks/use-proctoring";

export interface ProctoringLearnerFlowProps {
  examTitle: string;
  children?: ReactNode;
  cameraRequired?: boolean;
  microphoneRequired?: boolean;
  screenRequired?: boolean;
  fullscreenRequired?: boolean;
  onSessionEnd?: () => void;
}

type FlowPhase = "preflight" | "active" | "ended";
type FullscreenError = "fullscreenUnsupported" | "fullscreenFailed" | "fullscreenExitFailed";
type ProctoringFlowError = ProctoringPermissionError | FullscreenError;

export function ProctoringLearnerFlow({
  examTitle,
  children,
  cameraRequired = true,
  microphoneRequired = false,
  screenRequired = false,
  fullscreenRequired = true,
  onSessionEnd,
}: ProctoringLearnerFlowProps) {
  const t = useTranslations("proctoring");
  const proctoring = useProctoring();
  const {
    permissions,
    mediaStream,
    screenStream,
    isRequesting,
    error,
    requestMedia,
    requestScreenShare,
    stopScreenShare,
    stopMedia,
  } = proctoring.permissions;
  const {
    status,
    elapsedSeconds,
    start: beginSession,
    end: finishSession,
    reset: resetSession,
  } = proctoring.session;
  const {
    isFullscreen: fullscreen,
    isSupported: fullscreenSupported,
    enterFullscreen,
    exitFullscreen,
  } = proctoring.fullscreen;
  const { isFocused, isVisible } = proctoring.monitor;
  const phase: FlowPhase =
    status === "active" ? "active" : status === "terminated" ? "ended" : "preflight";
  const tabHidden = !isVisible;
  const focusLost = isVisible && !isFocused;
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);
  const [localError, setLocalError] = useState<ProctoringFlowError | null>(null);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const cameraTrack = mediaStream?.getVideoTracks()[0] ?? null;
  const microphoneTrack = mediaStream?.getAudioTracks()[0] ?? null;

  const checks = useMemo(
    () => [
      {
        id: "camera",
        label: t("devices.camera"),
        required: cameraRequired,
        status: permissions.camera,
      },
      {
        id: "microphone",
        label: t("devices.microphone"),
        required: microphoneRequired,
        status: permissions.microphone,
      },
      {
        id: "screen",
        label: t("devices.screen"),
        required: screenRequired,
        status: permissions.screen,
      },
    ],
    [cameraRequired, microphoneRequired, permissions, screenRequired, t],
  );
  const requiredDevicesReady =
    (!cameraRequired || permissions.camera === "granted") &&
    (!microphoneRequired || permissions.microphone === "granted") &&
    (!screenRequired || permissions.screen === "granted");

  useEffect(() => {
    if (!cameraTrack) {
      setCameraEnabled(false);
      return;
    }
    if (cameraTrack.readyState === "live") setCameraEnabled(true);
    const onEnded = () => setCameraEnabled(false);
    cameraTrack.addEventListener("ended", onEnded);
    return () => cameraTrack.removeEventListener("ended", onEnded);
  }, [cameraTrack]);

  useEffect(() => {
    if (!microphoneTrack) {
      setMicrophoneEnabled(false);
      return;
    }
    if (microphoneTrack.readyState === "live") setMicrophoneEnabled(true);
    const onEnded = () => setMicrophoneEnabled(false);
    microphoneTrack.addEventListener("ended", onEnded);
    return () => microphoneTrack.removeEventListener("ended", onEnded);
  }, [microphoneTrack]);

  const checkDevices = async () => {
    setLocalError(null);
    await requestMedia({ camera: cameraRequired, microphone: microphoneRequired });
  };

  const shareScreen = async () => {
    setLocalError(null);
    setIsSharingScreen(true);
    try {
      await requestScreenShare();
    } finally {
      setIsSharingScreen(false);
    }
  };

  const startSession = async () => {
    if (!requiredDevicesReady) return;
    setIsStarting(true);
    setLocalError(null);

    try {
      if (fullscreenRequired) {
        if (!fullscreenSupported) {
          setLocalError("fullscreenUnsupported");
          return;
        }
        await enterFullscreen();
      }

      beginSession();
    } catch {
      setLocalError("fullscreenFailed");
    } finally {
      setIsStarting(false);
    }
  };

  const returnToFullscreen = async () => {
    setLocalError(null);
    try {
      await enterFullscreen();
    } catch {
      setLocalError("fullscreenFailed");
    }
  };

  const endSession = async () => {
    stopMedia();
    finishSession();

    if (fullscreen) {
      try {
        await exitFullscreen();
      } catch {
        setLocalError("fullscreenExitFailed");
      }
    }
    onSessionEnd?.();
  };

  const restart = () => {
    setLocalError(null);
    resetSession();
  };

  const toggleCamera = () => {
    if (!cameraTrack) return;
    const nextEnabled = !cameraEnabled;
    cameraTrack.enabled = nextEnabled;
    setCameraEnabled(nextEnabled);
  };

  const toggleMicrophone = () => {
    if (!microphoneTrack) return;
    const nextEnabled = !microphoneEnabled;
    microphoneTrack.enabled = nextEnabled;
    setMicrophoneEnabled(nextEnabled);
  };

  const retryCamera = async () => {
    setLocalError(null);
    await requestMedia({ camera: true, microphone: false });
  };

  const retryMicrophone = async () => {
    setLocalError(null);
    await requestMedia({ camera: false, microphone: true });
  };

  const warning =
    tabHidden ||
    focusLost ||
    (fullscreenRequired && !fullscreen) ||
    (cameraRequired && !cameraEnabled) ||
    (microphoneRequired && !microphoneEnabled) ||
    (screenRequired && !screenStream);

  if (phase === "ended") {
    return (
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <Badge className="mb-2" tone="neutral">
            <ShieldCheck aria-hidden="true" />
            {t("ended.badge")}
          </Badge>
          <CardTitle>{t("ended.title")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground">{t("ended.description")}</p>
          {localError && (
            <p role="alert" className="text-danger text-sm">
              {t(`errors.${localError}`)}
            </p>
          )}
          <Button className="self-start" onClick={restart}>
            {t("ended.restart")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (phase === "active") {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs">{t("session.eyebrow")}</p>
            <h1 className="truncate text-xl font-semibold">{examTitle}</h1>
          </div>
          <Button variant="danger" onClick={() => void endSession()}>
            {t("session.end")}
          </Button>
        </header>

        <ProctoringStatusBar
          elapsedSeconds={elapsedSeconds}
          cameraEnabled={cameraEnabled}
          microphoneEnabled={microphoneEnabled}
          cameraRequired={cameraRequired}
          microphoneRequired={microphoneRequired}
          fullscreen={fullscreen}
          warning={warning}
        />

        {(warning || localError || error) && (
          <div
            role="status"
            className="border-warning/40 bg-warning-soft text-warning flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
          >
            <span className="flex items-center gap-2">
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
              {localError
                ? t(`errors.${localError}`)
                : error
                  ? t(`errors.${error}`)
                  : tabHidden
                    ? t("session.tabHidden")
                    : focusLost
                      ? t("session.windowBlurred")
                      : fullscreenRequired && !fullscreen
                        ? t("session.fullscreenExited")
                        : cameraRequired && !cameraEnabled
                          ? t("session.cameraDisabled")
                          : microphoneRequired && !microphoneEnabled
                            ? t("session.microphoneDisabled")
                            : t("session.screenShareStopped")}
            </span>
            {fullscreenRequired && !fullscreen && (
              <Button size="sm" variant="outline" onClick={() => void returnToFullscreen()}>
                <Expand aria-hidden="true" />
                {t("session.returnToFullscreen")}
              </Button>
            )}
            {screenRequired && !screenStream && (
              <Button
                size="sm"
                variant="outline"
                disabled={isSharingScreen}
                onClick={() => void shareScreen()}
              >
                <MonitorUp aria-hidden="true" />
                {isSharingScreen ? t("preflight.sharingScreen") : t("preflight.shareScreen")}
              </Button>
            )}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-label={t("session.examArea")} className="min-h-80">
            {children ?? (
              <Card className="h-full min-h-80">
                <CardContent className="text-muted-foreground flex min-h-80 items-center justify-center">
                  {t("session.examPlaceholder")}
                </CardContent>
              </Card>
            )}
          </section>
          <aside className="flex flex-col gap-3">
            {cameraRequired && (
              <ProctoringVideoPreview stream={mediaStream} enabled={cameraEnabled} />
            )}
            {screenRequired && screenStream && (
              <div className="flex items-center justify-between gap-2">
                <Badge tone="success">
                  <MonitorUp aria-hidden="true" />
                  {t("session.screenSharing")}
                </Badge>
                <Button size="sm" variant="outline" onClick={stopScreenShare}>
                  {t("session.stopScreenShare")}
                </Button>
              </div>
            )}
            <Card size="sm">
              <CardContent className="flex flex-col gap-2">
                {cameraTrack?.readyState === "live" ? (
                  <Button variant="outline" onClick={toggleCamera}>
                    <Camera aria-hidden="true" />
                    {cameraEnabled ? t("session.pauseCamera") : t("session.resumeCamera")}
                  </Button>
                ) : cameraRequired ? (
                  <Button
                    variant="outline"
                    disabled={isRequesting}
                    onClick={() => void retryCamera()}
                  >
                    <Camera aria-hidden="true" />
                    {t("session.retryCamera")}
                  </Button>
                ) : null}
                {microphoneTrack?.readyState === "live" ? (
                  <Button variant="outline" onClick={toggleMicrophone}>
                    <Mic aria-hidden="true" />
                    {microphoneEnabled
                      ? t("session.muteMicrophone")
                      : t("session.unmuteMicrophone")}
                  </Button>
                ) : microphoneRequired ? (
                  <Button
                    variant="outline"
                    disabled={isRequesting}
                    onClick={() => void retryMicrophone()}
                  >
                    <Mic aria-hidden="true" />
                    {t("session.retryMicrophone")}
                  </Button>
                ) : null}
              </CardContent>
            </Card>
            <p className="text-muted-foreground text-xs">{t("session.browserOnly")}</p>
          </aside>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col gap-5">
        <div>
          <Badge className="mb-3" tone="primary">
            <ShieldCheck aria-hidden="true" />
            {t("preflight.badge")}
          </Badge>
          <h1 className="text-2xl font-semibold">{t("preflight.title")}</h1>
          <p className="text-muted-foreground mt-2">{t("preflight.description", { examTitle })}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("preflight.requirementsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ProctoringPermissionChecklist items={checks} />
            {(error || localError) && (
              <p role="alert" className="text-danger flex items-start gap-2 text-sm">
                <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {localError ? t(`errors.${localError}`) : error ? t(`errors.${error}`) : null}
              </p>
            )}
            {screenRequired && permissions.screen !== "granted" && (
              <Button
                variant="outline"
                disabled={isSharingScreen}
                onClick={() => void shareScreen()}
              >
                <MonitorUp aria-hidden="true" />
                {isSharingScreen ? t("preflight.sharingScreen") : t("preflight.shareScreen")}
              </Button>
            )}
            {(cameraRequired || microphoneRequired) && (
              <Button variant="outline" disabled={isRequesting} onClick={() => void checkDevices()}>
                <Video aria-hidden="true" />
                {isRequesting ? t("preflight.checking") : t("preflight.checkDevices")}
              </Button>
            )}
            {fullscreenRequired && (
              <p className="text-muted-foreground flex items-start gap-2 text-xs">
                <Maximize aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t("preflight.fullscreenNotice")}
              </p>
            )}
            <Button
              className="w-full"
              disabled={!requiredDevicesReady || isStarting}
              onClick={() => void startSession()}
            >
              <CheckCircle2 aria-hidden="true" />
              {isStarting ? t("preflight.starting") : t("preflight.start")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <aside className="flex flex-col gap-4">
        {cameraRequired ? (
          <ProctoringVideoPreview
            stream={mediaStream}
            enabled={cameraEnabled && Boolean(mediaStream?.getVideoTracks().length)}
          />
        ) : (
          <Card>
            <CardContent className="text-muted-foreground flex aspect-video flex-col items-center justify-center gap-2">
              <Camera aria-hidden="true" className="size-8" />
              {t("preflight.cameraOptional")}
            </CardContent>
          </Card>
        )}
        <Card size="sm">
          <CardHeader>
            <CardTitle>{t("preflight.privacyTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            <p>{t("preflight.privacyDescription")}</p>
            <p className="mt-2">{t("preflight.browserLimit")}</p>
          </CardContent>
        </Card>
      </aside>
    </main>
  );
}
