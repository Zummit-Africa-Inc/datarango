"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { useMediaLibrary, type MediaAsset, type MediaKind } from "@/hooks/media";
import { DataTable, PageLayout, Skeleton, TabList } from "@datarango/ui";
import { MediaUploadDialog } from "@/components/media-upload-dialog";
import { createMediaColumns } from "@/config/columns/media-library";
import { MediaPreview } from "@/components/media-preview";
import { MediaLimits } from "@/components/media-limits";

const PAGE_SIZE = 24;

export default function MediaPage() {
  const t = useTranslations("studio.media");
  const [viewing, setViewing] = useState<MediaAsset | null>(null);
  const [kind, setKind] = useState<MediaKind | "all">("all");
  const [page, setPage] = useState(1);
  const filters: { label: string; value: MediaKind | "all" }[] = [
    { label: t("filterAll"), value: "all" },
    { label: t("filterVideo"), value: "video" },
    { label: t("filterImages"), value: "image" },
    { label: t("filterFiles"), value: "file" },
  ];

  const { data, isLoading } = useMediaLibrary({
    kind: kind === "all" ? undefined : kind,
    page,
    pageSize: PAGE_SIZE,
  });

  const assets = data?.items ?? [];
  const total = data?.total ?? 0;

  const changeFilter = (next: MediaKind | "all") => {
    setKind(next);
    setPage(1);
  };

  const handleDownload = (_media: MediaAsset) => {};

  const handleDelete = (_media: MediaAsset) => {};

  const columns = createMediaColumns({
    onDelete: handleDelete,
    onDownload: handleDownload,
    onView: setViewing,
  });

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[<MediaUploadDialog key="upload" />]}
    >
      <MediaLimits />
      <TabList
        activeTab={kind}
        onTabChange={(kind) => changeFilter(kind as MediaKind)}
        tabs={filters}
      />
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={4} />
      ) : assets.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-heading text-ink text-lg">
            {kind === "all" ? t("emptyTitle") : t("emptyFiltered", { kind })}
          </p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            {kind === "all" ? t("emptyAll") : t("emptyFilteredHint")}
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={assets}
          onPageChange={setPage}
          total={total}
          pageSize={PAGE_SIZE}
        />
      )}
      {viewing && (
        <MediaPreview asset={viewing} onOpenChange={() => setViewing(null)} open={!!viewing} />
      )}
    </PageLayout>
  );
}
