"use client";

import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";

import { EmptyState } from "./empty-state";

/**
 * Shown in place of a page whose feature flag is off for the signed-in
 * person. Says plainly that the feature isn't available to them yet, rather
 * than a blank page or a "not found".
 */
export const FeatureOff = () => {
  const t = useTranslations("featureOff");
  return <EmptyState icon={Lock} title={t("title")} hint={t("hint")} />;
};
