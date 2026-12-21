import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/marketing/legal";
import { REFUND_POLICY } from "@/content/legal/refunds";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("refundPolicy");
  return { title: t("title"), description: t("description") };
};

export default function RefundPolicyPage() {
  const t = useTranslations("refundPolicy");
  return <LegalDocument title={t("title")} doc={REFUND_POLICY} />;
}
