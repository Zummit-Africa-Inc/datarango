"use client";

import { useTranslations } from "next-intl";
import { Plus, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import {
  Badge,
  Button,
  DataTable,
  PageLayout,
  PrizeShort,
  Skeleton,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "@datarango/course-builder/components/export-button";
import { useFormatDate } from "@/components/console-ui";
import { awaitingPrizeApproval, useMyCompetitions, type Competition } from "@/hooks/arena";

const STATUS_TONE = { draft: "neutral", open: "success", closed: "neutral" } as const;

/**
 * The creator's own competitions. Ones they run for an organization live in
 * the console, so they're left out here.
 */
export default function StudioCompetitionsPage() {
  const t = useTranslations("studio.competitions");
  const tl = useTranslations("console.competitions");
  const formatDate = useFormatDate();
  const router = useRouter();
  const { data, isLoading } = useMyCompetitions({ pageSize: 100 });
  const mine = useMemo(() => (data?.competitions ?? []).filter((c) => !c.orgId), [data]);
  const paged = useClientPage(mine);

  const columns = useMemo(
    () =>
      createColumns<Competition>({
        columns: [
          {
            id: "competition",
            header: t("competition"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-foreground truncate font-medium">{row.original.title}</p>
                <span className="text-muted-foreground block font-mono text-xs">
                  {row.original.slug}
                </span>
              </div>
            ),
          },
          {
            id: "status",
            header: t("status"),
            cell: ({ row }) => (
              <StatusBadges c={row.original} status={tl(`statuses.${row.original.status}`)} />
            ),
          },
          {
            id: "ends",
            header: t("ends"),
            cell: ({ row }) => (
              <span className="text-muted-foreground whitespace-nowrap">
                {row.original.endsAt ? formatDate(row.original.endsAt) : "—"}
              </span>
            ),
          },
          {
            id: "prize",
            header: t("prize"),
            cell: ({ row }) => (
              <span className="text-sm">
                <PrizeShort prize={row.original.prize} />
              </span>
            ),
          },
        ] satisfies Column<Competition>[],
        onRowClick: (row) => router.push(`/competitions/${row.original.id}`),
      }),
    [t, tl, formatDate, router],
  );

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        <ExportButton
          key="export"
          path="/arena/competitions"
          name="competitions"
          disabled={!data?.total}
        />,
        <Button key="new" asChild>
          <Link href="/competitions/new">
            <Plus className="size-4" />
            {t("new")}
          </Link>
        </Button>,
      ]}
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={5} />
      ) : mine.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <Trophy className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">{t("empty")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">{t("emptyHint")}</p>
        </div>
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
      )}
    </PageLayout>
  );
}

const StatusBadges = ({ c, status }: { c: Competition; status: string }) => {
  const t = useTranslations("studio.competitions");
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge appearance="soft" tone={STATUS_TONE[c.status]}>
        {status}
      </Badge>
      {c.status === "draft" && awaitingPrizeApproval(c) && (
        <Badge appearance="outline" tone="warning">
          {c.prizeApproval?.status === "rejected" ? t("prizeRejected") : t("prizePending")}
        </Badge>
      )}
      {c.status === "draft" && !c.hasSolution && (
        <Badge appearance="outline" tone="neutral">
          {t("needsKey")}
        </Badge>
      )}
    </div>
  );
};
