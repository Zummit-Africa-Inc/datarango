/**
 * Subscription states and billing error codes, as the economy service sends
 * them. Shared by the console (the customer's view) and admin (staff's).
 */

/**
 * `incomplete` is a self-serve subscription whose first payment has not
 * cleared: nothing is granted until it does. Paying the first invoice makes it
 * `active`; never paying ends in `suspended`. `pastDue` is different: that
 * customer has paid before and keeps access while a failed renewal is retried.
 */
export const SUBSCRIPTION_STATUSES = [
  "active",
  "incomplete",
  "pastDue",
  "suspended",
  "cancelled",
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export type SubscriptionStatusTone = "success" | "warning" | "danger" | "neutral";

const STATUS_TONE: Record<SubscriptionStatus, SubscriptionStatusTone> = {
  active: "success",
  // Waiting on the customer, not a failure: nothing has been declined.
  incomplete: "warning",
  pastDue: "warning",
  suspended: "danger",
  cancelled: "neutral",
};

/** Badge tone for a status. A status this build doesn't know reads as neutral. */
export const subscriptionStatusTone = (status: string): SubscriptionStatusTone =>
  STATUS_TONE[status as SubscriptionStatus] ?? "neutral";

/** Plan tiers, as `tier` on a plan or a subscription. */
export type PlanTier = "free" | "individual" | "student" | "teams" | "enterprise" | "legacy";

/**
 * Whether a plan can be bought from the plan picker. Enterprise is an annual
 * contract set up by sales: subscribing to it self-serve is refused with
 * `billing.talk_to_sales`, so the picker offers a way to reach sales instead.
 */
export const isSelfServePlan = (plan: { tier?: string | null }): boolean =>
  plan.tier !== "enterprise";

/** Why a seat count is outside what a plan can hold, or `null` when it fits. */
export type SeatRangeProblem = "belowMinimum" | "aboveMaximum";

/**
 * Whether `seats` fits a plan's seat range, as the economy service sends it on
 * a plan and on the seat ledger (Teams: 2 to 25). A `max` of `null` means no
 * ceiling. The service enforces the range; this is for saying so before a
 * change is sent that would be refused.
 */
export const seatRangeProblem = (
  seats: number,
  min: number,
  max: number | null | undefined,
): SeatRangeProblem | null =>
  max != null && seats > max ? "aboveMaximum" : seats < min ? "belowMinimum" : null;

/** Billing error codes that have their own translated message. */
export type BillingErrorKey = "noProvider" | "talkToSales" | "paymentUnconfirmed" | "alreadyPaid";

const ERROR_KEYS: Record<string, BillingErrorKey> = {
  "billing.no_provider": "noProvider",
  "billing.talk_to_sales": "talkToSales",
  "billing.payment_unconfirmed": "paymentUnconfirmed",
  "billing.already_paid": "alreadyPaid",
};

/**
 * The message key for a billing error code (`ApiError.code`), or `null` when
 * the code has no message of its own and the service's text should be shown.
 */
export const billingErrorKey = (code: string | null | undefined): BillingErrorKey | null =>
  (code && Object.hasOwn(ERROR_KEYS, code) ? ERROR_KEYS[code] : null) ?? null;

/** A negotiated per-seat price set against the standard one, in minor units. */
export interface PriceComparison {
  standardTotalMinor: number;
  negotiatedTotalMinor: number;
  /** Negotiated minus standard, per seat. Negative when the negotiated price is lower. */
  differencePerSeatMinor: number;
  differenceTotalMinor: number;
  /** The difference as a whole percentage of the standard price; `null` when there is no standard price. */
  percent: number | null;
  /** The economy service's own rule for its "more than half off" warning. */
  moreThanHalfOff: boolean;
}

/**
 * What a negotiated price changes, for the staff override form. Totals are
 * seats × the per-seat price for one billing period: a negotiated price is not
 * subject to a seat band or its minimum.
 */
export const comparePrices = (
  standardUnitMinor: number,
  negotiatedUnitMinor: number,
  seats: number,
): PriceComparison => {
  const differencePerSeatMinor = negotiatedUnitMinor - standardUnitMinor;
  return {
    standardTotalMinor: standardUnitMinor * seats,
    negotiatedTotalMinor: negotiatedUnitMinor * seats,
    differencePerSeatMinor,
    differenceTotalMinor: differencePerSeatMinor * seats,
    percent:
      standardUnitMinor > 0 ? Math.round((differencePerSeatMinor / standardUnitMinor) * 100) : null,
    moreThanHalfOff: standardUnitMinor > 0 && negotiatedUnitMinor * 2 < standardUnitMinor,
  };
};

/** The parts of a plan the student offer is worked out from. */
interface OfferPlan {
  code: string;
  tier: PlanTier;
  currency: string;
  interval: "monthly" | "yearly";
  unitAmountMinor: number;
}

const monthlyFirst = (a: OfferPlan, b: OfferPlan) =>
  a.interval === b.interval ? 0 : a.interval === "monthly" ? -1 : 1;

/** The Individual plans on sale, monthly first. */
export const individualOffers = <T extends OfferPlan>(plans: readonly T[]): T[] =>
  plans.filter((p) => p.tier === "individual").sort(monthlyFirst);

/**
 * The student plans on sale, monthly first, each with the Individual price it
 * is a discount on (same currency and interval), or `null` when none is sold.
 */
export const studentOffers = <T extends OfferPlan>(
  plans: readonly T[],
): { plan: T; standardMinor: number | null }[] =>
  plans
    .filter((p) => p.tier === "student")
    .sort(monthlyFirst)
    .map((plan) => ({
      plan,
      standardMinor:
        plans.find(
          (p) =>
            p.tier === "individual" && p.currency === plan.currency && p.interval === plan.interval,
        )?.unitAmountMinor ?? null,
    }));

/** A plan in the public price book. A yearly price is for the whole year. */
export type BookPlan = OfferPlan;

/** An Enterprise seat band. The price is per seat per month; `null` is quoted by sales. */
export interface BookBand {
  code: string;
  currency: string;
  minSeats: number;
  maxSeats: number | null;
  unitAmountMinor: number | null;
}

/** What a plan costs, as the pricing page shows it. */
export interface MonthlyPrice {
  /** Per month; a yearly price divided by twelve, rounded to the minor unit. */
  perMonthMinor: number;
  /** The whole year's price when billed yearly. */
  perYearMinor: number | null;
}

/** The price of a tier in one currency and interval, or `null` when it isn't sold that way. */
export const tierPrice = (
  plans: readonly BookPlan[],
  tier: PlanTier,
  currency: string,
  interval: "monthly" | "yearly",
): MonthlyPrice | null => {
  const plan = plans.find(
    (p) => p.tier === tier && p.currency === currency && p.interval === interval,
  );
  if (!plan) return null;
  return interval === "yearly"
    ? { perMonthMinor: Math.round(plan.unitAmountMinor / 12), perYearMinor: plan.unitAmountMinor }
    : { perMonthMinor: plan.unitAmountMinor, perYearMinor: null };
};

/** A currency's seat bands, smallest first. */
export const bandsIn = (bands: readonly BookBand[], currency: string): BookBand[] =>
  bands.filter((b) => b.currency === currency).sort((a, b) => a.minSeats - b.minSeats);

/** The lowest published Enterprise price per seat per month, or `null` when none is published. */
export const lowestBandPrice = (bands: readonly BookBand[], currency: string): number | null => {
  const prices = bandsIn(bands, currency).flatMap((b) => b.unitAmountMinor ?? []);
  return prices.length > 0 ? Math.min(...prices) : null;
};
