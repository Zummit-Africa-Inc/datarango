"use client";

import { MailX, MoreHorizontal, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ListToolbar,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@datarango/ui";

import { useTabParam } from "@/hooks/use-tab-param";
import {
  Notice,
  Permission,
  formatDate,
  formatRelative,
  matches,
  roleLabel,
} from "@/components/console-ui";
import { InviteMemberDialog } from "@/components/invite-member-dialog";
import {
  memberLabel,
  useChangeMemberRole,
  useDeactivateMember,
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
  const [tab, setTab] = useTabParam(MEMBER_TABS, "members");
  const canView = usePermission("org.members.view");
  const canInvite = usePermission("org.members.invite");
  const canManage = usePermission("org.members.manage");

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
      <PageLayout title="Members" subtitle="Pick an organization to see its members.">
        <Notice title="No organization selected" body="Switch to an organization first." />
      </PageLayout>
    );
  }

  if (!canView) {
    return (
      <PageLayout title="Members" subtitle="People in this organization.">
        <Notice
          icon={<Users className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="You can't see members"
          body={
            <>
              Seeing members needs <Permission name="org.members.view" />. Ask an owner or admin.
            </>
          }
        />
      </PageLayout>
    );
  }

  const pending = invites ?? [];

  return (
    <PageLayout
      title="Members"
      subtitle="Who's in this organization, their roles, and who's been invited."
      actions={
        canInvite
          ? [<InviteMemberDialog key="invite" orgId={activeOrgId} roles={assignable} />]
          : []
      }
    >
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="members">
            Members{members ? ` (${members.filter((m) => m.active).length})` : ""}
          </TabsTrigger>
          <TabsTrigger value="invites">Pending invitations ({pending.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="members" className="mt-4">
          {isLoading ? (
            <Skeleton skeleton="table" rows={6} columns={5} />
          ) : (
            <MemberTable
              orgId={activeOrgId}
              members={members ?? []}
              roles={assignable}
              canManage={canManage}
            />
          )}
        </TabsContent>
        <TabsContent value="invites" className="mt-4">
          <InviteTable orgId={activeOrgId} invites={pending} canInvite={canInvite} />
        </TabsContent>
      </Tabs>
    </PageLayout>
  );
}

/* --------------------------------- members -------------------------------- */

const MemberTable = ({
  orgId,
  members,
  roles,
  canManage,
}: {
  orgId: string;
  members: OrgMember[];
  roles: string[];
  canManage: boolean;
}) => {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>(["active"]);
  const [removing, setRemoving] = useState<OrgMember | null>(null);

  const roleOptions = useMemo(
    () =>
      [...new Set(members.map((m) => m.role))]
        .sort()
        .map((r) => ({ value: r, label: roleLabel(r) })),
    [members],
  );

  const rows = members.filter(
    (m) =>
      matches(search, m.displayName, m.email) &&
      (roleFilter.length === 0 || roleFilter.includes(m.role)) &&
      (status.length === 0 || status.includes(m.active ? "active" : "inactive")),
  );

  return (
    <div className="space-y-4">
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search name or email…" }}
        filters={[
          {
            key: "role",
            label: "Role",
            options: roleOptions,
            value: roleFilter,
            multiple: true,
            onChange: setRoleFilter,
          },
          {
            key: "status",
            label: "Status",
            options: [
              { value: "active", label: "Active" },
              { value: "inactive", label: "Removed" },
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
          title={members.length === 0 ? "No members yet" : "No one matches"}
          body={
            members.length === 0
              ? "Invite people to get started."
              : "Try a different search or clear the filters."
          }
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <MemberRow
                  key={m.userId}
                  orgId={orgId}
                  member={m}
                  roles={roles}
                  canManage={canManage}
                  onRemove={() => setRemoving(m)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <p className="text-muted-foreground text-xs">
        {rows.length} of {members.length} {members.length === 1 ? "person" : "people"}
      </p>

      {removing && (
        <RemoveDialog orgId={orgId} member={removing} onClose={() => setRemoving(null)} />
      )}
    </div>
  );
};

const MemberRow = ({
  orgId,
  member,
  roles,
  canManage,
  onRemove,
}: {
  orgId: string;
  member: OrgMember;
  roles: string[];
  canManage: boolean;
  onRemove: () => void;
}) => {
  const changeRole = useChangeMemberRole(orgId);
  const editable = canManage && member.role !== "owner" && member.active;

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-full text-xs font-medium">
            {memberLabel(member).charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="text-ink block truncate font-medium">{memberLabel(member)}</span>
            {member.displayName && member.email && (
              <span className="text-muted-foreground block truncate text-xs">{member.email}</span>
            )}
          </span>
        </div>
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
        {member.active ? (
          <Badge appearance="soft" tone="success">
            Active
          </Badge>
        ) : (
          <Badge appearance="soft" tone="neutral">
            Removed
          </Badge>
        )}
      </TableCell>
      <TableCell
        className="text-muted-foreground whitespace-nowrap"
        title={formatDate(member.joinedAt)}
      >
        {formatRelative(member.joinedAt)}
      </TableCell>
      <TableCell className="text-right">
        {editable && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Actions for ${memberLabel(member)}`}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Change role</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={member.role}
                onValueChange={(role) =>
                  role !== member.role && changeRole.mutate({ targetUserId: member.userId, role })
                }
              >
                {[...new Set([member.role, ...roles])].map((r) => (
                  <DropdownMenuRadioItem key={r} value={r}>
                    {roleLabel(r)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                Remove from organization
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>
    </TableRow>
  );
};

const RemoveDialog = ({
  orgId,
  member,
  onClose,
}: {
  orgId: string;
  member: OrgMember;
  onClose: () => void;
}) => {
  const remove = useDeactivateMember(orgId);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Remove {memberLabel(member)}?</DialogTitle>
          <DialogDescription>
            They lose access to this organization and its courses straight away, and their seat is
            freed. Their own learning history stays theirs. You can invite them again later.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ targetUserId: member.userId }, { onSuccess: onClose })}
          >
            {remove.isPending ? "Removing…" : "Remove"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
        title="No pending invitations"
        body="Invitations that haven't been accepted yet show here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search email…" }}
        filters={[
          {
            key: "state",
            label: "Status",
            options: [
              { value: "waiting", label: "Waiting" },
              { value: "expired", label: "Expired" },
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
              <TableHead className="min-w-56">Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Invited by</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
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
                      Expired
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">{formatDate(invite.expiresAt)}</span>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {canInvite && (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={resend.isPending}
                        onClick={() => resend.mutate({ inviteId: invite.id })}
                      >
                        Resend
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={revoke.isPending}
                        onClick={() => revoke.mutate({ inviteId: invite.id })}
                      >
                        Revoke
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-muted-foreground text-xs">
        Resending issues a fresh link with a new expiry; the old link stops working.
      </p>
    </div>
  );
};
