"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, CircleDashed, EyeOff, Users } from "lucide-react";

import { useActiveOrg, usePermission, usePermissionSomewhere } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  PageLayout,
  Skeleton,
  Statistics,
  createColumns,
  type Column,
} from "@datarango/ui";

import { memberLabel, useOrgMembers, type OrgMember } from "@/hooks/orgs";
import {
  useDiscoverCourses,
  useOrgAssignments,
  useOrgCourseReport,
  type OrgMemberProgress,
} from "@/hooks/learning";

import { OrgReportsPanel } from "./org-reports";

/** The buckets the server already counts, reused as the filter. */
type Bucket = "all" | "completed" | "inProgress" | "notStarted" | "notVisible";

export default function ProgressPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.progress");
  const ts = useTranslations("console.progressStatus");
  const canViewReports = usePermissionSomewhere("org.reports.view");
  const canViewMembers = usePermission("org.members.view");

  const [courseId, setCourseId] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>("all");

  const { data: assignmentData, isLoading: assignmentsLoading } = useOrgAssignments(activeOrgId);
  const { data: courseList } = useDiscoverCourses({ pageSize: 100 });
  const { data: members } = useOrgMembers(canViewMembers ? activeOrgId : null);
  const {
    data: report,
    isLoading: reportLoading,
    error: reportError,
  } = useOrgCourseReport(canViewReports ? activeOrgId : null, courseId);

  const assignments = useMemo(() => assignmentData?.assignments ?? [], [assignmentData]);
  const courseTitles = useMemo(
    () => new Map((courseList?.courses ?? []).map((c) => [c.id, c.title] as const)),
    [courseList],
  );
  const byUserId = useMemo(
    () => new Map((members ?? []).map((m) => [m.userId, m] as const)),
    [members],
  );

  /**
   * Only courses this org has actually assigned. Driving the picker from the
   * catalogue instead would offer hundreds of courses whose report is
   * guaranteed empty, and hide the handful that matter.
   */
  const assignedCourses = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of assignments) counts.set(a.courseId, (counts.get(a.courseId) ?? 0) + 1);
    return [...counts.entries()]
      .map(([id, count]) => ({ id, count, title: courseTitles.get(id) ?? null }))
      .sort((a, b) => (a.title ?? a.id).localeCompare(b.title ?? b.id));
  }, [assignments, courseTitles]);

  // Land on the first course rather than an empty pane; re-pick if the current
  // selection disappears (last assignment withdrawn, org switched).
  useEffect(() => {
    if (assignedCourses.length === 0) {
      setCourseId(null);
      return;
    }
    if (!courseId || !assignedCourses.some((c) => c.id === courseId)) {
      setCourseId(assignedCourses[0]!.id);
    }
  }, [assignedCourses, courseId]);

  const rows = useMemo(() => {
    const all = report?.members ?? [];
    switch (bucket) {
      case "completed":
        return all.filter((m) => m.completed);
      case "inProgress":
        return all.filter((m) => m.progressVisible && !m.completed && m.lessonsCompleted > 0);
      case "notStarted":
        return all.filter((m) => m.progressVisible && !m.completed && m.lessonsCompleted === 0);
      case "notVisible":
        return all.filter((m) => !m.progressVisible);
      default:
        return all;
    }
  }, [report, bucket]);

  if (!canViewReports) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice title={t("noAccess")}>
          {t.rich("noAccessBody", {
            view: () => <Code>org.reports.view</Code>,
            assign: () => <Code>org.courses.assign</Code>,
          })}
        </Notice>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {/*
        Always shown: with nothing assigned the charts sit at zero, which tells
        a new organization what this page will report once members are learning.
      */}
      {activeOrgId && <OrgReportsPanel orgId={activeOrgId} members={byUserId} />}

      <h2 className="font-display text-foreground pt-4 text-lg">{t("byCourse")}</h2>

      {assignmentsLoading ? (
        <Skeleton skeleton="table" rows={3} columns={2} />
      ) : assignedCourses.length === 0 ? (
        <Notice title={t("nothing")}>{t("nothingBody")}</Notice>
      ) : (
        <>
          <section className="space-y-2">
            <p className="caption-upper text-muted-foreground">{t("assignedCourses")}</p>
            <div className="flex flex-wrap gap-2">
              {assignedCourses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  aria-pressed={course.id === courseId}
                  onClick={() => {
                    setCourseId(course.id);
                    setBucket("all");
                  }}
                  className={`border-border flex items-center gap-2 rounded-xs border px-3 py-2 text-sm transition-colors ${
                    course.id === courseId ? "bg-muted" : "hover:bg-muted/50"
                  }`}
                >
                  <BookOpen className="text-muted-foreground size-4 shrink-0" />
                  {course.title ?? (
                    <span className="text-muted-foreground font-mono text-xs">
                      {course.id.slice(0, 8)}…
                    </span>
                  )}
                  <span className="text-muted-foreground text-xs">{course.count}</span>
                </button>
              ))}
            </div>
          </section>

          {reportError ? (
            <Notice title={t("loadFailed")}>{reportError.message}</Notice>
          ) : reportLoading || !report ? (
            <>
              <Skeleton skeleton="statistics" />
              <Skeleton skeleton="table" rows={5} columns={4} />
            </>
          ) : (
            <>
              {report.summary && (
                <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Statistics
                    label={t("assigned")}
                    value={String(report.summary.assigned)}
                    icon={Users}
                    description={t("members")}
                  />
                  <Statistics
                    label={ts("completed")}
                    value={String(report.summary.completed)}
                    icon={CheckCircle2}
                  />
                  <Statistics
                    label={ts("inProgress")}
                    value={String(report.summary.inProgress)}
                    icon={CircleDashed}
                  />
                  {/*
                    Not started counts only members the report can actually see.
                    The not-visible ones get their own tile rather than a
                    footnote on this one — hanging them off "Not started" is
                    exactly the misreading the flag exists to prevent.
                  */}
                  <Statistics
                    label={ts("notStarted")}
                    value={String(report.summary.notStarted)}
                    icon={CircleDashed}
                  />
                  {report.summary.progressNotVisible > 0 && (
                    <Statistics
                      label={ts("notVisible")}
                      value={String(report.summary.progressNotVisible)}
                      icon={EyeOff}
                      description={t("ownEnrollment")}
                    />
                  )}
                </section>
              )}

              {report.summary && (
                <BucketFilter summary={report.summary} active={bucket} onChange={setBucket} />
              )}

              <ProgressTable rows={rows} byUserId={byUserId} canViewMembers={canViewMembers} />

              {/*
                Stated where the number is, not in a footnote: a manager reading
                "0 of 12" for someone who has actually finished would chase the
                wrong person, and this is the one row where the report cannot
                answer the question it is being asked.
              */}
              {(report.summary?.progressNotVisible ?? 0) > 0 && (
                <p className="text-muted-foreground text-xs">
                  {t("notVisibleNote", { count: report.summary!.progressNotVisible })}
                </p>
              )}
            </>
          )}
        </>
      )}
    </PageLayout>
  );
}

const BucketFilter = ({
  summary,
  active,
  onChange,
}: {
  summary: {
    assigned: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    progressNotVisible: number;
  };
  active: Bucket;
  onChange: (next: Bucket) => void;
}) => {
  const t = useTranslations("console.progress");
  const ts = useTranslations("console.progressStatus");
  const options: { key: Bucket; label: string; count: number }[] = [
    { key: "all", label: t("all"), count: summary.assigned },
    { key: "completed", label: ts("completed"), count: summary.completed },
    { key: "inProgress", label: ts("inProgress"), count: summary.inProgress },
    { key: "notStarted", label: ts("notStarted"), count: summary.notStarted },
    { key: "notVisible", label: ts("notVisible"), count: summary.progressNotVisible },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {options
        // A bucket with nobody in it is noise — except "All", which anchors the row.
        .filter((option) => option.key === "all" || option.count > 0)
        .map((option) => (
          <Button
            key={option.key}
            size="sm"
            variant={option.key === active ? "default" : "outline"}
            onClick={() => onChange(option.key)}
          >
            {option.label}
            <span className="ms-1.5 opacity-70">{option.count}</span>
          </Button>
        ))}
    </div>
  );
};

const ProgressTable = ({
  rows,
  byUserId,
  canViewMembers,
}: {
  rows: OrgMemberProgress[];
  byUserId: Map<string, OrgMember>;
  canViewMembers: boolean;
}) => {
  const t = useTranslations("console.progress");
  const columns = useMemo(
    () =>
      createColumns<OrgMemberProgress>({
        columns: (["member", "progress", "activity"] as const).map(
          (part) =>
            ({
              id: part,
              header: t(
                part === "member" ? "member" : part === "progress" ? "progress" : "lastActivity",
              ),
              cell: ({ row }) => (
                <MemberProgressCell
                  part={part}
                  progress={row.original}
                  member={byUserId.get(row.original.userId)}
                  canViewMembers={canViewMembers}
                />
              ),
            }) satisfies Column<OrgMemberProgress>,
        ),
      }),
    [t, byUserId, canViewMembers],
  );
  return (
    <DataTable
      columns={columns}
      data={rows}
      total={rows.length}
      pageSize={Math.max(rows.length, 1)}
      onPageChange={() => undefined}
      showPageSizeChange={false}
      empty={{ title: t("emptyGroup") }}
    />
  );
};

/** One cell of a member's progress row. */
const MemberProgressCell = ({
  part,
  progress,
  member,
  canViewMembers,
}: {
  part: "member" | "progress" | "activity";
  progress: OrgMemberProgress;
  member: OrgMember | undefined;
  canViewMembers: boolean;
}) => {
  const t = useTranslations("console.progress.row");
  const format = useFormatter();
  const day = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });
  if (part === "member")
    return (
      <span className="block min-w-0">
        {member ? (
          <>
            <span className="text-foreground block truncate">{memberLabel(member)}</span>
            {member.displayName && member.email && (
              <span className="text-muted-foreground block truncate text-xs">{member.email}</span>
            )}
          </>
        ) : (
          // Assigned before they left, or a role that can't list members — say
          // which rather than rendering a bare uuid as if it were a name.
          <span className="text-muted-foreground font-mono text-xs">
            {progress.userId.slice(0, 8)}…{" "}
            <span className="font-sans">{canViewMembers ? t("former") : t("nameNeeds")}</span>
          </span>
        )}
      </span>
    );

  if (part === "progress")
    return (
      <span className="block min-w-48">
        {!progress.progressVisible ? (
          <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
            <EyeOff className="size-3.5 shrink-0" />
            {t("private")}
          </span>
        ) : (
          <>
            <span className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {t("lessons", { done: progress.lessonsCompleted, count: progress.lessonsTotal })}
                {progress.modulesTotal > 0 &&
                  ` · ${t("modules", { done: progress.modulesCompleted, count: progress.modulesTotal })}`}
              </span>
              <span className="text-muted-foreground">
                {format.number(progress.percentComplete / 100, { style: "percent" })}
              </span>
            </span>
            <span
              role="progressbar"
              aria-valuenow={progress.percentComplete}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("complete", { percent: progress.percentComplete / 100 })}
              className="bg-muted mt-1.5 block h-2 rounded-full"
            >
              <span
                className={`block h-2 rounded-full transition-all ${
                  progress.completed ? "bg-success-solid" : "bg-primary"
                }`}
                style={{ width: `${progress.percentComplete}%` }}
              />
            </span>
          </>
        )}
      </span>
    );

  return (
    <span className="text-muted-foreground text-xs">
      {progress.completed ? (
        <Badge variant="success">
          {progress.completedAt
            ? t("completedOn", { date: day(progress.completedAt) })
            : t("completed")}
        </Badge>
      ) : !progress.progressVisible ? (
        <span>{t("assignedOn", { date: day(progress.assignedAt) })}</span>
      ) : progress.lastActivityAt ? (
        day(progress.lastActivityAt)
      ) : (
        <Badge variant="outline">{t("notStarted")}</Badge>
      )}
    </span>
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
