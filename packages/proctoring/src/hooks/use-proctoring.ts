"use client";

import { useCallback } from "react";

import { useProctoringPermissions } from "./use-proctoring-permissions";
import { useProctoringSession } from "./use-proctoring-session";
import { useProctoringEvents } from "./use-proctoring-events";
import { useScreenMonitor } from "./use-screen-monitor";
import { useFullscreen } from "./use-fullscreen";

export function useProctoring() {
  const permissions = useProctoringPermissions();
  const session = useProctoringSession();
  const fullscreen = useFullscreen();
  const events = useProctoringEvents();
  const monitor = useScreenMonitor({
    enabled: session.status === "active",
    screenStream: permissions.screenStream,
    onEvent: events.recordEvent,
  });

  const startSession = useCallback(() => {
    const started = session.start();
    if (started) {
      events.clearEvents();
      events.recordEvent("session_started");
    }
    return started;
  }, [events.clearEvents, events.recordEvent, session.start]);

  const endSession = useCallback(() => {
    const ended = session.end();
    if (ended) events.recordEvent("session_ended");
    return ended;
  }, [events.recordEvent, session.end]);

  return {
    permissions,
    session,
    fullscreen,
    monitor,
    events,
    startSession,
    endSession,
  };
}
