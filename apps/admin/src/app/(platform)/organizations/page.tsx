"use client";

import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { useState } from "react";
import Link from "next/link";

import { ExportButton } from "@/components/export-button";
import { createOrganizationColumns } from "@/config/columns/orgainzation";
import { useStaffPermission } from "@datarango/auth";
import { Button, ConfirmDestructive, DataTable, PageLayout, Skeleton } from "@datarango/ui";

import { Notice, SearchBox, useDebounced } from "@/components/people-ui";
import { DeleteOrgDialog } from "@/components/org-deletion";
import {
  PlatformOrg,
  useCancelOrgDeletion,
  usePlatformOrgs,
  useSetOrgSuspended,
} from "@/hooks/operations";

const PAGE_SIZE = 25;

/** Every organization on Datarango. */
export default function OrganizationsPage() {
  const canView = useStaffPermission("orgs:organizations:view");
  const canManage = useStaffPermission("orgs:organizations:create");
  const canSuspend = useStaffPermission("orgs:organizations:manage");
  const canDelete = useStaffPermission("orgs:organizations:delete");
  const setSuspended = useSetOrgSuspended();
  const cancelDeletion = useCancelOrgDeletion();
  const [suspending, setSuspending] = useState<PlatformOrg | null>(null);
  const [deleting, setDeleting] = useState<PlatformOrg | null>(null);
  const router = useRouter();

  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const [page, setPage] = useState(1);
  const { data, isLoading } = usePlatformOrgs({ query, page, pageSize: PAGE_SIZE });
  const orgs = data?.items ?? [];
  const total = data?.total ?? 0;

  const columns = createOrganizationColumns({
    canManage,
    canSuspend,
    canDelete,
    // Calling a deletion off gives the org back, so it needs no confirmation.
    onCancelDeletion: (org) => cancelDeletion.mutate({ orgId: org.id }),
    onDelete: setDeleting,
    onEdit: (org) => router.push(`/organizations/${org.id}/edit`),
    // Restoring gives access back, so it needs no confirmation.
    onRestore: (org) => setSuspended.mutate({ orgId: org.id, suspended: false }),
    onSuspend: setSuspending,
    onView: (org) => router.push(`/organizations/${org.id}`),
  });

  return (
    <PageLayout title="Organizations" subtitle="Every organization on Datarango and its members.">
      {canView ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBox
              label="Search organizations"
              placeholder="Search by name"
              value={input}
              onChange={(v) => {
                setInput(v);
                setPage(1);
              }}
            />
            <div className="flex items-center gap-2">
              <ExportButton
                path="/staff/orgs"
                params={{ q: query || undefined }}
                name="organizations"
                disabled={!orgs.length}
              />
              {canManage && (
                <Button asChild size="sm">
                  <Link href="/organizations/new">New organization</Link>
                </Button>
              )}
            </div>
          </div>

          {isLoading ? (
            <Skeleton skeleton="table" rows={6} columns={4} />
          ) : orgs.length === 0 ? (
            <Notice
              icon={
                <Building2 className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
              }
              title={query ? "No organization matches" : "No organizations yet"}
              body={query ? "Try part of its name." : "Organizations appear here once created."}
            />
          ) : (
            <DataTable
              columns={columns}
              data={orgs}
              onPageChange={setPage}
              total={total}
              page={page}
              pageSize={PAGE_SIZE}
              onRowClick={(row) => router.push(`/organizations/${row.original.id}`)}
            />
          )}

          {suspending && (
            <ConfirmDestructive
              open
              onOpenChange={(open) => !open && setSuspending(null)}
              title={`Suspend ${suspending.name}?`}
              description={`Members whose sign-in is managed by ${suspending.name} are blocked until it's restored. Owners and admins can still sign in to sort out billing. A later billing event (a payment, say) can lift the suspension.`}
              confirmLabel="Hold to suspend"
              pending={setSuspended.isPending}
              onConfirm={() =>
                setSuspended.mutate(
                  { orgId: suspending.id, suspended: true },
                  { onSuccess: () => setSuspending(null) },
                )
              }
            />
          )}

          {deleting && (
            <DeleteOrgDialog
              org={deleting}
              graceDays={data?.deletionGraceDays}
              onClose={() => setDeleting(null)}
            />
          )}
        </div>
      ) : (
        <Notice
          title="You can't see organizations"
          body="This needs the orgs:organizations:view permission."
        />
      )}
    </PageLayout>
  );
}
