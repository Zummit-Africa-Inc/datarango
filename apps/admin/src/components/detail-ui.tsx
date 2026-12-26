"use client";

import { ArrowUpRight, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Button, cn } from "@datarango/ui";

/** The page around one record: where it sits, then its header and tabs. */
export const DetailPage = ({
  parent,
  name,
  children,
}: {
  parent: { label: string; href: string };
  /** What the record is called; empty while it loads. */
  name?: string;
  children: ReactNode;
}) => (
  <div className="flex w-full flex-1 flex-col space-y-6">
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      <Link href={parent.href} className="text-muted-foreground hover:text-foreground shrink-0">
        {parent.label}
      </Link>
      {name && (
        <>
          <ChevronRight aria-hidden="true" className="text-muted-foreground size-4 shrink-0" />
          <span aria-current="page" className="text-foreground truncate font-medium">
            {name}
          </span>
        </>
      )}
    </nav>
    {children}
  </div>
);

/** A titled card. `href` adds the arrow that opens the full version. */
export const InfoCard = ({
  title,
  icon: Icon,
  description,
  action,
  href,
  onOpen,
  openLabel,
  className,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  description?: ReactNode;
  action?: ReactNode;
  href?: string;
  /** Opens the full version on this page, e.g. another tab. */
  onOpen?: () => void;
  /** What the arrow opens, for screen readers. */
  openLabel?: string;
  className?: string;
  children?: ReactNode;
}) => (
  <section className={cn("border-border bg-card min-w-0 rounded-xs border p-5", className)}>
    <header className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-foreground flex items-center gap-2 text-sm font-medium">
          {Icon && <Icon aria-hidden="true" className="text-muted-foreground size-4 shrink-0" />}
          {title}
        </h2>
        {description && <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>}
      </div>
      {action}
      {href && (
        <Button asChild size="icon-sm" variant="ghost">
          <Link href={href} aria-label={openLabel ?? `Open ${title.toLowerCase()}`}>
            <ArrowUpRight />
          </Link>
        </Button>
      )}
      {onOpen && (
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={onOpen}
          aria-label={openLabel ?? `Open ${title.toLowerCase()}`}
        >
          <ArrowUpRight />
        </Button>
      )}
    </header>
    {children}
  </section>
);

export interface Stat {
  label: string;
  value: ReactNode;
  hint?: string;
}

/** Key figures side by side in one bordered strip. */
export const StatStrip = ({ stats, className }: { stats: Stat[]; className?: string }) => (
  <dl
    className={cn(
      "border-border bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xs border sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]",
      className,
    )}
  >
    {stats.map((s) => (
      <div key={s.label} className="bg-card p-4">
        <dt className="text-muted-foreground text-xs">{s.label}</dt>
        <dd className="font-display text-foreground mt-1 text-xl font-semibold tabular-nums">
          {s.value}
        </dd>
        {s.hint && <dd className="text-muted-foreground mt-0.5 text-xs">{s.hint}</dd>}
      </div>
    ))}
  </dl>
);

/** The header card for anything that isn't a person: a picture or icon, a name, badges and actions. */
export const RecordHeader = ({
  media,
  title,
  subtitle,
  badges,
  actions,
  children,
}: {
  media?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) => (
  <header className="border-border bg-card space-y-5 rounded-xs border p-5">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-1 basis-80 items-start gap-4">
        {media}
        <div className="min-w-0">
          <h1 className="font-display text-foreground text-2xl font-semibold tracking-tight break-words">
            {title}
          </h1>
          {subtitle && <div className="text-muted-foreground mt-0.5 text-sm">{subtitle}</div>}
          {badges && <div className="mt-2 flex flex-wrap gap-1.5">{badges}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    {children}
  </header>
);

/** A square picture, or an icon on a tint when there is none. */
export const RecordMedia = ({ src, icon: Icon }: { src?: string | null; icon: LucideIcon }) =>
  src ? (
    // eslint-disable-next-line @next/next/no-img-element -- any host the owner chose
    <img
      src={src}
      alt=""
      className="border-border size-16 shrink-0 rounded-xs border object-cover"
    />
  ) : (
    <span className="bg-primary-soft text-primary-soft-foreground grid size-16 shrink-0 place-items-center rounded-xs">
      <Icon aria-hidden="true" className="size-7" strokeWidth={1.5} />
    </span>
  );

/** Muted one-liner for an empty card or a part that didn't load. */
export const Muted = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground text-sm">{children}</p>
);

/** Date and time, for logs. */
export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : undefined;

/** "module_exercise" or "moduleExercise" as "Module exercise". */
export const humanize = (value: string) => {
  const words = value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
