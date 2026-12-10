import { Coins, FileQuestion, Gauge, ListChecks, RefreshCw, Target } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ProductPage } from "@/components/marketing/feature-preview";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.quizzes");
  return { title: t("title"), description: t("description") };
};

/** One icon per point in `product.quizzes.points`, in order. */
const ICONS = [FileQuestion, ListChecks, Coins, Gauge, Target, RefreshCw];

export default function QuizzesPage() {
  const t = useTranslations("product.quizzes");
  return (
    <ProductPage
      accent="amber"
      appHref="/dashboard/quizzes"
      icons={ICONS}
      ns="quizzes"
      overlay={
        <>
          <p className="text-foreground-muted text-xs">
            {t("overlay.question", { n: 7, total: 10 })}
          </p>
          <p className="mt-1 text-sm font-semibold">{t("overlay.prompt")}</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li className="border-border rounded-lg border px-3 py-1.5">INNER JOIN</li>
            <li className="border-primary bg-primary-soft rounded-lg border px-3 py-1.5">
              LEFT JOIN
            </li>
          </ul>
        </>
      }
      photo={PHOTOS.campus}
      storyPhoto={PHOTOS.earning}
    />
  );
}
