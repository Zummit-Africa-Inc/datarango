"use client";

import { Database, ExternalLink, FileUp, Layers, LayoutDashboard, Link2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ConfirmDestructive,
  DataTable,
  DetailTabs,
  DifficultyBadge,
  DifficultySelect,
  asDifficulty,
  type Difficulty,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PropertyList,
  Skeleton,
  Textarea,
  createColumns,
  toast,
  type Column,
} from "@datarango/ui";

import { DetailPage, InfoCard, RecordHeader, RecordMedia } from "@/components/detail-ui";
import { Field, FormSection } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  contentTypeFor,
  formatBytes,
  putToTicket,
  useAddDatasetLink,
  useCompleteUpload,
  useCreateUpload,
  useCreateVersion,
  useDatasetUsage,
  useDatasetVersions,
  useDeleteDataset,
  useUpdateDataset,
  usePublishVersion,
  useStaffDataset,
  type Dataset,
  type DatasetFile,
  type DatasetVersion,
} from "@/hooks/arena";

const PARENT = { label: "Datasets", href: "/datasets" };

/**
 * One platform dataset: its versions and their files. A version is a draft
 * until published; published versions are immutable, so a change means a
 * new version.
 */
export default function DatasetPage() {
  const datasetId = useParams().datasetId as string;
  const canView = useStaffPermission("arena:datasets:view");
  const canManage = useStaffPermission("arena:datasets:manage");
  const { data, isLoading } = useStaffDataset(canView ? datasetId : "");
  const { data: listing } = useDatasetVersions(canView ? datasetId : "");
  const createVersion = useCreateVersion(datasetId);
  const { data: usage } = useDatasetUsage(canView ? datasetId : "");
  const [notes, setNotes] = useState("");
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);

  if (!canView) {
    return (
      <DetailPage parent={PARENT}>
        <Notice
          title="You can't see datasets"
          body="This needs the arena:datasets:view permission."
        />
      </DetailPage>
    );
  }
  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) {
    return (
      <DetailPage parent={PARENT}>
        <Notice title="Dataset not found" body="It may have been deleted." />
      </DetailPage>
    );
  }

  const dataset = data;
  const versions = [...(listing?.versions ?? [])].sort((a, b) => b.number - a.number);
  const files = listing?.files ?? [];
  const hasDraft = versions.some((v) => v.status === "draft");

  // Locked while any competition, drafts included, uses one of its versions.
  const inUse = usage?.inUse ?? true;
  const lockedHint = usage?.inUse
    ? `${usage.competitions === 1 ? "A competition uses" : `${usage.competitions} competitions use`} this dataset. Publish a new version instead.`
    : undefined;
  const actions: ReactNode[] = [];
  if (canManage) {
    actions.push(
      <Button
        key="edit"
        variant="outline"
        disabled={inUse}
        title={lockedHint}
        onClick={() => setDialog("edit")}
      >
        Edit
      </Button>,
      <Button
        key="delete"
        variant="outline"
        disabled={inUse}
        title={lockedHint}
        onClick={() => setDialog("delete")}
      >
        Delete
      </Button>,
    );
  }

  return (
    <DetailPage parent={PARENT} name={dataset.title}>
      <RecordHeader
        media={<RecordMedia icon={Database} />}
        title={dataset.title}
        subtitle={dataset.summary || undefined}
        badges={
          <>
            <Badge appearance="soft" tone={dataset.status === "published" ? "success" : "neutral"}>
              {dataset.status === "published" ? "Published" : "Draft"}
            </Badge>
            <DifficultyBadge value={dataset.difficulty} />
            {dataset.tags.map((t) => (
              <Badge key={t} appearance="outline" tone="neutral">
                {t}
              </Badge>
            ))}
          </>
        }
        actions={actions.length > 0 && actions}
      />
      {canManage && usage?.inUse && <Notice title="In use by competitions" body={lockedHint!} />}
      {dialog === "edit" && <EditDatasetDialog dataset={dataset} onDone={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteDatasetDialog dataset={dataset} onDone={() => setDialog(null)} />
      )}
      <DetailTabs
        tabs={[
          {
            value: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            content: (
              <InfoCard title="Details" icon={Database}>
                <PropertyList
                  items={[
                    { label: "License", value: dataset.license },
                    { label: "Tags", value: dataset.tags.join(", ") },
                    { label: "Downloads", value: dataset.downloadCount.toLocaleString() },
                    {
                      label: "Current version",
                      value:
                        versions.find((v) => v.id === dataset.currentVersionId)?.number ?? "None",
                    },
                    { label: "Used by competitions", value: usage?.competitions },
                    { label: "Created", value: formatDate(dataset.createdAt) },
                    { label: "Last changed", value: formatDate(dataset.updatedAt) },
                    {
                      label: "Web address",
                      value: <span className="mono-data text-xs">{dataset.slug}</span>,
                    },
                  ]}
                />
              </InfoCard>
            ),
          },
          {
            value: "versions",
            label: "Versions and files",
            icon: Layers,
            count: versions.length,
            content: (
              <>
                {canManage && !hasDraft && (
                  <FormSection
                    title="New version"
                    description="Upload files or add links in a draft version, then publish it."
                    cols={1}
                  >
                    <div className="flex flex-wrap gap-2">
                      <Input
                        aria-label="Version notes"
                        className="max-w-md"
                        placeholder="What changed (optional)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                      <Button
                        disabled={createVersion.isPending}
                        onClick={() =>
                          createVersion.mutate(
                            { notes: notes.trim() },
                            { onSuccess: () => setNotes("") },
                          )
                        }
                      >
                        Create version
                      </Button>
                    </div>
                  </FormSection>
                )}

                {versions.length === 0 ? (
                  <Notice
                    title="No versions yet"
                    body="Create a version to upload the dataset's files or add links to them."
                  />
                ) : (
                  versions.map((v) => (
                    <VersionCard
                      key={v.id}
                      datasetId={dataset.id}
                      version={v}
                      files={files.filter((f) => f.versionId === v.id)}
                      canManage={canManage}
                      current={dataset.currentVersionId === v.id}
                    />
                  ))
                )}
              </>
            ),
          },
        ]}
      />
    </DetailPage>
  );
}

const VersionCard = ({
  datasetId,
  version,
  files,
  canManage,
  current,
}: {
  datasetId: string;
  version: DatasetVersion;
  files: DatasetFile[];
  canManage: boolean;
  current: boolean;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const createUpload = useCreateUpload(datasetId);
  const complete = useCompleteUpload(datasetId);
  const publish = usePublishVersion(datasetId);
  const draft = version.status === "draft";
  const ready = files.filter((f) => f.status === "ready");

  const upload = async (file: File) => {
    const contentType = contentTypeFor(file.name);
    if (!contentType) {
      toast.error("Use CSV, TSV, JSON, NDJSON, TXT, ZIP, GZ, XLSX or Parquet.");
      return;
    }
    setUploading(file.name);
    try {
      const ticket = await createUpload.mutateAsync({
        versionId: version.id,
        path: file.name,
        contentType,
        sizeBytes: file.size,
      });
      await putToTicket(ticket, file);
      await complete.mutateAsync({ fileId: ticket.fileId });
      toast.success(`${file.name} uploaded`);
    } catch (error) {
      // API errors already toast; storage errors don't.
      if (error instanceof Error && !("problem" in error)) toast.error(error.message);
    } finally {
      setUploading(null);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <FormSection
      title={`Version ${version.number}${current ? " (current)" : ""}`}
      description={
        draft
          ? "Draft. Upload files or add links, then publish. Published versions can't change."
          : `Published ${formatDate(version.publishedAt)}${version.notes ? ` · ${version.notes}` : ""}`
      }
      cols={1}
      action={
        canManage && draft ? (
          <div className="flex gap-2">
            <input
              ref={input}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!!uploading}
              onClick={() => input.current?.click()}
            >
              <FileUp />
              {uploading ? `Uploading ${uploading}…` : "Upload file"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setLinking(true)}>
              <Link2 />
              Add link
            </Button>
            <Button
              size="sm"
              disabled={publish.isPending || ready.length === 0}
              onClick={() => publish.mutate({ versionId: version.id })}
            >
              Publish
            </Button>
          </div>
        ) : undefined
      }
    >
      {linking && (
        <AddLinkDialog
          datasetId={datasetId}
          versionId={version.id}
          onDone={() => setLinking(false)}
        />
      )}
      <DataTable
        columns={fileColumns}
        data={files}
        total={files.length}
        pageSize={Math.max(files.length, 1)}
        onPageChange={() => undefined}
        showPageSizeChange={false}
        empty={{ title: "No files or links yet." }}
      />
    </FormSection>
  );
};

/** A link entry: for data that lives elsewhere (a public bucket, a portal). */
const AddLinkDialog = ({
  datasetId,
  versionId,
  onDone,
}: {
  datasetId: string;
  versionId: string;
  onDone: () => void;
}) => {
  const add = useAddDatasetLink(datasetId);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const valid = /^https?:\/\/\S+$/i.test(url.trim());

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a link</DialogTitle>
          <DialogDescription>
            Point at data hosted elsewhere. Learners open the link instead of downloading a file
            from us.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            add.mutate({ versionId, url: url.trim(), name: name.trim() }, { onSuccess: onDone });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="link-url">URL</Label>
            <Input
              id="link-url"
              type="url"
              required
              placeholder="https://example.org/data.csv"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="link-name">Name (optional)</Label>
            <Input
              id="link-name"
              placeholder="Taken from the URL when left blank"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!valid || add.isPending}>
              {add.isPending ? "Adding…" : "Add link"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const EditDatasetDialog = ({ dataset, onDone }: { dataset: Dataset; onDone: () => void }) => {
  const update = useUpdateDataset(dataset.id);
  const [title, setTitle] = useState(dataset.title);
  const [summary, setSummary] = useState(dataset.summary);
  const [license, setLicense] = useState(dataset.license);
  const [tags, setTags] = useState(dataset.tags.join(", "));
  const [difficulty, setDifficulty] = useState<Difficulty>(asDifficulty(dataset.difficulty));

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit dataset</DialogTitle>
          <DialogDescription>
            Details only. Files live in versions, which can&apos;t change once published.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Title" htmlFor="ds-title">
            <Input id="ds-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Summary" htmlFor="ds-summary">
            <Textarea
              id="ds-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </Field>
          <Field label="License" htmlFor="ds-license">
            <Input id="ds-license" value={license} onChange={(e) => setLicense(e.target.value)} />
          </Field>
          <Field label="Tags" htmlFor="ds-tags" hint="Comma-separated.">
            <Input id="ds-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
          </Field>
          <Field label="Difficulty" htmlFor="ds-difficulty">
            <DifficultySelect id="ds-difficulty" value={difficulty} onChange={setDifficulty} />
          </Field>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            disabled={update.isPending || !title.trim() || !license.trim()}
            onClick={() =>
              update.mutate(
                {
                  title: title.trim(),
                  summary: summary.trim(),
                  license: license.trim(),
                  tags: tags
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                  difficulty,
                },
                { onSuccess: onDone },
              )
            }
          >
            {update.isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const DeleteDatasetDialog = ({ dataset, onDone }: { dataset: Dataset; onDone: () => void }) => {
  const router = useRouter();
  const remove = useDeleteDataset(dataset.id);
  return (
    <ConfirmDestructive
      open
      onOpenChange={(o) => !o && onDone()}
      title={`Delete ${dataset.title}?`}
      description="Every version and file is removed for good. No competition uses it."
      pending={remove.isPending}
      onConfirm={() => remove.mutate(undefined, { onSuccess: () => router.replace("/datasets") })}
    />
  );
};

const fileColumns = createColumns<DatasetFile>({
  columns: [
    {
      id: "path",
      header: "File",
      cell: ({ row }) =>
        row.original.url ? (
          <a
            href={row.original.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mono-data text-foreground inline-flex min-w-0 items-center gap-1.5 hover:underline"
            title={row.original.url}
          >
            <ExternalLink className="size-3.5 shrink-0" />
            <span className="truncate">{row.original.path}</span>
          </a>
        ) : (
          <span className="mono-data text-foreground truncate">{row.original.path}</span>
        ),
    },
    {
      id: "kind",
      header: "Kind",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs">
          {row.original.url ? `Link · ${new URL(row.original.url).host}` : "Upload"}
        </span>
      ),
    },
    {
      id: "size",
      header: "Size",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs tabular-nums">
          {row.original.url ? "—" : formatBytes(row.original.sizeBytes)}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs">
          {row.original.url ? "Linked" : row.original.status === "ready" ? "Ready" : "Uploading"}
        </span>
      ),
    },
  ] satisfies Column<DatasetFile>[],
});
