"use client";

import { useApi } from "@datarango/api";

export interface Allowance {
  daily: number | null;
  monthly: number | null;
}

export type LimitKey =
  | "limited_daily_tokens"
  | "limited_monthly_tokens"
  | "metered_daily_tokens"
  | "metered_monthly_tokens";

/** An organization's AI as staff see it: allowances in force, overrides, minors/DPA. */
export interface OrgAi {
  orgId: string;
  meteredOptIn: boolean;
  preferredProvider: string | null;
  hasByok: boolean;
  hasMinors: boolean;
  dpaSignedAt: string | null;
  dpaReference: string | null;
  /** null = the deployment default applies. */
  overrides: Record<LimitKey, number | null>;
  limited: Allowance;
  metered: Allowance;
  defaultLimited: Allowance;
  defaultMetered: Allowance;
  tokensToday: number;
  tokensThisMonth: number;
}

export interface LimitsInput {
  limitedDailyTokens: number | null;
  limitedMonthlyTokens: number | null;
  meteredDailyTokens: number | null;
  meteredMonthlyTokens: number | null;
  reason: string;
}

export interface MinorsInput {
  hasMinors: boolean;
  dpaSignedAt: string | null;
  dpaReference: string | null;
  reason: string;
}

export interface SpendRow {
  day: string;
  purpose: string;
  model: string;
  tokens: number;
  inputs: number;
}

const key = (orgId: string) => ["staff-org-ai", orgId];

export const useOrgAi = (orgId: string, enabled: boolean) =>
  useApi.query<{ org: OrgAi }>(key(orgId), `/staff/organizations/${orgId}/ai`, {
    enabled: !!orgId && enabled,
  });

export const useSetOrgAiLimits = (orgId: string) =>
  useApi.mutation<LimitsInput, { org: OrgAi }>(`/staff/organizations/${orgId}/ai/limits`, {
    method: "PUT",
    invalidates: [key(orgId)],
    toast: { success: "AI allowances saved" },
  });

export const useSetOrgAiMinors = (orgId: string) =>
  useApi.mutation<MinorsInput, { org: OrgAi }>(`/staff/organizations/${orgId}/ai/minors`, {
    method: "PUT",
    invalidates: [key(orgId)],
    toast: { success: "Minors setting saved" },
  });

export const usePlatformAiSpend = (days: number, enabled: boolean) =>
  useApi.query<{ days: number; rows: SpendRow[] }>(
    ["staff-ai-spend", days],
    `/staff/ai/spend?days=${days}`,
    { enabled },
  );
