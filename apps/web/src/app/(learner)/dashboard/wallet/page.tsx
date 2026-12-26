"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Coins, Trophy } from "lucide-react";

import { Badge, Button, PageLayout, Skeleton, Statistics, StatementRow } from "@datarango/ui";

import { BuyTokensDialog } from "@/components/buy-tokens-dialog";
import { useDiscoverCompetitions } from "@/hooks/arena";
import { useRedemptions, useWalletStatement, type Redemption } from "@/hooks/economy";

/**
 * The wallet.
 *
 * Live as of 2026-08-27 — the balance, the statement and the unlock history all
 * come from `datarango-economy`'s wallet module. The page that stood here
 * before said, correctly, that there was no ledger to read; there is one now,
 * so the honest thing to show is what it says.
 *
 * One request drives the top of the page: the statement carries the balance
 * alongside the entries, because a wallet screen that shows both should not ask
 * twice. The competition pool below stays what it always was — reward *intent*
 * recorded against real competitions, which is a different thing from tokens
 * anybody holds, and is labelled as such rather than folded into the balance.
 */
export default function WalletPage() {
  const t = useTranslations("wallet");
  const format = useFormatter();
  const { data: statement, isLoading } = useWalletStatement({ pageSize: 50 });
  const { data: redemptionData } = useRedemptions();
  const { data: competitionData } = useDiscoverCompetitions({ pageSize: 50 });

  const entries = statement?.entries ?? [];
  const balance = statement?.balance ?? 0;
  const redemptions = redemptionData?.redemptions ?? [];

  const earned = entries
    .filter((entry) => entry.amount > 0 && entry.kind === "reward")
    .reduce((sum, entry) => sum + entry.amount, 0);

  const staked = (competitionData?.competitions ?? [])
    .filter((competition) => competition.tokenRewardTotal > 0)
    .reduce((sum, competition) => sum + competition.tokenRewardTotal, 0);

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[<BuyTokensDialog key="buy" />]}
    >
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Statistics
              label={t("balance")}
              value={format.number(balance)}
              icon={Coins}
              description={
                balance === 0
                  ? t("balanceEmpty")
                  : statement?.paid !== undefined && statement.free !== undefined
                    ? t("split", {
                        paid: format.number(statement.paid),
                        free: format.number(statement.free),
                      })
                    : t("tokensWord", { count: balance })
              }
            />
            <Statistics
              label={t("earned")}
              value={format.number(earned)}
              description={t("entries", { count: entries.length })}
            />
            <Statistics
              label={t("staked")}
              value={format.number(staked)}
              icon={Trophy}
              // Named as somebody else's tokens on purpose — this number has
              // never been in anybody's balance and must not read as if it were.
              description={t("stakedHint")}
            />
          </div>

          {entries.length === 0 ? (
            <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
              <Coins className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
              <p className="font-display text-foreground mt-3 text-lg">{t("empty")}</p>
              <p className="text-muted-foreground mt-1 text-sm">{t("emptyHint")}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <BuyTokensDialog />
                <Button asChild variant="outline">
                  <Link href="/dashboard/courses">{t("browse")}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="border-border bg-card rounded-xs border">
              <h2 className="border-border text-foreground border-b px-4 py-3 text-sm font-medium">
                {t("statement")}
              </h2>
              <ul>
                {entries.map((entry) => (
                  <StatementRow entry={entry} key={entry.id} />
                ))}
              </ul>
            </div>
          )}

          {redemptions.length > 0 && (
            <div className="border-border bg-card rounded-xs border">
              <h2 className="border-border text-foreground border-b px-4 py-3 text-sm font-medium">
                {t("unlocks")}
              </h2>
              <ul>
                {redemptions.map((redemption) => (
                  <RedemptionRow key={redemption.id} redemption={redemption} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}

/**
 * An unlock. A compensated one is shown rather than hidden: somebody whose
 * redemption failed needs to see that it did and that the tokens came back,
 * which is the whole reason the server keeps the row instead of rolling it
 * away.
 */
const RedemptionRow = ({ redemption }: { redemption: Redemption }) => {
  const t = useTranslations("wallet");
  return (
    <li className="border-border flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0">
      <span className="text-foreground min-w-0 flex-1 truncate font-medium">
        {redemption.status === "compensated" ? t("unlockFailed") : t("unlocked")}
      </span>

      <Badge variant={redemption.status === "committed" ? "success" : "outline"}>
        {t(`status.${redemption.status}`)}
      </Badge>

      <span className="text-muted-foreground mono-data shrink-0">
        {t("tokensUnit", { count: redemption.amount })}
      </span>

      {redemption.status === "committed" ? (
        <Button asChild size="sm" variant="ghost">
          <Link href={`/dashboard/courses/${redemption.courseId}`}>{t("open")}</Link>
        </Button>
      ) : (
        <span className="text-muted-foreground shrink-0 text-xs">{t("refunded")}</span>
      )}
    </li>
  );
};
