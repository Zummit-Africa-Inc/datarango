"use client";

import { useApi } from "@datarango/api";

/**
 * An organization buying a catalogue course outright, so it can assign it
 * without a subscription. The price is the creator's (cash, or the same
 * course in tokens for people); the org pays cash.
 */

export interface CatalogueCoursePrice {
  courseId: string;
  tokenPrice: number;
  currency: string | null;
  amountMinor: number | null;
  /** Which way learners may pay: cash, tokens or both. Older prices omit it (both). */
  paymentMode?: "both" | "cash" | "tokens";
  acceptsCash?: boolean;
  acceptsTokens?: boolean;
  enabled: boolean;
}

export interface CoursePurchase {
  id: string;
  courseId: string;
  buyerOrgId: string | null;
  currency: string;
  amountMinor: number;
  status: "pending" | "paid" | "granted" | "declined" | "refunded";
  failureMessage: string | null;
  createdAt: string;
}

const PURCHASES = ["org-course-purchases"];

export const useCatalogueCoursePrice = (courseId: string | null) =>
  useApi.query<{ price: CatalogueCoursePrice | null }>(
    ["catalogue-course-price", courseId ?? ""],
    `/economy/prices/${courseId}`,
    { orgScoped: false, enabled: !!courseId },
  );

/** This org's course purchases (needs org.billing.view). */
export const useOrgCoursePurchases = (enabled: boolean) =>
  useApi.query<{ purchases: CoursePurchase[] }>(PURCHASES, "/economy/billing/course-purchases", {
    enabled,
  });

export interface PurchaseResult {
  purchase: CoursePurchase;
  /** Set when the payment happens on Paystack's page; send the admin there. */
  checkoutUrl?: string | null;
}

/** Buys for the org in context; the server checks org.billing.manage. */
export const useBuyCourseForOrg = () =>
  useApi.mutation<{ courseId: string; forOrganization: true }, PurchaseResult>(
    "/economy/billing/course-purchases",
    { invalidates: [PURCHASES] },
  );

/** Settles a purchase when Paystack sends the admin back to `/checkout/paystack`. */
export const useConfirmOrgCoursePurchase = () =>
  useApi.mutation<{ reference: string }, PurchaseResult>(
    "/economy/billing/course-purchases/confirm",
    { invalidates: [PURCHASES], toast: { error: false } },
  );
