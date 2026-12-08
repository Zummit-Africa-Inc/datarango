import type { ChartWidget, TableWidget } from "@datarango/ui";

import { formatRelative } from "@/components/console-ui";
import type { OrgReports } from "@/hooks/learning";

/**
 * The learning charts, built once from learning's `org_reports` read and shown
 * on both the Dashboard and Reports, so the two pages can't disagree.
 */

/** Status is a state, so it wears the status colors; "not visible" is no state at all. */
export const STATUS_COLORS = {
  Completed: "var(--success-solid)",
  "In progress": "var(--info-solid)",
  "Not started": "var(--warning-solid)",
  "Not visible": "var(--chart-muted)",
};

export const shortTitle = (title: string) => (title.length > 18 ? `${title.slice(0, 17)}…` : title);

export const weekLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export const percent = (value: number | null) => (value === null ? "—" : `${Math.round(value)}%`);

export const delta = (now: number, before: number) =>
  now === before ? undefined : `${now > before ? "+" : ""}${now - before}`;

type Lookup = (id: string) => string;

const chart = (
  id: string,
  name: string,
  chartType: ChartWidget["chartType"],
  data: ChartWidget["data"],
  emptyMessage: string,
): ChartWidget => ({ id, name, type: "data", dataType: "chart", chartType, data, emptyMessage });

export const reportWidgets = (reports: OrgReports, titleOf: Lookup, nameOf: Lookup) => {
  const { summary } = reports;
  const weekLabels = reports.weeks.map((w) => weekLabel(w.weekStart));
  const topCourses = reports.courses.slice(0, 8);

  const statusLabels = ["Completed", "In progress", "Not started", "Not visible"] as const;
  const statusValues = [
    summary.completed,
    summary.inProgress,
    summary.notStarted,
    summary.notVisible,
  ];

  const table = (
    id: string,
    name: string,
    columns: TableWidget["columns"],
    rows: TableWidget["rows"],
    emptyMessage: string,
  ): TableWidget => ({ id, name, type: "data", dataType: "table", columns, rows, emptyMessage });

  // With nothing assigned yet every slice is zero; keep them all so the legend
  // still says which states assignments will be counted in.
  const anyStatus = statusValues.some((v) => v > 0);

  return {
    learners: chart(
      "active-learners",
      "Active learners per week",
      "line",
      {
        labels: weekLabels,
        series: [{ name: "Learners", data: reports.weeks.map((w) => w.activeLearners) }],
      },
      "Members who complete a lesson in a week are counted here.",
    ),

    lessons: chart(
      "lessons",
      "Lessons completed per week",
      "bar",
      {
        labels: weekLabels,
        series: [{ name: "Lessons", data: reports.weeks.map((w) => w.lessonsCompleted) }],
      },
      "Lessons members finish on assigned courses, week by week.",
    ),

    flow: chart(
      "assigned-vs-completed",
      "Assigned vs completed per week",
      "bar",
      {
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
      "Courses you assign, and the ones members finish, each week.",
    ),

    status: chart(
      "status",
      "Where assignments stand",
      "donut",
      {
        // Empty slices only clutter the legend.
        labels: statusLabels.filter((_, i) => !anyStatus || statusValues[i]! > 0),
        colors: STATUS_COLORS,
        series: [{ name: "Assignments", data: statusValues.filter((v) => !anyStatus || v > 0) }],
      },
      "No assignments yet",
    ),

    bands: chart(
      "progress-bands",
      "How far learners are",
      "bar",
      {
        labels: reports.progressBands.map((b) => b.label),
        series: [{ name: "Learners", data: reports.progressBands.map((b) => b.count) }],
      },
      "Each assigned learner, grouped by how much of the course they've done.",
    ),

    weekdays: chart(
      "weekdays",
      "When people learn",
      "bar",
      {
        labels: reports.weekdays.map((d) => d.day),
        series: [{ name: "Lessons", data: reports.weekdays.map((d) => d.lessonsCompleted) }],
      },
      "Lessons completed in the last 30 days, by day of the week.",
    ),

    courses: chart(
      "courses-chart",
      "Progress by course",
      "bar",
      {
        labels: topCourses.map((c) => shortTitle(titleOf(c.courseId))),
        series: [
          {
            name: "Completed",
            data: topCourses.map((c) => c.completed),
            color: STATUS_COLORS.Completed,
          },
          {
            name: "In progress",
            data: topCourses.map((c) => c.inProgress),
            color: STATUS_COLORS["In progress"],
          },
          {
            name: "Not started",
            data: topCourses.map((c) => c.notStarted),
            color: STATUS_COLORS["Not started"],
          },
        ],
      },
      "Each assigned course, split into completed, in progress and not started.",
    ),

    courseTable: table(
      "courses-table",
      "Courses",
      [
        { key: "course", label: "Course" },
        { key: "assigned", label: "Assigned" },
        { key: "completion", label: "Completion" },
        { key: "average", label: "Avg progress" },
        { key: "last", label: "Last activity" },
      ],
      reports.courses.map((c) => ({
        course: titleOf(c.courseId),
        assigned: c.assigned,
        completion: percent(c.completionRate),
        average: percent(c.averageProgress),
        last: c.lastActivityAt ? formatRelative(c.lastActivityAt) : "—",
      })),
      "Assign a course and its completion and average progress appear here.",
    ),

    stalled: table(
      "stalled",
      "Stalled (no activity in 14 days)",
      [
        { key: "member", label: "Member" },
        { key: "course", label: "Course" },
        { key: "progress", label: "Progress" },
        { key: "last", label: "Last activity" },
      ],
      reports.stalled.map((s) => ({
        member: nameOf(s.userId),
        course: titleOf(s.courseId),
        progress: `${s.percentComplete}%`,
        last: formatRelative(s.lastActivityAt),
      })),
      "Members who started a course but have done nothing for 14 days are listed here.",
    ),

    topLearners: table(
      "top-learners",
      "Most active (30 days)",
      [
        { key: "member", label: "Member" },
        { key: "lessons", label: "Lessons" },
        { key: "courses", label: "Courses done" },
      ],
      reports.topLearners.map((t) => ({
        member: nameOf(t.userId),
        lessons: t.lessonsCompleted30d,
        courses: `${t.coursesCompleted} of ${t.coursesAssigned}`,
      })),
      "The members who completed the most lessons in the last 30 days are listed here.",
    ),
  };
};
