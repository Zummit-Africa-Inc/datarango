import { Database, FolderGit2, Gauge, HardDriveDownload, Share2, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ProductPage } from "@/components/marketing/feature-preview";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.datasets");
  return { title: t("title"), description: t("description") };
};

/** One icon per point in `product.datasets.points`, in order. */
const ICONS = [Database, FolderGit2, HardDriveDownload, Gauge, Share2, ShieldCheck];

export default function DatasetsPage() {
  const t = useTranslations("product.datasets");
  return (
    <ProductPage
      accent="sky"
      appHref="/dashboard/datasets"
      icons={ICONS}
      ns="datasets"
      overlay={
        <>
          <p className="text-sm font-semibold">lagos-house-prices</p>
          <p className="text-foreground-muted mt-1 font-mono text-xs">
            {t("overlay.meta", { version: "v3", rows: 48210, format: "CSV" })}
          </p>
          <p className="bg-muted mt-3 truncate rounded-lg px-2.5 py-1.5 font-mono text-xs">
            /data/lagos-house-prices/v3
          </p>
          <p className="text-foreground-muted mt-2 text-xs">{t("overlay.mounted")}</p>
        </>
      }
      photo={PHOTOS.monitor}
      storyPhoto={PHOTOS.coding}
    />
  );
}
