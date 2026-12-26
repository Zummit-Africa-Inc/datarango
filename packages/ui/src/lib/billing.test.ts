import { describe, expect, it } from "vitest";

import {
  bandsIn,
  billingErrorKey,
  comparePrices,
  individualOffers,
  isSelfServePlan,
  lowestBandPrice,
  seatRangeProblem,
  studentOffers,
  SUBSCRIPTION_STATUSES,
  subscriptionStatusTone,
  tierPrice,
} from "./billing";
import en from "../languages/en.json";

describe("subscription statuses", () => {
  it("lists every status the economy service sends, incomplete included", () => {
    expect([...SUBSCRIPTION_STATUSES].sort()).toEqual(
      ["active", "cancelled", "incomplete", "pastDue", "suspended"].sort(),
    );
  });

  it("only shows an active subscription as healthy", () => {
    expect(subscriptionStatusTone("active")).toBe("success");
    for (const status of SUBSCRIPTION_STATUSES.filter((s) => s !== "active")) {
      expect(subscriptionStatusTone(status)).not.toBe("success");
    }
  });

  it("shows a subscription waiting for its first payment as a warning, not an error", () => {
    expect(subscriptionStatusTone("incomplete")).toBe("warning");
    expect(subscriptionStatusTone("suspended")).toBe("danger");
  });

  it("shows a status it doesn't know as neutral", () => {
    expect(subscriptionStatusTone("somethingNew")).toBe("neutral");
  });

  it("has a console label for every status", () => {
    expect(Object.keys(en.console.billing.summary.status).sort()).toEqual(
      [...SUBSCRIPTION_STATUSES].sort(),
    );
  });
});

describe("isSelfServePlan", () => {
  it("keeps Enterprise out of the self-serve plan picker", () => {
    expect(isSelfServePlan({ tier: "enterprise" })).toBe(false);
  });

  it("lets every other tier be bought, and a plan with no tier", () => {
    for (const tier of ["free", "individual", "student", "teams", "legacy"]) {
      expect(isSelfServePlan({ tier })).toBe(true);
    }
    expect(isSelfServePlan({})).toBe(true);
    expect(isSelfServePlan({ tier: null })).toBe(true);
  });
});

describe("billingErrorKey", () => {
  it("maps the billing codes that have their own message", () => {
    expect(billingErrorKey("billing.no_provider")).toBe("noProvider");
    expect(billingErrorKey("billing.talk_to_sales")).toBe("talkToSales");
    expect(billingErrorKey("billing.payment_unconfirmed")).toBe("paymentUnconfirmed");
    expect(billingErrorKey("billing.already_paid")).toBe("alreadyPaid");
  });

  it("returns null for any other code, so the service's message is shown", () => {
    expect(billingErrorKey("billing.declined")).toBeNull();
    expect(billingErrorKey("about:blank")).toBeNull();
    expect(billingErrorKey("toString")).toBeNull();
    expect(billingErrorKey("")).toBeNull();
    expect(billingErrorKey(undefined)).toBeNull();
    expect(billingErrorKey(null)).toBeNull();
  });

  it("has an English message for every key it can return", () => {
    const messages = en.console.billing.errors;
    for (const code of [
      "billing.no_provider",
      "billing.talk_to_sales",
      "billing.payment_unconfirmed",
    ]) {
      expect(messages[billingErrorKey(code)!]).toBeTruthy();
    }
  });
});

describe("seat range", () => {
  it("accepts every count a Teams plan can hold", () => {
    for (const seats of [2, 3, 24, 25]) expect(seatRangeProblem(seats, 2, 25)).toBeNull();
  });

  it("names the side a count falls outside on", () => {
    expect(seatRangeProblem(1, 2, 25)).toBe("belowMinimum");
    expect(seatRangeProblem(0, 2, 25)).toBe("belowMinimum");
    expect(seatRangeProblem(26, 2, 25)).toBe("aboveMaximum");
  });

  it("has no ceiling when the plan sends none", () => {
    expect(seatRangeProblem(5000, 26, null)).toBeNull();
    expect(seatRangeProblem(5000, 1, undefined)).toBeNull();
    expect(seatRangeProblem(25, 26, null)).toBe("belowMinimum");
  });
});

describe("price comparison", () => {
  it("sets a negotiated price against the standard one", () => {
    expect(comparePrices(900_000, 675_000, 20)).toEqual({
      standardTotalMinor: 18_000_000,
      negotiatedTotalMinor: 13_500_000,
      differencePerSeatMinor: -225_000,
      differenceTotalMinor: -4_500_000,
      percent: -25,
      moreThanHalfOff: false,
    });
  });

  it("warns past half off, as the service does, and not at exactly half", () => {
    expect(comparePrices(1000, 500, 1).moreThanHalfOff).toBe(false);
    expect(comparePrices(1000, 499, 1).moreThanHalfOff).toBe(true);
  });

  it("has no percentage without a standard price", () => {
    const free = comparePrices(0, 500, 3);
    expect(free.percent).toBeNull();
    expect(free.moreThanHalfOff).toBe(false);
    expect(free.differenceTotalMinor).toBe(1500);
  });
});

describe("studentOffers", () => {
  const plan = (
    code: string,
    tier: "student" | "individual" | "teams",
    currency: string,
    interval: "monthly" | "yearly",
    unitAmountMinor: number,
  ) => ({ code, tier, currency, interval, unitAmountMinor });

  it("pairs each student plan with the Individual price in its currency and interval", () => {
    const offers = studentOffers([
      plan("s-y", "student", "NGN", "yearly", 3_000_000),
      plan("i-usd", "individual", "USD", "monthly", 1_200),
      plan("s-m", "student", "NGN", "monthly", 325_000),
      plan("i-m", "individual", "NGN", "monthly", 650_000),
      plan("t", "teams", "NGN", "monthly", 1),
    ]);
    expect(offers.map((o) => [o.plan.code, o.standardMinor])).toEqual([
      ["s-m", 650_000],
      ["s-y", null],
    ]);
  });

  it("offers nothing when no student plan is on sale", () => {
    expect(studentOffers([plan("i", "individual", "NGN", "monthly", 650_000)])).toEqual([]);
  });
});

describe("price book", () => {
  const plans = [
    {
      code: "i-y",
      tier: "individual",
      currency: "NGN",
      interval: "yearly",
      unitAmountMinor: 6_000_000,
    },
    {
      code: "i-m",
      tier: "individual",
      currency: "NGN",
      interval: "monthly",
      unitAmountMinor: 650_000,
    },
    {
      code: "i-u",
      tier: "individual",
      currency: "USD",
      interval: "yearly",
      unitAmountMinor: 9_600,
    },
    {
      code: "s-m",
      tier: "student",
      currency: "NGN",
      interval: "monthly",
      unitAmountMinor: 325_000,
    },
  ] as const;
  const band = (minSeats: number, unitAmountMinor: number | null, currency = "USD") => ({
    code: `B${minSeats}`,
    currency,
    minSeats,
    maxSeats: null,
    unitAmountMinor,
  });

  it("lists Individual plans only, monthly first", () => {
    expect(individualOffers(plans).map((p) => p.code)).toEqual(["i-m", "i-y", "i-u"]);
  });

  it("shows a yearly price by the month, with the year's total", () => {
    expect(tierPrice(plans, "individual", "USD", "yearly")).toEqual({
      perMonthMinor: 800,
      perYearMinor: 9_600,
    });
    expect(tierPrice(plans, "individual", "NGN", "monthly")).toEqual({
      perMonthMinor: 650_000,
      perYearMinor: null,
    });
  });

  it("has no price for a combination that isn't sold", () => {
    expect(tierPrice(plans, "individual", "USD", "monthly")).toBeNull();
    expect(tierPrice(plans, "teams", "NGN", "monthly")).toBeNull();
  });

  it("orders bands by size and ignores quoted ones for the lowest price", () => {
    const bands = [band(1001, null), band(51, 1_000), band(26, 1_100), band(26, 1, "NGN")];
    expect(bandsIn(bands, "USD").map((b) => b.minSeats)).toEqual([26, 51, 1001]);
    expect(lowestBandPrice(bands, "USD")).toBe(1_000);
    expect(lowestBandPrice([band(1001, null)], "USD")).toBeNull();
  });
});
