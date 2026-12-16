"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Bell } from "lucide-react";
import { useState } from "react";
import Link from "next/link";

import { Button, Popover, PopoverContent, PopoverTrigger, ScrollArea, cn } from "@datarango/ui";
import { useNotificationSocket } from "./use-notification-socket";
import { useNotificationCopy } from "./notification-copy";
import type { InboxEntry } from "./types";
import {
  useInbox,
  useMarkAllNotificationsRead,
  useMarkNotificationsRead,
  useUnreadCount,
} from "./use-inbox";

/**
 * The notification bell and its inbox panel — shared across the app shells, so
 * three headers do not grow three subtly different inboxes.
 *
 * The panel's list is only fetched while it is open. The badge is always live,
 * which is the split the two endpoints exist for.
 */
export const NotificationBell = () => {
  const t = useTranslations("notifications");
  const [open, setOpen] = useState(false);

  // The socket is opened here, once, by the component that is mounted for the
  // whole session — not by each hook that wants fresh data, which would open one
  // connection per consumer. It invalidates the same query keys the panel and
  // badge already read, so nothing below this line changed when it landed.
  const { connected } = useNotificationSocket();

  const { data: unread } = useUnreadCount({ live: connected });
  const inbox = useInbox({ enabled: open });
  const markRead = useMarkNotificationsRead();
  const markAllRead = useMarkAllNotificationsRead();

  const count = unread?.unreadCount ?? 0;
  const entries = inbox.items;
  const hasUnread = count > 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="hover:bg-muted relative grid size-9 place-items-center rounded-md"
          // The count belongs in the label, not just the badge — a screen reader
          // otherwise announces "Notifications" whether there are none or nine.
          aria-label={t("bell.label", { count })}
        >
          <Bell className="size-4" />
          {hasUnread && (
            <span
              aria-hidden
              className="bg-primary text-primary-foreground absolute -end-0.5 -top-0.5 grid size-1 min-w-4 place-items-center rounded-full"
            />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="min-w-125 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <p className="font-heading text-sm">{t("bell.title")}</p>
            <span className="bg-primary text-primary-foreground p-1 text-[8px]">
              {count > 9 ? "9+" : count}
            </span>
          </div>
          {hasUnread && (
            <Button
              size="sm"
              variant="ghost"
              disabled={markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            >
              {t("markAllRead")}
            </Button>
          )}
        </div>
        <ScrollArea className="max-h-96">
          {inbox.isPending && open ? (
            <p className="text-muted-foreground px-4 py-8 text-center text-sm">{t("loading")}</p>
          ) : entries.length === 0 ? (
            <p className="text-muted-foreground px-4 py-8 text-center text-sm">{t("bell.empty")}</p>
          ) : (
            <ul className="divide-y">
              {entries.map((entry) => (
                <NotificationRow
                  key={entry.id}
                  entry={entry}
                  onOpen={() => {
                    setOpen(false);
                    if (!entry.readAt) markRead.mutate({ ids: [entry.id] });
                  }}
                />
              ))}
            </ul>
          )}
          {inbox.hasNextPage && (
            <div className="p-2">
              <Button
                className="w-full"
                size="sm"
                variant="ghost"
                disabled={inbox.isFetchingNextPage}
                onClick={() => inbox.fetchNextPage()}
              >
                {inbox.isFetchingNextPage ? t("loading") : t("older")}
              </Button>
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};

const NotificationRow = ({ entry, onOpen }: { entry: InboxEntry; onOpen: () => void }) => {
  const format = useFormatter();
  const copy = useNotificationCopy()(entry);

  const body = (
    <div className="flex gap-x-3 px-4 py-3 text-start">
      <span
        aria-hidden
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          entry.readAt ? "bg-transparent" : "bg-primary",
        )}
      />
      <div className="min-w-0">
        <p className={cn("text-sm", !entry.readAt && "font-medium")}>{copy.title}</p>
        {copy.body && <p className="text-muted-foreground mt-0.5 text-xs">{copy.body}</p>}
        <p className="text-muted-foreground mt-1 text-[11px]">
          {format.relativeTime(new Date(entry.createdAt))}
        </p>
      </div>
    </div>
  );

  return (
    <li className={cn("hover:bg-muted/50", !entry.readAt && "bg-muted/20")}>
      {copy.href ? (
        <Link href={copy.href} onClick={onOpen} className="block">
          {body}
        </Link>
      ) : (
        // An entry with no destination — an unrecognised template — is still
        // clickable, because being able to clear it is the whole reason a
        // learner opens this panel.
        <button type="button" onClick={onOpen} className="block w-full">
          {body}
        </button>
      )}
    </li>
  );
};
