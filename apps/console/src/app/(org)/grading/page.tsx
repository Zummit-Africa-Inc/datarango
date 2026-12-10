"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { Badge, Button, PageLayout, Skeleton } from "@datarango/ui";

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
  const tc = useTranslations("console.common");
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

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {isLoading ? (
        <Skeleton skeleton="list" count={4} />
      ) : items.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-heading text-ink text-lg">{t("empty")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-lg text-sm">{t("emptyBody")}</p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/assignments">{t("seeAssignments")}</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <QueueRow
              key={item.attemptId}
              item={item}
              member={byUserId.get(item.userId)}
              canViewMembers={canViewMembers}
            />
          ))}
        </ul>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">
            {t("page", { page, last: lastPage, total })}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {tc("previous")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => p + 1)}
            >
              {tc("next")}
            </Button>
          </div>
        </div>
      )}
    </PageLayout>
  );
}

const QueueRow = ({
  item,
  member,
  canViewMembers,
}: {
  item: GradingQueueItem;
  member: OrgMember | undefined;
  canViewMembers: boolean;
}) => {
  const t = useTranslations("console.grading.row");
  const waiting = Date.now() - new Date(item.submittedAt).getTime();
  const days = Math.floor(waiting / 86_400_000);

  return (
    <li>
      <Link
        href={`/grading/${item.attemptId}`}
        className="border-hairline bg-card hover:border-primary-500/40 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xs border px-4 py-3 transition-colors"
      >
        <div className="min-w-0 flex-1">
          {/*
            Names come from the org's own member directory. The fallback says
            *why* it is a short id, so "left the org" and "needs a permission"
            don't look like the same thing.
          */}
          <p className="text-ink truncate text-sm font-medium">
            {member ? memberLabel(member) : `${item.userId.slice(0, 8)}…`}
          </p>
          <p className="text-muted-foreground mt-0.5 truncate text-xs">
            {item.quizTitle}
            {!member && (
              <span className="ms-1">· {canViewMembers ? t("former") : t("nameNeeds")}</span>
            )}
          </p>
        </div>

        <Badge variant="outline">{t("answers", { count: item.answersAwaitingReview })}</Badge>
        <span className="text-muted-foreground text-xs tabular-nums">
          {t("points", { count: item.pointsAwaitingReview })}
        </span>
        <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
          <Clock className="size-3.5" />
          {t("waiting", { days })}
        </span>
      </Link>
    </li>
  );
};

const Notice = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
    <p className="text-ink font-medium">{title}</p>
    <p className="text-muted-foreground mt-1">{children}</p>
  </div>
);

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="bg-muted rounded-xs px-1 py-0.5 font-mono text-xs">{children}</code>
);
