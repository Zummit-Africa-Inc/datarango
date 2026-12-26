"use client";

import { useApi } from "@datarango/api";

/**
 * One person's own plan and purchases (`/staff/users/{id}/billing`), answered
 * by economy. Reading needs billing:people:view; restoring and ending a plan
 * need :manage, and refunding needs :refund.
 */

export interface PersonSubscription {
  id: string;
  planName: string;
  currency: string;
  unitAmountMinor: number;
  interval: "monthly" | "yearly";
  /** "override" when staff set a price for them. */
  priceSource?: string;
  /** "incomplete" is a checkout nobody paid: it gives no access. */
  status: "incomplete" | "active" | "pastDue" | "suspended" | "cancelled";
  currentPeriodStart?: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export interface PersonInvoice {
  id: string;
  number: number;
  status: "open" | "paid" | "uncollectible" | "void" | "noCharge" | "refunded";
  currency: string;
  totalMinor: number;
  issuedAt: string;
  periodStart?: string;
  periodEnd?: string;
  dueOn?: string;
  paidAt?: string | null;
}

export interface PersonCoursePurchase {
  id: string;
  courseId: string;
  currency: string;
  amountMinor: number;
  status: "pending" | "paid" | "granted" | "declined" | "refunded";
  createdAt: string;
  completedAt?: string | null;
  receiptNumber?: string;
  failureMessage?: string | null;
}

export interface PersonTokenPurchase {
  id: string;
  tokens: number;
  currency: string;
  amountMinor: number;
  status: "pending" | "paid" | "declined" | "refunded";
  createdAt: string;
  completedAt?: string | null;
  failureMessage?: string | null;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString();

export type PurchaseKind = "course" | "tokens" | "plan";

/** Part of one payment that went back through the payment provider. */
export interface PartialRefund {
  /** The invoice, course purchase or token purchase. */
  id: string;
  kind: PurchaseKind;
  amountMinor: number;
  currency: string;
  createdAt: string;
}

export interface PersonBilling {
  subscription: PersonSubscription | null;
  invoices: PersonInvoice[];
  courses: PersonCoursePurchase[];
  tokens: PersonTokenPurchase[];
  /** Missing from a service built before partial refunds were recorded. */
  partialRefunds?: PartialRefund[];
  history: { action: string; kind: string; reason: string; actorId: string; at: string }[];
}

export interface Purchase {
  /** The invoice, course purchase or token purchase; unique with `kind`. */
  id: string;
  kind: PurchaseKind;
  name: string;
  courseId?: string;
  currency: string;
  amountMinor: number;
  status: string;
  at: string;
  paidAt?: string | null;
  /** The receipt number, or the period an invoice covers. */
  detail?: string | null;
  /** Why the payment was refused, from the provider. */
  failure?: string | null;
  /** What has gone back so far, when it isn't all of it. */
  returnedMinor?: number;
  canRestore: boolean;
  canRefund: boolean;
}

/** Everything the person bought or was billed for, newest first. */
export const purchasesOf = (billing: PersonBilling): Purchase[] =>
  [
    ...billing.invoices
      .filter((i) => i.status !== "noCharge")
      .map((i) => ({
        id: i.id,
        kind: "plan" as const,
        name: `Plan invoice ${i.number}`,
        currency: i.currency,
        amountMinor: i.totalMinor,
        status: i.status,
        at: i.issuedAt,
        paidAt: i.paidAt,
        detail:
          i.periodStart && i.periodEnd
            ? `${shortDate(i.periodStart)} to ${shortDate(i.periodEnd)}`
            : null,
        // A plan is restored as a whole, from its own card.
        canRestore: false,
        canRefund: i.status === "paid",
      })),
    ...billing.courses.map((c) => ({
      id: c.id,
      kind: "course" as const,
      name: "Course",
      courseId: c.courseId,
      currency: c.currency,
      amountMinor: c.amountMinor,
      status: c.status === "granted" ? "paid" : c.status,
      at: c.createdAt,
      paidAt: c.completedAt,
      detail: c.receiptNumber,
      failure: c.failureMessage,
      canRestore: c.status !== "refunded",
      canRefund: c.status === "paid" || c.status === "granted",
    })),
    ...billing.tokens.map((p) => ({
      id: p.id,
      kind: "tokens" as const,
      name: `${p.tokens.toLocaleString()} tokens`,
      currency: p.currency,
      amountMinor: p.amountMinor,
      status: p.status,
      at: p.createdAt,
      paidAt: p.completedAt,
      failure: p.failureMessage,
      canRestore: p.status !== "refunded",
      canRefund: p.status === "paid",
    })),
  ]
    .map((purchase) => ({ ...purchase, returnedMinor: returnedOf(purchase, billing) }))
    .sort((a, b) => b.at.localeCompare(a.at));

const returnedOf = (purchase: Purchase, { partialRefunds = [] }: PersonBilling) =>
  purchase.canRefund
    ? partialRefunds
        .filter((r) => r.kind === purchase.kind && r.id === purchase.id)
        .reduce((sum, r) => sum + r.amountMinor, 0)
    : 0;

const PERSON_BILLING = ["staff-person-billing"];
/** A refund takes tokens back, so the wallet on the same page moves too. */
const AFFECTED = [PERSON_BILLING, ["staff-user-wallet"], ["staff-learners"]];

export const usePersonBilling = (userId: string, enabled: boolean) =>
  useApi.query<PersonBilling>([...PERSON_BILLING, userId], `/staff/users/${userId}/billing`, {
    orgScoped: false,
    enabled,
  });

export const useRestorePurchase = () =>
  useApi.mutation<
    { userId: string; kind: PurchaseKind; id?: string; reason: string },
    PersonBilling
  >((v) => `/staff/users/${v.userId}/billing/restore`, {
    invalidates: AFFECTED,
    toast: { success: "Purchase restored" },
  });

export const useRefundPurchase = () =>
  useApi.mutation<
    { userId: string; kind: PurchaseKind; id: string; reason: string },
    PersonBilling
  >((v) => `/staff/users/${v.userId}/billing/refund`, {
    invalidates: AFFECTED,
    toast: { success: "Payment refunded" },
  });

export const useEndPersonPlan = () =>
  useApi.mutation<{ userId: string; now: boolean; reason: string }, PersonBilling>(
    (v) => `/staff/users/${v.userId}/billing/end-plan`,
    { invalidates: AFFECTED, toast: { success: "Plan updated" } },
  );
