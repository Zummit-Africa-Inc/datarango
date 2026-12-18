"use client";

import { Link2, MoreHorizontal, Phone, UserCog } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useListExport } from "@datarango/api";
import { useStaffPermission, useUser } from "@datarango/auth";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { Notice, SearchBox, formatDate, formatRelative } from "@/components/people-ui";
import { RolePicker } from "@/components/role-picker";
import { StaffDetailsDialog } from "@/components/staff-details";
import { StaffImport } from "@/components/staff-import";
import {
  localTime,
  useResendInvite,
  useSetStaffActive,
  useSetStaffRoles,
  useStaffAccounts,
  useStaffMe,
  type StaffAccount,
  type StaffStatus,
} from "@/hooks/people";

const STATUS: Record<StaffStatus, { label: string; tone: "success" | "warning" | "danger" }> = {
  active: { label: "Active", tone: "success" },
  invited: { label: "Invited", tone: "warning" },
  deactivated: { label: "Deactivated", tone: "danger" },
};

/** Staff accounts: separate from users, invited by email, each holding custom roles. */
export default function StaffPage() {
  const canView = useStaffPermission("staff:accounts:view");
  const canManage = useStaffPermission("staff:accounts:manage");

  return (
    <PageLayout
      title="Staff"
      subtitle="People who can sign in to Datarango Admin. Keep this list short."
    >
      {canView || canManage ? (
        <StaffList canManage={canManage} />
      ) : (
        <Notice
          title="You can't see staff"
          body="Seeing staff accounts needs the staff:accounts:view permission."
        />
      )}
    </PageLayout>
  );
}

const StaffList = ({ canManage }: { canManage: boolean }) => {
  const user = useUser();
  const { data: me } = useStaffMe();
  const { data, isLoading, refetch } = useStaffAccounts();
  const { exportList, exporting } = useListExport();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StaffStatus | "all">("all");
  const [editingRoles, setEditingRoles] = useState<StaffAccount | null>(null);
  const [editingDetails, setEditingDetails] = useState<StaffAccount | null>(null);
  const [deactivating, setDeactivating] = useState<StaffAccount | null>(null);

  const resend = useResendInvite();
  const setActive = useSetStaffActive();
  const isSuperAdmin = me?.account.isSuperAdmin ?? false;
  const myId = me?.account.id ?? user?.id;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (a) =>
        (status === "all" || a.status === status) &&
        (!q ||
          [a.displayName, a.email, a.jobTitle, a.department, ...a.roles.map((r) => r.name)]
            .filter(Boolean)
            .some((v) => v!.toLowerCase().includes(q))),
    );
  }, [data, query, status]);

  const counts = useMemo(() => {
    const c = { active: 0, invited: 0, deactivated: 0 };
    for (const a of data ?? []) c[a.status] += 1;
    return c;
  }, [data]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          label="Search staff"
          placeholder="Name, email, title, role"
          value={query}
          onChange={setQuery}
        />
        <Select value={status} onValueChange={(v) => setStatus(v as StaffStatus | "all")}>
          <SelectTrigger aria-label="Status" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone ({data?.length ?? 0})</SelectItem>
            <SelectItem value="active">Active ({counts.active})</SelectItem>
            <SelectItem value="invited">Invited ({counts.invited})</SelectItem>
            <SelectItem value="deactivated">Deactivated ({counts.deactivated})</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={exporting || !data?.length}
            onClick={() => exportList("/staff/accounts", undefined, "staff")}
          >
            Export
          </Button>
          {canManage && <StaffImport onDone={() => void refetch()} />}
          {canManage && (
            <Button asChild size="sm">
              <Link href="/staff/new">Invite staff</Link>
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={7} />
      ) : !data?.length ? (
        <Notice
          icon={<UserCog className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No staff yet"
          body="Invite someone to give them an admin account."
        />
      ) : rows.length === 0 ? (
        <Notice title="No one matches" body="Try another name, or clear the status filter." />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-60">Person</TableHead>
                <TableHead className="min-w-48">Roles</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="min-w-44">Contact</TableHead>
                <TableHead>Added</TableHead>
                <TableHead>Last sign-in</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((account) => {
                const isSelf = account.id === myId;
                const time = localTime(account.timeZone);
                return (
                  <TableRow key={account.id}>
                    <TableCell>
                      <span className="text-ink block font-medium">
                        {account.displayName}
                        {isSelf && (
                          <span className="text-muted-foreground font-normal"> (you)</span>
                        )}
                      </span>
                      <span className="text-muted-foreground block text-xs">{account.email}</span>
                      {(account.jobTitle || account.department) && (
                        <span className="text-muted-foreground block text-xs">
                          {[account.jobTitle, account.department].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {account.roles.length ? (
                          account.roles.map((r) => (
                            <Badge key={r.id} tone="primary">
                              {r.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-xs">No roles</span>
                        )}
                      </div>
                      <span className="text-muted-foreground mt-1 block text-xs">
                        {account.isSuperAdmin
                          ? "Every permission"
                          : `${account.permissionCount} permission${account.permissionCount === 1 ? "" : "s"}`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge tone={STATUS[account.status].tone}>
                          {STATUS[account.status].label}
                        </Badge>
                        {account.conflicts.length > 0 && (
                          <Badge
                            tone="danger"
                            title="Their roles together break segregation of duties"
                          >
                            Conflict
                          </Badge>
                        )}
                      </div>
                      <span className="text-muted-foreground mt-1 flex items-center gap-1 text-xs whitespace-nowrap">
                        {account.trustaigeLinked ? (
                          <>
                            <Link2 className="size-3" /> Trustaige linked
                          </>
                        ) : account.lastSignInAt ? (
                          "Trustaige not linked yet"
                        ) : (
                          "Hasn't signed in"
                        )}
                      </span>
                      {account.deactivatedAt && (
                        <span className="text-muted-foreground block text-xs">
                          since {formatDate(account.deactivatedAt)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {account.phone ? (
                        <a
                          href={`tel:${account.phone.replace(/[^\d+]/g, "")}`}
                          className="flex items-center gap-1 hover:underline"
                        >
                          <Phone className="size-3" /> {account.phone}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">No phone</span>
                      )}
                      {time && (
                        <span className="text-muted-foreground block">
                          {time} local · {account.timeZone}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                      {formatDate(account.createdAt)}
                      <span className="block">
                        {account.invitedBy ? `by ${account.invitedBy.name}` : "from configuration"}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                      {formatRelative(account.lastSignInAt)}
                      {account.emailChangedAt && (
                        <span className="block">
                          email changed {formatDate(account.emailChangedAt)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              aria-label={`Actions for ${account.email}`}
                              size="sm"
                              variant="ghost"
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setEditingDetails(account)}>
                              Edit details
                            </DropdownMenuItem>
                            {!isSelf && (
                              <DropdownMenuItem onSelect={() => setEditingRoles(account)}>
                                Change roles
                              </DropdownMenuItem>
                            )}
                            {account.status === "invited" && (
                              <DropdownMenuItem
                                onSelect={() => resend.mutate({ accountId: account.id })}
                              >
                                Resend invite
                              </DropdownMenuItem>
                            )}
                            {!isSelf && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onSelect={() =>
                                    account.status === "deactivated"
                                      ? setActive.mutate({ accountId: account.id, active: true })
                                      : setDeactivating(account)
                                  }
                                >
                                  {account.status === "deactivated" ? "Reactivate" : "Deactivate"}
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {editingRoles && <RolesDialog account={editingRoles} onClose={() => setEditingRoles(null)} />}
      {editingDetails && (
        <StaffDetailsDialog
          account={editingDetails}
          canChangeEmail={isSuperAdmin}
          onClose={() => setEditingDetails(null)}
        />
      )}
      {deactivating && (
        <Dialog open onOpenChange={(open) => !open && setDeactivating(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Deactivate {deactivating.displayName}?</DialogTitle>
              <DialogDescription>
                They can't sign in, and any open admin session ends within ten minutes. Their roles
                are kept, so reactivating restores the same access. They&apos;re emailed either way.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeactivating(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={setActive.isPending}
                onClick={() =>
                  setActive.mutate(
                    { accountId: deactivating.id, active: false },
                    { onSuccess: () => setDeactivating(null) },
                  )
                }
              >
                Deactivate
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

const RolesDialog = ({ account, onClose }: { account: StaffAccount; onClose: () => void }) => {
  const save = useSetStaffRoles();
  const [roleIds, setRoleIds] = useState(account.roles.map((r) => r.id));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Roles for {account.displayName}</DialogTitle>
          <DialogDescription>{account.email}</DialogDescription>
        </DialogHeader>
        <RolePicker selected={roleIds} onChange={setRoleIds} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={save.isPending}
            onClick={() => save.mutate({ accountId: account.id, roleIds }, { onSuccess: onClose })}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
