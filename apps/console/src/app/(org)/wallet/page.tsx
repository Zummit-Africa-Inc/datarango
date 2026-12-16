"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Coins, Trophy } from "lucide-react";

import { usePermission } from "@datarango/auth";
import {
  Badge,
  BuyTokensDialog,
  PageLayout,
  Skeleton,
  Statistics,
  WalletStatement,
  useFormatMoney,
} from "@datarango/ui";

import { Notice, Permission } from "@/components/console-ui";
import {
  useBuyOrgTokens,
  useOrgStatement,
  useOrgTokenPurchases,
  useTokenPacks,
} from "@/hooks/wallet";

/**
 * The organization's token wallet. It pays the org's competition token
 * prizes (the pool is held when a competition opens and comes back if places
 * go unclaimed), and it is topped up by buying packs with the org's money.
 */
export default function OrgWalletPage() {
  const t = useTranslations("console.wallet");
  const format = useFormatter();
  const formatCash = useFormatMoney();
  const canSeeBilling = usePermission("org.billing.view");
  const runsCompetitions = usePermission("org.competitions.manage");
  const canView = canSeeBilling || runsCompetitions;
  const canBuy = usePermission("org.billing.manage");
  const { data, isLoading } = useOrgStatement();
  const { data: purchaseData } = useOrgTokenPurchases(canView);
  const { data: packs, isLoading: packsLoading } = useTokenPacks();
  const buy = useBuyOrgTokens();

  if (!canView) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitle")}>
        <Notice
          title={t("cantView")}
          body={t.rich("needs", { p: () => <Permission name="org.billing.view" /> })}
        />
      </PageLayout>
    );
  }

  const entries = data?.entries ?? [];
  const held = entries.filter((e) => e.kind === "prizeHold").reduce((s, e) => s - e.amount, 0);
  const returned = entries
    .filter((e) => e.kind === "prizeRefund" && e.amount > 0)
    .reduce((s, e) => s + e.amount, 0);
  const purchases = purchaseData?.purchases ?? [];

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={
        canBuy
          ? [
              <BuyTokensDialog
                key="buy"
                packs={packs?.packs ?? []}
                isLoading={packsLoading}
                description={t("buyDescription")}
                onBuy={async (pack) =>
                  (
                    await buy.mutateAsync({
                      packCode: pack.code,
                      currency: pack.currency,
                      forOrg: true,
                    })
                  ).checkoutUrl
                }
              />,
            ]
          : []
      }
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
              label={t("committed")}
              value={format.number(Math.max(0, held - returned))}
              icon={Trophy}
              description={t("committedHint")}
            />
          </div>

          {entries.length === 0 ? (
            <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
              <Coins className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
              <p className="font-heading text-ink mt-3 text-lg">{t("empty")}</p>
              <p className="text-muted-foreground mt-1 text-sm">
                {canBuy ? t("emptyHint") : t("emptyHintNoBuy")}
              </p>
            </div>
          ) : (
            <WalletStatement title={t("statement")} entries={entries} />
          )}

          {purchases.length > 0 && (
            <div className="border-hairline bg-card rounded-xs border">
              <h2 className="border-hairline text-ink border-b px-4 py-3 text-sm font-medium">
                {t("purchases")}
              </h2>
              <ul>
                {purchases.map((p) => (
                  <li
                    key={p.id}
                    className="border-hairline flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0"
                  >
                    <span className="text-ink flex-1 font-medium">
                      {t("pack", { tokens: format.number(p.tokens) })}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {format.dateTime(new Date(p.createdAt), { dateStyle: "medium" })}
                    </span>
                    <span className="mono-data">{formatCash(p.amountMinor, p.currency)}</span>
                    <Badge
                      appearance="soft"
                      tone={
                        p.status === "paid"
                          ? "success"
                          : p.status === "declined"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {t(`status.${p.status}`)}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
