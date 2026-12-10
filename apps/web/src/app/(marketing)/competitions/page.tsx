import { Building2, Flame, LockKeyhole, Medal, Timer, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { useFormatter, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ProductPage } from "@/components/marketing/feature-preview";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.competitions");
  return { title: t("title"), description: t("description") };
};

/** One icon per point in `product.competitions.points`, in order. */
const ICONS = [TrendingUp, Medal, Timer, LockKeyhole, Building2, Flame];

export default function CompetitionsPage() {
  const t = useTranslations("product.competitions");
  const format = useFormatter();
  return (
    <ProductPage
      accent="rose"
      appHref="/dashboard/competitions"
      icons={ICONS}
      ns="competitions"
      overlay={
        <>
          <p className="flex items-center justify-between text-sm font-semibold">
            {t("overlay.leaderboard")}{" "}
            <span className="text-foreground-muted text-xs font-normal">ROC AUC</span>
          </p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {[0.912, 0.897, 0.873].map((score, index) => (
              <li
                className={
                  index === 2
                    ? "bg-primary-soft flex gap-3 rounded-lg px-2 py-1"
                    : "flex gap-3 px-2 py-1"
                }
                key={score}
              >
                <span className="font-mono">{format.number(index + 1)}</span>
                <span className="flex-1">{index === 2 ? t("overlay.you") : ""}</span>
                <span className="font-mono">
                  {format.number(score, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                </span>
              </li>
            ))}
          </ul>
        </>
      }
      photo={PHOTOS.pair}
      storyPhoto={PHOTOS.analyst}
    />
  );
}
