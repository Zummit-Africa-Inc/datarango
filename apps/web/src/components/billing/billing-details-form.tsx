"use client";

import { useTranslations } from "next-intl";

import { CountrySelect, Input, Label } from "@datarango/ui";

import type { BillingDetails } from "@/hooks/creators";

/** Name, email and a country are what a receipt can't do without. */
export const billingComplete = (d: BillingDetails) =>
  d.fullName.trim().length > 0 && /^\S+@\S+\.\S+$/.test(d.email.trim()) && d.country.length === 2;

/**
 * Who a purchase is billed to. Controlled: checkout and settings both hold
 * the value, so one form serves "fill in to pay" and "keep for next time".
 */
export const BillingDetailsForm = ({
  value,
  onChange,
  idPrefix = "billing",
}: {
  value: BillingDetails;
  onChange: (next: BillingDetails) => void;
  idPrefix?: string;
}) => {
  const t = useTranslations("billingDetails");
  const set = (key: keyof BillingDetails) => (v: string) =>
    onChange({ ...value, [key]: key === "fullName" || key === "email" ? v : v || null });

  const text = (key: keyof BillingDetails, opts: { type?: string; required?: boolean } = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-${key}`}>
        {t(`fields.${key}`)}
        {!opts.required && (
          <span className="text-foreground-muted font-normal"> {t("optional")}</span>
        )}
      </Label>
      <Input
        id={`${idPrefix}-${key}`}
        type={opts.type ?? "text"}
        required={opts.required}
        maxLength={key === "email" ? 254 : 200}
        value={(value[key] as string | null) ?? ""}
        onChange={(e) => set(key)(e.target.value)}
      />
    </div>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {text("fullName", { required: true })}
      {text("email", { type: "email", required: true })}
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-country`}>{t("fields.country")}</Label>
        <CountrySelect
          value={value.country || null}
          onChange={(iso2) => onChange({ ...value, country: iso2 ?? "" })}
        />
      </div>
      {text("city")}
      <div className="sm:col-span-2">{text("addressLine")}</div>
      {text("postalCode")}
      {text("company")}
      {text("taxId")}
    </div>
  );
};
