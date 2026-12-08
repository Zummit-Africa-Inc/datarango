"use client";

import { Ban, Pencil, RotateCcw, Trash2, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import Link from "next/link";

import { memberLabel, memberStatus, permissionLabel, useOrgMember } from "@/hooks/orgs";
import { Badge, Button, PageLayout, PropertyList, Skeleton } from "@datarango/ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { useOrgAssignments } from "@/hooks/learning";
import { useMemberAccess } from "@/hooks/policies";
import { useActiveOrg } from "@datarango/auth";
import {
  BackButton,
  FormSection,
  Notice,
  Permission,
  formatDate,
  formatRelative,
  roleLabel,
} from "@/components/console-ui";
import {
  MemberActionDialog,
  useMemberActionDialog,
  useMemberActions,
} from "@/components/member-actions";

const STATUS = {
  active: { tone: "success", label: "Active" },
  suspended: { tone: "warning", label: "Suspended" },
  removed: { tone: "neutral", label: "Removed" },
} as const;

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const { activeOrgId } = useActiveOrg();
  const { data: member, isLoading, error } = useOrgMember(activeOrgId, id);
  const can = useMemberActions(member);
  const [pending, setPending] = useMemberActionDialog();

  const back = <BackButton key="back" href="/members" label="All members" />;

  if (!activeOrgId || !can.view) {
    return (
      <PageLayout title="Member" actions={[back]}>
        <Notice
          icon={<Users className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="You can't see members"
          body={
            <>
              Seeing members needs <Permission name="org.members.view" />. Ask an owner or admin.
            </>
          }
        />
      </PageLayout>
    );
  }

  if (isLoading) {
    return (
      <PageLayout title="Member" actions={[back]}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (error || !member) {
    return (
      <PageLayout title="Member" actions={[back]}>
        <Notice
          title="Member not found"
          body="They may never have been in this organization, or the link is wrong."
        />
      </PageLayout>
    );
  }

  const status = STATUS[memberStatus(member)];
  const actions = [
    back,
    can.edit && (
      <Button key="edit" variant="outline" asChild>
        <Link href={`/members/${member.userId}/edit`}>
          <Pencil className="size-4" />
          Edit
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
        Suspend
      </Button>
    ),
    can.restore && (
      <Button key="restore" onClick={() => setPending({ member, action: "restore" })}>
        <RotateCcw className="size-4" />
        Restore
      </Button>
    ),
    can.delete && (
      <Button
        key="delete"
        variant="destructive"
        onClick={() => setPending({ member, action: "delete" })}
      >
        <Trash2 className="size-4" />
        Delete
      </Button>
    ),
  ].filter(Boolean);

  return (
    <PageLayout title={memberLabel(member)} subtitle={member.email ?? undefined} actions={actions}>
      {member.suspended && (
        <Notice
          title="Suspended"
          body={`Since ${formatDate(member.suspendedAt)}. They can't use this organization until they're restored; their role and progress are kept.`}
        />
      )}

      <FormSection title="Membership">
        <PropertyList
          className="sm:col-span-2"
          items={[
            { label: "Name", value: member.displayName },
            { label: "Email", value: member.email },
            { label: "Role", value: roleLabel(member.role) },
            {
              label: "Status",
              value: (
                <Badge appearance="soft" tone={status.tone}>
                  {status.label}
                </Badge>
              ),
            },
            { label: "Joined", value: formatDate(member.joinedAt) },
            {
              label: "Accepted policy",
              value: member.policyAcceptedAt ? formatDate(member.policyAcceptedAt) : null,
            },
            ...(member.removedAt
              ? [{ label: "Removed", value: formatDate(member.removedAt) }]
              : []),
          ]}
        />
      </FormSection>

      {member.active && (
        <>
          <AssignedCourses orgId={activeOrgId} userId={member.userId} />
          <Access orgId={activeOrgId} userId={member.userId} />
        </>
      )}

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
  const { data, isLoading } = useOrgAssignments(orgId);
  const titles = useCourseTitles(orgId);
  const mine = useMemo(
    () => (data?.assignments ?? []).filter((a) => a.userId === userId),
    [data, userId],
  );

  return (
    <FormSection title="Assigned courses" description="Courses this organization gave them.">
      <div className="sm:col-span-2">
        {isLoading ? (
          <Skeleton skeleton="table" rows={2} columns={2} />
        ) : mine.length === 0 ? (
          <p className="text-muted-foreground text-sm">No courses assigned yet.</p>
        ) : (
          <ul className="divide-hairline divide-y text-sm">
            {mine.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 py-2">
                <span className="text-ink truncate">{titles.get(a.courseId) ?? "Course"}</span>
                <span
                  className="text-muted-foreground shrink-0 text-xs"
                  title={formatDate(a.assignedAt)}
                >
                  assigned {formatRelative(a.assignedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FormSection>
  );
};

const Access = ({ orgId, userId }: { orgId: string; userId: string }) => {
  const { data: access, isLoading } = useMemberAccess(orgId, userId);
  const plain = (access?.effective ?? []).filter((p) => !p.includes("@"));

  return (
    <FormSection
      title="What they can do"
      description="Their role's permissions after any access policies are applied."
    >
      <div className="space-y-3 text-sm sm:col-span-2">
        {isLoading || !access ? (
          <Skeleton skeleton="table" rows={3} columns={1} />
        ) : (
          <>
            {plain.length === 0 ? (
              <p className="text-muted-foreground">Learning only — no organization permissions.</p>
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
                Policies applied:{" "}
                {access.policies.map((policy, i) => (
                  <span key={policy.id}>
                    {i > 0 && ", "}
                    <Link
                      href={`/policies/${policy.id}`}
                      className="text-ink underline underline-offset-2"
                    >
                      {policy.name}
                    </Link>{" "}
                    (via {policy.via})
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
