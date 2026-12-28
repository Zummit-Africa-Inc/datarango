"use client";

import { useTranslations } from "next-intl";
import { BookOpen, CreditCard, GraduationCap, Users } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Skeleton,
  Statistics,
  WidgetRenderer,
  type ChartWidget,
  type TableWidget,
} from "@datarango/ui";

import { Notice, Permission, useFormatRelative, useFormatBeforeVat } from "@/components/console-ui";
import { useSeatLedger } from "@/hooks/billing";
import { useCourseTitles } from "@/hooks/course-titles";
import { memberLabel, useOrgInvites, useOrgMembers } from "@/hooks/orgs";
import { useOrgOverview, useOrgReports } from "@/hooks/learning";
import { usePercent, useReportWidgets } from "@/components/report-widgets";

/**
 * The org dashboard, on live data. Each panel needs its own permission
 * (members, billing, reports), so a panel the viewer can't see says which
 * permission it needs instead of showing zeros.
 */
export default function OverviewPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.overview");
  const tc = useTranslations("console.common");
  const ts = useTranslations("console.progressStatus");
  const formatRelative = useFormatRelative();
  const beforeVat = useFormatBeforeVat();
  const percent = usePercent();
  const reportWidgets = useReportWidgets();
  const canMembers = usePermission("org.members.view");
  const canBilling = usePermission("org.billing.view");
  const canReports = usePermission("org.reports.view");

  const { data: members, isLoading: membersLoading } = useOrgMembers(
    canMembers ? activeOrgId : null,
  );
  const { data: invites } = useOrgInvites(canMembers ? activeOrgId : null);
  const { data: seatData } = useSeatLedger(activeOrgId, canBilling);
  const { data: overview, isLoading: overviewLoading } = useOrgOverview(
    canReports ? activeOrgId : null,
  );
  const { data: reports } = useOrgReports(canReports ? activeOrgId : null, 12);
  const titles = useCourseTitles(activeOrgId);

  const byUser = useMemo(() => new Map((members ?? []).map((m) => [m.userId, m])), [members]);
  const nameOf = (id: string) => {
    const m = byUser.get(id);
    return m ? memberLabel(m) : `${id.slice(0, 8)}…`;
  };

  if (!activeOrgId) {
    return <Notice title={tc("noOrg")} body={tc("noOrgHint")} />;
  }

  const seats = seatData?.seats ?? null;
  const active = (members ?? []).filter((m) => m.active).length;
  const pending = (invites ?? []).filter((i) => !i.expired).length;
  const visible = overview ? overview.assignments - overview.notVisible : 0;
  const completionRate =
    overview && visible > 0 ? Math.round((overview.completed / visible) * 100) : null;
  const learnerDelta = overview ? overview.activeLearners30d - overview.activeLearnersPrior30d : 0;

  const seatWidget: ChartWidget | null = seats
    ? {
        id: "seats",
        name: t("seatUse"),
        type: "data",
        dataType: "chart",
        chartType: "donut",
        data: {
          labels: [t("inUse"), t("available")],
          series: [{ name: t("seats"), data: [seats.consumed, seats.available] }],
        },
      }
    : null;

  const charts = reports
    ? reportWidgets(reports, (id) => titles.get(id) ?? t("course"), nameOf)
    : null;

  const recentWidget: TableWidget | null =
    overview && overview.recent.length > 0
      ? {
          id: "recent-assignments",
          name: t("recent"),
          type: "data",
          dataType: "table",
          columns: [
            { key: "member", label: t("member") },
            { key: "course", label: t("course") },
            { key: "assignedBy", label: t("assignedBy") },
            { key: "when", label: t("when") },
            { key: "status", label: t("status") },
          ],
          rows: overview.recent.map((r) => ({
            member: nameOf(r.userId),
            course: titles.get(r.courseId) ?? t("course"),
            assignedBy: nameOf(r.assignedBy),
            when: formatRelative(r.assignedAt),
            status: ts(r.status),
          })),
        }
      : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {canMembers ? (
          <Statistics
            label={t("members")}
            icon={Users}
            value={membersLoading ? "…" : String(active)}
            description={t("pending", { count: pending })}
          />
        ) : (
          <Statistics
            label={t("members")}
            icon={Users}
            value="—"
            description={t("needs", { permission: "org.members.view" })}
          />
        )}
        {seats ? (
          <Statistics
            label={t("seatsInUse")}
            icon={CreditCard}
            value={`${seats.consumed} / ${seats.licensed}`}
            description={t("seatsDescription", {
              available: seats.available,
              amount: beforeVat(seats.renewalAmountMinor, seats.currency, seats.vatPercent),
            })}
          />
        ) : (
          <Statistics
            label={t("seatsInUse")}
            icon={CreditCard}
            value="—"
            description={canBilling ? t("noPlan") : t("needs", { permission: "org.billing.view" })}
          />
        )}
        <Statistics
          label={t("activeLearners")}
          icon={GraduationCap}
          value={overview ? String(overview.activeLearners30d) : "—"}
          delta={
            overview && learnerDelta !== 0
              ? `${learnerDelta > 0 ? "+" : ""}${learnerDelta}`
              : undefined
          }
          description={
            overview
              ? t("vsBefore")
              : canReports
                ? tc("loading")
                : t("needs", { permission: "org.reports.view" })
          }
        />
        <Statistics
          label={t("completionRate")}
          icon={BookOpen}
          value={percent(completionRate)}
          description={
            overview
              ? t("completedOf", { completed: overview.completed, count: visible })
              : canReports
                ? tc("loading")
                : t("needs", { permission: "org.reports.view" })
          }
        />
      </div>

      {canReports && overviewLoading ? (
        <Skeleton skeleton="page" />
      ) : !canReports ? (
        <Notice
          title={t("hidden")}
          body={t.rich("hiddenBody", { p: () => <Permission name="org.reports.view" /> })}
        />
      ) : (
        <>
          {/* The charts still render below at zero, so it's clear what will fill in. */}
          {overview && overview.assignments === 0 && (
            <Notice
              icon={<BookOpen className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
              title={t("nothing")}
              body={t.rich("nothingBody", {
                link: (chunks) => (
                  <Link
                    href="/assignments/new"
                    className="text-foreground underline underline-offset-2"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            />
          )}
          {charts ? (
            <>
              <div className={`grid gap-6 ${seatWidget ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
                <WidgetRenderer widget={charts.learners} />
                <WidgetRenderer widget={charts.lessons} />
                {seatWidget && <WidgetRenderer widget={seatWidget} />}
              </div>
              <div className="grid gap-6 lg:grid-cols-3">
                <WidgetRenderer widget={charts.status} />
                <WidgetRenderer widget={charts.bands} />
                <WidgetRenderer widget={charts.weekdays} />
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <WidgetRenderer widget={charts.courses} />
                {recentWidget && <WidgetRenderer widget={recentWidget} />}
              </div>
              {(reports!.stalled.length > 0 || reports!.topLearners.length > 0) && (
                <div className="grid gap-6 lg:grid-cols-2">
                  {reports!.stalled.length > 0 && <WidgetRenderer widget={charts.stalled} />}
                  {reports!.topLearners.length > 0 && (
                    <WidgetRenderer widget={charts.topLearners} />
                  )}
                </div>
              )}
              <p className="text-sm">
                {t.rich("fullReports", {
                  link: (chunks) => (
                    <Link href="/progress" className="text-foreground underline underline-offset-2">
                      {chunks}
                    </Link>
                  ),
                  muted: (chunks) => <span className="text-muted-foreground">{chunks}</span>,
                })}
              </p>
            </>
          ) : (
            <Skeleton skeleton="page" />
          )}
          {overview && overview.notVisible > 0 && (
            <p className="text-muted-foreground text-xs">
              {t("notVisible", { count: overview.notVisible })}
            </p>
          )}
        </>
      )}
    </div>
  );
}
