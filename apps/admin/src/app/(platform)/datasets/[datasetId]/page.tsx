"use client";

import { ArrowLeft, FileUp } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import { Badge, Button, Input, PageLayout, Skeleton, toast } from "@datarango/ui";

import { FormSection } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  contentTypeFor,
  formatBytes,
  putToTicket,
  useCompleteUpload,
  useCreateUpload,
  useCreateVersion,
  useDatasetVersions,
  usePublishVersion,
  useStaffDataset,
  type DatasetFile,
  type DatasetVersion,
} from "@/hooks/arena";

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
  const [notes, setNotes] = useState("");

  const back = (
    <Button key="back" asChild variant="ghost">
      <Link href="/datasets">
        <ArrowLeft />
        All datasets
      </Link>
    </Button>
  );

  if (!canView) {
    return (
      <PageLayout title="Dataset">
        <Notice
          title="You can't see datasets"
          body="This needs the arena:datasets:view permission."
        />
      </PageLayout>
    );
  }
  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) {
    return (
      <PageLayout title="Dataset" actions={[back]}>
        <Notice title="Dataset not found" body="It may have been deleted." />
      </PageLayout>
    );
  }

  const { dataset } = data;
  const versions = [...(listing?.versions ?? [])].sort((a, b) => b.number - a.number);
  const files = listing?.files ?? [];
  const hasDraft = versions.some((v) => v.status === "draft");

  return (
    <PageLayout title={dataset.title} subtitle={dataset.summary || undefined} actions={[back]}>
      <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
        <Badge appearance="soft" tone={dataset.status === "published" ? "success" : "neutral"}>
          {dataset.status === "published" ? "Published" : "Draft"}
        </Badge>
        <span className="mono-data">{dataset.slug}</span>
        <span>{dataset.license}</span>
        {dataset.tags.length > 0 && <span>{dataset.tags.map((t) => `#${t}`).join(" ")}</span>}
        <span>{dataset.downloadCount} downloads</span>
      </div>

      {canManage && !hasDraft && (
        <FormSection
          title="New version"
          description="Upload files into a draft version, then publish it."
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
                createVersion.mutate({ notes: notes.trim() }, { onSuccess: () => setNotes("") })
              }
            >
              Create version
            </Button>
          </div>
        </FormSection>
      )}

      {versions.length === 0 ? (
        <Notice title="No versions yet" body="Create a version to upload the dataset's files." />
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
    </PageLayout>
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
          ? "Draft. Upload files, then publish. Published versions can't change."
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
      {files.length === 0 ? (
        <p className="text-muted-foreground text-sm">No files yet.</p>
      ) : (
        <ul className="divide-hairline divide-y text-sm">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2">
              <span className="mono-data text-ink truncate">{f.path}</span>
              <span className="text-muted-foreground shrink-0 text-xs">
                {formatBytes(f.sizeBytes)} · {f.status === "ready" ? "Ready" : "Uploading"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </FormSection>
  );
};
