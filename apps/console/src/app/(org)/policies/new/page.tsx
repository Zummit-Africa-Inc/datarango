"use client";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { PageLayout, Skeleton } from "@datarango/ui";

import { BackButton, Notice, Permission } from "@/components/console-ui";
import { PolicyEditor } from "@/components/policy-editor";
import { useOrgPermissionCatalog } from "@/hooks/orgs";

export default function NewPolicyPage() {
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.roles.manage");
  const { data: catalog } = useOrgPermissionCatalog();

  return (
    <PageLayout
      title="New access policy"
      subtitle="Write the statements, then attach the policy to roles or members."
      actions={[<BackButton key="back" href="/policies" label="All policies" />]}
    >
      {!activeOrgId || !canManage ? (
        <Notice
          title="You can't create policies"
          body={
            <>
              Creating policies needs <Permission name="org.roles.manage" />.
            </>
          }
        />
      ) : !catalog ? (
        <Skeleton skeleton="page" />
      ) : (
        <PolicyEditor orgId={activeOrgId} catalog={catalog.permissions} />
      )}
    </PageLayout>
  );
}
