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
  status: "pending" | "paid" | "granted" | "declined" | "refunded";
  failureMessage: string | null;
  createdAt: string;
  completedAt?: string | null;
  /** Shown on the receipt, e.g. DR-CP-1A2B3C4D. */
  receiptNumber?: string;
  /** Who it was billed to, as given at checkout. Null for older purchases. */
  billing?: BillingDetails | null;
}

/** Who a purchase is billed to. Name, email and country are required. */
export interface BillingDetails {
  fullName: string;
  email: string;
  /** ISO 3166-1 alpha-2. */
  country: string;
  addressLine: string | null;
  city: string | null;
  postalCode: string | null;
  company: string | null;
  taxId: string | null;
}

export const EMPTY_BILLING: BillingDetails = {
  fullName: "",
  email: "",
  country: "",
  addressLine: null,
  city: null,
  postalCode: null,
  company: null,
  taxId: null,
};

const BILLING_DETAILS = ["billing-details"];

/** The details the last checkout used, to start the next one filled in. */
export const useBillingDetails = () =>
  useApi.query<{ details: BillingDetails | null }>(
    BILLING_DETAILS,
    "/economy/billing/billing-details",
    {
      orgScoped: false,
    },
  );

export const useSaveBillingDetails = () =>
  useApi.mutation<{ details: BillingDetails }, { details: BillingDetails }>(
    "/economy/billing/billing-details",
    { method: "PUT", invalidates: [BILLING_DETAILS] },
  );

/** The person's own course purchases, newest first. */
export const useMyCoursePurchases = () =>
  useApi.query<{ purchases: CoursePurchase[] }>(
    ["course-purchases"],
    "/economy/billing/course-purchases",
    {
      orgScoped: false,
    },
  );

export interface PurchaseResult {
  purchase: CoursePurchase;
  enrolled: boolean;
  /**
   * Set when the buyer pays on the provider's page (Paystack for NGN). Send
   * them there; nothing is charged or granted until they come back to
   * `/checkout/paystack` or Paystack's webhook lands.
   */
  checkoutUrl?: string | null;
}

/** Buys the course at its cash price: straight away, or via the provider's payment page. */
export const useBuyCourse = (courseId: string) =>
  useApi.mutation<
    { courseId: string; forOrganization: boolean; billing?: BillingDetails },
    PurchaseResult
  >("/economy/billing/course-purchases", {
    invalidates: [
      ["learning-enrollments"],
      ["learning-progress", courseId],
      ["course-purchases"],
      BILLING_DETAILS,
    ],
  });

/**
 * Settles a purchase after the payment page sends the buyer back. The server
 * asks Paystack what happened; the reference in the address is only a pointer.
 */
export const useConfirmCoursePurchase = () =>
  useApi.mutation<{ reference: string }, PurchaseResult>(
    "/economy/billing/course-purchases/confirm",
    {
      invalidates: [["learning-enrollments"], ["course-purchases"]],
      toast: { error: false },
    },
  );
