import type { PlanTier } from "./billing";

/**
 * What an organization can say about itself. The values are stored as written,
 * so they stay English; only their labels are translated
 * (`console.settings.general.industries`).
 */
export const ORG_INDUSTRIES = {
  education: "Education",
  financial: "Financial services",
  government: "Government",
  healthcare: "Healthcare",
  manufacturing: "Manufacturing",
  nonProfit: "Non-profit",
  retail: "Retail",
  technology: "Technology",
  telecoms: "Telecoms",
  other: "Other",
} as const;

export type OrgIndustryKey = keyof typeof ORG_INDUSTRIES;

export const ORG_SIZES = ["1–10", "11–50", "51–200", "201–1,000", "1,001–5,000", "5,000+"] as const;

/** Enterprise starts at 26 seats; Teams stops at 25. */
const ENTERPRISE_FROM = 26;

/** An organization in Nigeria pays in naira, any other in dollars. Null when its country isn't known. */
export const orgCurrency = (country: string | null | undefined): "NGN" | "USD" | null =>
  country ? (country.toUpperCase() === "NG" ? "NGN" : "USD") : null;

/**
 * The plan that suits a head count such as "51–200", read from its lower end:
 * a team of 11 to 50 may still fit in Teams. Null when the size isn't known.
 */
export const orgTier = (size: string | null | undefined): PlanTier | null => {
  const from = Number.parseInt((size ?? "").replaceAll(",", ""), 10);
  if (Number.isNaN(from)) return null;
  return from >= ENTERPRISE_FROM ? "enterprise" : "teams";
};

/**
 * The plans to show an organization: those in its currency, the tier that
 * suits its size first. Everything is shown while its country isn't known, or
 * if nothing is sold in its currency.
 */
export const plansForOrg = <T extends { currency: string; tier: PlanTier }>(
  plans: readonly T[],
  org: { country?: string | null; size?: string | null },
): T[] => {
  const currency = orgCurrency(org.country);
  const tier = orgTier(org.size);
  const own = plans.filter((p) => p.currency === currency);
  return [...(own.length > 0 ? own : plans)].sort(
    (a, b) => Number(b.tier === tier) - Number(a.tier === tier),
  );
};
