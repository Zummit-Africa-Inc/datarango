"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";

import { BEAT_MS, shouldBeat } from "@/lib/notebook-idle";

/**
 * Notebook sessions.
 *
 * Personal-scoped, never org-scoped: a notebook belongs to the person, not to
 * whichever org they happen to be looking at. The gateway records the org from
 * the envelope for attribution but the read policy stays owner-scoped, so these
 * queries pass `orgScoped: false` — org-keying the cache would fragment it for
 * data that never varies by org.
 *
 * There is exactly **one live session per user** (`MaxLiveSessionsPerUser`), so
 * there is no list endpoint and no per-notebook route to build: the surface is
 * one session, its lifecycle, and the quota that bounds it.
 */

/**
 * `pending` and `starting` are separate on purpose — pulling a kernel image can
 * take tens of seconds, and a learner watching a spinner deserves to know which
 * of the two is happening. Both occupy the quota.
 */
export type SessionStatus = "pending" | "starting" | "running" | "stopping" | "stopped" | "failed";

export interface NotebookSession {
  id: string;
  status: SessionStatus;
  image: string;
  createdAt: string;
  startedAt: string | null;
  lastSeenAt: string;
  /** Absolute lifetime cap — reached whether or not the kernel is busy. */
  expiresAt: string;
  /** Why it ended. Set for `failed`, and for a `stopped` session the reaper claimed. */
  stoppedReason: string | null;
  /** Place in line while every kernel is taken, 1 being next. */
  queuePosition?: number | null;
  /** Until the session is closed for want of a heartbeat, when it was fetched. */
  idleSecondsLeft?: number | null;
}

/** Statuses that hold the quota — i.e. where "start a notebook" must not be offered. */
export const LIVE_STATUSES: SessionStatus[] = ["pending", "starting", "running", "stopping"];

export const isLive = (session: NotebookSession | null | undefined) =>
  !!session && LIVE_STATUSES.includes(session.status);

const CURRENT = ["notebook-session"];

/**
 * The caller's live session, or null.
 *
 * Null is the ordinary state rather than a missing resource — most people do not
 * have a kernel running — so the server answers ok-with-null and this renders
 * "start a notebook" rather than an error.
 *
 * Polled while a session is coming up: `pending` → `starting` → `running` are
 * driven by the sandbox on its own schedule, so nothing pushes the transition to
 * the client. Slower in line, where the wait is minutes. Once running, a look a
 * minute is what tells an idle tab that its session was closed.
 */
export const useCurrentSession = () =>
  useApi.query<{ session: NotebookSession | null }>(CURRENT, "/notebook/sessions/current", {
    orgScoped: false,
    staleTime: 0,
    refetchInterval: (data) => {
      const status = data?.session?.status;
      if (status === "running") return BEAT_MS;
      if (status === "pending" && data?.session?.queuePosition) return 5000;
      return status === "pending" || status === "starting" || status === "stopping" ? 2000 : false;
    },
  });

/** Start-or-return, so a double click costs one kernel rather than two. */
export const useRequestSession = () => {
  const t = useTranslations("toasts");
  return useApi.mutation<void, NotebookSession>("/notebook/sessions", {
    invalidates: [CURRENT],
    toast: { success: t("notebookStarting") },
  });
};

/**
 * Keeps the session alive. Absence of a heartbeat for the idle timeout is what
 * lets the reaper reclaim a kernel somebody walked away from, so this is the
 * client's half of that bargain — not a health check.
 */
export const useHeartbeat = (sessionId: string) =>
  useApi.mutation<void, NotebookSession>(`/notebook/sessions/${sessionId}/heartbeat`, {
    invalidates: [CURRENT],
    toast: { success: undefined },
  });

const ACTIVITY = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/**
 * Sends the heartbeats: while somebody is using the page, while code is running,
 * and while waiting in line. Returns a function that sends one now.
 */
export const useKeepAlive = (session: NotebookSession, busy: boolean) => {
  const { mutate } = useHeartbeat(session.id);
  const live = isLive(session);
  const tab = useRef({ waiting: false, busy: false, lastActive: 0, lastBeat: 0 });
  tab.current.waiting = session.status !== "running";
  tab.current.busy = busy;

  useEffect(() => {
    if (!live) return;
    const beat = () => {
      tab.current.lastBeat = Date.now();
      mutate();
    };
    // Opening the page is use.
    beat();
    const onActivity = () => {
      tab.current.lastActive = Date.now();
      // Coming back after a while should not wait for the next look.
      if (tab.current.lastActive - tab.current.lastBeat >= BEAT_MS) beat();
    };
    const id = window.setInterval(() => {
      if (shouldBeat(tab.current)) beat();
    }, BEAT_MS);
    for (const event of ACTIVITY) window.addEventListener(event, onActivity, { passive: true });
    return () => {
      window.clearInterval(id);
      for (const event of ACTIVITY) window.removeEventListener(event, onActivity);
    };
  }, [live, mutate]);

  return mutate;
};

export const useStopSession = (sessionId: string) => {
  const t = useTranslations("toasts");
  return useApi.mutation<void, NotebookSession>(`/notebook/sessions/${sessionId}/stop`, {
    invalidates: [CURRENT],
    toast: { success: t("notebookStopped") },
  });
};

/** What a dataset copy put where. */
export interface DatasetMount {
  datasetId: string;
  title: string;
  version: number;
  /** Relative to the notebook's working folder, e.g. `datasets/titanic`. */
  path: string;
  files: number;
  bytes: number;
  /** Link-only entries, which aren't copied. */
  linksSkipped: number;
}

/**
 * Copies a published dataset's files into the running kernel, read-only,
 * under `datasets/<slug>`. Doing it again replaces the folder, which is how a
 * learner picks up a new version. Large datasets take a while: the service
 * downloads them first.
 */
export const useMountDataset = (sessionId: string) =>
  useApi.mutation<{ datasetId: string }, DatasetMount>(`/notebook/sessions/${sessionId}/datasets`, {
    toast: { success: undefined },
  });
