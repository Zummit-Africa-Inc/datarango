"use client";

import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "../../lib";
import {
  ORG_NAME_MAX,
  ORG_NAME_MIN,
  normalizeOrgName,
  type OrgNameStatus,
} from "../../lib/org-name";

/**
 * The line under an organization name field: checking, free, or why not. A
 * span, not a paragraph, so it can sit inside a field's own hint paragraph.
 */
export const OrgNameHint = ({ name, status }: { name: string; status: OrgNameStatus }) => {
  const t = useTranslations("orgName");
  const normalized = normalizeOrgName(name);
  // Say what will be saved when trimming or collapsing spaces changed it.
  const tidied = normalized.length > 0 && normalized !== name;

  if (status.state === "idle" || status.state === "unchanged") {
    return tidied ? (
      <span className="text-muted-foreground block text-xs">
        {t("savedAs", { name: normalized })}
      </span>
    ) : null;
  }

  const tone =
    status.state === "available"
      ? "text-success"
      : status.state === "checking"
        ? "text-muted-foreground"
        : "text-danger";

  return (
    <span
      className={cn("flex items-center gap-1.5 text-xs", tone)}
      role="status"
      aria-live="polite"
    >
      {status.state === "checking" ? (
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
      ) : status.state === "available" ? (
        <Check className="size-3.5" aria-hidden />
      ) : (
        <CircleAlert className="size-3.5" aria-hidden />
      )}
      {status.state === "checking"
        ? t("checking")
        : status.state === "available"
          ? tidied
            ? `${t("available")} ${t("savedAs", { name: normalized })}`
            : t("available")
          : status.state === "invalid"
            ? t("length", { min: ORG_NAME_MIN, max: ORG_NAME_MAX })
            : status.state === "taken"
              ? t("taken")
              : null}
    </span>
  );
};
