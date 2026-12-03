"use client";

import { RefreshCw, X } from "lucide-react";
import Image from "next/image";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  Rectangle,
  XAxis,
  type BarShapeProps,
} from "recharts";

import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "../ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "../ui/card";
import { ScrollArea } from "./scroll-area";
import { Statistics } from "./statistics";
import { Button } from "../ui/button";
import { cn } from "../../lib";
import type {
  ActivitiesWidget,
  AdvertsWidget,
  ChartWidget,
  DataWidget,
  DocumentListWidget,
  EventsWidget,
  ExpensesStatsWidget,
  NewsWidget,
  StatisticsWidget,
  TableWidget,
  WidgetConfig,
} from "../../types";

function StatisticsBody({ widget }: { widget: StatisticsWidget }) {
  return (
    <div className="grid grid-cols-2 gap-4 @xl:grid-cols-4">
      {widget.data.map((stat) => (
        <Statistics
          key={stat.label}
          label={stat.label}
          value={String(stat.value)}
          delta={
            stat.change !== undefined ? `${stat.change > 0 ? "+" : ""}${stat.change}%` : undefined
          }
        />
      ))}
    </div>
  );
}

function chartConfigFrom(series: ChartWidget["data"]["series"]): ChartConfig {
  return Object.fromEntries(
    series.map((s, i) => [s.name, { label: s.name, color: seriesColor(s, i) }]),
  );
}

/**
 * A series' own colour, else its palette slot. Used directly rather than through
 * `--color-<name>`: a name with a space ("In progress") is not a valid custom property.
 */
const seriesColor = (s: ChartWidget["data"]["series"][number], i: number) =>
  s.color ?? `var(--chart-${(i % 5) + 1})`;

/** Pie and donut slices take the chart palette in order; bars and lines colour by series. */
const sliceColor = (i: number) => `var(--chart-${(i % 5) + 1})`;

/** A label's own colour when the widget sets one, otherwise the palette slot. */
const labelColor = (widget: ChartWidget, label: string, i: number) =>
  widget.data.colors?.[label] ?? sliceColor(i);

/** A pie has no axis to read, so its slices are named underneath. */
function SliceLegend({ widget }: { widget: ChartWidget }) {
  const values = widget.data.series[0]?.data ?? [];

  return (
    <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
      {widget.data.labels.map((label, i) => (
        <li key={label} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-xs"
            style={{ background: labelColor(widget, label, i) }}
          />
          <span className="text-foreground-muted">{label}</span>
          <span className="tabular-nums">{values[i] ?? 0}</span>
        </li>
      ))}
    </ul>
  );
}

function ChartBody({ widget }: { widget: ChartWidget }) {
  const isPie = widget.chartType === "pie" || widget.chartType === "donut";
  return (
    <>
      <ChartPlot widget={widget} />
      {isPie && <SliceLegend widget={widget} />}
      {!isPie && widget.data.series.length > 1 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
          {widget.data.series.map((s, i) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs" style={{ background: seriesColor(s, i) }} />
              <span className="text-foreground-muted">{s.name}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ChartPlot({ widget }: { widget: ChartWidget }) {
  const { labels, series } = widget.data;
  const config = chartConfigFrom(series);
  const rows = labels.map((label, i) => {
    const row: Record<string, string | number> = { label };
    series.forEach((s) => {
      row[s.name] = s.data[i] ?? 0;
    });
    return row;
  });

  const empty = series.every((s) => s.data.every((v) => !v));
  const isPie = widget.chartType === "pie" || widget.chartType === "donut";

  return (
    <div className="relative">
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        {isPie && empty ? (
          // Nothing to slice: a muted ring keeps the chart's shape instead of a blank card.
          <PieChart>
            <Pie
              data={[{ label: "none", value: 1, fill: "var(--chart-muted)" }]}
              dataKey="value"
              nameKey="label"
              innerRadius={widget.chartType === "donut" ? 75 : 0}
              isAnimationActive={false}
            />
          </PieChart>
        ) : widget.chartType === "bar" ? (
          <BarChart data={rows}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            {series.map((s, i) => (
              <Bar
                key={s.name}
                dataKey={s.name}
                fill={seriesColor(s, i)}
                radius={4}
                shape={(props: BarShapeProps) => (
                  <Rectangle
                    {...props}
                    fill={widget.data.colors?.[String(props.payload?.label)] ?? props.fill}
                  />
                )}
              />
            ))}
          </BarChart>
        ) : widget.chartType === "area" ? (
          <AreaChart data={rows}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            {series.map((s, i) => (
              <Area
                key={s.name}
                dataKey={s.name}
                fill={seriesColor(s, i)}
                stroke={seriesColor(s, i)}
              />
            ))}
          </AreaChart>
        ) : widget.chartType === "pie" || widget.chartType === "donut" ? (
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey="label" hideLabel />} />
            <Pie
              data={rows.map((row, i) => ({
                ...row,
                fill: labelColor(widget, String(row.label), i),
              }))}
              dataKey={series[0]?.name ?? "value"}
              nameKey="label"
              innerRadius={widget.chartType === "donut" ? 75 : 0}
            />
          </PieChart>
        ) : (
          <LineChart data={rows}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            {series.map((s, i) => (
              <Line key={s.name} dataKey={s.name} stroke={seriesColor(s, i)} dot={false} />
            ))}
          </LineChart>
        )}
      </ChartContainer>
      {empty && widget.emptyMessage && (
        <p className="text-muted-foreground pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-xs">
          {widget.emptyMessage}
        </p>
      )}
    </div>
  );
}

function TableBodyWidget({ widget }: { widget: TableWidget }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {widget.columns.map((col) => (
            <TableHead key={col.key}>{col.label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {widget.rows.length === 0 && (
          <TableRow>
            <TableCell
              colSpan={widget.columns.length}
              className="text-muted-foreground py-6 text-center text-xs whitespace-normal"
            >
              {widget.emptyMessage ?? "Nothing here yet."}
            </TableCell>
          </TableRow>
        )}
        {widget.rows.map((row, i) => (
          <TableRow key={i}>
            {widget.columns.map((col) => (
              <TableCell key={col.key}>{String(row[col.key] ?? "")}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function DocumentListBody({ widget }: { widget: DocumentListWidget }) {
  return (
    <ul className="divide-y">
      {widget.documents.map((doc) => (
        <li key={doc.id}>
          <a
            href={doc.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between py-2 text-sm hover:underline"
          >
            <span>{doc.name}</span>
            <span className="text-muted-foreground text-xs">
              {new Date(doc.updatedAt).toLocaleDateString()}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function ExpensesStatsBody({ widget }: { widget: ExpensesStatsWidget }) {
  return (
    <div className="space-y-4">
      <Statistics
        label={`${widget.periodStart} – ${widget.periodEnd}`}
        value={`${widget.currency} ${widget.totalAmount.toLocaleString()}`}
      />
      <ul className="space-y-2">
        {widget.categories.map((cat) => (
          <li key={cat.category} className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{cat.category}</span>
            <span className="font-medium">
              {cat.currency} {cat.amount.toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DataBody({ widget }: { widget: DataWidget }) {
  switch (widget.dataType) {
    case "statistics":
      return <StatisticsBody widget={widget} />;
    case "chart":
      return <ChartBody widget={widget} />;
    case "table":
      return <TableBodyWidget widget={widget} />;
    case "document-list":
      return <DocumentListBody widget={widget} />;
    case "expenses-stats":
      return <ExpensesStatsBody widget={widget} />;
  }
}

function NewsBody({ widget }: { widget: NewsWidget }) {
  return (
    <ScrollArea orientation="horizontal">
      <div className="flex gap-4">
        {widget.items.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="w-64 shrink-0 space-y-2 rounded-xs border p-3"
          >
            {item.imageUrl && (
              <div className="relative h-32 w-full">
                <Image
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-32 w-full rounded object-cover"
                  fill
                  sizes="100%"
                />
              </div>
            )}
            <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
            <p className="text-muted-foreground text-xs">{item.publishedAt}</p>
          </a>
        ))}
      </div>
    </ScrollArea>
  );
}

function EventsBody({ widget }: { widget: EventsWidget }) {
  return (
    <ul className="space-y-3">
      {widget.items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-medium">{item.title}</p>
            {item.location && <p className="text-muted-foreground text-xs">{item.location}</p>}
          </div>
          <span className="text-muted-foreground text-xs whitespace-nowrap">{item.startsAt}</span>
        </li>
      ))}
    </ul>
  );
}

function AdvertsBody({ widget }: { widget: AdvertsWidget }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {widget.items.map((item) => (
        <a
          href={item.linkUrl}
          className="relative block h-42 w-full overflow-hidden rounded-xs border"
          key={item.id}
          rel="noreferrer"
          target="_blank"
        >
          <Image
            src={item.imageUrl}
            alt={item.title ?? ""}
            className="h-24 w-full object-cover"
            fill
            sizes="100%"
          />
        </a>
      ))}
    </div>
  );
}

function ActivitiesBody({ widget }: { widget: ActivitiesWidget }) {
  return (
    <ul className="space-y-3">
      {widget.items.map((item) => (
        <li key={item.id} className="text-sm">
          <span className="font-medium">{item.actor}</span>{" "}
          <span className="text-muted-foreground">{item.action}</span>
          {item.target && <span className="font-medium"> {item.target}</span>}
          <p className="text-muted-foreground text-xs">{item.timestamp}</p>
        </li>
      ))}
    </ul>
  );
}

export const WidgetRenderer = ({
  widget,
  loading,
  error,
  onRefresh,
  onRemove,
  className,
}: WidgetConfig) => {
  return (
    <Card className={cn("@container/card", className)}>
      <CardHeader>
        <CardTitle>{widget.name}</CardTitle>
        {(onRefresh || onRemove) && (
          <CardAction className="flex gap-1">
            {onRefresh && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onRefresh}
                aria-label="Refresh widget"
              >
                <RefreshCw className={cn(loading && "animate-spin")} />
              </Button>
            )}
            {onRemove && (
              <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label="Remove widget">
                <X />
              </Button>
            )}
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-destructive text-sm">{error}</p>
        ) : loading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : widget.type === "data" ? (
          <DataBody widget={widget} />
        ) : widget.type === "news" ? (
          <NewsBody widget={widget} />
        ) : widget.type === "events" ? (
          <EventsBody widget={widget} />
        ) : widget.type === "adverts" ? (
          <AdvertsBody widget={widget} />
        ) : (
          <ActivitiesBody widget={widget} />
        )}
      </CardContent>
    </Card>
  );
};
