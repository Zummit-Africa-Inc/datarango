"use client";

import Link from "next/link";
import { Bell, Check, CheckCheck } from "lucide-react";

import {
  NOTIFICATION_CATEGORY_LABEL,
  isLoud,
  notificationCopy,
  useInbox,
  useMarkAllNotificationsRead,
  useMarkNotificationsRead,
  useUnreadCount,
  type InboxEntry,
} from "@datarango/realtime";
import {
  Badge,
  Button,
  EmptyState,
  PageLayout,
  Skeleton,
  TabList,
  listParam,
  useListParams,
} from "@datarango/ui";

type Tab = "all" | "unread" | "read";
const TABS: Tab[] = ["all", "unread", "read"];

const TAB_LABELS: Record<Tab, string> = {
  all: "All",
  unread: "Unread",
  read: "Read",
};

/**
 * The full inbox: every notification, newest first, with All / Unread / Read
 * tabs, mark one or all as read, and older pages on demand.
 *
 * The inbox is keyset-paginated (an opaque cursor), so there are no page
 * numbers: "Load older" fetches the next page. The server has no read-state
 * filter, so Unread and Read filter what has been loaded; the Unread count is
 * the server's total, not the loaded subset.
 */
export function NotificationList() {
  const { params, set } = useListParams({ tab: listParam.oneOf(TABS, "all") });
  const { tab } = params;

  const inbox = useInbox();
  const { data: unread } = useUnreadCount();
  const markRead = useMarkNotificationsRead();
  const markAllRead = useMarkAllNotificationsRead();

  const entries = inbox.items;
  const unreadCount = unread?.unreadCount ?? entries.filter((e) => !e.readAt).length;
  const shown =
    tab === "unread"
      ? entries.filter((e) => !e.readAt)
      : tab === "read"
        ? entries.filter((e) => e.readAt)
        : entries;

  const read = (entry: InboxEntry) => {
    if (!entry.readAt) markRead.mutate({ ids: [entry.id] });
  };

  return (
    <PageLayout
      title="Notifications"
      subtitle="Course approvals, certificates, levels and badges."
      actions={
        unreadCount > 0
          ? [
              <Button
                key="read-all"
                size="sm"
                variant="outline"
                disabled={markAllRead.isPending}
                onClick={() => markAllRead.mutate()}
              >
                <CheckCheck className="size-4" />
                Mark all as read
              </Button>,
            ]
          : []
      }
    >
      <div>
        <TabList
          activeTab={tab}
          onTabChange={(next) => set({ tab: next as Tab })}
          tabs={TABS.map((value) => ({
            value: value,
            label: (
              <>
                {TAB_LABELS[value]}
                {value === "unread" && unreadCount > 0 && (
                  <span className="text-foreground-subtle ml-1.5 font-mono text-xs">
                    {unreadCount}
                  </span>
                )}
              </>
            ),
          }))}
        />
      </div>

      <div className="mt-4">
        {inbox.isPending ? (
          <Skeleton skeleton="list" count={6} />
        ) : shown.length === 0 && !inbox.hasNextPage ? (
          <EmptyState
            icon={Bell}
            title={
              tab === "unread"
                ? "You're all caught up"
                : tab === "read"
                  ? "Nothing read yet"
                  : "Nothing here yet"
            }
            hint={
              tab === "unread"
                ? "No unread notifications."
                : "You'll hear about course approvals, certificates, levels and badges here."
            }
          />
        ) : (
          <ul className="border-hairline bg-card divide-hairline divide-y rounded-xs border">
            {shown.map((entry) => (
              <NotificationRow
                key={entry.id}
                entry={entry}
                marking={markRead.isPending && !!markRead.variables?.ids.includes(entry.id)}
                onRead={() => read(entry)}
              />
            ))}
            {shown.length === 0 && (
              <li className="text-muted-foreground px-4 py-6 text-center text-sm">
                None in what&apos;s loaded. Load older notifications to see more.
              </li>
            )}
          </ul>
        )}

        {inbox.hasNextPage && (
          <div className="mt-3 flex justify-center">
            <Button
              size="sm"
              variant="ghost"
              disabled={inbox.isFetchingNextPage}
              onClick={() => inbox.fetchNextPage()}
            >
              {inbox.isFetchingNextPage ? "Loading…" : "Load older notifications"}
            </Button>
          </div>
        )}
      </div>
    </PageLayout>
  );
}

function NotificationRow({
  entry,
  marking,
  onRead,
}: {
  entry: InboxEntry;
  marking: boolean;
  onRead: () => void;
}) {
  const copy = notificationCopy(entry);
  const unread = !entry.readAt;

  const text = (
    <>
      <p className={unread ? "text-ink text-sm font-medium" : "text-ink text-sm"}>{copy.title}</p>
      {copy.body && <p className="text-muted-foreground mt-0.5 text-sm">{copy.body}</p>}
      <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
        <time dateTime={entry.createdAt} title={new Date(entry.createdAt).toLocaleString()}>
          {timeAgo(entry.createdAt)}
        </time>
        <span>{NOTIFICATION_CATEGORY_LABEL[entry.category] ?? "General"}</span>
        {isLoud(entry.priority) && (
          <Badge appearance="soft" tone={entry.priority === "urgent" ? "danger" : "warning"}>
            {entry.priority === "urgent" ? "Urgent" : "Important"}
          </Badge>
        )}
      </p>
    </>
  );

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span
        className={
          unread
            ? "bg-primary-500 mt-1.5 size-2 shrink-0 rounded-full"
            : "mt-1.5 size-2 shrink-0 rounded-full bg-transparent"
        }
        aria-label={unread ? "Unread" : "Read"}
      />
      {/* Opening a notification counts as reading it. */}
      {copy.href ? (
        <Link href={copy.href} onClick={onRead} className="group min-w-0 flex-1">
          {text}
        </Link>
      ) : (
        <div className="min-w-0 flex-1">{text}</div>
      )}
      {unread && (
        <Button
          size="sm"
          variant="ghost"
          disabled={marking}
          onClick={onRead}
          aria-label={`Mark "${copy.title}" as read`}
        >
          <Check className="size-4" />
          Mark as read
        </Button>
      )}
    </li>
  );
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "5 minutes ago", "yesterday"; a date once it's more than a week old. */
function timeAgo(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return relative.format(seconds, "second");
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return relative.format(Math.round(seconds / 3600), "hour");
  if (abs < 7 * 86_400) return relative.format(Math.round(seconds / 86_400), "day");
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
