"use client";

import { ClipboardList } from "lucide-react";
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

import { formatDate } from "@/components/people-ui";
import { ReviewCourseDetail } from "@/components/review-course-detail";
import { useReviewQueue, type ReviewQueueItem } from "@/hooks/review";

const PAGE_SIZE = 25;

export default function ReviewQueuePage() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReviewQueueItem | null>(null);

  // Checked before rendering rather than letting the call 403. Learning
  // re-checks courses.review on every decision.
  const canReview = useStaffPermission("creator:courses:approve");
  const canSeeUsers = useStaffPermission("users:accounts:view");

  const { data, isLoading } = useReviewQueue({ page, pageSize: PAGE_SIZE });
  const items = data ?? [];

  if (!canReview) {
    return (
      <PageLayout title="Review queue" subtitle="Courses waiting on a platform decision.">
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-heading text-ink text-lg">You can&apos;t review courses</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            Deciding what the platform publishes needs the courses.review permission. Ask a Super
            admin to give you a role that includes it.
          </p>
        </div>
      </PageLayout>
    );
  }

  if (selected) {
    return (
      <ReviewCourseDetail
        item={selected}
        onDone={() => {
          setSelected(null);
          // Back to page 1: the decided course has left the queue, so the page
          // the reviewer was on may no longer hold what it did.
          setPage(1);
        }}
      />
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
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <ClipboardList className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-heading text-ink mt-3 text-lg">Nothing waiting</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            Courses appear here when a creator submits them. A course cannot reach learners any
            other way.
          </p>
        </div>
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">Course</TableHead>
                <TableHead>Creator</TableHead>
                <TableHead className="text-right">Modules</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Waiting</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Action</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <QueueRow
                  key={item.courseId}
                  item={item}
                  linkCreator={canSeeUsers}
                  onReview={() => setSelected(item)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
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

const QueueRow = ({
  item,
  linkCreator,
  onReview,
}: {
  item: ReviewQueueItem;
  linkCreator: boolean;
  onReview: () => void;
}) => {
  const days = (Date.now() - new Date(item.submittedAt).getTime()) / 86_400_000;
  return (
    <TableRow>
      <TableCell className="max-w-md">
        <button type="button" onClick={onReview} className="block w-full text-left">
          <span className="text-ink block truncate font-medium hover:underline">{item.title}</span>
          <span className="text-muted-foreground block truncate text-xs">
            {item.summary || "No summary."}
          </span>
        </button>
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        {linkCreator ? (
          <Link href={`/users/${item.creatorId}`} className="text-ink hover:underline">
            View creator
          </Link>
        ) : (
          <span className="text-muted-foreground font-mono text-xs">
            {item.creatorId.slice(0, 8)}
          </span>
        )}
      </TableCell>
      <TableCell className="text-right text-sm tabular-nums">{item.moduleCount}</TableCell>
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {formatDate(item.submittedAt)}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {/* A week in the queue is the thing a reviewer should notice first. */}
        <Badge tone={days >= 7 ? "warning" : "neutral"} appearance="soft">
          {waitingFor(item.submittedAt)}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        <Button size="sm" onClick={onReview}>
          Review
        </Button>
      </TableCell>
    </TableRow>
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
