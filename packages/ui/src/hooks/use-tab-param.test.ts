import { describe, expect, it } from "vitest";

import { readTabParam, withTabParam } from "./use-tab-param";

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
