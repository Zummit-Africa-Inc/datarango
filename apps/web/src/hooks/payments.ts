"use client";

import { useApi } from "@datarango/api";
import { formatInvoiceNumber } from "@datarango/ui";

import type { BillingDetails, CoursePurchase } from "./creators";
import type { TokenPurchase } from "./economy";
import type { PersonalInvoice } from "./plan";

/** The business that sold it, as a VAT receipt must say. What isn't set is null. */
export interface Seller {
  name: string;
  taxId?: string | null;
  registrationNumber?: string | null;
  address?: string | null;
}

export type PaymentStatus = "pending" | "paid" | "declined" | "refunded";

interface PaymentBase {
  id: string;
  currency: string;
  amountMinor: number;
  /** The VAT inside the amount. Zero when none was due. */
  vatMinor: number;
  vatPercent: number;
  status: PaymentStatus;
  /** When it was paid, or else when it was started. */
  at: string;
  receiptNumber: string;
}

/** One thing a person paid for, or tried to. */
export type Payment = PaymentBase &
  (
    | { kind: "course"; courseId: string; billing: BillingDetails | null }
    | { kind: "tokens"; tokens: number }
    | { kind: "plan"; periodStart: string; periodEnd: string }
  );

const INVOICE_STATUS: Record<PersonalInvoice["status"], PaymentStatus | null> = {
  paid: "paid",
  refunded: "refunded",
  open: "pending",
  uncollectible: "declined",
  // Replaced, or nothing to pay: not a payment.
  void: null,
  noCharge: null,
};

export const toPayments = (
  courses: CoursePurchase[],
  tokens: TokenPurchase[],
  invoices: PersonalInvoice[],
): Payment[] => {
  const rows: Payment[] = [];
  for (const p of courses) {
    // An organization's purchase is in its console.
    if (p.buyerOrgId) continue;
    rows.push({
      kind: "course",
      id: p.id,
      courseId: p.courseId,
      billing: p.billing ?? null,
      currency: p.currency,
      amountMinor: p.amountMinor,
      vatMinor: p.vatMinor ?? 0,
      vatPercent: p.vatPercent ?? 0,
      status: p.status === "granted" ? "paid" : p.status,
      at: p.completedAt ?? p.createdAt,
      receiptNumber: p.receiptNumber ?? p.id.slice(0, 8),
    });
  }
  for (const p of tokens) {
    rows.push({
      kind: "tokens",
      id: p.id,
      tokens: p.tokens,
      currency: p.currency,
      amountMinor: p.amountMinor,
      vatMinor: p.vatMinor ?? 0,
      vatPercent: p.vatPercent ?? 0,
      status: p.status,
      at: p.completedAt ?? p.createdAt,
      receiptNumber: p.receiptNumber ?? p.id.slice(0, 8),
    });
  }
  for (const i of invoices) {
    const status = INVOICE_STATUS[i.status];
    if (!status || i.totalMinor <= 0) continue;
    rows.push({
      kind: "plan",
      id: i.id,
      periodStart: i.periodStart,
      periodEnd: i.periodEnd,
      currency: i.currency,
      amountMinor: i.totalMinor,
      vatMinor: i.vatMinor ?? 0,
      vatPercent: i.vatPercent ?? 0,
      status,
      at: i.paidAt ?? i.issuedAt,
      receiptNumber: formatInvoiceNumber(i.number),
    });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at));
};

/** Every payment of the person's own, newest first: courses, tokens and their plan. */
export const usePayments = () => {
  const courses = useApi.query<{ purchases: CoursePurchase[]; seller?: Seller }>(
    ["course-purchases"],
    "/economy/billing/course-purchases",
    { orgScoped: false },
  );
  const tokens = useApi.query<{ purchases: TokenPurchase[] }>(
    ["token-purchases"],
    "/economy/billing/token-purchases",
    { orgScoped: false },
  );
  const invoices = useApi.query<{ invoices: PersonalInvoice[] }>(
    ["personal-plan", "invoices"],
    "/economy/billing/invoices",
    { personal: true },
  );
  const all = [courses, tokens, invoices];

  return {
    payments: toPayments(
      courses.data?.purchases ?? [],
      tokens.data?.purchases ?? [],
      invoices.data?.invoices ?? [],
    ),
    seller: courses.data?.seller ?? { name: "Datarango" },
    isLoading: all.some((q) => q.isLoading),
    /** A list that didn't load must not read as "you paid for nothing". */
    isError: all.some((q) => q.isError),
    retry: () => all.filter((q) => q.isError).forEach((q) => void q.refetch()),
  };
};
