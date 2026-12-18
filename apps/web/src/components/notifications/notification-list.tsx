"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Bell, Check, CheckCheck } from "lucide-react";

import {
  isLoud,
  useCategoryLabel,
  useNotificationCopy,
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
  const t = useTranslations("notifications");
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
      title={t("page.title")}
      subtitle={t("page.subtitle")}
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
                {t("markAllRead")}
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
                {t(`page.tabs.${value}`)}
                {value === "unread" && unreadCount > 0 && (
                  <span className="text-foreground-subtle ms-1.5 font-mono text-xs">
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
                ? t("page.empty.unread")
                : tab === "read"
                  ? t("page.empty.read")
                  : t("page.empty.all")
            }
            hint={tab === "unread" ? t("page.empty.unreadHint") : t("page.empty.hint")}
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
                {t("page.noneLoaded")}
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
              {inbox.isFetchingNextPage ? t("loading") : t("page.loadOlder")}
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
  const t = useTranslations("notifications");
  const format = useFormatter();
  const categoryLabel = useCategoryLabel();
  const copy = useNotificationCopy()(entry);
  /** "5 minutes ago", "yesterday"; a date once it's more than a week old. */
  const timeAgo = (iso: string) => {
    const date = new Date(iso);
    return Date.now() - date.getTime() < 7 * 86_400_000
      ? format.relativeTime(date)
      : format.dateTime(date, { dateStyle: "medium" });
  };
  const unread = !entry.readAt;

  const text = (
    <>
      <p className={unread ? "text-ink text-sm font-medium" : "text-ink text-sm"}>{copy.title}</p>
      {copy.body && <p className="text-muted-foreground mt-0.5 text-sm">{copy.body}</p>}
      <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
        <time
          dateTime={entry.createdAt}
          title={format.dateTime(new Date(entry.createdAt), {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        >
          {timeAgo(entry.createdAt)}
        </time>
        <span>{categoryLabel(entry.category)}</span>
        {isLoud(entry.priority) && (
          <Badge appearance="soft" tone={entry.priority === "urgent" ? "danger" : "warning"}>
            {entry.priority === "urgent" ? t("priority.urgent") : t("priority.high")}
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
        aria-label={unread ? t("unread") : t("read")}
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
          aria-label={t("page.markOneRead", { title: copy.title })}
        >
          <Check className="size-4" />
          {t("page.markRead")}
        </Button>
      )}
    </li>
  );
}
