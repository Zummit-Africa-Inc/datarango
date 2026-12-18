"use client";

import { useTranslations } from "next-intl";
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

import { AssignmentImport } from "@/components/assignment-import";
import { ExportButton } from "@/components/export-button";
import {
  Notice,
  Permission,
  matches,
  useFormatDate,
  useFormatRelative,
} from "@/components/console-ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { memberLabel, useOrgMembers } from "@/hooks/orgs";
import { useOrgAssignments } from "@/hooks/learning";

/**
 * Every course this org has asked a member to take, as a searchable table.
 * Creating assignments happens on its own page (/assignments/new).
 */
export default function AssignmentsPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.assignments");
  const tc = useTranslations("console.common");
  const formatDate = useFormatDate();
  const formatRelative = useFormatRelative();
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
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
      </PageLayout>
    );
  }

  if (!canAssign && !canViewMembers) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitle")}>
        <Notice
          title={t("noAccess")}
          body={t.rich("needs", { p: () => <Permission name="org.courses.assign" /> })}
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
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        <ExportButton
          key="export"
          path={`/learning/enrollment/orgs/${activeOrgId}/assignments`}
          name="assignments"
          disabled={!data?.assignments.length}
        />,
        ...(canAssign
          ? [
              <AssignmentImport key="import" orgId={activeOrgId} />,
              <Button key="new" asChild>
                <Link href="/assignments/new">{t("new")}</Link>
              </Button>,
            ]
          : []),
      ]}
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "course",
            label: t("course"),
            options: courseOptions,
            value: course,
            multiple: true,
            onChange: setCourse,
          },
          {
            key: "member",
            label: t("member"),
            options: memberOptions,
            value: member,
            multiple: true,
            onChange: setMember,
          },
          {
            key: "state",
            label: t("status"),
            options: [
              { value: "active", label: t("active") },
              { value: "pending", label: t("pending") },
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
          title={assignments.length === 0 ? t("none") : t("noMatch")}
          body={assignments.length === 0 ? t("noneHint") : t("noMatchHint")}
          action={
            assignments.length === 0 && canAssign ? (
              <Button asChild>
                <Link href="/assignments/new">{t("new")}</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">{t("course")}</TableHead>
                <TableHead className="min-w-48">{t("member")}</TableHead>
                <TableHead>{t("assigned")}</TableHead>
                <TableHead>{t("status")}</TableHead>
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
                        <span className="text-muted-foreground text-xs">{t("former")}</span>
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
                          {t("active")}
                        </Badge>
                      ) : (
                        <Badge appearance="outline" tone="neutral">
                          {t("pending")}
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
        {t.rich("footer", {
          shown: rows.length,
          count: assignments.length,
          link: (chunks) => (
            <Link href="/progress" className="text-ink underline underline-offset-2">
              {chunks}
            </Link>
          ),
          p: () => <Permission name="org.reports.view" />,
        })}
      </p>
    </PageLayout>
  );
}
