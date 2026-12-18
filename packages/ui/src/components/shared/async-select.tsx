"use client";

import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { useDebouncedCallback } from "../../hooks";
import { Button } from "../ui/button";
import { Option } from "../../types";
import { Input } from "../ui/input";
import { cn } from "../../lib";

interface AsyncSelectProps {
  /** Current options for the active search — fetched by the app (useApi). */
  options: Option[];
  onChange: (value: string) => void;
  /** Fired (debounced) when the search input changes; drive your query with it. */
  onSearchChange?: (query: string) => void;
  loading?: boolean;
  addLabel?: string;
  disabled?: boolean;
  displayValue?: string;
  error?: string;
  onAdd?: () => void;
  placeholder?: string;
  value?: string;
}

export const AsyncSelect = ({
  options,
  onChange,
  onSearchChange,
  loading = false,
  addLabel = "Add new",
  disabled,
  displayValue,
  error,
  onAdd,
  placeholder,
  value,
}: AsyncSelectProps) => {
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const flush = useDebouncedCallback((q: string) => onSearchChange?.(q), 300);

  const handleSearch = (q: string) => {
    setSearch(q);
    flush(q);
  };

  const handleClose = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setSearch("");
      onSearchChange?.("");
    }
  };

  // Keep showing the known label while options haven't loaded yet
  const selectedOption =
    options.find((o) => o.value === value) ??
    (value && displayValue ? { value, label: displayValue } : undefined);

  const handleSelect = (optValue: string) => {
    onChange(optValue === value ? "" : optValue);
    setOpen(false);
    setSearch("");
    onSearchChange?.("");
  };

  return (
    <Popover open={open} onOpenChange={handleClose}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between font-normal",
            !selectedOption && "text-muted-foreground",
            error && "border-destructive",
          )}
        >
          <span className="truncate">{selectedOption?.label ?? placeholder ?? t("select")}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              className="h-8 pl-8 text-sm"
              placeholder={t("search")}
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="max-h-52 overflow-y-auto overscroll-contain p-1">
          {loading ? (
            <p className="text-muted-foreground py-4 text-center text-xs">{t("loading")}</p>
          ) : options.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-xs">{t("noResultsFound")}</p>
          ) : (
            options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  "hover:bg-accent flex w-full items-center gap-2 rounded-xs px-2 py-1.5 text-sm transition-colors",
                  opt.value === value && "bg-accent",
                )}
              >
                <Check
                  className={cn(
                    "size-3.5 shrink-0",
                    opt.value === value ? "opacity-100" : "opacity-0",
                  )}
                />
                <span className="truncate">{opt.label}</span>
              </button>
            ))
          )}
        </div>
        {onAdd && (
          <div className="border-t p-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onAdd();
              }}
              className="text-primary hover:bg-accent flex w-full items-center gap-2 rounded-xs px-2 py-1.5 text-sm transition-colors"
            >
              <Plus className="size-3.5 shrink-0" />
              {addLabel}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};
