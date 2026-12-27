import { describe, expect, it } from "vitest";

import { SUB_TAB_PARAM, readTabParam, withTabParam } from "./use-tab-param";

const TABS = ["overview", "invoices", "plan"] as const;

describe("readTabParam", () => {
  it("reads the tab the URL names", () => {
    expect(readTabParam("?tab=invoices", TABS, "overview")).toBe("invoices");
  });

  it("falls back when the URL names no tab, or one that does not exist", () => {
    expect(readTabParam("", TABS, "overview")).toBe("overview");
    expect(readTabParam("?tab=", TABS, "overview")).toBe("overview");
    expect(readTabParam("?tab=nonsense", TABS, "overview")).toBe("overview");
  });

  it("reads its own key and ignores the others", () => {
    expect(readTabParam("?tab=plan&status=invoices", TABS, "overview", "status")).toBe("invoices");
  });
});

describe("withTabParam", () => {
  it("sets the tab and keeps the rest of the URL", () => {
    expect(withTabParam("https://app.test/billing?q=a#top", "invoices", "overview")).toBe(
      "https://app.test/billing?q=a&tab=invoices#top",
    );
  });

  it("drops the key for the default tab", () => {
    expect(withTabParam("https://app.test/billing?tab=invoices&q=a", "overview", "overview")).toBe(
      "https://app.test/billing?q=a",
    );
  });
});

describe("secondary tabs", () => {
  const at = "https://app.test/learners/1?tab=invoices&view=paid";

  it("are dropped when another main tab opens", () => {
    expect(withTabParam(at, "plan", "overview")).toBe("https://app.test/learners/1?tab=plan");
    expect(withTabParam(at, "overview", "overview")).toBe("https://app.test/learners/1");
  });

  it("stay when the main tab is pressed again", () => {
    expect(withTabParam(at, "invoices", "overview")).toBe(at);
  });

  it("change without touching the main tab", () => {
    expect(withTabParam(at, "due", "all", SUB_TAB_PARAM)).toBe(
      "https://app.test/learners/1?tab=invoices&view=due",
    );
    expect(withTabParam(at, "all", "all", SUB_TAB_PARAM)).toBe(
      "https://app.test/learners/1?tab=invoices",
    );
  });
});
