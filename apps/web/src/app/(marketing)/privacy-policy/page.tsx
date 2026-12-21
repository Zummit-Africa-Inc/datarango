import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/marketing/legal";
import { PRIVACY_POLICY } from "@/content/legal/privacy";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("privacy");
  return { title: t("title"), description: t("description") };
};

export default function PrivacyPolicyPage() {
  const t = useTranslations("privacy");
  return <LegalDocument title={t("title")} doc={PRIVACY_POLICY} />;
}
