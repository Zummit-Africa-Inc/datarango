"use client";

import { KeyRound, Pencil, ShieldCheck, UserCog, UserRound } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission, useUser } from "@datarango/auth";
import {
  Badge,
  Button,
  DetailTabs,
  PropertyList,
  Skeleton,
  SubTabs,
  UserAvatar,
} from "@datarango/ui";

import { DetailPage, InfoCard, Muted, RecordHeader, formatDateTime } from "@/components/detail-ui";
import { Notice, formatDate, formatRelative } from "@/components/people-ui";
import { DeactivateStaffDialog, STAFF_STATUS, StaffRolesDialog } from "@/components/staff-access";
import { StaffDetailsDialog } from "@/components/staff-details";
import {
  localTime,
  usePermissionCatalog,
  useResendInvite,
  useSetStaffActive,
  useStaffAccounts,
  useStaffMe,
  useStaffRoles,
  type StaffAccount,
} from "@/hooks/people";

/** One staff member: who they are, what they may do, and the state of their account. */
export default function StaffAccountPage() {
  const { accountId } = useParams<{ accountId: string }>();
  const canView = useStaffPermission("staff:accounts:view");
  const canManage = useStaffPermission("staff:accounts:manage");
  const allowed = canView || canManage;
  const { data, isLoading } = useStaffAccounts(allowed);
  const account = data?.find((a) => a.id === accountId);

  return (
    <DetailPage parent={{ label: "Staff", href: "/staff" }} name={account?.displayName}>
      {!allowed ? (
        <Notice
          title="You can't see staff"
          body="Seeing staff accounts needs the staff:accounts:view permission."
        />
      ) : isLoading ? (
        <Skeleton skeleton="page" />
      ) : account ? (
        <StaffDetail account={account} canManage={canManage} />
      ) : (
        <Notice title="Staff account not found" body="It may have been removed." />
      )}
    </DetailPage>
  );
}

const StaffDetail = ({ account, canManage }: { account: StaffAccount; canManage: boolean }) => {
  const user = useUser();
  const { data: me } = useStaffMe();
  const resend = useResendInvite();
  const setActive = useSetStaffActive();
  const [dialog, setDialog] = useState<"details" | "roles" | "deactivate" | null>(null);
  const isSelf = account.id === (me?.account.id ?? user?.id);
  const time = localTime(account.timeZone);

  return (
    <>
      <RecordHeader
        media={
          <UserAvatar
            name={account.displayName}
            src={account.avatarUrl}
            className="size-16 [&_[data-slot=avatar-fallback]]:text-lg"
          />
        }
        title={isSelf ? `${account.displayName} (you)` : account.displayName}
        subtitle={
          [account.jobTitle, account.department].filter(Boolean).join(", ") || account.email
        }
        badges={
          <>
            <Badge tone={STAFF_STATUS[account.status].tone}>
              {STAFF_STATUS[account.status].label}
            </Badge>
            {account.isSuperAdmin && <Badge tone="primary">Super admin</Badge>}
            {account.conflicts.length > 0 && <Badge tone="danger">Role conflict</Badge>}
          </>
        }
        actions={
          canManage && (
            <Button size="sm" variant="outline" onClick={() => setDialog("details")}>
              <Pencil /> Edit details
            </Button>
          )
        }
      />
      <DetailTabs
        tabs={[
          {
            value: "profile",
            label: "Profile",
            icon: UserRound,
            content: (
              <InfoCard title="Contact" icon={UserRound}>
                <PropertyList
                  items={[
                    { label: "Email", value: <span className="break-all">{account.email}</span> },
                    { label: "Phone", value: account.phone },
                    { label: "Job title", value: account.jobTitle },
                    { label: "Department", value: account.department },
                    {
                      label: "Time zone",
                      value:
                        account.timeZone && `${account.timeZone}${time ? `, ${time} now` : ""}`,
                    },
                  ]}
                />
              </InfoCard>
            ),
          },
          {
            value: "access",
            label: "Access",
            icon: ShieldCheck,
            alert: account.conflicts.length > 0,
            content: (
              <Access
                account={account}
                onChange={canManage && !isSelf ? () => setDialog("roles") : undefined}
              />
            ),
          },
          {
            value: "account",
            label: "Account",
            icon: KeyRound,
            content: (
              <InfoCard
                title="Account"
                icon={UserCog}
                action={
                  canManage &&
                  !isSelf && (
                    <div className="flex flex-wrap gap-2">
                      {account.status === "invited" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={resend.isPending}
                          onClick={() => resend.mutate({ accountId: account.id })}
                        >
                          Resend invite
                        </Button>
                      )}
                      {account.status === "deactivated" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={setActive.isPending}
                          onClick={() => setActive.mutate({ accountId: account.id, active: true })}
                        >
                          Reactivate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDialog("deactivate")}
                        >
                          Deactivate
                        </Button>
                      )}
                    </div>
                  )
                }
              >
                <PropertyList
                  items={[
                    { label: "Last sign-in", value: formatRelative(account.lastSignInAt) },
                    {
                      label: "Trustaige",
                      value: account.trustaigeLinked ? "Linked" : "Not linked",
                    },
                    { label: "Added", value: formatDate(account.createdAt) },
                    { label: "Added by", value: account.invitedBy?.name ?? "Configuration" },
                    { label: "Last changed", value: formatDateTime(account.updatedAt) },
                    {
                      label: "Email changed",
                      value: account.emailChangedAt ? formatDate(account.emailChangedAt) : "Never",
                    },
                    ...(account.deactivatedAt
                      ? [{ label: "Deactivated", value: formatDate(account.deactivatedAt) }]
                      : []),
                  ]}
                />
              </InfoCard>
            ),
          },
        ]}
      />

      {dialog === "details" && (
        <StaffDetailsDialog
          account={account}
          canChangeEmail={me?.account.isSuperAdmin ?? false}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "roles" && <StaffRolesDialog account={account} onClose={() => setDialog(null)} />}
      {dialog === "deactivate" && (
        <DeactivateStaffDialog account={account} onClose={() => setDialog(null)} />
      )}
    </>
  );
};

/** Their roles, and every permission those roles add up to. */
const Access = ({ account, onChange }: { account: StaffAccount; onChange?: () => void }) => {
  const canSeeRoles = useStaffPermission("staff:roles:view");
  const { data: roles } = useStaffRoles(canSeeRoles);
  const { data: catalog } = usePermissionCatalog();
  const held = useMemo(() => {
    const ids = new Set(account.roles.map((r) => r.id));
    return new Set((roles ?? []).filter((r) => ids.has(r.id)).flatMap((r) => r.permissions));
  }, [account.roles, roles]);
  const permissions = (catalog?.permissions ?? []).filter((p) => held.has(p.key));

  return (
    <SubTabs
      tabs={[
        {
          value: "roles",
          label: "Roles",
          icon: ShieldCheck,
          count: account.roles.length,
          alert: account.conflicts.length > 0,
          content: (
            <InfoCard
              title="Roles"
              icon={ShieldCheck}
              action={
                onChange && (
                  <Button size="sm" variant="outline" onClick={onChange}>
                    Change roles
                  </Button>
                )
              }
            >
              {account.roles.length ? (
                <ul className="divide-border divide-y text-sm">
                  {account.roles.map((r) => (
                    <li key={r.id} className="py-2.5">
                      <p className="text-foreground font-medium">{r.name}</p>
                      <Muted>{roles?.find((x) => x.id === r.id)?.description}</Muted>
                    </li>
                  ))}
                </ul>
              ) : (
                <Muted>No roles, so they can&apos;t do anything yet.</Muted>
              )}
              {account.conflicts.length > 0 && (
                <p className="border-danger/40 bg-danger-soft text-foreground mt-3 rounded-xs border p-3 text-sm">
                  Their roles together let one person do both halves of something that should take
                  two people. Remove one of the roles.
                </p>
              )}
            </InfoCard>
          ),
        },
        {
          value: "permissions",
          label: "What they can do",
          icon: KeyRound,
          count: account.isSuperAdmin ? undefined : account.permissionCount,
          content: (
            <InfoCard
              title="What they can do"
              description={
                account.isSuperAdmin
                  ? "Everything: super admins have every permission."
                  : `${account.permissionCount} permission${account.permissionCount === 1 ? "" : "s"}`
              }
            >
              {!account.isSuperAdmin &&
                (permissions.length ? (
                  <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                    {permissions.map((p) => (
                      <li key={p.key}>
                        <span className="text-foreground block">{p.label}</span>
                        <span className="mono-data text-muted-foreground text-xs">{p.key}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Muted>
                    {canSeeRoles
                      ? "Nothing yet."
                      : "Seeing each permission needs the staff:roles:view permission."}
                  </Muted>
                ))}
            </InfoCard>
          ),
        },
      ]}
    />
  );
};
