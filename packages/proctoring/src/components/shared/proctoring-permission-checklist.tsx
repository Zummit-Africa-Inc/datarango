"use client";

import { CheckCircle2, CircleAlert, CircleDashed } from "lucide-react";
import { useTranslations } from "next-intl";

import type { PermissionStatus } from "../../types";
import { Badge, cn } from "@datarango/ui";

export interface ProctoringPermissionChecklistItem {
  id: string;
  label: string;
  required: boolean;
  status: PermissionStatus;
}

export interface ProctoringPermissionChecklistProps {
  items: ProctoringPermissionChecklistItem[];
}

export function ProctoringPermissionChecklist({ items }: ProctoringPermissionChecklistProps) {
  const t = useTranslations("proctoring");

  return (
    <ul className="divide-y rounded-lg border">
      {items.map((item) => {
        const ready = !item.required || item.status === "granted";
        const Icon = ready
          ? CheckCircle2
          : item.status === "denied" || item.status === "unavailable"
            ? CircleAlert
            : CircleDashed;

        return (
          <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Icon
                aria-hidden="true"
                className={cn(
                  "size-5 shrink-0",
                  ready ? "text-success" : "text-warning",
                  (item.status === "denied" || item.status === "unavailable") &&
                    item.required &&
                    "text-danger",
                )}
              />
              <span className="truncate font-medium">{item.label}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!item.required && (
                <Badge tone="neutral" size="sm">
                  {t("optional")}
                </Badge>
              )}
              <span
                className={cn(
                  "text-muted-foreground text-xs",
                  item.required && item.status !== "granted" && "text-danger",
                )}
              >
                {t(`permissionStatus.${item.status}`)}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
