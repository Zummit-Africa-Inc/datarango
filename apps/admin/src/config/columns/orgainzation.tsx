import { AlertOctagon, Eye, PencilLine, RotateCcw, Trash2 } from "lucide-react";

import { createColumns, DateCell, StatusCell } from "@datarango/ui";
import { PlatformOrg } from "@/hooks/operations";

interface CreateOrganizationColumnProps {
  /** orgs:organizations:create — edit an organization. */
  canManage: boolean;
  /** orgs:organizations:manage — suspend and restore. */
  canSuspend: boolean;
  onView: (org: PlatformOrg) => void;
  onEdit: (org: PlatformOrg) => void;
  onSuspend: (org: PlatformOrg) => void;
  onRestore: (org: PlatformOrg) => void;
  onDelete: (org: PlatformOrg) => void;
}

export function createOrganizationColumns({
  canManage,
  canSuspend,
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
          const status = row.original.suspendedAt ? "suspended" : "active";
          return <StatusCell status={status} config={{ active: "success", suspended: "amber" }} />;
        },
      },
    ],
    actions: (org) => {
      const status = org.suspendedAt ? "suspended" : "active";

      return [
        { label: "View", icon: Eye, onClick: onView },
        { label: "Edit", icon: PencilLine, onClick: onEdit, variant: "info", hidden: !canManage },
        {
          label: "Suspend",
          icon: AlertOctagon,
          onClick: onSuspend,
          variant: "warning",
          hidden: status === "suspended" || !canSuspend,
        },
        {
          label: "Restore",
          icon: RotateCcw,
          onClick: onRestore,
          variant: "success",
          hidden: status === "active" || !canSuspend,
        },
        {
          label: "Delete",
          icon: Trash2,
          onClick: onDelete,
          variant: "destructive",
          // Organization deletion has no backend yet; shown once it does.
          hidden: true,
        },
      ];
    },
  });
}
