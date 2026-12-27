"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Banknote, Landmark } from "lucide-react";

import {
  Badge,
  Button,
  CountrySelect,
  DetailTabs,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PagedList,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Statistics,
  useFormatMoney,
} from "@datarango/ui";
import {
  useCancelWithdrawal,
  useCreatorPayouts,
  usePayoutBanks,
  useRequestWithdrawal,
  useSaveEarningsAccount,
  type EarningsAccount,
  type EarningsBalance,
  type Withdrawal,
} from "@datarango/course-builder/hooks/creator";

/** What the creator has earned in money, where it should go, and asking for it. */
export default function EarningsPage() {
  const t = useTranslations("studio.earnings");
  const { data, isLoading } = useCreatorPayouts();
  const [withdrawing, setWithdrawing] = useState<EarningsBalance | null>(null);

  if (isLoading || !data) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitle")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  const accountFor = (currency: string) => data.accounts.find((a) => a.currency === currency);

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <p className="text-foreground-muted text-sm">
        {t("how", { percent: data.sharePercent })} {t("refundNote")}
      </p>

      {data.balances.map((b) => (
        <Balance
          key={b.currency}
          balance={b}
          holdDays={data.holdDays}
          hasAccount={!!accountFor(b.currency)}
          onWithdraw={() => setWithdrawing(b)}
        />
      ))}

      <DetailTabs
        tabs={[
          {
            value: "withdrawals",
            label: t("history"),
            icon: Banknote,
            count: data.payouts.length,
            content: (
              <section className="border-border bg-card rounded-xs border">
                {data.payouts.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <Banknote className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
                    <p className="text-foreground-muted mt-3 text-sm">{t("historyEmpty")}</p>
                  </div>
                ) : (
                  <PagedList
                    items={data.payouts}
                    itemKey={(p) => p.id}
                    className="px-4"
                    pagerClassName="border-border border-t p-4"
                  >
                    {(p) => <WithdrawalRow payout={p} />}
                  </PagedList>
                )}
              </section>
            ),
          },
          {
            value: "account",
            label: t("accountTitle"),
            icon: Landmark,
            alert: data.balances.some((b) => !accountFor(b.currency)),
            content: (
              <section className="border-border bg-card space-y-6 rounded-xs border p-5">
                <div>
                  <h2 className="text-base">{t("accountTitle")}</h2>
                  <p className="text-foreground-muted mt-1 text-sm">{t("accountBody")}</p>
                </div>
                {data.balances.map((b) => (
                  <AccountForm
                    key={b.currency}
                    currency={b.currency}
                    saved={accountFor(b.currency)}
                  />
                ))}
              </section>
            ),
          },
        ]}
      />

      {withdrawing && (
        <WithdrawDialog
          balance={withdrawing}
          account={accountFor(withdrawing.currency)}
          onDone={() => setWithdrawing(null)}
        />
      )}
    </PageLayout>
  );
}

const Balance = ({
  balance: b,
  holdDays,
  hasAccount,
  onWithdraw,
}: {
  balance: EarningsBalance;
  holdDays: number;
  hasAccount: boolean;
  onWithdraw: () => void;
}) => {
  const t = useTranslations("studio.earnings");
  const money = useFormatMoney();
  // The first thing in the way, if anything is.
  const blocked =
    b.requestedMinor > 0
      ? t("open")
      : b.availableMinor < b.minimumMinor
        ? t("minimum", { amount: money(b.minimumMinor, b.currency) })
        : !hasAccount
          ? t("needAccount")
          : null;

  return (
    <section className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Statistics
          label={t("available")}
          value={money(b.availableMinor, b.currency)}
          icon={Banknote}
          description={t("held", { amount: money(b.heldMinor, b.currency), days: holdDays })}
        />
        <Statistics
          label={t("requested")}
          value={money(b.requestedMinor, b.currency)}
          description={t("requestedHint")}
        />
        <Statistics
          label={t("states.paid")}
          value={money(b.paidOutMinor, b.currency)}
          description={t("paidOut", { amount: money(b.paidOutMinor, b.currency) })}
        />
      </div>
      {b.owedBackMinor > 0 && (
        <p className="text-foreground-muted text-sm">
          {t("owedBack", { amount: money(b.owedBackMinor, b.currency) })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={!!blocked} onClick={onWithdraw}>
          {t("withdraw")}
        </Button>
        <span className="text-foreground-muted text-sm">{blocked ?? t("availableHint")}</span>
      </div>
    </section>
  );
};

const WithdrawDialog = ({
  balance,
  account,
  onDone,
}: {
  balance: EarningsBalance;
  account: EarningsAccount | undefined;
  onDone: () => void;
}) => {
  const t = useTranslations("studio.earnings");
  const money = useFormatMoney();
  const request = useRequestWithdrawal();
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("withdrawTitle", { amount: money(balance.availableMinor, balance.currency) })}
          </DialogTitle>
          <DialogDescription>
            {t("withdrawBody", {
              bank: account?.bankName ?? "",
              ending: account?.accountNumber.slice(-4) ?? "",
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
          <Button
            disabled={request.isPending || !account}
            onClick={() => request.mutate({ currency: balance.currency }, { onSettled: onDone })}
          >
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const TONES: Record<Withdrawal["status"], "success" | "destructive" | "outline"> = {
  requested: "outline",
  sending: "outline",
  paid: "success",
  rejected: "destructive",
  cancelled: "outline",
  failed: "destructive",
};

const WithdrawalRow = ({ payout: p }: { payout: Withdrawal }) => {
  const t = useTranslations("studio.earnings");
  const locale = useLocale();
  const money = useFormatMoney();
  const cancel = useCancelWithdrawal();
  return (
    <div className="flex flex-wrap items-center gap-3 py-0.5">
      <div className="min-w-0 flex-1">
        <p className="text-foreground font-medium tabular-nums">
          {money(p.amountMinor, p.currency)}
        </p>
        <p className="text-foreground-muted text-xs">
          {new Date(p.requestedAt).toLocaleDateString(locale)} · {p.bankName},{" "}
          {t("ending", { ending: p.accountEnding })}
          {p.status === "paid" && p.reference ? ` · ${p.reference}` : ""}
        </p>
        {p.note && (p.status === "rejected" || p.status === "failed") && (
          <p className="text-foreground-muted mt-1 text-xs">{p.note}</p>
        )}
      </div>
      <Badge variant={TONES[p.status]}>{t(`states.${p.status}`)}</Badge>
      {p.status === "requested" && (
        <Button
          variant="outline"
          size="sm"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate({ payoutId: p.id })}
        >
          {t("cancelRequest")}
        </Button>
      )}
    </div>
  );
};

type Draft = Omit<EarningsAccount, "updatedAt" | "currency">;

const blank: Draft = {
  accountName: "",
  accountNumber: "",
  bankName: "",
  bankCode: null,
  bankCountry: "NG",
  swiftCode: null,
};

/** Where money in one currency goes. Naira goes to a Nigerian bank; dollars can go anywhere. */
const AccountForm = ({
  currency,
  saved,
}: {
  currency: string;
  saved: EarningsAccount | undefined;
}) => {
  const t = useTranslations("studio.earnings");
  const naira = currency === "NGN";
  const { data: bankData } = usePayoutBanks(naira);
  const save = useSaveEarningsAccount();
  const [draft, setDraft] = useState<Draft>(blank);
  const banks = bankData?.banks ?? [];
  const id = (field: string) => `earnings-${currency}-${field}`;

  useEffect(() => {
    if (!saved) return;
    const { updatedAt: _updatedAt, currency: _currency, ...rest } = saved;
    setDraft(rest);
  }, [saved]);

  const ready =
    draft.accountName.trim() &&
    draft.accountNumber.trim() &&
    draft.bankName.trim() &&
    draft.bankCountry &&
    (draft.bankCountry === "NG" || draft.swiftCode?.trim());

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ ...draft, currency });
      }}
    >
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Landmark className="text-foreground-muted size-4" />
        {t("accountFor", { currency })}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {!naira && (
          <div className="space-y-1.5">
            <Label htmlFor={id("country")}>{t("country")}</Label>
            <CountrySelect
              value={draft.bankCountry || null}
              onChange={(c) => setDraft({ ...draft, bankCountry: c ?? "" })}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor={id("bank")}>{t("bank")}</Label>
          {banks.length > 0 ? (
            <Select
              value={draft.bankCode ?? undefined}
              onValueChange={(code) =>
                setDraft({
                  ...draft,
                  bankCode: code,
                  bankName: banks.find((b) => b.code === code)?.name ?? draft.bankName,
                })
              }
            >
              <SelectTrigger id={id("bank")} className="w-full">
                <SelectValue placeholder={draft.bankName || t("pickBank")} />
              </SelectTrigger>
              <SelectContent>
                {banks.map((b) => (
                  <SelectItem key={b.code} value={b.code}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              id={id("bank")}
              required
              maxLength={200}
              value={draft.bankName}
              // A typed bank no longer matches the code picked before it.
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value, bankCode: null })}
            />
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id("number")}>{t("accountNumber")}</Label>
          <Input
            id={id("number")}
            required
            inputMode={naira ? "numeric" : undefined}
            maxLength={naira ? 10 : 34}
            value={draft.accountNumber}
            onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id("name")}>{t("accountName")}</Label>
          <Input
            id={id("name")}
            required
            maxLength={200}
            value={draft.accountName}
            onChange={(e) => setDraft({ ...draft, accountName: e.target.value })}
          />
        </div>
        {!naira && (
          <div className="space-y-1.5">
            <Label htmlFor={id("swift")}>{t("swift")}</Label>
            <Input
              id={id("swift")}
              maxLength={11}
              value={draft.swiftCode ?? ""}
              onChange={(e) => setDraft({ ...draft, swiftCode: e.target.value || null })}
            />
            <p className="text-foreground-muted text-xs">{t("swiftHint")}</p>
          </div>
        )}
      </div>
      <Button type="submit" variant="outline" disabled={!ready || save.isPending}>
        {t("save")}
      </Button>
    </form>
  );
};
