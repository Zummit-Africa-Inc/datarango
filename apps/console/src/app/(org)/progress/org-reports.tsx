"use client";

import { BookOpen, CheckCircle2, Clock, GraduationCap, TrendingUp } from "lucide-react";
import { useState } from "react";

import { Button, Skeleton, Statistics, WidgetRenderer } from "@datarango/ui";

import { delta, percent, reportWidgets } from "@/components/report-widgets";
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

  if (error) {
    return (
      <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
        <p className="text-ink font-medium">Couldn&apos;t load the reports</p>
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
  const w = reportWidgets(reports, (id) => titles.get(id) ?? "Course", nameOf);

  const period = (pick: (p: OrgReportPeriod) => number) =>
    delta(pick(summary.current), pick(summary.previous));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="caption-upper text-muted-foreground">
          All assigned courses · {summary.membersAssigned} member
          {summary.membersAssigned === 1 ? "" : "s"} · {summary.courses} course
          {summary.courses === 1 ? "" : "s"}
        </p>
        <div className="flex gap-1" role="group" aria-label="Trend range">
          {RANGES.map((range) => (
            <Button
              key={range}
              size="sm"
              variant={range === weeks ? "default" : "outline"}
              aria-pressed={range === weeks}
              onClick={() => setWeeks(range)}
            >
              {range} weeks
            </Button>
          ))}
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Statistics
          label="Active learners"
          icon={GraduationCap}
          value={String(summary.current.activeLearners)}
          delta={period((p) => p.activeLearners)}
          description="last 30 days"
        />
        <Statistics
          label="Lessons completed"
          icon={TrendingUp}
          value={String(summary.current.lessonsCompleted)}
          delta={period((p) => p.lessonsCompleted)}
          description="last 30 days"
        />
        <Statistics
          label="Completion rate"
          icon={CheckCircle2}
          value={percent(summary.completionRate)}
          description={`${summary.completed} of ${summary.assignments - summary.notVisible} visible`}
        />
        <Statistics
          label="Average progress"
          icon={BookOpen}
          value={percent(summary.averageProgress)}
          description="across visible assignments"
        />
        <Statistics
          label="Time to complete"
          icon={Clock}
          value={
            summary.medianDaysToComplete === null
              ? "—"
              : `${summary.medianDaysToComplete} day${summary.medianDaysToComplete === 1 ? "" : "s"}`
          }
          description="median, from assignment"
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
        {w.courses && <WidgetRenderer widget={w.courses} />}
      </div>

      {reports.courses.length > 0 && <WidgetRenderer widget={w.courseTable} />}

      <div className="grid gap-6 lg:grid-cols-2">
        {reports.stalled.length > 0 ? (
          <WidgetRenderer widget={w.stalled} />
        ) : (
          <EmptyCard title="Stalled">Nobody in progress has gone quiet for 14 days.</EmptyCard>
        )}
        {reports.topLearners.length > 0 ? (
          <WidgetRenderer widget={w.topLearners} />
        ) : (
          <EmptyCard title="Most active (30 days)">
            No lessons completed in the last 30 days.
          </EmptyCard>
        )}
      </div>
    </div>
  );
};

const EmptyCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-hairline bg-card rounded-xs border px-4 py-6 text-sm">
    <p className="text-ink font-medium">{title}</p>
    <p className="text-muted-foreground mt-1">{children}</p>
  </div>
);
