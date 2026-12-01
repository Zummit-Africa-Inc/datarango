"use client";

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

import { Notice, Permission, formatRelative } from "@/components/console-ui";
import { formatMoney, useSeatLedger } from "@/hooks/billing";
import { useCourseTitles } from "@/hooks/course-titles";
import { memberLabel, useOrgInvites, useOrgMembers } from "@/hooks/orgs";
import { useOrgOverview, type OrgProgressStatus } from "@/hooks/learning";

const STATUS_LABEL: Record<OrgProgressStatus, string> = {
  completed: "Completed",
  inProgress: "In progress",
  notStarted: "Not started",
  notVisible: "Not visible",
};

const short = (title: string) => (title.length > 18 ? `${title.slice(0, 17)}…` : title);

const weekLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * The org dashboard, on live data. Each panel needs its own permission
 * (members, billing, reports), so a panel the viewer can't see says which
 * permission it needs instead of showing zeros.
 */
export default function OverviewPage() {
  const { activeOrgId } = useActiveOrg();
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
  const titles = useCourseTitles(activeOrgId);

  const byUser = useMemo(() => new Map((members ?? []).map((m) => [m.userId, m])), [members]);
  const nameOf = (id: string) => {
    const m = byUser.get(id);
    return m ? memberLabel(m) : `${id.slice(0, 8)}…`;
  };

  if (!activeOrgId) {
    return <Notice title="No organization selected" body="Switch to an organization first." />;
  }

  const seats = seatData?.seats ?? null;
  const active = (members ?? []).filter((m) => m.active).length;
  const pending = (invites ?? []).filter((i) => !i.expired).length;
  const visible = overview ? overview.assignments - overview.notVisible : 0;
  const completionRate =
    overview && visible > 0 ? Math.round((overview.completed / visible) * 100) : null;
  const learnerDelta = overview ? overview.activeLearners30d - overview.activeLearnersPrior30d : 0;

  const activityWidget: ChartWidget | null = overview
    ? {
        id: "active-learners",
        name: "Active learners per week",
        type: "data",
        dataType: "chart",
        chartType: "area",
        data: {
          labels: overview.weeks.map((w) => weekLabel(w.weekStart)),
          series: [
            { name: "Learners", data: overview.weeks.map((w) => w.activeLearners) },
            { name: "Lessons completed", data: overview.weeks.map((w) => w.lessonsCompleted) },
          ],
        },
      }
    : null;

  const seatWidget: ChartWidget | null = seats
    ? {
        id: "seats",
        name: "Seat use",
        type: "data",
        dataType: "chart",
        chartType: "donut",
        data: {
          labels: ["In use", "Available"],
          series: [{ name: "Seats", data: [seats.consumed, seats.available] }],
        },
      }
    : null;

  const courseWidget: ChartWidget | null =
    overview && overview.courses.length > 0
      ? {
          id: "courses",
          name: "Progress by course",
          type: "data",
          dataType: "chart",
          chartType: "bar",
          data: {
            labels: overview.courses.map((c) => short(titles.get(c.courseId) ?? "Course")),
            series: [
              { name: "Completed", data: overview.courses.map((c) => c.completed) },
              { name: "In progress", data: overview.courses.map((c) => c.inProgress) },
              { name: "Not started", data: overview.courses.map((c) => c.notStarted) },
            ],
          },
        }
      : null;

  const recentWidget: TableWidget | null =
    overview && overview.recent.length > 0
      ? {
          id: "recent-assignments",
          name: "Recent assignments",
          type: "data",
          dataType: "table",
          columns: [
            { key: "member", label: "Member" },
            { key: "course", label: "Course" },
            { key: "assignedBy", label: "Assigned by" },
            { key: "when", label: "When" },
            { key: "status", label: "Status" },
          ],
          rows: overview.recent.map((r) => ({
            member: nameOf(r.userId),
            course: titles.get(r.courseId) ?? "Course",
            assignedBy: nameOf(r.assignedBy),
            when: formatRelative(r.assignedAt),
            status: STATUS_LABEL[r.status],
          })),
        }
      : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {canMembers ? (
          <Statistics
            label="Members"
            icon={Users}
            value={membersLoading ? "…" : String(active)}
            description={
              pending
                ? `${pending} invitation${pending === 1 ? "" : "s"} pending`
                : "No pending invitations"
            }
          />
        ) : (
          <Statistics label="Members" icon={Users} value="—" description="Needs org.members.view" />
        )}
        {seats ? (
          <Statistics
            label="Seats in use"
            icon={CreditCard}
            value={`${seats.consumed} / ${seats.licensed}`}
            description={`${seats.available} available · renews ${formatMoney(seats.renewalAmountMinor, seats.currency)}`}
          />
        ) : (
          <Statistics
            label="Seats in use"
            icon={CreditCard}
            value="—"
            description={canBilling ? "No paid plan" : "Needs org.billing.view"}
          />
        )}
        <Statistics
          label="Active learners (30 days)"
          icon={GraduationCap}
          value={overview ? String(overview.activeLearners30d) : "—"}
          delta={
            overview && learnerDelta !== 0
              ? `${learnerDelta > 0 ? "+" : ""}${learnerDelta}`
              : undefined
          }
          description={
            overview ? "vs the 30 days before" : canReports ? "Loading…" : "Needs org.reports.view"
          }
        />
        <Statistics
          label="Completion rate"
          icon={BookOpen}
          value={completionRate === null ? "—" : `${completionRate}%`}
          description={
            overview
              ? `${overview.completed} of ${visible} visible assignments`
              : canReports
                ? "Loading…"
                : "Needs org.reports.view"
          }
        />
      </div>

      {canReports && overviewLoading ? (
        <Skeleton skeleton="page" />
      ) : !canReports ? (
        <Notice
          title="Learning reports are hidden"
          body={
            <>
              Charts of who is learning need <Permission name="org.reports.view" />.
            </>
          }
        />
      ) : overview && overview.assignments === 0 ? (
        <Notice
          icon={<BookOpen className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="Nothing assigned yet"
          body={
            <>
              Charts fill in once members are learning.{" "}
              <Link href="/assignments/new" className="text-ink underline underline-offset-2">
                Assign a course
              </Link>{" "}
              to get started.
            </>
          }
        />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            {activityWidget && (
              <WidgetRenderer
                className={seatWidget ? "lg:col-span-2" : "lg:col-span-3"}
                widget={activityWidget}
              />
            )}
            {seatWidget && <WidgetRenderer widget={seatWidget} />}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {courseWidget && <WidgetRenderer widget={courseWidget} />}
            {recentWidget && <WidgetRenderer widget={recentWidget} />}
          </div>
          {overview && overview.notVisible > 0 && (
            <p className="text-muted-foreground text-xs">
              {overview.notVisible} assignment{overview.notVisible === 1 ? " is" : "s are"} for
              people who had already started the course on their own, so their progress stays
              private.
            </p>
          )}
        </>
      )}
    </div>
  );
}
