"use client";

import { MailWarning, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  DataTable,
  PageLayout,
  Skeleton,
  TabList,
  createColumns,
  type Column,
  useTabParam,
} from "@datarango/ui";

import {
  useDeadLetters,
  useRequeueDeadLetters,
  type DeadLetter,
  type NotificationChannel,
} from "@/hooks/notifications";

const PAGE_SIZE = 50;

const CHANNEL_TABS = ["all", "email", "inApp", "webPush"] as const satisfies readonly (
  NotificationChannel | "all"
)[];

const CHANNELS: { value: NotificationChannel | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "email", label: "Email" },
  { value: "inApp", label: "In-app" },
  { value: "webPush", label: "Push" },
];

/**
 * Notifications that failed for good: retries exhausted, a permanent
 * provider error, or no sender for the channel. They stay here until requeued;
 * nothing is deleted.
 */
export default function DeadLettersPage() {
  const canRead = useStaffPermission("notifications:deliveries:view");
  const canRequeue = useStaffPermission("notifications:deliveries:retry");

  // The open channel lives in the URL (?channel=), so a link or a reload lands on it.
  const [channelTab, setChannelTab] = useTabParam(CHANNEL_TABS, "all", "channel");
  const channel = channelTab === "all" ? undefined : channelTab;
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<Record<string, true>>({});

  const { data, isLoading } = useDeadLetters({ channel, page, pageSize: PAGE_SIZE });
  const requeue = useRequeueDeadLetters();

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const columns = useMemo(() => deadLetterColumns(canRequeue), [canRequeue]);

  if (!canRead) {
    return (
      <PageLayout title="Failed notifications" subtitle="The notification dead-letter queue.">
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-display text-foreground text-lg">
            You can&apos;t see failed notifications
          </p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            Failed notifications show recipients&apos; addresses, so reading them needs the
            notifications.view permission.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Failed Notifications"
      subtitle="Retries exhausted or failed permanently. Nothing here is deleted; requeueing gives a fresh retry budget."
    >
      <TabList
        activeTab={channel ?? "all"}
        onTabChange={(value) => {
          setChannelTab(value);
          setPage(1);
          setSelection({});
        }}
        tabs={CHANNELS.map((c) => ({ value: c.value ?? "all", label: c.label }))}
      />
      {!canRequeue && (
        <p className="text-muted-foreground text-xs">
          Requeueing needs the notifications.manage permission.
        </p>
      )}

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={4} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={(next) => {
            setPage(next);
            setSelection({});
          }}
          showPageSizeChange={false}
          rowSelection={selection}
          onRowSelectionChange={setSelection}
          bulkActions={
            canRequeue
              ? [
                  {
                    label: requeue.isPending ? "Requeueing…" : "Requeue selected",
                    icon: RotateCcw,
                    onClick: (rows) =>
                      requeue.mutate(
                        { ids: rows.map((r) => r.id) },
                        {
                          onSuccess: () => {
                            setSelection({});
                            setPage(1);
                          },
                        },
                      ),
                  },
                ]
              : undefined
          }
          empty={{
            icon: MailWarning,
            title: "No failed notifications",
            description: "Every queued notification was delivered or is still being retried.",
          }}
        />
      )}
    </PageLayout>
  );
}

const deadLetterColumns = (selectable: boolean) =>
  createColumns<DeadLetter>({
    selectable,
    columns: [
      {
        id: "recipient",
        header: "Recipient",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="text-foreground truncate">{row.original.recipient}</p>
            <p className="text-muted-foreground text-xs">
              {row.original.channel} · {row.original.category}
            </p>
          </div>
        ),
      },
      {
        id: "template",
        header: "Template",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="mono-data text-foreground truncate text-xs">{row.original.template}</p>
            <p className="text-muted-foreground text-xs">
              {row.original.attempts} attempt{row.original.attempts === 1 ? "" : "s"}
            </p>
          </div>
        ),
      },
      {
        id: "error",
        header: "Last error",
        cell: ({ row }) => (
          <p className="text-muted-foreground line-clamp-3 max-w-md text-xs wrap-break-word">
            {row.original.lastError ?? "No error recorded."}
          </p>
        ),
      },
      {
        id: "failed",
        header: "Failed",
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs whitespace-nowrap">
            {new Date(row.original.deadAt).toLocaleString()}
          </span>
        ),
      },
    ] satisfies Column<DeadLetter>[],
  });
