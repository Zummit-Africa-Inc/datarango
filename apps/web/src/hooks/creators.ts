"use client";

import { useApi } from "@datarango/api";

/**
 * Creators as learners meet them: the creator page, following, favorite
 * courses, and buying a course with cash. User-scoped throughout.
 */

export interface CreatorProfile {
  creatorId: string;
  displayName: string | null;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
  twitterUrl: string | null;
  linkedInUrl: string | null;
  githubUrl: string | null;
  youtubeUrl: string | null;
}

export interface CreatorCourseCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  pricesJson: string;
  updatedAt: string;
}

export interface CreatorPage {
  creatorId: string;
  displayName: string;
  profile: CreatorProfile | null;
  followerCount: number;
  followingCount: number;
  courseCount: number;
  courses: CreatorCourseCard[];
  isFollowing: boolean;
  isSelf: boolean;
  isBlocked: boolean;
}

const creatorKey = (id: string) => ["creator-page", id];
const FAVORITE_IDS = ["favorite-course-ids"];
const FAVORITES = ["favorite-courses"];

export const useCreatorPage = (creatorId: string | null | undefined) =>
  useApi.query<CreatorPage>(
    creatorKey(creatorId ?? ""),
    `/learning/catalog/creators/${creatorId}`,
    {
      orgScoped: false,
      enabled: !!creatorId,
    },
  );

export const useFollowCreator = (creatorId: string) =>
  useApi.mutation<void, { following: boolean; followerCount: number }>(
    `/learning/catalog/creators/${creatorId}/follow`,
    { invalidates: [creatorKey(creatorId)] },
  );

export const useUnfollowCreator = (creatorId: string) =>
  useApi.mutation<void, { following: boolean; followerCount: number }>(
    `/learning/catalog/creators/${creatorId}/follow`,
    { method: "DELETE", invalidates: [creatorKey(creatorId)] },
  );

export const useFavoriteIds = () =>
  useApi.query<{ courseIds: string[] }>(FAVORITE_IDS, "/learning/catalog/me/favorite-ids", {
    orgScoped: false,
  });

export const useToggleFavorite = () =>
  useApi.mutation<{ courseId: string; favorite: boolean }, { courseId: string; favorite: boolean }>(
    (v) => `/learning/catalog/courses/${v.courseId}/favorite`,
    { invalidates: [FAVORITE_IDS, FAVORITES] },
  );

export interface FavoritedCourse {
  course: CreatorCourseCard;
  creatorId: string;
  creatorName: string;
  savedAt: string;
}

export const useMyFavorites = () =>
  useApi.query<{ favorites: FavoritedCourse[] }>(FAVORITES, "/learning/catalog/me/favorites", {
    orgScoped: false,
  });

export interface CoursePurchase {
  id: string;
  courseId: string;
  buyerOrgId: string | null;
  currency: string;
  amountMinor: number;
  status: "pending" | "paid" | "granted" | "declined";
  failureMessage: string | null;
  createdAt: string;
}

/** Charges the course's cash price and enrolls the buyer. */
export const useBuyCourse = (courseId: string) =>
  useApi.mutation<
    { courseId: string; forOrganization: boolean },
    { purchase: CoursePurchase; enrolled: boolean }
  >("/economy/billing/course-purchases", {
    invalidates: [["learning-enrollments"], ["learning-progress", courseId], ["course-purchases"]],
    toast: { success: "Purchase complete. The course is yours." },
  });
