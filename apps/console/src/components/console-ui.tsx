"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ArrowLeft, Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Button, Label, cn, useFormatMoney } from "@datarango/ui";

/**
 * Shared pieces for the console's list and form screens, in the admin app's
 * style: hairline cards, tables inside a bordered card, notices for empty and
 * not-allowed states.
 */

export const Notice = ({
  title,
  body,
  icon,
  action,
}: {
  title: string;
  body: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) => (
  <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
    {icon}
    <p className="font-display text-foreground mt-3 text-lg">{title}</p>
    <div className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">{body}</div>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

/** A one-line hint above a screen, for the "you can see this but not change it" case. */
export const Callout = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
    <p className="text-foreground font-medium">{title}</p>
    {children && <div className="text-muted-foreground mt-1">{children}</div>}
  </div>
);

export const Permission = ({ name }: { name: string }) => (
  <code className="font-mono text-xs">{name}</code>
);

/** A titled card holding one group of fields. */
export const FormSection = ({
  title,
  description,
  cols = 2,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  cols?: 1 | 2 | 3;
  action?: ReactNode;
  children?: ReactNode;
}) => (
  <section className="border-border bg-card rounded-xs border p-5">
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-foreground text-sm font-medium">{title}</h2>
        {description && <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>}
      </div>
      {action}
    </header>
    {children && (
      <div
        className={cn(
          "grid gap-4",
          cols === 2 && "md:grid-cols-2",
          cols === 3 && "md:grid-cols-2 xl:grid-cols-3",
        )}
      >
        {children}
      </div>
    )}
  </section>
);

export const Field = ({
  label,
  htmlFor,
  hint,
  span,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  span?: "full";
  children: ReactNode;
}) => (
  <div className={cn("space-y-1.5", span === "full" && "md:col-span-full")}>
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
    {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
  </div>
);

/** A labelled switch row: the setting on the left, the control on the right. */
export const ToggleRow = ({
  title,
  description,
  control,
}: {
  title: string;
  description?: ReactNode;
  control: ReactNode;
}) => (
  <div className="flex items-start justify-between gap-6 py-3 md:col-span-full">
    <div className="min-w-0">
      <p className="text-foreground text-sm">{title}</p>
      {description && <p className="text-muted-foreground mt-0.5 text-xs">{description}</p>}
    </div>
    <div className="shrink-0 pt-0.5">{control}</div>
  </div>
);

/** Copies a value, confirming in place rather than with a toast. */
export const CopyButton = ({ value, label }: { value: string; label?: string }) => {
  const t = useTranslations("console.common");
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard can be refused; the value stays selectable on screen.
        }
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? t("copied") : (label ?? t("copy"))}
    </Button>
  );
};

/** A date in the reader's locale; "—" when there is none. */
export const useFormatDate = () => {
  const format = useFormatter();
  return (iso: string | null | undefined) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "medium" }) : "—";
};

/** "3 days ago" for recent dates, the date itself for older ones. */
export const useFormatRelative = () => {
  const t = useTranslations("console.common");
  const formatDate = useFormatDate();
  return (iso: string | null | undefined) => {
    if (!iso) return "—";
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    if (days < 1) return t("today");
    if (days === 1) return t("yesterday");
    if (days < 30) return t("daysAgo", { count: days });
    return formatDate(iso);
  };
};

/** The built-in roles by name; a custom role shows as its owner wrote it. */
export const useRoleLabel = () => {
  const t = useTranslations("console.roleNames");
  return (role: string) =>
    t.has(role as "owner") ? t(role as "owner") : role.charAt(0).toUpperCase() + role.slice(1);
};

/** Case-insensitive match of a search term against any of the given texts. */
export const matches = (term: string, ...texts: (string | null | undefined)[]) => {
  const needle = term.trim().toLowerCase();
  return !needle || texts.some((t) => t?.toLowerCase().includes(needle));
};

/** The numbered steps above a multi-step form. Done steps can be revisited. */
export const Steps = ({
  steps,
  current,
  onGo,
}: {
  steps: string[];
  current: number;
  onGo: (index: number) => void;
}) => (
  <ol className="border-border bg-card grid rounded-xs border sm:grid-flow-col">
    {steps.map((label, index) => {
      const done = index < current;
      const active = index === current;
      return (
        <li
          key={label}
          className="border-border border-b last:border-b-0 sm:border-e sm:border-b-0 sm:last:border-e-0"
        >
          <button
            type="button"
            disabled={index > current}
            onClick={() => onGo(index)}
            aria-current={active ? "step" : undefined}
            className="flex w-full items-center gap-3 px-4 py-3 text-start disabled:cursor-default"
          >
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-xs font-medium",
                active && "border-primary bg-primary text-primary-foreground",
                done && "border-success bg-success-soft text-success",
                !active && !done && "border-border text-muted-foreground",
              )}
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span
              className={cn(
                "text-sm",
                active ? "text-foreground font-medium" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </button>
        </li>
      );
    })}
  </ol>
);

/** A page action that goes back to the list a form came from. */
export const BackButton = ({ href, label }: { href: string; label: string }) => (
  <Button asChild variant="ghost">
    <Link href={href}>
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {label}
    </Link>
  </Button>
);

/** An amount before VAT, saying so where VAT will be added to it: "₦10,000 + 7.5% VAT". */
export const useFormatBeforeVat = () => {
  const t = useTranslations("console.billing");
  const formatMoney = useFormatMoney();
  return (minor: number, currency: string, vatPercent = 0) => {
    const amount = formatMoney(minor, currency);
    return vatPercent > 0 && minor > 0 ? t("plusVat", { amount, percent: vatPercent }) : amount;
  };
};
