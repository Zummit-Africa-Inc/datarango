import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/marketing/legal";
import { TERMS_OF_USE } from "@/content/legal/terms";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("terms");
  return { title: t("title"), description: t("description") };
};

export default function TermsOfUsePage() {
  const t = useTranslations("terms");
  return <LegalDocument title={t("title")} doc={TERMS_OF_USE} />;
}
