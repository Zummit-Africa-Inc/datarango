"use client";

import { useApi } from "@datarango/api";

/**
 * The platform review surface (`/learning/review/*`).
 *
 * Every call here requires a **platform** role on the envelope, not an org
 * permission — a reviewer acts for Datarango, not for a tenant. So all of it is
 * `orgScoped: false`: there is no org context in this app, and keying the cache
 * by one would be inventing a tenant for data that has none.
 *
 * The server refuses each of these independently with `catalog.review_forbidden`
 * and the RLS policy behind them admits nothing without the declaration the
 * endpoint makes only after checking authority. The staff gate in the shell is
 * there so an ordinary user gets an explanation instead of a wall of 403s.
 */

export interface ReviewQueueItem {
  courseId: string;
  creatorId: string;
  slug: string;
  title: string;
  summary: string;
  moduleCount: number;
  submittedAt: string;
  /** Already live for its organization; only the public listing is being decided. */
  publicListing?: boolean;
}

/** Every kind the catalog stores. Keep in step with learning's `LessonKind`. */
export type LessonKind = "text" | "video" | "audio" | "quiz" | "notebook" | "slides" | "external";

export interface ReviewAttachment {
  id: string;
  name: string;
  /** Null for an upload to the media library; the address for a link. */
  url: string | null;
  mimeType: string;
  sizeBytes: number;
}

/** A lesson row as the creator saved it. */
export interface ReviewLesson {
  id: string;
  moduleId: string;
  position: number;
  kind: LessonKind;
  title: string;
  /** Missing from older replies; treat as empty. */
  body?: string | null;
  muxPlaybackId: string | null;
  /** "upload" for a file in the media library, else the host of a link (youtube, vimeo, …). */
  mediaPlatform?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  mediaDurationSeconds?: number | null;
  slidesUrl?: string | null;
  slideCount?: number | null;
  externalUrl?: string | null;
  notebookTemplateId?: string | null;
  quizId?: string | null;
  quizQuestionCount?: number | null;
  passScore?: number | null;
  transcript?: string | null;
  attachments?: ReviewAttachment[];
  isPreview?: boolean;
  isRequired?: boolean;
  durationSeconds?: number;
}

export interface ReviewModule {
  id: string;
  position: number;
  title: string;
  summary: string;
  description?: string | null;
  objectives?: string[];
  prerequisiteModuleIds?: string[];
  isPreview?: boolean;
  unlockAfterDays?: number | null;
  requireAllRequiredItems?: boolean;
  exerciseId: string | null;
  exercisePassScore?: number | null;
  exerciseMaxAttempts?: number | null;
  rewardTokens?: number | null;
  durationSeconds?: number;
  lessons: ReviewLesson[];
}

export interface ReviewCourseTree {
  course: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    status: string;
    creatorId: string;
    orgId?: string | null;
    imageUrl?: string | null;
    overview?: string | null;
    learningOutcomes?: string[];
    prerequisites?: string[];
    targetAudience?: string | null;
    pricesJson?: string;
    updatedAt?: string;
    /** The optional end-of-course test (a quiz id). */
    finalTestId?: string | null;
  };
  version: { id: string; moduleCount: number } | null;
  modules: ReviewModule[];
}

/** The token side of a course's price, from the wallet (null when it has none). */
export interface ReviewCoursePrice {
  courseId: string;
  tokenPrice: number;
  currency: string | null;
  amountMinor: number | null;
  enabled: boolean;
}

const QUEUE = ["review-queue"];
const treeKey = (courseId: string) => ["review-course-tree", courseId];

/**
 * Everything awaiting a decision, oldest first.
 *
 * Arrival order, not newest-first: this is a queue people are waiting in, and
 * the fair order is the one the grading queue already uses.
 */
export const useReviewQueue = (options: { page?: number; pageSize?: number } = {}) =>
  useApi.query<ReviewQueueItem[]>([...QUEUE, String(options.page ?? 1)], "/learning/review/queue", {
    orgScoped: false,
    params: { page: options.page, pageSize: options.pageSize },
  });

/**
 * The submitted course in full.
 *
 * Reviewing without reading is rubber-stamping, and the ordinary catalog tree
 * read is creator-scoped — it would show a reviewer nothing. This is the
 * reviewer's own read, admitted by the review policy to submitted work only.
 */
export const useReviewCourseTree = (courseId: string | null) =>
  useApi.query<ReviewCourseTree>(
    treeKey(courseId ?? ""),
    `/learning/review/courses/${courseId}/tree`,
    { orgScoped: false, enabled: !!courseId },
  );

export const useReviewCoursePrice = (courseId: string) =>
  useApi.query<{ price: ReviewCoursePrice | null }>(
    ["review-course-price", courseId],
    // Staff tokens can't call /economy/*; this is the read-only staff twin.
    `/staff/economy/prices/${courseId}`,
    { orgScoped: false },
  );

/** Approving *is* publishing — there is no separate publish step. */
export const useApproveCourse = () =>
  useApi.mutation<{ courseId: string }, { approved: boolean; courseId: string }>(
    (v) => `/learning/review/courses/${v.courseId}/approve`,
    { invalidates: [QUEUE], toast: { success: "Approved and published" } },
  );

/**
 * Sends it back with a reason.
 *
 * The reason is required by the server (`catalog.reason_required`) and rides on
 * the rejection event, so it reaches the creator's inbox verbatim. A rejection
 * without one tells them only that somebody said no.
 */
export const useRejectCourse = () =>
  useApi.mutation<{ courseId: string; reason: string }, { rejected: boolean; courseId: string }>(
    (v) => `/learning/review/courses/${v.courseId}/reject`,
    { invalidates: [QUEUE], toast: { success: "Sent back to the creator" } },
  );

export interface UnpublishCheck {
  courseId: string;
  published: boolean;
  activeLearners: number;
  completedLearners: number;
}

/** Who a take-down would take the course from (creator:courses:view). */
export const useStaffUnpublishCheck = (courseId: string, enabled: boolean) =>
  useApi.query<UnpublishCheck>(
    ["staff-unpublish-check", courseId],
    `/learning/review/courses/${courseId}/unpublish-check`,
    { enabled, staleTime: 0, orgScoped: false },
  );

/**
 * Emergency take-down of any published course (creator:courses:approve):
 * back to draft, gone from learners at once, and the author is told why.
 */
export const useStaffUnpublishCourse = () =>
  useApi.mutation<
    { courseId: string; reason: string },
    { unpublished: boolean; courseId: string; activeLearners: number }
  >((v) => `/learning/review/courses/${v.courseId}/unpublish`, {
    invalidates: [["staff-courses"], QUEUE],
    toast: { success: "Unpublished. The author has been told why." },
  });
