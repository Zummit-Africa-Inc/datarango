"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";
import { toast } from "@datarango/ui";

/**
 * The org's subscription, seats and invoices.
 *
 * **Org-scoped, unlike the learner wallet hooks.** A subscription belongs to an
 * org or to a person, and which one the server answers with is decided by the
 * `X-Org-Id` header — so these queries must be cached per org or switching org
 * would show one org's seat ledger under another's name. That is the exact case
 * `orgScoped` exists for, and it is left at its default (true) on purpose.
 */

export type SubscriptionStatus = "active" | "pastDue" | "suspended" | "cancelled";
export type PlanKind = "free" | "flat" | "perSeat";
export type PlanAudience = "business" | "consumer";
export type BillingInterval = "monthly" | "yearly";
export type InvoiceStatus = "open" | "paid" | "uncollectible" | "void" | "noCharge";
export type ChargeKind = "base" | "seatProration" | "adjustment";

export interface Plan {
  code: string;
  name: string;
  description: string;
  audience: PlanAudience;
  kind: PlanKind;
  currency: string;
  /** Minor units — kobo for NGN, cents for USD. Never a decimal. */
  unitAmountMinor: number;
  interval: BillingInterval;
}

export interface Subscription {
  id: string;
  planCode: string;
  planName: string;
  kind: PlanKind;
  currency: string;
  unitAmountMinor: number;
  interval: BillingInterval;
  status: SubscriptionStatus;
  /**
   * Whether the subscription currently entitles anybody to anything. Sent by
   * the server rather than derived here, because which statuses grant access is
   * a domain rule (`pastDue` does) and two copies of it would drift.
   */
  grantsAccess: boolean;
  licensedSeats: number;
  consumedSeats: number;
  pendingLicensedSeats: number | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export interface SeatHolding {
  userId: string;
  claimedAt: string;
}

export interface SeatLedger {
  licensed: number;
  consumed: number;
  /** Bought and not in use — what a joiner can take at no extra cost. */
  available: number;
  pendingLicensed: number | null;
  renewsOn: string;
  renewalAmountMinor: number;
  currency: string;
  holdings: SeatHolding[];
}

export interface Invoice {
  id: string;
  number: number;
  status: InvoiceStatus;
  currency: string;
  totalMinor: number;
  periodStart: string;
  periodEnd: string;
  dueOn: string;
  issuedAt: string;
  paidAt: string | null;
}

export interface InvoiceLine {
  kind: ChargeKind;
  description: string;
  quantity: number;
  unitAmountMinor: number;
  amountMinor: number;
}

const BILLING = ["org-billing"];

export const usePlans = (audience: PlanAudience = "business") =>
  useApi.query<{ plans: Plan[] }>([...BILLING, "plans", audience], "/economy/billing/plans", {
    // The price book is the same for everyone, so it is the one thing here that
    // does not vary by org.
    orgScoped: false,
    params: { audience },
  });

export const useSubscription = (orgId: string | null) =>
  useApi.query<{ subscription: Subscription | null }>(
    [...BILLING, "subscription"],
    "/economy/billing",
    { enabled: !!orgId },
  );

export const useSeatLedger = (orgId: string | null, enabled = true) =>
  useApi.query<{ seats: SeatLedger | null }>([...BILLING, "seats"], "/economy/billing/seats", {
    enabled: !!orgId && enabled,
  });

export const useInvoices = (orgId: string | null, enabled = true) =>
  useApi.query<{ invoices: Invoice[] }>([...BILLING, "invoices"], "/economy/billing/invoices", {
    enabled: !!orgId && enabled,
  });

export const useInvoice = (invoiceId: string | null) =>
  useApi.query<{ invoice: Invoice; lines: InvoiceLine[] }>(
    [...BILLING, "invoice", invoiceId ?? ""],
    `/economy/billing/invoices/${invoiceId}`,
    { enabled: !!invoiceId },
  );

/** Sends the browser to Paystack's page when the server opened one. */
const toCheckout = (url: string | null | undefined) => {
  if (url) window.location.assign(url);
  return !!url;
};

/**
 * Starts a subscription. With no card on file the first invoice is paid on
 * Paystack's page, which keeps the card for renewals: the browser goes there.
 */
export const useSubscribe = () => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<
    { planCode: string; seats: number },
    { subscription: Subscription; checkoutUrl?: string | null; checkoutError?: string | null }
  >("/economy/billing", {
    invalidates: [BILLING],
    onSuccess: (r) => {
      if (toCheckout(r.checkoutUrl)) return;
      if (r.checkoutError) toast.error(r.checkoutError);
      else toast.success(t("subscriptionStarted"));
    },
  });
};

/**
 * Changes the licensed seat count.
 *
 * **Never optimistic.** Money is never optimistic anywhere in this codebase,
 * and this one has a second reason: an increase and a decrease do different
 * things (one applies now, one queues for renewal), so a guessed local state
 * would show the wrong one half the time.
 */
export const useSetSeats = () =>
  useApi.mutation<{ seats: number }, { seats: SeatLedger }>("/economy/billing/seats", {
    method: "PUT",
    invalidates: [BILLING],
  });

/** What a customer presses after fixing their card. */
/** Pays an invoice: on the saved card, or on Paystack's page when there isn't one. */
export const usePayInvoice = () => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ invoiceId: string }, { invoice: Invoice; checkoutUrl?: string | null }>(
    (v) => `/economy/billing/invoices/${v.invoiceId}/pay`,
    {
      invalidates: [BILLING],
      onSuccess: (r) => {
        if (!toCheckout(r.checkoutUrl)) toast.success(t("paymentDone"));
      },
    },
  );
};

/** The card renewals charge. Null until a payment on Paystack's page saves one. */
export interface PaymentCard {
  brand: string | null;
  last4: string | null;
  expMonth: string | null;
  expYear: string | null;
  savedAt: string;
}

export const usePaymentMethod = (orgId: string | null, enabled = true) =>
  useApi.query<{ card: PaymentCard | null }>(
    [...BILLING, orgId ?? "", "card"],
    "/economy/billing/payment-method",
    {
      enabled: !!orgId && enabled,
    },
  );

/** Opens Paystack's page for a small charge that saves a new card; refunded once saved. */
export const useChangeCard = () =>
  useApi.mutation<Record<string, never>, { checkoutUrl: string; amountMinor: number }>(
    "/economy/billing/payment-method",
    { onSuccess: (r) => toCheckout(r.checkoutUrl) },
  );

export const useConfirmCardChange = () =>
  useApi.mutation<
    { reference: string },
    { state: "saved" | "failed" | "processing"; card: PaymentCard | null; message: string | null }
  >("/economy/billing/payment-method/confirm", { invalidates: [BILLING], toast: { error: false } });

export const useConfirmInvoicePayment = () =>
  useApi.mutation<
    { reference: string },
    { invoice: Invoice; state: "paid" | "failed" | "processing"; message: string | null }
  >("/economy/billing/invoices/confirm-payment", {
    invalidates: [BILLING],
    toast: { error: false },
  });

export const useCancelSubscription = () => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<void, { cancelAtPeriodEnd: boolean }>("/economy/billing", {
    method: "DELETE",
    invalidates: [BILLING],
    toast: { success: t("cancelled") },
  });
};
