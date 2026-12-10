"use client";

import { useTranslations } from "next-intl";
import { useActiveOrg, usePermission } from "@datarango/auth";
import { PageLayout, Skeleton } from "@datarango/ui";

import { BackButton, Notice, Permission } from "@/components/console-ui";
import { PolicyEditor } from "@/components/policy-editor";
import { useOrgPermissionCatalog } from "@/hooks/orgs";

export default function NewPolicyPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.policies");
  const canManage = usePermission("org.roles.manage");
  const { data: catalog } = useOrgPermissionCatalog();

  return (
    <PageLayout
      title={t("newTitle")}
      subtitle={t("newSubtitle")}
      actions={[<BackButton key="back" href="/policies" label={t("all")} />]}
    >
      {!activeOrgId || !canManage ? (
        <Notice
          title={t("cantCreate")}
          body={t.rich("createNeeds", { p: () => <Permission name="org.roles.manage" /> })}
        />
      ) : !catalog ? (
        <Skeleton skeleton="page" />
      ) : (
        <PolicyEditor orgId={activeOrgId} catalog={catalog.permissions} />
      )}
    </PageLayout>
  );
}
