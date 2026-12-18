"use client";

import { useMemo } from "react";

import { DataTable, createColumns, useClientPage, type Column } from "@datarango/ui";

/** One recorded change, as every admin settings page keeps them. */
export interface ChangeEntry {
  id: string;
  at: string;
  /** What changed: a flag key, a rule, a plan. Leave out when the page has one subject. */
  subject?: string;
  summary: string;
  reason: string;
  /** Who made it. Leave out when the page doesn't know (the column is then hidden). */
  by?: string | null;
}

/**
 * The audit trail under a settings page (security, flags, reward rules,
 * pricing), newest first as the API returns it, ten to a page.
 */
export const ChangeHistory = ({
  entries,
  subjectLabel,
}: {
  entries: ChangeEntry[];
  /** Header for the subject column; the column shows only when this is given. */
  subjectLabel?: string;
}) => {
  const paged = useClientPage(entries, 10);
  const showBy = entries.some((e) => e.by !== undefined);
  const columns = useMemo(
    () =>
      createColumns<ChangeEntry>({
        columns: [
          {
            id: "when",
            header: "When",
            cell: ({ row: { original: h } }) => (
              <span className="text-muted-foreground text-xs">
                {new Date(h.at).toLocaleString()}
              </span>
            ),
          },
          ...(subjectLabel
            ? [
                {
                  id: "subject",
                  header: subjectLabel,
                  cell: ({ row: { original: h } }) => (
                    <span className="font-mono text-xs">{h.subject}</span>
                  ),
                } satisfies Column<ChangeEntry>,
              ]
            : []),
          {
            id: "change",
            header: "Change",
            cell: ({ row: { original: h } }) => (
              <span className="block max-w-md text-sm whitespace-normal">{h.summary}</span>
            ),
          },
          {
            id: "reason",
            header: "Reason",
            cell: ({ row: { original: h } }) => (
              <span className="block min-w-64 text-sm whitespace-normal">{h.reason}</span>
            ),
          },
          ...(showBy
            ? [
                {
                  id: "by",
                  header: "By",
                  cell: ({ row: { original: h } }) => (
                    <span className="text-muted-foreground text-xs">{h.by ?? "—"}</span>
                  ),
                } satisfies Column<ChangeEntry>,
              ]
            : []),
        ] satisfies Column<ChangeEntry>[],
      }),
    [subjectLabel, showBy],
  );
  return <DataTable columns={columns} data={paged.rows} {...paged.table} />;
};
