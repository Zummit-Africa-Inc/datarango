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
  enabled: boolean;
}

export interface CoursePurchase {
  id: string;
  courseId: string;
  buyerOrgId: string | null;
  currency: string;
  amountMinor: number;
  status: "pending" | "paid" | "granted" | "declined";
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

/** Buys for the org in context; the server checks org.billing.manage. */
export const useBuyCourseForOrg = () =>
  useApi.mutation<{ courseId: string; forOrganization: true }, { purchase: CoursePurchase }>(
    "/economy/billing/course-purchases",
    {
      invalidates: [PURCHASES],
      toast: { success: "Course bought. You can assign it to members now." },
    },
  );
