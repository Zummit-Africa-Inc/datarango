"use client";

import { Download, FileDown, FileUp, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { csvRecords, downloadCsv, pickCsvFile } from "../../lib/csv";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export interface ImportOutcome {
  /** Rows that went through. */
  done: number;
  /** Rows that did not, numbered from 1 as the user sees them in their file (after the header). */
  failed: { row: number; reason: string }[];
}

export interface ImportMenuProps {
  /** File name of the template, without the extension. */
  name: string;
  /** Template columns, in order; the file must have every one in `required`. */
  columns: string[];
  /** Columns a row cannot do without (defaults to all of `columns`). */
  required?: string[];
  /** Example rows for the template. */
  sample: string[][];
  /** Acts on the file's rows (keyed by normalized header; read them with `csvField`). */
  onImport: (records: Record<string, string>[]) => Promise<ImportOutcome>;
  /** Most rows one file may hold. */
  maxRows?: number;
  label?: string;
}

/**
 * The Import button a list offers: download a sample CSV to fill in, or upload
 * one. Every row goes through the same server endpoint as the one-at-a-time
 * form, so the server's own checks apply to each.
 */
export const ImportMenu = ({
  name,
  columns,
  required = columns,
  sample,
  onImport,
  maxRows = 500,
  label,
}: ImportMenuProps) => {
  const t = useTranslations("common");
  const [busy, setBusy] = useState(false);

  const upload = async () => {
    const text = await pickCsvFile();
    if (text === null) return;
    const { records, missing } = csvRecords(text, required);
    if (missing.length) {
      toast.error(t("importMissing", { columns: missing.join(", ") }));
      return;
    }
    if (records.length === 0) {
      toast.error(t("importEmpty"));
      return;
    }
    if (records.length > maxRows) {
      toast.error(t("importTooMany", { max: maxRows }));
      return;
    }

    setBusy(true);
    try {
      const { done, failed } = await onImport(records);
      if (failed.length === 0) {
        toast.success(t("importDone", { done, total: records.length }));
      } else {
        const shown = failed
          .slice(0, 5)
          .map((f) => t("importRow", { row: f.row, reason: f.reason }))
          .join("\n");
        toast.warning(t("importPartial", { done, total: records.length }), {
          description: failed.length > 5 ? `${shown}\n…` : shown,
          duration: 15000,
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("importFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={busy}>
          {busy ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
          {label ?? t("import")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => downloadCsv(`${name}-template.csv`, columns, sample)}>
          <FileDown className="size-4" />
          {t("importTemplate")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void upload()}>
          <FileUp className="size-4" />
          {t("importUpload")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * Runs one request per row, a few at a time, and gathers which rows failed and
 * why, for {@link ImportMenu}.
 */
export const importEach = async <T,>(
  items: T[],
  run: (item: T, index: number) => Promise<unknown>,
  reasonOf: (error: unknown) => string = (e) => (e instanceof Error ? e.message : String(e)),
  concurrency = 4,
): Promise<ImportOutcome> => {
  const failed: ImportOutcome["failed"] = [];
  let done = 0;
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      try {
        await run(items[index] as T, index);
        done++;
      } catch (error) {
        failed.push({ row: index + 1, reason: reasonOf(error) });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  failed.sort((a, b) => a.row - b.row);
  return { done, failed };
};
