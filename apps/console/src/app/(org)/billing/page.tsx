"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, Clock, CreditCard, Minus, Plus, Receipt, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ConfirmDestructive,
  Input,
  Label,
  ListToolbar,
  PageLayout,
  Skeleton,
  TabList,
  TabPanel,
  DataTable,
  createColumns,
  useClientPage,
  type Column,
  formatInvoiceNumber,
  isSelfServePlan,
  orgTier,
  plansForOrg,
  seatRangeProblem,
  subscriptionStatusTone,
  useDebounce,
  useFormatMoney,
} from "@datarango/ui";
import { ExportButton } from "@/components/export-button";
import { InvoiceBadge } from "@/components/invoice-badge";
import { useSalesUrl } from "@/hooks/sales-url";
import { MemberBilling, MemberPrice } from "@/components/member-billing";
import { UnseatedMembers } from "@/components/unseated-members";
import { useFormatDate, useFormatBeforeVat } from "@/components/console-ui";
import { useTabParam } from "@datarango/ui";
import {
  useCancelSubscription,
  useChangeCard,
  useInvoices,
  usePayInvoice,
  usePaymentMethod,
  usePlans,
  useSeatLedger,
  useSeatPreview,
  useSetSeats,
  useSubscribe,
  useSubscription,
  type CustomPricing,
  type Invoice,
  type Plan,
  type SeatLedger,
  type Subscription,
} from "@/hooks/billing";
import { useMyOrgs } from "@/hooks/orgs";

/**
 * Billing.
 *
 * `/billing` was the last route in the console nav that 404'd — the same
 * "built and unreachable" shape `/settings`, `/assignments`, `/progress`,
 * `/grading`, `/competitions` and `/roles` each had before they were built.
 * The economy service now answers for all of it.
 *
 * Two permissions gate this, and they are the first things ever to check them:
 * `org.billing.view` to see any of it, `org.billing.manage` to change anything.
 * The read-only fallback is deliberate rather than a blank refusal — somebody
 * without manage can still need to know what the org is paying.
 */
const BILLING_TABS = ["overview", "invoices", "plan"] as const;

export default function BillingPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.billing");
  const tc = useTranslations("console.common");
  const [tab, setTab] = useTabParam(BILLING_TABS, "overview");
  const canView = usePermission("org.billing.view");
  const canManage = usePermission("org.billing.manage");

  const { data: subscriptionData, isLoading } = useSubscription(canView ? activeOrgId : null);
  const { data: seatData } = useSeatLedger(activeOrgId, canView);
  const { data: invoiceData } = useInvoices(activeOrgId, canView);

  const subscription = subscriptionData?.subscription ?? null;
  const customPricing = subscriptionData?.customPricing ?? null;
  const members = subscriptionData?.members ?? null;
  const seats = seatData?.seats ?? null;
  const invoices = invoiceData?.invoices ?? [];

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <p className="text-muted-foreground border-border bg-card rounded-xs border px-4 py-8 text-center text-sm">
          {tc("noOrg")}
        </p>
      </PageLayout>
    );
  }

  if (!canView) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground font-medium">{t("cantSee")}</p>
          <p className="text-muted-foreground mt-1">
            {t.rich("needs", {
              code: () => <code className="font-mono text-xs">org.billing.view</code>,
            })}
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : subscription === null ? (
        <NoSubscription canManage={canManage} members={members} orgId={activeOrgId} />
      ) : subscription.status === "incomplete" ? (
        // Not paid for, so not a plan: pay for it, or pick another in its place.
        <>
          <StatusBanner subscription={subscription} invoices={invoices} canManage={canManage} />
          {canManage && (
            <NoSubscription canManage members={members} orgId={activeOrgId} replacing />
          )}
        </>
      ) : (
        <>
          <StatusBanner subscription={subscription} invoices={invoices} canManage={canManage} />
          <div>
            <TabList
              activeTab={tab}
              onTabChange={setTab}
              tabs={[
                { value: "overview", label: t("tabs.overview") },
                {
                  value: "invoices",
                  label: invoices.length
                    ? t("tabs.invoicesCount", { count: invoices.length })
                    : t("tabs.invoices"),
                },
                { value: "plan", label: t("tabs.plan") },
              ]}
            />

            <TabPanel
              selected={tab}
              value="overview"
              innerClassName="mt-5 space-y-4"
              animated={false}
            >
              <Summary
                subscription={subscription}
                customPricing={customPricing}
                seats={seats}
                invoices={invoices}
              />
              {seats?.billedByMember ? (
                <MemberBilling canManage={canManage} seats={seats} />
              ) : (
                seats && <SeatControl canManage={canManage} seats={seats} />
              )}
              {seats && <UnseatedMembers canManage={canManage} orgId={activeOrgId} seats={seats} />}
            </TabPanel>

            <TabPanel
              selected={tab}
              value="invoices"
              innerClassName="mt-5 space-y-4"
              animated={false}
            >
              <InvoiceList canManage={canManage} invoices={invoices} />
            </TabPanel>

            <TabPanel selected={tab} value="plan" innerClassName="mt-5 space-y-4" animated={false}>
              <PlanDetails subscription={subscription} customPricing={customPricing} />
              <PaymentMethods orgId={activeOrgId} canManage={canManage} />
              {canManage && !subscription.cancelAtPeriodEnd && <CancelCard />}
            </TabPanel>
          </div>
        </>
      )}
    </PageLayout>
  );
}

/** "per seat / month", "year" and so on, for a plan or the subscription made from one. */
const usePerPeriod = () => {
  const t = useTranslations("console.billing");
  return ({ kind, interval }: Pick<Plan, "kind" | "interval">) =>
    t("perPeriod", { seat: kind === "perSeat" ? "yes" : "no", interval });
};

/** The three things people check first: the plan, seat use, and what's due next. */
const Summary = ({
  subscription,
  customPricing,
  seats,
  invoices,
}: {
  subscription: Subscription;
  customPricing: CustomPricing | null;
  seats: SeatLedger | null;
  invoices: Invoice[];
}) => {
  const t = useTranslations("console.billing.summary");
  const formatDate = useFormatDate();
  const formatMoney = useFormatMoney();
  const beforeVat = useFormatBeforeVat();
  const perPeriod = usePerPeriod();
  const licensed = seats?.licensed ?? subscription.licensedSeats;
  const used = seats?.consumed ?? subscription.consumedSeats;
  const share = licensed > 0 ? Math.min(100, Math.round((used / licensed) * 100)) : 0;
  const due = invoices.filter((i) => i.status === "open" || i.status === "uncollectible");
  const dueTotal = due.reduce((sum, i) => sum + i.totalMinor, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="border-border bg-card rounded-xs border p-5">
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <CreditCard className="size-3.5" /> {t("plan")}
        </p>
        <p className="font-display text-foreground mt-2 text-xl">{subscription.planName}</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {formatMoney(
            customPricing?.unitAmountMinor ?? subscription.unitAmountMinor,
            customPricing?.currency ?? subscription.currency,
          )}{" "}
          {perPeriod(subscription)}
        </p>
        {/* A negotiated price: the rate and when it ends, never the standard one. */}
        {customPricing && (
          <p className="text-muted-foreground mt-1 text-xs">
            <span className="text-foreground font-medium">{t("customPricing")}</span>
            {" · "}
            {t("customUntil", { date: formatDate(customPricing.endsAt) })}
          </p>
        )}
        <Badge
          className="mt-3"
          appearance="soft"
          tone={
            subscription.cancelAtPeriodEnd ? "danger" : subscriptionStatusTone(subscription.status)
          }
        >
          {subscription.cancelAtPeriodEnd
            ? t("endsAtPeriodEnd")
            : t(`status.${subscription.status}`)}
        </Badge>
      </section>

      <section className="border-border bg-card rounded-xs border p-5">
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <Users className="size-3.5" /> {t("seats")}
        </p>
        <p className="font-display text-foreground mt-2 text-xl">
          {t.rich("inUse", {
            used,
            licensed,
            muted: (chunks) => <span className="text-muted-foreground text-base">{chunks}</span>,
          })}
        </p>
        <div
          className="bg-muted mt-3 h-2 overflow-hidden rounded-full"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={licensed}
          aria-valuenow={used}
          aria-label={t("seatsInUse")}
        >
          <div
            className={`h-full rounded-full ${share >= 90 ? "bg-warning-solid" : "bg-primary"}`}
            style={{ width: `${share}%` }}
          />
        </div>
        <p className="text-muted-foreground mt-2 text-xs">
          {seats ? t("free", { count: seats.available }) : ""}
          {seats?.pendingLicensed != null &&
            ` · ${t("pendingFrom", { count: seats.pendingLicensed, date: formatDate(seats.renewsOn) })}`}
        </p>
      </section>

      <section className="border-border bg-card rounded-xs border p-5">
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <Receipt className="size-3.5" /> {due.length ? t("amountDue") : t("nextRenewal")}
        </p>
        <p className="font-display text-foreground mt-2 text-xl">
          {due.length
            ? formatMoney(dueTotal, due[0]!.currency)
            : seats
              ? beforeVat(seats.renewalAmountMinor, seats.currency, seats.vatPercent)
              : formatDate(subscription.currentPeriodEnd)}
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          {due.length
            ? t("unpaid", { count: due.length })
            : subscription.cancelAtPeriodEnd
              ? t("ends", { date: formatDate(subscription.currentPeriodEnd) })
              : t("renews", { date: formatDate(subscription.currentPeriodEnd) })}
        </p>
      </section>
    </div>
  );
};

const PlanDetails = ({
  subscription,
  customPricing,
}: {
  subscription: Subscription;
  customPricing: CustomPricing | null;
}) => {
  const t = useTranslations("console.billing.planDetails");
  const formatDate = useFormatDate();
  const formatMoney = useFormatMoney();
  const perPeriod = usePerPeriod();
  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground text-sm font-medium">{t("title")}</h2>
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-muted-foreground text-xs">{t("plan")}</dt>
          <dd className="text-foreground mt-0.5">{subscription.planName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{t("price")}</dt>
          <dd className="text-foreground mt-0.5">
            {formatMoney(
              customPricing?.unitAmountMinor ?? subscription.unitAmountMinor,
              customPricing?.currency ?? subscription.currency,
            )}{" "}
            {perPeriod(subscription)}
            {customPricing && (
              <span className="text-muted-foreground mt-0.5 block text-xs">
                {t("custom", { date: formatDate(customPricing.endsAt) })}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{t("period")}</dt>
          <dd className="text-foreground mt-0.5">
            {formatDate(subscription.currentPeriodStart)} –{" "}
            {formatDate(subscription.currentPeriodEnd)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{t("billed")}</dt>
          <dd className="text-foreground mt-0.5">
            {t("interval", { interval: subscription.interval })}
          </dd>
        </div>
      </dl>
    </section>
  );
};

/**
 * The dunning banner.
 *
 * <b>The copy is the point.</b> `pastDue` still grants access — that is the
 * entire reason the state exists between current and suspended — so the message
 * must say so plainly. Telling somebody their team has lost access when it
 * hasn't produces exactly the panic the grace period was designed to avoid.
 *
 * `incomplete` is the opposite case and says the opposite thing: the plan was
 * chosen but its first invoice is unpaid, so nothing is on yet. It is a step
 * the customer hasn't finished, not a failure, and the way forward is the same
 * pay-invoice action the other states use.
 */
const StatusBanner = ({
  subscription,
  invoices,
  canManage,
}: {
  subscription: Subscription;
  invoices: Invoice[];
  canManage: boolean;
}) => {
  const t = useTranslations("console.billing.banner");
  const formatDate = useFormatDate();
  const formatMoney = useFormatMoney();
  const pay = usePayInvoice();
  const unpaid = invoices.find(
    (i) => (i.status === "open" || i.status === "uncollectible") && !i.holdsSeats,
  );

  if (subscription.status === "active" && !subscription.cancelAtPeriodEnd) {
    return null;
  }

  // Before the cancellation notice: that one says the period is paid for,
  // which is exactly what has not happened here.
  if (subscription.status === "incomplete") {
    return (
      <div className="border-warning/40 bg-warning-soft rounded-xs border px-4 py-3 text-sm">
        <p className="text-foreground flex items-center gap-2 font-medium">
          <Clock className="text-warning size-4" />
          {t("incomplete")}
        </p>
        <p className="text-muted-foreground mt-1">
          {t.rich("incompleteBody", {
            strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
          })}
        </p>

        {unpaid &&
          (canManage ? (
            <Button
              className="mt-3"
              disabled={pay.isPending}
              onClick={() => pay.mutate({ invoiceId: unpaid.id })}
              size="sm"
            >
              {pay.isPending
                ? t("paying")
                : t("pay", { amount: formatMoney(unpaid.totalMinor, unpaid.currency) })}
            </Button>
          ) : (
            <p className="text-muted-foreground mt-2 text-xs">
              {t.rich("incompleteNeeds", {
                code: () => <code className="font-mono">org.billing.manage</code>,
              })}
            </p>
          ))}
      </div>
    );
  }

  if (subscription.cancelAtPeriodEnd) {
    return (
      <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
        <p className="text-foreground font-medium">
          {t("cancelled", { date: formatDate(subscription.currentPeriodEnd) })}
        </p>
        <p className="text-muted-foreground mt-1">{t("cancelledBody")}</p>
      </div>
    );
  }

  const suspended = subscription.status === "suspended";

  return (
    <div
      className={`rounded-xs border px-4 py-3 text-sm ${
        suspended ? "border-danger/40 bg-danger-soft" : "border-warning/40 bg-warning-soft"
      }`}
    >
      <p className="text-foreground flex items-center gap-2 font-medium">
        <AlertTriangle className={`size-4 ${suspended ? "text-danger" : "text-warning"}`} />
        {suspended ? t("suspended") : t("failed")}
      </p>
      <p className="text-muted-foreground mt-1">
        {suspended
          ? t("suspendedBody")
          : t.rich("failedBody", {
              strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
            })}
      </p>

      {canManage && unpaid && (
        <Button
          className="mt-3"
          disabled={pay.isPending}
          onClick={() => pay.mutate({ invoiceId: unpaid.id })}
          size="sm"
          variant="outline"
        >
          {pay.isPending
            ? t("retrying")
            : t("retry", { amount: formatMoney(unpaid.totalMinor, unpaid.currency) })}
        </Button>
      )}
    </div>
  );
};

const NoSubscription = ({
  canManage,
  members,
  orgId,
  replacing = false,
}: {
  canManage: boolean;
  /** People billing knows of; `null` from a service that doesn't say. */
  members: number | null;
  orgId: string | null;
  /** There is an unpaid checkout, which choosing a plan here replaces. */
  replacing?: boolean;
}) => {
  const t = useTranslations("console.billing.free");
  const ts = useTranslations("console.billing.seats");
  const { data } = usePlans("business");
  const subscribe = useSubscribe();
  const [seats, setSeats] = useState("5");

  // Shown in the currency of the org's country, the plan for its size first.
  const { data: orgs, isLoading: loadingOrg } = useMyOrgs();
  const org = orgs?.find((o) => o.id === orgId);
  const plans = plansForOrg(data?.plans ?? [], org ?? {});
  const suggested = orgTier(org?.size);
  const typedSeats = Number(seats);
  const byMember = (plan: Plan) => plan.tier === "teams" && members !== null;
  // Teams is billed for whoever is enrolled; other plans for a number of seats.
  const seatsFor = (plan: Plan) =>
    byMember(plan) ? Math.max(members ?? 0, plan.minSeats ?? 1) : typedSeats;
  // Each plan has its own seat range (Teams: 2 to 25), sent with the plan.
  const fits = (plan: Plan) =>
    Number.isInteger(seatsFor(plan)) &&
    seatRangeProblem(seatsFor(plan), plan.minSeats ?? 1, plan.maxSeats) === null;

  return (
    <>
      <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
        <p className="text-foreground font-medium">{t(replacing ? "otherTitle" : "title")}</p>
        <p className="text-muted-foreground mt-1">{t(replacing ? "otherBody" : "body")}</p>
      </div>

      {!canManage ? (
        <p className="text-muted-foreground border-border bg-card rounded-xs border px-4 py-8 text-center text-sm">
          {t.rich("needs", {
            code: () => <code className="font-mono text-xs">org.billing.manage</code>,
          })}
        </p>
      ) : (
        <>
          {org && !org.country && (
            <p className="border-border rounded-xs border px-4 py-3 text-sm">
              {t.rich("addCountry", {
                link: (chunks) => (
                  <Link className="text-foreground underline underline-offset-2" href="/settings">
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(loadingOrg ? [] : plans).map((plan) => (
              <PlanCard
                key={plan.code}
                suggested={plan.tier === suggested}
                onSubscribe={() => subscribe.mutate({ planCode: plan.code, seats: seatsFor(plan) })}
                pending={subscribe.isPending}
                plan={plan}
                vatPercent={data?.vat?.[plan.currency] ?? 0}
                seatInput={
                  byMember(plan) ? (
                    <MemberPrice members={members ?? 0} plan={plan} />
                  ) : plan.kind === "perSeat" ? (
                    <div className="space-y-1.5">
                      <div className="w-24 space-y-1.5">
                        <Label htmlFor={`seats-${plan.code}`}>{t("seats")}</Label>
                        <Input
                          id={`seats-${plan.code}`}
                          max={plan.maxSeats ?? undefined}
                          min={plan.minSeats ?? 1}
                          onChange={(e) => setSeats(e.target.value)}
                          type="number"
                          value={seats}
                        />
                      </div>
                      {plan.maxSeats != null ? (
                        <p
                          className={
                            fits(plan) ? "text-muted-foreground text-xs" : "text-danger text-xs"
                          }
                        >
                          {ts("range", { min: plan.minSeats ?? 1, max: plan.maxSeats })}
                        </p>
                      ) : (plan.minSeats ?? 1) > 1 ? (
                        <p
                          className={
                            fits(plan) ? "text-muted-foreground text-xs" : "text-danger text-xs"
                          }
                        >
                          {ts("atLeast", { min: plan.minSeats ?? 1 })}
                        </p>
                      ) : null}
                    </div>
                  ) : null
                }
                valid={plan.kind !== "perSeat" || fits(plan)}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
};

const PlanCard = ({
  plan,
  suggested,
  seatInput,
  valid,
  pending,
  onSubscribe,
  vatPercent,
}: {
  plan: Plan;
  vatPercent: number;
  /** The plan for an organization of this size. */
  suggested: boolean;
  seatInput: React.ReactNode;
  valid: boolean;
  pending: boolean;
  onSubscribe: () => void;
}) => {
  const t = useTranslations("console.billing.free");
  const formatMoney = useFormatMoney();
  const perPeriod = usePerPeriod();
  const salesUrl = useSalesUrl();
  // Enterprise is a contract sales set up; subscribing to it here is refused.
  const selfServe = isSelfServePlan(plan);
  return (
    <div className="border-border bg-card flex flex-col gap-3 rounded-xs border p-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-foreground text-lg">{plan.name}</h2>
          {suggested && <Badge variant="success">{t("suggested")}</Badge>}
        </div>
        <p className="text-muted-foreground mt-0.5 text-sm">{plan.description}</p>
      </div>
      {/* An Enterprise plan carries no price of its own: the seat bands do. */}
      {selfServe ? (
        <div>
          <p className="text-foreground mono-data text-xl">
            {formatMoney(plan.unitAmountMinor, plan.currency)}
            <span className="text-muted-foreground ms-1 text-sm">{perPeriod(plan)}</span>
          </p>
          {vatPercent > 0 && plan.unitAmountMinor > 0 && (
            <p className="text-muted-foreground mt-0.5 text-xs">
              {t("vatAdded", { percent: vatPercent })}
            </p>
          )}
        </div>
      ) : (
        <p className="text-foreground text-sm font-medium">{t("bySeats")}</p>
      )}
      {selfServe ? (
        <>
          {seatInput}
          <Button className="mt-auto" disabled={!valid || pending} onClick={onSubscribe}>
            {pending ? t("starting") : t("choose")}
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">{t("salesOnly")}</p>
          <Button asChild className="mt-auto" variant="outline">
            <a href={salesUrl} rel="noreferrer" target="_blank">
              {t("talkToSales")}
            </a>
          </Button>
        </>
      )}
    </div>
  );
};

/**
 * Seat changes.
 *
 * The asymmetry is spelled out in the copy because it is genuinely surprising
 * and entirely deliberate: adding applies now and is prorated for the rest of
 * the period; removing waits for renewal, because the seat is already paid for
 * and still usable, so taking it away early would mean either refunding it or
 * confiscating something bought.
 */
const SeatControl = ({ seats, canManage }: { seats: SeatLedger; canManage: boolean }) => {
  const t = useTranslations("console.billing.seats");
  const salesUrl = useSalesUrl();
  const tc = useTranslations("console.common");
  const formatDate = useFormatDate();
  const beforeVat = useFormatBeforeVat();
  const setSeats = useSetSeats();
  const [value, setValue] = useState(String(seats.licensed));

  useEffect(() => {
    setValue(String(seats.pendingLicensed ?? seats.licensed));
  }, [seats.licensed, seats.pendingLicensed]);

  const next = Number(value);
  const valid = Number.isInteger(next) && next >= 0;
  const changed = valid && next !== (seats.pendingLicensed ?? seats.licensed);
  const belowConsumed = valid && next < seats.consumed;
  // The plan's seat range comes with the ledger (Teams: 2 to 25).
  const min = seats.minSeats ?? 0;
  const max = seats.maxSeats ?? null;
  const rangeProblem = valid ? seatRangeProblem(next, min, max) : null;
  const atLimit = max != null && seats.licensed >= max;
  // What adding these seats would put on the next invoice, asked of the service
  // once the number has settled and only for a change it would accept.
  const adding = canManage && valid && !rangeProblem && next > seats.licensed;
  const previewSeats = useDebounce(adding ? next : null, 300);
  const { data: previewData, isError: previewFailed } = useSeatPreview(
    adding ? previewSeats : null,
  );
  const preview = adding && previewData?.preview.seats === next ? previewData.preview : null;
  // The service refused the last change because the plan stops below it. Kept
  // for a service that does not send the range.
  const needsSales =
    setSeats.error?.code === "billing.talk_to_sales" && !atLimit && rangeProblem === null;
  const salesLink = (chunks: React.ReactNode) => (
    <a
      className="text-foreground underline underline-offset-2"
      href={salesUrl}
      rel="noreferrer"
      target="_blank"
    >
      {chunks}
    </a>
  );

  return (
    <div className="border-border bg-card rounded-xs border p-5">
      <div className="mb-3 flex items-center gap-2">
        <Users className="text-muted-foreground size-4" strokeWidth={1.5} />
        <h2 className="text-foreground text-sm font-medium">{t("title")}</h2>
        <span className="text-muted-foreground text-xs">
          {t("inUse", { used: seats.consumed, licensed: seats.licensed })}
        </span>
      </div>

      {canManage ? (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <Button
              aria-label={t("fewer")}
              disabled={!valid || next <= min}
              onClick={() => setValue(String(Math.max(min, next - 1)))}
              size="sm"
              variant="outline"
            >
              <Minus className="size-3.5" />
            </Button>
            <div className="w-24 space-y-1.5">
              <Label htmlFor="licensed-seats">{t("licensed")}</Label>
              <Input
                id="licensed-seats"
                max={max ?? undefined}
                min={min}
                onChange={(e) => setValue(e.target.value)}
                type="number"
                value={value}
              />
            </div>
            <Button
              aria-label={t("more")}
              disabled={!valid || (max != null && next >= max)}
              onClick={() => setValue(String(next + 1))}
              size="sm"
              variant="outline"
            >
              <Plus className="size-3.5" />
            </Button>
            <Button
              disabled={!changed || belowConsumed || rangeProblem !== null || setSeats.isPending}
              onClick={() => setSeats.mutate({ seats: next })}
              size="sm"
            >
              {setSeats.isPending ? tc("saving") : t("update")}
            </Button>
          </div>

          <p className="text-muted-foreground mt-2 text-xs">
            {belowConsumed ? (
              <span className="text-danger">{t("belowConsumed", { count: seats.consumed })}</span>
            ) : rangeProblem === "aboveMaximum" ? (
              <span className="text-danger">
                {t.rich("aboveMaximum", { max: max ?? 0, link: salesLink })}
              </span>
            ) : rangeProblem === "belowMinimum" ? (
              <span className="text-danger">{t("atLeast", { min })}</span>
            ) : next > seats.licensed ? (
              preview ? (
                preview.prorationMinor > 0 ? (
                  t.rich("preview", {
                    count: next - seats.licensed,
                    amount: beforeVat(preview.prorationMinor, preview.currency, preview.vatPercent),
                    remaining: preview.daysRemaining,
                    total: preview.daysInPeriod,
                    strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
                  })
                ) : (
                  t("previewNoCharge", { count: next - seats.licensed })
                )
              ) : adding && !previewFailed ? (
                t("previewLoading")
              ) : (
                t("adding")
              )
            ) : next < seats.licensed ? (
              t("reducing", { date: formatDate(seats.renewsOn) })
            ) : atLimit ? (
              t.rich("atLimit", { max: max ?? 0, link: salesLink })
            ) : (
              t("rules", { date: formatDate(seats.renewsOn) })
            )}
          </p>

          {preview?.repricedUnitAmountMinor != null && (
            <p className="text-success mt-1 text-xs">
              {t("repriced", {
                amount: beforeVat(
                  preview.repricedUnitAmountMinor,
                  preview.currency,
                  preview.vatPercent,
                ),
              })}
            </p>
          )}

          {rangeProblem === null && !atLimit && max != null && (
            <p className="text-muted-foreground mt-1 text-xs">{t("range", { min, max })}</p>
          )}

          {needsSales && (
            <p className="text-muted-foreground mt-2 text-xs">
              {t.rich("salesNote", { link: salesLink })}
            </p>
          )}
        </>
      ) : (
        <p className="text-muted-foreground text-xs">
          {t.rich("needs", { code: () => <code className="font-mono">org.billing.manage</code> })}
        </p>
      )}

      {seats.pendingLicensed != null && (
        <p className="text-muted-foreground border-border mt-3 border-t pt-3 text-xs">
          {t.rich("queued", {
            count: seats.pendingLicensed,
            date: formatDate(seats.renewsOn),
            amount: beforeVat(seats.renewalAmountMinor, seats.currency, seats.vatPercent),
            strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
          })}
        </p>
      )}
    </div>
  );
};

const InvoiceList = ({ invoices, canManage }: { invoices: Invoice[]; canManage: boolean }) => {
  const t = useTranslations("console.billing.invoices");
  const ts = useTranslations("console.invoiceStatus");
  const formatDate = useFormatDate();
  const formatMoney = useFormatMoney();
  const pay = usePayInvoice();
  const router = useRouter();
  const [status, setStatus] = useState<string[]>([]);
  const rows = useMemo(
    () => invoices.filter((i) => status.length === 0 || status.includes(i.status)),
    [invoices, status],
  );
  const paged = useClientPage(rows);
  const columns = useMemo(
    () =>
      createColumns<Invoice>({
        columns: [
          {
            id: "invoice",
            header: t("invoice"),
            cell: ({ row: { original: i } }) => (
              <span className="mono-data">{formatInvoiceNumber(i.number)}</span>
            ),
          },
          {
            id: "period",
            header: t("period"),
            cell: ({ row: { original: i } }) => (
              <span>
                {formatDate(i.periodStart)} – {formatDate(i.periodEnd)}
              </span>
            ),
          },
          {
            id: "issued",
            header: t("issued"),
            cell: ({ row: { original: i } }) => (
              <span className="text-muted-foreground">{formatDate(i.issuedAt)}</span>
            ),
          },
          {
            id: "due",
            header: t("due"),
            cell: ({ row: { original: i } }) => (
              <span className="text-muted-foreground">
                {i.paidAt ? t("paidOn", { date: formatDate(i.paidAt) }) : formatDate(i.dueOn)}
              </span>
            ),
          },
          {
            id: "status",
            header: t("status"),
            cell: ({ row: { original: i } }) => <InvoiceBadge status={i.status} />,
          },
          {
            id: "amount",
            header: () => <span className="block text-end">{t("amount")}</span>,
            cell: ({ row: { original: i } }) => (
              <span className="text-foreground mono-data block text-end font-medium">
                {formatMoney(i.totalMinor, i.currency)}
              </span>
            ),
          },
          {
            id: "actions",
            header: () => <span className="sr-only">{t("actions")}</span>,
            enableSorting: false,
            cell: ({ row: { original: i } }) =>
              canManage && (i.status === "open" || i.status === "uncollectible") ? (
                <div className="flex justify-end">
                  <Button
                    disabled={pay.isPending}
                    onClick={() => pay.mutate({ invoiceId: i.id })}
                    size="sm"
                    variant="outline"
                  >
                    {t("pay")}
                  </Button>
                </div>
              ) : null,
          },
        ] satisfies Column<Invoice>[],
        onRowClick: (row) => router.push(`/billing/invoices/${row.original.id}`),
      }),
    [t, formatDate, formatMoney, canManage, pay, router],
  );

  if (invoices.length === 0) {
    return (
      <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
        <Receipt className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
        <p className="font-display text-foreground mt-3 text-lg">{t("none")}</p>
        <p className="text-muted-foreground mt-1 text-sm">{t("noneHint")}</p>
      </div>
    );
  }

  return (
    <>
      <ListToolbar
        actions={<ExportButton path="/economy/billing/invoices" name="invoices" />}
        filters={[
          {
            key: "status",
            label: t("status"),
            options: (["open", "uncollectible", "paid", "noCharge", "void"] as const).map(
              (value) => ({ value, label: ts(value) }),
            ),
            value: status,
            multiple: true,
            onChange: setStatus,
          },
        ]}
      />
      <DataTable columns={columns} data={paged.rows} {...paged.table} />
    </>
  );
};

/** Card verification charge (₦50), refunded once the card is saved. */
const CARD_CHECK_MINOR = 5_000;

/**
 * The card renewals are charged to. Paying an invoice on Paystack's page saves
 * it; changing it opens the page for a small charge that is refunded.
 */
const PaymentMethods = ({ orgId, canManage }: { orgId: string; canManage: boolean }) => {
  const t = useTranslations("console.billing.payment");
  const formatMoney = useFormatMoney();
  const { data, isLoading } = usePaymentMethod(orgId);
  const change = useChangeCard();
  const card = data?.card ?? null;

  return (
    <div className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground flex items-center gap-2 text-sm font-medium">
        <CreditCard className="text-muted-foreground size-4" strokeWidth={1.5} />
        {t("title")}
      </h2>

      {isLoading ? (
        <p className="text-muted-foreground mt-2 text-sm">…</p>
      ) : card ? (
        <div className="mt-2 text-sm">
          <p className="text-foreground font-medium">
            {t("card", {
              brand: (card.brand ?? t("cardFallback")).toUpperCase(),
              last4: card.last4 ?? "····",
            })}
          </p>
          {card.expMonth && card.expYear && (
            <p className="text-muted-foreground mt-0.5 text-xs">
              {t("expires", { month: card.expMonth, year: card.expYear })}
            </p>
          )}
          <p className="text-muted-foreground mt-2 text-xs">{t("renews")}</p>
        </div>
      ) : (
        <p className="text-muted-foreground mt-2 text-sm">{t("none")}</p>
      )}

      {canManage && (
        <div className="mt-3">
          <Button
            disabled={change.isPending}
            onClick={() => change.mutate({})}
            size="sm"
            variant="outline"
          >
            {change.isPending ? t("opening") : card ? t("change") : t("add")}
          </Button>
          <p className="text-muted-foreground mt-2 text-xs">
            {t("checkNote", { amount: formatMoney(CARD_CHECK_MINOR, "NGN") })}
          </p>
        </div>
      )}
    </div>
  );
};

const CancelCard = () => {
  const t = useTranslations("console.billing.cancel");
  const cancel = useCancelSubscription();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground text-sm font-medium">{t("title")}</h2>
      <p className="text-muted-foreground mt-1 text-xs">{t("body")}</p>

      <ConfirmDestructive
        open={confirming}
        onOpenChange={setConfirming}
        trigger={
          <Button className="mt-3" size="sm" variant="outline">
            {t("title")}
          </Button>
        }
        title={t("title")}
        description={t("body")}
        confirmLabel={t("hold")}
        pending={cancel.isPending}
        onConfirm={() => cancel.mutate(undefined, { onSuccess: () => setConfirming(false) })}
      />
    </div>
  );
};
