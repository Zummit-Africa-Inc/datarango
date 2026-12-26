import { describe, expect, it } from "vitest";

import { ORG_SIZES, orgCurrency, orgTier, plansForOrg } from "./org-profile";

describe("organization plans", () => {
  const plans = [
    { code: "t-ngn", currency: "NGN", tier: "teams" },
    { code: "e-usd", currency: "USD", tier: "enterprise" },
    { code: "t-usd", currency: "USD", tier: "teams" },
    { code: "e-ngn", currency: "NGN", tier: "enterprise" },
  ] as const;
  const codes = (org: { country?: string | null; size?: string | null }) =>
    plansForOrg(plans, org).map((p) => p.code);

  it("prices Nigeria in naira and everywhere else in dollars", () => {
    expect([orgCurrency("ng"), orgCurrency("GH"), orgCurrency(null)]).toEqual(["NGN", "USD", null]);
  });

  it("suggests Enterprise once the smallest head count is past Teams", () => {
    expect(ORG_SIZES.map(orgTier)).toEqual([
      "teams",
      "teams",
      "enterprise",
      "enterprise",
      "enterprise",
      "enterprise",
    ]);
    expect(orgTier(null)).toBeNull();
  });

  it("shows the plans in the organization's currency, the suggested tier first", () => {
    expect(codes({ country: "NG", size: "51–200" })).toEqual(["e-ngn", "t-ngn"]);
    expect(codes({ country: "KE", size: "1–10" })).toEqual(["t-usd", "e-usd"]);
  });

  it("shows everything while the country isn't known or has nothing on sale", () => {
    expect(codes({})).toHaveLength(4);
    expect(plansForOrg([plans[0]], { country: "KE" })).toHaveLength(1);
  });
});
