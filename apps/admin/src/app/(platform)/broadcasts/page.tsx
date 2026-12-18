"use client";

import { Megaphone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { Notice, Pager, formatRelative } from "@/components/people-ui";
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
        <>
          <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-64">Message</TableHead>
                  <TableHead>Audience</TableHead>
                  <TableHead>Channels</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead>Sent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <p className="text-ink font-medium">{b.title}</p>
                      <p className="text-muted-foreground line-clamp-1 max-w-md text-xs">
                        {b.body}
                      </p>
                      <p className="text-muted-foreground mt-1 flex gap-2 text-xs">
                        <span>{categoryLabel(b.category)}</span>
                        <span>{PRIORITY_LABEL[b.priority]} priority</span>
                      </p>
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {AUDIENCE_LABEL[b.audience]}
                      <span className="text-muted-foreground block text-xs">
                        {b.recipientCount.toLocaleString("en-US")} people
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {channels(b)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {b.status === "sent" ? (
                        <Badge appearance="soft" tone="success">
                          Sent
                        </Badge>
                      ) : (
                        <Badge appearance="soft" tone="info">
                          {b.status === "queued"
                            ? "Queued"
                            : `Sending ${Math.floor((b.processedCount / Math.max(1, b.recipientCount)) * 100)}%`}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {formatRelative(b.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager
            page={page}
            pages={Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 25)))}
            total={data?.total ?? 0}
            noun="broadcast"
            onPage={setPage}
          />
        </>
      )}
    </PageLayout>
  );
}
