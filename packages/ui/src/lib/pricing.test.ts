import { describe, expect, it } from "vitest";

import { parsePrices, pricingFromPrices } from "./pricing";

describe("parsePrices", () => {
  it("reads the catalog's stored PascalCase prices as paid", () => {
    const stored = '[{"IsFree": false, "Currency": "NGN", "AmountMinor": 150000}]';
    expect(parsePrices(stored)).toEqual([{ currency: "NGN", amountMinor: 150000 }]);
    expect(pricingFromPrices(parsePrices(stored)!)).toEqual({
      kind: "paid",
      amountMinor: 150000,
      currency: "NGN",
    });
  });

  it("still reads camelCase prices", () => {
    expect(parsePrices('[{"currency":"usd","amountMinor":2400}]')).toEqual([
      { currency: "USD", amountMinor: 2400 },
    ]);
  });

  it("treats empty, free-flagged and zero prices as free", () => {
    expect(parsePrices("[]")).toEqual([]);
    expect(parsePrices('[{"IsFree": true, "Currency": "NGN", "AmountMinor": 0}]')).toEqual([]);
    expect(pricingFromPrices(parsePrices("[]")!)).toEqual({ kind: "free" });
  });

  it("returns null for unreadable JSON so nothing shows as free", () => {
    expect(parsePrices("not json")).toBeNull();
  });
});
