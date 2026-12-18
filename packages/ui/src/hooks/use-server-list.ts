"use client";

import { useEffect, useMemo, useState } from "react";

import type { DataTableFilter, DataTableSort } from "../components/shared/data-table-helpers";

type ColumnFilter = { id: string; value: unknown };

const day = (value: unknown): string | undefined => {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return undefined;
  // The calendar day the user picked, in their own time zone.
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export interface ServerListOptions {
  /** Rows per page. */
  pageSize?: number;
  /** The table's starting sort; omitted means the server's own order. */
  defaultSort?: DataTableSort | null;
  /** Label of the date-range filter (sent as `from`/`to`); omit for none. */
  dateLabel?: string;
  /** More filters for the table's filter panel; their values come back in `filters`. */
  filters?: DataTableFilter[];
  /** Debounce for the search box, in ms. */
  searchDelay?: number;
  /** Placeholder for the search box; omit to have no search box. */
  searchPlaceholder?: string;
}

/**
 * Search, sort, a date range and paging for a list the server filters and
 * sorts (§lists). `params` goes to the list query and to its CSV export;
 * `table` spreads onto `<DataTable>`.
 * @example
 * const list = useServerList({ dateLabel: "Created" });
 * const { data } = useThings(list.params);
 * <DataTable {...list.table} data={data.items} total={data.total} columns={columns} />
 */
export const useServerList = ({
  pageSize = 25,
  defaultSort = null,
  dateLabel,
  filters: extraFilters = [],
  searchDelay = 300,
  searchPlaceholder,
}: ServerListOptions = {}) => {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<DataTableSort | null>(defaultSort);
  const [filterValues, setFilterValues] = useState<ColumnFilter[]>([]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), searchDelay);
    return () => clearTimeout(timer);
  }, [input, searchDelay]);

  // Any change to what is shown starts again at page 1.
  useEffect(() => setPage(1), [search, sort, filterValues]);

  const range = filterValues.find((f) => f.id === "date")?.value as
    { from?: Date; to?: Date } | undefined;

  const filters = useMemo<DataTableFilter[]>(
    () => [
      ...(dateLabel ? [{ key: "date", label: dateLabel, type: "date-range" as const }] : []),
      ...extraFilters,
    ],
    [dateLabel, JSON.stringify(extraFilters.map((f) => f.key))],
  );

  const values = useMemo(
    () =>
      Object.fromEntries(filterValues.filter((f) => f.id !== "date").map((f) => [f.id, f.value])),
    [filterValues],
  );

  const params = useMemo(
    () => ({
      q: search || undefined,
      sort: sort ? `${sort.desc ? "-" : ""}${sort.id}` : undefined,
      from: day(range?.from),
      to: day(range?.to),
      page,
      pageSize,
    }),
    [search, sort, range?.from, range?.to, page, pageSize],
  );

  return {
    params,
    /** Values of the extra filters, by key. */
    values,
    search,
    page,
    setPage,
    table: {
      onSearch: setInput,
      sort,
      onSortChange: setSort,
      filters: filters.length ? filters : undefined,
      filterValues,
      onFilter: setFilterValues,
      onClearFilters: () => setFilterValues([]),
      toolbar: {
        search: searchPlaceholder ? { placeholder: searchPlaceholder } : false,
        filter: filters.length > 0,
      },
      page,
      pageSize,
      onPageChange: setPage,
      showPageSizeChange: false,
    },
  };
};
