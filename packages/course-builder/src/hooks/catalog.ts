"use client";

import { toast, type Difficulty } from "@datarango/ui";

import { useTranslations } from "next-intl";

import { useApi } from "@datarango/api";

/**
 * Catalog types mirror the wire shapes served by the gateway's
 * /learning/catalog/* routes (dr.learning.rpc.catalog.* over NATS).
 *
 * Enums arrive as camelCase names, not ordinals — the catalog serializer
 * registers JsonStringEnumConverter precisely so a renumbered C# enum can't
 * silently change meaning here.
 *
 * Catalog data is creator-scoped, not org-scoped: the gateway resolves these
 * calls with a null org. Every query below therefore passes orgScoped: false,
 * or an org switch would fragment the cache for data that never varies by org.
 */

export type CourseStatus = "draft" | "review" | "published" | "archived";
export type LessonKind = "text" | "video" | "audio" | "quiz" | "notebook" | "slides" | "external";

/** A file attached to a lesson: a media-library asset (id) or a link (url). */
export interface LessonAttachment {
  id: string;
  name: string;
  url: string | null;
  mimeType: string;
  sizeBytes: number;
}

export interface Price {
  currency: string;
  amountMinor: number;
}

export interface Course {
  id: string;
  creatorId: string;
  orgId: string | null;
  /** Org courses: listed for everyone (reviewed first) rather than for the org only. */
  isPublic?: boolean;
  /** Org courses live for their org and waiting for review before being listed publicly. */
  publicRequested?: boolean;
  slug: string;
  title: string;
  summary: string;
  status: CourseStatus;
  pricesJson: string;
  creatorRevenueShareBps: number;
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Set when a published course was taken back to draft, until it is published again. */
  unpublishedAt?: string | null;
  /** Who took it down: the author, the owning organization, or Datarango staff. */
  unpublishedByRole?: "creator" | "organization" | "staff" | null;
  unpublishReason?: string | null;
  /**
   * When the organization that owned the course was deleted. Such a course
   * stays archived: learning refuses review, publish and visibility changes
   * (`catalog.org_deleted`).
   */
  orgDeletedAt?: string | null;
  /**
   * Cover image, as an absolute http(s) URL, or null when the creator has set
   * none. Not a media-library asset id: that bucket is private and its GETs
   * expire, so a card cannot render one without a signing round trip.
   */
  imageUrl: string | null;
  /**
   * Long-form markdown shown on the learner's course page. Separate from
   * `summary`, which is the one-line card copy — truncating markdown to card
   * length cuts through its own syntax.
   */
  overview: string | null;
  /** "What you'll learn", one entry per outcome. Never null; empty when unset. */
  learningOutcomes: string[];
  prerequisites: string[];
  targetAudience: string | null;
  difficulty?: Difficulty;
  /**
   * The optional end-of-course test: a quiz learners must pass, after every
   * module, to complete the course. Null when the course has none.
   */
  finalTestId?: string | null;
}

export interface CourseVersion {
  id: string;
  courseId: string;
  title: string;
  summary: string;
  publishedAt: string | null;
  publishedBy: string | null;
  moduleCount: number;
  /** The cover frozen at publish time, not the live course's current one. */
  imageUrl: string | null;
  /**
   * The description frozen at publish time. This is what learners on this
   * version actually enrolled against — the live course row above may have been
   * corrected since, which is exactly what these columns exist to make safe.
   */
  overview: string | null;
  learningOutcomes: string[];
  prerequisites: string[];
  targetAudience: string | null;
  difficulty?: Difficulty;
  /** The end-of-course test frozen at publish time. */
  finalTestId?: string | null;
}

export interface Lesson {
  id: string;
  moduleId: string;
  position: number;
  kind: LessonKind;
  title: string;
  body: string;
  muxPlaybackId: string | null;
  muxAssetId: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  /** upload, youtube, vimeo, loom, wistia, direct (video); upload, soundcloud, spotify, apple_podcasts, direct (audio). */
  mediaPlatform: string | null;
  mediaDurationSeconds: number | null;
  notebookTemplateId: string | null;
  slidesUrl: string | null;
  slideCount: number | null;
  externalUrl: string | null;
  transcript: string | null;
  attachments: LessonAttachment[];
  quizId: string | null;
  quizQuestionCount: number | null;
  passScore: number | null;
  isPreview: boolean;
  isRequired: boolean;
  /** Computed by the server from the kind and its content. */
  durationSeconds: number;
  updatedAt: string;
}

/** A module flattened with its lessons, as returned by get_course_tree. */
export interface CourseTreeModule {
  id: string;
  position: number;
  title: string;
  summary: string;
  exerciseId: string | null;
  lessons: Lesson[];
  description: string | null;
  objectives: string[];
  /** Modules that must be complete first. Only earlier modules are accepted. */
  prerequisiteModuleIds: string[];
  isPreview: boolean;
  unlockAfterDays: number | null;
  requireAllRequiredItems: boolean;
  exercisePassScore: number | null;
  exerciseMaxAttempts: number | null;
  rewardTokens: number | null;
  rewardBadgeId: string | null;
  /** Sum of the lessons' computed durations. */
  durationSeconds: number;
}

/**
 * Module fields the editor sends. Omit to leave alone; an empty string or
 * empty list clears.
 */
export interface ModuleInput {
  moduleId: string;
  title?: string;
  summary?: string;
  description?: string;
  objectives?: string[];
  prerequisiteModuleIds?: string[];
  isPreview?: boolean;
  unlockAfterDays?: number;
  requireAllRequiredItems?: boolean;
  exerciseId?: string;
  exercisePassScore?: number;
  exerciseMaxAttempts?: number;
  rewardTokens?: number;
  rewardBadgeId?: string;
}

/** Lesson fields the editor sends; same omit/clear rules as ModuleInput. */
export interface LessonFields {
  kind?: LessonKind;
  title?: string;
  body?: string;
  videoUrl?: string;
  audioUrl?: string;
  mediaPlatform?: string;
  mediaDurationSeconds?: number;
  notebookTemplateId?: string;
  slidesUrl?: string;
  slideCount?: number;
  externalUrl?: string;
  transcript?: string;
  attachments?: LessonAttachment[];
  quizId?: string;
  quizQuestionCount?: number;
  passScore?: number;
  isPreview?: boolean;
  isRequired?: boolean;
}

export interface CourseTree {
  course: Course;
  /** Null until the first module is added (no draft version exists yet). */
  version: CourseVersion | null;
  modules: CourseTreeModule[];
}

export interface CourseList {
  courses: Course[];
  /** Unpaged total, for the pager. */
  total: number;
}

const COURSES = ["catalog-courses"];

/** The creator's review-status view, invalidated by submit and withdraw. */
export const REVIEW = ["catalog-review-status"];

/**
 * Exported because media uploads land outside this module: a lesson's playback
 * id is written by learning's consumer of `dr.media.asset.ready`, so the studio
 * has to be able to re-read the tree after an upload without owning that write.
 */
export const courseTreeKey = (courseId: string) => ["catalog-course-tree", courseId];

// ── Courses ────────────────────────────────────────────────────────────────

export const useMyCourses = (options: {
  status?: CourseStatus;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<CourseList>(
    [...COURSES, options.status ?? "all", String(options.page ?? 1)],
    "/learning/catalog/courses",
    {
      orgScoped: false,
      params: {
        status: options.status,
        page: options.page,
        pageSize: options.pageSize,
      },
    },
  );

export const useCourseTree = (courseId: string) =>
  useApi.query<CourseTree>(courseTreeKey(courseId), `/learning/catalog/courses/${courseId}/tree`, {
    orgScoped: false,
    enabled: !!courseId,
  });

export interface CreateCourseInput {
  slug: string;
  title: string;
  summary: string;
  prices: Price[];
  creatorRevenueShareBps: number;
  imageUrl?: string;
  difficulty?: Difficulty;
}

/** An org the author belongs to, with their permissions there (from accounts). */
export interface AuthorOrg {
  id: string;
  name: string;
  slug: string;
  role: string;
  permissions?: string[] | null;
}

/** The author's orgs. User-scoped, not org-scoped. */
export const useMyOrgs = () =>
  useApi.query<AuthorOrg[]>(["studio-my-orgs"], "/orgs", { orgScoped: false });

/** Orgs where the author may make and publish the org's own courses. */
export const useCourseOwnerOrgs = () => {
  const { data } = useMyOrgs();
  return (data ?? []).filter((o) => o.permissions?.includes("org.courses.manage"));
};

/**
 * Creates a course owned by an org, for its members only. The org comes from
 * the path; the gateway checks membership and org.courses.manage.
 */
export const useCreateOrgCourse = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    Omit<CreateCourseInput, "prices" | "creatorRevenueShareBps"> & { orgId: string },
    Course
  >((v) => `/learning/catalog/orgs/${v.orgId}/courses`, {
    invalidates: [COURSES],
    toast: { success: t("courseCreated") },
  });
};

/** Publishes an org course straight to that org's members. No platform review. */
/** Org courses: everyone (reviewed first) or the org's members only (no review). */
export const useSetOrgCourseVisibility = (courseId: string, orgId: string) =>
  useApi.mutation<{ isPublic: boolean }, Course>(
    `/learning/catalog/orgs/${orgId}/courses/${courseId}/visibility`,
    {
      method: "PUT",
      invalidates: [COURSES, courseTreeKey(courseId)],
      toast: { success: undefined },
    },
  );

export const usePublishOrgCourse = (courseId: string, orgId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<void, Course>(
    `/learning/catalog/orgs/${orgId}/courses/${courseId}/publish`,
    {
      invalidates: [COURSES, courseTreeKey(courseId)],
      toast: { success: t("publishedToOrg") },
    },
  );
};

export const useCreateCourse = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<CreateCourseInput, Course>("/learning/catalog/courses", {
    invalidates: [COURSES],
    toast: { success: t("courseCreated") },
  });
};

/** What `finalTestId` is set to in order to remove the end-of-course test. */
export const NO_FINAL_TEST = "00000000-0000-0000-0000-000000000000";

export const useUpdateCourse = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    {
      title?: string;
      summary?: string;
      /** Empty string clears the cover; absent leaves it alone. */
      imageUrl?: string;
      /** Empty list makes the course free; refused once published. */
      prices?: Price[];
      /** A quiz id sets the end-of-course test; `NO_FINAL_TEST` removes it. */
      finalTestId?: string;
    },
    Course
  >(`/learning/catalog/courses/${courseId}`, {
    method: "PATCH",
    invalidates: [COURSES, courseTreeKey(courseId)],
    toast: { success: t("courseUpdated") },
  });
};

/**
 * The description fields, on their own route because they are the one course
 * edit a PUBLISHED course accepts.
 *
 * Every other write refuses with `catalog.published_immutable` so that what a
 * learner is working through cannot change underneath them. These four are the
 * shop window instead: what someone reads while deciding whether to enrol. Each
 * published version snapshots them, so correcting the live course leaves every
 * existing learner with the promise they signed up to.
 *
 * Omit a field to leave it alone. An empty array clears a list; an empty string
 * clears a scalar — absent already means "don't touch", so removal needs its own
 * signal, the same bargain `imageUrl` makes above.
 */
export interface CourseOverviewInput {
  overview?: string;
  learningOutcomes?: string[];
  prerequisites?: string[];
  targetAudience?: string;
  difficulty?: Difficulty;
}

export const useUpdateCourseOverview = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<CourseOverviewInput, Course>(
    `/learning/catalog/courses/${courseId}/overview`,
    {
      method: "PUT",
      invalidates: [COURSES, courseTreeKey(courseId)],
      toast: { success: t("overviewSaved") },
    },
  );
};

/**
 * Hands the draft to the platform for review.
 *
 * This is as far as a creator can take their own course. **There is no publish
 * endpoint** — the direct path was removed on 2026-08-11 because
 * `publish_course_version` performed no status check, so a draft could reach
 * learners without anyone reviewing it. A course becomes published by a
 * reviewer approving it, and approval *is* publication.
 *
 * Refuses until every module has an exercise (`catalog.publish_invariant`) and
 * until the course has at least one module (`catalog.no_modules`) — checked here
 * as well as at approval, so a course that can never be published does not sit
 * in a queue wasting a reviewer's time on a problem only the creator can fix.
 * The default error toast carries the server's message.
 */
export const useSubmitForReview = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<void, Course>(`/learning/catalog/courses/${courseId}/submit`, {
    invalidates: [COURSES, courseTreeKey(courseId), REVIEW],
    toast: { success: t("submittedForReview") },
  });
};

/**
 * Takes it back out of the queue.
 *
 * The creator changing their mind — distinct from a reviewer rejecting, which
 * carries a reason and a different audit trail.
 */
export const useWithdrawFromReview = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<void, Course>(`/learning/catalog/courses/${courseId}/withdraw`, {
    invalidates: [COURSES, courseTreeKey(courseId), REVIEW],
    toast: { success: t("withdrawn") },
  });
};

export interface UnpublishCheck {
  courseId: string;
  published: boolean;
  activeLearners: number;
  completedLearners: number;
}

/** Who would lose the course if it were unpublished now. */
export const useUnpublishCheck = (courseId: string, enabled: boolean) =>
  useApi.query<UnpublishCheck>(
    ["unpublish-check", courseId],
    `/learning/catalog/courses/${courseId}/unpublish-check`,
    { enabled, orgScoped: false, staleTime: 0 },
  );

/** Back to draft; the server refuses while anyone is part-way through. */
export const useUnpublishCourse = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ reason?: string }, { course: Course; activeLearners: number }>(
    `/learning/catalog/courses/${courseId}/unpublish`,
    {
      invalidates: [COURSES, courseTreeKey(courseId), ["unpublish-check", courseId]],
      toast: { success: t("unpublished") },
    },
  );
};

/** Whether the author can delete it: nobody may ever have enrolled in or bought it. */
export const useCourseUsage = (courseId: string) =>
  useApi.query<{ learners: number; deletable: boolean }>(
    ["course-usage", courseId],
    `/learning/catalog/courses/${courseId}/usage`,
    { enabled: !!courseId, orgScoped: false, staleTime: 0 },
  );

/** Gone for good, with its modules and items; refused once anyone enrolled or bought it. */
export const useDeleteCourse = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<void, { deleted: boolean }>(`/learning/catalog/courses/${courseId}`, {
    method: "DELETE",
    invalidates: [COURSES],
    toast: { success: t("courseDeleted"), error: false },
    onError: (error) =>
      toast.error(
        error.problem.type === "catalog.course_in_use" ? t("courseHasLearners") : error.message,
      ),
  });
};

// ── Modules ────────────────────────────────────────────────────────────────

export const useAddModule = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ title: string; summary: string; position: number }, CourseTreeModule>(
    `/learning/catalog/courses/${courseId}/modules`,
    { invalidates: [courseTreeKey(courseId)], toast: { success: t("moduleAdded") } },
  );
};

export const useUpdateModule = (courseId: string) =>
  useApi.mutation<ModuleInput, CourseTreeModule>((v) => `/learning/catalog/modules/${v.moduleId}`, {
    method: "PATCH",
    invalidates: [courseTreeKey(courseId)],
  });

export const useRemoveModule = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ moduleId: string }, { lessonsRemoved: number }>(
    (v) => `/learning/catalog/modules/${v.moduleId}`,
    {
      method: "DELETE",
      invalidates: [courseTreeKey(courseId)],
      toast: { success: t("moduleRemoved") },
    },
  );
};

/** The id list must be a full permutation — the backend rejects partial lists. */
export const useReorderModules = (courseId: string) =>
  useApi.mutation<{ moduleIdsInOrder: string[] }, { reordered: number }>(
    `/learning/catalog/courses/${courseId}/modules/reorder`,
    { invalidates: [courseTreeKey(courseId)] },
  );

// ── Lessons ────────────────────────────────────────────────────────────────

export const useAddLesson = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    LessonFields & {
      moduleId: string;
      kind: LessonKind;
      title: string;
      body: string;
      position: number;
    },
    Lesson
  >((v) => `/learning/catalog/modules/${v.moduleId}/lessons`, {
    invalidates: [courseTreeKey(courseId)],
    toast: { success: t("lessonAdded") },
  });
};

export const useUpdateLesson = (courseId: string) =>
  useApi.mutation<LessonFields & { lessonId: string }, Lesson>(
    (v) => `/learning/catalog/lessons/${v.lessonId}`,
    { method: "PATCH", invalidates: [courseTreeKey(courseId)] },
  );

export const useRemoveLesson = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ lessonId: string }, { removed: boolean }>(
    (v) => `/learning/catalog/lessons/${v.lessonId}`,
    {
      method: "DELETE",
      invalidates: [courseTreeKey(courseId)],
      toast: { success: t("lessonRemoved") },
    },
  );
};

export const useReorderLessons = (courseId: string) =>
  useApi.mutation<{ moduleId: string; lessonIdsInOrder: string[] }, { reordered: number }>(
    (v) => `/learning/catalog/modules/${v.moduleId}/lessons/reorder`,
    { invalidates: [courseTreeKey(courseId)] },
  );
