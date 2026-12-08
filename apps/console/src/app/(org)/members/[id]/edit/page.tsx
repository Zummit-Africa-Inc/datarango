"use client";

import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useMemberActions } from "@/components/member-actions";
import { useActiveOrg } from "@datarango/auth";
import {
  Button,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@datarango/ui";
import {
  BackButton,
  Field,
  FormSection,
  Notice,
  Permission,
  roleLabel,
} from "@/components/console-ui";
import {
  memberLabel,
  permissionLabel,
  useChangeMemberRole,
  useOrgMember,
  useOrgRoles,
} from "@/hooks/orgs";

export default function EditMemberPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { activeOrgId } = useActiveOrg();
  const { data: member, isLoading } = useOrgMember(activeOrgId, id);
  const { data: roles } = useOrgRoles(activeOrgId);
  const can = useMemberActions(member);
  const changeRole = useChangeMemberRole(activeOrgId ?? "");
  const [role, setRole] = useState<string | null>(null);

  // Owner is never handed out; it moves only by transfer.
  const assignable = useMemo(() => (roles ?? []).filter((r) => r.name !== "owner"), [roles]);
  const chosen = role ?? member?.role ?? "";
  const chosenRole = assignable.find((r) => r.name === chosen);
  const memberPage = `/members/${id}`;

  const back = <BackButton key="back" href={memberPage} label="Back to member" />;

  if (!activeOrgId || isLoading) {
    return (
      <PageLayout title="Edit member" actions={[back]}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!member) {
    return (
      <PageLayout title="Edit member" actions={[back]}>
        <Notice title="Member not found" body="They may have been removed, or the link is wrong." />
      </PageLayout>
    );
  }

  if (!can.edit) {
    return (
      <PageLayout title={`Edit ${memberLabel(member)}`} actions={[back]}>
        <Notice
          title="You can't edit this member"
          body={
            member.role === "owner" ? (
              "The owner's role can't be changed."
            ) : !member.active ? (
              "They've been removed from the organization. Invite them again to give them a role."
            ) : member.suspended ? (
              "They're suspended. Restore them first."
            ) : (
              <>
                Editing members needs <Permission name="org.members.manage" />, and you can&apos;t
                change your own role.
              </>
            )
          }
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title={`Edit ${memberLabel(member)}`}
      subtitle={member.email ?? undefined}
      actions={[back]}
    >
      <FormSection
        title="Role"
        description="Decides what they can do in this organization. Access policies attached to them still apply."
      >
        <Field label="Role" htmlFor="m-role">
          <Select value={chosen} onValueChange={setRole}>
            <SelectTrigger id="m-role" className="w-full">
              <SelectValue placeholder="Pick a role" />
            </SelectTrigger>
            <SelectContent>
              {assignable.map((r) => (
                <SelectItem key={r.name} value={r.name}>
                  {roleLabel(r.name)}
                  {!r.builtIn && " (custom)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {chosenRole && (
          <div className="text-muted-foreground text-xs sm:col-span-2">
            {chosenRole.permissions.length === 0
              ? "Learning only — no organization permissions."
              : chosenRole.permissions.map(permissionLabel).join(" · ")}
          </div>
        )}
      </FormSection>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.push(memberPage)}>
          Cancel
        </Button>
        <Button
          disabled={chosen === member.role || !chosen || changeRole.isPending}
          onClick={() =>
            changeRole.mutate(
              { targetUserId: member.userId, role: chosen },
              { onSuccess: () => router.push(memberPage) },
            )
          }
        >
          {changeRole.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
    </PageLayout>
  );
}
