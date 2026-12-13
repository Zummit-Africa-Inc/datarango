"use client";

import { useCallback, useEffect, useState } from "react";

import type { ProctoringStatus } from "../types";

export function useProctoringSession() {
  const [status, setStatus] = useState<ProctoringStatus>("idle");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const start = useCallback(() => {
    if (status === "active") return false;
    const now = Date.now();
    setStartedAt(now);
    setEndedAt(null);
    setElapsedSeconds(0);
    setStatus("active");
    return true;
  }, [status]);

  const end = useCallback(() => {
    if (status !== "active") return false;
    const now = Date.now();
    setEndedAt(now);
    setElapsedSeconds(startedAt === null ? 0 : Math.floor((now - startedAt) / 1000));
    setStatus("terminated");
    return true;
  }, [startedAt, status]);

  const reset = useCallback(() => {
    setStatus("idle");
    setStartedAt(null);
    setEndedAt(null);
    setElapsedSeconds(0);
  }, []);

  useEffect(() => {
    if (status !== "active" || startedAt === null) return;
    const updateElapsed = () => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, status]);

  return { status, startedAt, endedAt, elapsedSeconds, start, end, reset };
}
