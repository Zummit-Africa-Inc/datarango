import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/marketing/legal";
import { COOKIE_POLICY } from "@/content/legal/cookies";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("cookiePolicy");
  return { title: t("title"), description: t("description") };
};

export default function CookiePolicyPage() {
  const t = useTranslations("cookiePolicy");
  return <LegalDocument title={t("title")} doc={COOKIE_POLICY} />;
}
