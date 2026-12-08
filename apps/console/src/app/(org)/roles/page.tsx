"use client";

import { Check, KeyRound, Lock } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ListToolbar,
  PageLayout,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { Notice, Permission, matches, roleLabel } from "@/components/console-ui";
import { byGroup, groupTitle } from "@/components/role-form";
import {
  permissionLabel,
  useDeleteRole,
  useOrgMembers,
  useOrgPermissionCatalog,
  useOrgRoles,
  type OrgRole,
} from "@/hooks/orgs";

/**
 * The org's roles, built-in and custom, in one table. A row opens a panel
 * listing what the role allows. Built-in roles are defined by the platform
 * and can't be edited; custom ones are edited on their own page.
 */
export default function RolesPage() {
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.roles.manage");
  const canViewMembers = usePermission("org.members.view");

  const { data: roles, isLoading } = useOrgRoles(activeOrgId);
  const { data: catalog } = useOrgPermissionCatalog();
  const { data: members } = useOrgMembers(canViewMembers ? activeOrgId : null);

  const [search, setSearch] = useState("");
  const [type, setType] = useState<string[]>([]);
  const [viewing, setViewing] = useState<string | null>(null);

  const holders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of members ?? []) {
      if (m.active) counts.set(m.role, (counts.get(m.role) ?? 0) + 1);
    }
    return counts;
  }, [members]);

  const groupsOf = (role: OrgRole) =>
    byGroup(role.permissions)
      .map(([g]) => groupTitle(g))
      .join(", ");

  if (!activeOrgId) {
    return (
      <PageLayout title="Roles & Permissions" subtitle="Pick an organization to see its roles.">
        <Notice title="No organization selected" body="Switch to an organization first." />
      </PageLayout>
    );
  }

  const total = catalog?.permissions.length ?? 0;
  const rows = (roles ?? []).filter(
    (r) =>
      matches(search, r.name) &&
      (type.length === 0 || type.includes(r.builtIn ? "builtIn" : "custom")),
  );
  const viewed = roles?.find((r) => r.id === viewing) ?? null;

  return (
    <PageLayout
      title="Roles & Permissions"
      subtitle="What each role lets a member do. Access policies can add to or remove from a role's permissions."
      actions={
        canManage
          ? [
              <Button key="new" asChild>
                <Link href="/roles/new">New role</Link>
              </Button>,
            ]
          : []
      }
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          You can look but not change roles. Editing needs <Permission name="org.roles.manage" />.
        </p>
      )}

      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search roles…" }}
        filters={[
          {
            key: "type",
            label: "Type",
            options: [
              { value: "builtIn", label: "Built in" },
              { value: "custom", label: "Custom" },
            ],
            value: type,
            multiple: true,
            onChange: setType,
          },
        ]}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : rows.length === 0 ? (
        <Notice
          icon={<KeyRound className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No roles match"
          body="Try a different search or clear the filter."
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-48">Role</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead className="min-w-48">Areas</TableHead>
                {canViewMembers && <TableHead>Members</TableHead>}
                <TableHead>Type</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((role) => (
                <TableRow
                  key={role.id}
                  className="cursor-pointer"
                  onClick={() => setViewing(role.id)}
                >
                  <TableCell>
                    <p className="text-ink flex items-center gap-1.5 font-medium">
                      {role.builtIn && <Lock className="text-muted-foreground size-3.5" />}
                      {roleLabel(role.name)}
                    </p>
                  </TableCell>
                  <TableCell className="mono-data whitespace-nowrap">
                    {role.permissions.length}
                    {total > 0 && <span className="text-muted-foreground"> / {total}</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {groupsOf(role) || "None"}
                  </TableCell>
                  {canViewMembers && (
                    <TableCell className="mono-data">{holders.get(role.name) ?? 0}</TableCell>
                  )}
                  <TableCell>
                    {role.builtIn ? (
                      <Badge tone="primary" appearance="soft">
                        Built in
                      </Badge>
                    ) : (
                      <Badge appearance="outline" tone="neutral">
                        Custom
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewing(role.id);
                      }}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {viewed && (
        <RoleSheet
          orgId={activeOrgId}
          role={viewed}
          holders={canViewMembers ? (holders.get(viewed.name) ?? 0) : null}
          canManage={canManage}
          onClose={() => setViewing(null)}
        />
      )}
    </PageLayout>
  );
}

const RoleSheet = ({
  orgId,
  role,
  holders,
  canManage,
  onClose,
}: {
  orgId: string;
  role: OrgRole;
  holders: number | null;
  canManage: boolean;
  onClose: () => void;
}) => {
  const remove = useDeleteRole(orgId);
  const groups = byGroup(role.permissions);
  const inUse = (holders ?? 0) > 0;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-1.5">
            {role.builtIn && <Lock className="text-muted-foreground size-4" />}
            {roleLabel(role.name)}
          </SheetTitle>
          <SheetDescription>
            {role.builtIn
              ? "Built in. Defined by the platform, so it means the same in every organization."
              : "Custom to this organization."}
            {holders !== null &&
              ` ${holders === 1 ? "1 member holds it." : `${holders} members hold it.`}`}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-4">
          {groups.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No permissions. A member with this role can sign in and see nothing else.
            </p>
          ) : (
            groups.map(([group, permissions]) => (
              <section key={group}>
                <h3 className="text-muted-foreground text-xs font-medium uppercase">
                  {groupTitle(group)}
                </h3>
                <ul className="mt-2 space-y-2">
                  {permissions.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm">
                      <Check className="text-success mt-0.5 size-4 shrink-0" />
                      <span>
                        <span className="text-ink block">{permissionLabel(p)}</span>
                        <span className="text-muted-foreground block font-mono text-xs">{p}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        {canManage && !role.builtIn && (
          <SheetFooter className="flex-row justify-between">
            <Button
              variant="destructive"
              disabled={remove.isPending || inUse}
              title={inUse ? "Move its members to another role first" : undefined}
              onClick={() => remove.mutate({ roleId: role.id }, { onSuccess: onClose })}
            >
              Delete role
            </Button>
            <Button asChild>
              <Link href={`/roles/${role.id}`}>Edit role</Link>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
};
