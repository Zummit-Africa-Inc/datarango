"use client";

import type { RowData } from "@tanstack/react-table";
import type { ComponentProps, Key, ReactNode } from "react";

import { useClientPage } from "../../hooks/use-client-page";
import { cn } from "../../lib";
import { DataTable } from "./data-table";
import { Pagination } from "./pagination";

/** A `DataTable` for rows that are already in the browser, ten to a page. */
export const PagedTable = <T extends RowData>({
  data,
  pageSize = 10,
  ...props
}: Omit<
  ComponentProps<typeof DataTable<T>>,
  | "data"
  | "total"
  | "page"
  | "pageSize"
  | "onPageChange"
  | "onPageSizeChange"
  | "showPageSizeChange"
> & { data: readonly T[]; pageSize?: number }) => {
  const paged = useClientPage(data, pageSize);
  return <DataTable<T> {...props} data={paged.rows} {...paged.table} />;
};

/** A plain list for items that are already in the browser, ten to a page. */
export const PagedList = <T,>({
  items,
  itemKey,
  children,
  pageSize = 10,
  className,
  pagerClassName,
}: {
  items: readonly T[];
  itemKey: (item: T) => Key;
  /** The inside of each `<li>`. */
  children: (item: T) => ReactNode;
  pageSize?: number;
  className?: string;
  pagerClassName?: string;
}) => {
  const paged = useClientPage(items, pageSize);
  return (
    <div>
      <ul className={cn("divide-border divide-y text-sm", className)}>
        {paged.rows.map((item) => (
          <li key={itemKey(item)} className="py-2.5">
            {children(item)}
          </li>
        ))}
      </ul>
      <Pagination {...paged.table} className={cn("pt-3", pagerClassName)} />
    </div>
  );
};
