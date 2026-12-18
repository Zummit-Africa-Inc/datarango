"use client";

import { useTranslations } from "next-intl";
import { Plus, Trophy } from "lucide-react";
import Link from "next/link";

import {
  Badge,
  Button,
  PageLayout,
  PrizeShort,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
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
  const { data, isLoading } = useMyCompetitions({ pageSize: 100 });
  const mine = (data?.competitions ?? []).filter((c) => !c.orgId);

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
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <Trophy className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-heading text-ink mt-3 text-lg">{t("empty")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">{t("emptyHint")}</p>
        </div>
      ) : (
        <div className="border-hairline overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("competition")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("ends")}</TableHead>
                <TableHead>{t("prize")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mine.map((c) => (
                <Row
                  key={c.id}
                  c={c}
                  status={tl(`statuses.${c.status}`)}
                  ends={c.endsAt ? formatDate(c.endsAt) : "—"}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </PageLayout>
  );
}

const Row = ({ c, status, ends }: { c: Competition; status: string; ends: string }) => {
  const t = useTranslations("studio.competitions");
  return (
    <TableRow>
      <TableCell>
        <Link href={`/competitions/${c.id}`} className="text-ink font-medium hover:underline">
          {c.title}
        </Link>
        <span className="text-muted-foreground font-code block text-xs">{c.slug}</span>
      </TableCell>
      <TableCell>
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
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">{ends}</TableCell>
      <TableCell className="text-sm">
        <PrizeShort prize={c.prize} />
      </TableCell>
    </TableRow>
  );
};
