import { describe, expect, it } from "vitest";

import { reportedReferrer, reportedTitle, reportedUrl } from "./analytics";

const SITE = "https://app.test";

describe("what Google Analytics is told", () => {
  it.each([
    ["/pricing", "/pricing"],
    ["/dashboard/courses/42", "/dashboard/courses/42"],
    ["/invite/secret", "/invite/[private]"],
    ["/creator-invite/secret", "/creator-invite/[private]"],
    ["/verify/DR-123", "/verify/[private]"],
    ["/reset-password?token=secret", "/reset-password"],
    ["/signup?invite=secret&email=ada%40x.test", "/signup"],
    ["/dashboard/search?q=my+words#part", "/dashboard/search"],
    [
      "/pricing?utm_source=news&token=x&utm_campaign=may",
      "/pricing?utm_source=news&utm_campaign=may",
    ],
  ])("%s is reported as %s", (from, to) => {
    expect(reportedUrl(SITE + from)).toBe(SITE + to);
  });

  it("cleans a referrer of ours, and leaves another site's", () => {
    expect(reportedReferrer(`${SITE}/invite/secret`, SITE)).toBe(`${SITE}/invite/[private]`);
    expect(reportedReferrer("https://news.test/a?b=1", SITE)).toBe("https://news.test/a?b=1");
    expect(reportedReferrer("", SITE)).toBe("");
  });

  it("hides a private page's title, which can hold a name", () => {
    expect(reportedTitle("/verify/DR-1", "Ada's certificate")).toBe("/verify/[private]");
    expect(reportedTitle("/pricing", "Pricing")).toBe("Pricing");
  });
});
