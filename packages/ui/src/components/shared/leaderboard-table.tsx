"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { createColumns, type Column } from "../../config/table-helpers";
import { PagedTable } from "./paged";

export interface LeaderboardTableEntry {
  userId: string;
  displayName?: string | null;
  score: number | string;
}

type Ranked = LeaderboardTableEntry & { rank: number };

/** A competition's leaderboard, ranked in the order given (studio, console, admin). */
export const LeaderboardTable = ({
  entries,
  empty,
}: {
  entries: LeaderboardTableEntry[];
  /** Shown when nobody has a score yet. */
  empty: string;
}) => {
  const t = useTranslations("leaderboardTable");
  const rows = useMemo(() => entries.map((e, i) => ({ ...e, rank: i + 1 })), [entries]);
  const columns = useMemo(
    () =>
      createColumns<Ranked>({
        columns: [
          {
            id: "rank",
            header: t("rank"),
            cell: ({ row }) => (
              <span className="text-muted-foreground tabular-nums">{row.original.rank}</span>
            ),
          },
          {
            id: "participant",
            header: t("participant"),
            cell: ({ row }) => (
              <span className="text-foreground">
                {row.original.displayName || row.original.userId.slice(0, 8)}
              </span>
            ),
          },
          {
            id: "score",
            header: t("score"),
            cell: ({ row }) => <span className="font-mono tabular-nums">{row.original.score}</span>,
          },
        ] satisfies Column<Ranked>[],
      }),
    [t],
  );

  return <PagedTable columns={columns} data={rows} pageSize={20} empty={{ title: empty }} />;
};
