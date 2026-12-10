import { Award, ClipboardCheck, Layers, NotebookPen, PlayCircle, Route } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ProductPage } from "@/components/marketing/feature-preview";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.courses");
  return { title: t("title"), description: t("description") };
};

/** One icon per point in `product.courses.points`, in order. */
const ICONS = [PlayCircle, ClipboardCheck, NotebookPen, Layers, Route, Award];

export default function CoursesPage() {
  const t = useTranslations("product.courses");
  return (
    <ProductPage
      accent="violet"
      appHref="/dashboard/courses"
      icons={ICONS}
      ns="courses"
      overlay={
        <>
          <p className="text-foreground-muted text-xs">{t("overlay.module", { n: 2, total: 6 })}</p>
          <p className="mt-1 text-sm font-semibold">{t("overlay.lesson")}</p>
          <div className="bg-muted mt-3 h-2 overflow-hidden rounded-full">
            <div className="bg-primary h-full w-2/3 rounded-full" />
          </div>
          <p className="text-foreground-muted mt-2 text-xs">{t("overlay.next")}</p>
        </>
      }
      photo={PHOTOS.lecture}
      storyPhoto={PHOTOS.studying}
    />
  );
}
