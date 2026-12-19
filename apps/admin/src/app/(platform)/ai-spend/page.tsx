"use client";

import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  DataTable,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  createColumns,
} from "@datarango/ui";

import { Notice } from "@/components/people-ui";
import { usePlatformAiSpend, type SpendRow } from "@/hooks/org-ai";

const RANGES = [7, 30, 90] as const;

/**
 * AI the platform pays for that no organization is billed for: embeddings for
 * indexing courses and for search queries. Tokens are estimated from text length.
 */
export default function AiSpendPage() {
  const canView = useStaffPermission("ai:organizations:view");
  return (
    <PageLayout
      title="Platform AI Spend"
      subtitle="Embeddings for course indexing and search, which no organization is billed for."
    >
      {canView ? (
        <Spend />
      ) : (
        <Notice
          title="You can't see platform AI spend"
          body="This needs the ai:organizations:view permission."
        />
      )}
    </PageLayout>
  );
}

const Spend = () => {
  const [days, setDays] = useState<number>(30);
  const { data, isLoading } = usePlatformAiSpend(days, true);
  const rows = data?.rows ?? [];
  const total = rows.reduce((sum, r) => sum + r.tokens, 0);

  const columns = useMemo(
    () =>
      createColumns<SpendRow>({
        columns: [
          { id: "day", header: "Day", cell: ({ row }) => row.original.day },
          {
            id: "purpose",
            header: "Use",
            cell: ({ row }) => (row.original.purpose === "index" ? "Indexing" : "Search"),
          },
          {
            id: "model",
            header: "Model",
            cell: ({ row }) => <span className="font-mono text-xs">{row.original.model}</span>,
          },
          {
            id: "inputs",
            header: "Texts",
            cell: ({ row }) => row.original.inputs.toLocaleString("en-US"),
          },
          {
            id: "tokens",
            header: "Tokens (est.)",
            cell: ({ row }) => row.original.tokens.toLocaleString("en-US"),
          },
        ],
      }),
    [],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-foreground text-sm">
          <span className="font-display text-2xl font-semibold tabular-nums">
            {total.toLocaleString("en-US")}
          </span>{" "}
          tokens in the last {days} days
        </p>
        <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="w-36" aria-label="Period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGES.map((d) => (
              <SelectItem key={d} value={String(d)}>
                Last {d} days
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {isLoading ? (
        <Skeleton skeleton="table" />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          total={rows.length}
          pageSize={Math.max(rows.length, 1)}
          page={1}
          onPageChange={() => undefined}
          showPageSizeChange={false}
        />
      )}
    </div>
  );
};
