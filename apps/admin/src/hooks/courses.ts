"use client";

import type { Difficulty } from "@datarango/ui";

import { useApi } from "@datarango/api";

import type { ReviewModule } from "@/hooks/review";

/**
 * Courses across the platform, for staff. Every course can be read with
 * learning:courses:view; only Datarango's own (owner "platform") can be
 * created or changed, with learning:courses:manage. Learning enforces that
 * last part, not just this app.
 */

export type CourseStatus = "draft" | "review" | "published" | "archived";
export type CourseOwner = "platform" | "organisation" | "creator";

export const COURSE_STATUS_LABEL: Record<CourseStatus, string> = {
  draft: "Draft",
  review: "In review",
  published: "Published",
  archived: "Archived",
};

export const COURSE_OWNER_LABEL: Record<CourseOwner, string> = {
  platform: "Datarango",
  organisation: "Organization",
  creator: "Creator",
};

export interface StaffCourse {
  id: string;
  title: string;
  slug: string;
  summary: string;
  imageUrl: string | null;
  status: CourseStatus;
  owner: CourseOwner;
  orgId: string | null;
  /** Null for Datarango's own courses. */
  creatorId: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  /** Listed to everyone, or asked to be; an organization's own courses only. */
  isPublic?: boolean;
  publicRequested?: boolean;
  unpublishedAt?: string | null;
  unpublishedByRole?: string | null;
  unpublishReason?: string | null;
  /** Its organization has been deleted. */
  orgDeletedAt?: string | null;
}

export interface StaffCoursePage {
  items: StaffCourse[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StaffCourseDetail {
  course: StaffCourse;
  overview: string | null;
  learningOutcomes: string[];
  prerequisites: string[];
  targetAudience: string | null;
  difficulty?: string;
  /** The optional end-of-course test (a quiz id). Missing from older replies. */
  finalTestId?: string | null;
  /** Every module and lesson in full, as the creator saved them. */
  modules: ReviewModule[];
}

export interface CourseInput {
  title: string;
  summary: string;
  imageUrl: string | null;
  overview: string | null;
  learningOutcomes: string[];
  prerequisites: string[];
  targetAudience: string | null;
  difficulty: Difficulty;
}

const COURSES = ["staff-courses"];

export const useStaffCourses = (filters: {
  query?: string;
  status?: CourseStatus | "";
  owner?: CourseOwner | "";
  orgId?: string;
  /** A column key, "-" first for newest/highest first (title, status, createdAt, updatedAt). */
  sort?: string;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<StaffCoursePage>(
    [
      ...COURSES,
      filters.query ?? "",
      filters.status ?? "",
      filters.owner ?? "",
      filters.orgId ?? "",
      filters.sort ?? "",
      String(filters.page ?? 1),
    ],
    "/staff/courses",
    {
      orgScoped: false,
      params: {
        q: filters.query || undefined,
        sort: filters.sort || undefined,
        status: filters.status || undefined,
        owner: filters.owner || undefined,
        orgId: filters.orgId || undefined,
        page: filters.page,
        pageSize: filters.pageSize ?? 25,
      },
      // Keep the rows up while a new page, filter or sort loads.
      keepPrevious: true,
    },
  );

export const useStaffCourse = (courseId: string) =>
  useApi.query<StaffCourseDetail>([...COURSES, "one", courseId], `/staff/courses/${courseId}`, {
    orgScoped: false,
  });

export type QuestionKind = "mcq" | "multiSelect" | "shortAnswer" | "codeSnippet" | "notebook";

/** A quiz as its author sees it, answer keys included. */
export interface StaffQuiz {
  quizId: string;
  title: string;
  description: string;
  status: "draft" | "published" | "archived";
  passThresholdPercent: number;
  /** 0 means unlimited. */
  maxAttempts: number;
  timeLimitSeconds: number | null;
  pointsAvailable: number;
  updatedAt: string;
  questions: {
    id: string;
    position: number;
    kind: QuestionKind;
    prompt: string;
    points: number;
    options: { id: string; text: string }[];
    /** Option ids for choice questions; accepted answers otherwise. */
    correct: string[];
    requiresManualGrading: boolean;
    starterCode: string;
  }[];
}

/** Any quiz a course uses, for staff with learning:courses:view. */
export const useStaffQuiz = (quizId: string | null | undefined) =>
  useApi.query<StaffQuiz>([...COURSES, "quiz", quizId ?? ""], `/staff/quizzes/${quizId}`, {
    orgScoped: false,
    enabled: !!quizId,
  });

export const useCreateCourse = () =>
  useApi.mutation<CourseInput, { course: StaffCourse }>("/staff/courses", {
    method: "POST",
    invalidates: [COURSES],
    toast: { success: "Course created" },
  });

export const useUpdateCourse = () =>
  useApi.mutation<CourseInput & { courseId: string }, { course: StaffCourse }>(
    (v) => `/staff/courses/${v.courseId}`,
    { method: "PUT", invalidates: [COURSES], toast: { success: "Course saved" } },
  );

export const useSubmitCourse = () =>
  useApi.mutation<{ courseId: string }, unknown>((v) => `/staff/courses/${v.courseId}/submit`, {
    method: "POST",
    invalidates: [COURSES],
    toast: { success: "Sent for review" },
  });

/** One item per non-empty line. */
export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
