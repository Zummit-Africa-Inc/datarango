"use client";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { PageLayout, Skeleton } from "@datarango/ui";

import { BackButton, Notice, Permission } from "@/components/console-ui";
import { RoleForm } from "@/components/role-form";
import { useOrgPermissionCatalog } from "@/hooks/orgs";

export default function NewRolePage() {
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.roles.manage");
  const { data: catalog, isLoading } = useOrgPermissionCatalog();

  return (
    <PageLayout
      title="New role"
      subtitle="Choose exactly what members with this role can do."
      actions={[<BackButton key="back" href="/roles" label="All roles" />]}
    >
      {!activeOrgId || !canManage ? (
        <Notice
          title="You can't create roles"
          body={
            <>
              Creating roles needs <Permission name="org.roles.manage" />.
            </>
          }
        />
      ) : isLoading || !catalog ? (
        <Skeleton skeleton="page" />
      ) : (
        <RoleForm orgId={activeOrgId} catalog={catalog.permissions} />
      )}
    </PageLayout>
  );
}
