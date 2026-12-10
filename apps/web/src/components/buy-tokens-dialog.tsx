"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Coins } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
  cn,
  useFormatMoney,
} from "@datarango/ui";

import { useBuyTokens, useTokenPacks, type TokenPack } from "@/hooks/economy";

/**
 * Pick a pack, pay on Paystack. Fixed packs only (PRICING.md §6.5): bigger
 * packs cost less per token, and buying more than the largest means buying
 * it twice. The tokens land when the payment is confirmed, not before.
 */
export const BuyTokensDialog = ({ variant = "default" }: { variant?: "default" | "outline" }) => {
  const t = useTranslations("buyTokens");
  const format = useFormatter();
  const formatCash = useFormatMoney();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const { data, isLoading } = useTokenPacks();
  const buy = useBuyTokens();

  const packs = data?.packs ?? [];
  const pack = packs.find((p) => key(p) === chosen) ?? null;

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
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <Skeleton skeleton="table" rows={3} columns={2} />
          ) : packs.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">{t("none")}</p>
          ) : (
            <div role="radiogroup" aria-label={t("packs")} className="grid gap-2 sm:grid-cols-2">
              {packs.map((p) => {
                const active = key(p) === chosen;
                return (
                  <button
                    key={key(p)}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setChosen(key(p))}
                    className={cn(
                      "border-hairline hover:bg-muted/50 flex items-start justify-between gap-3 rounded-xs border p-3 text-start transition-colors",
                      active && "border-primary bg-primary-soft",
                    )}
                  >
                    <span>
                      <span className="text-ink block font-medium tabular-nums">
                        {t("tokens", { count: p.tokens })}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {t("perToken", {
                          price: formatCash(Math.round(p.amountMinor / p.tokens), p.currency),
                        })}
                      </span>
                    </span>
                    <span className="text-end">
                      <span className="text-ink block font-medium tabular-nums">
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

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("cancel")}</Button>
            </DialogClose>
            <Button
              disabled={!pack || buy.isPending || redirecting}
              onClick={() =>
                pack &&
                buy.mutate(
                  { packCode: pack.code, currency: pack.currency },
                  {
                    onSuccess: (result) => {
                      if (result.checkoutUrl) {
                        setRedirecting(true);
                        window.location.assign(result.checkoutUrl);
                      }
                    },
                  },
                )
              }
            >
              {redirecting
                ? t("redirecting")
                : buy.isPending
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

const key = (p: TokenPack) => `${p.currency}:${p.code}`;
