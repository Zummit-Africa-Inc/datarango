import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHero } from "@/components/marketing/page-hero";
import { PricingFaq, PricingPlans } from "@/components/marketing/pricing";
import { PHOTOS } from "@/content/marketing";
import { getPriceBook, guessCurrency } from "@/lib/price-book";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.pricing");
  return { title: t("title"), description: t("description") };
};

export default async function PricingPage() {
  const [t, book, currency] = await Promise.all([
    getTranslations("pricing.hero"),
    getPriceBook(),
    guessCurrency(),
  ]);
  return (
    <main>
      <PageHero
        accent="lime"
        eyebrow={t("eyebrow")}
        lede={t("lede")}
        photo={PHOTOS.graduate}
        title={t("title")}
      />
      <PricingPlans book={book} initialCurrency={currency} showBands />
      <PricingFaq />
    </main>
  );
}
