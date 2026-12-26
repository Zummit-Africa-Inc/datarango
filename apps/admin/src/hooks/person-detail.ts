"use client";

import { useApi } from "@datarango/api";

import type { CourseStatus } from "@/hooks/courses";
import type { CreatorPayout } from "@/hooks/creator-payouts";

/**
 * What the detail pages read about one person, each from the service that
 * owns it: courses, quizzes and competitions (users:accounts:view), a
 * creator's page and courses (creator:courses:view), and their money
 * (rewards:rules:view or creator:payouts:pay). All of it is read only.
 */

export type EnrolmentSource = "free" | "subscription" | "seat" | "payAsYouGo" | "token";

export interface LearnerEnrolment {
  courseId: string;
  /** Null when the course has been deleted since. */
  title: string | null;
  imageUrl: string | null;
  courseStatus: CourseStatus | null;
  source: EnrolmentSource;
  throughOrganization: boolean;
  lessonsDone: number;
  lessons: number;
  startedAt: string;
  lastActivityAt: string;
  finalTestPassedAt: string | null;
  completedAt: string | null;
}

export interface LearnerCertificate {
  courseId: string;
  courseTitle: string;
  serial: string;
  issuedAt: string;
}

/** How far through a course they are, 0 to 100. */
export const enrolmentProgress = (e: LearnerEnrolment) =>
  e.completedAt
    ? 100
    : e.lessons > 0
      ? Math.min(100, Math.round((e.lessonsDone / e.lessons) * 100))
      : 0;

export const usePersonLearning = (userId: string, enabled = true) =>
  useApi.query<{ enrolments: LearnerEnrolment[]; certificates: LearnerCertificate[] }>(
    ["staff-person-learning", userId],
    `/staff/users/${userId}/learning`,
    { orgScoped: false, enabled },
  );

export interface LearnerAttempt {
  id: string;
  quizId: string;
  quizTitle: string | null;
  context: "standalone" | "lesson" | "moduleExercise" | "courseTest";
  courseId: string | null;
  startedAt: string;
  submittedAt: string;
  scorePercent: number;
  pointsAwarded: number;
  pointsAvailable: number;
  passed: boolean;
  status: "graded" | "pendingReview" | "pendingAutoGrade";
  reviewedAt: string | null;
  proctored: boolean;
  proctoringHold: boolean;
  invalidated: boolean;
}

export const usePersonAttempts = (userId: string, enabled = true) =>
  useApi.query<{ attempts: LearnerAttempt[]; total: number }>(
    ["staff-person-attempts", userId],
    `/staff/users/${userId}/quiz-attempts`,
    { orgScoped: false, enabled },
  );

export interface PersonCompetition {
  competitionId: string;
  title: string;
  status: "draft" | "open" | "closed";
  endsAt: string | null;
  /** Datarango's own; only these open in the admin app. */
  platform: boolean;
  joinedAt: string;
  submissions: number;
  lastSubmittedAt: string | null;
}

export const usePersonCompetitions = (userId: string, enabled = true) =>
  useApi.query<{ competitions: PersonCompetition[]; hidden: number }>(
    ["staff-person-competitions", userId],
    `/staff/users/${userId}/competitions`,
    { orgScoped: false, enabled },
  );

export interface CreatorPublicProfile {
  displayName: string;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
  twitterUrl: string | null;
  linkedInUrl: string | null;
  githubUrl: string | null;
  youtubeUrl: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreatorCourse {
  id: string;
  title: string;
  imageUrl: string | null;
  status: CourseStatus;
  difficulty: string | null;
  createdAt: string;
  updatedAt: string;
  enrolments: number;
  completed: number;
}

export interface CreatorDetail {
  /** Null until they set up a creator page. */
  profile: CreatorPublicProfile | null;
  followers: number;
  comments: {
    commentAudience: string;
    allowReviews: boolean;
    holdFirstComments: boolean;
    blockedWords: string[];
  } | null;
  blockedPeople: number;
  courses: CreatorCourse[];
}

export const useCreatorDetail = (creatorId: string, enabled = true) =>
  useApi.query<CreatorDetail>(["staff-creator", creatorId], `/staff/creators/${creatorId}`, {
    orgScoped: false,
    enabled,
  });

export interface CreatorBalance {
  currency: string;
  heldMinor: number;
  availableMinor: number;
  requestedMinor: number;
  paidOutMinor: number;
  owedBackMinor: number;
  minimumMinor: number;
}

export interface CreatorMoney {
  balances: CreatorBalance[];
  payouts: (Pick<
    CreatorPayout,
    | "id"
    | "currency"
    | "amountMinor"
    | "status"
    | "bankName"
    | "reference"
    | "note"
    | "requestedAt"
    | "completedAt"
  > & { accountEnding: string })[];
  accounts: {
    currency: string;
    accountName: string;
    bankName: string;
    bankCountry: string;
    accountEnding: string;
    updatedAt: string;
  }[];
  earnings: {
    days: number;
    tokens: number;
    tokenSales: number;
    cash: { currency: string; amountMinor: number; sales: number }[];
  };
  holdDays: number;
}

export const useCreatorMoney = (creatorId: string, enabled: boolean) =>
  useApi.query<CreatorMoney>(
    ["staff-creator-money", creatorId],
    `/staff/creators/${creatorId}/money`,
    { orgScoped: false, enabled },
  );

export interface CourseStats {
  enrolments: number;
  completed: number;
  newLast30Days: number;
  activeLast30Days: number;
  lastEnrolledAt: string | null;
}

export const useCourseStats = (courseId: string, enabled = true) =>
  useApi.query<CourseStats>(["staff-course-stats", courseId], `/staff/courses/${courseId}/stats`, {
    orgScoped: false,
    enabled,
  });
