"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { COUNTRIES } from "../../constants/countries";
import { useRegionName } from "../../i18n/regions";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { DIAL_CODES } from "../../constants/dial-code";
import { cn } from "../../lib";

interface Props {
  className?: string;
  label?: string;
  onChange?: (value: string) => void;
  value?: string;
  wrapperClassName?: string;
  error?: string;
  disabled?: boolean;
}

// Sort once at module level — longest dial code first to avoid "+1" matching "+1264"
const SORTED_DIAL_CODES = [...DIAL_CODES].sort((a, b) => b.code.length - a.code.length);
const DEFAULT_DIAL_CODE = DIAL_CODES[0]!.code;

function parse(full: string): { dialCode: string; phoneNumber: string } {
  const match = SORTED_DIAL_CODES.find((c) => full.startsWith(c.code));
  if (match) return { dialCode: match.code, phoneNumber: full.slice(match.code.length) };
  return { dialCode: DEFAULT_DIAL_CODE, phoneNumber: full };
}

/** The dial list names countries in English; show them in the reader's language. */
const ISO_BY_NAME = new Map([
  ...COUNTRIES.map((c) => [c.name, c.iso2] as const),
  ["Ivory Coast", "CI"] as const,
]);
const nameOf = (english: string, regionName: (iso2: string, fallback: string) => string) => {
  const iso2 = ISO_BY_NAME.get(english);
  return iso2 ? regionName(iso2, english) : english;
};

export const PhoneInput = ({
  className,
  label,
  onChange,
  value,
  wrapperClassName,
  error,
  disabled,
}: Props) => {
  const t = useTranslations("phoneInput");
  const regionName = useRegionName();
  const isControlled = value !== undefined;

  const [internalDialCode, setInternalDialCode] = useState(DEFAULT_DIAL_CODE);
  const [internalNumber, setInternalNumber] = useState("");

  const { dialCode, phoneNumber } = isControlled
    ? parse(value)
    : { dialCode: internalDialCode, phoneNumber: internalNumber };

  const emit = (code: string, number: string) => {
    const country = DIAL_CODES.find((c) => c.code === code);
    if (!country) return;
    onChange?.(country.code + number);
  };

  const handleDialChange = (code: string) => {
    if (!isControlled) setInternalDialCode(code);
    emit(code, phoneNumber);
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 15);
    if (!isControlled) setInternalNumber(raw);
    emit(dialCode, raw);
  };

  const dialEntry = DIAL_CODES.find((c) => c.code === dialCode);
  const isInvalid = phoneNumber.length > 0 && (phoneNumber.length < 7 || phoneNumber.length > 15);

  return (
    <div className={cn("space-y-1", wrapperClassName)}>
      {label && <label className="text-sm font-medium">{label}</label>}
      <div
        className={cn(
          "focus-within:border-ring focus-within:ring-ring/20 flex h-9 items-center rounded-xs border bg-transparent px-2 transition-colors focus-within:ring-3",
          isInvalid && "border-danger focus-within:border-danger",
          disabled && "cursor-not-allowed opacity-50",
          className,
        )}
      >
        <Select onValueChange={handleDialChange} value={dialCode} disabled={disabled}>
          <SelectTrigger
            aria-label={t("dialCode")}
            className="w-fit gap-1 border-0 px-1 shadow-none focus:ring-0"
          >
            <SelectValue>
              <span className="text-sm">{dialEntry?.code}</span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-64">
            {DIAL_CODES.map((country) => (
              <SelectItem key={country.code} value={country.code}>
                {nameOf(country.name, regionName)} ({country.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="bg-border mx-1 h-4 w-px shrink-0" />
        <input
          className="placeholder:text-muted-foreground h-full flex-1 bg-transparent text-sm outline-none disabled:cursor-not-allowed"
          aria-invalid={isInvalid || undefined}
          aria-label={label ?? t("placeholder")}
          autoComplete="tel-national"
          type="text"
          inputMode="numeric"
          placeholder={t("placeholder")}
          value={phoneNumber}
          onChange={handleNumberChange}
          disabled={disabled}
          maxLength={15}
        />
      </div>
      {isInvalid && <p className="text-danger text-xs">{t("length", { min: 7, max: 15 })}</p>}
      {error && !isInvalid && <p className="text-danger text-xs">{error}</p>}
    </div>
  );
};
