"use client";

import { useApi } from "@datarango/api";

/**
 * Quiz taking. Authoring lives in studio; this is the learner half.
 *
 * The take view deliberately has nowhere to put a correct answer — the backend
 * projects a separate shape rather than serialising the question entity, since
 * a learner is legitimately allowed to read the question but not its key. Don't
 * add a `correct` field here expecting the server to fill it.
 */

export type QuestionKind = "mcq" | "multiSelect" | "shortAnswer" | "codeSnippet" | "notebook";

/**
 * Where the attempt is being taken from. This is not bookkeeping: only the
 * course-bound contexts advance progress, and passing a quiz standalone
 * deliberately does not complete that same quiz inside a course.
 */
export type AttemptContext = "standalone" | "lesson" | "moduleExercise" | "courseTest";

/**
 * Where in a course a quiz is being read from. A quiz placed only in courses
 * answers not found without one, so every in-course read has to say where it
 * is: the lesson, the module whose exercise it is, or the course whose
 * end-of-course test it is.
 */
export interface QuizReadContext {
  context: Exclude<AttemptContext, "standalone">;
  courseId: string;
  lessonId?: string;
  moduleId?: string;
}

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  position: number;
  kind: QuestionKind;
  prompt: string;
  points: number;
  options: QuizOption[];
  /** What a notebook question's editor opens with. Empty for other kinds. */
  starterCode: string;
}

export interface QuizTakeView {
  quizId: string;
  title: string;
  description: string;
  passThresholdPercent: number;
  /** 0 means unlimited. */
  maxAttempts: number;
  timeLimitSeconds: number | null;
  attemptsUsed: number;
  pointsAvailable: number;
  questions: QuizQuestion[];
  /** Browser checks the runner applies; `enabled` false when not proctored. */
  proctoring?: ProctoringPolicy;
}

/**
 * Proctoring, browser checks only: nothing is recorded or streamed (the
 * camera is self-view), and what the browser reports goes with the
 * submission for the quiz's owner to review.
 */
export interface ProctoringPolicy {
  enabled: boolean;
  preset: "standard" | "strict";
  fullscreen: boolean;
  tabSwitch: boolean;
  copyPaste: boolean;
  extraDisplay: boolean;
  camera: boolean;
  microphone: boolean;
  graceSeconds: number;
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
  // Raised by the proctoring service, never by the browser.
  | "heartbeat_missed"
  | "concurrent_session";

export interface ProctoringViolation {
  code: ViolationCode;
  atSecond: number;
  detail?: string | null;
}

/**
 * Whether an attempt has been fully scored.
 *
 * `pendingReview` means a question is with a human and the attempt has **no
 * verdict** — `passed` is false because nothing has been decided, not because
 * the learner got it wrong. Branch on this, never on `passed` alone.
 */
export type AttemptStatus = "graded" | "pendingReview" | "pendingAutoGrade";

export interface GradedAnswer {
  questionId: string;
  correct: boolean;
  pointsAwarded: number;
  pointsAvailable: number;
  /**
   * This answer is with a grader. `correct: false` here is the absence of a
   * verdict, so rendering it with a cross tells the learner they got it wrong
   * before anybody has read it.
   */
  awaitingReview: boolean;
}

export interface AttemptResult {
  attemptId: string;
  quizId: string;
  passed: boolean;
  /**
   * While `status` is `pendingReview` this is only the floor the auto-graded
   * questions already earned — it can only rise.
   */
  scorePercent: number;
  pointsAwarded: number;
  pointsAvailable: number;
  attemptsUsed: number;
  /** False for a standalone pass, however good the score. */
  courseProgressAdvanced: boolean;
  answers: GradedAnswer[];
  status: AttemptStatus;
  /** Proctoring raised something: no verdict until a reviewer decides. */
  proctoringHeld?: boolean;
}

export interface SubmitQuizInput {
  context: AttemptContext;
  /** Every course context carries these two; `courseTest` carries nothing else. */
  courseId?: string;
  courseVersionId?: string;
  /** `lesson` only. */
  lessonId?: string;
  /** `moduleExercise` only. */
  moduleId?: string;
  /** Question id → selected option ids, or a single-element array of text. */
  responses: Record<string, string[]>;
  /** What the browser saw during a proctored attempt. Ignored otherwise. */
  violations?: ProctoringViolation[];
  /**
   * The proctoring session this attempt ran in. With one, the service's record
   * (which includes what the server saw) is what counts, not `violations`.
   */
  proctoringSessionId?: string;
}

/**
 * A published quiz as the library lists it, with **this learner's** standing on
 * it folded in — attempts are user-owned, so these fields can only ever be the
 * caller's own.
 *
 * `bestScorePercent` is null when they have never submitted. That is not the
 * same as a zero and must not be rendered as one.
 *
 * There is no `ownerId` here on purpose: the server projects rather than
 * serialising the quiz entity, so browsing the library does not hand out a set
 * of creator user ids.
 */
export const QUIZ_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type QuizDifficulty = (typeof QUIZ_DIFFICULTIES)[number];

export interface QuizLibraryItem {
  quizId: string;
  title: string;
  description: string;
  difficulty: QuizDifficulty;
  passThresholdPercent: number;
  /** 0 means unlimited. */
  maxAttempts: number;
  timeLimitSeconds: number | null;
  questionCount: number;
  pointsAvailable: number;
  updatedAt: string;
  attemptsUsed: number;
  bestScorePercent: number | null;
  passed: boolean;
  /**
   * A submission is sitting with a grader. Distinct from both "not attempted"
   * and "attempted and scored" — the card must offer to wait rather than to
   * retry, and `bestScorePercent` stays null because a pending attempt has no
   * score to be the best of.
   */
  awaitingReview: boolean;
}

export interface QuizLibraryPage {
  quizzes: QuizLibraryItem[];
  total: number;
}

/**
 * One recorded attempt, as the history returns it. User-owned under RLS, so
 * this can only ever be the caller's own.
 *
 * `contextKind` is worth keeping: a standalone pass and a module-exercise pass
 * look identical by score and mean quite different things.
 */
export interface QuizAttempt {
  id: string;
  quizId: string;
  contextKind: AttemptContext;
  courseId: string | null;
  /** Set for a `lesson` attempt. */
  lessonId?: string | null;
  /** Set for a `moduleExercise` attempt. */
  moduleId?: string | null;
  startedAt: string;
  submittedAt: string | null;
  scorePercent: number;
  pointsAwarded: number;
  pointsAvailable: number;
  passed: boolean;
  /**
   * `pendingReview` means this attempt has no verdict yet, so `passed` is false
   * for want of a decision and `scorePercent` is only the auto-graded floor.
   */
  status: AttemptStatus;
}

/**
 * A notebook answer's test run, as the runner reported it: each `test_*`
 * function with a one-line failure message, or an `error` when the code could
 * not run at all. Never the test source.
 */
export type TestReport =
  | {
      passed: number;
      total: number;
      tests?: { name: string; passed: boolean; message: string | null }[];
      truncated?: boolean;
    }
  | { error: string };

export interface AttemptAnswerDetail {
  questionId: string;
  position: number;
  kind: QuestionKind;
  prompt: string;
  /** What the learner submitted (their code, for a notebook question). */
  response: string[];
  pointsAwarded: number;
  pointsAvailable: number;
  /** A verdict only when neither `awaitingTests` nor `awaitingReview` is set. */
  correct: boolean;
  awaitingTests: boolean;
  awaitingReview: boolean;
  feedback: string | null;
  testReport: TestReport | null;
}

/** The learner's own attempt with every answer — re-read while tests run. */
export interface AttemptDetail {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  status: AttemptStatus;
  passed: boolean;
  scorePercent: number;
  pointsAwarded: number;
  pointsAvailable: number;
  passThresholdPercent: number;
  submittedAt: string | null;
  answers: AttemptAnswerDetail[];
  proctoringHeld?: boolean;
  /** A reviewer voided it: it doesn't count, and the attempt was given back. */
  invalidated?: boolean;
}

/** `closed`: the organization that would have reviewed it was deleted; the result stands. */
export type ProctoringOutcome = "clean" | "flagged" | "invalidated" | "excused" | "closed";

/** What the learner may see about proctoring on one of their attempts (never the evidence). */
export interface ProctoringSummary {
  sessionId: string;
  reviewState: "none" | "pending" | "decided" | "appealed";
  outcome: ProctoringOutcome | null;
  rationale: string | null;
  decidedAt: string | null;
  rules: { code: ViolationCode; severity: string; count: number }[];
  canAppeal: boolean;
  appealedAt: string | null;
}

const quizKey = (quizId: string) => ["assessment-quiz", quizId];
const LIBRARY = ["assessment-library"];
const ATTEMPTS = ["assessment-attempts"];

/**
 * The learner's quiz library: published quizzes across every creator.
 *
 * Distinct from studio's `/learning/assessment/quizzes`, which lists only the
 * caller's *own* quizzes and includes their drafts — that endpoint can never
 * serve a library, and this one can never surface a draft.
 */
export const useDiscoverQuizzes = (options: {
  search?: string;
  difficulty?: QuizDifficulty;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<QuizLibraryPage>(
    [...LIBRARY, options.search ?? "", options.difficulty ?? "", String(options.page ?? 1)],
    "/learning/assessment/discover",
    {
      orgScoped: false,
      params: {
        search: options.search || undefined,
        difficulty: options.difficulty,
        page: options.page,
        pageSize: options.pageSize,
      },
    },
  );

/**
 * The take view. `use` says where in a course it is being read from; leave it
 * out only for a library (standalone) read. It is part of the cache key because
 * the same quiz can be readable in a course and not found on its own.
 */
export const useQuiz = (quizId: string, use?: QuizReadContext) =>
  useApi.query<QuizTakeView>(
    use
      ? [
          ...quizKey(quizId),
          use.context,
          use.courseId,
          use.lessonId ?? "none",
          use.moduleId ?? "none",
        ]
      : quizKey(quizId),
    `/learning/assessment/quizzes/${quizId}`,
    {
      orgScoped: false,
      enabled: !!quizId,
      params: use
        ? {
            context: use.context,
            courseId: use.courseId,
            lessonId: use.lessonId,
            moduleId: use.moduleId,
          }
        : undefined,
      // Attempts-used is part of this payload, so it must not be served stale
      // after a submission.
      staleTime: 0,
    },
  );

export const useSubmitQuiz = (quizId: string) =>
  useApi.mutation<SubmitQuizInput, AttemptResult>(`/learning/assessment/quizzes/${quizId}/submit`, {
    // The library carries attempts-used and best score per quiz, so it goes
    // stale the moment an attempt lands.
    invalidates: [
      quizKey(quizId),
      LIBRARY,
      ATTEMPTS,
      ["learning-progress"],
      ["learning-certificates"],
    ],
    // The result screen reports pass or fail itself; a toast would either
    // duplicate it or, worse, celebrate a failure.
    toast: { success: undefined },
  });

/** The learner's own attempt history, newest first, optionally for one quiz. */
export const useMyAttempts = (quizId?: string) =>
  useApi.query<{ attempts: QuizAttempt[] }>(
    [...ATTEMPTS, quizId ?? "all"],
    "/learning/assessment/attempts",
    { orgScoped: false, params: { quizId } },
  );

/**
 * One of the learner's own attempts in full. Polled every two seconds while
 * notebook tests are running (`pendingAutoGrade`): the result arrives from the
 * notebook service on its own schedule, and nothing pushes it to the page.
 */
export const useAttempt = (attemptId: string | null, enabled = true) =>
  useApi.query<AttemptDetail>(
    ["assessment-attempt", attemptId ?? "none"],
    `/learning/assessment/attempts/${attemptId}`,
    {
      orgScoped: false,
      enabled: enabled && !!attemptId,
      staleTime: 0,
      refetchInterval: (data) => (!data || data.status === "pendingAutoGrade" ? 2000 : false),
    },
  );

/**
 * Proctoring's neutral summary for one of the learner's attempts. Only asked
 * for on proctored quizzes; one submitted without a session answers 404,
 * which simply means there is nothing to show.
 */
export const useProctoringSummary = (attemptId: string | null, enabled = true) =>
  useApi.query<ProctoringSummary | null>(
    ["proctoring-summary", attemptId ?? "none"],
    `/proctoring/attempts/${attemptId}`,
    { orgScoped: false, enabled: enabled && !!attemptId, staleTime: 0 },
  );

export const useAppealProctoring = (sessionId: string, attemptId: string) =>
  useApi.mutation<{ reason: string }, ProctoringSummary>(
    `/proctoring/sessions/${sessionId}/appeal`,
    {
      invalidates: [["proctoring-summary", attemptId]],
    },
  );
