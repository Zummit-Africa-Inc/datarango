import { AlertOctagon, Eye, PencilLine, RotateCcw, Trash2, Undo2 } from "lucide-react";

import { createColumns, DateCell, StatusCell } from "@datarango/ui";
import { orgState, PlatformOrg } from "@/hooks/operations";

interface CreateOrganizationColumnProps {
  /** orgs:organizations:create — edit an organization. */
  canManage: boolean;
  /** orgs:organizations:manage — suspend and restore. */
  canSuspend: boolean;
  /** orgs:organizations:delete — schedule or cancel a deletion. */
  canDelete: boolean;
  onView: (org: PlatformOrg) => void;
  onEdit: (org: PlatformOrg) => void;
  onSuspend: (org: PlatformOrg) => void;
  onRestore: (org: PlatformOrg) => void;
  onDelete: (org: PlatformOrg) => void;
  onCancelDeletion: (org: PlatformOrg) => void;
}

export function createOrganizationColumns({
  canManage,
  canSuspend,
  canDelete,
  onCancelDeletion,
  onDelete,
  onEdit,
  onRestore,
  onSuspend,
  onView,
}: CreateOrganizationColumnProps) {
  return createColumns<PlatformOrg>({
    columns: [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <div>
              <span className="text-foreground block font-medium">{row.original.name}</span>
              <span className="text-muted-foreground block font-mono text-xs">
                {row.original.slug}
              </span>
            </div>
          </div>
        ),
      },
      { accessorKey: "profile.country", header: "Country " },
      { accessorKey: "profile.industry", header: "Industry" },
      { accessorKey: "memberCount", header: "Members" },
      {
        accessorKey: "createdAt",
        header: "Created At",
        cell: ({ row }) => <DateCell date={row.original.createdAt} />,
      },
      {
        accessorKey: "suspendedAt",
        header: "Suspend At",
        cell: ({ row }) => <DateCell date={row.original.suspendedAt} />,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const state = orgState(row.original);
          return (
            <div className="flex flex-col gap-0.5">
              <StatusCell
                status={state}
                config={{
                  active: "success",
                  suspended: "amber",
                  deleting: "danger",
                  deleted: "neutral",
                }}
              />
              {state === "deleting" && (
                <span className="text-muted-foreground text-xs">
                  Deletes {new Date(row.original.deletionScheduledFor ?? "").toLocaleDateString()}
                </span>
              )}
            </div>
          );
        },
      },
    ],
    actions: (org) => {
      const state = orgState(org);

      return [
        { label: "View", icon: Eye, onClick: onView },
        {
          label: "Edit",
          icon: PencilLine,
          onClick: onEdit,
          variant: "info",
          hidden: !canManage || state === "deleted",
        },
        {
          label: "Suspend",
          icon: AlertOctagon,
          onClick: onSuspend,
          variant: "warning",
          hidden: state !== "active" || !canSuspend,
        },
        {
          label: "Restore",
          icon: RotateCcw,
          onClick: onRestore,
          variant: "success",
          // A pending deletion keeps the org suspended; cancel the deletion instead.
          hidden: state !== "suspended" || !canSuspend,
        },
        {
          label: "Cancel deletion",
          icon: Undo2,
          onClick: onCancelDeletion,
          variant: "success",
          hidden: state !== "deleting" || !canDelete,
        },
        {
          label: "Delete",
          icon: Trash2,
          onClick: onDelete,
          variant: "destructive",
          hidden: (state !== "active" && state !== "suspended") || !canDelete,
        },
      ];
    },
  });
}
