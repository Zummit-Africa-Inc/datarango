"use client";

import { useTranslations } from "next-intl";
import { Ban, Eye, MailX, MoreHorizontal, Pencil, RotateCcw, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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

  const rows = members.filter(
    (m) =>
      matches(search, m.displayName, m.email) &&
      (roleFilter.length === 0 || roleFilter.includes(m.role)) &&
      (status.length === 0 || status.includes(memberStatus(m))),
  );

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
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">{t("member")}</TableHead>
                <TableHead>{t("role")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("joined")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <MemberRow
                  key={m.userId}
                  member={m}
                  onAction={(action) => setPending({ member: m, action })}
                />
              ))}
            </TableBody>
          </Table>
        </div>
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

const MemberRow = ({
  member,
  onAction,
}: {
  member: OrgMember;
  onAction: (action: "suspend" | "restore" | "delete") => void;
}) => {
  const t = useTranslations("console.members");
  const roleLabel = useRoleLabel();
  const formatDate = useFormatDate();
  const formatRelative = useFormatRelative();
  const can = useMemberActions(member);
  const href = `/members/${member.userId}`;
  const status = memberStatus(member);

  return (
    <TableRow>
      <TableCell>
        <Link href={href} className="group flex items-center gap-3">
          <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-full text-xs font-medium">
            {memberLabel(member).charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="text-ink block truncate font-medium group-hover:underline">
              {memberLabel(member)}
            </span>
            {member.displayName && member.email && (
              <span className="text-muted-foreground block truncate text-xs">{member.email}</span>
            )}
          </span>
        </Link>
      </TableCell>
      <TableCell>
        <Badge
          appearance={member.role === "owner" ? "soft" : "outline"}
          tone={member.role === "owner" ? "primary" : "neutral"}
        >
          {roleLabel(member.role)}
        </Badge>
      </TableCell>
      <TableCell>
        <Badge appearance="soft" tone={STATUS_TONE[status]}>
          {t(`statuses.${status}`)}
        </Badge>
      </TableCell>
      <TableCell
        className="text-muted-foreground whitespace-nowrap"
        title={formatDate(member.joinedAt)}
      >
        {formatRelative(member.joinedAt)}
      </TableCell>
      <TableCell className="text-end">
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
      </TableCell>
    </TableRow>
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

  const rows = invites.filter(
    (i) =>
      matches(search, i.email, i.invitedBy) &&
      (state.length === 0 || state.includes(i.expired ? "expired" : "waiting")),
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
      <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-56">{t("email")}</TableHead>
              <TableHead>{t("role")}</TableHead>
              <TableHead>{t("invitedBy")}</TableHead>
              <TableHead>{t("sent")}</TableHead>
              <TableHead>{t("expires")}</TableHead>
              <TableHead>
                <span className="sr-only">{t("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((invite) => (
              <TableRow key={invite.id}>
                <TableCell className="text-ink font-medium">{invite.email}</TableCell>
                <TableCell>{roleLabel(invite.role)}</TableCell>
                <TableCell className="text-muted-foreground">{invite.invitedBy ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {formatRelative(invite.createdAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {invite.expired ? (
                    <Badge appearance="soft" tone="warning">
                      {t("expired")}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">{formatDate(invite.expiresAt)}</span>
                  )}
                </TableCell>
                <TableCell className="text-end whitespace-nowrap">
                  {canInvite && (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={resend.isPending}
                        onClick={() => resend.mutate({ inviteId: invite.id })}
                      >
                        {t("resend")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={revoke.isPending}
                        onClick={() => revoke.mutate({ inviteId: invite.id })}
                      >
                        {t("revoke")}
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-muted-foreground text-xs">{t("resendHint")}</p>
    </div>
  );
};
