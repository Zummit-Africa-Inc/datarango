import { Download, Eye, FileText, Film, Image, LucideIcon, Trash2 } from "lucide-react";

import { createColumns, DateCell, StatusCell } from "@datarango/ui";
import { formatBytes, MediaAsset, MediaKind } from "@/hooks/media";
import { formatDuration } from "@/lib/media-platforms";

interface CreateMediaColumnProps {
  onDelete: (media: MediaAsset) => void;
  onDownload: (media: MediaAsset) => void;
  onView: (media: MediaAsset) => void;
}

const MEDIA_ICON: Record<MediaKind, LucideIcon> = {
  image: Image,
  file: FileText,
  video: Film,
};

export function createMediaColumns({ onDelete, onDownload, onView }: CreateMediaColumnProps) {
  return createColumns<MediaAsset>({
    columns: [
      {
        accessorKey: "fileName",
        header: "File",
        cell: ({ row }) => {
          const Icon = MEDIA_ICON[row.original.kind];
          return (
            <div className="flex items-center gap-2">
              <Icon className="text-primary size-4" />
              <span>{row.original.fileName}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "sizeBytes",
        header: "Size",
        cell: ({ row }) => <span>{formatBytes(row.original.sizeBytes)}</span>,
      },
      {
        accessorKey: "durationSeconds",
        header: "Duration",
        cell: ({ row }) => <span>{formatDuration(row.original.durationSeconds)}</span>,
      },
      {
        accessorKey: "createdAt",
        header: "Uploaded At",
        cell: ({ row }) => <DateCell date={row.original.createdAt} />,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusCell
            status={row.original.status}
            config={{
              failed: "danger",
              pending: "amber",
              processing: "info",
              ready: "success",
              uploaded: "neutral",
            }}
          />
        ),
      },
      {
        accessorKey: "attachedToKind",
        header: "Used By",
        cell: ({ row }) => <span>{row.original.attachedToKind || "Not attached"}</span>,
      },
    ],
    actions: () => [
      { label: "View", icon: Eye, onClick: onView },
      { label: "Download", icon: Download, onClick: onDownload, variant: "info" },
      { label: "Delete", icon: Trash2, onClick: onDelete, variant: "destructive" },
    ],
  });
}
