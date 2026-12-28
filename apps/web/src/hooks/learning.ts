"use client";

import { useTranslations } from "next-intl";
import { getApi, useApi } from "@datarango/api";

/**
 * Learner-facing learning API.
 *
 * Everything here is user-scoped rather than org-scoped — a personal enrolment
 * belongs to the learner even when an org granted it — so queries pass
 * `orgScoped: false`. Leaving the default on would fragment the cache by
 * whichever org context the learner last looked at, for data that never varies
 * by org.
 *
 * Enums cross the wire as camelCase names, not ordinals.
 */

export type CourseStatus = "draft" | "review" | "published" | "archived";
export type LessonKind = "video" | "text" | "audio" | "quiz" | "notebook" | "slides" | "external";
export type EnrollmentSource = "free" | "subscription" | "seat" | "payAsYouGo" | "token";

export interface Course {
  id: string;
  creatorId: string;
  slug: string;
  title: string;
  summary: string;
  status: CourseStatus;
  currentVersionId: string | null;
  updatedAt: string;
  /** Cover image as an absolute http(s) URL, or null when none was set. */
  imageUrl: string | null;
  /**
   * Long-form markdown describing the course, or null when the creator hasn't
   * written one. Rendered through the shared `Markdown` component, which parses
   * no raw HTML — creator-authored content stays inert.
   */
  overview: string | null;
  /** "What you'll learn". Never null; an empty array means none were listed. */
  learningOutcomes: string[];
  prerequisites: string[];
  targetAudience: string | null;
  difficulty?: string;
  /** Serialised `Price[]` (minor units); parse with `parsePrices`. "[]" = free. */
  pricesJson: string;
  /** The course's end-of-course test (a quiz id), if it has one. Learners read the version's. */
  finalTestId?: string | null;
}

export interface CourseList {
  courses: Course[];
  total: number;
}

export interface Lesson {
  id: string;
  moduleId: string;
  position: number;
  kind: LessonKind;
  title: string;
  body: string;
  muxPlaybackId: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  /** Where linked media lives: upload, youtube, vimeo, loom, wistia, soundcloud, spotify, apple_podcasts, direct. */
  mediaPlatform?: string | null;
  notebookTemplateId?: string | null;
  slidesUrl?: string | null;
  externalUrl?: string | null;
  transcript?: string | null;
  attachments?: {
    id: string;
    name: string;
    url: string | null;
    mimeType: string;
    sizeBytes: number;
  }[];
  quizId?: string | null;
  isPreview?: boolean;
  isRequired?: boolean;
  durationSeconds?: number;
}

export interface CourseTreeModule {
  id: string;
  position: number;
  title: string;
  summary: string;
  exerciseId: string | null;
  lessons: Lesson[];
}

export interface CourseTree {
  course: Course;
  version: { id: string; moduleCount: number; finalTestId?: string | null } | null;
  modules: CourseTreeModule[];
}

/**
 * The end-of-course test's quiz id, or null when the course has none. An
 * enrolled learner's progress is the authority (it follows the version they are
 * enrolled in); otherwise the published version's, else the course's.
 */
export const finalTestIdOf = (
  tree: CourseTree | undefined,
  progress?: { finalTestId: string | null },
): string | null =>
  progress
    ? (progress.finalTestId ?? null)
    : (tree?.version?.finalTestId ?? tree?.course.finalTestId ?? null);

export interface Enrollment {
  id: string;
  courseId: string;
  courseVersionId: string;
  source: EnrollmentSource;
  grantedByOrgId: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ModuleProgress {
  moduleId: string;
  position: number;
  lessonsTotal: number;
  lessonsCompleted: number;
  exercisePassed: boolean;
  completed: boolean;
  /**
   * Which lessons are done, in the module's own lesson order — not just how
   * many. Never null; an empty array means none. This is what lets a lesson list
   * show a tick and "resume" land on the right lesson when somebody has worked
   * out of order, both of which a count alone can only guess at.
   */
  completedLessonIds: string[];
}

export interface ProgressSnapshot {
  enrollmentId: string;
  courseId: string;
  courseVersionId: string;
  modules: ModuleProgress[];
  /** True only once the end-of-course test, if there is one, is passed too. */
  completed: boolean;
  completedAt: string | null;
  /** Counts the end-of-course test as one step. */
  percentComplete: number;
  finalTestId: string | null;
  finalTestPassed: boolean;
  /** Every module is complete, which is what opens the end-of-course test. */
  modulesCompleted: boolean;
}

export interface Certificate {
  id: string;
  courseId: string;
  serial: string;
  courseTitle: string;
  issuedAt: string;
  /**
   * The rendered PDF's media asset, once platform.media has made it (a few
   * seconds after issue). Downloaded through `requestCertificatePdfUrl`.
   */
  pdfAssetId: string | null;
}

const DISCOVER = ["learning-discover"];
const ENROLLMENTS = ["learning-enrollments"];
const CERTIFICATES = ["learning-certificates"];
const treeKey = (courseId: string) => ["learning-course-tree", courseId];
const progressKey = (courseId: string) => ["learning-progress", courseId];

// ── Discovery ──────────────────────────────────────────────────────────────

/** Published courses from every creator — not the caller's own authoring list. */
export const useDiscoverCourses = (options: {
  search?: string;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<CourseList>(
    [...DISCOVER, options.search ?? "", String(options.page ?? 1)],
    "/learning/catalog/discover",
    {
      orgScoped: false,
      params: {
        search: options.search || undefined,
        page: options.page,
        pageSize: options.pageSize,
      },
    },
  );

/**
 * Course syllabus. Readable for any published course, enrolled or not; without
 * enrolling, lessons that aren't previews carry their outline only (no text,
 * media or files).
 */
export const useCourseTree = (courseId: string) =>
  useApi.query<CourseTree>(treeKey(courseId), `/learning/catalog/courses/${courseId}/tree`, {
    orgScoped: false,
    enabled: !!courseId,
  });

// ── Enrolment & progress ───────────────────────────────────────────────────

export const useMyEnrollments = () =>
  useApi.query<{ enrollments: Enrollment[] }>(ENROLLMENTS, "/learning/enrollment/", {
    orgScoped: false,
  });

export const useEnroll = (courseId: string) => {
  const t = useTranslations("toasts");
  return useApi.mutation<void, Enrollment>(`/learning/enrollment/courses/${courseId}`, {
    // The tree too: its lessons were closed until now.
    invalidates: [ENROLLMENTS, progressKey(courseId), treeKey(courseId)],
    toast: { success: t("enrolled") },
  });
};

/**
 * Progress for a course the learner is enrolled in. Disabled when not enrolled —
 * the endpoint answers `enrollment.not_found`, which is correct but not worth
 * surfacing as an error toast on a course page somebody is merely browsing.
 */
export const useCourseProgress = (courseId: string, enrolled: boolean) =>
  useApi.query<ProgressSnapshot>(
    progressKey(courseId),
    `/learning/enrollment/courses/${courseId}/progress`,
    { orgScoped: false, enabled: !!courseId && enrolled },
  );

export const useCompleteLesson = (courseId: string) =>
  useApi.mutation<{ lessonId: string }, ProgressSnapshot>(
    (v) => `/learning/enrollment/courses/${courseId}/lessons/${v.lessonId}/complete`,
    { invalidates: [progressKey(courseId), ENROLLMENTS, CERTIFICATES] },
  );

// ── Certificates ───────────────────────────────────────────────────────────

export const useMyCertificates = () =>
  useApi.query<{ certificates: Certificate[] }>(CERTIFICATES, "/learning/enrollment/certificates", {
    orgScoped: false,
  });

/**
 * A short-lived download link for a certificate PDF, fetched at the moment of
 * the click. Not a query: the link expires in minutes, so a cached one would
 * eventually be dead. The asset is owned by the learner, so media refuses
 * anyone else.
 */
export const requestCertificatePdfUrl = (assetId: string) =>
  getApi().get<{ assetId: string; url: string; expiresAt: string }>(
    `/platform/media/${assetId}/download`,
  );
