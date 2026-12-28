"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";

/**
 * Wallet — balance, statement, redemptions, and what a quiz pays.
 *
 * Everything here is **`orgScoped: false`**, and that is a decision rather than
 * an omission: a wallet belongs to a person, not to an org context. The balance
 * does not change when somebody switches which org they are acting for, so
 * scoping the cache per org would split one truth across two keys and refetch
 * on every switch to arrive at the same number.
 *
 * Enums cross the wire as camelCase names, not ordinals.
 */

import type { StatementLine, TokenPack } from "@datarango/ui";
export type { TransactionKind, StatementLine, TokenPack } from "@datarango/ui";

export type RedemptionStatus = "reserved" | "committed" | "compensated";

export type RewardScope = "quiz" | "exercise" | "competition";

export interface Balance {
  balance: number;
  /** Null for somebody who has never earned — the page says "0", not "0 as of never". */
  updatedAt: string | null;
}

/**
 * One line of the statement. Only the caller's own side of a posting is ever
 * returned — the house side has no owner and no read policy admits it — so
 * `amount` is signed from the reader's point of view and `balanceAfter` is
 * their running balance.
 */
export interface Statement {
  balance: number;
  /** Of the balance, tokens that were bought, and tokens that were earned or given. */
  paid?: number;
  free?: number;
  entries: StatementLine[];
  total: number;
}

export interface Redemption {
  id: string;
  courseId: string;
  amount: number;
  status: RedemptionStatus;
  /** The code the course service returned when an unlock failed. */
  failureCode: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface RewardRule {
  id: string;
  scope: RewardScope;
  targetId: string;
  amount: number;
  maxAwardsPerUser: number;
  enabled: boolean;
  updatedAt: string;
}

export interface CoursePrice {
  id: string;
  courseId: string;
  tokenPrice: number;
  /** The cash price the token price was worked out from, when the creator set one. */
  currency: string | null;
  amountMinor: number | null;
  /** Which way learners may pay: cash, tokens or both. Older prices omit it (both). */
  paymentMode?: "both" | "cash" | "tokens";
  acceptsCash?: boolean;
  acceptsTokens?: boolean;
  enabled: boolean;
  updatedAt: string;
}

// ── Buying tokens ───────────────────────────────────────────────────────────

export interface TokenPurchase {
  id: string;
  packCode: string;
  tokens: number;
  currency: string;
  amountMinor: number;
  /** The VAT inside the amount, and its rate. Absent from a service that predates them. */
  vatMinor?: number;
  vatPercent?: number;
  status: "pending" | "paid" | "declined" | "refunded";
  failureMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  receiptNumber?: string;
}

export const useTokenPacks = () =>
  useApi.query<{ packs: TokenPack[] }>(["token-packs"], "/economy/billing/token-packs", {
    orgScoped: false,
    staleTime: 5 * 60_000,
  });

/** Opens Paystack for a pack. The tokens arrive once the payment is confirmed. */
export const useBuyTokens = () =>
  useApi.mutation<
    { packCode: string; currency: string },
    { purchase: TokenPurchase; checkoutUrl: string | null }
  >("/economy/billing/token-purchases");

/** Settles a pack purchase on the return page; the server asks Paystack. */
export const useConfirmTokenPurchase = () =>
  useApi.mutation<{ reference: string }, { purchase: TokenPurchase }>(
    "/economy/billing/token-purchases/confirm",
    {
      invalidates: [["wallet"], ["wallet-balance"], ["wallet-statement"], ["token-purchases"]],
      toast: { error: false },
    },
  );

// ── The learner's wallet ────────────────────────────────────────────────────

/**
 * The badge number. Separate from the statement because it is wanted on pages
 * that have no business fetching a ledger; the statement carries the balance
 * too, so the wallet page itself needs only one request.
 */
export const useWalletBalance = () =>
  useApi.query<Balance>(["wallet-balance"], "/economy/wallet", { orgScoped: false });

export const useWalletStatement = (options: { page?: number; pageSize?: number } = {}) =>
  useApi.query<Statement>(
    ["wallet-statement", String(options.page ?? 1)],
    "/economy/wallet/entries",
    {
      orgScoped: false,
      params: { page: options.page, pageSize: options.pageSize },
    },
  );

export const useRedemptions = () =>
  useApi.query<{ redemptions: Redemption[] }>(
    ["wallet-redemptions"],
    "/economy/wallet/redemptions",
    {
      orgScoped: false,
    },
  );

/**
 * Spends tokens on a course.
 *
 * **Never optimistic.** The API layer supports optimistic updates and this is
 * exactly the case that must not use one: the server reserves, calls the course
 * service, and either commits or gives the tokens back — so a balance shown
 * before the answer arrives is a number the platform has not agreed to yet.
 * Money and grading wait for the server.
 *
 * The enrolment queries are invalidated alongside the wallet ones because the
 * whole point of the redemption is that the course is now theirs; leaving the
 * course list stale would show them a locked course they just paid for.
 */
export const useRedeemCourse = () => {
  const t = useTranslations("toasts");
  return useApi.mutation<{ courseId: string }, { redemption: Redemption }>(
    (v) => `/economy/wallet/redemptions/${v.courseId}`,
    {
      invalidates: [
        ["wallet-balance"],
        ["wallet-statement"],
        ["wallet-redemptions"],
        ["learning-enrollments"],
        ["learning-course-tree"],
      ],
      toast: { success: t("unlocked") },
    },
  );
};

/** What a quiz pays, as anyone may see it. Null when it pays nothing. */
export const useRewardRule = (scope: RewardScope, targetId: string) =>
  useApi.query<{ rule: RewardRule | null }>(
    ["wallet-reward-rule", scope, targetId],
    `/economy/rewards/rules/${scope}/${targetId}`,
    { orgScoped: false, enabled: !!targetId },
  );

/** What a course costs in tokens. Null means it is not redeemable at all. */
export const useCoursePrice = (courseId: string) =>
  useApi.query<{ price: CoursePrice | null }>(
    ["wallet-course-price", courseId],
    `/economy/prices/${courseId}`,
    { orgScoped: false, enabled: !!courseId },
  );

// ── Gamification ────────────────────────────────────────────────────────────

export type BadgeCriterion =
  "xpTotal" | "streakDays" | "quizzesPassed" | "lessonsCompleted" | "coursesCompleted";

export interface Standing {
  xp: number;
  level: number;
  /** XP earned into the current level, and what the level spans — a progress bar
   *  fed the raw total fills once and never moves again. */
  xpIntoLevel: number;
  xpForLevel: number;
  /** Derived server-side from the last active day: zero once a run has lapsed. */
  currentStreak: number;
  longestStreak: number;
  lastActiveDay: string | null;
  quizzesPassed: number;
  lessonsCompleted: number;
  coursesCompleted: number;
}

export interface EarnableBadge {
  id: string;
  slug: string;
  name: string;
  description: string;
  criterion: BadgeCriterion;
  threshold: number;
  /** Null when not yet earned — unearned badges are listed on purpose. */
  earnedAt: string | null;
}

export interface RankedPlayer {
  rank: number;
  userId: string;
  displayName: string;
  xp: number;
  level: number;
  currentStreak: number;
  /** Marked server-side so the client never has to compare ids it would
   *  otherwise need to be told. */
  isYou: boolean;
}

export const useStanding = () =>
  useApi.query<Standing>(["progress-standing"], "/economy/progress", { orgScoped: false });

export const useBadges = () =>
  useApi.query<{ badges: EarnableBadge[]; earned: number }>(
    ["progress-badges"],
    "/economy/progress/badges",
    { orgScoped: false },
  );

/** One UTC day of activity, counted from the learner's XP awards. */
export interface DailyActivity {
  /** `yyyy-MM-dd`, UTC. */
  day: string;
  xp: number;
  lessons: number;
  quizzes: number;
  courses: number;
}

/** The last seven UTC days, oldest first, zero-filled; `days` lists only the active ones. */
export const useWeeklyActivity = () =>
  useApi.query<{ days: string[]; daily?: DailyActivity[] }>(
    ["progress-activity"],
    "/economy/progress/activity",
    { orgScoped: false },
  );

export const useLeaderboard = (take = 20) =>
  useApi.query<{ players: RankedPlayer[] }>(
    ["progress-leaderboard", String(take)],
    "/economy/progress/leaderboard",
    { orgScoped: false, params: { take } },
  );

/**
 * Which counter a badge is measured against, for rendering "7 / 10" under an
 * unearned one. Mirrors the server's BadgeCriterion → profile counter mapping;
 * if a criterion is added there, this map must say the same thing about it.
 */
export const badgeProgress = (badge: EarnableBadge, standing: Standing | undefined): number => {
  if (!standing) return 0;
  switch (badge.criterion) {
    case "xpTotal":
      return standing.xp;
    // The LONGEST streak, matching the server — a badge you could lose by
    // taking a week off would punish rest.
    case "streakDays":
      return standing.longestStreak;
    case "quizzesPassed":
      return standing.quizzesPassed;
    case "lessonsCompleted":
      return standing.lessonsCompleted;
    case "coursesCompleted":
      return standing.coursesCompleted;
  }
};

// ── The creator's configuration (studio) ────────────────────────────────────

export const useMyRewardRules = () =>
  useApi.query<{ rules: RewardRule[] }>(["wallet-reward-rules"], "/economy/rewards/rules", {
    orgScoped: false,
  });

export const useMyCoursePrices = () =>
  useApi.query<{ prices: CoursePrice[] }>(["wallet-course-prices"], "/economy/prices", {
    orgScoped: false,
  });

export const useUpsertRewardRule = () => {
  const t = useTranslations("toasts");
  return useApi.mutation<
    {
      scope: RewardScope;
      targetId: string;
      amount: number;
      maxAwardsPerUser?: number;
      enabled?: boolean;
    },
    { rule: RewardRule }
  >((v) => `/economy/rewards/rules/${v.scope}/${v.targetId}`, {
    method: "PUT",
    invalidates: [["wallet-reward-rules"], ["wallet-reward-rule"]],
    toast: { success: t("rewardSaved") },
  });
};

export const useUpsertCoursePrice = () => {
  const t = useTranslations("toasts");
  return useApi.mutation<
    { courseId: string; tokenPrice: number; enabled?: boolean },
    { price: CoursePrice }
  >((v) => `/economy/prices/${v.courseId}`, {
    method: "PUT",
    invalidates: [["wallet-course-prices"], ["wallet-course-price"]],
    toast: { success: t("priceSaved") },
  });
};
