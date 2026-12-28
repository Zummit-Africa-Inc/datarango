import { describe, expect, it } from "vitest";

import { contentTypeFor, formatBytes, slugify } from "./arena";
import { flagReach } from "./flags";
import { auditParams, orgState, toMinor, type PlatformOrg } from "./operations";
import { accountState, blockedBy, conflictsIn, orgsRunBy, signInMethods } from "./people";
import { purchasesOf, type PersonBilling } from "./person-billing";

describe("toMinor", () => {
  it("turns a typed price into minor units without rounding errors", () => {
    expect(toMinor("12500")).toBe(1_250_000);
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor(" .5 ")).toBe(50);
    expect(toMinor("0")).toBe(0);
  });

  it("refuses anything that is only partly a number", () => {
    for (const typed of ["", " ", ".", "1.250.000", "12,500", "-5", "5 each", "1e3"])
      expect(toMinor(typed), typed).toBeNull();
  });
});

describe("separation of duties", () => {
  const rule = { id: "r1", first: "a:pay", second: "a:approve", reason: "fraud" } as never;

  it("finds a rule only when both sides are held", () => {
    expect(conflictsIn([rule], ["a:pay", "a:approve", "b"])).toEqual([rule]);
    expect(conflictsIn([rule], ["a:pay"])).toEqual([]);
  });

  it("blocks the other side of whichever is selected", () => {
    expect([...blockedBy([rule], ["a:pay"]).keys()]).toEqual(["a:approve"]);
    expect([...blockedBy([rule], ["a:approve"]).keys()]).toEqual(["a:pay"]);
    // Both held already: neither is locked, so one can be taken off.
    expect(blockedBy([rule], ["a:pay", "a:approve"]).size).toBe(0);
  });
});

describe("where an account or organization stands", () => {
  const org = (extra: Partial<PlatformOrg>) => orgState(extra as PlatformOrg);

  it("puts deletion before suspension", () => {
    const at = "2026-01-01T00:00:00Z";
    expect(org({})).toBe("active");
    expect(org({ suspendedAt: at })).toBe("suspended");
    expect(org({ suspendedAt: at, deletionScheduledFor: at })).toBe("deleting");
    expect(org({ suspendedAt: at, deletionScheduledFor: at, deletedAt: at })).toBe("deleted");
  });

  it("says why an account is out of use", () => {
    const at = "2026-01-01T00:00:00Z";
    expect(accountState({ deactivatedAt: null, hold: null })).toBe("Active");
    expect(accountState({ deactivatedAt: at, hold: "banned" })).toBe("Banned");
    expect(accountState({ deactivatedAt: at, hold: null })).toBe("Suspended");
    expect(accountState({ deactivatedAt: at, deletedAt: at, hold: "closed" })).toBe("Erased");
  });

  it("lists only organizations someone runs now", () => {
    const row = (name: string, role: string, active = true) => ({
      orgId: name,
      name,
      role,
      active,
      orgSuspended: false,
    });
    const orgs = [row("a", "owner"), row("b", "admin", false), row("c", "member")];
    expect(orgsRunBy({ orgs }).map((o) => o.name)).toEqual(["a"]);
  });

  it("lists the ways to sign in", () => {
    expect(signInMethods({ hasPassword: true, socialLogins: ["google"] } as never)).toBe(
      "Password, Google",
    );
    expect(signInMethods({ hasPassword: false, socialLogins: [] } as never)).toBe("None");
  });
});

describe("purchasesOf", () => {
  const billing: PersonBilling = {
    subscription: null,
    invoices: [
      {
        id: "i1",
        number: 7,
        status: "paid",
        currency: "NGN",
        totalMinor: 5000,
        issuedAt: "2026-03-01",
      },
      {
        id: "i2",
        number: 8,
        status: "noCharge",
        currency: "NGN",
        totalMinor: 0,
        issuedAt: "2026-04-01",
      },
    ],
    courses: [
      {
        id: "c1",
        courseId: "x",
        currency: "NGN",
        amountMinor: 900,
        status: "granted",
        createdAt: "2026-02-01",
      },
      {
        id: "c2",
        courseId: "y",
        currency: "NGN",
        amountMinor: 900,
        status: "refunded",
        createdAt: "2026-01-01",
      },
    ],
    tokens: [
      {
        id: "t1",
        tokens: 100,
        currency: "NGN",
        amountMinor: 300,
        status: "declined",
        createdAt: "2026-05-01",
      },
    ],
    partialRefunds: [
      { id: "i1", kind: "plan", amountMinor: 100, currency: "NGN", createdAt: "2026-03-02" },
      { id: "i1", kind: "plan", amountMinor: 50, currency: "NGN", createdAt: "2026-03-03" },
      { id: "i1", kind: "course", amountMinor: 999, currency: "NGN", createdAt: "2026-03-03" },
    ],
    history: [],
  };
  const byId = Object.fromEntries(purchasesOf(billing).map((p) => [p.id, p]));

  it("lists the newest first and leaves out invoices for nothing", () => {
    expect(purchasesOf(billing).map((p) => p.id)).toEqual(["t1", "i1", "c1", "c2"]);
  });

  it("offers a refund only for money that was taken", () => {
    expect(byId.i1?.canRefund).toBe(true);
    expect(byId.c1?.canRefund).toBe(true);
    expect(byId.c2?.canRefund).toBe(false);
    expect(byId.t1?.canRefund).toBe(false);
  });

  it("adds up what already went back for that purchase alone", () => {
    expect(byId.i1?.returnedMinor).toBe(150);
    expect(byId.c1?.returnedMinor).toBe(0);
  });

  it("copes with a service that does not send partial refunds", () => {
    const [first] = purchasesOf({ ...billing, tokens: [], partialRefunds: undefined });
    expect(first?.returnedMinor).toBe(0);
  });
});

describe("flagReach", () => {
  const org = (id: string) => ({ id, name: id });
  const flag = { enabled: true, rolloutPercent: 0, orgs: [], excludedOrgs: [] };

  it("says who a flag is on for", () => {
    expect(flagReach({ ...flag, enabled: false, rolloutPercent: 100 })).toBe("Off for everyone");
    expect(flagReach({ ...flag, rolloutPercent: 100, excludedOrgs: [org("a")] })).toBe(
      "On for everyone, except 1 organization",
    );
    expect(flagReach({ ...flag, rolloutPercent: 5, orgs: [org("a"), org("b")] })).toBe(
      "On for 5% of people and 2 organizations",
    );
    expect(flagReach(flag)).toBe("On, but reaches nobody yet");
  });
});

describe("dataset files and the audit log", () => {
  it("knows a file by its last extension, in any case", () => {
    expect(contentTypeFor("Train.CSV")).toBe("text/csv");
    expect(contentTypeFor("data.csv.gz")).toBe("application/gzip");
    expect(contentTypeFor("run.exe")).toBeNull();
    expect(formatBytes(1536)).toBe("1.5 KB");
  });

  it("makes a web address from a title", () => {
    expect(slugify("  Lagos: House Prices! ")).toBe("lagos-house-prices");
    expect(slugify("x".repeat(100))).toHaveLength(80);
    expect(slugify(`${"x".repeat(79)} more`)).toBe("x".repeat(79));
  });

  it("leaves empty filters out of the request", () => {
    expect(auditParams({ category: "", orgId: "", q: "" })).toEqual({ take: 50 });
  });
});
