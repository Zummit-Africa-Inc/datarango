"use client";

import { useTranslations } from "next-intl";

import { useApi } from "@datarango/api";

/**
 * The creator's own numbers and settings: dashboard stats and earnings, the
 * public profile learners see, followers and favorites, moderation, and
 * economy defaults. All user-scoped, so nothing here is org-scoped.
 */

export type StatsWindow = 7 | 30 | 90 | 365;

export interface CountByKey {
  key: string;
  count: number;
}

export interface DayPoint {
  day: string;
  enrollments: number;
  completions: number;
  followers: number;
}

export interface CourseStats {
  courseId: string;
  title: string;
  status: number;
  enrollments: number;
  completions: number;
  favorites: number;
}

export interface CreatorStats {
  days: number;
  courses: number;
  coursesByStatus: CountByKey[];
  enrollments: number;
  completions: number;
  learners: number;
  followers: number;
  favorites: number;
  enrollmentsBySource: CountByKey[];
  daily: DayPoint[];
  topCourses: CourseStats[];
}

export interface CreatorEarnings {
  days: number;
  tokens: number;
  tokenSales: number;
  cash: { currency: string; amountMinor: number; sales: number }[];
  daily: { day: string; tokens: number; cashMinor: number }[];
  tokenRates: Record<string, number>;
}

export const useCreatorStats = (days: StatsWindow) =>
  useApi.query<CreatorStats>(
    ["creator-stats", String(days)],
    "/learning/enrollment/creator-stats",
    {
      orgScoped: false,
      params: { days },
    },
  );

export const useCreatorEarnings = (days: StatsWindow) =>
  useApi.query<CreatorEarnings>(["creator-earnings", String(days)], "/economy/creator/earnings", {
    orgScoped: false,
    params: { days },
  });

// ── Withdrawing earnings ───────────────────────────────────────────────────

/** What the creator has in one currency, net of refunds, in minor units. */
export interface EarningsBalance {
  currency: string;
  heldMinor: number;
  availableMinor: number;
  requestedMinor: number;
  paidOutMinor: number;
  owedBackMinor: number;
  minimumMinor: number;
}

export interface EarningsAccount {
  currency: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCode: string | null;
  bankCountry: string;
  swiftCode: string | null;
  updatedAt: string;
}

export type WithdrawalStatus =
  "requested" | "sending" | "paid" | "rejected" | "cancelled" | "failed";

export interface Withdrawal {
  id: string;
  currency: string;
  amountMinor: number;
  status: WithdrawalStatus;
  bankName: string;
  accountEnding: string;
  reference: string | null;
  note: string | null;
  requestedAt: string;
  completedAt: string | null;
}

export interface CreatorPayouts {
  balances: EarningsBalance[];
  accounts: EarningsAccount[];
  payouts: Withdrawal[];
  sharePercent: number;
  holdDays: number;
}

const PAYOUTS = ["creator-payouts"];

export const useCreatorPayouts = () =>
  useApi.query<CreatorPayouts>(PAYOUTS, "/economy/creator/payouts", { orgScoped: false });

/** Nigerian banks to pick from. Empty when transfers aren't set up: the bank is typed instead. */
export const usePayoutBanks = (enabled: boolean) =>
  useApi.query<{ banks: { name: string; code: string }[] }>(
    ["creator-payout-banks"],
    "/economy/creator/payouts/banks",
    { orgScoped: false, enabled, staleTime: 60 * 60_000 },
  );

export const useSaveEarningsAccount = () => {
  const t = useTranslations("studio.earnings");
  return useApi.mutation<Omit<EarningsAccount, "updatedAt">, { account: EarningsAccount }>(
    "/economy/creator/payouts/account",
    { method: "PUT", invalidates: [PAYOUTS], toast: { success: t("saved") } },
  );
};

export const useRequestWithdrawal = () => {
  const t = useTranslations("studio.earnings");
  return useApi.mutation<{ currency: string }, { payout: Withdrawal }>("/economy/creator/payouts", {
    invalidates: [PAYOUTS],
    toast: { success: t("requestedToast") },
  });
};

export const useCancelWithdrawal = () => {
  const t = useTranslations("studio.earnings");
  return useApi.mutation<{ payoutId: string }, { payout: Withdrawal }>(
    (v) => `/economy/creator/payouts/${v.payoutId}/cancel`,
    { invalidates: [PAYOUTS], toast: { success: t("cancelledToast") } },
  );
};

// ── Public profile ─────────────────────────────────────────────────────────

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
  updatedAt: string;
}

export type CreatorProfileInput = Partial<Omit<CreatorProfile, "creatorId" | "updatedAt">>;

const PROFILE = ["creator-profile"];

export const useMyCreatorProfile = () =>
  useApi.query<{ profile: CreatorProfile | null }>(
    PROFILE,
    "/learning/catalog/me/creator-profile",
    {
      orgScoped: false,
    },
  );

export const useSaveCreatorProfile = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<CreatorProfileInput, CreatorProfile>(
    "/learning/catalog/me/creator-profile",
    {
      method: "PUT",
      invalidates: [PROFILE],
      toast: { success: t("profileSaved") },
    },
  );
};

// ── Audience ───────────────────────────────────────────────────────────────

export interface PersonRow {
  userId: string;
  displayName: string;
  since: string;
  followsBack: boolean;
  isCreator: boolean;
}

export interface PeoplePage {
  people: PersonRow[];
  total: number;
}

const FOLLOWERS = ["creator-followers"];
const FOLLOWING = ["creator-following"];
const BLOCKS = ["creator-blocks"];

export const useMyFollowers = (page: number) =>
  useApi.query<PeoplePage>([...FOLLOWERS, String(page)], "/learning/catalog/me/followers", {
    orgScoped: false,
    params: { page, pageSize: 20 },
  });

export const useMyFollowing = (page: number) =>
  useApi.query<PeoplePage>([...FOLLOWING, String(page)], "/learning/catalog/me/following", {
    orgScoped: false,
    params: { page, pageSize: 20 },
  });

export const useFollow = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ creatorId: string }, { following: boolean; followerCount: number }>(
    (v) => `/learning/catalog/creators/${v.creatorId}/follow`,
    { invalidates: [FOLLOWERS, FOLLOWING], toast: { success: t("following") } },
  );
};

export const useUnfollow = () =>
  useApi.mutation<{ creatorId: string }, { following: boolean; followerCount: number }>(
    (v) => `/learning/catalog/creators/${v.creatorId}/follow`,
    { method: "DELETE", invalidates: [FOLLOWERS, FOLLOWING] },
  );

export const useRemoveFollower = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ userId: string }, { removed: boolean }>(
    (v) => `/learning/catalog/me/followers/${v.userId}`,
    { method: "DELETE", invalidates: [FOLLOWERS], toast: { success: t("followerRemoved") } },
  );
};

export interface CourseFavoriteSummary {
  courseId: string;
  title: string;
  count: number;
  lastAt: string | null;
}

export const useCourseFavorites = () =>
  useApi.query<{ courses: CourseFavoriteSummary[] }>(
    ["creator-course-favorites"],
    "/learning/catalog/me/course-favorites",
    { orgScoped: false },
  );

// ── Moderation ─────────────────────────────────────────────────────────────

export type CommentAudience = "everyone" | "enrolled" | "off";

export interface CreatorModeration {
  creatorId: string;
  commentAudience: CommentAudience;
  allowReviews: boolean;
  holdFirstComments: boolean;
  blockedWords: string[];
  updatedAt: string;
}

const MODERATION = ["creator-moderation"];

export const useModeration = () =>
  useApi.query<CreatorModeration>(MODERATION, "/learning/catalog/me/moderation", {
    orgScoped: false,
  });

export const useSaveModeration = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    Partial<
      Pick<
        CreatorModeration,
        "commentAudience" | "allowReviews" | "holdFirstComments" | "blockedWords"
      >
    >,
    CreatorModeration
  >("/learning/catalog/me/moderation", {
    method: "PUT",
    invalidates: [MODERATION],
    toast: { success: t("moderationSaved") },
  });
};

export interface BlockedPerson {
  userId: string;
  displayName: string;
  reason: string | null;
  since: string;
}

export const useBlocks = () =>
  useApi.query<{ blocked: BlockedPerson[] }>(BLOCKS, "/learning/catalog/me/blocks", {
    orgScoped: false,
  });

export const useBlock = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ userId: string; reason?: string }, unknown>(
    "/learning/catalog/me/blocks",
    {
      invalidates: [BLOCKS, FOLLOWERS],
      toast: { success: t("learnerBlocked") },
    },
  );
};

export const useUnblock = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ userId: string }, { unblocked: boolean }>(
    (v) => `/learning/catalog/me/blocks/${v.userId}`,
    { method: "DELETE", invalidates: [BLOCKS], toast: { success: t("learnerUnblocked") } },
  );
};

// ── Economy defaults ───────────────────────────────────────────────────────

export interface CreatorEconomySettings {
  creatorId: string;
  defaultQuizReward: number;
  defaultExerciseReward: number;
  defaultMaxAwardsPerUser: number;
  defaultCurrency: string;
  acceptTokens: boolean;
  updatedAt: string;
}

const ECONOMY = ["creator-economy-settings"];

export const useEconomySettings = () =>
  useApi.query<CreatorEconomySettings>(ECONOMY, "/economy/creator/settings", { orgScoped: false });

export const useSaveEconomySettings = () => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    Partial<Omit<CreatorEconomySettings, "creatorId" | "updatedAt">>,
    CreatorEconomySettings
  >("/economy/creator/settings", {
    method: "PUT",
    invalidates: [ECONOMY],
    toast: { success: t("economySaved") },
  });
};
