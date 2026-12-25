"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";

import {
  Badge,
  DataTable,
  PageLayout,
  Skeleton,
  TabList,
  createColumns,
  type Column,
  useTabParam,
} from "@datarango/ui";

import {
  useReviewQueue,
  type ReviewQueueItem,
  type ReviewScope,
  type ReviewStatusFilter,
} from "../hooks/proctoring";

const STATUS_TABS = ["open", "decided", "all"] as const satisfies readonly ReviewStatusFilter[];

const PAGE_SIZE = 20;

/**
 * Proctored attempts held for a decision. Oldest first: learners are waiting
 * on these, and the fair order is the order they arrived.
 */
export function ProctoringReviewPage({ scope }: { scope: ReviewScope }) {
  const t = useTranslations("courseBuilder.proctoringReview");
  const format = useFormatter();
  const router = useRouter();
  // The open tab lives in the URL (?status=), so a link or a reload lands on it.
  const [status, setStatus] = useTabParam(STATUS_TABS, "open", "status");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useReviewQueue(scope, { status, page, pageSize: PAGE_SIZE });

  const columns = useMemo(
    () =>
      createColumns<ReviewQueueItem>({
        columns: [
          {
            id: "quiz",
            header: t("columns.quiz"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-foreground truncate font-medium">{row.original.title}</p>
                {/* An id, not a name: proctoring keeps no directory of learners. */}
                <p className="text-muted-foreground font-mono text-xs">
                  {t("learner", { id: row.original.userId.slice(0, 8) })}
                </p>
              </div>
            ),
          },
          {
            id: "noted",
            header: t("columns.noted"),
            cell: ({ row }) => (
              <span className="text-xs">
                {t("noted", { count: row.original.violations })}
                {row.original.highViolations > 0 && (
                  <Badge variant="destructive" className="ml-2">
                    {t("high", { count: row.original.highViolations })}
                  </Badge>
                )}
              </span>
            ),
          },
          {
            id: "state",
            header: t("columns.state"),
            cell: ({ row }) => (
              <Badge variant={row.original.reviewState === "decided" ? "outline" : "secondary"}>
                {row.original.reviewState === "decided" && row.original.outcome
                  ? t(`outcome.${row.original.outcome}`)
                  : t(`state.${row.original.reviewState}`)}
              </Badge>
            ),
          },
          {
            id: "submitted",
            header: t("columns.submitted"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {format.dateTime(new Date(row.original.endedAt ?? row.original.startedAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            ),
          },
        ] satisfies Column<ReviewQueueItem>[],
        actions: (item) => [
          { label: t("open"), icon: ExternalLink, href: `/proctoring/${item.sessionId}` },
        ],
        onRowClick: (row) => router.push(`/proctoring/${row.original.sessionId}`),
      }),
    [router, t, format],
  );

  return (
    <PageLayout title={t("title")} subtitle={t(scope === "org" ? "subtitleOrg" : "subtitle")}>
      <TabList
        activeTab={status}
        onTabChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        tabs={[
          { value: "open", label: t("tabs.open") },
          { value: "decided", label: t("tabs.decided") },
          { value: "all", label: t("tabs.all") },
        ]}
      />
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
          empty={{ title: t("empty"), description: t("emptyHint") }}
        />
      )}
    </PageLayout>
  );
}
