"use client";

import { useTranslations } from "next-intl";
import { Lock, MoreHorizontal, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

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

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
      </PageLayout>
    );
  }

  const shown = rows.filter(
    (c) =>
      matches(search, c.title, c.summary) &&
      (status.length === 0 || status.includes(c.status)) &&
      (scope.length === 0 ||
        scope.includes(c.orgId && !c.isPublic ? "private" : "public") ||
        (scope.includes("yours") && c.yours)),
  );

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={
        canManage
          ? [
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
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">{t("competition")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("scoring")}</TableHead>
                <TableHead>{t("ends")}</TableHead>
                <TableHead>{t("visibility")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((c) => (
                <CompetitionRow key={c.id} competition={c} onClose={() => setClosing(c)} />
              ))}
            </TableBody>
          </Table>
        </div>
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

const CompetitionRow = ({ competition: c, onClose }: { competition: Row; onClose: () => void }) => {
  const t = useTranslations("console.competitions");
  const tm = useTranslations("competitions.metric");
  const formatDate = useFormatDate();
  const open = useOpenCompetition(c.id);
  const endsInFuture = !!c.endsAt && new Date(c.endsAt) > new Date();
  const tk = useTranslations("console.answerKey");
  const canOpen =
    c.status === "draft" && endsInFuture && !!c.hasSolution && !awaitingPrizeApproval(c);

  return (
    <TableRow>
      <TableCell>
        <Link href={`/competitions/${c.id}`} className="text-ink font-medium hover:underline">
          {c.title}
        </Link>
        {c.summary && (
          <p className="text-muted-foreground mt-0.5 line-clamp-1 max-w-md text-xs">{c.summary}</p>
        )}
      </TableCell>
      <TableCell>
        <StatusBadge status={c.status} />
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        <span className="text-ink">{tm(c.metric)}</span>
        <span className="text-muted-foreground block">
          {HIGHER_IS_BETTER[c.metric] ? t("higher") : t("lower")}
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">
        {c.endsAt ? formatDate(c.endsAt) : t("notSet")}
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        <span className="text-ink flex items-center gap-1.5">
          {c.orgId && !c.isPublic ? <Lock className="size-3.5" /> : <Trophy className="size-3.5" />}
          {c.orgId && !c.isPublic ? t("private") : t("public")}
        </span>
        <span className="text-muted-foreground">{c.yours ? t("runByYou") : t("runByOther")}</span>
      </TableCell>
      <TableCell className="text-end">
        {c.yours && c.status !== "closed" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("actionsFor", { title: c.title })}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {c.status === "draft" && (
                <DropdownMenuItem
                  disabled={!canOpen || open.isPending}
                  onSelect={() => open.mutate()}
                >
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
        )}
      </TableCell>
    </TableRow>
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
