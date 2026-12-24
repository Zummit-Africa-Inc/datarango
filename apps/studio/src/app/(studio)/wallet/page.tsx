"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Coins, Trophy } from "lucide-react";

import {
  BuyTokensDialog,
  PageLayout,
  Skeleton,
  Statistics,
  WalletStatement,
  useAppOrigin,
} from "@datarango/ui";

import {
  useBuyTokens,
  useTokenPacks,
  useWalletStatement,
} from "@datarango/course-builder/hooks/economy";

/**
 * The creator's token wallet: the same personal wallet as in the learner app,
 * here because it pays the token prizes of the creator's competitions.
 */
export default function StudioWalletPage() {
  const t = useTranslations("studio.wallet");
  const format = useFormatter();
  const { data, isLoading } = useWalletStatement();
  const { data: packs, isLoading: packsLoading } = useTokenPacks();
  const buy = useBuyTokens();
  const webUrl = useAppOrigin("web");
  const entries = data?.entries ?? [];
  const held = entries.filter((e) => e.kind === "prizeHold").reduce((s, e) => s - e.amount, 0);
  const returned = entries
    .filter((e) => e.kind === "prizeRefund")
    .reduce((s, e) => s + e.amount, 0);

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        <BuyTokensDialog
          legalBaseUrl={webUrl}
          key="buy"
          packs={packs?.packs ?? []}
          isLoading={packsLoading}
          onBuy={async (pack) =>
            (
              await buy.mutateAsync({
                packCode: pack.code,
                currency: pack.currency,
                returnTo: "studio",
              })
            ).checkoutUrl
          }
        />,
      ]}
    >
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Statistics
              label={t("balance")}
              value={format.number(data?.balance ?? 0)}
              icon={Coins}
              description={t("balanceHint")}
            />
            <Statistics
              label={t("held")}
              value={format.number(Math.max(0, held - returned))}
              icon={Trophy}
              description={t("heldHint")}
            />
          </div>
          {entries.length === 0 ? (
            <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
              <Coins className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
              <p className="font-display text-foreground mt-3 text-lg">{t("empty")}</p>
              <p className="text-muted-foreground mt-1 text-sm">{t("emptyHint")}</p>
            </div>
          ) : (
            <WalletStatement title={t("statement")} entries={entries} table />
          )}
        </>
      )}
    </PageLayout>
  );
}
