import { describe, expect, it } from "vitest";

import {
  allocate,
  defaultSplit,
  prizeDraftFrom,
  prizeDraftProblem,
  prizeInputFrom,
  emptyPrizeDraft,
} from "./competition-prize";

// The same cases as arena's PrizeRulesTests: the preview must match what the server stores.
describe("defaultSplit", () => {
  it.each([
    [1, [100]],
    [2, [62, 38]],
    [3, [50, 30, 20]],
    [5, [39, 24, 16, 12, 9]],
  ])("%i places", (places, expected) => {
    expect(defaultSplit(places)).toEqual(expected);
  });

  it("adds up to 100 without inverting, up to 20 places", () => {
    for (let n = 1; n <= 20; n++) {
      const split = defaultSplit(n);
      expect(split.reduce((a, b) => a + b, 0)).toBe(100);
      split.forEach((p, i) => {
        expect(p).toBeGreaterThan(0);
        if (i > 0) expect(p).toBeLessThanOrEqual(split[i - 1]!);
      });
    }
  });
});

describe("allocate", () => {
  it("gives the rounding remainder to first place", () => {
    expect(allocate(1001, [50, 30, 20])).toEqual([501, 300, 200]);
  });
});

describe("prize drafts", () => {
  it("sends cash in minor units with the default split", () => {
    const draft = { ...emptyPrizeDraft(), kind: "cash" as const, currency: "NGN", total: 1000 };
    expect(prizeInputFrom(draft)).toEqual({
      kind: "cash",
      currency: "NGN",
      allocation: "split",
      total: 100000,
      places: 3,
      splitPercents: [50, 30, 20],
    });
  });

  it("round-trips a custom split and flags bad ones", () => {
    const draft = prizeDraftFrom({
      kind: "token",
      currency: null,
      allocation: "split",
      total: 1000,
      splitPercents: [70, 30],
      amounts: [700, 300],
    });
    expect(draft.percents).toEqual([70, 30]);
    expect(prizeDraftProblem(draft)).toBeNull();
    expect(prizeDraftProblem({ ...draft, percents: [30, 70] })).toBe("order");
    expect(prizeDraftProblem({ ...draft, percents: [60, 30] })).toBe("splitSum");
    expect(prizeDraftProblem({ ...draft, allocation: "manual", amounts: [100, 0] })).toBe(
      "amounts",
    );
  });
});
