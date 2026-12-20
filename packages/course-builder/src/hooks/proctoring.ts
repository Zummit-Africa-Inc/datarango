"use client";

import { useApi, useOrgScope } from "@datarango/api";

/**
 * Proctoring review: the queue of held attempts, one session's timeline, and
 * the decision that releases or voids the attempt.
 *
 * Two route families, chosen by the page rather than by whatever org happens
 * to be active: studio reviews the creator's own quizzes (personal routes),
 * console reviews attempts taken inside the org (org routes, which need
 * `org.grading.grade`). The org id in the path is what the gateway resolves.
 */
export type ReviewScope = "personal" | "org";

/** What a reviewer can record. */
export type ReviewerOutcome = "clean" | "flagged" | "invalidated" | "excused";
/**
 * Every outcome a session can show: a reviewer's, or `closed`, recorded by the
 * system when the organization that would review it was deleted (the result
 * stands; not appealable).
 */
export type ProctoringOutcome = ReviewerOutcome | "closed";
export type ReviewState = "none" | "pending" | "decided" | "appealed";
export type ReviewStatusFilter = "open" | "decided" | "all";

export interface ReviewQueueItem {
  sessionId: string;
  userId: string;
  attemptId: string | null;
  quizId: string;
  courseId: string | null;
  orgId: string | null;
  title: string;
  startedAt: string;
  endedAt: string | null;
  reviewState: ReviewState;
  outcome: ProctoringOutcome | null;
  violations: number;
  highViolations: number;
  appealedAt: string | null;
}

export interface ReviewQueuePage {
  items: ReviewQueueItem[];
  total: number;
}

export type ViolationCode =
  | "fullscreen_exit"
  | "tab_hidden"
  | "window_blur"
  | "copy"
  | "paste"
  | "extra_display"
  | "camera_off"
  | "microphone_off"
  | "heartbeat_missed"
  | "concurrent_session";

export interface TimelineEntry {
  id: string;
  code: ViolationCode;
  severity: "low" | "medium" | "high";
  source: "client" | "server";
  atSecond: number;
  detail: string | null;
}

export interface ReviewDecision {
  id: string;
  outcome: ProctoringOutcome;
  rationale: string;
  actorUserId: string;
  decidedAt: string;
}

export interface ReviewDetail {
  session: ReviewQueueItem;
  policy: Record<string, unknown>;
  appealReason: string | null;
  timeline: TimelineEntry[];
  decisions: ReviewDecision[];
  canDecide: boolean;
}

const QUEUE = ["proctoring-review"];

const useBase = (scope: ReviewScope) => {
  const orgId = useOrgScope();
  return {
    base: scope === "org" ? `/proctoring/orgs/${orgId}/review` : "/proctoring/review",
    ready: scope === "personal" || !!orgId,
  };
};

export const useReviewQueue = (
  scope: ReviewScope,
  options: { status: ReviewStatusFilter; page: number; pageSize: number },
) => {
  const { base, ready } = useBase(scope);
  return useApi.query<ReviewQueuePage>(
    [...QUEUE, scope, options.status, String(options.page)],
    base,
    {
      enabled: ready,
      keepPrevious: true,
      params: { status: options.status, page: options.page, pageSize: options.pageSize },
    },
  );
};

export const useReviewDetail = (scope: ReviewScope, sessionId: string) => {
  const { base, ready } = useBase(scope);
  return useApi.query<ReviewDetail>(
    [...QUEUE, scope, "detail", sessionId],
    `${base}/${sessionId}`,
    {
      enabled: ready && !!sessionId,
      staleTime: 0,
    },
  );
};

export const useDecide = (scope: ReviewScope, sessionId: string) => {
  const { base } = useBase(scope);
  return useApi.mutation<{ outcome: ReviewerOutcome; rationale: string }, ReviewDecision>(
    `${base}/${sessionId}/decision`,
    { invalidates: [QUEUE] },
  );
};
