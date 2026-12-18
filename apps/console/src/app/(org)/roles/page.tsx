"use client";

import { useTranslations } from "next-intl";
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

import { Notice, Permission, matches, useRoleLabel } from "@/components/console-ui";
import { byGroup } from "@/components/role-form";
import {
  useDeleteRole,
  useGroupTitle,
  usePermissionLabel,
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
  const t = useTranslations("console.roles");
  const tc = useTranslations("console.common");
  const roleLabel = useRoleLabel();
  const groupTitle = useGroupTitle();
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
      <PageLayout title={t("pageTitle")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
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
      title={t("pageTitle")}
      subtitle={t("subtitle")}
      actions={
        canManage
          ? [
              <Button key="new" asChild>
                <Link href="/roles/new">{t("new")}</Link>
              </Button>,
            ]
          : []
      }
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          {t.rich("readOnly", { p: () => <Permission name="org.roles.manage" /> })}
        </p>
      )}

      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "type",
            label: t("type"),
            options: [
              { value: "builtIn", label: t("builtIn") },
              { value: "custom", label: t("custom") },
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
          title={t("noMatch")}
          body={t("noMatchHint")}
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-48">{t("role")}</TableHead>
                <TableHead>{t("permissions")}</TableHead>
                <TableHead className="min-w-48">{t("areas")}</TableHead>
                {canViewMembers && <TableHead>{t("members")}</TableHead>}
                <TableHead>{t("type")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("actions")}</span>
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
                    {groupsOf(role) || t("none")}
                  </TableCell>
                  {canViewMembers && (
                    <TableCell className="mono-data">{holders.get(role.name) ?? 0}</TableCell>
                  )}
                  <TableCell>
                    {role.builtIn ? (
                      <Badge tone="primary" appearance="soft">
                        {t("builtIn")}
                      </Badge>
                    ) : (
                      <Badge appearance="outline" tone="neutral">
                        {t("custom")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewing(role.id);
                      }}
                    >
                      {t("view")}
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
  const t = useTranslations("console.roles.sheet");
  const roleLabel = useRoleLabel();
  const groupTitle = useGroupTitle();
  const permissionLabel = usePermissionLabel();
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
            {role.builtIn ? t("builtIn") : t("custom")}
            {holders !== null && ` ${t("holders", { count: holders })}`}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-4">
          {groups.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("empty")}</p>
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
              title={inUse ? t("inUse") : undefined}
              onClick={() => remove.mutate({ roleId: role.id }, { onSuccess: onClose })}
            >
              {t("delete")}
            </Button>
            <Button asChild>
              <Link href={`/roles/${role.id}`}>{t("edit")}</Link>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
};
