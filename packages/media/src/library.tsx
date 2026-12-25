"use client";

import { useScopedApi } from "@datarango/api";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Download,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Info,
  Music,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import {
  Button,
  createColumns,
  ConfirmDestructive,
  DataTable,
  DateCell,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  TabList,
  useTabParam,
} from "@datarango/ui";

import {
  MEDIA_TYPES,
  downloadAsset,
  formatBytes,
  formatMediaDuration,
  isAudio,
  useDeleteAsset,
  useMediaFolders,
  useMediaLibrary,
  useUpdateAsset,
  type MediaAsset,
  type MediaKind,
} from "./api";
import { FolderInput } from "./folder-input";
import { MediaPreview, MediaStatusBadge } from "./preview";
import { MediaUploadDialog } from "./upload-dialog";

const KIND_TABS = ["all", "video", "image", "file"] as const satisfies readonly (
  MediaKind | "all"
)[];

const PAGE_SIZE = 24;
const ALL = "*";
const NONE = "/";

export const iconFor = (asset: MediaAsset): LucideIcon =>
  asset.kind === "image"
    ? ImageIcon
    : asset.kind === "file"
      ? FileText
      : isAudio(asset)
        ? Music
        : Film;

/**
 * A whole media library page: kind tabs, folder and search filters, the list
 * with view, rename/move, download and delete, and background uploads. The
 * same page in studio, console and admin; each person sees only their own files.
 */
export const MediaLibrary = () => {
  const t = useTranslations("media.library");
  const api = useScopedApi();
  // The open kind lives in the URL (?kind=), so a link or a reload lands on it.
  const [kind, setKind] = useTabParam(KIND_TABS, "all", "kind");
  const [folder, setFolder] = useState(ALL);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<MediaAsset | null>(null);
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [deleting, setDeleting] = useState<MediaAsset | null>(null);

  const folders = useMediaFolders();
  const { data, isLoading } = useMediaLibrary({
    kind: kind === "all" ? undefined : kind,
    folder: folder === ALL ? undefined : folder === NONE ? "" : folder,
    search,
    page,
    pageSize: PAGE_SIZE,
  });

  const [downloadFailed, setDownloadFailed] = useState(false);
  const download = (asset: MediaAsset) => {
    setDownloadFailed(false);
    void downloadAsset(asset, api).catch(() => setDownloadFailed(true));
  };

  const columns = createColumns<MediaAsset>({
    columns: [
      {
        id: "name",
        header: t("columns.name"),
        cell: ({ row }) => {
          const Icon = iconFor(row.original);
          return (
            <div className="flex min-w-0 items-center gap-2">
              <Icon className="text-primary size-4 shrink-0" />
              <span className="truncate">{row.original.name}</span>
            </div>
          );
        },
      },
      {
        id: "folder",
        header: t("columns.folder"),
        cell: ({ row }) => (
          <span className="text-foreground-muted">{row.original.folder ?? "—"}</span>
        ),
      },
      {
        id: "size",
        header: t("columns.size"),
        cell: ({ row }) => formatBytes(row.original.sizeBytes),
      },
      {
        id: "duration",
        header: t("columns.duration"),
        cell: ({ row }) => formatMediaDuration(row.original.durationSeconds),
      },
      {
        id: "createdAt",
        header: t("columns.uploaded"),
        cell: ({ row }) => <DateCell date={row.original.createdAt} />,
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <MediaStatusBadge status={row.original.status} />,
      },
    ],
    actions: (asset: MediaAsset) => [
      { label: t("actions.view"), icon: Eye, onClick: setViewing },
      { label: t("actions.edit"), icon: Pencil, onClick: setEditing },
      ...(asset.status === "ready" && asset.kind !== "video"
        ? [
            {
              label: t("actions.download"),
              icon: Download,
              onClick: download,
              variant: "info" as const,
            },
          ]
        : []),
      {
        label: t("actions.delete"),
        icon: Trash2,
        onClick: setDeleting,
        variant: "destructive" as const,
      },
    ],
  });

  const tabs = [
    { label: t("kinds.all"), value: "all" },
    { label: t("kinds.video"), value: "video" },
    { label: t("kinds.image"), value: "image" },
    { label: t("kinds.file"), value: "file" },
  ];

  const filtered = kind !== "all" || folder !== ALL || !!search;
  const items = data?.items ?? [];

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        <MediaUploadDialog
          key="upload"
          defaultFolder={folder === ALL || folder === NONE ? "" : folder}
        />,
      ]}
    >
      <MediaLimits />
      {downloadFailed && (
        <p role="alert" className="text-destructive text-sm">
          {t("downloadFailed")}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabList
          activeTab={kind}
          onTabChange={(next) => {
            setKind(next);
            setPage(1);
          }}
          tabs={tabs}
        />
        <Select
          value={folder}
          onValueChange={(next) => {
            setFolder(next);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-52" aria-label={t("folderFilter")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allFolders")}</SelectItem>
            <SelectItem value={NONE}>{t("noFolder")}</SelectItem>
            {(folders.data ?? []).map((f) => (
              <SelectItem key={f.name} value={f.name}>
                {t("folderOption", { name: f.name, count: f.count })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton skeleton="table" />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          total={data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          onRowClick={(row) => setViewing(row.original)}
          toolbar={{ search: { placeholder: t("search") } }}
          onSearch={(q) => {
            setSearch(q.trim());
            setPage(1);
          }}
          empty={
            filtered
              ? { title: t("emptyFiltered"), description: t("emptyFilteredHint") }
              : { title: t("emptyTitle"), description: t("emptyHint") }
          }
        />
      )}

      {viewing && <MediaPreview asset={viewing} open onOpenChange={() => setViewing(null)} />}
      {editing && <EditAssetDialog asset={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteAssetDialog asset={deleting} onClose={() => setDeleting(null)} />}
    </PageLayout>
  );
};

/** Rename and move to a folder. */
const EditAssetDialog = ({ asset, onClose }: { asset: MediaAsset; onClose: () => void }) => {
  const t = useTranslations("media.edit");
  const update = useUpdateAsset();
  const [name, setName] = useState(asset.name);
  const [folder, setFolder] = useState(asset.folder ?? "");

  const save = async () => {
    // "" resets the name to the file's own, and takes it out of its folder.
    const nextName = name.trim() === asset.fileName ? "" : name.trim();
    try {
      await update.mutateAsync({ assetId: asset.id, displayName: nextName, folder: folder.trim() });
      onClose();
    } catch {
      // Shown by the request's error toast (e.g. the name is taken); keep the dialog open.
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description", { file: asset.fileName })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="media-edit-name">{t("name")}</Label>
            <Input
              id="media-edit-name"
              value={name}
              maxLength={200}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="media-edit-folder">{t("folder")}</Label>
            <FolderInput id="media-edit-folder" value={folder} onChange={setFolder} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button disabled={update.isPending} onClick={() => void save()}>
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Deleting can't be undone, and a cover or avatar using the image stops
 * showing. A file in use is confirmed by typing its name; any other by
 * holding the button.
 */
const DeleteAssetDialog = ({ asset, onClose }: { asset: MediaAsset; onClose: () => void }) => {
  const t = useTranslations("media.delete");
  const remove = useDeleteAsset();
  const inUse = asset.isPublic || !!asset.attachedToKind;

  return (
    <ConfirmDestructive
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("title", { name: asset.name })}
      description={
        asset.isPublic
          ? t("publicWarning")
          : asset.attachedToKind
            ? t("attachedWarning")
            : t("description")
      }
      mode={inUse ? "type" : "hold"}
      phrase={inUse ? asset.name : undefined}
      confirmLabel={inUse ? t("confirm") : undefined}
      pending={remove.isPending}
      onConfirm={() => void remove.mutateAsync({ assetId: asset.id }).then(onClose)}
    />
  );
};

const GROUPS: { kind: MediaKind; audio?: boolean; key: "video" | "audio" | "images" | "files" }[] =
  [
    { kind: "video", key: "video" },
    { kind: "video", audio: true, key: "audio" },
    { kind: "image", key: "images" },
    { kind: "file", key: "files" },
  ];

/** What can be uploaded and how big each type may be, from the table the server enforces. */
export const MediaLimits = () => {
  const t = useTranslations("media.limits");
  return (
    <details className="border-border bg-card group rounded-lg border text-sm">
      <summary className="text-foreground flex cursor-pointer items-center gap-2 px-4 py-3 font-medium">
        <Info className="text-foreground-muted size-4" />
        {t("title")}
      </summary>
      <div className="border-border grid gap-4 border-t px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
        {GROUPS.map((group) => (
          <div key={group.key}>
            <p className="text-foreground-muted mb-1.5 text-xs font-medium tracking-[0.06em] uppercase">
              {t(group.key)}
            </p>
            <ul className="space-y-1">
              {MEDIA_TYPES.filter(
                (type) =>
                  type.kind === group.kind &&
                  (group.kind !== "video" ||
                    type.contentType.startsWith("audio/") === !!group.audio),
              ).map((type) => (
                <li key={type.contentType} className="flex justify-between gap-3">
                  <span className="text-foreground">
                    {type.label}{" "}
                    <span className="text-foreground-muted text-xs">{type.extensions}</span>
                  </span>
                  <span className="text-foreground-muted tabular-nums">
                    {formatBytes(type.maxBytes)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
};
