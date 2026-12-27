"use client";

import { AlertTriangle, CheckCircle2, CircleHelp, RefreshCw, XCircle } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Button, cn } from "@datarango/ui";

import { useApiStatus, type ApiStatus, type ServiceStatus } from "@/hooks/status";
import {
  allIncidents,
  daySlots,
  overallStatus,
  type DaySlot,
  type Overall,
  type ServiceIncident,
} from "@/lib/status";

const MONTHS = 3;
/** Days drawn on a phone, where three months of bars would be too thin to read. */
const PHONE_DAYS = 30;
const FIRST_INCIDENTS = 10;

interface Props {
  title: string;
}

export const StatusView = ({ title }: Props) => {
  const t = useTranslations("status");
  const format = useFormatter();
  const { data, isError, isPending } = useApiStatus({ months: MONTHS });

  return (
    <main className="container mx-auto max-w-3xl px-4 py-20 lg:py-28">
      <p className="text-primary text-xs font-semibold tracking-widest uppercase">{t("eyebrow")}</p>
      <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight lg:text-6xl">
        {title}
      </h1>
      <p className="text-foreground-muted mt-4 max-w-xl">{t("description")}</p>

      <section
        aria-busy={isPending}
        className="border-border bg-surface mt-10 overflow-hidden rounded-xl border"
      >
        {isPending ? (
          <Skeleton label={t("loading")} />
        ) : (
          <>
            <Banner
              overall={isError || !data ? "unavailable" : overallStatus(data.services)}
              updated={
                data &&
                t("updated", {
                  date: format.dateTime(new Date(data.generatedAt), {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZoneName: "short",
                  }),
                })
              }
            />
            {data && (
              <ul>
                {data.services.map((service) => (
                  <ServiceRow
                    generatedAt={data.generatedAt}
                    from={data.from}
                    key={service.service}
                    service={service}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {data && <Incidents incidents={allIncidents(data.services)} />}
    </main>
  );
};

const OVERALL: Record<Overall, { icon: typeof CheckCircle2; tone: string }> = {
  normal: { icon: CheckCircle2, tone: "text-success" },
  restarting: { icon: RefreshCw, tone: "text-warning" },
  partial: { icon: AlertTriangle, tone: "text-warning" },
  down: { icon: XCircle, tone: "text-danger" },
  unavailable: { icon: CircleHelp, tone: "text-foreground-muted" },
};

const Banner = ({ overall, updated }: { overall: Overall; updated?: string }) => {
  const t = useTranslations("status");
  const { icon: Icon, tone } = OVERALL[overall];
  return (
    <div className="border-border flex items-start gap-3 border-b p-5 sm:p-6">
      <Icon aria-hidden className={cn("mt-0.5 size-6 shrink-0", tone)} />
      <div>
        <p className="font-display text-lg font-semibold sm:text-xl" role="status">
          {t(`overall.${overall}`)}
        </p>
        {updated && <p className="text-foreground-muted mt-1 font-mono text-xs">{updated}</p>}
      </div>
    </div>
  );
};

const PILL: Record<ServiceStatus, string> = {
  healthy: "bg-success-soft text-success",
  restarting: "bg-warning-soft text-warning",
  unhealthy: "bg-danger-soft text-danger",
  unknown: "bg-muted text-foreground-muted",
};

/** Names a service this build has a text for; a newer one shows its id until it does. */
const useServiceName = () => {
  const t = useTranslations("status.services");
  return (service: string) =>
    t.has(`${service}.name` as never) ? t(`${service}.name` as never) : service;
};

const ServiceRow = ({
  service,
  from,
  generatedAt,
}: {
  service: ApiStatus;
  from: string;
  generatedAt: string;
}) => {
  const t = useTranslations("status");
  const format = useFormatter();
  const name = useServiceName()(service.service);
  const about = `services.${service.service}.about` as never;
  const slots = useMemo(
    () => daySlots(from, generatedAt, service.days),
    [from, generatedAt, service.days],
  );

  return (
    <li className="border-border border-b p-5 last:border-b-0 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-base font-medium">{name}</h2>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
            PILL[service.status],
          )}
        >
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {t(`state.${service.status}`)}
        </span>
        <span className="text-foreground-muted ms-auto font-mono text-xs">
          {service.uptimePercent === null
            ? t("noData")
            : t("uptime", {
                percent: format.number(service.uptimePercent, { maximumFractionDigits: 2 }),
              })}
        </span>
      </div>
      {t.has(about) && <p className="text-foreground-muted mt-1 text-sm">{t(about)}</p>}

      <UptimeBars name={name} slots={slots} />

      <div className="text-foreground-subtle mt-2 flex justify-between font-mono text-xs">
        <span className="sm:hidden">{t("daysAgo", { count: PHONE_DAYS - 1 })}</span>
        <span className="hidden sm:inline">{t("daysAgo", { count: slots.length - 1 })}</span>
        <span>{t("today")}</span>
      </div>
    </li>
  );
};

const barColor = ({ day }: DaySlot) =>
  day === null
    ? "bg-border/60"
    : day.downMinutes > 0
      ? "bg-primary"
      : "bg-foreground/25 dark:bg-foreground/35";

/**
 * One bar a day. The details follow the pointer in a single label rather than
 * making every bar a tab stop: the incidents list below says the same to
 * keyboard and screen-reader users.
 */
const UptimeBars = ({ name, slots }: { name: string; slots: DaySlot[] }) => {
  const t = useTranslations("status");
  const format = useFormatter();
  const duration = useDuration();
  const [active, setActive] = useState<{ index: number; x: number } | null>(null);
  const down = slots.filter(({ day }) => day && day.downMinutes > 0).length;
  const shown = active && slots[active.index];

  return (
    <div className="relative mt-4" onPointerLeave={() => setActive(null)}>
      <div
        aria-label={t("barsLabel", { service: name, days: slots.length, down })}
        className="flex h-9 gap-px sm:gap-0.5"
        dir="ltr"
        role="img"
      >
        {slots.map((slot, index) => (
          <div
            className={cn(
              "h-full min-w-0 flex-1 rounded-[1px] transition-opacity",
              barColor(slot),
              index < slots.length - PHONE_DAYS && "hidden sm:block",
              active && active.index !== index && "opacity-60",
            )}
            key={slot.date}
            onPointerEnter={(event) => {
              const bar = event.currentTarget;
              const width = bar.parentElement?.clientWidth || 1;
              setActive({ index, x: ((bar.offsetLeft + bar.offsetWidth / 2) / width) * 100 });
            }}
          />
        ))}
      </div>
      {active && shown && (
        <div
          aria-hidden
          className="bg-band text-on-band pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-56 rounded-md px-3 py-2 text-xs shadow-md"
          // Slides from its start to its end edge across the row, so it never leaves the card.
          style={{ left: `${active.x}%`, transform: `translateX(-${active.x}%)` }}
        >
          <p className="font-medium">
            {format.dateTime(new Date(`${shown.date}T00:00:00Z`), {
              dateStyle: "medium",
              timeZone: "UTC",
            })}
          </p>
          <p className="text-on-band-muted mt-0.5">
            {shown.day === null
              ? t("day.none")
              : shown.day.downMinutes > 0
                ? t("day.down", { duration: duration(shown.day.downMinutes) })
                : t("day.up")}
          </p>
        </div>
      )}
    </div>
  );
};

const useDuration = () => {
  const t = useTranslations("status");
  return (minutes: number) =>
    minutes < 60
      ? t("minutes", { minutes })
      : t("hours", { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
};

const Incidents = ({ incidents }: { incidents: ServiceIncident[] }) => {
  const t = useTranslations("status");
  const format = useFormatter();
  const duration = useDuration();
  const serviceName = useServiceName();
  const [all, setAll] = useState(false);
  const shown = all ? incidents : incidents.slice(0, FIRST_INCIDENTS);

  return (
    <section className="mt-14">
      <h2 className="font-display text-2xl font-semibold tracking-tight">{t("incidents.title")}</h2>
      {incidents.length === 0 ? (
        <p className="text-foreground-muted mt-3 text-sm">{t("incidents.none")}</p>
      ) : (
        <ol className="border-border mt-4 border-t">
          {shown.map((incident) => (
            <li
              className="border-border grid gap-1 border-b py-4 sm:grid-cols-[11rem_1fr_auto] sm:gap-4"
              key={incident.id}
            >
              <time
                className="text-foreground-muted font-mono text-xs sm:pt-0.5"
                dateTime={incident.startedAt}
              >
                {format.dateTime(new Date(incident.startedAt), {
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZoneName: "short",
                })}
              </time>
              <div>
                <p className="text-sm font-medium">{serviceName(incident.service)}</p>
                <p className="text-foreground-muted text-sm">{t(`cause.${incident.cause}`)}</p>
              </div>
              <p
                className={cn(
                  "text-xs sm:pt-0.5",
                  incident.resolvedInMinutes === null
                    ? "text-danger font-medium"
                    : "text-foreground-muted",
                )}
              >
                {incident.resolvedInMinutes === null
                  ? t("incidents.ongoing")
                  : t("incidents.resolved", { duration: duration(incident.resolvedInMinutes) })}
              </p>
            </li>
          ))}
        </ol>
      )}
      {!all && incidents.length > FIRST_INCIDENTS && (
        <Button className="mt-4" onClick={() => setAll(true)} size="sm" variant="outline">
          {t("incidents.more", { count: incidents.length - FIRST_INCIDENTS })}
        </Button>
      )}
    </section>
  );
};

const Skeleton = ({ label }: { label: string }) => (
  <div role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden className="motion-safe:animate-pulse">
      <div className="border-border border-b p-6">
        <div className="bg-muted h-6 w-64 max-w-full rounded" />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div className="border-border space-y-4 border-b p-6 last:border-b-0" key={i}>
          <div className="bg-muted h-4 w-40 rounded" />
          <div className="bg-muted h-9 w-full rounded" />
        </div>
      ))}
    </div>
  </div>
);
