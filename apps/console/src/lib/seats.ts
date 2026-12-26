import type { SeatHolding } from "@/hooks/billing";
import type { OrgMember } from "@/hooks/orgs";

/** Current members with no seat, longest-standing first. */
export const unseatedMembers = (members: OrgMember[], holdings: SeatHolding[]): OrgMember[] => {
  const seated = new Set(holdings.map((h) => h.userId));
  return members
    .filter((m) => m.active && !seated.has(m.userId))
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
};
