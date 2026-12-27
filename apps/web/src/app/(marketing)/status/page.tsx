import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import type { Metadata } from "next";

import { StatusView } from "@/components/marketing/status";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("status");
  return { title: t("title"), description: t("description") };
};

export default function StatusPage() {
  const t = useTranslations("status");
  return <StatusView title={t("title")} />;
}
