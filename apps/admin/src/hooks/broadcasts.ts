"use client";

import { useApi } from "@datarango/api";

/**
 * Broadcasts: one message to many users over email, in-app and push. Sending
 * needs notifications:broadcasts:send; the history needs ...:view. The
 * platform resolves the audience when it's sent and delivers in the
 * background, so a broadcast's progress grows after it's created.
 */

export type BroadcastAudience =
  "all" | "learners" | "creators" | "org_admins" | "org_members" | "users";

export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export const AUDIENCE_LABEL: Record<BroadcastAudience, string> = {
  all: "Everyone",
  learners: "Learners",
  creators: "Creators",
  org_admins: "Organization admins",
  org_members: "Members of organizations",
  users: "Specific people",
};

/** Categories staff can send in; security, system and billing can't be muted. */
export const BROADCAST_CATEGORIES = [
  { value: "system", label: "System", mandatory: true },
  { value: "security", label: "Security", mandatory: true },
  { value: "billing", label: "Billing", mandatory: true },
  { value: "general", label: "Learning", mandatory: false },
  { value: "marketing", label: "News", mandatory: false },
] as const;

export const PRIORITY_LABEL: Record<NotificationPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

/** Mirrors the platform: mandatory categories are high, news is low. */
export const defaultPriority = (category: string): NotificationPriority =>
  ["system", "security", "billing"].includes(category)
    ? "high"
    : category === "marketing"
      ? "low"
      : "normal";

export interface BroadcastInput {
  audience: BroadcastAudience;
  orgIds?: string[];
  userIds?: string[];
  email: boolean;
  inApp: boolean;
  push: boolean;
  category: string;
  priority: NotificationPriority;
  title: string;
  body: string;
  link?: string;
}

export interface Broadcast {
  id: string;
  sentBy: string;
  audience: BroadcastAudience;
  audienceDetail: { orgIds: string[]; userIds: string[] };
  email: boolean;
  inApp: boolean;
  push: boolean;
  category: string;
  priority: NotificationPriority;
  title: string;
  body: string;
  link: string | null;
  status: "queued" | "sending" | "sent";
  recipientCount: number;
  processedCount: number;
  createdAt: string;
  completedAt: string | null;
}

const BROADCASTS = ["staff-broadcasts"];

export const useBroadcasts = (page: number, enabled = true) =>
  useApi.query<{ items: Broadcast[]; total: number; page: number; pageSize: number }>(
    [...BROADCASTS, String(page)],
    "/staff/broadcasts",
    {
      orgScoped: false,
      enabled,
      params: { page, pageSize: 25 },
      // Watch progress only while something is still going out.
      refetchInterval: (data) => (data?.items.some((b) => b.status !== "sent") ? 3000 : false),
    },
  );

export const usePreviewBroadcast = () =>
  useApi.mutation<Pick<BroadcastInput, "audience" | "orgIds" | "userIds">, { recipients: number }>(
    "/staff/broadcasts/preview",
    {},
  );

export const useSendBroadcast = () =>
  useApi.mutation<BroadcastInput, { broadcast: Broadcast }>("/staff/broadcasts", {
    invalidates: [BROADCASTS],
    toast: { success: "Broadcast is on its way" },
  });
