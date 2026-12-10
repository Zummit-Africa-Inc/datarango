"use client";

import { useTranslations } from "next-intl";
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
  useRoleLabel,
} from "@/components/console-ui";
import {
  memberLabel,
  useChangeMemberRole,
  useOrgMember,
  useOrgRoles,
  usePermissionLabel,
} from "@/hooks/orgs";

export default function EditMemberPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.memberEdit");
  const tc = useTranslations("console.common");
  const roleLabel = useRoleLabel();
  const permissionLabel = usePermissionLabel();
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

  const back = <BackButton key="back" href={memberPage} label={t("back")} />;

  if (!activeOrgId || isLoading) {
    return (
      <PageLayout title={t("title")} actions={[back]}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!member) {
    return (
      <PageLayout title={t("title")} actions={[back]}>
        <Notice title={t("notFound")} body={t("notFoundHint")} />
      </PageLayout>
    );
  }

  if (!can.edit) {
    return (
      <PageLayout title={t("editName", { name: memberLabel(member) })} actions={[back]}>
        <Notice
          title={t("cantEdit")}
          body={
            member.role === "owner"
              ? t("owner")
              : !member.active
                ? t("removed")
                : member.suspended
                  ? t("suspended")
                  : t.rich("needs", { p: () => <Permission name="org.members.manage" /> })
          }
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title={t("editName", { name: memberLabel(member) })}
      subtitle={member.email ?? undefined}
      actions={[back]}
    >
      <FormSection title={t("role")} description={t("roleHint")}>
        <Field label={t("role")} htmlFor="m-role">
          <Select value={chosen} onValueChange={setRole}>
            <SelectTrigger id="m-role" className="w-full">
              <SelectValue placeholder={t("pick")} />
            </SelectTrigger>
            <SelectContent>
              {assignable.map((r) => (
                <SelectItem key={r.name} value={r.name}>
                  {r.builtIn ? roleLabel(r.name) : t("custom", { role: roleLabel(r.name) })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {chosenRole && (
          <div className="text-muted-foreground text-xs sm:col-span-2">
            {chosenRole.permissions.length === 0
              ? t("learningOnly")
              : chosenRole.permissions.map(permissionLabel).join(" · ")}
          </div>
        )}
      </FormSection>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.push(memberPage)}>
          {tc("cancel")}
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
          {changeRole.isPending ? tc("saving") : tc("save")}
        </Button>
      </div>
    </PageLayout>
  );
}
