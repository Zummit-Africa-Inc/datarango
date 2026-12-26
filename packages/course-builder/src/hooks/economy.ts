"use client";

import { useTranslations } from "next-intl";

import { useApi } from "@datarango/api";

/**
 * The creator's half of the token economy: what a quiz pays, and what a course
 * costs to unlock.
 *
 * **`orgScoped: false` throughout.** A reward rule belongs to the creator who
 * set it, not to an org context — arena scopes competitions to their creator
 * for the same reason. Scoping these per org would split one truth across two
 * cache keys and refetch on every switch to arrive at the same row.
 *
 * The server owns every rule about these values (ceilings, ownership, whether a
 * target already belongs to somebody else); nothing here re-implements them, it
 * only avoids sending obviously-invalid input.
 */

export type RewardScope = "quiz" | "exercise" | "competition";

export interface RewardRule {
  id: string;
  scope: RewardScope;
  targetId: string;
  amount: number;
  /** How many times one person can be paid by this rule. 1 by default — a quiz
   *  that can be retaken is a quiz that can be farmed. */
  maxAwardsPerUser: number;
  enabled: boolean;
  updatedAt: string;
}

export interface CoursePrice {
  id: string;
  courseId: string;
  tokenPrice: number;
  /** Set when the creator priced in cash; the token price is derived from it. */
  currency: string | null;
  amountMinor: number | null;
  /** Which way learners may pay: cash, tokens or both. Older prices omit it (both). */
  paymentMode?: "both" | "cash" | "tokens";
  acceptsCash?: boolean;
  acceptsTokens?: boolean;
  enabled: boolean;
  updatedAt: string;
}

/** Minor units of each currency that one token is worth (NGN 500 = ₦5). */
export const useTokenRates = () =>
  useApi.query<{ rates: Record<string, number> }>(["token-rates"], "/economy/prices/rates", {
    orgScoped: false,
    staleTime: 60 * 60 * 1000,
  });

/** Tokens for a cash price, rounded up like the server does. */
export const tokensFor = (
  amountMinor: number,
  currency: string,
  rates?: Record<string, number>,
) => {
  const rate = rates?.[currency.toUpperCase()];
  return rate && rate > 0 ? Math.ceil(amountMinor / rate) : null;
};

/**
 * What this quiz pays. `rule: null` means it pays nothing, which is a real
 * answer rather than a 404 — most quizzes have no reward and the editor should
 * render an empty form, not an error.
 */
export const useRewardRule = (scope: RewardScope, targetId: string) =>
  useApi.query<{ rule: RewardRule | null }>(
    ["reward-rule", scope, targetId],
    `/economy/rewards/rules/${scope}/${targetId}`,
    { orgScoped: false, enabled: !!targetId },
  );

export const useMyRewardRules = () =>
  useApi.query<{ rules: RewardRule[] }>(["reward-rules"], "/economy/rewards/rules", {
    orgScoped: false,
  });

export const useUpsertRewardRule = (scope: RewardScope, targetId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    { amount: number; maxAwardsPerUser: number; enabled: boolean },
    { rule: RewardRule }
  >(`/economy/rewards/rules/${scope}/${targetId}`, {
    method: "PUT",
    invalidates: [["reward-rule", scope, targetId], ["reward-rules"]],
    toast: { success: t("rewardSaved") },
  });
};

export const useDeleteRewardRule = (scope: RewardScope, targetId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<{ ruleId: string }, { deleted: boolean }>(
    (v) => `/economy/rewards/rules/${v.ruleId}`,
    {
      method: "DELETE",
      invalidates: [["reward-rule", scope, targetId], ["reward-rules"]],
      // Says what removal actually does, because the obvious assumption is
      // wrong: the server keeps every grant it already made.
      toast: { success: t("rewardRemoved") },
    },
  );
};

export const useCoursePrice = (courseId: string) =>
  useApi.query<{ price: CoursePrice | null }>(
    ["course-price", courseId],
    `/economy/prices/${courseId}`,
    { orgScoped: false, enabled: !!courseId },
  );

export const useUpsertCoursePrice = (courseId: string) => {
  const t = useTranslations("courseBuilder.toasts");
  return useApi.mutation<
    {
      tokenPrice?: number;
      currency?: string;
      amountMinor?: number;
      paymentMode?: "both" | "cash" | "tokens";
      enabled: boolean;
    },
    { price: CoursePrice }
  >(`/economy/prices/${courseId}`, {
    method: "PUT",
    invalidates: [["course-price", courseId], ["catalog-courses"]],
    toast: { success: t("priceSaved") },
  });
};

// ── The creator's wallet ────────────────────────────────────────────────────

export interface WalletStatementData {
  balance: number;
  entries: import("@datarango/ui").StatementLine[];
  total: number;
}

/** The creator's balance and statement (their personal wallet, same as in the learner app). */
export const useWalletStatement = () =>
  useApi.query<WalletStatementData>(["wallet-statement"], "/economy/wallet/entries", {
    params: { pageSize: 100 },
  });

export const useTokenPacks = () =>
  useApi.query<{ packs: import("@datarango/ui").TokenPack[] }>(
    ["token-packs"],
    "/economy/billing/token-packs",
    { staleTime: 5 * 60_000 },
  );

/** Opens Paystack for a pack; Paystack sends the creator back to the studio. */
export const useBuyTokens = () =>
  useApi.mutation<
    { packCode: string; currency: string; returnTo: "studio" },
    { purchase: { id: string; tokens: number }; checkoutUrl: string | null }
  >("/economy/billing/token-purchases");

export interface StudioTokenPurchase {
  id: string;
  tokens: number;
  status: "pending" | "paid" | "declined" | "refunded";
  failureMessage: string | null;
}

export const useConfirmTokenPurchase = () =>
  useApi.mutation<{ reference: string }, { purchase: StudioTokenPurchase }>(
    "/economy/billing/token-purchases/confirm",
    { invalidates: [["wallet-statement"], ["wallet-balance"]], toast: { error: false } },
  );
