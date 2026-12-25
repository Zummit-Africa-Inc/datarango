"use client";

import { useApi } from "@datarango/api";

import type { TokenMetrics } from "@/hooks/metrics";

/**
 * Token reward rules across every creator. Creators set what passing their
 * quiz pays; staff with rewards:rules:manage can change a rule, switch it off,
 * or hold it (stops payouts until staff lift it; the creator can't). Every
 * staff change needs a reason and is kept.
 */

export type RewardScope = "quiz" | "exercise" | "competition";
export type RewardState = "paying" | "disabled" | "held";

export const REWARD_SCOPE_LABEL: Record<RewardScope, string> = {
  quiz: "Quiz",
  exercise: "Exercise",
  competition: "Competition",
};

export interface StaffRewardRule {
  id: string;
  ownerId: string;
  scope: RewardScope;
  targetId: string;
  amount: number;
  maxAwardsPerUser: number;
  enabled: boolean;
  held: boolean;
  heldAt: string | null;
  heldReason: string | null;
  createdAt: string;
  updatedAt: string;
  grants: number;
  tokensPaid: number;
  people: number;
  lastPaidAt: string | null;
}

export interface RewardRuleChange {
  id: string;
  ruleId: string;
  actorId: string;
  summary: string;
  reason: string;
  at: string;
}

export interface StaffRewardRulePage {
  items: StaffRewardRule[];
  total: number;
  page: number;
  pageSize: number;
  totals: TokenMetrics;
  history: RewardRuleChange[];
}

const RULES = ["staff-reward-rules"];

export const useStaffRewardRules = (filters: {
  scope?: RewardScope | "";
  state?: RewardState | "";
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<StaffRewardRulePage>(
    [...RULES, filters.scope ?? "", filters.state ?? "", String(filters.page ?? 1)],
    "/staff/rewards/rules",
    {
      orgScoped: false,
      params: {
        scope: filters.scope || undefined,
        state: filters.state || undefined,
        page: filters.page,
        pageSize: filters.pageSize ?? 25,
      },
    },
  );

export const useUpdateRewardRule = () =>
  useApi.mutation<
    {
      ruleId: string;
      amount: number;
      maxAwardsPerUser: number;
      enabled: boolean;
      held: boolean;
      reason: string;
    },
    unknown
  >((v) => `/staff/rewards/rules/${v.ruleId}`, {
    method: "PUT",
    invalidates: [RULES, ["staff-metrics"]],
    toast: { success: "Reward rule updated" },
  });

/** Which state a rule is in, for its badge. */
export const ruleState = (r: Pick<StaffRewardRule, "enabled" | "held">): RewardState =>
  r.held ? "held" : r.enabled ? "paying" : "disabled";

// ── Wallet abuse: flags and clawbacks ───────────────────────────────────────

export type FlagStatus = "open" | "dismissed" | "clawedBack";
export type FlagFilter = "open" | "dismissed" | "clawedback" | "all";

export interface WalletFlag {
  id: string;
  userId: string;
  kind: "velocity" | "burst";
  detail: string;
  status: FlagStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolution: string | null;
}

export interface WalletClawback {
  id: string;
  userId: string;
  requested: number;
  taken: number;
  shortfall: number;
  reason: string;
  staffId: string;
  flagId: string | null;
  createdAt: string;
}

export interface StaffUserWallet {
  userId: string;
  balance: number;
  entries: {
    id: string;
    kind: string;
    amount: number;
    balanceAfter: number;
    reference: string;
    memo: string;
    createdAt: string;
  }[];
  totalEntries: number;
  flags: WalletFlag[];
  clawbacks: WalletClawback[];
}

const FLAGS = ["staff-wallet-flags"];
const USER_WALLET = ["staff-user-wallet"];

export const FLAG_KIND_LABEL: Record<WalletFlag["kind"], string> = {
  velocity: "Velocity limit",
  burst: "Burst",
};

export const useWalletFlags = (status: FlagFilter, page: number, pageSize = 25) =>
  useApi.query<{ items: WalletFlag[]; total: number }>(
    [...FLAGS, status, String(page)],
    "/staff/rewards/flags",
    { orgScoped: false, params: { status, page, pageSize }, keepPrevious: true },
  );

export const useStaffUserWallet = (userId: string | null) =>
  useApi.query<StaffUserWallet>(
    [...USER_WALLET, userId ?? ""],
    `/staff/rewards/users/${userId}/wallet`,
    {
      orgScoped: false,
      enabled: !!userId,
    },
  );

export const useDismissFlag = () =>
  useApi.mutation<{ flagId: string; note: string }, { flag: WalletFlag }>(
    (v) => `/staff/rewards/flags/${v.flagId}/dismiss`,
    { invalidates: [FLAGS, USER_WALLET], toast: { success: "Flag dismissed" } },
  );

export const useClawback = () =>
  useApi.mutation<
    { userId: string; amount: number; reason: string; flagId?: string },
    { id: string; requested: number; taken: number; shortfall: number; balanceAfter: number }
  >((v) => `/staff/rewards/users/${v.userId}/clawbacks`, {
    invalidates: [FLAGS, USER_WALLET],
    toast: { success: "Tokens taken back" },
  });

// ── A creator's share of token sales ────────────────────────────────────────

export interface CreatorShareChange {
  id: string;
  creatorId: string;
  /** Null: put back on the platform default. */
  sharePercent: number | null;
  reason: string;
  actorId: string;
  at: string;
}

/**
 * What a creator is paid for the bought tokens spent on their courses. Free
 * tokens never earn. A share applies to sales made after it is set.
 */
export interface CreatorShare {
  creatorId: string;
  sharePercent: number;
  /** True when the creator has no share of their own. */
  isDefault: boolean;
  defaultPercent: number;
  /** The highest share that pays out no more than a token sells for. */
  maxPercent: number;
  currency: string;
  /** What one bought token is worth, in minor units, before the share. */
  minorPerToken: number;
  payoutMinorPerToken: number;
  history: CreatorShareChange[];
}

const SHARE = ["staff-creator-share"];

export const useCreatorShare = (creatorId: string | null) =>
  useApi.query<CreatorShare>([...SHARE, creatorId ?? ""], `/staff/creators/${creatorId}/share`, {
    orgScoped: false,
    enabled: !!creatorId,
  });

/** Needs rewards:rules:manage. `sharePercent` null restores the platform default. */
export const useSetCreatorShare = () =>
  useApi.mutation<{ creatorId: string; sharePercent: number | null; reason: string }, CreatorShare>(
    (v) => `/staff/creators/${v.creatorId}/share`,
    {
      method: "PUT",
      invalidates: [SHARE],
      toast: { success: "Creator share updated" },
    },
  );
