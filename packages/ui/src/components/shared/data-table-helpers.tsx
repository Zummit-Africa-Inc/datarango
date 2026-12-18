"use client";

import { ChangeEvent, ReactNode, useEffect, useState } from "react";
import type { ColumnFiltersState } from "@tanstack/react-table";
import { Download, Loader2, Upload, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useDebouncedCallback } from "../../hooks";
import { DatePicker } from "./date-picker";
import { Option } from "../../types";
import { cn } from "../../lib";
import {
  Button,
  Checkbox,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui";

type ChoiceFilter = {
  key: string;
  label: string;
  type?: "radio" | "checkbox" | "select";
  options: Option[];
  placeholder?: string;
};

type DateFilter = {
  key: string;
  label: string;
  type: "date";
  placeholder?: string;
};

type DateRangeFilter = {
  key: string;
  label: string;
  type: "date-range";
  placeholderFrom?: string;
  placeholderTo?: string;
};

type NumberRangeFilter = {
  key: string;
  label: string;
  type: "number-range";
  placeholderMin?: string;
  placeholderMax?: string;
};

type TextFilter = {
  key: string;
  label: string;
  type: "text";
  placeholder?: string;
};

type CustomFilter = {
  key: string;
  label: string;
  type: "custom";
  content: ReactNode;
};

export type DataTableFilter =
  ChoiceFilter | DateFilter | DateRangeFilter | NumberRangeFilter | TextFilter | CustomFilter;

export type DataTableSort = {
  id: string;
  desc: boolean;
};

export interface DataTableBulkAction<TData> {
  label: string;
  onClick: (items: TData[]) => void;
  icon?: LucideIcon;
  variant?: "default" | "outline";
}

type ToolbarItem<TConfig extends object> = boolean | TConfig;

export interface DataTableToolbar {
  export?: ToolbarItem<{ label?: string; component?: ReactNode }>;
  filter?: ToolbarItem<{ component?: ReactNode }>;
  import?: ToolbarItem<{ label?: string; component?: ReactNode }>;
  search?: ToolbarItem<{ placeholder?: string; component?: ReactNode; className?: string }>;
}

const resolveToolbarItem = <TConfig extends object>(item?: ToolbarItem<TConfig>): TConfig | null =>
  item ? (item === true ? ({} as TConfig) : item) : null;

export interface DataTableHelperProps<TData> {
  bulkActions?: DataTableBulkAction<TData>[];
  selectedRows?: TData[];
  dataEmpty?: boolean;
  isExporting?: boolean;
  filters?: DataTableFilter[];
  filterValues: ColumnFiltersState;
  onFilterChange: (filters: ColumnFiltersState) => void;
  onFiltersClear?: () => void;
  onExport?: (rows: TData[]) => void;
  onImport?: () => void;
  onSearch?: (query: string) => void;
  toolbar?: DataTableToolbar;
  toolbarExtra?: ReactNode;
  title?: string;
  sort?: DataTableSort | null;
  sortOptions?: { value: string; label: string }[];
  onSortChange?: (sort: DataTableSort | null) => void;
  query?: string;
  onQueryChange?: (query: string) => void;
  filtersActive?: boolean;
}

export const DataTableHelper = <TData,>({
  bulkActions,
  selectedRows = [],
  dataEmpty,
  isExporting,
  filters,
  filterValues,
  onFilterChange,
  onFiltersClear,
  onExport,
  onImport,
  onSearch,
  toolbar,
  toolbarExtra,
  title,
  sort,
  sortOptions,
  onSortChange,
  query: controlledQuery,
  onQueryChange,
  filtersActive,
}: DataTableHelperProps<TData>) => {
  const [internalQuery, setInternalQuery] = useState("");
  const query = controlledQuery ?? internalQuery;
  const t = useTranslations("common");

  const exportItem = resolveToolbarItem(toolbar?.export);
  const filterItem = resolveToolbarItem(toolbar?.filter);
  const importItem = resolveToolbarItem(toolbar?.import);
  const searchItem = resolveToolbarItem(toolbar?.search);

  const debouncedSearch = useDebouncedCallback((next: string) => onSearch?.(next), 300);

  useEffect(() => {
    if (controlledQuery !== undefined) setInternalQuery(controlledQuery);
  }, [controlledQuery]);

  const handleQueryChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setInternalQuery(next);
    onQueryChange?.(next);
    debouncedSearch(next);
  };

  const getValue = (key: string): unknown =>
    filterValues.find((filter) => filter.id === key)?.value;

  const getChoiceValues = (key: string): string[] => {
    const value = getValue(key);
    if (Array.isArray(value))
      return value.filter((item): item is string => typeof item === "string");
    return typeof value === "string" && value ? [value] : [];
  };

  const setChoiceValue = (key: string, value: string, type: ChoiceFilter["type"] = "radio") => {
    const without = filterValues.filter((filter) => filter.id !== key);
    let next: ColumnFiltersState;
    if (type === "checkbox") {
      const current = getChoiceValues(key);
      const updated = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      next = updated.length ? [...without, { id: key, value: updated }] : without;
    } else {
      const current = getChoiceValues(key)[0];
      next = current === value ? without : [...without, { id: key, value: [value] }];
    }
    onFilterChange(next);
  };

  const _clearFilter = (key: string) =>
    onFilterChange(filterValues.filter((filter) => filter.id !== key));

  const setFilterValue = (key: string, value: unknown) => {
    const without = filterValues.filter((filter) => filter.id !== key);
    onFilterChange(value === undefined ? without : [...without, { id: key, value }]);
  };

  const clearAll = () => {
    onFilterChange([]);
    setInternalQuery("");
    onQueryChange?.("");
    debouncedSearch("");
    onFiltersClear?.();
  };

  const activeFilterCount = filterValues.length + (filtersActive ? 1 : 0);
  const anyFilterActive = activeFilterCount > 0 || query.trim().length > 0;

  const filterFields = (
    <div className="space-y-3">
      {filters?.map((filter) => (
        <div key={filter.key} className="space-y-1.5">
          <p className="text-xs font-medium">{filter.label}</p>
          {filter.type === "select" ? (
            <Select
              value={getChoiceValues(filter.key)[0] ?? ""}
              onValueChange={(value) => setChoiceValue(filter.key, value, "select")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={filter.placeholder ?? t("select")} />
              </SelectTrigger>
              <SelectContent>
                {filter.options.map((option) => (
                  <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : filter.type === "checkbox" ? (
            <div className="flex flex-wrap items-center gap-3">
              {filter.options.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 text-xs"
                >
                  <Checkbox
                    checked={getChoiceValues(filter.key).includes(option.value)}
                    onCheckedChange={() => setChoiceValue(filter.key, option.value, "checkbox")}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          ) : filter.type === "text" ? (
            <Input
              value={
                typeof getValue(filter.key) === "string" ? (getValue(filter.key) as string) : ""
              }
              placeholder={filter.placeholder ?? t("search")}
              onChange={(event) =>
                setFilterValue(
                  filter.key,
                  event.target.value.trim() ? event.target.value : undefined,
                )
              }
            />
          ) : filter.type === "number-range" ? (
            (() => {
              const value =
                (getValue(filter.key) as { min?: string; max?: string } | undefined) ?? {};
              return (
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={value.min ?? ""}
                    placeholder={filter.placeholderMin ?? t("min")}
                    onChange={(event) =>
                      setFilterValue(
                        filter.key,
                        event.target.value || value.max
                          ? { min: event.target.value, max: value.max }
                          : undefined,
                      )
                    }
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={value.max ?? ""}
                    placeholder={filter.placeholderMax ?? t("max")}
                    onChange={(event) =>
                      setFilterValue(
                        filter.key,
                        value.min || event.target.value
                          ? { min: value.min, max: event.target.value }
                          : undefined,
                      )
                    }
                  />
                </div>
              );
            })()
          ) : filter.type === "date" ? (
            <DatePicker
              onSelect={(date) => setFilterValue(filter.key, date)}
              selected={getValue(filter.key) as Date | undefined}
              placeholder={filter.placeholder}
            />
          ) : filter.type === "date-range" ? (
            (() => {
              const value = (getValue(filter.key) as { from?: Date; to?: Date } | undefined) ?? {};
              return (
                <div className="grid grid-cols-2 gap-2">
                  <DatePicker
                    onSelect={(from) =>
                      setFilterValue(
                        filter.key,
                        from || value.to ? { from, to: value.to } : undefined,
                      )
                    }
                    selected={value.from}
                    placeholder={filter.placeholderFrom ?? t("from")}
                  />
                  <DatePicker
                    onSelect={(to) =>
                      setFilterValue(
                        filter.key,
                        value.from || to ? { from: value.from, to } : undefined,
                      )
                    }
                    selected={value.to}
                    placeholder={filter.placeholderTo ?? t("to")}
                  />
                </div>
              );
            })()
          ) : filter.type === "custom" ? (
            filter.content
          ) : (
            <RadioGroup
              value={getChoiceValues(filter.key)[0] ?? ""}
              onValueChange={(value) => setChoiceValue(filter.key, value, "radio")}
              className="flex flex-wrap items-center gap-3"
            >
              {filter.options.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 text-xs"
                >
                  <RadioGroupItem id={`${filter.key}-${option.value}`} value={option.value} />
                  {option.label}
                </label>
              ))}
            </RadioGroup>
          )}
        </div>
      ))}
    </div>
  );

  const filterButton =
    filterItem &&
    (filterItem.component ?? (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="gap-2">
            {t("filters")}
            {activeFilterCount > 0 && (
              <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80">
          {filterFields}
          {activeFilterCount > 0 && (
            <Button variant="ghost" className="mt-3 w-full" onClick={() => onFilterChange([])}>
              {t("clearFilters")}
            </Button>
          )}
        </PopoverContent>
      </Popover>
    ));

  const searchEl =
    searchItem &&
    (searchItem.component ?? (
      <Input
        type="search"
        className={cn("max-w-72", searchItem.className)}
        placeholder={searchItem.placeholder ?? t("search")}
        value={query}
        onChange={handleQueryChange}
      />
    ));

  const bulkButtons = selectedRows.length
    ? bulkActions?.map((action) => (
        <Button
          key={action.label}
          variant={action.variant ?? "outline"}
          onClick={() => action.onClick(selectedRows)}
        >
          {action.icon && <action.icon className="size-3" />}
          {action.label}
        </Button>
      ))
    : null;

  const importButton =
    importItem &&
    (importItem.component ?? (
      <Button variant="outline" onClick={onImport}>
        <Download className="size-3" />
        {importItem.label ?? t("import")}
      </Button>
    ));

  const exportButton =
    exportItem &&
    (exportItem.component ?? (
      <Button
        variant="outline"
        onClick={() => onExport?.(selectedRows)}
        disabled={dataEmpty || isExporting}
      >
        {isExporting ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}
        {exportItem.label ?? t("export")}
      </Button>
    ));

  const clearButton = anyFilterActive && (
    <Button variant="ghost" size="sm" onClick={clearAll}>
      <X className="size-3" />
      {t("clearFilters")}
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
      {title ? <div className="min-w-fit text-sm font-medium">{title}</div> : searchEl}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {title && searchEl}
        {bulkButtons}
        {clearButton}
        {filterButton}
        {sortOptions && onSortChange && (
          <Select
            value={sort ? `${sort.id}:${sort.desc ? "desc" : "asc"}` : ""}
            onValueChange={(value) => {
              if (!value) return;
              const separator = value.lastIndexOf(":");
              onSortChange({
                id: value.slice(0, separator),
                desc: value.slice(separator + 1) === "desc",
              });
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder={t("sort")} />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {toolbarExtra}
        {importButton}
        {exportButton}
      </div>
    </div>
  );
};
