"use client";

import { useStaffPermission } from "@datarango/auth";
import { useApi } from "@datarango/api";

/**
 * What's waiting on this staff member: one entry per work queue they're
 * allowed to act on. A queue they lack the permission for is never fetched,
 * so nobody is alerted about work they can't do.
 *
 * Counts come from the queues' own endpoints and refresh every minute. The
 * review queue reads at most a page of 100, so it shows "100+" beyond that.
 */
export interface AttentionItem {
  href: string;
  label: string;
  description: string;
  count: number;
  /** The count is a lower bound (a capped page). */
  more: boolean;
}

const POLL = 60_000;
const REVIEW_PAGE = 100;

export const useStaffAttention = (): { items: AttentionItem[]; total: number } => {
  const canReview = useStaffPermission("creator:courses:approve");
  const canApprovePrizes = useStaffPermission("arena:prizes:approve");
  const canPay = useStaffPermission("arena:prizes:payout");
  const canPayCreators = useStaffPermission("creator:payouts:pay");
  const canSeeDeliveries = useStaffPermission("notifications:deliveries:view");

  const review = useApi.query<unknown[]>(["staff-attention", "review"], "/learning/review/queue", {
    orgScoped: false,
    enabled: canReview,
    refetchInterval: POLL,
    params: { page: 1, pageSize: REVIEW_PAGE },
  });
  const prizes = useApi.query<{ competitions: unknown[] }>(
    ["staff-attention", "prize-reviews"],
    "/staff/arena/prize-reviews?status=pending",
    { orgScoped: false, enabled: canApprovePrizes, refetchInterval: POLL },
  );
  const payouts = useApi.query<{ payouts: unknown[] }>(
    ["staff-attention", "payouts"],
    "/staff/arena/prize-payouts?status=owed",
    { orgScoped: false, enabled: canPay, refetchInterval: POLL },
  );
  const creatorPayouts = useApi.query<{ total: number }>(
    ["staff-attention", "creator-payouts"],
    "/staff/creator-payouts",
    {
      orgScoped: false,
      enabled: canPayCreators,
      refetchInterval: POLL,
      params: { status: "open", page: 1, pageSize: 1 },
    },
  );
  const dead = useApi.query<{ total: number }>(
    ["staff-attention", "dead"],
    "/platform/notifications/dead",
    {
      orgScoped: false,
      enabled: canSeeDeliveries,
      refetchInterval: POLL,
      params: { page: 1, pageSize: 1 },
    },
  );

  const reviewCount = review.data?.length ?? 0;
  const items: AttentionItem[] = [
    canReview && {
      href: "/review",
      label: "Courses to review",
      description: "Submitted courses waiting on a publish decision.",
      count: reviewCount,
      more: reviewCount >= REVIEW_PAGE,
    },
    canApprovePrizes && {
      href: "/prize-approvals",
      label: "Cash prizes to approve",
      description: "Competitions that can't open until their prize money is approved.",
      count: prizes.data?.competitions.length ?? 0,
      more: false,
    },
    canPay && {
      href: "/prize-payouts",
      label: "Prize money owed",
      description: "Winners waiting to be paid.",
      count: payouts.data?.payouts.length ?? 0,
      more: false,
    },
    canPayCreators && {
      href: "/creator-payouts",
      label: "Creators waiting to be paid",
      description: "Withdrawals creators asked for.",
      count: creatorPayouts.data?.total ?? 0,
      more: false,
    },
    canSeeDeliveries && {
      href: "/notifications",
      label: "Failed notifications",
      description: "Emails and pushes that gave up and can be retried.",
      count: dead.data?.total ?? 0,
      more: false,
    },
  ].filter((i): i is AttentionItem => !!i && i.count > 0);

  return { items, total: items.reduce((sum, i) => sum + i.count, 0) };
};
