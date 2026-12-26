"use client";

import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

import { formatDate } from "@/components/people-ui";
import { useReviewQueue, type ReviewQueueItem } from "@/hooks/review";

const PAGE_SIZE = 25;

export default function ReviewQueuePage() {
  const [page, setPage] = useState(1);
  const router = useRouter();

  // Checked before rendering rather than letting the call 403. Learning
  // re-checks courses.review on every decision.
  const canReview = useStaffPermission("creator:courses:approve");
  const canSeeUsers = useStaffPermission("users:accounts:view");

  const { data, isLoading } = useReviewQueue({ page, pageSize: PAGE_SIZE });
  const items = data ?? [];

  if (!canReview) {
    return (
      <PageLayout title="Review queue" subtitle="Courses waiting on a platform decision.">
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-display text-foreground text-lg">You can&apos;t review courses</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            Deciding what the platform publishes needs the courses.review permission. Ask a Super
            admin to give you a role that includes it.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Review Queue"
      subtitle="Courses waiting on a platform decision. Approving publishes them."
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={6} />
      ) : items.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <ClipboardList className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">Nothing waiting</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            Courses appear here when a creator submits them. A course cannot reach learners any
            other way.
          </p>
        </div>
      ) : (
        <QueueTable
          items={items}
          linkCreator={canSeeUsers}
          onOpen={(id) => router.push(`/review/${id}`)}
        />
      )}

      {/* No total is returned — the queue is a working list, not a corpus — so
          paging is "is this page full", which is the only honest signal. */}
      {(page > 1 || items.length === PAGE_SIZE) && (
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">Page {page}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={items.length < PAGE_SIZE}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </PageLayout>
  );
}

/** One page of the queue; paging is the page's own Previous / Next (there is no total). */
const QueueTable = ({
  items,
  linkCreator,
  onOpen,
}: {
  items: ReviewQueueItem[];
  linkCreator: boolean;
  onOpen: (courseId: string) => void;
}) => {
  const columns = useMemo(
    () =>
      createColumns<ReviewQueueItem>({
        columns: [
          {
            id: "course",
            header: "Course",
            cell: ({ row: { original: item } }) => (
              <div className="max-w-md min-w-64">
                <span className="text-foreground block truncate font-medium">{item.title}</span>
                {item.publicListing && (
                  <span className="text-warning block text-xs">
                    Public listing only (already live for its organization)
                  </span>
                )}
                <span className="text-muted-foreground block truncate text-xs">
                  {item.summary || "No summary."}
                </span>
              </div>
            ),
          },
          {
            id: "creator",
            header: "Creator",
            cell: ({ row: { original: item } }) =>
              linkCreator ? (
                <Link
                  href={`/creators/${item.creatorId}`}
                  className="text-foreground text-sm hover:underline"
                >
                  View creator
                </Link>
              ) : (
                <span className="text-muted-foreground font-mono text-xs">
                  {item.creatorId.slice(0, 8)}
                </span>
              ),
          },
          {
            id: "modules",
            header: () => <span className="block text-right">Modules</span>,
            cell: ({ row: { original: item } }) => (
              <span className="block text-right text-sm tabular-nums">{item.moduleCount}</span>
            ),
          },
          {
            id: "submitted",
            header: "Submitted",
            cell: ({ row: { original: item } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(item.submittedAt)}</span>
            ),
          },
          {
            id: "waiting",
            header: "Waiting",
            cell: ({ row: { original: item } }) => {
              const days = (Date.now() - new Date(item.submittedAt).getTime()) / 86_400_000;
              // A week in the queue is the thing a reviewer should notice first.
              return (
                <Badge tone={days >= 7 ? "warning" : "neutral"} appearance="soft">
                  {waitingFor(item.submittedAt)}
                </Badge>
              );
            },
          },
          {
            id: "action",
            header: () => <span className="sr-only">Action</span>,
            enableSorting: false,
            cell: ({ row: { original: item } }) => (
              <div className="flex justify-end">
                <Button size="sm" asChild>
                  <Link href={`/review/${item.courseId}`}>Review</Link>
                </Button>
              </div>
            ),
          },
        ] satisfies Column<ReviewQueueItem>[],
        onRowClick: (row) => onOpen(row.original.courseId),
      }),
    [linkCreator, onOpen],
  );
  return (
    <DataTable
      columns={columns}
      data={items}
      total={items.length}
      pageSize={Math.max(items.length, 1)}
      onPageChange={() => undefined}
    />
  );
};

/**
 * How long this has been waiting.
 *
 * Elapsed time rather than a date, because the thing a reviewer needs to notice
 * is a course that has been sitting for a week — a timestamp makes them do that
 * arithmetic themselves.
 */
const waitingFor = (submittedAt: string): string => {
  const ms = Date.now() - new Date(submittedAt).getTime();
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};
