"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { Badge, DataTable, PageLayout, Skeleton, createColumns, type Column } from "@datarango/ui";

import { useGradingQueue, type GradingQueueItem } from "@/hooks/grading";

const PAGE_SIZE = 20;

const waited = (submittedAt: string) => {
  const days = Math.floor((Date.now() - new Date(submittedAt).getTime()) / 86_400_000);
  return days === 0 ? "today" : days === 1 ? "1 day" : `${days} days`;
};

/**
 * The creator's grading queue — submissions on their own quizzes awaiting a
 * mark.
 *
 * Oldest first, because this is a queue people are waiting in and the fair
 * order is the order they arrived, not the newest-first that most lists want.
 */
export default function GradingPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGradingQueue({ page, pageSize: PAGE_SIZE });

  const columns = useMemo(
    () =>
      createColumns<GradingQueueItem>({
        columns: [
          {
            id: "quiz",
            header: "Quiz",
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-foreground truncate font-medium">{row.original.quizTitle}</p>
                {/*
                  An id, not a name: names live in accounts and the grading
                  module has no business resolving them. A creator's quiz can be
                  taken by anyone on the platform, so there is no directory to
                  join against here the way console has for its own members.
                */}
                <p className="text-muted-foreground font-mono text-xs">
                  Learner {row.original.userId.slice(0, 8)}
                </p>
              </div>
            ),
          },
          {
            id: "answers",
            header: "To mark",
            cell: ({ row }) => (
              <Badge variant="outline">
                {row.original.answersAwaitingReview} answer
                {row.original.answersAwaitingReview === 1 ? "" : "s"}
              </Badge>
            ),
          },
          {
            id: "points",
            header: "Points to decide",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs tabular-nums">
                {row.original.pointsAwaitingReview}
              </span>
            ),
          },
          {
            id: "waiting",
            header: "Waiting",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {waited(row.original.submittedAt)}
              </span>
            ),
          },
        ] satisfies Column<GradingQueueItem>[],
        actions: (item) => [
          { label: "Mark", icon: ExternalLink, href: `/grading/${item.attemptId}` },
        ],
        onRowClick: (row) => router.push(`/grading/${row.original.attemptId}`),
      }),
    [router],
  );

  return (
    <PageLayout
      title="Grading"
      subtitle="Written answers on your quizzes waiting to be marked. Learners aren't told pass or fail until you've marked them."
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={4} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          total={data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          showPageSizeChange={false}
          empty={{
            title: "Nothing to mark",
            description:
              "Submissions land here when a question is set to “I'll mark this one myself”. Everything else is graded the moment it's submitted.",
          }}
        />
      )}
    </PageLayout>
  );
}
