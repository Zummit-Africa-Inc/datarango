"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useFormatter, useTranslations } from "next-intl";
import { Coins, ReceiptText, ScrollText, Trophy } from "lucide-react";
import { useMemo } from "react";

import { usePermission } from "@datarango/auth";
import {
  Badge,
  BuyTokensDialog,
  DetailTabs,
  PagedTable,
  PageLayout,
  Skeleton,
  Statistics,
  WalletStatement,
  createColumns,
  useAppOrigin,
  useFormatMoney,
  type Column,
} from "@datarango/ui";

import { Notice, Permission } from "@/components/console-ui";
import { GiveTokensDialog } from "@/components/give-tokens-dialog";
import {
  useBuyOrgTokens,
  useOrgStatement,
  useOrgTokenPurchases,
  useTokenPacks,
  type OrgTokenPurchase,
} from "@/hooks/wallet";

/**
 * The organization's token wallet. It pays the org's competition token
 * prizes (the pool is held when a competition opens and comes back if places
 * go unclaimed), and it is topped up by buying packs with the org's money.
 */
export default function OrgWalletPage() {
  const t = useTranslations("console.wallet");
  const format = useFormatter();
  const canSeeBilling = usePermission("org.billing.view");
  const runsCompetitions = usePermission("org.competitions.manage");
  const canView = canSeeBilling || runsCompetitions;
  const canBuy = usePermission("org.billing.manage");
  // Picking the member needs the member list too.
  const canReward = usePermission("org.rewards.manage");
  const canSeeMembers = usePermission("org.members.view");
  const giftsOn = useFlag(FLAGS.orgTokenGifts);
  const canGive = canReward && canSeeMembers && giftsOn;
  const { data, isLoading } = useOrgStatement();
  const { data: purchaseData } = useOrgTokenPurchases(canView);
  const { data: packs, isLoading: packsLoading } = useTokenPacks();
  const buy = useBuyOrgTokens();
  const webUrl = useAppOrigin("web");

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
  const statement =
    entries.length === 0 ? (
      <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
        <Coins className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
        <p className="font-display text-foreground mt-3 text-lg">{t("empty")}</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {canBuy ? t("emptyHint") : t("emptyHintNoBuy")}
        </p>
      </div>
    ) : (
      <WalletStatement title={t("statement")} entries={entries} table />
    );

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        ...(canGive ? [<GiveTokensDialog key="give" balance={data?.balance ?? 0} />] : []),
        ...(canBuy
          ? [
              <BuyTokensDialog
                legalBaseUrl={webUrl}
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
          : []),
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
              label={t("committed")}
              value={format.number(Math.max(0, held - returned))}
              icon={Trophy}
              description={t("committedHint")}
            />
          </div>

          {purchases.length > 0 ? (
            <DetailTabs
              tabs={[
                { value: "statement", label: t("statement"), icon: ScrollText, content: statement },
                {
                  value: "purchases",
                  label: t("purchases"),
                  icon: ReceiptText,
                  count: purchases.length,
                  content: <Purchases purchases={purchases} />,
                },
              ]}
            />
          ) : (
            statement
          )}
        </>
      )}
    </PageLayout>
  );
}

type Purchase = OrgTokenPurchase;

const Purchases = ({ purchases }: { purchases: Purchase[] }) => {
  const t = useTranslations("console.wallet");
  const format = useFormatter();
  const formatCash = useFormatMoney();
  const columns = useMemo(
    () =>
      createColumns<Purchase>({
        columns: [
          {
            id: "pack",
            header: t("columns.pack"),
            cell: ({ row }) => (
              <span className="text-foreground font-medium">
                {t("pack", { tokens: format.number(row.original.tokens) })}
              </span>
            ),
          },
          {
            id: "date",
            header: t("columns.date"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {format.dateTime(new Date(row.original.createdAt), { dateStyle: "medium" })}
              </span>
            ),
          },
          {
            id: "amount",
            header: t("columns.amount"),
            cell: ({ row }) => (
              <span className="mono-data">
                {formatCash(row.original.amountMinor, row.original.currency)}
              </span>
            ),
          },
          {
            id: "status",
            header: t("columns.status"),
            cell: ({ row }) => (
              <Badge
                appearance="soft"
                tone={
                  row.original.status === "paid"
                    ? "success"
                    : row.original.status === "declined"
                      ? "danger"
                      : "neutral"
                }
              >
                {t(`status.${row.original.status}`)}
              </Badge>
            ),
          },
        ] satisfies Column<Purchase>[],
      }),
    [t, format, formatCash],
  );

  return <PagedTable columns={columns} data={purchases} />;
};
