"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";

/**
 * The org manager's slice of learning: putting a course in front of members,
 * and reading back what the org has asked of whom.
 *
 * Two scoping rules pull in opposite directions here and both matter:
 *
 *  - **Assignments are org-scoped.** The row is the org's record, its RLS policy
 *    keys on `app.current_org`, and the gateway resolves the org from the path
 *    before the handler runs. These queries are therefore org-scoped (the
 *    default), so switching orgs must not serve another tenant's list from cache.
 *  - **The course catalogue is not.** Discovery reads published courses across
 *    every creator and never varies by org, so it passes `orgScoped: false` — the
 *    same call the learner-facing `web` app makes.
 */

export type CourseStatus = "draft" | "review" | "published" | "archived";

/** The catalogue row as discovery returns it. */
export interface Course {
  id: string;
  creatorId: string;
  orgId: string | null;
  slug: string;
  title: string;
  summary: string;
  status: CourseStatus;
  /** An org course listed for everyone (true) or kept to the org (false). */
  isPublic?: boolean;
  /** Live for the org and waiting for review before it is listed publicly. */
  publicRequested?: boolean;
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseList {
  courses: Course[];
  total: number;
}

/**
 * One assignment: this org asked this member to take this course.
 *
 * Note what is *not* here — any hint of how far they have got. Enrolment rows
 * are user-owned and enrollment's RLS never lets one user read another's, so a
 * manager writes a seat enrolment they cannot read back. Progress comes from a
 * separate, deliberately-written reporting read (`useOrgCourseReport` below)
 * behind its own permission; it is not something this endpoint can be coaxed
 * into returning.
 */
export interface OrgAssignment {
  id: string;
  orgId: string;
  courseId: string;
  userId: string;
  assignedBy: string;
  assignedAt: string;
  /** Null if the assignment was recorded without activating the seat enrolment. */
  activatedAt: string | null;
}

/**
 * Assigning is idempotent per member and partial by design: putting a course in
 * front of twenty people must not fail because one of them already had it. The
 * two lists are reported separately so the UI can say "3 assigned, 2 already had
 * it" instead of claiming five.
 */
export interface AssignResult {
  assigned: string[];
  alreadyAssigned: string[];
}

/**
 * One member's standing on an assigned course (mirrors learning's
 * `OrgMemberProgress`).
 *
 * `progressVisible` is **not** a permission flag — the manager is authorised for
 * every field in this record. It marks a member who was already enrolled when
 * the org assigned the course, so their enrolment is personally theirs and the
 * org's reporting policy does not admit it. The honest answer there is "we
 * can't see this", never a zero: rendering 0% would tell a manager the person
 * hasn't started when they may well have finished.
 */
export interface OrgMemberProgress {
  userId: string;
  assignedAt: string;
  progressVisible: boolean;
  lessonsCompleted: number;
  lessonsTotal: number;
  modulesCompleted: number;
  modulesTotal: number;
  percentComplete: number;
  completed: boolean;
  completedAt: string | null;
  lastActivityAt: string | null;
  startedAt: string | null;
}

/**
 * Counts across the report. `progressNotVisible` is its own bucket rather than
 * folded into `notStarted`, for the same reason the flag exists at all.
 */
export interface OrgCourseSummary {
  assigned: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  progressNotVisible: number;
}

/** `summary` is null when nothing is assigned — no report to summarise. */
export interface OrgCourseReport {
  orgId: string;
  courseId: string;
  members: OrgMemberProgress[];
  summary: OrgCourseSummary | null;
}

const DISCOVER = ["console-discover"];
const assignmentsKey = (orgId: string) => ["org-assignments", orgId];

/** Published courses from every creator — what an org can actually assign. */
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

const orgCoursesKey = (orgId: string) => ["org-courses", orgId];

/**
 * The org's own courses: every published one, plus the caller's own drafts.
 * Org-scoped (the gateway resolves the org from the path and checks
 * org.courses.manage or org.courses.assign).
 */
export const useOrgCourses = (
  orgId: string | null,
  options: { search?: string; status?: CourseStatus; pageSize?: number } = {},
) =>
  useApi.query<CourseList>(
    [...orgCoursesKey(orgId ?? ""), options.search ?? "", options.status ?? "all"],
    `/learning/catalog/orgs/${orgId}/courses`,
    {
      enabled: !!orgId,
      params: {
        search: options.search || undefined,
        status: options.status,
        pageSize: options.pageSize ?? 100,
      },
    },
  );

/** Publishes a draft straight to the org's members. No platform review. */
export const usePublishOrgCourse = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ courseId: string }, Course>(
    (v) => `/learning/catalog/orgs/${orgId}/courses/${v.courseId}/publish`,
    { invalidates: [orgCoursesKey(orgId)], toast: { success: t("published") } },
  );
};

/** Public (listed, open to anyone) or kept to the organization. */
/** Public org courses are reviewed before they go live. */
export const useSubmitOrgCourse = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ courseId: string }, Course>(
    (v) => `/learning/catalog/courses/${v.courseId}/submit`,
    { invalidates: [orgCoursesKey(orgId)], toast: { success: t("submittedForReview") } },
  );
};

export const useSetOrgCourseVisibility = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ courseId: string; isPublic: boolean }, Course>(
    (v) => `/learning/catalog/orgs/${orgId}/courses/${v.courseId}/visibility`,
    {
      method: "PUT",
      invalidates: [orgCoursesKey(orgId)],
      toast: { success: t("visibilityChanged") },
    },
  );
};

export interface UnpublishCheck {
  courseId: string;
  published: boolean;
  activeLearners: number;
  completedLearners: number;
}

/** Members part-way through (and finished) — who an unpublish would take the course from. */
export const useOrgUnpublishCheck = (orgId: string, courseId: string, enabled: boolean) =>
  useApi.query<UnpublishCheck>(
    [...orgCoursesKey(orgId), "unpublish-check", courseId],
    `/learning/catalog/orgs/${orgId}/courses/${courseId}/unpublish-check`,
    { enabled, staleTime: 0 },
  );

/** Takes one of the org's courses back to draft; `force` lets it go while members are part-way through. */
export const useOrgUnpublishCourse = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<
    { courseId: string; reason: string; force: boolean },
    { course: Course; activeLearners: number }
  >((v) => `/learning/catalog/orgs/${orgId}/courses/${v.courseId}/unpublish`, {
    invalidates: [orgCoursesKey(orgId)],
    toast: { success: t("unpublished") },
  });
};

export const useOrgAssignments = (orgId: string | null, courseId?: string) =>
  useApi.query<{ assignments: OrgAssignment[] }>(
    [...assignmentsKey(orgId ?? ""), courseId ?? "all"],
    `/learning/enrollment/orgs/${orgId}/assignments`,
    { enabled: !!orgId, params: { courseId } },
  );

export const useAssignCourse = (orgId: string) =>
  useApi.mutation<{ courseId: string; userIds: string[] }, AssignResult>(
    `/learning/enrollment/orgs/${orgId}/assignments`,
    { invalidates: [assignmentsKey(orgId)] },
  );

/**
 * Per-member progress on one assigned course.
 *
 * Gated server-side on `org.reports.view`, separately from `org.courses.assign`
 * — putting training in front of people and reading how everyone is doing are
 * different powers, and org roles are custom, so the UI checks the same
 * permission before it renders rather than letting the call 403.
 */
export const useOrgCourseReport = (orgId: string | null, courseId: string | null) =>
  useApi.query<OrgCourseReport>(
    ["org-course-report", orgId ?? "", courseId ?? ""],
    `/learning/enrollment/orgs/${orgId}/reports/courses/${courseId}`,
    { enabled: !!orgId && !!courseId },
  );

export type OrgProgressStatus = "completed" | "inProgress" | "notStarted" | "notVisible";

/** The dashboard's learning figures (mirrors learning's `OrgOverview`). */
export interface OrgOverview {
  assignments: number;
  membersAssigned: number;
  activeLearners30d: number;
  activeLearnersPrior30d: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  notVisible: number;
  weeks: { weekStart: string; activeLearners: number; lessonsCompleted: number }[];
  courses: {
    courseId: string;
    assigned: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    notVisible: number;
  }[];
  recent: {
    id: string;
    courseId: string;
    userId: string;
    assignedBy: string;
    assignedAt: string;
    status: OrgProgressStatus;
  }[];
}

/** One read for the dashboard. Needs org.reports.view, like the course report. */
export const useOrgOverview = (orgId: string | null, weeks = 8) =>
  useApi.query<OrgOverview>(
    ["org-overview", orgId ?? "", String(weeks)],
    `/learning/enrollment/orgs/${orgId}/overview`,
    { enabled: !!orgId, params: { weeks } },
  );

/** Activity in one 30-day period. */
export interface OrgReportPeriod {
  activeLearners: number;
  lessonsCompleted: number;
  completions: number;
}

/** Everything the Reports page charts (mirrors learning's `OrgReports`). */
export interface OrgReports {
  summary: {
    assignments: number;
    membersAssigned: number;
    courses: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    notVisible: number;
    /** Null until something is measurable; "not visible" is left out. */
    completionRate: number | null;
    averageProgress: number | null;
    medianDaysToComplete: number | null;
    current: OrgReportPeriod;
    previous: OrgReportPeriod;
  };
  weeks: {
    weekStart: string;
    activeLearners: number;
    lessonsCompleted: number;
    completions: number;
    assigned: number;
  }[];
  progressBands: { label: string; count: number }[];
  courses: {
    courseId: string;
    assigned: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    notVisible: number;
    completionRate: number | null;
    averageProgress: number | null;
    lastActivityAt: string | null;
  }[];
  weekdays: { day: string; lessonsCompleted: number }[];
  stalled: { userId: string; courseId: string; percentComplete: number; lastActivityAt: string }[];
  topLearners: {
    userId: string;
    lessonsCompleted30d: number;
    coursesCompleted: number;
    coursesAssigned: number;
  }[];
  generatedAt: string;
}

export const useOrgReports = (orgId: string | null, weeks = 12) =>
  useApi.query<OrgReports>(
    ["org-reports", orgId ?? "", String(weeks)],
    `/learning/enrollment/orgs/${orgId}/reports`,
    { enabled: !!orgId, params: { weeks } },
  );
