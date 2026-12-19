"use client";

import { Megaphone } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  PageLayout,
  Skeleton,
  createColumns,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { Notice, formatRelative } from "@/components/people-ui";
import {
  AUDIENCE_LABEL,
  BROADCAST_CATEGORIES,
  PRIORITY_LABEL,
  useBroadcasts,
  type Broadcast,
} from "@/hooks/broadcasts";

const channels = (b: Broadcast) =>
  [b.email && "Email", b.inApp && "In-app", b.push && "Push"].filter(Boolean).join(", ");

const categoryLabel = (value: string) =>
  BROADCAST_CATEGORIES.find((c) => c.value === value)?.label ?? value;

/** Every broadcast sent from here, newest first, with how far delivery has got. */
export default function BroadcastsPage() {
  const canView = useStaffPermission("notifications:broadcasts:view");
  const canSend = useStaffPermission("notifications:broadcasts:send");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useBroadcasts(page, canView);
  const columns = useMemo(
    () =>
      createColumns<Broadcast>({
        columns: [
          {
            id: "message",
            header: "Message",
            cell: ({ row: { original: b } }) => (
              <div className="min-w-64">
                <p className="text-foreground font-medium">{b.title}</p>
                <p className="text-muted-foreground line-clamp-1 max-w-md text-xs">{b.body}</p>
                <p className="text-muted-foreground mt-1 flex gap-2 text-xs">
                  <span>{categoryLabel(b.category)}</span>
                  <span>{PRIORITY_LABEL[b.priority]} priority</span>
                </p>
              </div>
            ),
          },
          {
            id: "audience",
            header: "Audience",
            cell: ({ row: { original: b } }) => (
              <span className="text-sm">
                {AUDIENCE_LABEL[b.audience]}
                <span className="text-muted-foreground block text-xs">
                  {b.recipientCount.toLocaleString("en-US")} people
                </span>
              </span>
            ),
          },
          {
            id: "channels",
            header: "Channels",
            cell: ({ row: { original: b } }) => (
              <span className="text-muted-foreground text-sm">{channels(b)}</span>
            ),
          },
          {
            id: "delivery",
            header: "Delivery",
            cell: ({ row: { original: b } }) =>
              b.status === "sent" ? (
                <Badge appearance="soft" tone="success">
                  Sent
                </Badge>
              ) : (
                <Badge appearance="soft" tone="info">
                  {b.status === "queued"
                    ? "Queued"
                    : `Sending ${Math.floor((b.processedCount / Math.max(1, b.recipientCount)) * 100)}%`}
                </Badge>
              ),
          },
          {
            id: "sent",
            header: "Sent",
            cell: ({ row: { original: b } }) => (
              <span className="text-muted-foreground">{formatRelative(b.createdAt)}</span>
            ),
          },
        ] satisfies Column<Broadcast>[],
      }),
    [],
  );

  const action = [
    <ExportButton
      key="export"
      path="/staff/broadcasts"
      name="broadcasts"
      disabled={!data?.total}
    />,
    ...(canSend
      ? [
          <Button key="new" asChild>
            <Link href="/broadcasts/new">New broadcast</Link>
          </Button>,
        ]
      : []),
  ];

  if (!canView) {
    return (
      <PageLayout title="Broadcasts" actions={action}>
        <Notice
          title="You can't see broadcasts"
          body="This needs the notifications:broadcasts:view permission."
        />
      </PageLayout>
    );
  }

  const items = data?.items ?? [];

  return (
    <PageLayout
      title="Broadcasts"
      subtitle="Messages to many users at once, by email, in-app and push."
      count={data?.total}
      actions={action}
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : items.length === 0 ? (
        <Notice
          icon={<Megaphone className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No broadcasts yet"
          body="Send one to reach everyone, a group, or chosen people."
        />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          total={data?.total ?? 0}
          page={page}
          pageSize={data?.pageSize ?? 25}
          onPageChange={setPage}
          showPageSizeChange={false}
        />
      )}
    </PageLayout>
  );
}
