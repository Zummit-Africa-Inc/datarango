"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Coins } from "lucide-react";
import Link from "next/link";

import { cn, draftAmounts, type PrizeDraft } from "@datarango/ui";

import { useMyWallet } from "@/hooks/arena";

/**
 * Beside a token prize: what the creator's wallet holds, and whether it covers
 * the pool, which is taken from it when the competition opens.
 */
export const CreatorWalletHint = ({ prize }: { prize: PrizeDraft }) => {
  const t = useTranslations("studio.competitions.wallet");
  const format = useFormatter();
  const tokens = prize.kind === "token";
  const { data } = useMyWallet(tokens);
  if (!tokens || !data) return null;
  const pool = draftAmounts(prize).reduce((a, b) => a + b, 0);
  const short = pool > data.balance;
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-xs",
        short ? "text-destructive" : "text-muted-foreground",
      )}
    >
      <Coins className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {short
          ? t("short", { balance: format.number(data.balance), pool: format.number(pool) })
          : t("covered", { balance: format.number(data.balance) })}{" "}
        <Link href="/wallet" className="underline">
          {t("toWallet")}
        </Link>
      </span>
    </p>
  );
};
