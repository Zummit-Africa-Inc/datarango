"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ArrowDownLeft, ArrowUpRight, Coins, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";

import { useFormatMoney } from "../../hooks/use-format-money";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Skeleton } from "./skeleton";
import { DataTable } from "./data-table";
import { createColumns, type Column } from "../../config/table-helpers";

/** A fixed token pack (PRICING.md §5.5). */
export interface TokenPack {
  code: string;
  currency: string;
  tokens: number;
  amountMinor: number;
  /** Saving against the base rate in basis points (500 = 5%). */
  discountBps: number;
}

export type TransactionKind =
  | "reward"
  | "redemptionReserve"
  | "redemptionCommit"
  | "redemptionRelease"
  | "adjustment"
  | "purchase"
  | "prizeHold"
  | "prizePayout"
  | "prizeRefund"
  | "clawback"
  | "orgGift"
  | "purchaseRefund";

/** One line of a wallet statement, a person's or an organization's. */
export interface StatementLine {
  id: string;
  transactionId: string;
  kind: TransactionKind;
  amount: number;
  balanceAfter: number;
  reference: string;
  memo: string;
  createdAt: string;
}

const packKey = (p: TokenPack) => `${p.currency}:${p.code}`;

/**
 * Pick a pack, pay on Paystack. The app supplies the packs and what buying
 * means (for the signed-in person, or for their organization); this returns
 * the checkout URL and the dialog sends the browser there.
 */
export const BuyTokensDialog = ({
  packs,
  isLoading,
  onBuy,
  description,
  variant = "default",
  legalBaseUrl = "",
}: {
  packs: TokenPack[];
  isLoading: boolean;
  onBuy: (pack: TokenPack) => Promise<string | null>;
  /** Overrides the default copy, e.g. to say the tokens go to the organization. */
  description?: string;
  variant?: "default" | "outline";
  /** The public site, where the terms and refund policy live; leave out in the web app (same origin). */
  legalBaseUrl?: string;
}) => {
  const t = useTranslations("buyTokens");
  const format = useFormatter();
  const formatCash = useFormatMoney();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "starting" | "redirecting">("idle");
  const pack = packs.find((p) => packKey(p) === chosen) ?? null;

  const start = async () => {
    if (!pack) return;
    setState("starting");
    try {
      const url = await onBuy(pack);
      if (url) {
        setState("redirecting");
        window.location.assign(url);
        return;
      }
    } catch {
      // The app's mutation reports its own failure.
    }
    setState("idle");
  };

  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Coins className="size-4" />
        {t("title")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{description ?? t("description")}</DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <Skeleton skeleton="table" rows={3} columns={2} />
          ) : packs.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">{t("none")}</p>
          ) : (
            <div role="radiogroup" aria-label={t("packs")} className="grid gap-2 sm:grid-cols-2">
              {packs.map((p) => {
                const active = packKey(p) === chosen;
                return (
                  <button
                    key={packKey(p)}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setChosen(packKey(p))}
                    className={cn(
                      "border-border hover:bg-muted/50 flex items-start justify-between gap-3 rounded-xs border p-3 text-start transition-colors",
                      active && "border-primary bg-primary-soft",
                    )}
                  >
                    <span>
                      <span className="text-foreground block font-medium tabular-nums">
                        {t("tokens", { count: p.tokens })}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {t("perToken", {
                          price: formatCash(Math.round(p.amountMinor / p.tokens), p.currency),
                        })}
                      </span>
                    </span>
                    <span className="text-end">
                      <span className="text-foreground block font-medium tabular-nums">
                        {formatCash(p.amountMinor, p.currency)}
                      </span>
                      {p.discountBps > 0 && (
                        <span className="text-success block text-xs">
                          {t("save", {
                            percent: format.number(p.discountBps / 10000, { style: "percent" }),
                          })}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="text-foreground-muted text-xs">
            {t.rich("consent", {
              terms: (chunks) => (
                <a
                  className="text-foreground underline underline-offset-4"
                  href={`${legalBaseUrl}/terms-of-use`}
                >
                  {chunks}
                </a>
              ),
              refunds: (chunks) => (
                <a
                  className="text-foreground underline underline-offset-4"
                  href={`${legalBaseUrl}/refund-policy`}
                >
                  {chunks}
                </a>
              ),
            })}
          </p>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("cancel")}</Button>
            </DialogClose>
            <Button disabled={!pack || state !== "idle"} onClick={() => void start()}>
              {state === "redirecting"
                ? t("redirecting")
                : state === "starting"
                  ? t("starting")
                  : pack
                    ? t("pay", { price: formatCash(pack.amountMinor, pack.currency) })
                    : t("choose")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

/**
 * One statement line. The sign comes from the ledger rather than from the kind
 * — a release is a positive amount on a redemption, and inferring the direction
 * from the label would render a refund as a charge.
 */
export const StatementRow = ({ entry }: { entry: StatementLine }) => {
  const t = useTranslations("wallet");
  const format = useFormatter();
  const incoming = entry.amount > 0;
  const Icon =
    entry.kind === "redemptionRelease" || entry.kind === "prizeRefund"
      ? Undo2
      : incoming
        ? ArrowDownLeft
        : ArrowUpRight;

  return (
    <li className="border-border flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0">
      <Icon
        className={`size-4 shrink-0 ${incoming ? "text-success" : "text-muted-foreground"}`}
        strokeWidth={1.5}
      />
      <div className="min-w-0 flex-1">
        <p className="text-foreground truncate font-medium">
          {entry.memo || t(`kind.${entry.kind}`)}
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs">
          {t(`kind.${entry.kind}`)} ·{" "}
          {format.dateTime(new Date(entry.createdAt), {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </p>
      </div>
      <span
        className={`mono-data shrink-0 font-medium ${incoming ? "text-success" : "text-foreground"}`}
      >
        {format.number(entry.amount, { signDisplay: "exceptZero" })}
      </span>
      <span className="mono-data text-muted-foreground w-20 shrink-0 text-end text-xs">
        {format.number(entry.balanceAfter)}
      </span>
    </li>
  );
};

/**
 * A titled statement. `table` (studio, console) renders it as a DataTable;
 * the default list is the learner app's.
 */
export const WalletStatement = ({
  title,
  entries,
  table = false,
}: {
  title: string;
  entries: StatementLine[];
  table?: boolean;
}) =>
  table ? (
    <StatementTable title={title} entries={entries} />
  ) : (
    <div className="border-border bg-card rounded-xs border">
      <h2 className="border-border text-foreground border-b px-4 py-3 text-sm font-medium">
        {title}
      </h2>
      <ul>
        {entries.map((entry) => (
          <StatementRow entry={entry} key={entry.id} />
        ))}
      </ul>
    </div>
  );

const StatementTable = ({ title, entries }: { title: string; entries: StatementLine[] }) => {
  const t = useTranslations("wallet");
  const format = useFormatter();
  const columns = useMemo(
    () =>
      createColumns<StatementLine>({
        columns: [
          {
            id: "entry",
            header: t("columns.entry"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-foreground truncate font-medium">
                  {row.original.memo || t(`kind.${row.original.kind}`)}
                </p>
                <p className="text-muted-foreground text-xs">{t(`kind.${row.original.kind}`)}</p>
              </div>
            ),
          },
          {
            id: "date",
            header: t("columns.date"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {format.dateTime(new Date(row.original.createdAt), {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </span>
            ),
          },
          {
            id: "amount",
            header: t("columns.amount"),
            cell: ({ row }) => (
              <span
                className={cn(
                  "mono-data font-medium",
                  row.original.amount > 0 ? "text-success" : "text-foreground",
                )}
              >
                {format.number(row.original.amount, { signDisplay: "exceptZero" })}
              </span>
            ),
          },
          {
            id: "balance",
            header: t("columns.balance"),
            cell: ({ row }) => (
              <span className="mono-data text-muted-foreground text-xs">
                {format.number(row.original.balanceAfter)}
              </span>
            ),
          },
        ] satisfies Column<StatementLine>[],
      }),
    [t, format],
  );

  return (
    <section className="space-y-2">
      <h2 className="text-foreground text-sm font-medium">{title}</h2>
      <DataTable
        columns={columns}
        data={entries}
        total={entries.length}
        pageSize={Math.max(entries.length, 1)}
        onPageChange={() => undefined}
        showPageSizeChange={false}
      />
    </section>
  );
};
