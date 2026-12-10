import { useFormatter, useTranslations } from "next-intl";
import type { ChartWidget, TableWidget } from "@datarango/ui";
import { useFormatRelative } from "@/components/console-ui";
import type { OrgReports } from "@/hooks/learning";

/**
 * The learning charts, built once from learning's `org_reports` read and shown
 * on both the Dashboard and Reports, so the two pages can't disagree.
 */

/** Status is a state, so it wears the status colors; "not visible" is no state at all. */
const STATUS_COLOR = {
  completed: "var(--success-solid)",
  inProgress: "var(--info-solid)",
  notStarted: "var(--warning-solid)",
  notVisible: "var(--chart-muted)",
} as const;
const STATUSES = ["completed", "inProgress", "notStarted", "notVisible"] as const;

/** The server names weekdays by their English three-letter abbreviation, Monday first. */
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const shortTitle = (title: string) => (title.length > 18 ? `${title.slice(0, 17)}…` : title);

export const delta = (now: number, before: number) =>
  now === before ? undefined : `${now > before ? "+" : ""}${now - before}`;

/** A whole percentage in the reader's locale, or a dash when there's nothing to measure. */
export const usePercent = () => {
  const format = useFormatter();
  return (value: number | null) =>
    value === null ? "—" : format.number(Math.round(value) / 100, { style: "percent" });
};

type Lookup = (id: string) => string;

const chart = (
  id: string,
  name: string,
  chartType: ChartWidget["chartType"],
  data: ChartWidget["data"],
  emptyMessage: string,
): ChartWidget => ({ id, name, type: "data", dataType: "chart", chartType, data, emptyMessage });

const table = (
  id: string,
  name: string,
  columns: TableWidget["columns"],
  rows: TableWidget["rows"],
  emptyMessage: string,
): TableWidget => ({ id, name, type: "data", dataType: "table", columns, rows, emptyMessage });

export const useReportWidgets = () => {
  const t = useTranslations("console.reportWidgets");
  const ts = useTranslations("console.progressStatus");
  const format = useFormatter();
  const formatRelative = useFormatRelative();
  const percent = usePercent();

  const weekLabel = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short" });
  const dayLabel = (day: string) => {
    const index = WEEKDAYS.indexOf(day);
    // 2024-01-01 was a Monday.
    return index < 0
      ? day
      : format.dateTime(new Date(Date.UTC(2024, 0, 1 + index)), {
          weekday: "short",
          timeZone: "UTC",
        });
  };

  return (reports: OrgReports, titleOf: Lookup, nameOf: Lookup) => {
    const { summary } = reports;
    const weekLabels = reports.weeks.map((w) => weekLabel(w.weekStart));
    const topCourses = reports.courses.slice(0, 8);
    const label = Object.fromEntries(STATUSES.map((s) => [s, ts(s)])) as Record<
      (typeof STATUSES)[number],
      string
    >;
    const colors = Object.fromEntries(STATUSES.map((s) => [label[s], STATUS_COLOR[s]]));
    const statusValues = STATUSES.map((s) => summary[s]);
    // With nothing assigned yet every slice is zero; keep them all so the legend
    // still says which states assignments will be counted in.
    const anyStatus = statusValues.some((v) => v > 0);

    return {
      learners: chart(
        "active-learners",
        t("learners.name"),
        "line",
        {
          labels: weekLabels,
          series: [{ name: t("learnersSeries"), data: reports.weeks.map((w) => w.activeLearners) }],
        },
        t("learners.empty"),
      ),
      lessons: chart(
        "lessons",
        t("lessons.name"),
        "bar",
        {
          labels: weekLabels,
          series: [
            { name: t("lessonsSeries"), data: reports.weeks.map((w) => w.lessonsCompleted) },
          ],
        },
        t("lessons.empty"),
      ),
      flow: chart(
        "assigned-vs-completed",
        t("flow.name"),
        "bar",
        {
          labels: weekLabels,
          series: [
            { name: t("assignedSeries"), data: reports.weeks.map((w) => w.assigned) },
            {
              name: label.completed,
              data: reports.weeks.map((w) => w.completions),
              color: STATUS_COLOR.completed,
            },
          ],
        },
        t("flow.empty"),
      ),
      status: chart(
        "status",
        t("status.name"),
        "donut",
        {
          // Empty slices only clutter the legend.
          labels: STATUSES.filter((_, i) => !anyStatus || statusValues[i]! > 0).map(
            (s) => label[s],
          ),
          colors,
          series: [
            {
              name: t("assignmentsSeries"),
              data: statusValues.filter((v) => !anyStatus || v > 0),
            },
          ],
        },
        t("status.empty"),
      ),
      bands: chart(
        "progress-bands",
        t("bands.name"),
        "bar",
        {
          labels: reports.progressBands.map((b) => b.label),
          series: [{ name: t("learnersSeries"), data: reports.progressBands.map((b) => b.count) }],
        },
        t("bands.empty"),
      ),
      weekdays: chart(
        "weekdays",
        t("weekdays.name"),
        "bar",
        {
          labels: reports.weekdays.map((d) => dayLabel(d.day)),
          series: [
            { name: t("lessonsSeries"), data: reports.weekdays.map((d) => d.lessonsCompleted) },
          ],
        },
        t("weekdays.empty"),
      ),
      courses: chart(
        "courses-chart",
        t("courses.name"),
        "bar",
        {
          labels: topCourses.map((c) => shortTitle(titleOf(c.courseId))),
          series: [
            {
              name: label.completed,
              data: topCourses.map((c) => c.completed),
              color: STATUS_COLOR.completed,
            },
            {
              name: label.inProgress,
              data: topCourses.map((c) => c.inProgress),
              color: STATUS_COLOR.inProgress,
            },
            {
              name: label.notStarted,
              data: topCourses.map((c) => c.notStarted),
              color: STATUS_COLOR.notStarted,
            },
          ],
        },
        t("courses.empty"),
      ),
      courseTable: table(
        "courses-table",
        t("courseTable.name"),
        [
          { key: "course", label: t("columns.course") },
          { key: "assigned", label: t("columns.assigned") },
          { key: "completion", label: t("columns.completion") },
          { key: "average", label: t("columns.average") },
          { key: "last", label: t("columns.last") },
        ],
        reports.courses.map((c) => ({
          course: titleOf(c.courseId),
          assigned: c.assigned,
          completion: percent(c.completionRate),
          average: percent(c.averageProgress),
          last: c.lastActivityAt ? formatRelative(c.lastActivityAt) : "—",
        })),
        t("courseTable.empty"),
      ),
      stalled: table(
        "stalled",
        t("stalled.name"),
        [
          { key: "member", label: t("columns.member") },
          { key: "course", label: t("columns.course") },
          { key: "progress", label: t("columns.progress") },
          { key: "last", label: t("columns.last") },
        ],
        reports.stalled.map((s) => ({
          member: nameOf(s.userId),
          course: titleOf(s.courseId),
          progress: percent(s.percentComplete),
          last: formatRelative(s.lastActivityAt),
        })),
        t("stalled.empty"),
      ),
      topLearners: table(
        "top-learners",
        t("topLearners.name"),
        [
          { key: "member", label: t("columns.member") },
          { key: "lessons", label: t("columns.lessons") },
          { key: "courses", label: t("columns.coursesDone") },
        ],
        reports.topLearners.map((l) => ({
          member: nameOf(l.userId),
          lessons: l.lessonsCompleted30d,
          courses: t("coursesOf", { done: l.coursesCompleted, assigned: l.coursesAssigned }),
        })),
        t("topLearners.empty"),
      ),
    };
  };
};
