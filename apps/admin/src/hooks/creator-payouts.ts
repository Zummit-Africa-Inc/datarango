"use client";

import { useApi } from "@datarango/api";

export type CreatorPayoutStatus =
  "requested" | "sending" | "paid" | "rejected" | "cancelled" | "failed";

/** A creator's withdrawal, with the bank details it was asked for with. */
export interface CreatorPayout {
  id: string;
  creatorId: string;
  currency: string;
  amountMinor: number;
  status: CreatorPayoutStatus;
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCode: string | null;
  bankCountry: string;
  swiftCode: string | null;
  /** When the creator last changed these bank details. */
  accountUpdatedAt: string;
  method: "manual" | "paystack" | null;
  reference: string | null;
  note: string | null;
  requestedAt: string;
  sentAt: string | null;
  completedAt: string | null;
  /** Refunded to buyers since the request. It comes off the creator's next withdrawal. */
  refundedSinceMinor: number;
  /** It can be sent through Paystack from here. */
  canSend: boolean;
}

const KEY = ["creator-payouts"];
const REFRESH = [KEY, ["staff-attention", "creator-payouts"]];

export const PAGE_SIZE = 100;

export const useCreatorPayouts = (status: "open" | "closed", enabled: boolean) =>
  useApi.query<{ items: CreatorPayout[]; total: number; transfersEnabled: boolean }>(
    [...KEY, status],
    "/staff/creator-payouts",
    { orgScoped: false, enabled, params: { status, page: 1, pageSize: PAGE_SIZE } },
  );

type Done = { payout: { id: string; status: CreatorPayoutStatus; note: string | null } };

export const useMarkCreatorPaid = () =>
  useApi.mutation<{ payoutId: string; reference: string }, Done>(
    (v) => `/staff/creator-payouts/${v.payoutId}/paid`,
    { invalidates: REFRESH, toast: { success: "Payment recorded" } },
  );

export const useRejectCreatorPayout = () =>
  useApi.mutation<{ payoutId: string; reason: string }, Done>(
    (v) => `/staff/creator-payouts/${v.payoutId}/reject`,
    { invalidates: REFRESH, toast: { success: "Withdrawal declined" } },
  );

/** Sends through Paystack. The answer may still be "sending": check it again later. */
export const useSendCreatorPayout = () =>
  useApi.mutation<{ payoutId: string }, Done>((v) => `/staff/creator-payouts/${v.payoutId}/send`, {
    invalidates: REFRESH,
  });

export const useCheckCreatorPayout = () =>
  useApi.mutation<{ payoutId: string }, Done>((v) => `/staff/creator-payouts/${v.payoutId}/check`, {
    invalidates: REFRESH,
  });
