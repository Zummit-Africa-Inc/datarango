"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { PageLayout, Skeleton } from "@datarango/ui";

import { BackButton, Notice, Permission, useRoleLabel } from "@/components/console-ui";
import { RoleForm } from "@/components/role-form";
import { useOrgPermissionCatalog, useOrgRoles } from "@/hooks/orgs";

export default function EditRolePage() {
  const { roleId } = useParams<{ roleId: string }>();
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.roles");
  const roleLabel = useRoleLabel();
  const canManage = usePermission("org.roles.manage");
  const { data: catalog } = useOrgPermissionCatalog();
  const { data: roles, isLoading } = useOrgRoles(activeOrgId);
  const role = roles?.find((r) => r.id === roleId);

  return (
    <PageLayout
      title={role ? t("editName", { role: roleLabel(role.name) }) : t("sheet.edit")}
      subtitle={t("editSubtitle")}
      actions={[<BackButton key="back" href="/roles" label={t("all")} />]}
    >
      {!activeOrgId || !canManage ? (
        <Notice
          title={t("cantEdit")}
          body={t.rich("editNeeds", { p: () => <Permission name="org.roles.manage" /> })}
        />
      ) : isLoading || !catalog ? (
        <Skeleton skeleton="page" />
      ) : !role ? (
        <Notice title={t("notFound")} body={t("notFoundHint")} />
      ) : role.builtIn ? (
        <Notice title={t("builtInLocked")} body={t("builtInLockedHint")} />
      ) : (
        <RoleForm orgId={activeOrgId} catalog={catalog.permissions} existing={role} />
      )}
    </PageLayout>
  );
}
