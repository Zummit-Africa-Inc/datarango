"use client";

import { useApi } from "@datarango/api";

/**
 * An organisation's token wallet. It funds the org's competition token
 * prizes; until organisations can buy tokens, staff credit it here.
 */
export interface OrgWallet {
  orgId: string;
  balance: number;
}

const key = (orgId: string) => ["staff-org-wallet", orgId];

export const useOrgWallet = (orgId: string, enabled: boolean) =>
  useApi.query<OrgWallet>(key(orgId), `/staff/organizations/${orgId}/wallet`, {
    enabled: !!orgId && enabled,
  });

export const useCreditOrgWallet = (orgId: string) =>
  useApi.mutation<{ amount: number; memo: string }, OrgWallet>(
    `/staff/organizations/${orgId}/wallet/credits`,
    { invalidates: [key(orgId)], toast: { success: "Tokens credited" } },
  );
