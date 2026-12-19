"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  PageLayout,
  Skeleton,
  createColumns,
  type Column,
} from "@datarango/ui";

import { memberLabel, useOrgMembers, type OrgMember } from "@/hooks/orgs";
import { useOrgGradingQueue, type GradingQueueItem } from "@/hooks/grading";

const PAGE_SIZE = 20;

/**
 * The org instructor's grading queue.
 *
 * Scoped through assignments, not membership: submissions show up here for
 * courses this organization put in front of the member. Their own personal
 * study stays invisible, the same line the progress report draws.
 */
export default function GradingPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.grading");
  const canGrade = usePermission("org.grading.grade");
  const canViewMembers = usePermission("org.members.view");

  const [page, setPage] = useState(1);

  const { data, isLoading } = useOrgGradingQueue(canGrade ? activeOrgId : null, {
    page,
    pageSize: PAGE_SIZE,
  });
  const { data: members } = useOrgMembers(canViewMembers ? activeOrgId : null);

  const byUserId = useMemo(
    () => new Map((members ?? []).map((m) => [m.userId, m] as const)),
    [members],
  );

  // Checked before rendering rather than letting the call 403: a queue that
  // errors tells an instructor nothing about why.
  if (!canGrade) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice title={t("noAccess")}>
          {t.rich("noAccessBody", {
            grade: () => <Code>org.grading.grade</Code>,
            role: () => <Code>instructor</Code>,
            reports: () => <Code>org.reports.view</Code>,
          })}
        </Notice>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : (
        <QueueTable
          items={data?.items ?? []}
          total={data?.total ?? 0}
          page={page}
          onPageChange={setPage}
          byUserId={byUserId}
          canViewMembers={canViewMembers}
        />
      )}
    </PageLayout>
  );
}

const QueueTable = ({
  items,
  total,
  page,
  onPageChange,
  byUserId,
  canViewMembers,
}: {
  items: GradingQueueItem[];
  total: number;
  page: number;
  onPageChange: (page: number) => void;
  byUserId: Map<string, OrgMember>;
  canViewMembers: boolean;
}) => {
  const t = useTranslations("console.grading");
  const tr = useTranslations("console.grading.row");
  const router = useRouter();

  const columns = useMemo(
    () =>
      createColumns<GradingQueueItem>({
        columns: [
          {
            id: "member",
            header: t("columns.member"),
            cell: ({ row }) => {
              const member = byUserId.get(row.original.userId);
              // Names come from the org's own member directory. The fallback
              // says *why* it is a short id, so "left the org" and "needs a
              // permission" don't look like the same thing.
              return (
                <div className="min-w-0">
                  <p className="text-foreground truncate font-medium">
                    {member ? memberLabel(member) : `${row.original.userId.slice(0, 8)}…`}
                  </p>
                  {!member && (
                    <p className="text-muted-foreground truncate text-xs">
                      {canViewMembers ? tr("former") : tr("nameNeeds")}
                    </p>
                  )}
                </div>
              );
            },
          },
          {
            id: "quiz",
            header: t("columns.quiz"),
            cell: ({ row }) => <span className="text-sm">{row.original.quizTitle}</span>,
          },
          {
            id: "answers",
            header: t("columns.answers"),
            cell: ({ row }) => (
              <Badge variant="outline">
                {tr("answers", { count: row.original.answersAwaitingReview })}
              </Badge>
            ),
          },
          {
            id: "points",
            header: t("columns.points"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs tabular-nums">
                {tr("points", { count: row.original.pointsAwaitingReview })}
              </span>
            ),
          },
          {
            id: "waiting",
            header: t("columns.waiting"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {tr("waiting", {
                  days: Math.floor(
                    (Date.now() - new Date(row.original.submittedAt).getTime()) / 86_400_000,
                  ),
                })}
              </span>
            ),
          },
        ] satisfies Column<GradingQueueItem>[],
        actions: (item) => [
          { label: t("mark"), icon: ExternalLink, href: `/grading/${item.attemptId}` },
        ],
        onRowClick: (row) => router.push(`/grading/${row.original.attemptId}`),
      }),
    [t, tr, router, byUserId, canViewMembers],
  );

  return (
    <DataTable
      columns={columns}
      data={items}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={onPageChange}
      showPageSizeChange={false}
      empty={{
        title: t("empty"),
        description: t("emptyBody"),
        action: (
          <Button asChild variant="outline">
            <Link href="/assignments">{t("seeAssignments")}</Link>
          </Button>
        ),
      }}
    />
  );
};

const Notice = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
    <p className="text-foreground font-medium">{title}</p>
    <p className="text-muted-foreground mt-1">{children}</p>
  </div>
);

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="bg-muted rounded-xs px-1 py-0.5 font-mono text-xs">{children}</code>
);
