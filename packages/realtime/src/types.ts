/**
 * The in-app inbox wire types, matching the platform module's projection.
 *
 * `payload` is deliberately unstructured here: the server hands over the
 * event's own fields untouched, and each template's copy narrows it in
 * `notification-copy.ts`. Typing it as a union of every known template would
 * mean a new server-side template is a compile error in the client before it is
 * a missing copy entry — the wrong order, since the notification should still
 * render.
 */
/** How much a notification matters; high and urgent stand out in the inbox. */
export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export const NOTIFICATION_CATEGORY_LABEL: Record<string, string> = {
  security: "Security",
  system: "System",
  billing: "Billing",
  general: "Learning",
  grading: "Grading",
  gamification: "Achievements",
  discussions: "Discussions",
  marketing: "News",
};

/** Whether to draw attention to a notification. */
export const isLoud = (priority: NotificationPriority | undefined) =>
  priority === "high" || priority === "urgent";

export interface InboxEntry {
  id: string;
  template: string;
  category: string;
  /** Send order and prominence. Absent from servers older than the field. */
  priority?: NotificationPriority;
  payload: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
}

/** One page of the inbox, plus the badge count for the whole inbox. */
export interface InboxPage {
  items: InboxEntry[];
  nextCursor: string | null;
  unreadCount: number;
}

export interface UnreadCount {
  unreadCount: number;
}

export interface MarkReadResult {
  marked: number;
  unreadCount: number;
}
