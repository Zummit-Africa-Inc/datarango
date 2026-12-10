"use client";

import { useTranslations } from "next-intl";
import { useActiveOrg, usePermission } from "@datarango/auth";
import { PageLayout, Skeleton } from "@datarango/ui";

import { BackButton, Notice, Permission } from "@/components/console-ui";
import { RoleForm } from "@/components/role-form";
import { useOrgPermissionCatalog } from "@/hooks/orgs";

export default function NewRolePage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.roles");
  const canManage = usePermission("org.roles.manage");
  const { data: catalog, isLoading } = useOrgPermissionCatalog();

  return (
    <PageLayout
      title={t("new")}
      subtitle={t("newSubtitle")}
      actions={[<BackButton key="back" href="/roles" label={t("all")} />]}
    >
      {!activeOrgId || !canManage ? (
        <Notice
          title={t("cantCreate")}
          body={t.rich("createNeeds", { p: () => <Permission name="org.roles.manage" /> })}
        />
      ) : isLoading || !catalog ? (
        <Skeleton skeleton="page" />
      ) : (
        <RoleForm orgId={activeOrgId} catalog={catalog.permissions} />
      )}
    </PageLayout>
  );
}
