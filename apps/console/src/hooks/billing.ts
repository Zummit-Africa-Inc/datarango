"use client";

import { useTranslations } from "next-intl";
import { useApi, type ApiError } from "@datarango/api";
import { billingErrorKey, toast, type PlanTier, type SubscriptionStatus } from "@datarango/ui";

/**
 * The org's subscription, seats and invoices.
 *
 * **Org-scoped, unlike the learner wallet hooks.** A subscription belongs to an
 * org or to a person, and which one the server answers with is decided by the
 * `X-Org-Id` header — so these queries must be cached per org or switching org
 * would show one org's seat ledger under another's name. That is the exact case
 * `orgScoped` exists for, and it is left at its default (true) on purpose.
 */

export type { PlanTier, SubscriptionStatus };
export type PlanKind = "free" | "flat" | "perSeat";
export type PlanAudience = "business" | "consumer";
export type BillingInterval = "monthly" | "yearly";
export type InvoiceStatus = "open" | "paid" | "uncollectible" | "void" | "noCharge" | "refunded";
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
  /** Enterprise is sold by sales, never from the plan picker. */
  tier: PlanTier;
  /** Per-seat plans: the seat counts the plan can hold (Teams: 2 to 25). */
  minSeats?: number | null;
  /** `null` for no ceiling. */
  maxSeats?: number | null;
}

/**
 * A price sales negotiated for this org. The console shows the rate and when
 * it ends; the reason and the standard price are never sent.
 */
export interface CustomPricing {
  unitAmountMinor: number;
  currency: string;
  endsAt: string;
}

export interface Subscription {
  id: string;
  planCode: string;
  planName: string;
  kind: PlanKind;
  currency: string;
  unitAmountMinor: number;
  interval: BillingInterval;
  tier: PlanTier;
  status: SubscriptionStatus;
  /**
   * Whether the subscription currently entitles anybody to anything. Sent by
   * the server rather than derived here, because which statuses grant access is
   * a domain rule (`pastDue` does, `incomplete` does not) and two copies of it
   * would drift.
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
  /** The plan's seat range. Absent from a service that predates it. */
  minSeats?: number;
  /** `null` for no ceiling. */
  maxSeats?: number | null;
  /** Teams: billed for the people enrolled, not a number of seats bought. */
  billedByMember?: boolean;
  /** Members billing knows of, with a seat or without. */
  members?: number;
  /** What one more member costs for the rest of this period. */
  nextMemberMinor?: number | null;
  /** The unpaid invoice that members without a seat are waiting on. */
  awaiting?: {
    invoiceId: string;
    number: number;
    seats: number;
    totalMinor: number;
    currency: string;
  } | null;
  renewsOn: string;
  renewalAmountMinor: number;
  currency: string;
  /** Added on the invoice: the amounts here are before it. */
  vatPercent?: number;
  holdings: SeatHolding[];
}

/** What changing to `seats` would do, from the service, before it is done. */
export interface SeatChangePreview {
  seats: number;
  licensed: number;
  /** What the change costs, billed right away. Zero for a reduction. */
  prorationMinor: number;
  currency: string;
  /** Added on the invoice: the amounts here are before it. */
  vatPercent?: number;
  daysRemaining: number;
  daysInPeriod: number;
  effectiveOn: string;
  /** Every seat's new rate per period, when the change reaches a cheaper band. */
  repricedUnitAmountMinor?: number | null;
}

export interface Invoice {
  id: string;
  number: number;
  status: InvoiceStatus;
  /** For people added part-way: unpaid, only they wait. The plan is not overdue. */
  holdsSeats?: boolean;
  currency: string;
  /** What is paid, VAT included. */
  totalMinor: number;
  vatMinor?: number;
  vatPercent?: number;
  periodStart: string;
  periodEnd: string;
  dueOn: string;
  issuedAt: string;
  paidAt: string | null;
}

/** The business that issued it, as a VAT invoice must say. What isn't set is null. */
export interface Seller {
  name: string;
  taxId?: string | null;
  registrationNumber?: string | null;
  address?: string | null;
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
  useApi.query<{
    plans: Plan[];
    /** Percent by currency, added to the prices when they are invoiced. */
    vat?: Record<string, number>;
  }>([...BILLING, "plans", audience], "/economy/billing/plans", {
    // The price book is the same for everyone, so it is the one thing here that
    // does not vary by org.
    orgScoped: false,
    params: { audience },
  });

export const useSubscription = (orgId: string | null) =>
  useApi.query<{
    subscription: Subscription | null;
    customPricing?: CustomPricing | null;
    /** People a plan billed by member would be billed for. */
    members?: number | null;
  }>([...BILLING, "subscription"], "/economy/billing", { enabled: !!orgId });

export const useSeatLedger = (orgId: string | null, enabled = true) =>
  useApi.query<{ seats: SeatLedger | null }>([...BILLING, "seats"], "/economy/billing/seats", {
    enabled: !!orgId && enabled,
  });

/**
 * The charge for changing to `seats`, asked of the service so the page never
 * redoes proration arithmetic. `null` asks nothing.
 */
export const useSeatPreview = (seats: number | null) =>
  useApi.query<{ preview: SeatChangePreview }>(
    [...BILLING, "seats", "preview", seats ?? 0],
    "/economy/billing/seats/preview",
    { enabled: seats != null, params: { seats: seats ?? 0 } },
  );

export const useInvoices = (orgId: string | null, enabled = true) =>
  useApi.query<{ invoices: Invoice[] }>([...BILLING, "invoices"], "/economy/billing/invoices", {
    enabled: !!orgId && enabled,
  });

export const useInvoice = (invoiceId: string | null) =>
  useApi.query<{
    invoice: Invoice;
    lines: InvoiceLine[];
    seller?: Seller;
    /** Our account's details, line by line, when this can be paid by transfer. */
    bankTransfer?: string[] | null;
  }>([...BILLING, "invoice", invoiceId ?? ""], `/economy/billing/invoices/${invoiceId}`, {
    enabled: !!invoiceId,
  });

/** Sends the browser to Paystack's page when the server opened one. */
const toCheckout = (url: string | null | undefined) => {
  if (url) window.location.assign(url);
  return !!url;
};

/**
 * Shows a failed billing request. The codes with their own translated message
 * (no provider for the currency, a plan only sales can set up, an earlier
 * charge still unconfirmed) use it; anything else shows the service's text.
 */
const useBillingErrorToast = () => {
  const t = useTranslations("console.billing.errors");
  return (error: ApiError) => {
    const key = billingErrorKey(error.code);
    toast.error(key ? t(key) : error.message);
  };
};

/**
 * Starts a subscription. With no card on file the first invoice is paid on
 * Paystack's page, which keeps the card for renewals: the browser goes there.
 *
 * The subscription that comes back is `incomplete` until that invoice is paid,
 * so "started" is only said when nothing was left to pay.
 */
export const useSubscribe = () => {
  const t = useTranslations("console.toasts");
  const onError = useBillingErrorToast();
  return useApi.mutation<
    { planCode: string; seats: number },
    { subscription: Subscription; checkoutUrl?: string | null; checkoutError?: string | null }
  >("/economy/billing", {
    invalidates: [BILLING],
    toast: { error: false },
    onError,
    onSuccess: (r) => {
      if (toCheckout(r.checkoutUrl)) return;
      if (r.checkoutError) toast.error(r.checkoutError);
      // Still waiting for its first payment: the billing page says so and
      // offers the invoice, so there is nothing to announce yet.
      else if (r.subscription.status !== "incomplete") toast.success(t("subscriptionStarted"));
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
export const useSetSeats = () => {
  const onError = useBillingErrorToast();
  return useApi.mutation<{ seats: number }, { seats: SeatLedger }>("/economy/billing/seats", {
    method: "PUT",
    invalidates: [BILLING],
    toast: { error: false },
    onError,
  });
};

/** Gives members a seat that is already paid for and free. */
export const useAssignSeats = () => {
  const onError = useBillingErrorToast();
  return useApi.mutation<{ userIds: string[] }, { seats: SeatLedger }>(
    "/economy/billing/seats/assign",
    { invalidates: [BILLING], toast: { error: false }, onError },
  );
};

/** Pays an invoice: on the saved card, or on Paystack's page when there isn't one. */
export const usePayInvoice = () => {
  const t = useTranslations("console.toasts");
  const onError = useBillingErrorToast();
  return useApi.mutation<{ invoiceId: string }, { invoice: Invoice; checkoutUrl?: string | null }>(
    (v) => `/economy/billing/invoices/${v.invoiceId}/pay`,
    {
      invalidates: [BILLING],
      toast: { error: false },
      onError,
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
export const useChangeCard = () => {
  const onError = useBillingErrorToast();
  return useApi.mutation<Record<string, never>, { checkoutUrl: string; amountMinor: number }>(
    "/economy/billing/payment-method",
    { toast: { error: false }, onError, onSuccess: (r) => toCheckout(r.checkoutUrl) },
  );
};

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
