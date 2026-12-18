import type { Metadata } from "next";
import { useMessages, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LegalDocument, legalSections } from "@/components/marketing/legal";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("privacy");
  return { title: t("title"), description: t("description") };
};

export default function PrivacyPolicyPage() {
  const t = useTranslations("privacy");
  return (
    <LegalDocument
      title={t("title")}
      updated={new Date("2026-07-18")}
      intro={t("intro")}
      sections={legalSections(useMessages().privacy.sections)}
    />
  );
}
