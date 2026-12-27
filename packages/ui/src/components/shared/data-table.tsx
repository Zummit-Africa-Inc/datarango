"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, SearchX } from "lucide-react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  columnFilteringFeature,
  columnOrderingFeature,
  createFilteredRowModel,
  createSortedRowModel,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type {
  ColumnDef,
  ColumnFiltersState,
  ColumnOrderState,
  Row,
  RowData,
  RowSelectionState,
  SortingState,
  Updater,
} from "@tanstack/react-table";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { EmptyState } from "./empty-state";
import { Pagination } from "./pagination";
import { cn } from "../../lib/utils";
import {
  DataTableHelper,
  type DataTableBulkAction,
  type DataTableFilter,
  type DataTableSort,
  type DataTableToolbar,
} from "./data-table-helpers";

/**
 * The feature set this table registers (v9 requires explicit registration). Exported
 * so callers can type their columns against it: `ColumnDef<typeof dataTableFeatures, Row>`
 * or `createColumnHelper<typeof dataTableFeatures, Row>()`.
 */
export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  rowSelectionFeature,
  columnOrderingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

/**
 * Whether a click or keypress came from something that handles its own activation.
 *
 * Rows carrying an action menu, a selection checkbox or a link would otherwise fire
 * the row handler *as well* — so opening the row menu would also navigate away, and
 * "Delete" would delete and then leave the page. Walking up to the row catches the
 * case where the event target is an icon or span nested inside the real control.
 */
const isInteractiveTarget = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  !!target.closest(
    'button, a, input, select, textarea, label, [role="menuitem"], [role="checkbox"]',
  );

export type DataTableFeatures = typeof dataTableFeatures;

/**
 * A column set that also carries its row-click handler.
 *
 * Row rendering lives here, in {@link DataTable} — a column definition cannot attach
 * a handler to the `<tr>` it is rendered inside. But the natural place to *declare*
 * row behaviour is the column factory, next to the row's action menu and its
 * selection checkbox, so `createColumns` returns the array with the handler attached
 * and {@link DataTable} picks it up. Passing `onRowClick` directly to `DataTable`
 * still wins, for the one-off case.
 *
 * A plain `ColumnDef[]` remains valid — the property is optional.
 */
export type ColumnsWithRowClick<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData,
  unknown
>[] & {
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void;
};

type Features = DataTableFeatures;

/**
 * A column's `meta.className`, put on its header and every cell: how a page
 * hides a column on small screens (`hidden md:table-cell`) or aligns it.
 */
const columnClass = (def: { meta?: unknown }) =>
  (def.meta as { className?: string } | undefined)?.className;

interface Props<TData extends RowData> {
  // A columns array holds columns with heterogeneous value types, so the element
  // `TValue` is `unknown` (matching what `useTable` expects); build them with a
  // `createColumnHelper<typeof dataTableFeatures, TData>()` to keep per-column typing.
  columns: ColumnDef<Features, TData, unknown>[];
  data: TData[];
  total: number;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  page?: number;
  pageSize?: number;
  rowSelection?: RowSelectionState;
  showPageSizeChange?: boolean;
  /**
   * Makes rows clickable — typically to open the record's detail page.
   *
   * Clicks originating from something interactive inside the row (the action menu, a
   * checkbox, a link, a button) are **ignored**: without that, hitting "Delete" in the
   * row menu would also navigate, which is the classic way this feature goes wrong.
   *
   * When provided, rows also become keyboard-operable — focusable, and activated by
   * Enter or Space — because a click handler on a `<tr>` is otherwise unreachable
   * without a mouse.
   */
  onRowClick?: (row: Row<Features, TData>) => void;
  /**
   * What to show when the body has no rows. The default speaks to the *filtered*
   * case ("nothing matches"), which is what a table normally hits: pages branch on
   * a zero-length dataset before they get here and render their own `EmptyState`
   * with the domain's wording and its "create the first one" action.
   */
  empty?: {
    icon?: LucideIcon;
    title?: string;
    description?: string;
    action?: ReactNode;
  };
  toolbar?: DataTableToolbar;
  bulkActions?: DataTableBulkAction<TData>[];
  filters?: DataTableFilter[];
  defaultFilters?: ColumnFiltersState;
  filterValues?: ColumnFiltersState;
  toolbarExtra?: ReactNode;
  onSearch?: (query: string) => void;
  onExport?: (selectedRows: TData[]) => void;
  exporting?: boolean;
  onImport?: () => void;
  onFilter?: (filters: ColumnFiltersState) => void;
  filtersActive?: boolean;
  onClearFilters?: () => void;
  sortable?: boolean;
  defaultSort?: DataTableSort;
  sort?: DataTableSort | null;
  onSortChange?: (sort: DataTableSort | null) => void;
  title?: string;
  onSelectionChange?: (selectedRows: TData[]) => void;
}

export const DataTable = <TData extends RowData>({
  columns,
  data,
  total,
  onPageChange,
  onPageSizeChange,
  page = 1,
  pageSize = 10,
  showPageSizeChange = true,
  onRowSelectionChange,
  rowSelection: externalRowSelection,
  onRowClick,
  empty,
  toolbar,
  bulkActions,
  filters,
  defaultFilters,
  filterValues,
  toolbarExtra,
  onSearch,
  onExport,
  exporting,
  onImport,
  onFilter,
  filtersActive,
  onClearFilters,
  sortable,
  defaultSort,
  sort,
  onSortChange,
  title,
  onSelectionChange,
}: Props<TData>) => {
  const t = useTranslations("common");
  // An explicit prop beats whatever `createColumns` attached, so a page can override
  // the factory's default for one table without rebuilding its columns.
  const handleRowClick = onRowClick ?? (columns as Partial<ColumnsWithRowClick<TData>>).onRowClick;

  const [internalFilters, setInternalFilters] = useState<ColumnFiltersState>(defaultFilters ?? []);
  const columnFilters = filterValues ?? internalFilters;
  const setColumnFilters = (next: ColumnFiltersState) => {
    if (filterValues === undefined) setInternalFilters(next);
  };
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([]);
  const [internalSorting, setInternalSorting] = useState<SortingState>(
    defaultSort ? [defaultSort] : [],
  );
  const controlledSort = sort !== undefined;
  const sorting = controlledSort ? (sort ? [sort] : []) : internalSorting;
  const [internalRowSelection, setInternalRowSelection] = useState<RowSelectionState>({});

  const rowSelection = externalRowSelection ?? internalRowSelection;

  const handleRowSelectionChange = (updaterOrValue: Updater<RowSelectionState>) => {
    const next =
      typeof updaterOrValue === "function" ? updaterOrValue(rowSelection) : updaterOrValue;
    if (onRowSelectionChange) onRowSelectionChange(next);
    else setInternalRowSelection(next);
  };

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    state: { columnOrder, rowSelection, sorting },
    onColumnOrderChange: setColumnOrder,
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      if (!controlledSort) setInternalSorting(next);
      onSortChange?.(next[0] ? { id: next[0].id, desc: next[0].desc } : null);
    },
    onRowSelectionChange: handleRowSelectionChange,
    enableSorting: !!sortable || !!onSortChange,
    manualSorting: !!onSortChange,
    enableMultiSort: false,
    enableSortingRemoval: !controlledSort,
    sortDescFirst: false,
  });

  const selectedRows = table.getSelectedRowModel().rows.map((row) => row.original);

  useEffect(() => {
    onSelectionChange?.(selectedRows);
  }, [rowSelection, onSelectionChange]);

  const setFilterValues = (next: ColumnFiltersState) => {
    setColumnFilters(next);
    onFilter?.(next);
  };

  const sortOptions =
    sortable || onSortChange
      ? table
          .getAllLeafColumns()
          .filter((column) => column.getCanSort())
          .flatMap((column) => [
            { value: `${column.id}:asc`, label: `${column.id} (ascending)` },
            { value: `${column.id}:desc`, label: `${column.id} (descending)` },
          ])
      : undefined;

  const hasToolbar = !!(
    title ||
    toolbar?.search ||
    toolbar?.filter ||
    toolbar?.export ||
    toolbar?.import ||
    toolbarExtra ||
    (selectedRows.length > 0 && bulkActions?.length)
  );

  return (
    <div className="w-full rounded-lg border">
      {hasToolbar && (
        <DataTableHelper
          bulkActions={bulkActions}
          selectedRows={selectedRows}
          dataEmpty={data.length === 0}
          isExporting={exporting}
          filters={filters}
          filterValues={columnFilters}
          onFilterChange={setFilterValues}
          onFiltersClear={onClearFilters}
          onExport={onExport}
          onImport={onImport}
          onSearch={onSearch}
          toolbar={toolbar}
          toolbarExtra={toolbarExtra}
          title={title}
          sort={sorting[0] ? { id: sorting[0].id, desc: sorting[0].desc } : null}
          sortOptions={sortOptions}
          onSortChange={onSortChange}
          filtersActive={filtersActive}
        />
      )}
      <Table>
        <TableHeader className="bg-muted rounded-t-lg">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow className="h-11" key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={cn(
                    "text-primary-soft-foreground text-sm font-medium first:rounded-tl-lg last:rounded-tr-lg",
                    columnClass(header.column.columnDef),
                  )}
                >
                  {header.isPlaceholder ? null : header.column.getCanSort?.() ? (
                    <button
                      type="button"
                      className="flex items-center gap-1"
                      onClick={header.column.getToggleSortingHandler?.()}
                    >
                      <table.FlexRender header={header} />
                      {header.column.getIsSorted?.() === "asc" ? (
                        <ArrowUp className="size-3" />
                      ) : header.column.getIsSorted?.() === "desc" ? (
                        <ArrowDown className="size-3" />
                      ) : (
                        <ArrowUpDown className="size-3 opacity-40" />
                      )}
                    </button>
                  ) : header.column.columnDef.header === "" ? (
                    // A column of row buttons has no visible heading; name it for screen readers.
                    <span className="sr-only">{t("rowActions")}</span>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows?.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && "selected"}
                // `text-secondary-200` is not a token; selected rows fell back to default
                // text on a 25% primary wash. A lighter wash keeps contrast intact.
                className={cn(
                  "data-[state=selected]:bg-primary/10 h-14",
                  handleRowClick &&
                    "focus-visible:outline-ring cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2",
                )}
                // Clickable rows stay rows: `role="button"` would hide the cells from
                // table navigation and nest the row's own buttons inside a button.
                // Focus and Enter/Space still open the row.
                {...(handleRowClick
                  ? {
                      tabIndex: 0,
                      onClick: (event: MouseEvent<HTMLTableRowElement>) => {
                        if (!isInteractiveTarget(event.target)) handleRowClick(row);
                      },
                      onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        if (isInteractiveTarget(event.target)) return;
                        // Space would otherwise scroll the page out from under them.
                        event.preventDefault();
                        handleRowClick(row);
                      },
                    }
                  : {})}
              >
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn("whitespace-nowrap", columnClass(cell.column.columnDef))}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow className="hover:bg-transparent">
              {/* `p-0` so the state owns its own padding — the cell's default inset
                  would push the block off-centre inside the table. */}
              <TableCell colSpan={columns.length} className="p-0">
                <EmptyState
                  variant="inline"
                  icon={empty?.icon ?? SearchX}
                  title={empty?.title ?? t("noResults")}
                  description={empty?.description ?? t("noResultsBody")}
                  action={empty?.action}
                />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {total > pageSize && (
        <div className="border-t">
          <Pagination
            className="px-3 py-2"
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            showPageSizeChange={showPageSizeChange}
          />
        </div>
      )}
    </div>
  );
};
