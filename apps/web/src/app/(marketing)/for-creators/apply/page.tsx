import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CreatorApplication } from "@/components/marketing/creator-application";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("forCreators.application");
  return { title: t("title"), description: t("lede") };
};

export default function CreatorApplicationPage() {
  return (
    <main>
      <CreatorApplication />
    </main>
  );
}
