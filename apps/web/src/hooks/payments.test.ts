import { describe, expect, it } from "vitest";

import type { CoursePurchase } from "./creators";
import type { TokenPurchase } from "./economy";
import { toPayments } from "./payments";
import type { PersonalInvoice } from "./plan";

const course = (extra: Partial<CoursePurchase> = {}): CoursePurchase => ({
  id: "c1",
  courseId: "k1",
  buyerOrgId: null,
  currency: "NGN",
  amountMinor: 250_000,
  vatMinor: 17_442,
  vatPercent: 7.5,
  status: "granted",
  failureMessage: null,
  createdAt: "2026-12-01T10:00:00Z",
  completedAt: "2026-12-01T10:05:00Z",
  receiptNumber: "DR-CP-1",
  ...extra,
});

const tokens = (extra: Partial<TokenPurchase> = {}): TokenPurchase => ({
  id: "t1",
  packCode: "T1",
  tokens: 500,
  currency: "NGN",
  amountMinor: 100_000,
  status: "paid",
  failureMessage: null,
  createdAt: "2026-12-03T10:00:00Z",
  completedAt: null,
  ...extra,
});

const invoice = (extra: Partial<PersonalInvoice> = {}): PersonalInvoice => ({
  id: "i1",
  number: 42,
  status: "paid",
  currency: "NGN",
  totalMinor: 650_000,
  periodStart: "2026-12-02",
  periodEnd: "2027-01-02",
  issuedAt: "2026-12-02T10:00:00Z",
  paidAt: "2026-12-02T10:01:00Z",
  ...extra,
});

describe("toPayments", () => {
  it("lists courses, plans and tokens together, newest first", () => {
    const rows = toPayments([course()], [tokens()], [invoice()]);
    expect(rows.map((r) => [r.kind, r.status])).toEqual([
      ["tokens", "paid"],
      ["plan", "paid"],
      ["course", "paid"],
    ]);
    expect(rows[2]).toMatchObject({ vatMinor: 17_442, vatPercent: 7.5, receiptNumber: "DR-CP-1" });
    // From a service that doesn't say.
    expect(rows[0]).toMatchObject({ vatMinor: 0, vatPercent: 0, at: "2026-12-03T10:00:00Z" });
  });

  it("leaves out an organization's purchases and invoices nobody pays", () => {
    const rows = toPayments(
      [course({ buyerOrgId: "org" })],
      [],
      [invoice({ status: "void" }), invoice({ status: "noCharge" }), invoice({ totalMinor: 0 })],
    );
    expect(rows).toEqual([]);
  });

  it.each([
    ["open", "pending"],
    ["uncollectible", "declined"],
    ["refunded", "refunded"],
  ] as const)("shows an %s invoice as %s", (status, shown) => {
    expect(toPayments([], [], [invoice({ status })])[0]?.status).toBe(shown);
  });
});
