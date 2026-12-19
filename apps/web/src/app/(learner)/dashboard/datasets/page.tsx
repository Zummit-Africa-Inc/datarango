"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Badge,
  Button,
  createColumns,
  DataTable,
  listParam,
  ListToolbar,
  PageLayout,
  Skeleton,
  useListParams,
  type Column,
} from "@datarango/ui";

import { useDiscoverDatasets, type Dataset } from "@/hooks/arena";

const PAGE_SIZE = 20;

export default function DatasetsPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="table" rows={6} />}>
      <DatasetsList />
    </Suspense>
  );
}

const DatasetsList = () => {
  const router = useRouter();
  const t = useTranslations("datasets");
  const format = useFormatter();
  const { params, set } = useListParams({ q: listParam.string(), page: listParam.number(1) });
  const { q: submitted, page } = params;

  const { data, isLoading } = useDiscoverDatasets({
    search: submitted,
    page,
    pageSize: PAGE_SIZE,
  });

  const datasets = data?.datasets ?? [];
  const total = data?.total ?? 0;

  const columns = useMemo(
    () =>
      createColumns<Dataset>({
        columns: [
          {
            id: "dataset",
            header: t("columns.dataset"),
            meta: { className: "max-w-md min-w-64 whitespace-normal" },
            cell: ({ row: { original: dataset } }) => (
              <div className="py-1">
                {/* The whole row opens it; the link keeps it reachable by keyboard and middle-click. */}
                <Link
                  href={`/dashboard/datasets/${dataset.id}`}
                  className="text-foreground font-medium hover:underline"
                >
                  {dataset.title}
                </Link>
                <p className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
                  {dataset.summary || t("noSummary")}
                </p>
              </div>
            ),
          },
          {
            id: "tags",
            header: t("columns.tags"),
            meta: { className: "hidden lg:table-cell" },
            cell: ({ row: { original: dataset } }) => (
              <div className="flex flex-wrap gap-1">
                {dataset.tags.slice(0, 3).map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
                {dataset.tags.length > 3 && (
                  <span className="text-muted-foreground text-xs">
                    {t("moreTags", { count: dataset.tags.length - 3 })}
                  </span>
                )}
              </div>
            ),
          },
          {
            id: "license",
            header: t("columns.license"),
            meta: { className: "hidden sm:table-cell" },
            cell: ({ row: { original: dataset } }) => (
              <Badge variant="outline">{dataset.license}</Badge>
            ),
          },
          {
            id: "downloads",
            header: t("columns.downloads"),
            meta: { className: "text-end" },
            cell: ({ row: { original: dataset } }) => (
              <span className="tabular-nums">{format.number(dataset.downloadCount)}</span>
            ),
          },
          {
            id: "updated",
            header: t("columns.updated"),
            meta: { className: "text-muted-foreground hidden md:table-cell" },
            cell: ({ row: { original: dataset } }) =>
              format.dateTime(new Date(dataset.updatedAt), {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
          },
          {
            id: "open",
            header: () => <span className="sr-only">{t("columns.open")}</span>,
            enableSorting: false,
            meta: { className: "w-0" },
            cell: ({ row: { original: dataset } }) => (
              <Button asChild size="sm" variant="ghost">
                <Link href={`/dashboard/datasets/${dataset.id}`}>{t("view")}</Link>
              </Button>
            ),
          },
        ] satisfies Column<Dataset>[],
        onRowClick: (row) => router.push(`/dashboard/datasets/${row.original.id}`),
      }),
    [t, format, router],
  );

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <ListToolbar
        search={{ value: submitted, onChange: (q) => set({ q }), placeholder: t("search") }}
      />

      {isLoading ? (
        <Skeleton skeleton="list" rows={6} />
      ) : datasets.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-display text-foreground text-lg">
            {submitted ? t("noMatch") : t("none")}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            {submitted ? t("noMatchHint") : t("noneHint")}
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={datasets}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={(next) => set({ page: next })}
          showPageSizeChange={false}
        />
      )}
    </PageLayout>
  );
};
