"use client";

import { toast, type Difficulty } from "@datarango/ui";

import { useTranslations } from "next-intl";

import { useApi } from "@datarango/api";

/**
 * Quiz authoring — the creator half of assessment (`dr.learning.rpc.assessment.*`).
 * The learner half lives in `web`; the two deliberately never share a type,
 * because the difference between them is the answer key.
 *
 * Quizzes are standalone-first: they have their own owner and their own
 * draft → published lifecycle, independent of any course. One definition can then
 * be used three ways — taken from the library, hung off a course as a `quiz`
 * lesson, or set as a module's end-of-module exercise.
 *
 * Like the catalog, every query is `orgScoped: false`: a quiz belongs to its
 * creator, so an org switch must not fragment the cache for data that never
 * varies by org.
 */

export type QuestionKind = "mcq" | "multiSelect" | "shortAnswer" | "codeSnippet" | "notebook";
export type QuizStatus = "draft" | "published";
/**
 * Where a quiz can be taken: the learner quiz library only, inside courses
 * only, or both. A course-only quiz is hidden from the library and search.
 */
export type QuizPlacement = "standalone" | "course" | "both";

/** True when a quiz may be attached to a course (as a lesson, exercise or final test). */
export const usableInCourse = (quiz: { placement?: QuizPlacement }) =>
  (quiz.placement ?? "both") !== "standalone";

export interface QuizOption {
  id: string;
  text: string;
}

/** The list row. Question counts aren't on it — the list subject returns quizzes only. */
export interface Quiz {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  status: QuizStatus;
  passThresholdPercent: number;
  /** 0 means unlimited. */
  maxAttempts: number;
  timeLimitSeconds: number | null;
  difficulty?: Difficulty;
  placement: QuizPlacement;
  createdAt: string;
  updatedAt: string;
}

/**
 * A question as its **author** sees it — the take shape plus `correct`.
 *
 * For the choice kinds `correct` holds option ids; for the text kinds it holds a
 * single regular expression the answer is matched against.
 */
export interface AuthoredQuestion {
  id: string;
  position: number;
  kind: QuestionKind;
  prompt: string;
  points: number;
  options: QuizOption[];
  /** Empty for a manually-graded question — there is no key by definition. */
  correct: string[];
  /**
   * A person scores this one, not the pattern. Only the text kinds may be set
   * this way: a choice question grades itself, and the server refuses the
   * combination rather than letting an author queue work that never needed
   * doing.
   *
   * A notebook question may have both: its tests score it, then a person
   * reviews the code with the test report in front of them (hybrid).
   */
  requiresManualGrading: boolean;
  /** What a notebook question's editor opens with. Empty for other kinds. */
  starterCode: string;
}

export interface QuizAuthoringView {
  quizId: string;
  title: string;
  description: string;
  status: QuizStatus;
  passThresholdPercent: number;
  maxAttempts: number;
  timeLimitSeconds: number | null;
  difficulty?: Difficulty;
  placement: QuizPlacement;
  pointsAvailable: number;
  /** Attempts already recorded against this quiz, by anyone. */
  attemptsRecorded: number;
  updatedAt: string;
  questions: AuthoredQuestion[];
  /** How the quiz is proctored. `enabled` false when it isn't. */
  proctoring?: ProctoringPolicy;
}

// ── Proctoring (browser checks) ────────────────────────────────────────────

export type ProctoringPreset = "standard" | "strict";

/**
 * The browser checks the quiz runner applies. Nothing is recorded or
 * streamed: the camera is self-view only, and what the browser reports is
 * kept on each attempt for the owner to review. Nothing is penalized
 * automatically.
 */
export interface ProctoringPolicy {
  enabled: boolean;
  preset: ProctoringPreset;
  fullscreen: boolean;
  tabSwitch: boolean;
  copyPaste: boolean;
  extraDisplay: boolean;
  camera: boolean;
  microphone: boolean;
  /** How long a learner may be out of fullscreen before it counts. */
  graceSeconds: number;
}

/** Mirrors ProctoringPolicy.PresetDefaults in learning. */
export const proctoringPreset = (preset: ProctoringPreset): ProctoringPolicy =>
  preset === "strict"
    ? {
        enabled: true,
        preset,
        fullscreen: true,
        tabSwitch: true,
        copyPaste: true,
        extraDisplay: true,
        camera: true,
        microphone: true,
        graceSeconds: 5,
      }
    : {
        enabled: true,
        preset,
        fullscreen: true,
        tabSwitch: true,
        copyPaste: true,
        extraDisplay: false,
        camera: true,
        microphone: false,
        graceSeconds: 10,
      };

export type ViolationCode =
  | "fullscreen_exit"
  | "tab_hidden"
  | "window_blur"
  | "copy"
  | "paste"
  | "extra_display"
  | "camera_off"
  | "microphone_off";

export interface ProctoringViolation {
  code: ViolationCode;
  atSecond: number;
  detail: string | null;
}

export interface OwnerAttempt {
  attemptId: string;
  userId: string;
  submittedAt: string | null;
  scorePercent: number;
  passed: boolean;
  status: string;
  proctoring: {
    policy: ProctoringPolicy;
    violations: ProctoringViolation[];
    truncated: boolean;
  } | null;
  /** Waiting on a proctoring reviewer's decision. */
  proctoringHeld?: boolean;
  /** Voided by a proctoring reviewer. */
  invalidated?: boolean;
  /** The proctoring session, when the attempt ran in one (links to its review). */
  proctoringSessionId?: string | null;
}

const QUIZZES = ["assessment-quizzes"];
const quizKey = (quizId: string) => ["assessment-quiz-authoring", quizId];

// ── Quizzes ────────────────────────────────────────────────────────────────

/**
 * The author's own quizzes, drafts included.
 *
 * Paged. It did not used to be: the route accepted page/pageSize, the gateway
 * dropped them, and the handler returned every row — so a caller that paged
 * correctly received page one forever. `total` is the unpaged count, which is
 * what lets a caller tell "that's all of them" from "that's the first hundred".
 */
export const useMyQuizzes = (options: { page?: number; pageSize?: number } = {}) =>
  useApi.query<{ quizzes: Quiz[]; total: number }>(
    [...QUIZZES, String(options.page ?? 1), String(options.pageSize ?? 20)],
    "/learning/assessment/quizzes",
    {
      orgScoped: false,
      params: { page: options.page, pageSize: options.pageSize },
    },
  );

/**
 * The authoring read — a **different endpoint** from the learner's
 * `/quizzes/{id}`, not a flag on it, because the two differ in what they may
 * disclose. Owner-only on the server: asking for somebody else's quiz answers
 * not-found whether or not it is published.
 */
export const useQuizForAuthoring = (quizId: string) =>
  useApi.query<QuizAuthoringView>(
    quizKey(quizId),
    `/learning/assessment/quizzes/${quizId}/authoring`,
    { orgScoped: false, enabled: !!quizId },
  );

export interface CreateQuizInput {
  title: string;
  description: string;
  passThresholdPercent: number;
  maxAttempts: number;
  timeLimitSeconds: number | null;
  difficulty?: Difficulty;
  /** Omitted means "both". */
  placement?: QuizPlacement;
}

export const useCreateQuiz = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<CreateQuizInput, Quiz>("/learning/assessment/quizzes", {
    invalidates: [QUIZZES],
    toast: { success: t("quizCreated") },
  });
};

/**
 * Set-only edit: an omitted field is left alone. Removing a time limit therefore
 * needs `clearTimeLimit`, since a null would read as "not supplied" — and
 * untimed is a value an author needs to be able to go back to.
 */
export interface UpdateQuizInput {
  title?: string;
  description?: string;
  passThresholdPercent?: number;
  maxAttempts?: number;
  timeLimitSeconds?: number;
  clearTimeLimit?: boolean;
  difficulty?: Difficulty;
  /** "standalone" is refused (`assessment.quiz_in_use`) while a course uses the quiz. */
  placement?: QuizPlacement;
}

export const useUpdateQuiz = (quizId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<UpdateQuizInput, Quiz>(`/learning/assessment/quizzes/${quizId}`, {
    method: "PATCH",
    invalidates: [QUIZZES, quizKey(quizId)],
    toast: { error: false },
    onError: (error) => {
      toast.error(
        error.problem.type === "assessment.quiz_in_use" ? t("quizPlacementInUse") : error.message,
      );
    },
  });
};

/**
 * Publishing is what makes a quiz visible to learners, and it freezes the quiz
 * against every further edit — scores already recorded refer to these questions
 * and their point values. The backend refuses a quiz with no questions
 * (`assessment.no_questions`); it would pass everyone at 0 of 0 points.
 */
export const usePublishQuiz = (quizId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<void, Quiz>(`/learning/assessment/quizzes/${quizId}/publish`, {
    invalidates: [QUIZZES, quizKey(quizId)],
    toast: { success: t("quizPublished") },
  });
};

/** Drafts only: a published quiz has attempts pointing at it, so learning refuses. */
/** Why the server can refuse a delete, keyed by its error code. */
const DELETE_REFUSALS = {
  "assessment.quiz_in_use": "quizInUse",
  "assessment.quiz_has_attempts": "quizHasAttempts",
} as const;

export const useDeleteQuiz = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ quizId: string }, unknown>(
    (v) => `/learning/assessment/quizzes/${v.quizId}`,
    {
      method: "DELETE",
      invalidates: [QUIZZES],
      toast: { success: t("quizDeleted"), error: false },
      onError: (error) => {
        const reason = DELETE_REFUSALS[error.problem.type as keyof typeof DELETE_REFUSALS];
        toast.error(reason ? t(reason) : error.message);
      },
    },
  );
};

// ── Questions ──────────────────────────────────────────────────────────────

export interface AddQuestionInput {
  kind: QuestionKind;
  prompt: string;
  points: number;
  options: QuizOption[];
  /** Must be empty when `requiresManualGrading` — the server refuses both. */
  correct: string[];
  /** Omitted means append; the server resolves a negative position to last. */
  position?: number;
  requiresManualGrading?: boolean;
  /** Notebook questions only — the server refuses it on any other kind. */
  starterCode?: string;
}

export const useAddQuestion = (quizId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<AddQuestionInput, AuthoredQuestion>(
    `/learning/assessment/quizzes/${quizId}/questions`,
    { invalidates: [quizKey(quizId)], toast: { success: t("questionAdded") } },
  );
};

/** For bulk import: same endpoint, no toast per row (the import sums them up). */
export const useImportQuestion = (quizId: string) =>
  useApi.mutation<AddQuestionInput, AuthoredQuestion>(
    `/learning/assessment/quizzes/${quizId}/questions`,
    { invalidates: [quizKey(quizId)], toast: { success: undefined, error: false } },
  );

/**
 * Options and `correct` are replaced wholesale when sent, and the server
 * validates the **merged** result — changing an MCQ's options without its key
 * would otherwise leave the key pointing at an option that no longer exists,
 * making the question unanswerable. Send both together.
 */
export interface UpdateQuestionInput {
  questionId: string;
  kind?: QuestionKind;
  prompt?: string;
  points?: number;
  options?: QuizOption[];
  correct?: string[];
  /**
   * Switching *to* manual drops the key server-side, so it need not be cleared
   * here. Switching *away* leaves the question with no key, which the server
   * then rejects — send `correct` in the same edit. Notebook questions keep
   * their tests when review is switched on.
   */
  requiresManualGrading?: boolean;
  starterCode?: string;
}

export const useUpdateQuestion = (quizId: string) =>
  useApi.mutation<UpdateQuestionInput, AuthoredQuestion>(
    (v) => `/learning/assessment/questions/${v.questionId}`,
    { method: "PATCH", invalidates: [quizKey(quizId)] },
  );

export const useRemoveQuestion = (quizId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ questionId: string }, { removed: boolean }>(
    (v) => `/learning/assessment/questions/${v.questionId}`,
    {
      method: "DELETE",
      invalidates: [quizKey(quizId)],
      toast: { success: t("questionRemoved") },
    },
  );
};

/** The id list must be a full permutation — the backend rejects partial lists. */
export const useReorderQuestions = (quizId: string) =>
  useApi.mutation<{ questionIds: string[] }, { reordered: number }>(
    `/learning/assessment/quizzes/${quizId}/questions/reorder`,
    { invalidates: [quizKey(quizId)] },
  );

// ── Helpers ────────────────────────────────────────────────────────────────

/** True for the kinds whose answer key is option ids rather than a pattern. */
export const isChoiceKind = (kind: QuestionKind) => kind === "mcq" || kind === "multiSelect";

export const useSetQuizProctoring = (quizId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ policy: ProctoringPolicy }, { proctoring: ProctoringPolicy }>(
    `/learning/assessment/quizzes/${quizId}/proctoring`,
    {
      method: "PUT",
      invalidates: [quizKey(quizId)],
      toast: { success: t("proctoringSaved") },
    },
  );
};

/** Every attempt on a quiz the caller owns, with what proctoring reported. */
export const useQuizAttempts = (quizId: string) =>
  useApi.query<{ attempts: OwnerAttempt[] }>(
    ["assessment-quiz-attempts", quizId],
    `/learning/assessment/quizzes/${quizId}/attempts`,
    { orgScoped: false, enabled: !!quizId },
  );

/** A question the AI drafted from the creator's material. Nothing is saved until added. */
export interface DraftQuestion {
  kind: QuestionKind;
  prompt: string;
  options: QuizOption[];
  correct: string[];
  requiresManualGrading: boolean;
  /** Why the answer is right, or the model answer for a hand-graded question. */
  explanation: string;
}

export interface DraftQuizInput {
  source: string;
  count: number;
  kinds: QuestionKind[];
  language: string;
  title?: string;
}

export const useDraftQuiz = () =>
  useApi.mutation<DraftQuizInput, { questions: DraftQuestion[] }>("/ai/assistant/quiz-drafts", {
    toast: { success: undefined, error: false },
  });
