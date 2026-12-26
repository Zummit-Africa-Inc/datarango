"use client";

import { useApi } from "@datarango/api";
import type { StatementLine, TokenPack } from "@datarango/ui";

/**
 * The organization's token wallet: what funds its competitions' token
 * prizes. Bought with the org's own money (org.billing.manage), read with
 * org.billing.view or org.competitions.manage.
 */
export interface OrgStatement {
  balance: number;
  entries: StatementLine[];
  total: number;
}

export interface OrgTokenPurchase {
  id: string;
  packCode: string;
  tokens: number;
  currency: string;
  amountMinor: number;
  status: "pending" | "paid" | "declined" | "refunded";
  failureMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

const WALLET = ["org-wallet"];

export const useOrgStatement = () =>
  useApi.query<OrgStatement>([...WALLET, "entries"], "/economy/wallet/org/entries?pageSize=100");

export const useOrgTokenPurchases = (enabled: boolean) =>
  useApi.query<{ purchases: OrgTokenPurchase[] }>(
    [...WALLET, "purchases"],
    "/economy/billing/token-purchases?forOrg=true",
    { enabled },
  );

export const useTokenPacks = () =>
  useApi.query<{ packs: TokenPack[] }>(["token-packs"], "/economy/billing/token-packs", {
    staleTime: 5 * 60_000,
  });

/** Opens Paystack for a pack paid by the organization; tokens go to its wallet once confirmed. */
export const useBuyOrgTokens = () =>
  useApi.mutation<
    { packCode: string; currency: string; forOrg: true },
    { purchase: OrgTokenPurchase; checkoutUrl: string | null }
  >("/economy/billing/token-purchases");

/** Settles a pack purchase on the return page; the server asks Paystack. */
export const useConfirmOrgTokenPurchase = () =>
  useApi.mutation<{ reference: string }, { purchase: OrgTokenPurchase }>(
    "/economy/billing/token-purchases/confirm",
    { invalidates: [WALLET], toast: { error: false } },
  );

/** Gives tokens from the org wallet to one member (org.rewards.manage + org.members.view). */
export const useGiveOrgTokens = () =>
  useApi.mutation<
    { userId: string; amount: number; reason: string },
    { transactionId: string; amount: number; orgBalance: number; replayed: boolean }
  >("/economy/wallet/org/gifts", { invalidates: [WALLET] });
