"use client";

import { Check, CircleAlert, LoaderCircle } from "lucide-react";

import { cn } from "../../lib";
import { normalizeOrgName, type OrgNameStatus } from "../../lib/org-name";

/**
 * The line under an organization name field: checking, free, or why not. A
 * span, not a paragraph, so it can sit inside a field's own hint paragraph.
 */
export const OrgNameHint = ({ name, status }: { name: string; status: OrgNameStatus }) => {
  const normalized = normalizeOrgName(name);
  // Say what will be saved when trimming or collapsing spaces changed it.
  const tidied = normalized.length > 0 && normalized !== name;

  if (status.state === "idle" || status.state === "unchanged") {
    return tidied ? (
      <span className="text-muted-foreground block text-xs">Will be saved as “{normalized}”.</span>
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
        ? "Checking the name…"
        : status.state === "available"
          ? tidied
            ? `Available. Will be saved as “${normalized}”.`
            : "Available."
          : "message" in status
            ? status.message
            : null}
    </span>
  );
};
