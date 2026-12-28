import { describe, expect, it } from "vitest";

import { awaitingPrizeApproval } from "@/hooks/arena";
import type { SeatHolding } from "@/hooks/billing";
import { memberLabel, memberStatus, permissionGroup, type OrgMember } from "@/hooks/orgs";

import { unseatedMembers } from "./seats";

const member = (userId: string, extra: Partial<OrgMember> = {}): OrgMember => ({
  userId,
  role: "member",
  joinedAt: "2026-01-01T00:00:00Z",
  active: true,
  suspended: false,
  displayName: null,
  email: null,
  ...extra,
});
const seat = (userId: string) => ({ userId }) as SeatHolding;

describe("members", () => {
  it("counts someone removed as removed, even if they were suspended first", () => {
    expect(memberStatus(member("a"))).toBe("active");
    expect(memberStatus(member("a", { suspended: true }))).toBe("suspended");
    expect(memberStatus(member("a", { suspended: true, active: false }))).toBe("removed");
  });

  it("names a member by name, then email, then a short id", () => {
    expect(memberLabel(member("a", { displayName: "Ama", email: "ama@x.test" }))).toBe("Ama");
    expect(memberLabel(member("a", { displayName: "  ", email: "ama@x.test" }))).toBe("ama@x.test");
    expect(memberLabel(member("12345678-aaaa"))).toBe("12345678…");
  });

  it("groups a permission by its area", () => {
    expect(permissionGroup("org.billing.view")).toBe("billing");
    expect(permissionGroup("odd")).toBe("other");
  });
});

describe("unseatedMembers", () => {
  it("lists current members without a seat, longest-standing first", () => {
    const members = [
      member("new", { joinedAt: "2026-05-01T00:00:00Z" }),
      member("seated"),
      member("gone", { active: false }),
      member("old", { joinedAt: "2025-05-01T00:00:00Z" }),
    ];
    expect(unseatedMembers(members, [seat("seated")]).map((m) => m.userId)).toEqual(["old", "new"]);
  });
});

describe("awaitingPrizeApproval", () => {
  it("holds back only cash prizes staff have not approved", () => {
    const cash = { kind: "cash" } as never;
    expect(awaitingPrizeApproval({ prize: cash, prizeApproval: null } as never)).toBe(true);
    expect(
      awaitingPrizeApproval({ prize: cash, prizeApproval: { status: "rejected" } } as never),
    ).toBe(true);
    expect(
      awaitingPrizeApproval({ prize: cash, prizeApproval: { status: "approved" } } as never),
    ).toBe(false);
    expect(awaitingPrizeApproval({ prize: { kind: "tokens" } } as never)).toBe(false);
  });
});
