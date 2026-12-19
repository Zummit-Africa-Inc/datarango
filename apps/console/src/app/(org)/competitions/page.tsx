"use client";

import { useTranslations } from "next-intl";
import { Lock, MoreHorizontal, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  ListToolbar,
  PageLayout,
  Skeleton,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { Notice, Permission, matches, useFormatDate } from "@/components/console-ui";
import {
  awaitingPrizeApproval,
  HIGHER_IS_BETTER,
  useCloseCompetition,
  useMyCompetitions,
  useOpenCompetition,
  useOrgDiscoverable,
  type Competition,
} from "@/hooks/arena";

type Row = Competition & { yours: boolean };

/**
 * The org's competitions as one table: the ones you run (which you can open
 * and close) and the others this org can see. Private means the database only
 * shows it to this org's members.
 */
export default function CompetitionsPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.competitions");
  const tc = useTranslations("console.common");
  const canManage = usePermission("org.competitions.manage");

  const { data: mine, isLoading } = useMyCompetitions();
  const { data: visible } = useOrgDiscoverable();
  const router = useRouter();
  const tm = useTranslations("competitions.metric");
  const formatDate = useFormatDate();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string[]>([]);
  const [scope, setScope] = useState<string[]>([]);
  const [closing, setClosing] = useState<Competition | null>(null);

  const rows: Row[] = useMemo(() => {
    const own = (mine?.competitions ?? []).map((c) => ({ ...c, yours: true }));
    const ids = new Set(own.map((c) => c.id));
    const others = (visible?.competitions ?? [])
      .filter((c) => !ids.has(c.id))
      .map((c) => ({ ...c, yours: false }));
    return [...own, ...others];
  }, [mine, visible]);

  const shown = useMemo(
    () =>
      rows.filter(
        (c) =>
          matches(search, c.title, c.summary) &&
          (status.length === 0 || status.includes(c.status)) &&
          (scope.length === 0 ||
            scope.includes(c.orgId && !c.isPublic ? "private" : "public") ||
            (scope.includes("yours") && c.yours)),
      ),
    [rows, search, status, scope],
  );
  const paged = useClientPage(shown);
  const columns = useMemo(
    () =>
      createColumns<Row>({
        columns: [
          {
            id: "competition",
            header: t("competition"),
            cell: ({ row: { original: c } }) => (
              <div className="min-w-64">
                <p className="text-foreground font-medium">{c.title}</p>
                {c.summary && (
                  <p className="text-muted-foreground mt-0.5 line-clamp-1 max-w-md text-xs">
                    {c.summary}
                  </p>
                )}
              </div>
            ),
          },
          {
            id: "status",
            header: t("status"),
            cell: ({ row }) => <StatusBadge status={row.original.status} />,
          },
          {
            id: "scoring",
            header: t("scoring"),
            cell: ({ row: { original: c } }) => (
              <span className="text-xs whitespace-nowrap">
                <span className="text-foreground">{tm(c.metric)}</span>
                <span className="text-muted-foreground block">
                  {HIGHER_IS_BETTER[c.metric] ? t("higher") : t("lower")}
                </span>
              </span>
            ),
          },
          {
            id: "ends",
            header: t("ends"),
            cell: ({ row: { original: c } }) => (
              <span className="text-muted-foreground whitespace-nowrap">
                {c.endsAt ? formatDate(c.endsAt) : t("notSet")}
              </span>
            ),
          },
          {
            id: "visibility",
            header: t("visibility"),
            cell: ({ row: { original: c } }) => (
              <span className="text-xs whitespace-nowrap">
                <span className="text-foreground flex items-center gap-1.5">
                  {c.orgId && !c.isPublic ? (
                    <Lock className="size-3.5" />
                  ) : (
                    <Trophy className="size-3.5" />
                  )}
                  {c.orgId && !c.isPublic ? t("private") : t("public")}
                </span>
                <span className="text-muted-foreground">
                  {c.yours ? t("runByYou") : t("runByOther")}
                </span>
              </span>
            ),
          },
          {
            id: "actions",
            header: () => <span className="sr-only">{t("actions")}</span>,
            enableSorting: false,
            cell: ({ row: { original: c } }) => (
              <CompetitionActions competition={c} onClose={() => setClosing(c)} />
            ),
          },
        ] satisfies Column<Row>[],
        onRowClick: (row) => router.push(`/competitions/${row.original.id}`),
      }),
    [t, tm, formatDate, router],
  );

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={
        canManage
          ? [
              <ExportButton
                key="export"
                path="/arena/competitions"
                params={{ q: search || undefined }}
                name="competitions"
              />,
              <Button key="new" asChild>
                <Link href="/competitions/new">{t("new")}</Link>
              </Button>,
            ]
          : []
      }
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          {t.rich("readOnly", { p: () => <Permission name="org.competitions.manage" /> })}
        </p>
      )}

      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "status",
            label: t("status"),
            options: [
              { value: "draft", label: t("statuses.draft") },
              { value: "open", label: t("statuses.open") },
              { value: "closed", label: t("statuses.closed") },
            ],
            value: status,
            multiple: true,
            onChange: setStatus,
          },
          {
            key: "scope",
            label: t("visibility"),
            options: [
              { value: "private", label: t("privateToOrg") },
              { value: "public", label: t("public") },
              { value: "yours", label: t("runByYou") },
            ],
            value: scope,
            multiple: true,
            onChange: setScope,
          },
        ]}
        onClearAll={() => {
          setSearch("");
          setStatus([]);
          setScope([]);
        }}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : shown.length === 0 ? (
        <Notice
          icon={<Trophy className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={rows.length === 0 ? t("none") : t("noMatch")}
          body={rows.length === 0 ? t("noneHint") : t("noMatchHint")}
          action={
            rows.length === 0 && canManage ? (
              <Button asChild>
                <Link href="/competitions/new">{t("new")}</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
      )}

      {closing && <CloseDialog competition={closing} onDone={() => setClosing(null)} />}
    </PageLayout>
  );
}

const StatusBadge = ({ status }: { status: Competition["status"] }) => {
  const t = useTranslations("console.competitions.statuses");
  return status === "open" ? (
    <Badge appearance="soft" tone="success">
      {t("open")}
    </Badge>
  ) : status === "closed" ? (
    <Badge appearance="outline" tone="neutral">
      {t("closed")}
    </Badge>
  ) : (
    <Badge appearance="soft" tone="neutral">
      {t("draft")}
    </Badge>
  );
};

/** Opening and closing, for competitions you run. Items say why they can't be used yet. */
const CompetitionActions = ({
  competition: c,
  onClose,
}: {
  competition: Row;
  onClose: () => void;
}) => {
  const t = useTranslations("console.competitions");
  const tk = useTranslations("console.answerKey");
  const open = useOpenCompetition(c.id);
  const endsInFuture = !!c.endsAt && new Date(c.endsAt) > new Date();
  const canOpen =
    c.status === "draft" && endsInFuture && !!c.hasSolution && !awaitingPrizeApproval(c);

  if (!c.yours || c.status === "closed") return null;
  return (
    <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label={t("actionsFor", { title: c.title })}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {c.status === "draft" && (
            <DropdownMenuItem disabled={!canOpen || open.isPending} onSelect={() => open.mutate()}>
              {canOpen
                ? t("openEntries")
                : !c.hasSolution
                  ? tk("needed")
                  : awaitingPrizeApproval(c)
                    ? t("openNeedsApproval")
                    : t("openNeedsDate")}
            </DropdownMenuItem>
          )}
          {c.status === "open" && (
            <DropdownMenuItem variant="destructive" onSelect={onClose}>
              {t("close")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

/** Closing is final: there's no reopen, and the leaderboard becomes the record. */
const CloseDialog = ({ competition, onDone }: { competition: Competition; onDone: () => void }) => {
  const t = useTranslations("console.competitions.closeDialog");
  const close = useCloseCompetition(competition.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { title: competition.title })}</DialogTitle>
          <DialogDescription>{t("body")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            {t("keep")}
          </Button>
          <Button
            variant="destructive"
            disabled={close.isPending}
            onClick={() => close.mutate(undefined, { onSuccess: onDone })}
          >
            {close.isPending ? t("closing") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
