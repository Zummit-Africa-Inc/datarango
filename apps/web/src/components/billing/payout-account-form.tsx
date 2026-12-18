"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import {
  Button,
  CountrySelect,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
} from "@datarango/ui";

import { usePayoutAccount, useSavePayoutAccount, type PayoutAccount } from "@/hooks/arena";
import { BANKS, SWIFT_PATTERN } from "@/lib/banks";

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

/** The bank picker's value for "not in the list: type it". */
const OTHER = "__other";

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
  // Typing a bank: chosen "Other", or a saved bank that isn't in the list.
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (isLoading || draft) return;
    const { updatedAt: _updatedAt, ...rest } = data?.account ?? { ...EMPTY, updatedAt: "" };
    setDraft(rest);
    const listed = BANKS[rest.bankCountry]?.banks.some((b) => b.name === rest.bankName);
    setTyping(!!rest.bankName && !listed);
  }, [isLoading, data, draft]);

  if (!draft) return <Skeleton skeleton="list" />;

  const country = BANKS[draft.bankCountry];
  const swift = (draft.swiftCode ?? "").trim().toUpperCase();
  const swiftInvalid = swift.length > 0 && !SWIFT_PATTERN.test(swift);
  const ready =
    draft.accountName.trim() &&
    draft.accountNumber.trim() &&
    draft.bankName.trim() &&
    draft.bankCountry &&
    !swiftInvalid;

  const pickCountry = (iso2: string | null) => {
    const next = iso2 ?? "";
    const known = BANKS[next];
    setTyping(!known);
    setDraft({
      ...draft,
      bankCountry: next,
      // A bank belongs to one country; start the choice again.
      bankName: "",
      swiftCode: null,
      currency: known?.currency ?? draft.currency,
    });
  };

  const pickBank = (value: string) => {
    if (value === OTHER) {
      setTyping(true);
      setDraft({ ...draft, bankName: "", swiftCode: null });
      return;
    }
    const bank = country?.banks.find((b) => b.name === value);
    setTyping(false);
    // Filled in to check, not locked: branches can use their own code.
    setDraft({ ...draft, bankName: value, swiftCode: bank?.swift ?? draft.swiftCode });
  };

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
        <div className="space-y-1.5">
          <Label htmlFor="payout-bankCountry">{t("fields.bankCountry")}</Label>
          <CountrySelect value={draft.bankCountry || null} onChange={pickCountry} />
        </div>
        {country && (
          <div className="space-y-1.5">
            <Label htmlFor="payout-bank">{t("fields.bankName")}</Label>
            <Select value={typing ? OTHER : draft.bankName || undefined} onValueChange={pickBank}>
              <SelectTrigger id="payout-bank" className="w-full">
                <SelectValue placeholder={t("pickBank")} />
              </SelectTrigger>
              <SelectContent>
                {country.banks.map((b) => (
                  <SelectItem key={b.name} value={b.name}>
                    {b.name}
                  </SelectItem>
                ))}
                <SelectItem value={OTHER}>{t("otherBank")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {draft.bankCountry && (!country || typing) && field("bankName")}
        {field("accountName")}
        {field("accountNumber", { max: 64 })}
        <div className="space-y-1.5">
          {field("swiftCode", { max: 11 })}
          {swiftInvalid ? (
            <p className="text-destructive text-xs">{t("swiftInvalid")}</p>
          ) : (
            country &&
            !typing &&
            draft.swiftCode && <p className="text-foreground-muted text-xs">{t("swiftFilled")}</p>
          )}
        </div>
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
