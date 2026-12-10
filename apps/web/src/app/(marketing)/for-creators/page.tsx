import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import {
  CreatorsCta,
  CreatorsEarnings,
  CreatorsFeatures,
  CreatorsHero,
  CreatorsSteps,
} from "@/components/marketing/for-creators";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.forCreators");
  return { title: t("title"), description: t("description") };
};

export default function ForCreatorsPage() {
  return (
    <main>
      <CreatorsHero />
      <CreatorsFeatures />
      <CreatorsSteps />
      <CreatorsEarnings />
      <CreatorsCta />
    </main>
  );
}
