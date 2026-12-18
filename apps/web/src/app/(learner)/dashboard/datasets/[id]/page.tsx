"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import Link from "next/link";

import { Badge, Button, DifficultyBadge, PageLayout, Skeleton } from "@datarango/ui";

import { useDataset, useDatasetVersions, useDownloadDatasetFile } from "@/hooks/arena";

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

const formatBytes = (format: ReturnType<typeof useFormatter>, bytes: number) => {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return format.number(value, {
    style: "unit",
    unit: BYTE_UNITS[unit],
    unitDisplay: "short",
    maximumFractionDigits: unit > 0 && value < 10 ? 1 : 0,
  });
};

export default function DatasetDetailPage() {
  const datasetId = useParams().id as string;
  const t = useTranslations("dataset");
  const format = useFormatter();

  const { data: dataset, isLoading } = useDataset(datasetId);
  const { data: listing } = useDatasetVersions(datasetId);
  const download = useDownloadDatasetFile();

  if (isLoading) {
    return (
      <PageLayout title={t("title")} subtitle={t("loading")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!dataset) {
    return (
      <PageLayout title={t("notFound")} subtitle={t("notFoundHint")}>
        <Button asChild variant="outline">
          <Link href="/dashboard/datasets">{t("back")}</Link>
        </Button>
      </PageLayout>
    );
  }

  // The version list is newest first; the files table shows the current
  // version's contents — the thing a download link is for.
  const currentFiles = (listing?.files ?? []).filter(
    (f) => f.versionId === dataset.currentVersionId,
  );
  const currentVersion = (listing?.versions ?? []).find((v) => v.id === dataset.currentVersionId);

  const startDownload = async (fileId: string) => {
    try {
      const ticket = await download.mutateAsync({ fileId });
      window.open(ticket.url, "_blank", "noopener");
    } catch {
      // The hook already toasts; nothing else to say.
    }
  };

  return (
    <PageLayout
      title={dataset.title}
      subtitle={dataset.summary || t("noSummary")}
      actions={[
        <Badge key="license" variant="outline">
          {dataset.license}
        </Badge>,
      ]}
    >
      <Link
        href="/dashboard/datasets"
        className="text-muted-foreground hover:text-ink inline-flex items-center gap-1 text-sm transition-colors"
      >
        <ArrowLeft className="size-3.5 rtl:rotate-180" />
        {t("all")}
      </Link>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <DifficultyBadge value={dataset.difficulty} />
        <span className="text-muted-foreground">
          {t("downloads", { count: dataset.downloadCount })}
        </span>
        {currentVersion && (
          <span className="text-muted-foreground">
            {t("version", { number: currentVersion.number })}
            {currentVersion.publishedAt &&
              ` · ${t("published", {
                date: format.dateTime(new Date(currentVersion.publishedAt), {
                  dateStyle: "medium",
                }),
              })}`}
          </span>
        )}
        {dataset.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {dataset.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {currentFiles.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-heading text-ink">{t("noFiles")}</p>
          <p className="text-muted-foreground mt-1 text-sm">{t("noFilesHint")}</p>
        </div>
      ) : (
        <div className="border-hairline bg-card overflow-hidden rounded-xs border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 text-muted-foreground border-hairline border-b text-start">
                <th className="px-4 py-2.5 font-medium">{t("columns.file")}</th>
                <th className="px-4 py-2.5 font-medium">{t("columns.size")}</th>
                <th className="px-4 py-2.5 font-medium">{t("columns.type")}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {currentFiles.map((file) => (
                <tr key={file.id} className="border-hairline border-b last:border-b-0">
                  <td className="text-ink px-4 py-3 font-medium">{file.path}</td>
                  <td className="text-muted-foreground px-4 py-3">
                    {file.url ? "—" : formatBytes(format, file.sizeBytes)}
                  </td>
                  <td className="text-muted-foreground px-4 py-3">
                    {file.url ? t("link", { host: hostOf(file.url) }) : file.contentType}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={download.isPending}
                      onClick={() => startDownload(file.id)}
                    >
                      {file.url ? (
                        <ExternalLink className="size-3.5" />
                      ) : (
                        <Download className="size-3.5" />
                      )}
                      {file.url ? t("openLink") : t("download")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(listing?.versions.length ?? 0) > 1 && (
        <div className="space-y-2">
          <h2 className="font-heading text-ink text-lg">{t("history")}</h2>
          <ul className="divide-border divide-y">
            {listing!.versions.map((version) => (
              <li key={version.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-ink">
                  {t("version", { number: version.number })}
                  {version.notes && (
                    <span className="text-muted-foreground"> — {version.notes}</span>
                  )}
                </span>
                <span className="text-muted-foreground">
                  {version.publishedAt
                    ? format.dateTime(new Date(version.publishedAt), { dateStyle: "medium" })
                    : t("draft")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </PageLayout>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};
