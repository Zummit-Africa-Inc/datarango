"use client";

import { useTranslations } from "next-intl";
import {
  Ban,
  Eye,
  MailX,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import { ExportButton } from "@/components/export-button";
import { InviteMemberDialog } from "@/components/invite-member-dialog";
import { MemberImport } from "@/components/member-import";
import { useActiveOrg, usePermission } from "@datarango/auth";
import { useTabParam } from "@/hooks/use-tab-param";
import {
  MemberActionDialog,
  useMemberActionDialog,
  useMemberActions,
} from "@/components/member-actions";
import {
  Badge,
  Button,
  ConfirmDestructive,
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ListToolbar,
  PageLayout,
  Skeleton,
  TabList,
  TabPanel,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";
import {
  Notice,
  Permission,
  matches,
  useFormatDate,
  useFormatRelative,
  useRoleLabel,
} from "@/components/console-ui";
import {
  memberLabel,
  memberStatus,
  useOrgInvites,
  useOrgMembers,
  useOrgRoles,
  useResendInvite,
  useRevokeInvite,
  type OrgMember,
  type PendingInvite,
} from "@/hooks/orgs";

const MEMBER_TABS = ["members", "invites"] as const;

export default function MembersPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.members");
  const tc = useTranslations("console.common");
  const [tab, setTab] = useTabParam(MEMBER_TABS, "members");
  const canView = usePermission("org.members.view");
  const canInvite = usePermission("org.members.invite");

  const { data: members, isLoading } = useOrgMembers(canView ? activeOrgId : null);
  const { data: invites } = useOrgInvites(canView || canInvite ? activeOrgId : null);
  const { data: roles } = useOrgRoles(activeOrgId);

  // Owner is never handed out; it moves only by transfer.
  const assignable = useMemo(
    () => (roles ?? []).map((r) => r.name).filter((r) => r !== "owner"),
    [roles],
  );

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
      </PageLayout>
    );
  }

  if (!canView) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice
          icon={<Users className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={t("cantSee")}
          body={t.rich("cantSeeBody", { p: () => <Permission name="org.members.view" /> })}
        />
      </PageLayout>
    );
  }

  const pending = invites ?? [];

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        ...(canView
          ? [
              <ExportButton
                key="export"
                path={
                  tab === "invites"
                    ? `/orgs/${activeOrgId}/invites`
                    : `/orgs/${activeOrgId}/members`
                }
                name={tab === "invites" ? "invites" : "members"}
                disabled={tab === "invites" ? !pending.length : !members?.length}
              />,
            ]
          : []),
        ...(canInvite
          ? [
              <MemberImport key="import" orgId={activeOrgId} roles={assignable} />,
              <InviteMemberDialog key="invite" orgId={activeOrgId} roles={assignable} />,
            ]
          : []),
      ]}
    >
      <div>
        <TabList
          activeTab={tab}
          onTabChange={setTab}
          tabs={[
            {
              value: "members",
              label: members
                ? t("tabMembersCount", { count: members.filter((m) => m.active).length })
                : t("tabMembers"),
            },
            { value: "invites", label: t("tabInvites", { count: pending.length }) },
          ]}
        />
        <TabPanel selected={tab} value="members" className="mt-4" animated={false}>
          {isLoading ? (
            <Skeleton skeleton="table" rows={6} columns={5} />
          ) : (
            <MemberTable orgId={activeOrgId} members={members ?? []} />
          )}
        </TabPanel>
        <TabPanel selected={tab} value="invites" className="mt-4" animated={false}>
          <InviteTable orgId={activeOrgId} invites={pending} canInvite={canInvite} />
        </TabPanel>
      </div>
    </PageLayout>
  );
}

/* --------------------------------- members -------------------------------- */

const MemberTable = ({ orgId, members }: { orgId: string; members: OrgMember[] }) => {
  const t = useTranslations("console.members");
  const roleLabel = useRoleLabel();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>(["active", "suspended"]);
  const [pending, setPending] = useMemberActionDialog();

  const roleOptions = useMemo(
    () =>
      [...new Set(members.map((m) => m.role))]
        .sort()
        .map((r) => ({ value: r, label: roleLabel(r) })),
    [members, roleLabel],
  );

  const rows = useMemo(
    () =>
      members.filter(
        (m) =>
          matches(search, m.displayName, m.email) &&
          (roleFilter.length === 0 || roleFilter.includes(m.role)) &&
          (status.length === 0 || status.includes(memberStatus(m))),
      ),
    [members, search, roleFilter, status],
  );
  const paged = useClientPage(rows);
  const onAction = useCallback(
    (member: OrgMember, action: MemberAction) => setPending({ member, action }),
    [setPending],
  );
  const columns = useMemberColumns(onAction);

  return (
    <div className="space-y-4">
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "role",
            label: t("role"),
            options: roleOptions,
            value: roleFilter,
            multiple: true,
            onChange: setRoleFilter,
          },
          {
            key: "status",
            label: t("status"),
            options: [
              { value: "active", label: t("statuses.active") },
              { value: "suspended", label: t("statuses.suspended") },
              { value: "removed", label: t("statuses.removed") },
            ],
            value: status,
            multiple: true,
            onChange: setStatus,
          },
        ]}
        onClearAll={() => {
          setSearch("");
          setRoleFilter([]);
          setStatus([]);
        }}
      />

      {rows.length === 0 ? (
        <Notice
          title={members.length === 0 ? t("none") : t("noMatch")}
          body={members.length === 0 ? t("noneHint") : t("noMatchHint")}
        />
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
      )}
      <p className="text-muted-foreground text-xs">
        {t("shown", { shown: rows.length, count: members.length })}
      </p>

      {pending && (
        <MemberActionDialog
          orgId={orgId}
          member={pending.member}
          action={pending.action}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
};

const STATUS_TONE = {
  active: "success",
  suspended: "warning",
  removed: "neutral",
} as const;

type MemberAction = "suspend" | "restore" | "delete";

const useMemberColumns = (onAction: (member: OrgMember, action: MemberAction) => void) => {
  const t = useTranslations("console.members");
  const roleLabel = useRoleLabel();
  const formatDate = useFormatDate();
  const formatRelative = useFormatRelative();
  const router = useRouter();

  return useMemo(
    () =>
      createColumns<OrgMember>({
        columns: [
          {
            id: "member",
            header: t("member"),
            cell: ({ row: { original: member } }) => (
              <span className="flex min-w-64 items-center gap-3">
                <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-full text-xs font-medium">
                  {memberLabel(member).charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="text-foreground block truncate font-medium">
                    {memberLabel(member)}
                  </span>
                  {member.displayName && member.email && (
                    <span className="text-muted-foreground block truncate text-xs">
                      {member.email}
                    </span>
                  )}
                </span>
              </span>
            ),
          },
          {
            id: "role",
            header: t("role"),
            cell: ({ row: { original: member } }) => (
              <Badge
                appearance={member.role === "owner" ? "soft" : "outline"}
                tone={member.role === "owner" ? "primary" : "neutral"}
              >
                {roleLabel(member.role)}
              </Badge>
            ),
          },
          {
            id: "status",
            header: t("status"),
            cell: ({ row: { original: member } }) => {
              const status = memberStatus(member);
              return (
                <Badge appearance="soft" tone={STATUS_TONE[status]}>
                  {t(`statuses.${status}`)}
                </Badge>
              );
            },
          },
          {
            id: "joined",
            header: t("joined"),
            cell: ({ row: { original: member } }) => (
              <span className="text-muted-foreground" title={formatDate(member.joinedAt)}>
                {formatRelative(member.joinedAt)}
              </span>
            ),
          },
          {
            id: "actions",
            header: () => <span className="sr-only">{t("actions")}</span>,
            enableSorting: false,
            cell: ({ row: { original: member } }) => (
              <MemberActions member={member} onAction={(action) => onAction(member, action)} />
            ),
          },
        ] satisfies Column<OrgMember>[],
        onRowClick: (row) => router.push(`/members/${row.original.userId}`),
      }),
    [t, roleLabel, formatDate, formatRelative, router, onAction],
  );
};

/** What you may do to this member; the list depends on your role and theirs. */
const MemberActions = ({
  member,
  onAction,
}: {
  member: OrgMember;
  onAction: (action: MemberAction) => void;
}) => {
  const t = useTranslations("console.members");
  const can = useMemberActions(member);
  const href = `/members/${member.userId}`;
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t("actionsFor", { name: memberLabel(member) })}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem asChild>
            <Link href={href}>
              <Eye className="size-4" />
              {t("view")}
            </Link>
          </DropdownMenuItem>
          {can.edit && (
            <DropdownMenuItem asChild>
              <Link href={`${href}/edit`}>
                <Pencil className="size-4" />
                {t("edit")}
              </Link>
            </DropdownMenuItem>
          )}
          {can.suspend && (
            <DropdownMenuItem onSelect={() => onAction("suspend")}>
              <Ban className="size-4" />
              {t("suspend")}
            </DropdownMenuItem>
          )}
          {can.restore && (
            <DropdownMenuItem onSelect={() => onAction("restore")}>
              <RotateCcw className="size-4" />
              {t("restore")}
            </DropdownMenuItem>
          )}
          {can.delete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => onAction("delete")}>
                <Trash2 className="size-4" />
                {t("delete")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

/* --------------------------------- invites -------------------------------- */

const InviteTable = ({
  orgId,
  invites,
  canInvite,
}: {
  orgId: string;
  invites: PendingInvite[];
  canInvite: boolean;
}) => {
  const [search, setSearch] = useState("");
  const t = useTranslations("console.members.invites");
  const roleLabel = useRoleLabel();
  const formatDate = useFormatDate();
  const formatRelative = useFormatRelative();
  const [state, setState] = useState<string[]>([]);
  const resend = useResendInvite(orgId);
  const revoke = useRevokeInvite(orgId);
  const [revoking, setRevoking] = useState<PendingInvite | null>(null);

  const rows = useMemo(
    () =>
      invites.filter(
        (i) =>
          matches(search, i.email, i.invitedBy) &&
          (state.length === 0 || state.includes(i.expired ? "expired" : "waiting")),
      ),
    [invites, search, state],
  );
  const paged = useClientPage(rows);
  const columns = useMemo(
    () =>
      createColumns<PendingInvite>({
        columns: [
          {
            id: "email",
            header: t("email"),
            cell: ({ row: { original: invite } }) => (
              <span className="text-foreground block min-w-56 font-medium">{invite.email}</span>
            ),
          },
          {
            id: "role",
            header: t("role"),
            cell: ({ row: { original: invite } }) => roleLabel(invite.role),
          },
          {
            id: "invitedBy",
            header: t("invitedBy"),
            cell: ({ row: { original: invite } }) => (
              <span className="text-muted-foreground">{invite.invitedBy ?? "—"}</span>
            ),
          },
          {
            id: "sent",
            header: t("sent"),
            cell: ({ row: { original: invite } }) => (
              <span className="text-muted-foreground">{formatRelative(invite.createdAt)}</span>
            ),
          },
          {
            id: "expires",
            header: t("expires"),
            cell: ({ row: { original: invite } }) =>
              invite.expired ? (
                <Badge appearance="soft" tone="warning">
                  {t("expired")}
                </Badge>
              ) : (
                <span className="text-muted-foreground">{formatDate(invite.expiresAt)}</span>
              ),
          },
        ] satisfies Column<PendingInvite>[],
        actions: canInvite
          ? (invite) => [
              {
                label: t("resend"),
                icon: Send,
                hidden: resend.isPending,
                onClick: () => resend.mutate({ inviteId: invite.id }),
              },
              {
                label: t("revoke"),
                icon: XCircle,
                variant: "destructive",
                hidden: revoke.isPending,
                onClick: () => setRevoking(invite),
              },
            ]
          : undefined,
      }),
    [t, roleLabel, formatDate, formatRelative, canInvite, resend, revoke],
  );

  if (invites.length === 0) {
    return (
      <Notice
        icon={<MailX className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
        title={t("none")}
        body={t("noneHint")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "state",
            label: t("status"),
            options: [
              { value: "waiting", label: t("waiting") },
              { value: "expired", label: t("expired") },
            ],
            value: state,
            multiple: true,
            onChange: setState,
          },
        ]}
      />
      <DataTable columns={columns} data={paged.rows} {...paged.table} />
      <p className="text-muted-foreground text-xs">{t("resendHint")}</p>
      <ConfirmDestructive
        open={!!revoking}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={t("revokeTitle", { email: revoking?.email ?? "" })}
        description={t("revokeBody")}
        confirmLabel={t("revokeHold")}
        pending={revoke.isPending}
        onConfirm={() =>
          revoking &&
          revoke.mutate({ inviteId: revoking.id }, { onSuccess: () => setRevoking(null) })
        }
      />
    </div>
  );
};
