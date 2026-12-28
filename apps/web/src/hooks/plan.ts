"use client";

import { useTranslations } from "next-intl";

import { useApi, type ApiError } from "@datarango/api";
import { billingErrorKey, toast, type PlanTier, type SubscriptionStatus } from "@datarango/ui";

/**
 * The learner's own subscription. Every call here is `personal`: the billing
 * endpoints answer for the organization when one is active, and a person's plan
 * is theirs whichever organization they are looking at.
 */

export interface PersonalPlan {
  code: string;
  name: string;
  tier: PlanTier;
  currency: string;
  /** Minor units: kobo for NGN, cents for USD. */
  unitAmountMinor: number;
  interval: "monthly" | "yearly";
}

export interface PersonalSubscription {
  id: string;
  planCode: string;
  planName: string;
  tier: PlanTier;
  currency: string;
  unitAmountMinor: number;
  interval: "monthly" | "yearly";
  status: SubscriptionStatus;
  /** `yyyy-MM-dd`. */
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export interface PersonalInvoice {
  id: string;
  number: number;
  status: "open" | "paid" | "uncollectible" | "void" | "noCharge" | "refunded";
  currency: string;
  totalMinor: number;
  /** The VAT inside the amount, and its rate. Absent from a service that predates them. */
  vatMinor?: number;
  vatPercent?: number;
  /** `yyyy-MM-dd`. */
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  paidAt: string | null;
}

const PLAN = ["personal-plan"];

export const usePersonalPlans = () =>
  useApi.query<{ plans: PersonalPlan[] }>([...PLAN, "plans"], "/economy/billing/plans", {
    personal: true,
    params: { audience: "consumer" },
    staleTime: 5 * 60_000,
  });

export const usePersonalSubscription = () =>
  useApi.query<{ subscription: PersonalSubscription | null }>(
    [...PLAN, "subscription"],
    "/economy/billing",
    { personal: true },
  );

export const usePersonalInvoices = (enabled: boolean) =>
  useApi.query<{ invoices: PersonalInvoice[] }>(
    [...PLAN, "invoices"],
    "/economy/billing/invoices",
    {
      personal: true,
      enabled,
    },
  );

const useBillingErrorToast = () => {
  const t = useTranslations("console.billing.errors");
  const tPlan = useTranslations("settings.plan");
  return (error: ApiError) => {
    // Billing hears of a verification a few seconds after it is confirmed.
    if (error.code === "billing.student_unverified") {
      toast.error(tPlan("notReadyYet"));
      return;
    }
    const key = billingErrorKey(error.code);
    toast.error(key ? t(key) : error.message);
  };
};

/** Starts the plan. The first payment is made on Paystack's page: the browser goes there. */
export const useSubscribePersonal = () => {
  const onError = useBillingErrorToast();
  return useApi.mutation<
    { planCode: string; seats: number },
    {
      subscription: PersonalSubscription;
      checkoutUrl?: string | null;
      checkoutError?: string | null;
    }
  >("/economy/billing", {
    personal: true,
    invalidates: [PLAN],
    toast: { error: false },
    onError,
    onSuccess: (r) => {
      if (r.checkoutUrl) window.location.assign(r.checkoutUrl);
      else if (r.checkoutError) toast.error(r.checkoutError);
    },
  });
};

export const usePayPersonalInvoice = () => {
  const t = useTranslations("settings.plan");
  const onError = useBillingErrorToast();
  return useApi.mutation<{ invoiceId: string }, { checkoutUrl?: string | null }>(
    (v) => `/economy/billing/invoices/${v.invoiceId}/pay`,
    {
      personal: true,
      invalidates: [PLAN],
      toast: { error: false },
      onError,
      onSuccess: (r) => {
        if (r.checkoutUrl) window.location.assign(r.checkoutUrl);
        else toast.success(t("paid"));
      },
    },
  );
};

export const useCancelPersonalPlan = () => {
  const t = useTranslations("settings.plan");
  return useApi.mutation<void, { cancelAtPeriodEnd: boolean }>("/economy/billing", {
    method: "DELETE",
    personal: true,
    invalidates: [PLAN],
    toast: { success: t("cancelled") },
  });
};

/** Settles a plan invoice on the return page; the server asks Paystack. */
export const useConfirmPersonalInvoice = () =>
  useApi.mutation<
    { reference: string },
    { state: "paid" | "failed" | "processing"; message: string | null }
  >("/economy/billing/invoices/confirm-payment", {
    personal: true,
    invalidates: [PLAN],
    toast: { error: false },
  });
