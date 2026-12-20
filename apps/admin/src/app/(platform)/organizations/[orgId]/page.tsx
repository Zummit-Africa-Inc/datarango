"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ConfirmDestructive,
  PageLayout,
  PropertyList,
  Skeleton,
  DataTable,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { countryName } from "@/components/org-form";
import { OrgAiCard } from "@/components/org-ai-card";
import { OrgWalletCard } from "@/components/org-wallet-card";
import { Notice, formatDate } from "@/components/people-ui";
import { DeleteOrgDialog } from "@/components/org-deletion";
import {
  orgState,
  useCancelOrgDeletion,
  usePlatformOrg,
  useSetOrgSuspended,
  type PlatformOrgMember,
} from "@/hooks/operations";

/** One organisation: its members, its state, and a way to its billing. */
export default function OrganizationPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const canView = useStaffPermission("orgs:organizations:view");

  return (
    <PageLayout title="Organization" subtitle="Members and status.">
      <Link
        href="/organizations"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> All organisations
      </Link>
      {canView ? (
        <OrgDetail orgId={orgId} />
      ) : (
        <Notice
          title="You can't see organisations"
          body="This needs the orgs:organizations:view permission."
        />
      )}
    </PageLayout>
  );
}

const OrgDetail = ({ orgId }: { orgId: string }) => {
  const canManage = useStaffPermission("orgs:organizations:manage");
  const canEdit = useStaffPermission("orgs:organizations:create");
  const canSeeBilling = useStaffPermission("billing:organization:view");
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const canDelete = useStaffPermission("orgs:organizations:delete");
  const { data, isLoading, error } = usePlatformOrg(orgId);
  const setSuspended = useSetOrgSuspended();
  const cancelDeletion = useCancelOrgDeletion();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) {
    return <Notice title="Organization not found" body={error?.message ?? "No org has that id."} />;
  }

  const { org, members } = data;
  const state = orgState(org);
  const suspended = !!org.suspendedAt;

  return (
    <div className="space-y-6">
      <div className="border-border bg-card flex flex-wrap items-start justify-between gap-4 rounded-xs border p-5">
        <div>
          <p className="font-display text-foreground text-xl">{org.name}</p>
          <p className="text-muted-foreground font-mono text-xs">{org.slug}</p>
          <div className="mt-2">
            {state === "deleted" ? (
              <Badge tone="neutral">Deleted</Badge>
            ) : state === "deleting" ? (
              <Badge tone="danger">Deletion scheduled</Badge>
            ) : suspended ? (
              <Badge tone="danger">Suspended</Badge>
            ) : (
              <Badge tone="success">Active</Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && state !== "deleted" && (
            <Button asChild variant="secondary">
              <Link href={`/organizations/${org.id}/edit`}>Edit details</Link>
            </Button>
          )}
          {canSeeBilling && (
            <Button asChild variant="secondary">
              <Link href={`/billing/${org.id}`}>Billing</Link>
            </Button>
          )}
          {canManage && (state === "active" || state === "suspended") && (
            <Button
              variant={suspended ? "secondary" : "destructive"}
              disabled={setSuspended.isPending}
              onClick={() =>
                suspended ? setSuspended.mutate({ orgId, suspended: false }) : setConfirming(true)
              }
            >
              {suspended ? "Restore organisation" : "Suspend organisation"}
            </Button>
          )}
          {canDelete && (state === "active" || state === "suspended") && (
            <Button variant="destructive" onClick={() => setDeleting(true)}>
              Delete organization
            </Button>
          )}
        </div>
      </div>

      {state === "deleting" && (
        <div
          role="status"
          className="border-danger/40 bg-danger-soft flex flex-wrap items-center justify-between gap-3 rounded-xs border p-4"
        >
          <div>
            <p className="text-foreground text-sm font-medium">
              Deletion scheduled for {formatDate(org.deletionScheduledFor)}
            </p>
            <p className="text-muted-foreground text-sm">
              The organization stays suspended until then. Members keep their own accounts.
            </p>
          </div>
          {canDelete && (
            <Button
              variant="secondary"
              disabled={cancelDeletion.isPending}
              onClick={() => cancelDeletion.mutate({ orgId: org.id })}
            >
              Cancel deletion
            </Button>
          )}
        </div>
      )}

      {state === "deleted" && (
        <div role="status" className="border-border bg-card rounded-xs border p-4">
          <p className="text-foreground text-sm font-medium">
            Deleted on {formatDate(org.deletedAt)}
          </p>
          <p className="text-muted-foreground text-sm">
            Its memberships ended and its settings were removed. Invoices, payments and the wallet
            ledger are kept.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="border-border bg-card rounded-xs border p-5">
          <h2 className="text-foreground mb-2 text-sm font-medium">Account</h2>
          <PropertyList
            items={[
              { label: "Created", value: formatDate(org.createdAt) },
              { label: "Active members", value: String(org.memberCount) },
              { label: "Suspended", value: suspended ? formatDate(org.suspendedAt) : "No" },
              {
                label: "Datarango courses",
                value: org.allowPlatformCourses ? "Can be assigned" : "Own courses only",
              },
              { label: "Org id", value: <span className="font-mono text-xs">{org.id}</span> },
            ]}
          />
        </section>
        <section className="border-border bg-card rounded-xs border p-5">
          <h2 className="text-foreground mb-2 text-sm font-medium">Details</h2>
          <PropertyList
            items={[
              { label: "Website", value: org.profile.website ?? "—" },
              { label: "Industry", value: org.profile.industry ?? "—" },
              { label: "Size", value: org.profile.size ? `${org.profile.size} people` : "—" },
              { label: "Country", value: countryName(org.profile.country) ?? "—" },
              { label: "Billing email", value: org.profile.billingEmail ?? "—" },
              { label: "Phone", value: org.profile.phone ?? "—" },
              { label: "Tax ID", value: org.profile.taxId ?? "—" },
              { label: "Address", value: org.profile.address ?? "—" },
            ]}
          />
          {org.profile.notes && (
            <p className="bg-background-subtle text-muted-foreground mt-3 rounded-xs p-3 text-sm whitespace-pre-line">
              {org.profile.notes}
            </p>
          )}
        </section>
      </div>

      <OrgWalletCard orgId={org.id} />
      <OrgAiCard orgId={org.id} />

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        <h2 className="text-foreground px-4 pt-4 text-sm font-medium">Members</h2>
        <div className="p-4 pt-3">
          <MemberTable members={members} canSeeUsers={canSeeUsers} />
        </div>
      </section>

      {deleting && (
        <DeleteOrgDialog
          org={org}
          graceDays={data.deletionGraceDays}
          onClose={() => setDeleting(false)}
        />
      )}

      {confirming && (
        <ConfirmDestructive
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title={`Suspend ${org.name}?`}
          description={`Members whose sign-in is managed by ${org.name} are blocked until it's restored. Owners and admins can still sign in to sort out billing. A later billing event (a payment, say) can lift the suspension.`}
          confirmLabel="Hold to suspend"
          pending={setSuspended.isPending}
          onConfirm={() =>
            setSuspended.mutate(
              { orgId, suspended: true },
              { onSuccess: () => setConfirming(false) },
            )
          }
        />
      )}
    </div>
  );
};

const MemberTable = ({
  members,
  canSeeUsers,
}: {
  members: PlatformOrgMember[];
  canSeeUsers: boolean;
}) => {
  const router = useRouter();
  const paged = useClientPage(members);
  const columns = useMemo(
    () =>
      createColumns<PlatformOrgMember>({
        columns: [
          {
            id: "person",
            header: "Person",
            cell: ({ row: { original: m } }) => (
              <div className="min-w-56">
                <span className="text-foreground block">{m.displayName ?? "Unknown user"}</span>
                {canSeeUsers && (
                  <span className="text-muted-foreground block text-xs">{m.email}</span>
                )}
              </div>
            ),
          },
          {
            id: "role",
            header: "Role",
            cell: ({ row: { original: m } }) => (
              <span className="text-sm capitalize">{m.role}</span>
            ),
          },
          {
            id: "joined",
            header: "Joined",
            cell: ({ row: { original: m } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(m.joinedAt)}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: m } }) =>
              m.deactivatedAt ? (
                <Badge tone="neutral">Removed</Badge>
              ) : (
                <Badge tone="success">Active</Badge>
              ),
          },
        ] satisfies Column<PlatformOrgMember>[],
        // Their account page needs users:accounts:view.
        onRowClick: canSeeUsers ? (row) => router.push(`/users/${row.original.userId}`) : undefined,
      }),
    [canSeeUsers, router],
  );
  return <DataTable columns={columns} data={paged.rows} {...paged.table} />;
};
