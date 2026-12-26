import { describe, expect, it } from "vitest";

import { FLAGS, isOn } from "./flags";

describe("feature flags before the server answers", () => {
  it("counts a built-in flag as on, so its feature doesn't vanish", () => {
    expect(isOn(undefined, FLAGS.courseDiscussions)).toBe(true);
  });

  it("keeps creators' token pricing off until staff have turned it on", () => {
    expect(isOn(undefined, FLAGS.creatorTokenPricing)).toBe(false);
    expect(isOn([], FLAGS.creatorTokenPricing)).toBe(false);
    expect(isOn([FLAGS.creatorTokenPricing], FLAGS.creatorTokenPricing)).toBe(true);
  });
});
