"use client";

import { Camera, Maximize, Mic, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { getApi } from "@datarango/api";
import { Button } from "@datarango/ui";

import type { ProctoringPolicy, ProctoringViolation, ViolationCode } from "@/hooks/assessment";

/** `screen.isExtended` is Chromium-only; elsewhere a second display can't be seen. */
const hasExtraDisplay = () =>
  typeof window !== "undefined" &&
  (window.screen as Screen & { isExtended?: boolean }).isExtended === true;

const inFullscreen = () => typeof document !== "undefined" && !!document.fullscreenElement;

const HEARTBEAT_MS = 5000;

/**
 * The browser checks for one proctored attempt. Opens a session with the
 * proctoring service, keeps it alive with a heartbeat, and reports each
 * violation as it happens; the runner sends the session id with the
 * submission. If the service can't be reached the attempt still runs, and
 * the collected list goes with the submission instead. A signal for a
 * reviewer, never a verdict: nothing here blocks or marks down.
 */
export const useQuizProctor = (
  policy: ProctoringPolicy | undefined,
  target?: { quizId: string; courseId?: string },
) => {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const session = useRef<string | null>(null);
  const [started, setStarted] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [violations, setViolations] = useState<ProctoringViolation[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const startedAt = useRef(0);
  const lastHidden = useRef(0);

  const report = useCallback((code: ViolationCode, detail?: string) => {
    const atSecond = Math.round((Date.now() - startedAt.current) / 1000);
    setViolations((prev) => (prev.length >= 500 ? prev : [...prev, { code, atSecond, detail }]));
    const id = session.current;
    if (id)
      void getApi()
        .post(`/proctoring/sessions/${id}/violations`, {
          code,
          detail,
          clientTimestamp: new Date().toISOString(),
        })
        .catch(() => undefined);
  }, []);

  const stop = useCallback(() => {
    setStarted(false);
    setStream((s) => {
      s?.getTracks().forEach((t) => t.stop());
      return null;
    });
    if (inFullscreen()) void document.exitFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  /** Asks for camera/mic as the policy needs. Resolves false if refused. */
  const requestMedia = useCallback(async () => {
    if (!policy?.camera && !policy?.microphone) return true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: policy.camera,
        audio: policy.microphone,
      });
      setStream(s);
      return true;
    } catch {
      return false;
    }
  }, [policy?.camera, policy?.microphone]);

  const enterFullscreen = useCallback(async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      /* refused or unsupported: the exit is reported once the grace runs out */
    }
  }, []);

  const start = useCallback(async () => {
    startedAt.current = Date.now();
    setViolations([]);
    session.current = null;
    setSessionId(null);
    if (target?.quizId) {
      try {
        const opened = await getApi().post<{ sessionId: string }>("/proctoring/sessions", {
          quizId: target.quizId,
          courseId: target.courseId,
        });
        session.current = opened.sessionId;
        setSessionId(opened.sessionId);
      } catch {
        /* unreachable: the browser's own list goes with the submission */
      }
    }
    if (policy?.fullscreen) await enterFullscreen();
    setStarted(true);
  }, [policy?.fullscreen, enterFullscreen, target?.quizId, target?.courseId]);

  // A quiet session is itself a signal (the server raises it), so keep it alive.
  useEffect(() => {
    if (!started || !sessionId) return;
    const beat = () =>
      void getApi()
        .post(`/proctoring/sessions/${sessionId}/heartbeat`)
        .catch(() => undefined);
    const id = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(id);
  }, [started, sessionId]);

  // Listeners live only while the attempt runs.
  useEffect(() => {
    if (!started || !policy?.enabled) return;
    const cleanups: (() => void)[] = [];
    const on = <K extends keyof DocumentEventMap>(
      target: Document | Window,
      type: K,
      fn: (e: DocumentEventMap[K]) => void,
    ) => {
      target.addEventListener(type, fn as EventListener);
      cleanups.push(() => target.removeEventListener(type, fn as EventListener));
    };

    if (policy.fullscreen) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      setFullscreen(inFullscreen());
      on(document, "fullscreenchange", () => {
        const now = inFullscreen();
        setFullscreen(now);
        clearTimeout(timer);
        if (!now)
          timer = setTimeout(
            () => !inFullscreen() && report("fullscreen_exit"),
            policy.graceSeconds * 1000,
          );
      });
      if (!inFullscreen())
        timer = setTimeout(
          () => !inFullscreen() && report("fullscreen_exit"),
          policy.graceSeconds * 1000,
        );
      cleanups.push(() => clearTimeout(timer));
    }

    if (policy.tabSwitch) {
      on(document, "visibilitychange", () => {
        if (document.visibilityState === "hidden") {
          lastHidden.current = Date.now();
          report("tab_hidden");
        }
      });
      // A blur right after hiding is the same event seen twice.
      const blur = () =>
        Date.now() - lastHidden.current > 1000 &&
        document.visibilityState === "visible" &&
        report("window_blur");
      window.addEventListener("blur", blur);
      cleanups.push(() => window.removeEventListener("blur", blur));
    }

    if (policy.copyPaste) {
      for (const type of ["copy", "cut", "paste"] as const) {
        on(document, type, (e) => {
          e.preventDefault();
          report(type === "paste" ? "paste" : "copy");
        });
      }
    }

    if (policy.extraDisplay) {
      let seen = hasExtraDisplay();
      if (seen) report("extra_display");
      const id = setInterval(() => {
        const now = hasExtraDisplay();
        if (now && !seen) report("extra_display");
        seen = now;
      }, 5000);
      cleanups.push(() => clearInterval(id));
    }

    for (const track of stream?.getTracks() ?? []) {
      const code: ViolationCode = track.kind === "video" ? "camera_off" : "microphone_off";
      const ended = () => report(code);
      const muted = () => report(code, "muted");
      track.addEventListener("ended", ended);
      track.addEventListener("mute", muted);
      cleanups.push(() => {
        track.removeEventListener("ended", ended);
        track.removeEventListener("mute", muted);
      });
    }

    return () => cleanups.forEach((c) => c());
  }, [started, policy, stream, report]);

  return {
    started,
    start,
    stop,
    stream,
    violations,
    fullscreen,
    requestMedia,
    enterFullscreen,
    sessionId,
  };
};

type Proctor = ReturnType<typeof useQuizProctor>;

const SelfView = ({ stream, className }: { stream: MediaStream | null; className: string }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  if (!stream?.getVideoTracks().length) return null;
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      className={`bg-muted -scale-x-100 rounded-xs object-cover ${className}`}
    />
  );
};

/** Before a proctored attempt: what's checked, consent, camera/mic, then fullscreen. */
export const ProctorGate = ({
  policy,
  proctor,
  title,
}: {
  policy: ProctoringPolicy;
  proctor: Proctor;
  title: string;
}) => {
  const t = useTranslations("quiz.proctor");
  const [denied, setDenied] = useState(false);
  const [asking, setAsking] = useState(false);
  const needsMedia = policy.camera || policy.microphone;
  const mediaReady = !needsMedia || !!proctor.stream;
  const unsupported =
    policy.fullscreen && typeof document !== "undefined" && !document.fullscreenEnabled;

  const checks = (
    [
      ["fullscreen", policy.fullscreen],
      ["tabSwitch", policy.tabSwitch],
      ["copyPaste", policy.copyPaste],
      ["extraDisplay", policy.extraDisplay],
      ["camera", policy.camera],
      ["microphone", policy.microphone],
    ] as const
  ).filter(([, on]) => on);

  return (
    <div className="border-border bg-card space-y-4 rounded-xs border p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="text-muted-foreground size-5" strokeWidth={1.5} />
        <h2 className="font-display text-foreground text-lg">{t("title", { title })}</h2>
      </div>
      <p className="text-muted-foreground text-sm">{t("intro")}</p>
      <ul className="text-foreground list-disc space-y-1 ps-5 text-sm">
        {checks.map(([key]) => (
          <li key={key}>{t(`checks.${key}`)}</li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">{t("privacy")}</p>

      {unsupported ? (
        <p className="border-border bg-muted/40 rounded-xs border px-3 py-2 text-sm">
          {t("unsupported")}
        </p>
      ) : (
        <>
          {needsMedia && (
            <div className="flex flex-wrap items-center gap-4">
              <SelfView stream={proctor.stream} className="h-28 w-40" />
              {!proctor.stream && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={asking}
                  onClick={async () => {
                    setAsking(true);
                    setDenied(!(await proctor.requestMedia()));
                    setAsking(false);
                  }}
                >
                  {policy.camera ? <Camera className="size-4" /> : <Mic className="size-4" />}
                  {t("allowMedia")}
                </Button>
              )}
              {denied && <p className="text-destructive text-sm">{t("mediaDenied")}</p>}
            </div>
          )}
          <Button type="button" disabled={!mediaReady} onClick={() => void proctor.start()}>
            {policy.fullscreen && <Maximize className="size-4" />}
            {t("start")}
          </Button>
        </>
      )}
    </div>
  );
};

/** During a proctored attempt: self-view, the report count, and a way back to fullscreen. */
export const ProctorBar = ({ policy, proctor }: { policy: ProctoringPolicy; proctor: Proctor }) => {
  const t = useTranslations("quiz.proctor");
  return (
    <div className="border-border bg-card sticky top-2 z-10 flex flex-wrap items-center gap-3 rounded-xs border px-3 py-2 text-sm">
      <SelfView stream={proctor.stream} className="h-12 w-16" />
      <ShieldCheck className="text-muted-foreground size-4" strokeWidth={1.5} />
      <span className="text-foreground">{t("active")}</span>
      <span className="text-muted-foreground text-xs">
        {t("reports", { count: proctor.violations.length })}
      </span>
      {policy.fullscreen && !proctor.fullscreen && (
        <Button
          type="button"
          size="sm"
          className="ms-auto"
          onClick={() => void proctor.enterFullscreen()}
        >
          <Maximize className="size-4" />
          {t("returnFullscreen", { seconds: policy.graceSeconds })}
        </Button>
      )}
    </div>
  );
};
