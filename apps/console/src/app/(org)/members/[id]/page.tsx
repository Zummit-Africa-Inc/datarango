"use client";

import { useTranslations } from "next-intl";
import {
  Ban,
  BookOpen,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import Link from "next/link";

import { memberLabel, memberStatus, useOrgMember, usePermissionLabel } from "@/hooks/orgs";
import {
  Badge,
  Button,
  DataTable,
  DetailTabs,
  PageLayout,
  PropertyList,
  Skeleton,
  createColumns,
} from "@datarango/ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { useOrgAssignments } from "@/hooks/learning";
import { useMemberAccess } from "@/hooks/policies";
import { useActiveOrg } from "@datarango/auth";
import {
  BackButton,
  FormSection,
  Notice,
  Permission,
  useFormatDate,
  useFormatRelative,
  useRoleLabel,
} from "@/components/console-ui";
import {
  MemberActionDialog,
  useMemberActionDialog,
  useMemberActions,
} from "@/components/member-actions";

const STATUS_TONE = {
  active: "success",
  suspended: "warning",
  removed: "neutral",
} as const;

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.member");
  const tm = useTranslations("console.members");
  const formatDate = useFormatDate();
  const roleLabel = useRoleLabel();
  const { data: member, isLoading, error } = useOrgMember(activeOrgId, id);
  const can = useMemberActions(member);
  const [pending, setPending] = useMemberActionDialog();

  const back = <BackButton key="back" href="/members" label={t("all")} />;

  if (!activeOrgId || !can.view) {
    return (
      <PageLayout title={t("title")} actions={[back]}>
        <Notice
          icon={<Users className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={tm("cantSee")}
          body={tm.rich("cantSeeBody", { p: () => <Permission name="org.members.view" /> })}
        />
      </PageLayout>
    );
  }

  if (isLoading) {
    return (
      <PageLayout title={t("title")} actions={[back]}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (error || !member) {
    return (
      <PageLayout title={t("title")} actions={[back]}>
        <Notice title={t("notFound")} body={t("notFoundHint")} />
      </PageLayout>
    );
  }

  const status = memberStatus(member);
  const actions = [
    back,
    can.edit && (
      <Button key="edit" variant="outline" asChild>
        <Link href={`/members/${member.userId}/edit`}>
          <Pencil className="size-4" />
          {tm("edit")}
        </Link>
      </Button>
    ),
    can.suspend && (
      <Button
        key="suspend"
        variant="outline"
        onClick={() => setPending({ member, action: "suspend" })}
      >
        <Ban className="size-4" />
        {tm("suspend")}
      </Button>
    ),
    can.restore && (
      <Button key="restore" onClick={() => setPending({ member, action: "restore" })}>
        <RotateCcw className="size-4" />
        {tm("restore")}
      </Button>
    ),
    can.delete && (
      <Button
        key="delete"
        variant="destructive"
        onClick={() => setPending({ member, action: "delete" })}
      >
        <Trash2 className="size-4" />
        {tm("delete")}
      </Button>
    ),
  ].filter(Boolean);

  return (
    <PageLayout title={memberLabel(member)} subtitle={member.email ?? undefined} actions={actions}>
      {member.suspended && (
        <Notice
          title={tm("statuses.suspended")}
          body={t("suspendedBody", { date: formatDate(member.suspendedAt) })}
        />
      )}

      <DetailTabs
        tabs={[
          {
            value: "membership",
            label: t("membership"),
            icon: UserRound,
            content: (
              <FormSection title={t("membership")}>
                <PropertyList
                  className="sm:col-span-2"
                  items={[
                    { label: t("name"), value: member.displayName },
                    { label: t("email"), value: member.email },
                    { label: t("role"), value: roleLabel(member.role) },
                    {
                      label: t("status"),
                      value: (
                        <Badge appearance="soft" tone={STATUS_TONE[status]}>
                          {tm(`statuses.${status}`)}
                        </Badge>
                      ),
                    },
                    { label: t("joined"), value: formatDate(member.joinedAt) },
                    {
                      label: t("acceptedPolicy"),
                      value: member.policyAcceptedAt ? formatDate(member.policyAcceptedAt) : null,
                    },
                    ...(member.removedAt
                      ? [{ label: tm("statuses.removed"), value: formatDate(member.removedAt) }]
                      : []),
                  ]}
                />
              </FormSection>
            ),
          },
          {
            value: "courses",
            label: t("assigned"),
            icon: BookOpen,
            hidden: !member.active,
            content: <AssignedCourses orgId={activeOrgId} userId={member.userId} />,
          },
          {
            value: "access",
            label: t("access"),
            icon: ShieldCheck,
            hidden: !member.active,
            content: <Access orgId={activeOrgId} userId={member.userId} />,
          },
        ]}
      />

      {pending && (
        <MemberActionDialog
          orgId={activeOrgId}
          member={pending.member}
          action={pending.action}
          onClose={() => setPending(null)}
        />
      )}
    </PageLayout>
  );
}

const AssignedCourses = ({ orgId, userId }: { orgId: string; userId: string }) => {
  const t = useTranslations("console.member");
  const formatDate = useFormatDate();
  const formatRelative = useFormatRelative();
  const { data, isLoading } = useOrgAssignments(orgId);
  const titles = useCourseTitles(orgId);
  const mine = useMemo(
    () => (data?.assignments ?? []).filter((a) => a.userId === userId),
    [data, userId],
  );
  const columns = useMemo(
    () =>
      createColumns<(typeof mine)[number]>({
        columns: [
          {
            id: "course",
            header: t("columns.course"),
            cell: ({ row }) => (
              <span className="text-foreground">
                {titles.get(row.original.courseId) ?? t("course")}
              </span>
            ),
          },
          {
            id: "assigned",
            header: t("columns.assigned"),
            cell: ({ row }) => (
              <span
                className="text-muted-foreground text-xs"
                title={formatDate(row.original.assignedAt)}
              >
                {formatRelative(row.original.assignedAt)}
              </span>
            ),
          },
        ],
      }),
    [t, titles, formatDate, formatRelative],
  );

  return (
    <FormSection title={t("assigned")} description={t("assignedHint")}>
      <div className="sm:col-span-2">
        {isLoading ? (
          <Skeleton skeleton="table" rows={2} columns={2} />
        ) : (
          <DataTable
            columns={columns}
            data={mine}
            total={mine.length}
            pageSize={Math.max(mine.length, 1)}
            onPageChange={() => undefined}
            showPageSizeChange={false}
            empty={{ title: t("noneAssigned") }}
          />
        )}
      </div>
    </FormSection>
  );
};

const Access = ({ orgId, userId }: { orgId: string; userId: string }) => {
  const t = useTranslations("console.member");
  const permissionLabel = usePermissionLabel();
  const { data: access, isLoading } = useMemberAccess(orgId, userId);
  const plain = (access?.effective ?? []).filter((p) => !p.includes("@"));

  return (
    <FormSection title={t("access")} description={t("accessHint")}>
      <div className="space-y-3 text-sm sm:col-span-2">
        {isLoading || !access ? (
          <Skeleton skeleton="table" rows={3} columns={1} />
        ) : (
          <>
            {plain.length === 0 ? (
              <p className="text-muted-foreground">{t("learningOnly")}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {plain.map((p) => (
                  <Badge key={p} appearance="outline" tone="neutral" title={p}>
                    {permissionLabel(p)}
                  </Badge>
                ))}
              </div>
            )}
            {access.policies.length > 0 && (
              <p className="text-muted-foreground text-xs">
                {t("policiesApplied")}{" "}
                {access.policies.map((policy, i) => (
                  <span key={policy.id}>
                    {i > 0 && ", "}
                    <Link
                      href={`/policies/${policy.id}`}
                      className="text-foreground underline underline-offset-2"
                    >
                      {policy.name}
                    </Link>{" "}
                    {t("via", { via: policy.via })}
                  </span>
                ))}
              </p>
            )}
          </>
        )}
      </div>
    </FormSection>
  );
};
