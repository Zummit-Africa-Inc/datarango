"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { cn } from "../../lib";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/** What's being paged, as a key into `pagination.nouns` (pluralized per language). */
export type PaginationNoun =
  | "broadcast"
  | "competition"
  | "course"
  | "creator"
  | "dataset"
  | "organization"
  | "quiz"
  | "rule"
  | "subscription"
  | "user";

interface Props {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Shows a rows-per-page select when given. */
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
  /** What's counted, e.g. "course" → "1–20 of 134 courses". */
  noun?: PaginationNoun;
  /** Options for the size select. The current size is always included. */
  pageSizes?: number[];
  showPageSizeChange?: boolean;
}

const PAGE_SIZES = [10, 20, 30, 50];

/** "1–20 of 134" with previous / next (§8). Renders nothing when everything fits on one page and there's no size select. */
export const Pagination = ({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  noun,
  pageSizes = PAGE_SIZES,
  className,
}: Props) => {
  const t = useTranslations("pagination");
  const format = useFormatter();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1 && !onPageSizeChange) return null;

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const label = noun ? ` ${t(`nouns.${noun}`, { count: total })}` : "";

  return (
    <nav
      aria-label={t("label")}
      className={cn("flex flex-wrap items-center justify-between gap-3", className)}
    >
      <p className="text-foreground-muted text-sm tabular-nums">
        {t("range", {
          from: format.number(from),
          to: format.number(to),
          total: format.number(total),
        })}
        {label}
      </p>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger size="sm" aria-label={t("rowsPerPage")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {[...new Set([...pageSizes, pageSize])]
                .sort((a, b) => a - b)
                .map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {t("perPage", { size })}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        )}
        <span className="text-foreground-muted px-1 text-sm tabular-nums">
          {t("page", { page, totalPages })}
        </span>
        <Button
          aria-label={t("previous")}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          size="icon-sm"
          variant="outline"
        >
          <ChevronLeft className="size-4 rtl:rotate-180" />
        </Button>
        <Button
          aria-label={t("next")}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          size="icon-sm"
          variant="outline"
        >
          <ChevronRight className="size-4 rtl:rotate-180" />
        </Button>
      </div>
    </nav>
  );
};
