"use client";

import { useParams } from "next/navigation";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { PageLayout, Skeleton } from "@datarango/ui";

import { BackButton, Notice, Permission, roleLabel } from "@/components/console-ui";
import { RoleForm } from "@/components/role-form";
import { useOrgPermissionCatalog, useOrgRoles } from "@/hooks/orgs";

export default function EditRolePage() {
  const { roleId } = useParams<{ roleId: string }>();
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.roles.manage");
  const { data: catalog } = useOrgPermissionCatalog();
  const { data: roles, isLoading } = useOrgRoles(activeOrgId);
  const role = roles?.find((r) => r.id === roleId);

  return (
    <PageLayout
      title={role ? `Edit ${roleLabel(role.name)}` : "Edit role"}
      subtitle="The permissions you save replace the role's current set."
      actions={[<BackButton key="back" href="/roles" label="All roles" />]}
    >
      {!activeOrgId || !canManage ? (
        <Notice
          title="You can't edit roles"
          body={
            <>
              Editing roles needs <Permission name="org.roles.manage" />.
            </>
          }
        />
      ) : isLoading || !catalog ? (
        <Skeleton skeleton="page" />
      ) : !role ? (
        <Notice title="Role not found" body="It may have been deleted." />
      ) : role.builtIn ? (
        <Notice
          title="Built-in roles can't be edited"
          body="Create a custom role with the permissions you need instead."
        />
      ) : (
        <RoleForm orgId={activeOrgId} catalog={catalog.permissions} existing={role} />
      )}
    </PageLayout>
  );
}
