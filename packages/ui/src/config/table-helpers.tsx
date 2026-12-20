import type { ColumnDef, Row, RowData } from "@tanstack/react-table";
import { MoreVertical, type LucideIcon } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Fragment } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { ColumnsWithRowClick, DataTableFeatures } from "../components/shared";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui";
import { formatInitials } from "../lib/string";
import { Checkbox } from "../components/ui";
import { Button } from "../components/ui";
import { cn } from "../lib";

export type Column<T extends RowData> = ColumnDef<DataTableFeatures, T, unknown>;

export type TableActionVariant =
  "amber" | "default" | "destructive" | "info" | "success" | "warning";

const variants: Record<TableActionVariant, string> = {
  amber: "text-amber-soft-foreground hover:bg-amber-soft",
  default: "text-foreground-muted hover:text-foreground hover:bg-muted",
  destructive: "text-danger hover:bg-danger-soft",
  info: "text-info hover:bg-info-soft",
  success: "text-success hover:bg-success-soft",
  warning: "text-warning hover:bg-warning-soft",
};

export interface TableActionItem<T> {
  label: string;
  icon?: LucideIcon;
  hidden?: boolean | ((args: T) => boolean);
  href?: string | ((args: T) => string);
  onClick?: (args: T) => void;
  variant?: TableActionVariant | (string & {});
}

export interface CreateColumnsProps<T extends object> {
  columns: Column<T>[];
  actions?: (rowItem: T) => TableActionItem<T>[];
  actionColumnId?: string;
  actionColumnHeader?: string;
  onRowClick?: (row: Row<DataTableFeatures, T>) => void;
  selectable?: boolean;
}

const resolve = <T, V>(value: V | ((args: T) => V) | undefined, args: T): V | undefined =>
  typeof value === "function" ? (value as (args: T) => V)(args) : value;

export const RowActions = <T extends object>({
  row,
  items,
}: {
  row: T;
  items: TableActionItem<T>[];
}) => {
  const t = useTranslations("common");
  const visible = items.filter((item) => !resolve(item.hidden, row));
  if (visible.length === 0) return null;

  return (
    <div className="flex justify-end">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={t("rowActions")}>
            <MoreVertical aria-hidden="true" className="size-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-44 gap-0.5 p-1">
          {visible.map((item, index) => {
            const Icon = item.icon;
            const href = resolve(item.href, row);
            const className = cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
              variants[item.variant as TableActionVariant] ?? variants.default,
            );
            const content = (
              <Fragment>
                {Icon && <Icon className="size-4" />}
                {item.label}
              </Fragment>
            );
            return href ? (
              <Link key={index} href={href} className={className}>
                {content}
              </Link>
            ) : (
              <Button
                key={index}
                type="button"
                variant="ghost"
                className={cn(className, "h-auto justify-start font-normal")}
                onClick={() => item.onClick?.(row)}
              >
                {content}
              </Button>
            );
          })}
        </PopoverContent>
      </Popover>
    </div>
  );
};

/** Names the actions column for screen readers; it has no visible heading. */
const ActionsHeader = () => {
  const t = useTranslations("common");
  return <span className="sr-only">{t("rowActions")}</span>;
};

export function createColumns<T extends object>({
  columns,
  actions,
  actionColumnId = "actions",
  actionColumnHeader = "",
  onRowClick,
  selectable,
}: CreateColumnsProps<T>): ColumnsWithRowClick<T> {
  const result: Column<T>[] = [];

  if (selectable) {
    result.push({
      id: "select",
      enableSorting: false,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && undefined)
          }
          onCheckedChange={(checked: boolean) => table.toggleAllPageRowsSelected(checked)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(checked: boolean) => row.toggleSelected(checked)}
        />
      ),
    });
  }

  result.push(...columns);

  if (actions) {
    result.push({
      id: actionColumnId,
      header: actionColumnHeader === "" ? () => <ActionsHeader /> : actionColumnHeader,
      enableSorting: false,
      cell: ({ row }) => <RowActions row={row.original} items={actions(row.original)} />,
    });
  }

  const withRowClick = result as ColumnsWithRowClick<T>;
  withRowClick.onRowClick = onRowClick;
  return withRowClick;
}

export const TextCell = ({ value, className }: { value?: string | null; className?: string }) =>
  value?.trim() ? (
    <div className={className}>{value}</div>
  ) : (
    <div className={cn("text-muted-foreground", className)}>—</div>
  );

export const DateCell = ({
  date,
  className,
}: {
  date: Date | string | null;
  className?: string;
}) => {
  if (!date) return <div className={cn("text-muted-foreground", className)}>—</div>;
  return <div className={className}>{format(new Date(date), "dd/MM/yyyy")}</div>;
};

export const TimeCell = ({
  date,
  className,
}: {
  date: Date | string | null;
  className?: string;
}) => {
  if (!date) return <div className={cn("text-muted-foreground", className)}>—</div>;
  return <div className={className}>{format(new Date(date), "HH:mm")}</div>;
};

export const DateTimeCell = ({
  date,
  className,
}: {
  date: Date | string | null;
  className?: string;
}) => {
  if (!date) return <div className={cn("text-muted-foreground", className)}>—</div>;
  return <div className={className}>{format(new Date(date), "dd/MM/yyyy, HH:mm")}</div>;
};

export const RelativeTimeCell = ({
  date,
  className,
}: {
  date: Date | string | null;
  className?: string;
}) => {
  if (!date) return <div className={cn("text-muted-foreground", className)}>—</div>;
  return (
    <div title={format(new Date(date), "dd/MM/yyyy HH:mm")} className={className}>
      {formatDistanceToNow(new Date(date), { addSuffix: true })}
    </div>
  );
};

export const NumberCell = ({ value }: { value: number }) => {
  return <span>{new Intl.NumberFormat().format(value)}</span>;
};

export const PercentageCell = ({ value, decimals = 1 }: { value: number; decimals?: number }) => {
  return <span>{value.toFixed(decimals)}%</span>;
};

export const ImageCell = ({ alt, name, src }: { alt?: string; name?: string; src?: string }) => {
  return (
    <Avatar className={cn("size-10")}>
      <AvatarImage alt={alt} src={src} />
      <AvatarFallback className={cn("text-sm font-bold")}>{formatInitials(name)}</AvatarFallback>
    </Avatar>
  );
};

export type StatusVariants =
  "amber" | "danger" | "draft" | "info" | "neutral" | "outline" | "success" | "warning";

const STATUS_DEFAULTS: Record<string, StatusVariants> = {
  active: "success",
  approved: "success",
  completed: "success",
  paid: "success",
  published: "success",
  cancelled: "danger",
  failed: "danger",
  rejected: "danger",
  terminated: "danger",
  draft: "draft",
  "in-progress": "warning",
  inactive: "neutral",
  pending: "warning",
  review: "info",
  suspended: "neutral",
};

export const STATUS_STYLES: Record<StatusVariants, string> = {
  amber: "bg-amber-soft text-amber-soft-foreground border-amber-soft-foreground/30",
  danger: "bg-danger-soft text-danger border-danger/30",
  draft: "bg-muted text-muted-foreground border-border",
  info: "bg-info-soft text-info border-info/30",
  neutral: "bg-muted text-muted-foreground border-border",
  outline: "bg-transparent text-foreground border-foreground",
  success: "bg-success-soft text-success border-success/30",
  warning: "bg-warning-soft text-warning border-warning/30",
};

interface StatusCellProps<TStatus extends string> {
  status: TStatus;

  className?: string;
  config?: Partial<Record<TStatus, StatusVariants>>;

  default?: StatusVariants;
}

const toReadableStatus = (status: string): string =>
  status
    .replace(/-/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();

export const StatusCell = <TStatus extends string>({
  status,
  className,
  config,
  default: fallback = "neutral",
}: StatusCellProps<TStatus>) => {
  const map: Record<string, StatusVariants> = config
    ? { ...STATUS_DEFAULTS, ...config }
    : STATUS_DEFAULTS;
  const variant = map[status?.toLowerCase()] ?? fallback;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize",
        STATUS_STYLES[variant],
        className,
      )}
    >
      {status ? toReadableStatus(status) : status}
    </span>
  );
};

export const SerialNumberCell = <T extends RowData>({
  row,
}: {
  row: Row<DataTableFeatures, T>;
}) => <span>{row.index + 1}</span>;
