import { describe, expect, it } from "vitest";

import { migrateConsent, useCookiePreferences } from "./cookies";

const NONE = { essential: true, embeds: false, analytics: false };

describe("cookie choices saved before analytics was offered", () => {
  it("keeps the choice about embeds, and leaves analytics to be asked about", () => {
    const stored = { preferences: { ...NONE, embeds: true, analytics: true }, decidedAt: "then" };
    expect(migrateConsent(stored, 2)).toEqual({
      preferences: { ...NONE, embeds: true },
      decidedAt: "then",
      asked: ["embeds"],
    });
  });

  it("asks everything again when no choice was made, or it is older still", () => {
    const fresh = { preferences: NONE, decidedAt: null, asked: [] };
    expect(migrateConsent({ preferences: NONE, decidedAt: null }, 2)).toEqual(fresh);
    expect(migrateConsent({ marketing: true, decidedAt: "then" }, 1)).toEqual(fresh);
    expect(migrateConsent(undefined, 0)).toEqual(fresh);
  });
});

it("a choice about one category doesn't count as an answer about another", () => {
  useCookiePreferences.getState().decide({ embeds: true });
  expect(useCookiePreferences.getState().asked).toEqual(["embeds"]);
  expect(useCookiePreferences.getState().preferences.analytics).toBe(false);
  useCookiePreferences.getState().decide({ analytics: true });
  expect(useCookiePreferences.getState().asked).toEqual(["embeds", "analytics"]);
});
