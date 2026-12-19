"use client";

import { Database } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DifficultySelect,
  Input,
  PageLayout,
  Skeleton,
  Textarea,
  createColumns,
  useClientPage,
  type Column,
  type Difficulty,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { Field } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import { slugify, useCreateDataset, useStaffDatasets, type Dataset } from "@/hooks/arena";

/** Datarango's own datasets: the free platform datasets competitions are built on. */
export default function DatasetsPage() {
  const canView = useStaffPermission("arena:datasets:view");
  const canManage = useStaffPermission("arena:datasets:manage");
  const { data, isLoading } = useStaffDatasets(canView);
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const datasets = useMemo(() => data?.datasets ?? [], [data]);
  const paged = useClientPage(datasets);
  const columns = useMemo(
    () =>
      createColumns<Dataset>({
        columns: [
          {
            id: "dataset",
            header: "Dataset",
            cell: ({ row: { original: d } }) => (
              <div className="min-w-64">
                <p className="text-foreground font-medium">{d.title}</p>
                <p className="text-muted-foreground mono-data text-xs">{d.slug}</p>
              </div>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: d } }) => (
              <Badge appearance="soft" tone={d.status === "published" ? "success" : "neutral"}>
                {d.status === "published" ? "Published" : "Draft"}
              </Badge>
            ),
          },
          {
            id: "license",
            header: "License",
            cell: ({ row: { original: d } }) => (
              <span className="text-muted-foreground text-sm">{d.license}</span>
            ),
          },
          {
            id: "downloads",
            header: () => <span className="block text-right">Downloads</span>,
            cell: ({ row: { original: d } }) => (
              <span className="block text-right tabular-nums">{d.downloadCount}</span>
            ),
          },
          {
            id: "updated",
            header: "Updated",
            cell: ({ row: { original: d } }) => (
              <span className="text-muted-foreground">{formatDate(d.updatedAt)}</span>
            ),
          },
        ] satisfies Column<Dataset>[],
        onRowClick: (row) => router.push(`/datasets/${row.original.id}`),
      }),
    [router],
  );

  if (!canView) {
    return (
      <PageLayout title="Datasets">
        <Notice
          title="You can't see datasets"
          body="This needs the arena:datasets:view permission."
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Datasets"
      subtitle="Datarango's own datasets. Publish a version to make it public and usable in competitions."
      count={data?.total}
      actions={[
        <ExportButton
          key="export"
          path="/staff/arena/datasets"
          name="datasets"
          disabled={!data?.total}
        />,
        ...(canManage
          ? [
              <Button key="new" onClick={() => setCreating(true)}>
                New dataset
              </Button>,
            ]
          : []),
      ]}
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={4} />
      ) : datasets.length === 0 ? (
        <Notice
          icon={<Database className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No datasets yet"
          body="Create one, upload its files as a version, then publish it."
        />
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
      )}

      {creating && <NewDatasetDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  );
}

const NewDatasetDialog = ({ onClose }: { onClose: () => void }) => {
  const router = useRouter();
  const create = useCreateDataset();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [license, setLicense] = useState("CC0-1.0");
  const [tags, setTags] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const effectiveSlug = slugTouched ? slug : slugify(title);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New dataset</DialogTitle>
          <DialogDescription>
            Saved as a draft. Add its files as a version, then publish.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Title" htmlFor="ds-title">
            <Input id="ds-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Link name" htmlFor="ds-slug" hint="Unique across Datarango.">
            <Input
              id="ds-slug"
              value={effectiveSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
            />
          </Field>
          <Field label="Summary" htmlFor="ds-summary">
            <Textarea
              id="ds-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="What's in it, and where it came from."
            />
          </Field>
          <Field label="License" htmlFor="ds-license">
            <Input id="ds-license" value={license} onChange={(e) => setLicense(e.target.value)} />
          </Field>
          <Field label="Tags" htmlFor="ds-tags" hint="Comma-separated.">
            <Input
              id="ds-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="classification, finance"
            />
          </Field>
          <Field label="Difficulty" htmlFor="ds-difficulty">
            <DifficultySelect id="ds-difficulty" value={difficulty} onChange={setDifficulty} />
          </Field>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            disabled={create.isPending || !title.trim() || !effectiveSlug || !license.trim()}
            onClick={() =>
              create.mutate(
                {
                  slug: effectiveSlug,
                  title: title.trim(),
                  summary: summary.trim(),
                  license: license.trim(),
                  difficulty,
                  tags: tags
                    .split(",")
                    .map((t) => t.trim().toLowerCase())
                    .filter(Boolean),
                },
                { onSuccess: (r) => router.push(`/datasets/${r.dataset.id}`) },
              )
            }
          >
            {create.isPending ? "Creating…" : "Create dataset"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
