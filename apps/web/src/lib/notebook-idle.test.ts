import { describe, expect, it } from "vitest";

import { idleMinutesLeft, shouldBeat } from "./notebook-idle";

const untouched = { waiting: false, busy: false, lastActive: 100, lastBeat: 200 };

describe("shouldBeat", () => {
  it("stays quiet for an open tab nobody has touched since the last beat", () => {
    expect(shouldBeat(untouched)).toBe(false);
  });

  it("beats after activity, while code runs, and while waiting in line", () => {
    expect(shouldBeat({ ...untouched, lastActive: 201 })).toBe(true);
    expect(shouldBeat({ ...untouched, busy: true })).toBe(true);
    expect(shouldBeat({ ...untouched, waiting: true })).toBe(true);
  });
});

describe("idleMinutesLeft", () => {
  it("says nothing until two minutes before", () => {
    expect(idleMinutesLeft(null, 0)).toBeNull();
    expect(idleMinutesLeft(120_001, 0)).toBeNull();
  });

  it("counts down in whole minutes and never shows zero", () => {
    expect(idleMinutesLeft(120_000, 0)).toBe(2);
    expect(idleMinutesLeft(60_000, 0)).toBe(1);
    expect(idleMinutesLeft(0, 30_000)).toBe(1);
  });
});
