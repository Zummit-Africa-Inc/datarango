import { useTranslations } from "next-intl";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHero } from "@/components/marketing/page-hero";
import { PricingFaq, PricingPlans } from "@/components/marketing/pricing";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.pricing");
  return { title: t("title"), description: t("description") };
};

export default function PricingPage() {
  const t = useTranslations("pricing.hero");
  return (
    <main>
      <PageHero
        accent="lime"
        eyebrow={t("eyebrow")}
        lede={t("lede")}
        photo={PHOTOS.graduate}
        title={t("title")}
      />
      <PricingPlans />
      <PricingFaq />
    </main>
  );
}
