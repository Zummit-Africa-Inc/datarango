"use client";

import Link from "next/link";
import { useMemo } from "react";

import {
  Badge,
  createColumns,
  DataTable,
  ProgressBar,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { formatDateTime, humanize } from "@/components/detail-ui";
import { formatDate, formatRelative } from "@/components/people-ui";
import { COURSE_STATUS_LABEL } from "@/hooks/courses";
import type { PlatformUserOrg } from "@/hooks/people";
import {
  enrolmentProgress,
  type CreatorCourse,
  type EnrolmentSource,
  type LearnerAttempt,
  type LearnerCertificate,
  type LearnerEnrolment,
  type PersonCompetition,
} from "@/hooks/person-detail";
import type { StaffUserWallet } from "@/hooks/rewards";

const dim = "text-muted-foreground text-xs whitespace-nowrap";

const SOURCE_LABEL: Record<EnrolmentSource, string> = {
  free: "Free",
  subscription: "Their plan",
  seat: "Organization seat",
  payAsYouGo: "Bought",
  token: "Tokens",
};

/** A course title, linked when staff can open it. */
const CourseLink = ({ id, title, link }: { id: string; title: string | null; link: boolean }) =>
  link && title ? (
    <Link href={`/courses/${id}`} className="text-foreground font-medium hover:underline">
      {title}
    </Link>
  ) : (
    <span className="text-foreground font-medium">{title ?? "Deleted course"}</span>
  );

export const EnrolmentTable = ({
  enrolments,
  linkCourses,
}: {
  enrolments: LearnerEnrolment[];
  linkCourses: boolean;
}) => {
  const paged = useClientPage(enrolments, 10);
  const columns = useMemo(
    () =>
      createColumns<LearnerEnrolment>({
        columns: [
          {
            id: "course",
            header: "Course",
            cell: ({ row: { original: e } }) => (
              <div className="min-w-48 whitespace-normal">
                <CourseLink id={e.courseId} title={e.title} link={linkCourses} />
              </div>
            ),
          },
          {
            id: "progress",
            header: "Progress",
            cell: ({ row: { original: e } }) => (
              <div className="min-w-36">
                <ProgressBar
                  size="sm"
                  showValue
                  value={enrolmentProgress(e)}
                  label={`Progress in ${e.title ?? "the course"}`}
                />
                {e.lessons > 0 && (
                  <span className={dim}>
                    {Math.min(e.lessonsDone, e.lessons)} of {e.lessons} lessons
                  </span>
                )}
              </div>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: e } }) =>
              e.completedAt ? (
                <Badge tone="success">Completed {formatDate(e.completedAt)}</Badge>
              ) : e.finalTestPassedAt ? (
                <Badge tone="primary">Test passed</Badge>
              ) : (
                <Badge tone="neutral">In progress</Badge>
              ),
          },
          {
            id: "source",
            header: "Got it through",
            cell: ({ row: { original: e } }) => (
              <span className={dim}>
                {e.throughOrganization ? "Organization seat" : SOURCE_LABEL[e.source]}
              </span>
            ),
          },
          {
            id: "started",
            header: "Started",
            cell: ({ row }) => <span className={dim}>{formatDate(row.original.startedAt)}</span>,
          },
          {
            id: "active",
            header: "Last active",
            cell: ({ row }) => (
              <span className={dim}>{formatRelative(row.original.lastActivityAt)}</span>
            ),
          },
        ] satisfies Column<LearnerEnrolment>[],
      }),
    [linkCourses],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "Not enrolled in any course." }}
    />
  );
};

export const CertificateTable = ({ certificates }: { certificates: LearnerCertificate[] }) => {
  const paged = useClientPage(certificates, 10);
  const columns = useMemo(
    () =>
      createColumns<LearnerCertificate>({
        columns: [
          {
            id: "course",
            header: "Course",
            cell: ({ row }) => (
              <span className="text-foreground font-medium">{row.original.courseTitle}</span>
            ),
          },
          {
            id: "serial",
            header: "Certificate number",
            cell: ({ row }) => <span className="mono-data text-xs">{row.original.serial}</span>,
          },
          {
            id: "issued",
            header: "Issued",
            cell: ({ row }) => <span className={dim}>{formatDate(row.original.issuedAt)}</span>,
          },
        ] satisfies Column<LearnerCertificate>[],
      }),
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "No certificates yet." }}
    />
  );
};

const attemptResult = (a: LearnerAttempt) =>
  a.invalidated
    ? { label: "Cancelled", tone: "danger" as const }
    : a.proctoringHold
      ? { label: "Held for proctoring", tone: "warning" as const }
      : a.status !== "graded"
        ? { label: "Waiting to be graded", tone: "warning" as const }
        : a.passed
          ? { label: "Passed", tone: "success" as const }
          : { label: "Not passed", tone: "neutral" as const };

export const AttemptTable = ({ attempts }: { attempts: LearnerAttempt[] }) => {
  const paged = useClientPage(attempts, 10);
  const columns = useMemo(
    () =>
      createColumns<LearnerAttempt>({
        columns: [
          {
            id: "quiz",
            header: "Quiz",
            cell: ({ row: { original: a } }) => (
              <div className="min-w-48 whitespace-normal">
                <span className="text-foreground font-medium">{a.quizTitle ?? "Deleted quiz"}</span>
                <span className={`${dim} block`}>
                  {a.context === "standalone" ? "On its own" : humanize(a.context)}
                  {a.proctored && ", proctored"}
                </span>
              </div>
            ),
          },
          {
            id: "score",
            header: "Score",
            cell: ({ row: { original: a } }) => (
              <span className="tabular-nums">
                {a.scorePercent}%
                <span className={`${dim} block`}>
                  {a.pointsAwarded} of {a.pointsAvailable} points
                </span>
              </span>
            ),
          },
          {
            id: "result",
            header: "Result",
            cell: ({ row }) => {
              const result = attemptResult(row.original);
              return <Badge tone={result.tone}>{result.label}</Badge>;
            },
          },
          {
            id: "submitted",
            header: "Submitted",
            cell: ({ row }) => (
              <span className={dim}>{formatDateTime(row.original.submittedAt)}</span>
            ),
          },
        ] satisfies Column<LearnerAttempt>[],
      }),
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "No quizzes taken." }}
    />
  );
};

export const PersonCompetitionTable = ({
  competitions,
  linkCompetitions,
}: {
  competitions: PersonCompetition[];
  linkCompetitions: boolean;
}) => {
  const paged = useClientPage(competitions, 10);
  const columns = useMemo(
    () =>
      createColumns<PersonCompetition>({
        columns: [
          {
            id: "title",
            header: "Competition",
            cell: ({ row: { original: c } }) =>
              linkCompetitions && c.platform ? (
                <Link
                  href={`/competitions/${c.competitionId}`}
                  className="text-foreground font-medium hover:underline"
                >
                  {c.title}
                </Link>
              ) : (
                <span className="text-foreground font-medium">{c.title}</span>
              ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row }) => (
              <Badge tone={row.original.status === "open" ? "success" : "neutral"}>
                {humanize(row.original.status)}
              </Badge>
            ),
          },
          {
            id: "submissions",
            header: "Submissions",
            cell: ({ row }) => <span className="tabular-nums">{row.original.submissions}</span>,
          },
          {
            id: "last",
            header: "Last submitted",
            cell: ({ row }) => (
              <span className={dim}>
                {row.original.lastSubmittedAt ? formatDate(row.original.lastSubmittedAt) : "—"}
              </span>
            ),
          },
          {
            id: "joined",
            header: "Joined",
            cell: ({ row }) => <span className={dim}>{formatDate(row.original.joinedAt)}</span>,
          },
          {
            id: "ends",
            header: "Ends",
            cell: ({ row }) => (
              <span className={dim}>
                {row.original.endsAt ? formatDate(row.original.endsAt) : "—"}
              </span>
            ),
          },
        ] satisfies Column<PersonCompetition>[],
      }),
    [linkCompetitions],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "Hasn't joined a competition." }}
    />
  );
};

export const CreatorCourseTable = ({
  courses,
  linkCourses,
}: {
  courses: CreatorCourse[];
  linkCourses: boolean;
}) => {
  const paged = useClientPage(courses, 10);
  const columns = useMemo(
    () =>
      createColumns<CreatorCourse>({
        columns: [
          {
            id: "course",
            header: "Course",
            cell: ({ row: { original: c } }) => (
              <div className="min-w-48 whitespace-normal">
                <CourseLink id={c.id} title={c.title} link={linkCourses} />
              </div>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row }) => (
              <Badge tone={COURSE_TONE[row.original.status]}>
                {COURSE_STATUS_LABEL[row.original.status]}
              </Badge>
            ),
          },
          {
            id: "difficulty",
            header: "Level",
            cell: ({ row }) => (
              <span className={dim}>
                {row.original.difficulty ? humanize(row.original.difficulty) : "—"}
              </span>
            ),
          },
          {
            id: "enrolments",
            header: "Learners",
            cell: ({ row }) => (
              <span className="tabular-nums">{row.original.enrolments.toLocaleString()}</span>
            ),
          },
          {
            id: "completed",
            header: "Completed",
            cell: ({ row: { original: c } }) => (
              <span className="tabular-nums">
                {c.completed.toLocaleString()}
                {c.enrolments > 0 && (
                  <span className="text-muted-foreground text-xs">
                    {" "}
                    ({Math.round((c.completed / c.enrolments) * 100)}%)
                  </span>
                )}
              </span>
            ),
          },
          {
            id: "created",
            header: "Created",
            cell: ({ row }) => <span className={dim}>{formatDate(row.original.createdAt)}</span>,
          },
          {
            id: "updated",
            header: "Last changed",
            cell: ({ row }) => (
              <span className={dim}>{formatRelative(row.original.updatedAt)}</span>
            ),
          },
        ] satisfies Column<CreatorCourse>[],
      }),
    [linkCourses],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "No courses yet." }}
    />
  );
};

export const COURSE_TONE = {
  draft: "neutral",
  review: "warning",
  published: "success",
  archived: "neutral",
} as const;

export const WalletTable = ({ wallet }: { wallet: StaffUserWallet }) => {
  const paged = useClientPage(wallet.entries, 10);
  const columns = useMemo(
    () =>
      createColumns<StaffUserWallet["entries"][number]>({
        columns: [
          {
            id: "what",
            header: "What",
            cell: ({ row: { original: e } }) => (
              <div className="min-w-48 whitespace-normal">
                <span className="text-foreground font-medium">{humanize(e.kind)}</span>
                {e.memo && <span className="text-muted-foreground block text-xs">{e.memo}</span>}
              </div>
            ),
          },
          {
            id: "amount",
            header: "Tokens",
            cell: ({ row: { original: e } }) => (
              <span className={`tabular-nums ${e.amount > 0 ? "text-success" : ""}`}>
                {e.amount > 0 ? "+" : ""}
                {e.amount.toLocaleString()}
              </span>
            ),
          },
          {
            id: "after",
            header: "Balance after",
            cell: ({ row }) => (
              <span className="tabular-nums">{row.original.balanceAfter.toLocaleString()}</span>
            ),
          },
          {
            id: "at",
            header: "When",
            cell: ({ row }) => (
              <span className={dim}>{formatDateTime(row.original.createdAt)}</span>
            ),
          },
        ] satisfies Column<StaffUserWallet["entries"][number]>[],
      }),
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "Nothing in or out yet." }}
    />
  );
};

export const MembershipTable = ({
  orgs,
  linkOrgs,
}: {
  orgs: PlatformUserOrg[];
  linkOrgs: boolean;
}) => {
  const paged = useClientPage(orgs, 10);
  const columns = useMemo(
    () =>
      createColumns<PlatformUserOrg>({
        columns: [
          {
            id: "name",
            header: "Organization",
            cell: ({ row: { original: o } }) =>
              linkOrgs ? (
                <Link
                  href={`/organizations/${o.orgId}`}
                  className="text-foreground font-medium hover:underline"
                >
                  {o.name}
                </Link>
              ) : (
                <span className="text-foreground font-medium">{o.name}</span>
              ),
          },
          {
            id: "role",
            header: "Role",
            cell: ({ row }) => (
              <span className="text-muted-foreground">{humanize(row.original.role)}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: o } }) => (
              <div className="flex flex-wrap gap-1">
                <Badge tone={o.active ? "success" : "neutral"}>
                  {o.active ? "Member" : "Removed"}
                </Badge>
                {o.orgSuspended && <Badge tone="danger">Organization suspended</Badge>}
              </div>
            ),
          },
        ] satisfies Column<PlatformUserOrg>[],
      }),
    [linkOrgs],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "Not a member of any organization." }}
    />
  );
};
