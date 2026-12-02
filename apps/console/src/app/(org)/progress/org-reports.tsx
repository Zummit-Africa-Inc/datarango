"use client";

import { BookOpen, CheckCircle2, Clock, GraduationCap, TrendingUp } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Skeleton,
  Statistics,
  WidgetRenderer,
  type ChartWidget,
  type TableWidget,
} from "@datarango/ui";

import { formatRelative } from "@/components/console-ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { useOrgReports, type OrgReportPeriod } from "@/hooks/learning";
import { memberLabel, type OrgMember } from "@/hooks/orgs";

const RANGES = [4, 12, 26] as const;

/** Status is a state, so it wears the status colors; "not visible" is no state at all. */
const STATUS_COLORS = {
  Completed: "var(--success-solid)",
  "In progress": "var(--info-solid)",
  "Not started": "var(--warning-solid)",
  "Not visible": "var(--chart-muted)",
};

const short = (title: string) => (title.length > 18 ? `${title.slice(0, 17)}…` : title);

const weekLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const delta = (now: number, before: number) =>
  now === before ? undefined : `${now > before ? "+" : ""}${now - before}`;

const percent = (value: number | null) => (value === null ? "—" : `${Math.round(value)}%`);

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
  const titleOf = (courseId: string) => titles.get(courseId) ?? "Course";
  const weekLabels = reports.weeks.map((w) => weekLabel(w.weekStart));

  const learnersWidget: ChartWidget = {
    id: "active-learners",
    name: "Active learners per week",
    type: "data",
    dataType: "chart",
    chartType: "line",
    data: {
      labels: weekLabels,
      series: [{ name: "Learners", data: reports.weeks.map((w) => w.activeLearners) }],
    },
  };

  const lessonsWidget: ChartWidget = {
    id: "lessons",
    name: "Lessons completed per week",
    type: "data",
    dataType: "chart",
    chartType: "bar",
    data: {
      labels: weekLabels,
      series: [{ name: "Lessons", data: reports.weeks.map((w) => w.lessonsCompleted) }],
    },
  };

  const flowWidget: ChartWidget = {
    id: "assigned-vs-completed",
    name: "Assigned vs completed per week",
    type: "data",
    dataType: "chart",
    chartType: "bar",
    data: {
      labels: weekLabels,
      series: [
        { name: "Assigned", data: reports.weeks.map((w) => w.assigned) },
        {
          name: "Completed",
          data: reports.weeks.map((w) => w.completions),
          color: STATUS_COLORS.Completed,
        },
      ],
    },
  };

  const statusLabels = ["Completed", "In progress", "Not started", "Not visible"] as const;
  const statusValues = [
    summary.completed,
    summary.inProgress,
    summary.notStarted,
    summary.notVisible,
  ];
  const statusWidget: ChartWidget = {
    id: "status",
    name: "Where assignments stand",
    type: "data",
    dataType: "chart",
    chartType: "donut",
    data: {
      // Empty slices only clutter the legend.
      labels: statusLabels.filter((_, i) => statusValues[i]! > 0),
      colors: STATUS_COLORS,
      series: [{ name: "Assignments", data: statusValues.filter((v) => v > 0) }],
    },
  };

  const bandsWidget: ChartWidget = {
    id: "progress-bands",
    name: "How far learners are",
    type: "data",
    dataType: "chart",
    chartType: "bar",
    data: {
      labels: reports.progressBands.map((b) => b.label),
      series: [{ name: "Learners", data: reports.progressBands.map((b) => b.count) }],
    },
  };

  const weekdayWidget: ChartWidget = {
    id: "weekdays",
    name: "When people learn",
    type: "data",
    dataType: "chart",
    chartType: "bar",
    data: {
      labels: reports.weekdays.map((d) => d.day),
      series: [{ name: "Lessons", data: reports.weekdays.map((d) => d.lessonsCompleted) }],
    },
  };

  const coursesChart: ChartWidget | null =
    reports.courses.length > 0
      ? {
          id: "courses-chart",
          name: "Progress by course",
          type: "data",
          dataType: "chart",
          chartType: "bar",
          data: {
            labels: reports.courses.slice(0, 8).map((c) => short(titleOf(c.courseId))),
            series: [
              {
                name: "Completed",
                data: reports.courses.slice(0, 8).map((c) => c.completed),
                color: STATUS_COLORS["Completed"],
              },
              {
                name: "In progress",
                data: reports.courses.slice(0, 8).map((c) => c.inProgress),
                color: STATUS_COLORS["In progress"],
              },
              {
                name: "Not started",
                data: reports.courses.slice(0, 8).map((c) => c.notStarted),
                color: STATUS_COLORS["Not started"],
              },
            ],
          },
        }
      : null;

  const coursesTable: TableWidget = {
    id: "courses-table",
    name: "Courses",
    type: "data",
    dataType: "table",
    columns: [
      { key: "course", label: "Course" },
      { key: "assigned", label: "Assigned" },
      { key: "completion", label: "Completion" },
      { key: "average", label: "Avg progress" },
      { key: "last", label: "Last activity" },
    ],
    rows: reports.courses.map((c) => ({
      course: titleOf(c.courseId),
      assigned: c.assigned,
      completion: percent(c.completionRate),
      average: percent(c.averageProgress),
      last: c.lastActivityAt ? formatRelative(c.lastActivityAt) : "—",
    })),
  };

  const stalledTable: TableWidget = {
    id: "stalled",
    name: "Stalled (no activity in 14 days)",
    type: "data",
    dataType: "table",
    columns: [
      { key: "member", label: "Member" },
      { key: "course", label: "Course" },
      { key: "progress", label: "Progress" },
      { key: "last", label: "Last activity" },
    ],
    rows: reports.stalled.map((s) => ({
      member: nameOf(s.userId),
      course: titleOf(s.courseId),
      progress: `${s.percentComplete}%`,
      last: formatRelative(s.lastActivityAt),
    })),
  };

  const topTable: TableWidget = {
    id: "top-learners",
    name: "Most active (30 days)",
    type: "data",
    dataType: "table",
    columns: [
      { key: "member", label: "Member" },
      { key: "lessons", label: "Lessons" },
      { key: "courses", label: "Courses done" },
    ],
    rows: reports.topLearners.map((t) => ({
      member: nameOf(t.userId),
      lessons: t.lessonsCompleted30d,
      courses: `${t.coursesCompleted} of ${t.coursesAssigned}`,
    })),
  };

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
        <WidgetRenderer widget={learnersWidget} />
        <WidgetRenderer widget={lessonsWidget} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <WidgetRenderer widget={statusWidget} />
        <WidgetRenderer widget={bandsWidget} />
        <WidgetRenderer widget={weekdayWidget} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <WidgetRenderer widget={flowWidget} />
        {coursesChart && <WidgetRenderer widget={coursesChart} />}
      </div>

      {reports.courses.length > 0 && <WidgetRenderer widget={coursesTable} />}

      <div className="grid gap-6 lg:grid-cols-2">
        {reports.stalled.length > 0 ? (
          <WidgetRenderer widget={stalledTable} />
        ) : (
          <EmptyCard title="Stalled">Nobody in progress has gone quiet for 14 days.</EmptyCard>
        )}
        {reports.topLearners.length > 0 ? (
          <WidgetRenderer widget={topTable} />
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
