"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button, CountrySelect, Input, Label, Skeleton, toast } from "@datarango/ui";

import { usePayoutAccount, useSavePayoutAccount, type PayoutAccount } from "@/hooks/arena";

type Draft = Omit<PayoutAccount, "updatedAt">;

const EMPTY: Draft = {
  accountName: "",
  accountNumber: "",
  bankName: "",
  bankCountry: "",
  swiftCode: null,
  iban: null,
  routingNumber: null,
  bankAddress: null,
  currency: null,
};

const REQUIRED = new Set<keyof Draft>(["accountName", "accountNumber", "bankName"]);

/**
 * Settings › Billing: where competition prize money is sent. Only what a
 * bank transfer or international wire needs; Datarango's payout team reads
 * it when paying a prize.
 */
export const PayoutAccountForm = () => {
  const t = useTranslations("settings.billing.payout");
  const { data, isLoading } = usePayoutAccount();
  const save = useSavePayoutAccount();
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    if (isLoading || draft) return;
    const { updatedAt: _updatedAt, ...rest } = data?.account ?? { ...EMPTY, updatedAt: "" };
    setDraft(rest);
  }, [isLoading, data, draft]);

  if (!draft) return <Skeleton skeleton="list" />;

  const ready =
    draft.accountName.trim() &&
    draft.accountNumber.trim() &&
    draft.bankName.trim() &&
    draft.bankCountry;

  const field = (key: keyof Draft, opts: { wide?: boolean; max?: number } = {}) => (
    <div className={`space-y-1.5 ${opts.wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={`payout-${key}`}>
        {t(`fields.${key}`)}
        {!REQUIRED.has(key) && (
          <span className="text-foreground-muted font-normal"> {t("optional")}</span>
        )}
      </Label>
      <Input
        id={`payout-${key}`}
        required={REQUIRED.has(key)}
        maxLength={opts.max ?? 200}
        value={draft[key] ?? ""}
        onChange={(e) =>
          setDraft({ ...draft, [key]: REQUIRED.has(key) ? e.target.value : e.target.value || null })
        }
      />
    </div>
  );

  return (
    <form
      id="payout-account"
      className="border-hairline space-y-4 rounded-xs border p-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(draft, {
          onSuccess: (r) => {
            const { updatedAt: _updatedAt, ...rest } = r.account;
            setDraft(rest);
            toast.success(t("saved"));
          },
        });
      }}
    >
      <div>
        <h2 className="text-base">{t("title")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{t("body")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("accountName")}
        {field("accountNumber", { max: 64 })}
        {field("bankName")}
        <div className="space-y-1.5">
          <Label htmlFor="payout-bankCountry">{t("fields.bankCountry")}</Label>
          <CountrySelect
            value={draft.bankCountry || null}
            onChange={(iso2) => setDraft({ ...draft, bankCountry: iso2 ?? "" })}
          />
        </div>
        {field("swiftCode", { max: 11 })}
        {field("iban", { max: 34 })}
        {field("routingNumber")}
        {field("currency", { max: 3 })}
        {field("bankAddress", { wide: true })}
      </div>
      <p className="text-foreground-muted text-xs">{t("wireHint")}</p>
      <Button type="submit" disabled={!ready || save.isPending}>
        {save.isPending ? t("saving") : t("save")}
      </Button>
    </form>
  );
};
