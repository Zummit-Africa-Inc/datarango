"use client";

import {
  Armchair,
  BadgePercent,
  CreditCard,
  ExternalLink,
  History,
  LayoutDashboard,
  ReceiptText,
  Send,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  cn,
  ConfirmDestructive,
  createColumns,
  DataTable,
  DetailTabs,
  formatInvoiceNumber,
  Input,
  Label,
  PagedList,
  PropertyList,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  subscriptionStatusTone,
  SubTabs,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ChangeHistory } from "@/components/change-history";
import {
  DetailPage,
  InfoCard,
  Muted,
  RecordHeader,
  RecordMedia,
  StatStrip,
  humanize,
} from "@/components/detail-ui";
import { ExportButton } from "@/components/export-button";
import { OVERRIDE_REASON_MIN, PriceComparison } from "@/components/price-comparison";
import { InvoiceStatusBadge, SendInvoiceDialog } from "@/components/invoice-ui";
import { Notice, formatDate } from "@/components/people-ui";
import {
  SUBSCRIPTION_STATUS_LABEL,
  formatMoney,
  useBillingPlans,
  useOrgBilling,
  useOrgInvoices,
  usePlatformOrg,
  useRemovePriceOverride,
  useSetPriceOverride,
  useSubscribeOrg,
  type OrgInvoice,
  type OrgInvoiceRow,
  type OrgSubscription,
  type PriceOverride,
  type SeatChange,
  type SubscriptionStatus,
} from "@/hooks/operations";

/**
 * One organisation's billing. What each person can do follows their
 * permissions: billing:organization:manage starts a subscription,
 * billing:pricing:override sets or removes a negotiated price. Segregation of
 * duties keeps those two apart, so the price is set by someone other than the
 * person who subscribed the organisation.
 */
export default function OrgBillingPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const canView = useStaffPermission("billing:organization:view");

  return canView ? (
    <OrgBilling orgId={orgId} />
  ) : (
    <DetailPage parent={PARENT}>
      <Notice
        title="You can't see billing"
        body="This needs the billing:organization:view permission."
      />
    </DetailPage>
  );
}

const PARENT = { label: "Billing operations", href: "/billing" };

const OrgBilling = ({ orgId }: { orgId: string }) => {
  const canManage = useStaffPermission("billing:organization:manage");
  const canPrice = useStaffPermission("billing:pricing:override");
  const canSeeOrg = useStaffPermission("orgs:organizations:view");
  const { data: org } = usePlatformOrg(orgId, canSeeOrg);
  const { data, isLoading, error } = useOrgBilling(orgId);

  if (isLoading || !data) {
    return (
      <DetailPage parent={PARENT} name={org?.org.name}>
        {isLoading ? (
          <Skeleton skeleton="page" />
        ) : (
          <Notice title="Couldn't load billing" body={error?.message ?? "Try again."} />
        )}
      </DetailPage>
    );
  }

  const sub = data.subscription;
  const activeOverride = data.overrides.find((o) => o.active);

  return (
    <DetailPage parent={PARENT} name={org?.org.name ?? "Organization"}>
      <RecordHeader
        media={<RecordMedia src={org?.settings?.logoUrl} icon={CreditCard} />}
        title={org?.org.name ?? "Organization"}
        subtitle={sub ? sub.planName : "Not on a plan"}
        badges={
          sub && (
            <>
              <Badge tone={subscriptionStatusTone(sub.status)}>
                {SUBSCRIPTION_STATUS_LABEL[sub.status as SubscriptionStatus] ?? sub.status}
              </Badge>
              {sub.priceSource === "override" && <Badge tone="primary">Negotiated price</Badge>}
              {sub.cancelAtPeriodEnd && <Badge tone="warning">Cancels at period end</Badge>}
            </>
          )
        }
        actions={
          canSeeOrg && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/organizations/${orgId}`}>Open organization</Link>
            </Button>
          )
        }
      />
      <DetailTabs
        tabs={[
          {
            value: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            content: sub ? (
              <Subscription sub={sub} />
            ) : (
              <InfoCard
                title="No subscription"
                description="This organization isn't subscribed to a plan."
              >
                {canManage && <SubscribeForm orgId={orgId} />}
              </InfoCard>
            ),
          },
          {
            value: "invoices",
            label: "Invoices",
            icon: ReceiptText,
            content: <Invoices orgId={orgId} canSend={canManage} />,
          },
          {
            value: "price",
            label: "Negotiated price",
            icon: BadgePercent,
            content: (
              <SubTabs
                tabs={[
                  {
                    value: "set",
                    label: activeOverride ? "Change the price" : "Set a price",
                    icon: BadgePercent,
                    hidden: !sub || !canPrice,
                    content: sub && (
                      <PriceOverrideForm
                        orgId={orgId}
                        currency={sub.currency}
                        hasOverride={!!activeOverride}
                        // What the organization would pay per seat without a negotiated
                        // price: the active override remembers it; otherwise it is the
                        // subscription's own rate.
                        standardUnitAmountMinor={
                          activeOverride?.standardUnitAmountMinor ?? sub.unitAmountMinor
                        }
                        seats={sub.licensedSeats}
                        interval={sub.interval}
                      />
                    ),
                  },
                  {
                    value: "past",
                    label: "Every negotiated price",
                    icon: History,
                    count: data.overrides.length,
                    content:
                      data.overrides.length === 0 ? (
                        <Muted>None ever set.</Muted>
                      ) : (
                        <OverrideTable overrides={data.overrides} />
                      ),
                  },
                ]}
              />
            ),
          },
          {
            value: "history",
            label: "History",
            icon: History,
            content: (
              <SubTabs
                tabs={[
                  {
                    value: "seats",
                    label: "Seat changes",
                    icon: Armchair,
                    count: data.seatChanges?.length,
                    hidden: !data.seatChanges,
                    content: data.seatChanges?.length ? (
                      <SeatChangeTable changes={data.seatChanges} currency={sub?.currency} />
                    ) : (
                      <Muted>The seats haven&apos;t changed since the plan started.</Muted>
                    ),
                  },
                  {
                    value: "refunds",
                    label: "Partial refunds",
                    icon: Undo2,
                    count: data.partialRefunds?.length,
                    hidden: !data.partialRefunds?.length,
                    content: (
                      <InfoCard title="Partial refunds" icon={Undo2}>
                        <PagedList
                          items={data.partialRefunds ?? []}
                          itemKey={(r) => `${r.id}-${r.createdAt}`}
                        >
                          {(r) => (
                            <div className="flex justify-between gap-3">
                              <span>
                                {REFUNDED_KIND[r.kind]}
                                <span className="text-muted-foreground block text-xs">
                                  {formatDate(r.createdAt)}
                                </span>
                              </span>
                              <span className="mono-data">
                                {formatMoney(r.amountMinor, r.currency)}
                              </span>
                            </div>
                          )}
                        </PagedList>
                      </InfoCard>
                    ),
                  },
                  {
                    value: "changes",
                    label: "Billing changes",
                    icon: History,
                    count: data.audit.length,
                    content:
                      data.audit.length === 0 ? (
                        <Muted>Nothing recorded yet.</Muted>
                      ) : (
                        <ChangeHistory
                          subjectLabel="On"
                          entries={data.audit.map((a) => ({
                            id: a.id,
                            at: a.createdAt,
                            subject: a.entity,
                            summary: a.action,
                            reason: a.reason ?? "",
                          }))}
                        />
                      ),
                  },
                ]}
              />
            ),
          },
        ]}
      />
    </DetailPage>
  );
};

const REFUNDED_KIND = { plan: "Invoice", course: "Course", tokens: "Token pack" };

/** Seats added and taken away, and what each change cost for the rest of its period. */
const SeatChangeTable = ({ changes, currency }: { changes: SeatChange[]; currency?: string }) => {
  const paged = useClientPage(changes, 10);
  const columns = useMemo(
    () =>
      createColumns<SeatChange>({
        columns: [
          {
            id: "change",
            header: "Change",
            cell: ({ row: { original: c } }) => (
              <span className="text-sm">
                {c.delta > 0 ? "Added" : "Removed"} {Math.abs(c.delta)}{" "}
                {Math.abs(c.delta) === 1 ? "seat" : "seats"}
              </span>
            ),
          },
          {
            id: "cost",
            header: "Cost for the period",
            cell: ({ row: { original: c } }) =>
              c.proratedAmountMinor === 0 ? (
                <span className="text-muted-foreground text-sm">None</span>
              ) : (
                <span className="mono-data">
                  {currency ? formatMoney(c.proratedAmountMinor, currency) : "—"}
                </span>
              ),
          },
          {
            id: "effective",
            header: "Takes effect",
            cell: ({ row: { original: c } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(c.effectiveAt)}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: c } }) =>
              c.scheduled ? (
                <Badge tone="warning">At renewal</Badge>
              ) : (
                <Badge tone="success">Done</Badge>
              ),
          },
        ] satisfies Column<SeatChange>[],
      }),
    [currency],
  );
  return <DataTable columns={columns} data={paged.rows} {...paged.table} />;
};

/** Every negotiated price this org has had, the active one marked. */
const OverrideTable = ({ overrides }: { overrides: PriceOverride[] }) => {
  const paged = useClientPage(overrides, 10);
  const columns = useMemo(
    () =>
      createColumns<PriceOverride>({
        columns: [
          {
            id: "price",
            header: "Price / seat",
            cell: ({ row: { original: o } }) => (
              <span className="mono-data">{formatMoney(o.unitAmountMinor, o.currency)}</span>
            ),
          },
          {
            id: "standard",
            header: "Standard",
            cell: ({ row: { original: o } }) => (
              <span className="mono-data text-muted-foreground">
                {formatMoney(o.standardUnitAmountMinor, o.currency)}
              </span>
            ),
          },
          {
            id: "reason",
            header: "Reason",
            cell: ({ row: { original: o } }) => (
              <span className="block min-w-48 text-sm whitespace-normal">{o.reason}</span>
            ),
          },
          {
            id: "set",
            header: "Set",
            cell: ({ row: { original: o } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(o.createdAt)}</span>
            ),
          },
          {
            id: "ends",
            header: "Ends",
            cell: ({ row: { original: o } }) => (
              <span className="text-muted-foreground text-xs">{o.endsAt}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: o } }) =>
              o.active ? (
                <Badge tone="success">Active</Badge>
              ) : (
                <Badge tone="neutral">
                  {o.revokedAt ? `Removed ${formatDate(o.revokedAt)}` : "Ended"}
                </Badge>
              ),
          },
        ] satisfies Column<PriceOverride>[],
      }),
    [],
  );
  return <DataTable columns={columns} data={paged.rows} {...paged.table} />;
};

const Subscription = ({ sub }: { sub: OrgSubscription }) => (
  <>
    <StatStrip
      stats={[
        {
          label: "Price per seat",
          value: formatMoney(sub.unitAmountMinor, sub.currency),
          hint: humanize(sub.interval),
        },
        {
          label: "Seats used",
          value: `${sub.consumedSeats} of ${sub.licensedSeats}`,
          hint:
            sub.pendingLicensedSeats !== null
              ? `${sub.pendingLicensedSeats} from the next period`
              : undefined,
        },
        {
          label: sub.cancelAtPeriodEnd ? "Ends on" : "Renews on",
          value: formatDate(sub.currentPeriodEnd),
        },
      ]}
    />
    <InfoCard title="Plan" icon={CreditCard}>
      <PropertyList
        items={[
          { label: "Plan", value: sub.planName },
          { label: "Plan code", value: <span className="mono-data text-xs">{sub.planCode}</span> },
          { label: "Billed", value: humanize(sub.interval) },
          {
            label: "Price comes from",
            value: sub.priceSource === "override" ? "A negotiated price" : "The price list",
          },
          { label: "Members have access", value: sub.grantsAccess ? "Yes" : "No" },
          {
            label: "Current period",
            value: `${formatDate(sub.currentPeriodStart)} to ${formatDate(sub.currentPeriodEnd)}`,
          },
        ]}
      />
    </InfoCard>
  </>
);

const SubscribeForm = ({ orgId }: { orgId: string }) => {
  const { data } = useBillingPlans();
  const subscribe = useSubscribeOrg();
  const plans = (data?.plans ?? []).filter((p) => p.audience !== "consumer");
  const [planCode, setPlanCode] = useState("");
  const [seats, setSeats] = useState("10");
  // Teams is billed for the people enrolled; the service counts them.
  const byMember = plans.find((p) => p.code === planCode)?.tier === "teams";
  const seatCount = byMember ? 0 : Number.parseInt(seats, 10);

  return (
    <form
      className="mt-4 grid gap-4 md:grid-cols-3 md:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        subscribe.mutate({ orgId, planCode, seats: seatCount });
      }}
    >
      <div className="space-y-1.5">
        <Label>Plan</Label>
        <Select value={planCode} onValueChange={setPlanCode}>
          <SelectTrigger aria-label="Plan">
            <SelectValue placeholder="Choose a plan" />
          </SelectTrigger>
          <SelectContent>
            {plans.map((p) => (
              <SelectItem key={p.code} value={p.code}>
                {p.name} · {formatMoney(p.unitAmountMinor, p.currency)}/{p.interval}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {byMember ? (
        <p className="text-muted-foreground text-sm">
          Billed for the people in the organization, at least 2.
        </p>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="seats">Seats</Label>
          <Input
            id="seats"
            inputMode="numeric"
            value={seats}
            onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))}
          />
        </div>
      )}
      <Button
        type="submit"
        disabled={!planCode || !(byMember || seatCount > 0) || subscribe.isPending}
      >
        Subscribe
      </Button>
    </form>
  );
};

/** The shortest reason the billing service accepts for setting or removing an override. */

/** The billing service's warning codes for a saved override (§9.1), and their messages. */
const OVERRIDE_WARNINGS: Record<string, "warnFloor" | "warnHalfOff"> = {
  below_enterprise_floor: "warnFloor",
  more_than_half_off: "warnHalfOff",
};

const PriceOverrideForm = ({
  orgId,
  currency,
  hasOverride,
  standardUnitAmountMinor,
  seats,
  interval,
}: {
  orgId: string;
  currency: string;
  hasOverride: boolean;
  standardUnitAmountMinor: number;
  seats: number;
  interval: string;
}) => {
  const set = useSetPriceOverride();
  const remove = useRemovePriceOverride();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [reasonTouched, setReasonTouched] = useState(false);
  const t = useTranslations("admin.priceOverride");
  const reasonValid = reason.trim().length >= OVERRIDE_REASON_MIN;
  const minor = Math.round(Number.parseFloat(amount) * 100);
  const busy = set.isPending || remove.isPending;
  // What the service said about the override it just saved. Non-blocking: the
  // price is in force; these are for staff to check it against the deal.
  const savedWarnings = (set.data?.warnings ?? [])
    .map((code) => OVERRIDE_WARNINGS[code])
    .filter((key) => key !== undefined);

  return (
    <section className="border-border bg-card space-y-4 rounded-xs border p-5">
      <div>
        <h2 className="text-foreground text-sm font-medium">Negotiated price</h2>
        <p className="text-muted-foreground text-sm">
          A per-seat price for this organization, instead of the standard one. Always give the
          reason; it goes into the billing history.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="override-amount">Price per seat ({currency})</Label>
          <Input
            id="override-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="override-ends">Ends on (optional)</Label>
          <Input
            id="override-ends"
            type="date"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="override-reason">Reason</Label>
          <Input
            id="override-reason"
            value={reason}
            aria-describedby="override-reason-hint"
            aria-invalid={reasonTouched && !reasonValid}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setReasonTouched(true)}
          />
          <p
            id="override-reason-hint"
            className={cn(
              "text-xs",
              reasonTouched && !reasonValid ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {t("reasonMin", { min: OVERRIDE_REASON_MIN })}
          </p>
        </div>
      </div>
      {minor > 0 && (
        <PriceComparison
          currency={currency}
          interval={interval}
          negotiatedMinor={minor}
          seats={seats}
          standardMinor={standardUnitAmountMinor}
        />
      )}
      {savedWarnings.length > 0 && (
        <div
          className="border-warning/40 bg-warning/10 rounded-xs border p-3 text-sm"
          role="status"
        >
          <p className="text-foreground font-medium">{t("savedWithWarnings")}</p>
          <ul className="text-muted-foreground mt-1 list-disc ps-5">
            {savedWarnings.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {hasOverride && (
          <ConfirmDestructive
            title="Remove the negotiated price?"
            description="The organization goes back to the standard per-seat price. The reason you gave goes into the billing history."
            confirmLabel="Hold to remove"
            pending={remove.isPending}
            onConfirm={() => remove.mutate({ orgId, reason: reason.trim() })}
            trigger={
              <Button variant="destructive" disabled={busy || !reasonValid}>
                Remove negotiated price
              </Button>
            }
          />
        )}
        <Button
          disabled={busy || !(minor > 0) || !reasonValid}
          onClick={() =>
            set.mutate({
              orgId,
              unitAmountMinor: minor,
              reason: reason.trim(),
              endsAt: endsAt || null,
            })
          }
        >
          {hasOverride ? "Replace negotiated price" : "Set negotiated price"}
        </Button>
      </div>
    </section>
  );
};

const INVOICE_PAGE_SIZE = 10;

/**
 * Every invoice the organisation has been issued, newest first. Sending needs
 * billing:organization:manage; a void invoice can't be sent.
 */
const Invoices = ({ orgId, canSend }: { orgId: string; canSend: boolean }) => {
  const router = useRouter();
  const { data, isLoading } = useOrgInvoices(orgId);
  const [page, setPage] = useState(1);
  const [sending, setSending] = useState<OrgInvoice | null>(null);
  const rows = data?.invoices ?? [];

  const columns = useMemo(() => {
    const href = (row: OrgInvoiceRow) => `/billing/${orgId}/invoices/${row.invoice.id}`;
    return createColumns<OrgInvoiceRow>({
      columns: [
        {
          id: "number",
          header: "Invoice",
          cell: ({ row }) => (
            <span className="mono-data text-foreground">
              {formatInvoiceNumber(row.original.invoice.number)}
            </span>
          ),
        },
        {
          id: "period",
          header: "Period",
          cell: ({ row }) => (
            <span className="text-muted-foreground text-xs whitespace-nowrap">
              {formatDate(row.original.invoice.periodStart)} –{" "}
              {formatDate(row.original.invoice.periodEnd)}
            </span>
          ),
        },
        {
          id: "amount",
          header: "Amount",
          cell: ({ row }) => (
            <span className="mono-data whitespace-nowrap">
              {formatMoney(row.original.invoice.totalMinor, row.original.invoice.currency)}
            </span>
          ),
        },
        {
          id: "status",
          header: "Status",
          cell: ({ row }) => <InvoiceStatusBadge status={row.original.invoice.status} />,
        },
        {
          id: "due",
          header: "Due",
          cell: ({ row }) => (
            <span className="text-muted-foreground text-xs whitespace-nowrap">
              {formatDate(row.original.invoice.dueOn)}
            </span>
          ),
        },
        {
          id: "sent",
          header: "Sent",
          cell: ({ row }) => (
            <span className="text-muted-foreground text-xs whitespace-nowrap">
              {row.original.timesSent === 0
                ? "Not sent"
                : `${formatDate(row.original.lastSentAt)}${
                    row.original.timesSent > 1 ? ` (${row.original.timesSent}×)` : ""
                  }`}
            </span>
          ),
        },
      ] satisfies Column<OrgInvoiceRow>[],
      actions: (row) => [
        { label: "View invoice", icon: ExternalLink, href: href(row) },
        {
          label: "Send invoice",
          icon: Send,
          hidden: !canSend || row.invoice.status === "void",
          onClick: () => setSending(row.invoice),
        },
      ],
      onRowClick: (row) => router.push(href(row.original)),
    });
  }, [canSend, orgId, router]);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-foreground text-sm font-medium">Invoices</h2>
        <ExportButton
          path={`/staff/billing/orgs/${orgId}/invoices`}
          name="invoices"
          disabled={!data?.invoices?.length}
        />
      </div>
      {isLoading ? (
        <Skeleton skeleton="table" rows={3} columns={6} />
      ) : (
        <DataTable
          columns={columns}
          data={rows.slice((page - 1) * INVOICE_PAGE_SIZE, page * INVOICE_PAGE_SIZE)}
          total={rows.length}
          page={page}
          pageSize={INVOICE_PAGE_SIZE}
          onPageChange={setPage}
          showPageSizeChange={false}
          empty={{
            title: "No invoices yet",
            description:
              "An invoice is issued when the organization subscribes and at each renewal.",
          }}
        />
      )}
      {sending && (
        <SendInvoiceDialog orgId={orgId} invoice={sending} onClose={() => setSending(null)} />
      )}
    </section>
  );
};
