"use client";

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
} from "@datarango/ui";

import { useBuyTokens, useTokenPacks, type TokenPack } from "@/hooks/economy";

const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$" };

const formatCash = (amountMinor: number, currency: string) =>
  `${SYMBOL[currency] ?? `${currency} `}${(amountMinor / 100).toLocaleString("en-GB", {
    minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * Pick a pack, pay on Paystack. Fixed packs only (PRICING.md §6.5): bigger
 * packs cost less per token, and buying more than the largest means buying
 * it twice. The tokens land when the payment is confirmed, not before.
 */
export const BuyTokensDialog = ({ variant = "default" }: { variant?: "default" | "outline" }) => {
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
        Buy tokens
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Buy tokens</DialogTitle>
            <DialogDescription>
              Spend them to unlock courses. Bigger packs cost less per token. You&apos;ll pay on
              Paystack, and the tokens arrive as soon as the payment is confirmed.
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <Skeleton skeleton="table" rows={3} columns={2} />
          ) : packs.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
              Token packs aren&apos;t on sale right now. Check back soon.
            </p>
          ) : (
            <div role="radiogroup" aria-label="Token packs" className="grid gap-2 sm:grid-cols-2">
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
                      "border-hairline hover:bg-muted/50 flex items-start justify-between gap-3 rounded-xs border p-3 text-left transition-colors",
                      active && "border-primary bg-primary-soft",
                    )}
                  >
                    <span>
                      <span className="text-ink block font-medium tabular-nums">
                        {p.tokens.toLocaleString()} tokens
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {formatCash(Math.round(p.amountMinor / p.tokens), p.currency)} per token
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="text-ink block font-medium tabular-nums">
                        {formatCash(p.amountMinor, p.currency)}
                      </span>
                      {p.discountBps > 0 && (
                        <span className="text-success block text-xs">
                          Save {p.discountBps / 100}%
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
              <Button variant="outline">Cancel</Button>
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
                ? "Opening the payment page…"
                : buy.isPending
                  ? "Starting…"
                  : pack
                    ? `Pay ${formatCash(pack.amountMinor, pack.currency)}`
                    : "Choose a pack"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const key = (p: TokenPack) => `${p.currency}:${p.code}`;
