"use client";

import { Check, ChevronsUpDown, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { useRegionName } from "../../i18n/regions";

import { COUNTRIES, findCountry } from "../../constants/countries";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { cn } from "../../lib";

interface CountrySelectProps {
  /** The selected country's ISO alpha-2 code, e.g. "NG". */
  value?: string | null;
  /** Called with the alpha-2 code, or null when the selection is cleared. */
  onChange: (iso2: string | null) => void;
  id?: string;
  disabled?: boolean;
  placeholder?: string;
  error?: string;
}

/** A searchable country picker over the shared country list. Matches name, ISO codes or dial code. */
export const CountrySelect = ({
  value,
  onChange,
  id,
  disabled,
  placeholder,
  error,
}: CountrySelectProps) => {
  const t = useTranslations("countrySelect");
  const locale = useLocale();
  const regionName = useRegionName();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const found = findCountry(value);
  const selected = found && { ...found, name: regionName(found.iso2, found.name) };

  // Named and sorted in the reader's language; the English name still matches a search.
  const localized = useMemo(() => {
    const collator = new Intl.Collator(locale);
    return COUNTRIES.map((c) => ({
      ...c,
      englishName: c.name,
      name: regionName(c.iso2, c.name),
    })).sort((a, b) => collator.compare(a.name, b.name));
  }, [locale, regionName]);

  const options = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return localized;
    return localized.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.englishName.toLowerCase().includes(q) ||
        c.iso2.toLowerCase() === q ||
        c.iso3.toLowerCase() === q ||
        c.dialCodes.some((d) => d.startsWith(q.startsWith("+") ? q : `+${q}`)),
    );
  }, [search, localized]);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) setSearch("");
  };

  const pick = (iso2: string) => {
    // Picking the selected country again clears it, as AsyncSelect does.
    onChange(iso2 === selected?.iso2 ? null : iso2);
    close(false);
  };

  return (
    <Popover open={open} onOpenChange={close}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between font-normal",
            !selected && "text-muted-foreground",
            error && "border-destructive",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selected && <span aria-hidden>{selected.flag}</span>}
            <span className="truncate">
              {selected?.name ?? value ?? placeholder ?? t("placeholder")}
            </span>
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              autoFocus
              aria-label={t("searchLabel")}
              className="h-8 pl-8 text-sm"
              placeholder={t("searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto overscroll-contain p-1" role="listbox">
          {options.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-xs">{t("noMatch")}</p>
          ) : (
            options.map((c) => (
              <button
                key={c.iso2}
                type="button"
                role="option"
                aria-selected={c.iso2 === selected?.iso2}
                onClick={() => pick(c.iso2)}
                className={cn(
                  "hover:bg-accent flex w-full items-center gap-2 rounded-xs px-2 py-1.5 text-sm transition-colors",
                  c.iso2 === selected?.iso2 && "bg-accent",
                )}
              >
                <Check
                  className={cn(
                    "size-3.5 shrink-0",
                    c.iso2 === selected?.iso2 ? "opacity-100" : "opacity-0",
                  )}
                />
                <span aria-hidden>{c.flag}</span>
                <span className="truncate">{c.name}</span>
                <span className="text-muted-foreground ml-auto shrink-0 text-xs">{c.iso2}</span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};
