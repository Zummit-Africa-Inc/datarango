"use client";

import { useTranslations } from "next-intl";
import { BookOpen, CheckCircle2, Clock, GraduationCap, TrendingUp } from "lucide-react";
import { useState } from "react";

import { Button, Skeleton, Statistics, WidgetRenderer } from "@datarango/ui";

import { delta, usePercent, useReportWidgets } from "@/components/report-widgets";
import { useCourseTitles } from "@/hooks/course-titles";
import { useOrgReports, type OrgReportPeriod } from "@/hooks/learning";
import { memberLabel, type OrgMember } from "@/hooks/orgs";

const RANGES = [4, 12, 26] as const;

/**
 * The org-wide charts at the top of Reports: headline figures against the
 * previous 30 days, weekly trends, where everyone stands, each course, and
 * the people worth a nudge. Everything comes from one backend read.
 */
export const OrgReportsPanel = ({
  orgId,
  members,
}: {
  orgId: string;
  members: Map<string, OrgMember>;
}) => {
  const [weeks, setWeeks] = useState<(typeof RANGES)[number]>(12);
  const { data: reports, isLoading, error } = useOrgReports(orgId, weeks);
  const titles = useCourseTitles(orgId);
  const t = useTranslations("console.orgReports");
  const percent = usePercent();
  const reportWidgets = useReportWidgets();
  if (error) {
    return (
      <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
        <p className="text-ink font-medium">{t("loadFailed")}</p>
        <p className="text-muted-foreground mt-1">{error.message}</p>
      </div>
    );
  }

  if (isLoading || !reports) {
    return (
      <>
        <Skeleton skeleton="statistics" />
        <Skeleton skeleton="page" />
      </>
    );
  }

  const { summary } = reports;
  const nameOf = (userId: string) => {
    const member = members.get(userId);
    return member ? memberLabel(member) : `${userId.slice(0, 8)}…`;
  };
  const w = reportWidgets(reports, (id) => titles.get(id) ?? t("course"), nameOf);

  const period = (pick: (p: OrgReportPeriod) => number) =>
    delta(pick(summary.current), pick(summary.previous));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="caption-upper text-muted-foreground">
          {t("scope", { members: summary.membersAssigned, courses: summary.courses })}
        </p>
        <div className="flex gap-1" role="group" aria-label={t("range")}>
          {RANGES.map((range) => (
            <Button
              key={range}
              size="sm"
              variant={range === weeks ? "default" : "outline"}
              aria-pressed={range === weeks}
              onClick={() => setWeeks(range)}
            >
              {t("weeks", { count: range })}
            </Button>
          ))}
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Statistics
          label={t("activeLearners")}
          icon={GraduationCap}
          value={String(summary.current.activeLearners)}
          delta={period((p) => p.activeLearners)}
          description={t("last30")}
        />
        <Statistics
          label={t("lessonsCompleted")}
          icon={TrendingUp}
          value={String(summary.current.lessonsCompleted)}
          delta={period((p) => p.lessonsCompleted)}
          description={t("last30")}
        />
        <Statistics
          label={t("completionRate")}
          icon={CheckCircle2}
          value={percent(summary.completionRate)}
          description={t("visibleOf", {
            completed: summary.completed,
            visible: summary.assignments - summary.notVisible,
          })}
        />
        <Statistics
          label={t("averageProgress")}
          icon={BookOpen}
          value={percent(summary.averageProgress)}
          description={t("acrossVisible")}
        />
        <Statistics
          label={t("timeToComplete")}
          icon={Clock}
          value={
            summary.medianDaysToComplete === null
              ? "—"
              : t("days", { count: summary.medianDaysToComplete })
          }
          description={t("median")}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <WidgetRenderer widget={w.learners} />
        <WidgetRenderer widget={w.lessons} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <WidgetRenderer widget={w.status} />
        <WidgetRenderer widget={w.bands} />
        <WidgetRenderer widget={w.weekdays} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <WidgetRenderer widget={w.flow} />
        <WidgetRenderer widget={w.courses} />
      </div>

      <WidgetRenderer widget={w.courseTable} />

      <div className="grid gap-6 lg:grid-cols-2">
        <WidgetRenderer widget={w.stalled} />
        <WidgetRenderer widget={w.topLearners} />
      </div>
    </div>
  );
};
