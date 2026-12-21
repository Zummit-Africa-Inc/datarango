import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/marketing/legal";
import { ACCESSIBILITY_STATEMENT } from "@/content/legal/accessibility";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("accessibility");
  return { title: t("title"), description: t("description") };
};

export default function AccessibilityPage() {
  const t = useTranslations("accessibility");
  return <LegalDocument title={t("title")} doc={ACCESSIBILITY_STATEMENT} />;
}
