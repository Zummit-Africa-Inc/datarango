"use client";

import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission, usePermissionSomewhere } from "@datarango/auth";
import {
  Badge,
  Button,
  ListToolbar,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { Notice, Permission, formatDate, formatRelative, matches } from "@/components/console-ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { memberLabel, useOrgMembers } from "@/hooks/orgs";
import { useOrgAssignments } from "@/hooks/learning";

/**
 * Every course this org has asked a member to take, as a searchable table.
 * Creating assignments happens on its own page (/assignments/new).
 */
export default function AssignmentsPage() {
  const { activeOrgId } = useActiveOrg();
  const canAssign = usePermissionSomewhere("org.courses.assign");
  const canViewMembers = usePermission("org.members.view");

  const { data, isLoading } = useOrgAssignments(canAssign || canViewMembers ? activeOrgId : null);
  const { data: members } = useOrgMembers(canViewMembers ? activeOrgId : null);
  const titles = useCourseTitles(activeOrgId);

  const [search, setSearch] = useState("");
  const [course, setCourse] = useState<string[]>([]);
  const [member, setMember] = useState<string[]>([]);
  const [state, setState] = useState<string[]>([]);

  const assignments = useMemo(() => data?.assignments ?? [], [data]);
  const byUser = useMemo(() => new Map((members ?? []).map((m) => [m.userId, m])), [members]);

  const courseOptions = useMemo(
    () =>
      [...new Set(assignments.map((a) => a.courseId))]
        .map((id) => ({ value: id, label: titles.get(id) ?? `${id.slice(0, 8)}…` }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [assignments, titles],
  );
  const memberOptions = useMemo(
    () =>
      [...new Set(assignments.map((a) => a.userId))]
        .map((id) => {
          const m = byUser.get(id);
          return { value: id, label: m ? memberLabel(m) : `${id.slice(0, 8)}…` };
        })
        .sort((a, b) => a.label.localeCompare(b.label)),
    [assignments, byUser],
  );

  if (!activeOrgId) {
    return (
      <PageLayout title="Assignments" subtitle="Pick an organization to see its assignments.">
        <Notice title="No organization selected" body="Switch to an organization first." />
      </PageLayout>
    );
  }

  if (!canAssign && !canViewMembers) {
    return (
      <PageLayout
        title="Assignments"
        subtitle="Courses this organization has asked members to take."
      >
        <Notice
          title="You don't have access to assignments"
          body={
            <>
              Assigning needs <Permission name="org.courses.assign" />.
            </>
          }
        />
      </PageLayout>
    );
  }

  const rows = assignments.filter((a) => {
    const m = byUser.get(a.userId);
    return (
      matches(search, titles.get(a.courseId), m?.displayName, m?.email) &&
      (course.length === 0 || course.includes(a.courseId)) &&
      (member.length === 0 || member.includes(a.userId)) &&
      (state.length === 0 || state.includes(a.activatedAt ? "active" : "pending"))
    );
  });

  return (
    <PageLayout
      title="Assignments"
      subtitle="Courses this organization has asked members to take."
      actions={
        canAssign
          ? [
              <Button key="new" asChild>
                <Link href="/assignments/new">New assignment</Link>
              </Button>,
            ]
          : []
      }
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search course or member…" }}
        filters={[
          {
            key: "course",
            label: "Course",
            options: courseOptions,
            value: course,
            multiple: true,
            onChange: setCourse,
          },
          {
            key: "member",
            label: "Member",
            options: memberOptions,
            value: member,
            multiple: true,
            onChange: setMember,
          },
          {
            key: "state",
            label: "Status",
            options: [
              { value: "active", label: "Active" },
              { value: "pending", label: "Not activated" },
            ],
            value: state,
            multiple: true,
            onChange: setState,
          },
        ]}
        onClearAll={() => {
          setSearch("");
          setCourse([]);
          setMember([]);
          setState([]);
        }}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={6} columns={4} />
      ) : rows.length === 0 ? (
        <Notice
          icon={
            <ClipboardList className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          }
          title={assignments.length === 0 ? "Nothing assigned yet" : "No assignments match"}
          body={
            assignments.length === 0
              ? "Assign a course to put it in front of your members."
              : "Try a different search or clear the filters."
          }
          action={
            assignments.length === 0 && canAssign ? (
              <Button asChild>
                <Link href="/assignments/new">New assignment</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">Course</TableHead>
                <TableHead className="min-w-48">Member</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => {
                const m = byUser.get(a.userId);
                return (
                  <TableRow key={a.id}>
                    <TableCell className="text-ink font-medium">
                      {titles.get(a.courseId) ?? (
                        <span className="text-muted-foreground font-mono text-xs">
                          {a.courseId.slice(0, 8)}…
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {m ? (
                        <>
                          <span className="text-ink block">{memberLabel(m)}</span>
                          {m.displayName && m.email && (
                            <span className="text-muted-foreground block text-xs">{m.email}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-foreground text-xs">Not a current member</span>
                      )}
                    </TableCell>
                    <TableCell
                      className="text-muted-foreground whitespace-nowrap"
                      title={formatDate(a.assignedAt)}
                    >
                      {formatRelative(a.assignedAt)}
                    </TableCell>
                    <TableCell>
                      {a.activatedAt ? (
                        <Badge appearance="soft" tone="success">
                          Active
                        </Badge>
                      ) : (
                        <Badge appearance="outline" tone="neutral">
                          Not activated
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-muted-foreground text-xs">
        {rows.length} of {assignments.length} assignments. Progress per course is on{" "}
        <Link href="/progress" className="text-ink underline underline-offset-2">
          Reports
        </Link>
        , which needs <Permission name="org.reports.view" />.
      </p>
    </PageLayout>
  );
}
