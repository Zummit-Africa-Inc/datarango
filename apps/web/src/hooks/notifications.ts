"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";
import { toast } from "@datarango/ui";
import type { NotificationPriority } from "@datarango/realtime";

/**
 * The in-app notification inbox.
 *
 * platform.notification has had `list_inbox`, `unread_count`, `mark_read` and
 * `mark_all_read` behind gateway routes for a long time and **nothing in the web
 * app called any of them** — every in-app notification the platform has ever
 * written was unreadable in the product. Same shape as the media module before
 * its UI landed.
 *
 * User-scoped under RLS, so `orgScoped: false`: an inbox belongs to the person
 * and never varies by which org they are looking at.
 */

export interface InboxEntry {
  id: string;
  /** Which notification this is — e.g. `course.published`. Drives the copy below. */
  template: string;
  category: string;
  priority?: NotificationPriority;
  /** Template-specific fields. Shape varies by template, so it is read defensively. */
  payload: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
}

export interface InboxPage {
  items: InboxEntry[];
  /**
   * Opaque keyset cursor. Never construct one — a tampered cursor decodes to
   * nothing and restarts from the top, which is harmless but not useful.
   */
  nextCursor: string | null;
  /**
   * Rides along with the page rather than being derived by subtracting what was
   * just read: a notification arriving between two calls makes the arithmetic
   * wrong, and this is exactly when the badge is most likely to be stale.
   */
  unreadCount: number;
}

const INBOX = ["platform-inbox"];

export const useInbox = (limit = 30) =>
  useApi.query<InboxPage>([...INBOX, String(limit)], "/platform/notifications", {
    orgScoped: false,
    params: { limit },
    staleTime: 0,
  });

export const useUnreadCount = () =>
  useApi.query<{ unreadCount: number }>(
    [...INBOX, "unread"],
    "/platform/notifications/unread-count",
    { orgScoped: false, staleTime: 0 },
  );

/** Marks specific notifications read. Idempotent — re-reading one changes nothing. */
export const useMarkRead = () =>
  useApi.mutation<{ ids: string[] }, { unreadCount: number }>("/platform/notifications/read", {
    invalidates: [INBOX],
    toast: { success: undefined },
  });

export const useMarkAllRead = () => {
  const t = useTranslations("settings");
  return useApi.mutation<void, { unreadCount: number }>("/platform/notifications/read-all", {
    invalidates: [INBOX],
    toast: { success: t("toast.allCaughtUp") },
  });
};

// ── Preferences ────────────────────────────────────────────────────────────

/**
 * Channels a preference addresses. `push` is one switch per category for every
 * device — browsers and phones alike; each device turns push on for itself.
 */
export type PreferenceChannel = "email" | "inApp" | "push";

export interface NotificationPreference {
  category: string;
  channel: PreferenceChannel;
  enabled: boolean;
}

const PREFERENCES = ["platform-notification-preferences"];

/**
 * The caller's opt-outs. Security mail (verification, password resets) is not
 * in the list: it cannot be turned off, by design.
 */
export const useNotificationPreferences = () =>
  useApi.query<{ preferences: NotificationPreference[] }>(
    PREFERENCES,
    "/platform/notifications/preferences",
    { orgScoped: false },
  );

export const useSetNotificationPreferences = () => {
  const t = useTranslations("settings");
  return useApi.mutation<
    { preferences: NotificationPreference[] },
    { preferences: NotificationPreference[] }
  >("/platform/notifications/preferences", {
    method: "PUT",
    invalidates: [PREFERENCES],
    toast: { success: t("toast.preferencesSaved") },
  });
};

/** none, pending (confirmation link sent) or subscribed. */
export type NewsletterStatus = "none" | "pending" | "subscribed";

const NEWSLETTER = ["platform-newsletter"];

/** The caller's newsletter subscription, by their account email. */
export const useNewsletter = () =>
  useApi.query<{ status: NewsletterStatus }>(NEWSLETTER, "/platform/newsletter", {
    orgScoped: false,
  });

/** Turning it on sends a confirmation link (double opt-in); turning it off is immediate. */
export const useSetNewsletter = () => {
  const t = useTranslations("settings");
  return useApi.mutation<{ subscribed: boolean }, { status: NewsletterStatus }>(
    "/platform/newsletter",
    {
      method: "PUT",
      invalidates: [NEWSLETTER],
      onSuccess: (data) =>
        toast.success(
          data.status === "none" ? t("toast.newsletterOff") : t("toast.newsletterPending"),
        ),
    },
  );
};
